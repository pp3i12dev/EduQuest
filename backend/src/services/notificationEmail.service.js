import { notificationEmailRepository as repo } from '../repositories/notificationEmail.repository.js';
import { sendEarlyNoticeEmail, sendInstitutionCommunicationEmail } from '../utils/mailer.js';
import { mailConfigured } from './serviceConfig.service.js';
import { getPrisma } from '../config/prisma.js';

const INTERVAL_MS = 30_000;
let timer = null;
let processing = false;

export const processPendingNotificationEmails = async ({strict=false}={}) => {
  if (processing) return;
  processing = true;
  try {
    const db=getPrisma();
    const stale={channel:'EMAIL',status:'PROCESSING',updatedAt:{lt:new Date(Date.now()-15*60_000)}};
    await db.notificationDelivery.updateMany({where:{...stale,attempts:{gte:3}},data:{status:'FAILED',lastError:'Procesamiento interrumpido'}});
    await db.notificationDelivery.updateMany({where:{...stale,attempts:{lt:3}},data:{status:'PENDING'}});
    const pending = await repo.listPending(20);
    for (const { id } of pending) {
      // Si el colegio todavía no configuró SMTP, conservar la entrega pendiente
      // en vez de consumir sus tres intentos durante el alta inicial.
      const pendingDelivery = await getPrisma().notificationDelivery.findUnique({
        where: { id },
        select: { recipient: true, notification: { select: { earlyNotice: { select: { institutionId: true } }, institutionEvent: { select: { institutionId: true } } } } },
      });
      const institutionId = pendingDelivery?.notification?.earlyNotice?.institutionId || pendingDelivery?.notification?.institutionEvent?.institutionId;
      if (!institutionId || !(await mailConfigured(institutionId))) continue;
      let delivery;
      try {
        delivery = await repo.claim(id);
        if (!delivery) continue;
        const notification = delivery.notification;
        if (!notification) {
          await repo.cancel(id, 'Notificación inexistente');
          continue;
        }
        let info;
        if (notification.institutionEventId != null) {
          const event = notification.institutionEvent;
          if (!event || event.deletedAt) {
            await repo.cancel(id, 'Comunicación institucional inexistente o eliminada');
            continue;
          }
          // Las cancelaciones deben enviarse aunque isActive sea false.
          if (notification.type !== 'EVENT_CANCELLED' && !event.isActive) {
            await repo.cancel(id, 'Comunicación cancelada antes del envío');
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
          if (!notification.earlyNotice?.isActive) {
            await repo.cancel(id, 'Aviso temprano desactivado o inexistente');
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
          continue;
        }
        // SMTP aceptado no significa necesariamente entregado al buzón.
        await repo.markSent(id, info.messageId);
        console.info(`[EduQuest][EMAIL] Envío aceptado: entrega ${id}`);
      } catch (error) {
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
  } catch (error) {
    console.error('[EduQuest][EMAIL] Error consultando entregas:', error);
    if(strict) throw error;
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
