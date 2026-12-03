import { displayLabel } from "../utils/displayLabels";
import { SHIFTS, shiftLabel } from '../utils/courseShift';
import { todayArgentina, nowArgentinaLocalMinute } from '../utils/institutionDate';
import { useContext, useEffect, useMemo, useState } from 'react';
import { AuthContext } from '../context/AuthContext';
import { CalendarDays, CalendarOff, Plus, Pencil, XCircle, Trash2, History, X, Eye } from 'lucide-react';
import { useInstitutionCommunications, useInstitutionCommunicationOptions, useInstitutionCommunicationActions } from '../hooks/useInstitutionCommunications';
import NoticeConfirmModal from '../components/NoticeConfirmModal';

const roleNames = { STUDENT: 'Alumnos', TEACHER: 'Docentes', PRECEPTOR: 'Preceptores', DIRECTOR: 'Directivos' };
const activityNames = { PRESENTIAL_CLASSES: 'Clases presenciales', VIRTUAL_SYNCHRONOUS_CLASSES: 'Clases virtuales sincrónicas', VIRTUAL_ASYNCHRONOUS_CLASSES: 'Clases virtuales asincrónicas', EXAMS: 'Evaluaciones', ADMINISTRATIVE: 'Actividades administrativas', EXTRACURRICULAR: 'Actividades extracurriculares' };
const legacyActivityNames = { VIRTUAL_CLASSES: 'Clases virtuales (ambas modalidades · registro anterior)' };
const reasonNames = { HOLIDAY: 'Feriado', MOURNING: 'Duelo', WEATHER: 'Condiciones climáticas', FACILITIES: 'Problemas edilicios', STRIKE: 'Medida de fuerza', OTHER: 'Otro' };
const shiftNames = { MANANA: 'Mañana', TARDE: 'Tarde', NOCHE: 'Noche' };
const field = 'w-full rounded-xl border border-slate-600 bg-slate-900/80 px-3 py-2 text-white outline-none focus:border-blue-400';
const button = 'cursor-pointer rounded-xl px-4 py-2 font-medium transition-colors disabled:cursor-not-allowed disabled:opacity-50';
const rolesOf = user => (user?.roles || []).map(r => typeof r === 'string' ? r.toUpperCase() : String(r?.name || r?.role || '').toUpperCase());
const isManager = user => Boolean(user?.isSuperAdmin || rolesOf(user).some(r => ['SUPER_ADMIN', 'DIRECTOR', 'PRECEPTOR'].includes(r)));
const canDelete = user => Boolean(user?.isSuperAdmin || rolesOf(user).some(r => ['SUPER_ADMIN', 'DIRECTOR'].includes(r)));
const localValue = date => {
  if (!date) return '';
  const parsed = new Date(date);
  if (Number.isNaN(parsed.getTime())) return '';
  // La institución usa siempre el huso de Buenos Aires, aunque el navegador
  // esté configurado en otra zona horaria.
  const values = Object.fromEntries(new Intl.DateTimeFormat('en-US', {
    timeZone: 'America/Argentina/Buenos_Aires', year: 'numeric', month: '2-digit',
    day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23',
  }).formatToParts(parsed).filter(v => v.type !== 'literal').map(v => [v.type, v.value]));
  return `${values.year}-${values.month}-${values.day}T${values.hour}:${values.minute}`;
};
const showDate = date => date ? new Date(date).toLocaleString('es-AR', { weekday: 'short', day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit', timeZone: 'America/Argentina/Buenos_Aires' }) : '—';
const weekday = date => {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date || '')) return '';
  const parsed = new Date(`${date}T12:00:00Z`);
  return Number.isNaN(parsed.getTime()) ? '' : new Intl.DateTimeFormat('es-AR', { weekday: 'long', timeZone: 'UTC' }).format(parsed);
};
const ids = items => (items || []).map(x => Number(x));
const dateOnly = value => value ? value.slice(0, 10) : '';
const timeOnly = value => value ? value.slice(11, 16) : '23:59';
const emptyForm = kind => ({ locationType: 'INSTITUTION', venueName: '', venueAddress: '', multipleDays: false, endTime: '23:59', kind, title: '', details: '', startsAt: '', endsAt: '', scope: 'INSTITUTION', roles: ['STUDENT','TEACHER'], careerIds: [], courseIds: [], courseCareerId: '', courseShift: '', suspensionReason: 'HOLIDAY', affectedActivities: Object.keys(activityNames), affectedShifts: [] });
const fromEvent = e => ({ locationType: e.locationType || 'INSTITUTION', venueName: e.venueName || '', venueAddress: e.venueAddress || '', multipleDays: Boolean(e.startsAt && e.endsAt && dateOnly(localValue(e.startsAt)) !== dateOnly(localValue(e.endsAt))), endTime: timeOnly(localValue(e.endsAt)), kind: e.kind || 'EVENT', title: e.title || '', details: e.details || '', startsAt: localValue(e.startsAt), endsAt: localValue(e.endsAt), scope: e.scope || 'INSTITUTION', roles: (e.audiences || []).map(a => a.role), careerIds: (e.careers || []).map(c => c.careerId), courseIds: (e.courses || []).map(c => c.courseId), courseCareerId: String((e.courses || [])[0]?.course?.careerId || ''), courseShift: '', suspensionReason: e.suspensionReason || 'HOLIDAY', affectedActivities: (e.affectedActivities || []).flatMap(a => a === 'VIRTUAL_CLASSES' ? ['VIRTUAL_SYNCHRONOUS_CLASSES', 'VIRTUAL_ASYNCHRONOUS_CLASSES'] : [a]), affectedShifts: e.affectedShifts || [] });
function Checks({ label, values, selected, onChange, labels, allButtons = false }) {
  const toggle = value => onChange(selected.includes(value) ? selected.filter(v => v !== value) : [...selected, value]);
  return <div className="space-y-2"><div className="flex flex-wrap items-center justify-between gap-2"><span className="text-sm font-semibold text-slate-200">{label}</span>{allButtons && <div className="flex gap-2"><button type="button" onClick={() => onChange([...values])} className="cursor-pointer text-xs text-blue-300 hover:underline">Todas</button><button type="button" onClick={() => onChange([])} className="cursor-pointer text-xs text-slate-300 hover:underline">Quitar todas</button></div>}</div><div className="grid gap-2 sm:grid-cols-2">{values.map(v => <label key={v} className="flex cursor-pointer items-center gap-2 rounded-lg border border-slate-700 bg-slate-900/60 p-2 text-sm"><input type="checkbox" checked={selected.includes(v)} onChange={() => toggle(v)} className="accent-blue-500"/><span>{labels[v] || v}</span></label>)}</div></div>;
}
function Editor({ initial, defaultKind, options, onSave, onClose, saving }) {
  const [form, setForm] = useState(() => initial ? fromEvent(initial) : emptyForm(defaultKind));
  const [error, setError] = useState('');
  const set = (key, value) => setForm(old => ({ ...old, [key]: value }));
  const careers = options?.careers || [], courses = options?.courses || [];
  const filteredCourses = courses.filter(c => form.courseCareerId && String(c.careerId) === String(form.courseCareerId) && (!form.courseShift || c.shift === form.courseShift));
  const institutionName = options?.institution?.nombre || 'Institución';
  const institutionAddress = options?.institution?.direccion || '';
  const startDay = dateOnly(form.startsAt);
  const lastDay = form.multipleDays ? dateOnly(form.endsAt) : startDay;
  const effectiveEnd = lastDay && form.endTime ? `${lastDay}T${form.endTime}` : '';
  const startsAtError = form.startsAt && form.startsAt <= nowArgentinaLocalMinute()
    ? 'La fecha y hora deben ser posteriores al momento actual.' : '';
  const endsAtError = effectiveEnd && form.startsAt && effectiveEnd <= form.startsAt
    ? 'El final debe ser posterior al inicio.' : '';
  const submit = e => {
    e.preventDefault(); setError('');
    if ((form.kind === 'EVENT' && !form.title.trim()) || !form.details.trim()) return setError(form.kind === 'EVENT' ? 'Completá título y descripción.' : 'Completá la descripción de la suspensión.');
    if (!form.startsAt || !effectiveEnd) return setError('Completá las fechas y los horarios.');
    if (startsAtError || form.startsAt <= nowArgentinaLocalMinute()) return setError(startsAtError || 'La fecha y hora de inicio deben ser posteriores al momento actual.');
    if (endsAtError) return setError(endsAtError);
    if (startDay < todayArgentina()) return setError('No se pueden crear ni actualizar comunicaciones con fechas anteriores a hoy.');
    if (form.multipleDays && lastDay <= startDay) return setError('La fecha Hasta debe ser posterior a la fecha Desde.');
    if (form.kind === 'EVENT' && form.locationType === 'OTHER' && (!form.venueName.trim() || !form.venueAddress.trim())) return setError('Ingresá el nombre del lugar y su dirección.');
    if (!form.roles.length) return setError('Seleccioná al menos un tipo de destinatario.');
    if (form.scope === 'CAREERS' && !form.careerIds.length || form.scope === 'COURSES' && !form.courseIds.length) return setError('Seleccioná al menos una carrera o curso.');
    if (form.scope === 'COURSES' && (!form.courseCareerId || form.courseIds.some(id => !filteredCourses.some(c => Number(c.id) === Number(id))))) return setError('Elegí primero una carrera y después sus cursos.');
    if (form.kind === 'SUSPENSION' && !form.affectedActivities.length) return setError('Seleccioná al menos una actividad afectada.');
    onSave({ ...form, locationType: form.kind === 'EVENT' ? form.locationType : null, venueName: form.kind === 'EVENT' && form.locationType === 'OTHER' ? form.venueName.trim() : null, venueAddress: form.kind === 'EVENT' && form.locationType === 'OTHER' ? form.venueAddress.trim() : null, title: form.kind === 'SUSPENSION' ? '' : form.title, startsAt: new Date(`${form.startsAt}:00-03:00`).toISOString(), endsAt: new Date(`${effectiveEnd}:00-03:00`).toISOString(), careerIds: form.scope === 'CAREERS' ? form.careerIds : [], courseIds: form.scope === 'COURSES' ? form.courseIds : [], courseCareerId: form.scope === 'COURSES' ? Number(form.courseCareerId) : null, affectedActivities: form.kind === 'SUSPENSION' ? form.affectedActivities : [], affectedShifts: form.kind === 'SUSPENSION' ? form.affectedShifts : [] });
  };
  return <div className="fixed inset-x-0 bottom-0 top-[76px] z-[100] flex items-start justify-center overflow-y-auto bg-black/75 p-3 sm:p-5" onMouseDown={e => { if (e.target === e.currentTarget) onClose(); }}><div role="dialog" aria-modal="true" aria-label="Formulario de comunicación" className="max-h-[calc(100dvh-96px)] w-full max-w-[min(96vw,1600px)] overflow-y-auto rounded-2xl border border-slate-700 bg-slate-800 p-5 text-white shadow-2xl sm:p-7"><div className="mb-5 flex items-center justify-between"><h2 className="text-xl font-bold">{initial ? 'Editar comunicación' : 'Nueva comunicación institucional'}</h2><button type="button" onClick={onClose} className="cursor-pointer rounded-lg p-2 hover:bg-slate-700"><X size={20}/></button></div><form onSubmit={submit} className="grid grid-cols-1 gap-5 lg:grid-cols-12"><div className="lg:col-span-4"><label className="mb-1 block text-sm font-semibold">Tipo</label><select value={form.kind} onChange={e => set('kind', e.target.value)} className={field}><option value="EVENT">Evento institucional</option><option value="SUSPENSION">Suspensión de actividades</option></select></div>{form.kind === 'EVENT' && <div className="lg:col-span-8"><label className="mb-1 block text-sm font-semibold">Título</label><input maxLength={180} required className={field} value={form.title} onChange={e => set('title',e.target.value)}/></div>}{form.kind === 'EVENT' && <div className="space-y-3 lg:col-span-12 rounded-xl border border-slate-600 p-4"><label className="block text-sm font-semibold">Lugar del evento</label><select className={field} value={form.locationType} onChange={e => set('locationType', e.target.value)}><option value="INSTITUTION">{institutionName}{institutionAddress ? ` — ${institutionAddress}` : ''}</option><option value="OTHER">Otro lugar</option></select>{form.locationType === 'OTHER' && <div className="grid gap-3 sm:grid-cols-2"><div><label className="mb-1 block text-sm">Nombre del lugar</label><input required maxLength={180} className={field} value={form.venueName} onChange={e => set('venueName',e.target.value)} placeholder="Ej.: Teatro Municipal"/></div><div><label className="mb-1 block text-sm">Dirección o domicilio</label><input required maxLength={300} className={field} value={form.venueAddress} onChange={e => set('venueAddress',e.target.value)} placeholder="Calle, número, localidad"/></div></div>}</div>}<div className="lg:col-span-12"><label className="mb-1 block text-sm font-semibold">Descripción</label><textarea rows={4} maxLength={10000} required className={field} value={form.details} onChange={e => set('details',e.target.value)}/></div><div className="space-y-3 lg:col-span-12 rounded-xl border border-slate-700 p-4"><p className="font-semibold">Duración</p><div className="flex flex-wrap gap-5"><label className="flex cursor-pointer items-center gap-2"><input type="radio" name="duration" checked={!form.multipleDays} onChange={() => set('multipleDays', false)}/> Un día</label><label className="flex cursor-pointer items-center gap-2"><input type="radio" name="duration" checked={form.multipleDays} onChange={() => set('multipleDays', true)}/> Varios días</label></div><div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3"><div><label className="mb-1 block text-sm font-semibold">Desde (fecha y hora)</label><input type="datetime-local" required min={nowArgentinaLocalMinute()} className={field} value={form.startsAt} onChange={e => set('startsAt',e.target.value)}/>{startDay && <p className="mt-1 text-xs font-semibold capitalize text-cyan-300">{weekday(startDay)}</p>}{startsAtError && <p role="alert" className="mt-1 text-sm text-rose-300">{startsAtError}</p>}</div>{form.multipleDays && <div><label className="mb-1 block text-sm font-semibold">Hasta (fecha)</label><input type="date" required min={startDay || undefined} className={field} value={dateOnly(form.endsAt)} onChange={e => set('endsAt',`${e.target.value}T${form.endTime}`)}/>{lastDay && <p className="mt-1 text-xs font-semibold capitalize text-cyan-300">{weekday(lastDay)}</p>}</div>}<div><label className="mb-1 block text-sm font-semibold">Hora de finalización</label><input type="time" required className={field} value={form.endTime} onChange={e => set('endTime',e.target.value)}/>{endsAtError && <p role="alert" className="mt-1 text-sm text-rose-300">{endsAtError}</p>}</div></div></div><div className="lg:col-span-4"><label className="mb-1 block text-sm font-semibold">Alcance</label><select className={field} value={form.scope} onChange={e => { setForm(old => ({ ...old, scope: e.target.value, careerIds: [], courseIds: [], courseCareerId: '', courseShift: '' })); }}><option value="INSTITUTION">Toda la institución</option><option value="CAREERS">Carreras seleccionadas</option><option value="COURSES">Cursos seleccionados</option></select></div>{form.scope === 'CAREERS' && <p className="lg:col-span-12 text-xs text-amber-200">El alcance por carrera incluye todos sus turnos. Para enviar solamente a un turno, seleccioná «Cursos seleccionados», elegí la carrera y filtrá por turno antes de marcar los cursos.</p>}
{form.scope === 'CAREERS' && <div className="lg:col-span-8"><Checks label="Carreras" values={careers.map(c => c.id)} selected={form.careerIds} onChange={v => set('careerIds',v)} labels={Object.fromEntries(careers.map(c => [c.id,c.nombre]))} allButtons/></div>}{form.scope === 'COURSES' && <div className="lg:col-span-8 space-y-4">
  <label className="block text-sm font-semibold">1. Carrera
    <select className={`${field} mt-2 cursor-pointer`} value={form.courseCareerId} onChange={e => setForm(old => ({ ...old, courseCareerId: e.target.value, courseShift: '', courseIds: [] }))} required>
      <option value="">Seleccionar carrera</option>
      {careers.map(c => <option key={c.id} value={c.id}>{c.nombre}</option>)}
    </select>
  </label>
  {form.courseCareerId && <label className="block text-sm font-semibold">2. Turno (opcional)
    <select className={`${field} mt-2 cursor-pointer`} value={form.courseShift} onChange={e => setForm(old => ({ ...old, courseShift: e.target.value, courseIds: [] }))}>
      <option value="">Todos los turnos</option>
      {SHIFTS.map(s => <option key={s.value} value={s.value}>{s.label}</option>)}
    </select>
    <p className="mt-1 text-xs font-normal text-slate-400">Filtra los cursos para facilitar la selección; solo recibirán el aviso los cursos marcados.</p>
  </label>}
  {form.courseCareerId ? filteredCourses.length ? <Checks label="3. Cursos de esta carrera" values={filteredCourses.map(c => c.id)} selected={form.courseIds} onChange={v => set('courseIds',v)} labels={Object.fromEntries(filteredCourses.map(c => [c.id,`${c.nombre} · ${shiftLabel(c.shift)}`]))} allButtons/> : <p className="text-sm text-amber-300">Esta carrera todavía no tiene cursos disponibles.</p> : <p className="text-sm text-slate-400">Elegí una carrera para mostrar solamente sus cursos.</p>}
</div>}<div className="lg:col-span-12"><Checks label="Destinatarios" values={Object.keys(roleNames)} selected={form.roles} onChange={v => set('roles',v)} labels={roleNames} allButtons/></div>{form.kind === 'SUSPENSION' && <div className="space-y-4 lg:col-span-12 rounded-xl border border-amber-600/30 bg-amber-950/20 p-4"><div><label className="mb-1 block text-sm font-semibold">Motivo de la suspensión</label><select className={field} value={form.suspensionReason} onChange={e => set('suspensionReason',e.target.value)}>{Object.entries(reasonNames).map(([v,label]) => <option key={v} value={v}>{label}</option>)}</select></div><Checks label="Actividades afectadas" values={Object.keys(activityNames)} selected={form.affectedActivities} onChange={v => set('affectedActivities',v)} labels={activityNames} allButtons/><Checks label="Turnos afectados (ninguno = todos)" values={Object.keys(shiftNames)} selected={form.affectedShifts} onChange={v => set('affectedShifts',v)} labels={shiftNames} allButtons/></div>}{error && <p role="alert" className="lg:col-span-12 rounded-lg bg-red-950/50 p-3 text-sm text-red-200">{error}</p>}<div className="lg:col-span-12 flex flex-wrap justify-end gap-2 border-t border-slate-700 pt-4"><button type="button" onClick={onClose} className={`${button} bg-slate-700 hover:bg-slate-600`}>Cerrar</button><button type="submit" disabled={saving} className={`${button} bg-blue-600 hover:bg-blue-500`}>{saving ? 'Guardando...' : initial ? 'Guardar cambios' : 'Publicar comunicación'}</button></div></form></div></div>;
}
function Details({ event, onClose }) {
  return <div className="fixed inset-x-0 bottom-0 top-[76px] z-[100] flex items-start justify-center overflow-y-auto bg-black/75 p-3 sm:p-5" onMouseDown={e => { if(e.target === e.currentTarget) onClose(); }}><div role="dialog" aria-modal="true" className="max-h-[calc(100dvh-96px)] w-full max-w-4xl overflow-y-auto rounded-2xl border border-slate-700 bg-slate-800 p-6 text-white"><div className="flex justify-between gap-3"><h2 className="text-xl font-bold">{(event.kind === 'SUSPENSION' ? `Suspensión · ${reasonNames[event.suspensionReason] || 'Actividades'}` : event.title)}</h2><button onClick={onClose} className="cursor-pointer"><X/></button></div><p className="mt-3 whitespace-pre-wrap text-slate-300">{event.details}</p><div className="mt-4 space-y-2 text-sm"><p><b>Tipo:</b> {event.kind === 'SUSPENSION' ? 'Suspensión' : 'Evento'}</p><p><b>Período:</b> {showDate(event.startsAt)} — {showDate(event.endsAt)}</p>{event.kind === 'EVENT' && <p><b>Lugar:</b> {event.locationType === 'OTHER' ? `${event.venueName || 'Otro lugar'} — ${event.venueAddress || 'Sin dirección'}` : (event.institution?.nombre || 'Institución') + (event.institution?.direccion ? ` — ${event.institution.direccion}` : '')}</p>}<p><b>Alcance:</b> {event.scope === 'INSTITUTION' ? 'Institución' : event.scope === 'CAREERS' ? 'Carreras' : 'Cursos'}</p><p><b>Destinatarios:</b> {(event.audiences || []).map(a => roleNames[a.role] || displayLabel(a.role)).join(', ') || '—'}</p>{event.scope === 'CAREERS' && <p><b>Carreras:</b> {(event.careers || []).map(c => c.career?.nombre || c.careerId).join(', ')}</p>}{event.scope === 'COURSES' && <p><b>Cursos:</b> {(event.courses || []).map(c => `${c.course?.nombre || c.courseId} (${shiftLabel(c.course?.shift)})`).join(', ')}</p>}{event.kind === 'SUSPENSION' && <><p><b>Motivo:</b> {reasonNames[event.suspensionReason] || displayLabel(event.suspensionReason)}</p><p><b>Actividades:</b> {(event.affectedActivities || []).map(a => activityNames[a] || legacyActivityNames[a] || displayLabel(a)).join(', ')}</p><p><b>Turnos:</b> {(event.affectedShifts || []).length ? event.affectedShifts.map(s => shiftNames[s] || displayLabel(s)).join(', ') : 'Todos'}</p></>}{!event.isActive && <p className="text-amber-300"><b>Cancelada:</b> {event.cancellationReason || 'Sin motivo'}</p>}</div><h3 className="mt-6 flex items-center gap-2 font-semibold"><History size={18}/> Revisiones</h3><div className="mt-2 space-y-2">{(event.revisions || []).map(r => <div key={r.id} className="rounded-lg border border-slate-700 p-2 text-sm">Versión {r.version} · {displayLabel(r.action)} · {showDate(r.createdAt)}</div>)}</div></div></div>;
}
function CancellationModal({ event, saving, onClose, onConfirm, error }) {
  const [reason, setReason] = useState('');
  const suspension = event.kind === 'SUSPENSION';
  const title = suspension ? 'Cancelar suspensión de clases' : 'Cancelar evento';
  return (
    <div className="fixed inset-x-0 bottom-0 top-[76px] z-[110] flex items-center justify-center overflow-y-auto bg-black/80 p-4" onMouseDown={e => { if (e.target === e.currentTarget && !saving) onClose(); }}>
      <div role="dialog" aria-modal="true" aria-labelledby="cancel-communication-title" className="w-full max-w-lg rounded-2xl border border-slate-600 bg-slate-800 p-6 text-white shadow-2xl">
        <div className="flex items-start justify-between gap-3">
          <h2 id="cancel-communication-title" className="text-xl font-bold">{title}</h2>
          <button type="button" aria-label="Cerrar" disabled={saving} onClick={onClose} className="cursor-pointer rounded-lg p-1 hover:bg-slate-700"><X size={20}/></button>
        </div>
        <p className="mt-3 text-sm text-slate-200">¿Confirmás la cancelación de <strong>{event.title}</strong>?</p>
        <p className="mt-2 text-sm text-amber-200">{suspension
          ? 'Los destinatarios recibirán un aviso de que la suspensión fue cancelada y las clases se desarrollarán normalmente según el horario habitual, salvo otra comunicación.'
          : 'Los destinatarios recibirán un aviso de que el evento fue cancelado y no se realizará.'}</p>
        <label htmlFor="cancellation-reason" className="mt-5 block text-sm font-semibold">Motivo <span className="font-normal text-slate-400">(opcional)</span></label>
        <textarea id="cancellation-reason" rows={3} maxLength={2000} value={reason} onChange={e => setReason(e.target.value)} placeholder="Podés explicar el motivo de la cancelación..." className={`${field} mt-2`}/>
        {error && <p role="alert" className="mt-3 text-sm text-red-300">{error}</p>}
        <div className="mt-6 flex flex-wrap justify-end gap-2">
          <button type="button" disabled={saving} onClick={onClose} className={`${button} bg-slate-700 hover:bg-slate-600`}>Volver</button>
          <button type="button" disabled={saving} onClick={() => onConfirm(reason.trim())} className={`${button} bg-amber-700 hover:bg-amber-600`}>{saving ? 'Cancelando...' : 'Confirmar cancelación'}</button>
        </div>
      </div>
    </div>
  );
}

