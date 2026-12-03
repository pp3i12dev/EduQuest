import { useContext, useEffect, useId, useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { BellRing, BellOff, LoaderCircle, Send } from 'lucide-react';
import { AuthContext } from '../context/AuthContext';
import {
  prepareWebPush, activatePush, deactivatePush,
  currentPushStatus, pushSupport, testWebPush,
  rememberPushPreference, restorePreferredPush,
} from '../services/webPush';

// El panel se ancla a la campana, pero nunca excede el viewport visible.
// El portal evita que el backdrop-filter del encabezado sticky cambie el
// bloque de referencia del posicionamiento fixed.
function getCompactPanelPosition(anchor, viewport, layoutHeight) {
  const margin = 12;
  const gap = 8;
  const width = Math.max(0, Math.min(390, viewport.width - 2 * margin));
  const minLeft = viewport.left + margin;
  const maxLeft = viewport.left + viewport.width - margin - width;
  const left = Math.max(minLeft, Math.min(anchor.right - width, maxLeft));
  const viewportBottom = viewport.top + viewport.height;
  const belowTop = Math.max(viewport.top + margin, anchor.bottom + gap);
  const aboveBottom = Math.min(viewportBottom - margin, anchor.top - gap);
  const below = Math.max(0, viewportBottom - margin - belowTop);
  const above = Math.max(0, aboveBottom - viewport.top - margin);
  const placeAbove = below < 260 && above > below;
  return {
    width,
    left,
    maxHeight: placeAbove ? above : below,
    ...(placeAbove ? { bottom: layoutHeight - aboveBottom } : { top: belowTop }),
  };
}

export default function WebPushSettings({ compact = false }) {
  const { token, user } = useContext(AuthContext);
  const userId = user?.id;
  const [prepared, setPrepared] = useState(null);
  const [enabled, setEnabled] = useState(false);
  const [busy, setBusy] = useState(false);
  const [loading, setLoading] = useState(true);
  const [feedback, setFeedback] = useState('');
  const [open, setOpen] = useState(false);
  const capability = pushSupport();
  const triggerRef = useRef(null);
  const panelId = useId();
  const [panelPosition, setPanelPosition] = useState(null);

  useLayoutEffect(() => {
    if (!compact || !open) return undefined;
    function updatePosition() {
      const trigger = triggerRef.current;
      if (!trigger) return;
      const visual = window.visualViewport;
      const viewport = visual ? {
        left: visual.offsetLeft, top: visual.offsetTop,
        width: visual.width, height: visual.height,
      } : {
        left: 0, top: 0,
        width: document.documentElement.clientWidth, height: window.innerHeight,
      };
      setPanelPosition(getCompactPanelPosition(
        trigger.getBoundingClientRect(), viewport, window.innerHeight,
      ));
    }
    function handleEscape(event) {
      if (event.key === 'Escape') {
        setOpen(false);
        triggerRef.current?.focus();
      }
    }
    updatePosition();
    const visual = window.visualViewport;
    window.addEventListener('resize', updatePosition);
    window.addEventListener('scroll', updatePosition, { passive: true });
    visual?.addEventListener('resize', updatePosition);
    visual?.addEventListener('scroll', updatePosition);
    document.addEventListener('keydown', handleEscape);
    const observer = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(updatePosition) : null;
    if (triggerRef.current) observer?.observe(triggerRef.current);
    return () => {
      window.removeEventListener('resize', updatePosition);
      window.removeEventListener('scroll', updatePosition);
      visual?.removeEventListener('resize', updatePosition);
      visual?.removeEventListener('scroll', updatePosition);
      document.removeEventListener('keydown', handleEscape);
      observer?.disconnect();
    };
  }, [compact, open]);

  useEffect(() => {
    if (!token || userId === null || userId === undefined) return undefined;
    let alive = true;
    setLoading(true);
    prepareWebPush()
      .then(async ready => {
        let active = await currentPushStatus(ready);
        let subscription = ready.existingSubscription;
        let notice = '';
        if (active) {
          // Las cuentas que ya tenían Push activo conservan esa decisión.
          rememberPushPreference(userId, true);
        } else {
          try {
            const restored = await restorePreferredPush(ready, userId);
            if (restored) {
              subscription = restored;
              active = true;
              notice = 'Se restauraron automáticamente los avisos de esta cuenta.';
            }
          } catch (error) {
            // Si iOS o un navegador exige otro gesto, queda el botón manual.
            notice = error.response?.data?.message || error.message || 'Activá las notificaciones desde el botón.';
          }
        }
        if (alive) {
          setPrepared({ ...ready, existingSubscription: subscription });
          setEnabled(active);
          setFeedback(notice);
        }
      })
      .catch(error => {
        if (alive) {
          setPrepared(null);
          setEnabled(false);
          setFeedback(error.message);
        }
      })
      .finally(() => { if (alive) setLoading(false); });
    return () => { alive = false; };
  }, [token, userId]);

  async function handleActivate() {
    setBusy(true); setFeedback('');
    try {
      const sub = await activatePush(prepared);
      setPrepared(old => ({ ...old, existingSubscription: sub }));
      setEnabled(true);
      rememberPushPreference(userId, true);
      setFeedback('Notificaciones habilitadas en este navegador. Podés enviarte una prueba.');
    } catch (error) { setFeedback(error.message || 'No se pudieron activar las notificaciones.'); }
    finally { setBusy(false); }
  }

  async function handleDeactivate() {
    setBusy(true); setFeedback('');
    try {
      await deactivatePush(prepared);
      setEnabled(false);
      rememberPushPreference(userId, false);
      setPrepared(old => old ? { ...old, existingSubscription: null } : null);
      setFeedback('Avisos desactivados en este dispositivo. Permanecen disponibles dentro de EduQuest.');
    } catch (error) { setFeedback(error.response?.data?.message || error.message); }
    finally { setBusy(false); }
  }

  async function handleTest() {
    setBusy(true); setFeedback('');
    try {
      const answer = await testWebPush(prepared);
      setFeedback(answer.message || 'El proveedor recibió la notificación de prueba.');
    } catch (error) { setFeedback(error.response?.data?.message || error.message); }
    finally { setBusy(false); }
  }

  const settingsPanel = (
    <section className="min-w-0 break-words rounded-2xl border border-sky-400/30 bg-slate-900/95 p-4 text-white shadow-lg sm:p-5">
      <div className="flex items-center gap-3">
        <BellRing className="shrink-0 text-sky-400" size={24} />
        <div className="min-w-0">
          <h2 className="text-lg font-bold">Notificaciones en este dispositivo</h2>
          <p className="text-sm text-slate-300">Avisos institucionales y ausencias, incluso con EduQuest cerrado.</p>
        </div>
      </div>
      <p className="mt-3 text-xs text-slate-400">
        Solo se pueden habilitar si aceptás el permiso del navegador. Podés desactivarlas cuando quieras.
        En computadoras compartidas, cerrá sesión al terminar.
      </p>
      {loading && <p className="mt-3 text-sm text-sky-200">Preparando servicio de notificaciones…</p>}
      {!loading && !capability.ok && <p role="status" className="mt-3 text-sm text-amber-300">{capability.reason}</p>}
      {!loading && feedback && <p role="status" className="mt-3 text-sm text-amber-300">{feedback}</p>}
      <div className="mt-4 flex flex-wrap gap-2">
        <button type="button" onClick={handleActivate}
          disabled={loading || busy || enabled || !capability.ok || !prepared}
          className="inline-flex max-w-full items-center gap-2 whitespace-normal rounded-xl bg-blue-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-blue-500 disabled:opacity-50">
          {busy ? <LoaderCircle size={17} className="animate-spin" /> : <BellRing size={17}/>} {enabled ? 'Notificaciones activadas' : 'Activar notificaciones'}
        </button>
        {enabled && <>
          <button type="button" onClick={handleTest} disabled={busy}
            className="inline-flex max-w-full items-center gap-2 whitespace-normal rounded-xl border border-sky-500/50 px-4 py-2.5 text-sm font-semibold hover:bg-sky-500/20 disabled:opacity-50">
            <Send size={16}/> Enviar prueba
          </button>
          <button type="button" onClick={handleDeactivate} disabled={busy}
            className="inline-flex max-w-full items-center gap-2 whitespace-normal rounded-xl border border-slate-500 px-4 py-2.5 text-sm hover:bg-slate-700 disabled:opacity-50">
            <BellOff size={17}/> Desactivar aquí
          </button>
        </>}
      </div>
    </section>
  );
  if (!compact) return settingsPanel;
  return (
    <div className="relative shrink-0">
      <button ref={triggerRef} type="button" onClick={() => setOpen(v => !v)} title="Notificaciones de EduQuest" aria-expanded={open} aria-controls={open ? panelId : undefined}
        className={`relative flex min-h-9 min-w-9 items-center justify-center rounded-lg border px-2 text-xs font-bold hover:bg-sky-500/15 ${enabled ? 'border-emerald-500/40 text-emerald-300' : 'border-sky-500/40 text-sky-200'}`}>
        {enabled ? <BellRing size={18} /> : <BellOff size={18} />}
        <span className="sr-only">Administrar notificaciones</span>
      </button>
      {open && panelPosition && createPortal(
        <div id={panelId} role="region" aria-label="Configuración de notificaciones"
          className="eduquest-campus fixed z-50 flex min-w-0 flex-col text-white"
          style={panelPosition}>
          <div className="min-h-0 min-w-0 overflow-y-auto overscroll-contain rounded-2xl">
            {settingsPanel}
          </div>
          <button type="button" onClick={() => { setOpen(false); triggerRef.current?.focus(); }}
            className="mt-1 w-full shrink-0 rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-xs text-slate-200 hover:bg-slate-800">Cerrar</button>
        </div>, document.body,
      )}
    </div>
  );
}
