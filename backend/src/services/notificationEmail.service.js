import { notificationEmailRepository as repo } from '../repositories/notificationEmail.repository.js';
import { sendEarlyNoticeEmail, sendInstitutionCommunicationEmail } from '../utils/mailer.js';
import { getMailReadiness } from './serviceConfig.service.js';
import { getPrisma } from '../config/prisma.js';

const INTERVAL_MS = 30_000;
let timer = null;
let processing = false;

export const processPendingNotificationEmails = async ({strict=false}={}) => {
  if (processing) return { busy: true };
  const stats = { selected: 0, claimed: 0, sent: 0, failedAttempts: 0, cancelled: 0, skipped: 0, readyInstitutions: [], blockedInstitutions: [] };
  processing = true;
  try {
    const db=getPrisma();
    const stale={channel:'EMAIL',status:'PROCESSING',updatedAt:{lt:new Date(Date.now()-15*60_000)}};
    await db.notificationDelivery.updateMany({where:{...stale,attempts:{gte:3}},data:{status:'FAILED',lastError:'Procesamiento interrumpido'}});
    await db.notificationDelivery.updateMany({where:{...stale,attempts:{lt:3}},data:{status:'PENDING'}});
    // Filtrar ANTES del LIMIT: una institución sin SMTP no debe bloquear a otras.
    const institutions = await db.institution.findMany({ select: { id: true } });
    for (const { id } of institutions) {
      const readiness = await getMailReadiness(id);
      if (readiness.ready) stats.readyInstitutions.push(id);
      else stats.blockedInstitutions.push({ institutionId: id, reason: readiness.reason });
    }
    const pending = await repo.listPending(stats.readyInstitutions, 20);
    stats.selected = pending.length;
    for (const { id } of pending) {
      // Volver a comprobar la configuración antes de reclamar: puede haber cambiado.
      const pendingDelivery = await db.notificationDelivery.findUnique({
        where: { id },
        select: { notification: { select: { earlyNotice: { select: { institutionId: true } }, institutionEvent: { select: { institutionId: true } } } } },
      });
      const institutionId = pendingDelivery?.notification?.earlyNotice?.institutionId || pendingDelivery?.notification?.institutionEvent?.institutionId;
      if (!institutionId || !(await getMailReadiness(institutionId)).ready) {
        stats.skipped++;
        continue;
      }
      let delivery;
      try {
        delivery = await repo.claim(id);
        if (!delivery) { stats.skipped++; continue; }
        stats.claimed++;
        const notification = delivery.notification;
        if (!notification) {
          await repo.cancel(id, 'Notificación inexistente');
          stats.cancelled++;
          continue;
        }
        let info;
        if (notification.institutionEventId != null) {
          const event = notification.institutionEvent;
          if (!event || event.deletedAt) {
            await repo.cancel(id, 'Comunicación institucional inexistente o eliminada');
            stats.cancelled++;
            continue;
          }
          // Las cancelaciones deben enviarse aunque isActive sea false.
          if (notification.type !== 'EVENT_CANCELLED' && !event.isActive) {
            await repo.cancel(id, 'Comunicación cancelada antes del envío');
            stats.cancelled++;
            continue;
          }
          info = await sendInstitutionCommunicationEmail({
            to: delivery.recipient,
            title: notification.title,
            message: notification.message,
            notificationType: notification.type,
            event,
            revision: notification.revision,
          });
        } else if (notification.earlyNoticeId != null) {
          if (!notification.earlyNotice?.isActive || notification.earlyNotice.deletedAt) {
            await repo.cancel(id, 'Aviso temprano desactivado o inexistente');
            stats.cancelled++;
            continue;
          }
          info = await sendEarlyNoticeEmail({
            to: delivery.recipient,
            title: notification.title,
            message: notification.message,
            notificationType: notification.type,
            notice: notification.earlyNotice,
          });
        } else {
          await repo.cancel(id, 'Notificación sin origen');
          stats.cancelled++;
          continue;
        }
        // SMTP aceptado no significa necesariamente entregado al buzón.
        await repo.markSent(id, info.messageId);
        stats.sent++;
        console.info(`[EduQuest][EMAIL] Envío aceptado: entrega ${id}`);
      } catch (error) {
        stats.failedAttempts++;
        console.error(`[EduQuest][EMAIL] Error en entrega ${id}:`, error);
        if (delivery) {
          try {
            await repo.markFailure(id, error.message || String(error), delivery.attempts);
          } catch (dbError) {
            console.error(`[EduQuest][EMAIL] No se pudo registrar fallo ${id}:`, dbError);
          }
        }
      }
    }
    console.info('[EduQuest][EMAIL] Resumen:', JSON.stringify(stats));
    return stats;
  } catch (error) {
    console.error('[EduQuest][EMAIL] Error consultando entregas:', error);
    if(strict) throw error;
    return { ...stats, error: true };
  } finally {
    processing = false;
  }
};

export const startNotificationEmailProcessor = () => {
  if (timer) return;
  console.info('[EduQuest][EMAIL] Procesador iniciado (cada 30 segundos)');
  void processPendingNotificationEmails();
  timer = setInterval(() => void processPendingNotificationEmails(), INTERVAL_MS);
  timer.unref?.();
};

export const stopNotificationEmailProcessor = () => {
  if (timer) clearInterval(timer);
  timer = null;
};