export default function InstitutionCommunicationsView() {
  const { token, user } = useContext(AuthContext);
  const manager = isManager(user), deleteAllowed = canDelete(user);
  const { data, isLoading, error, refetch } = useInstitutionCommunications(token);
  const { data: options, error: optionsError } = useInstitutionCommunicationOptions(token, manager);
  const actions = useInstitutionCommunicationActions(token);
  const [tab,setTab] = useState('EVENT');
  const [archive,setArchive] = useState(false);
  const [editor,setEditor] = useState(null);
  const [detail,setDetail] = useState(null);
  const [message,setMessage] = useState('');
  const [cancelling,setCancelling] = useState(null);
  const [cancelError,setCancelError] = useState('');
  const [removing,setRemoving] = useState(null);
  const [removeError,setRemoveError] = useState('');
  const [busy,setBusy] = useState(false);
  const events = Array.isArray(data) ? data : Array.isArray(data?.data) ? data.data : [];
  const list = useMemo(() => events.filter(e => (e.kind || 'EVENT') === tab && (archive ? (!e.isActive || new Date(e.endsAt) < new Date()) : (e.isActive && new Date(e.endsAt) >= new Date()))).sort((a,b) => new Date(b.startsAt)-new Date(a.startsAt)), [events, tab, archive]);
  const save = async payload => { setBusy(true); setMessage(''); try { if(editor?.id) await actions.update.mutateAsync({ id: editor.id, data: payload }); else await actions.create.mutateAsync(payload); setEditor(null); setMessage('Comunicación guardada correctamente.'); } catch(e) { setMessage(e.message); } finally { setBusy(false); } };
  const cancel = async reason => { if (!cancelling) return; setCancelError(''); try { await actions.cancel.mutateAsync({ id: cancelling.id, reason }); setCancelling(null); setMessage('Comunicación cancelada. Se generaron las notificaciones para los destinatarios.'); } catch(err) { setCancelError(err.message || 'No se pudo cancelar la comunicación.'); } };
  const remove = async () => { if (!removing || actions.remove.isPending) return; setRemoveError(''); try { await actions.remove.mutateAsync(removing.id); setRemoving(null); setMessage('Comunicación retirada del historial.'); } catch(err) { setRemoveError(err.message || 'No se pudo eliminar la comunicación del historial.'); } };
  return <div className="w-full min-w-0 space-y-6 pb-8 text-white"><div className="flex flex-wrap items-center justify-between gap-3"><div><h1 className="text-2xl font-bold">Comunicaciones institucionales</h1><p className="mt-1 text-sm text-slate-300">Eventos, suspensiones, destinatarios e historial.</p></div><div className="flex flex-wrap gap-2"><button onClick={() => refetch()} className={`${button} border border-slate-600 bg-slate-800`}>Actualizar</button>{manager && <button onClick={() => { setEditor({ kind: tab }); setMessage(''); }} className={`${button} flex items-center gap-2 bg-blue-600 hover:bg-blue-500`}><Plus size={17}/> Nueva comunicación</button>}</div></div><div className="flex flex-wrap gap-2 border-b border-slate-700 pb-3"><button onClick={() => setTab('EVENT')} className={`${button} flex items-center gap-2 ${tab==='EVENT' ? 'bg-blue-600' : 'bg-slate-800'}`}><CalendarDays size={18}/> Eventos</button><button onClick={() => setTab('SUSPENSION')} className={`${button} flex items-center gap-2 ${tab==='SUSPENSION' ? 'bg-blue-600' : 'bg-slate-800'}`}><CalendarOff size={18}/> Suspensiones</button><span className="mx-1 w-px bg-slate-600"/><button onClick={() => setArchive(false)} className={`${button} ${!archive ? 'bg-slate-600' : 'bg-slate-800'}`}>Vigentes</button><button onClick={() => setArchive(true)} className={`${button} ${archive ? 'bg-slate-600' : 'bg-slate-800'}`}>Historial</button></div>{message && <div role="status" className="rounded-xl border border-blue-700/50 bg-blue-950/50 p-3 text-sm">{message}</div>}{error && <div role="alert" className="rounded-xl bg-red-950/60 p-3 text-red-200">{error.message}</div>}{optionsError && manager && <div role="alert" className="rounded-xl bg-amber-950/60 p-3 text-amber-200">No se pudieron cargar las opciones para publicar: {optionsError.message}</div>}{isLoading ? <p>Cargando comunicaciones...</p> : !list.length ? <p className="rounded-xl border border-slate-700 bg-slate-900/70 p-8 text-center text-slate-300">No hay {tab === 'EVENT' ? 'eventos' : 'suspensiones'} {archive ? 'en el historial' : 'vigentes'}.</p> : <div className="grid gap-4 lg:grid-cols-2 xl:grid-cols-3">{list.map(e => <article key={e.id} className="eq-glass-card rounded-2xl border border-slate-700 bg-slate-900/80 p-5 shadow-lg"><div className="flex items-start justify-between gap-3"><h2 className="text-lg font-semibold">{e.kind === 'SUSPENSION' ? `Suspensión · ${reasonNames[e.suspensionReason] || 'Actividades'}` : e.title}</h2><span className={`rounded-full px-2 py-1 text-xs ${e.isActive ? 'bg-blue-900/60 text-blue-200' : 'bg-amber-900/60 text-amber-200'}`}>{e.isActive ? (new Date(e.endsAt) < new Date() ? 'Finalizada' : 'Vigente') : 'Cancelada'}</span></div><p className="mt-2 line-clamp-3 whitespace-pre-wrap text-sm text-slate-300">{e.details}</p><p className="mt-3 text-xs text-slate-400">{showDate(e.startsAt)} — {showDate(e.endsAt)}</p><div className="mt-4 flex flex-wrap gap-2"><button onClick={() => setDetail(e)} className={`${button} flex items-center gap-1 bg-slate-700 text-sm hover:bg-slate-600`}><Eye size={16}/> Ver detalle</button>{manager && e.isActive && new Date(e.endsAt) >= new Date() && <><button onClick={() => setEditor(e)} className={`${button} flex items-center gap-1 bg-blue-800 text-sm hover:bg-blue-700`}><Pencil size={16}/> Editar</button><button onClick={() => { setCancelError(''); setCancelling(e); }} className={`${button} flex items-center gap-1 bg-amber-800 text-sm hover:bg-amber-700`}><XCircle size={16}/> {e.kind === 'SUSPENSION' ? 'Cancelar suspensión de clases' : 'Cancelar evento'}</button></>}{archive && deleteAllowed && <button onClick={() => { setMessage(''); setRemoveError(''); setRemoving(e); }} className={`${button} flex items-center gap-1 bg-red-900 text-sm hover:bg-red-800`}><Trash2 size={16}/> Eliminar</button>}</div></article>)}</div>}{editor && options && <Editor key={editor.id || `new-${editor.kind}`} defaultKind={editor.kind} initial={editor.id ? editor : null} options={options} saving={busy} onSave={save} onClose={() => { if(!busy) setEditor(null); }}/>}{detail && <Details event={detail} onClose={() => setDetail(null)}/>}
    <NoticeConfirmModal
      open={Boolean(removing)}
      title="Eliminar comunicación del historial"
      description="¿Querés retirar esta comunicación del historial visible? El registro se conserva en la base de datos y no puede recuperarse desde esta pantalla."
      subject={removing ? (removing.kind === 'SUSPENSION' ? `Suspensión #${removing.id}` : `Evento #${removing.id}`) + ` · ${removing.title || reasonNames[removing.suspensionReason] || 'Comunicación'}` : ''}
      confirmLabel="Eliminar del historial"
      busy={actions.remove.isPending}
      error={removeError}
      onCancel={() => { if (!actions.remove.isPending) { setRemoving(null); setRemoveError(''); } }}
      onConfirm={remove}
    />
    {cancelling && <CancellationModal key={cancelling.id} event={cancelling} saving={actions.cancel.isPending} error={cancelError} onClose={() => { if (!actions.cancel.isPending) setCancelling(null); }} onConfirm={cancel}/>}</div>;
}
