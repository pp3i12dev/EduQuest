import { notificationService } from './notification.service.js';
import { requireCurrentOrFutureDate, requireFutureClassStart } from '../utils/institutionDate.js';

import { earlyNoticeRepository as repo, createNoticeWithClasses } from '../repositories/earlyNotice.repository.js';
import { fcmMessaging as admin } from './firebaseAdmin.service.js';


class HttpError extends Error {
    constructor(status, message) {
        super(message);
        this.status = status;
    }
}

const fail = (status, message) => {
    throw new HttpError(status, message);
};

const integer = (value, field) => {
    const number = Number(value);

    if (!Number.isSafeInteger(number) || number <= 0) {
        fail(400, `${field} debe ser un entero positivo`);
    }

    return number;
};

const has = (obj, key) =>
    Object.prototype.hasOwnProperty.call(obj, key);

const TYPES = ['ABSENCE', 'LATE_ARRIVAL', 'ATTENDANCE_CONFIRMED', 'VIRTUAL_SYNCHRONOUS', 'VIRTUAL_ASYNCHRONOUS'];
const STATUSES = ['PENDING', 'CONFIRMED', 'REJECTED'];

const DAYS = [
    'DOMINGO',
    'LUNES',
    'MARTES',
    'MIERCOLES',
    'JUEVES',
    'VIERNES',
    'SABADO',
];

const parseDate = (value) => {
    if (
        typeof value !== 'string' ||
        !/^\d{4}-\d{2}-\d{2}$/.test(value)
    ) {
        fail(400, 'La fecha debe tener formato YYYY-MM-DD');
    }

    const date = new Date(`${value}T00:00:00.000Z`);

    if (
        Number.isNaN(date.getTime()) ||
        date.toISOString().slice(0, 10) !== value
    ) {
        fail(400, 'Fecha inválida');
    }

    return date;
};

const cleanReason = (value) => {
    if (typeof value !== 'string' || !value.trim()) {
        fail(400, 'El motivo es obligatorio');
    }

    const reason = value.trim();

    if (reason.length > 2000) {
        fail(400, 'El motivo no puede superar 2000 caracteres');
    }

    return reason;
};

/**
- Valida la hora estimada de llegada frente al horario de clase.
- Se guarda como texto HH:mm para conservar el formato del horario.
 */
const validateEstimatedArrival = (type, value, startTime, endTime) => {
    if (type !== 'LATE_ARRIVAL') {
        return null;
    }

    if (
        typeof value !== 'string' ||
        !/^([01]\d|2[0-3]):[0-5]\d$/.test(value)
    ) {
        fail(
            400,
            'La hora estimada de llegada es obligatoria y debe tener formato HH:mm'
        );
    }

    const toMinutes = (time) => {
        if (
            typeof time !== 'string' ||
            !/^([01]\d|2[0-3]):[0-5]\d$/.test(time)
        ) {
            fail(
                409,
                'El horario de clase registrado no tiene un formato válido'
            );
        }

        const [hours, minutes] = time.split(':').map(Number);

        return hours * 60 + minutes;
    };

    const arrival = toMinutes(value);
    const start = toMinutes(startTime);
    const end = toMinutes(endTime);

    if (end <= start) {
        fail(
            409,
            'El horario de clase debe terminar después de comenzar'
        );
    }

    if (arrival <= start || arrival >= end) {
        fail(
            400,
            'La llegada estimada debe ser posterior al inicio y anterior al fin de la clase'
        );
    }

    return value;
};

const getContext = async (jwtUser) => {
    const id = Number(
        jwtUser?.id ?? jwtUser?.userId ?? jwtUser?.sub
    );

    if (!Number.isSafeInteger(id) || id <= 0) {
        fail(401, 'La sesión no contiene un usuario válido');
    }

    const user = await repo.findUser(id);

    if (!user || !user.isActive) {
        fail(401, 'Usuario inexistente o inactivo');
    }

    const roles = [];

    if (user.directorProfile) {
        roles.push('DIRECTOR');
    }

    if (user.preceptorProfile) {
        roles.push('PRECEPTOR');
    }

    if (user.teacherProfile) {
        roles.push('TEACHER');
    }

    if (user.studentProfile) {
        roles.push('STUDENT');
    }

    return {
        id: user.id,
        institutionId: user.institutionId,
        isSuperAdmin: user.isSuperAdmin === true,
        roles,
        teacherProfileId: user.teacherProfile?.id ?? null,
    };
};

const isAuthority = (user) =>
    user.isSuperAdmin ||
    user.roles.includes('DIRECTOR') ||
    user.roles.includes('PRECEPTOR');

// Hora civil de la institución (Argentina). La fecha Prisma @db.Date se compara en UTC.
const academicNow = () => {
    const parts = Object.fromEntries(new Intl.DateTimeFormat('en-CA', {
        timeZone: 'America/Argentina/Buenos_Aires', year: 'numeric', month: '2-digit',
        day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23',
    }).formatToParts(new Date()).filter(p => p.type !== 'literal').map(p => [p.type, p.value]));
    return { date: new Date(`${parts.year}-${parts.month}-${parts.day}T00:00:00.000Z`),
        time: `${parts.hour}:${parts.minute}` };
};

// [NUEVO - LÍMITE DE CANCELACIÓN 1H] Constante y helpers para calcular minutos restantes hasta el inicio de clase.
const ONE_HOUR_IN_MINUTES = 60;

const toMinutesOfDay = (hhmm) => {
    if (typeof hhmm !== 'string' || !/^([01]\d|2[0-3]):[0-5]\d$/.test(hhmm)) {
        return null;
    }
    const [hours, minutes] = hhmm.split(':').map(Number);
    return hours * 60 + minutes;
};

// [NUEVO - LÍMITE DE CANCELACIÓN 1H] Impide cancelar un aviso si falta menos de 1 hora para alguna clase afectada.
const assertCanCancelBeforeOneHour = async (notice) => {
    const now = academicNow();
    const nowMinutes = toMinutesOfDay(now.time);
    if (nowMinutes === null) return;

    const affected = typeof repo.findNoticeClasses === 'function'
        ? await repo.findNoticeClasses(notice.id)
        : (Array.isArray(notice.affectedClasses) ? notice.affectedClasses : []);

    const targets = affected.length > 0
        ? affected
        : [{ classDate: notice.classDate, startTime: notice.startTime }];

    for (const cls of targets) {
        if (!cls?.classDate || !cls?.startTime) continue;

        const clsDate = new Date(cls.classDate);
        const clsDayUtc = new Date(Date.UTC(clsDate.getUTCFullYear(), clsDate.getUTCMonth(), clsDate.getUTCDate()));
        const startMinutes = toMinutesOfDay(cls.startTime);
        if (startMinutes === null) continue;

        const dayDiff = Math.round((clsDayUtc.getTime() - now.date.getTime()) / 86400000);
        const minutesUntilStart = dayDiff * 1440 + (startMinutes - nowMinutes);

        if (minutesUntilStart < ONE_HOUR_IN_MINUTES) {
            fail(
                409,
                'No se puede cancelar el aviso: falta menos de 1 hora para el inicio de una clase afectada'
            );
        }
    }
};

// Vigente hasta la hora final de la última clase afectada; avisos históricos
// sin filas EarlyNoticeClass usan su fecha y horario original.
const futureClassFilter = () => {
    const { date, time } = academicNow();
    return { OR: [
        { affectedClasses: { some: { OR: [
            { classDate: { gt: date } },
            { classDate: date, endTime: { gt: time } },
        ] } } },
        { affectedClasses: { none: {} }, OR: [
            { classDate: { gt: date } },
            { classDate: date, endTime: { gt: time } },
        ] },
    ] };
};

const canCreateNotices = (user) =>
    isAuthority(user) ||
    user.roles.includes('TEACHER');

const isResponsibleTeacher = (user, notice) =>
    user.roles.includes('TEACHER') &&
    notice.teacherUserId === user.id;

const isStudentOnly = (user) =>
    !user.isSuperAdmin &&
    user.roles.includes('STUDENT') &&
    !user.roles.includes('TEACHER') &&
    !user.roles.includes('DIRECTOR') &&
    !user.roles.includes('PRECEPTOR');

const checkInstitution = (user, institutionId) => {
    if (
        !user.isSuperAdmin &&
        user.institutionId !== institutionId
    ) {
        fail(403, 'No tenés acceso a esta institución');
    }
};

const checkNoticeAccess = (user, notice) => {
    if (!notice) {
        fail(404, 'Aviso no encontrado');
    }

    checkInstitution(user, notice.institutionId);
};

const loadNotice = async (user, id) => {
    const notice = await repo.findById(
        integer(id, 'id')
    );

    checkNoticeAccess(user, notice);

    return notice;
};

/**
- Verifica que una asignación docente y un horario
- puedan utilizarse para crear o modificar un aviso.
 */
const validateAssignment = async (
    user,
    teacherSubjectId,
    scheduleId,
    classDate
) => {
    const assignment = await repo.findAssignment(
        integer(teacherSubjectId, 'teacherSubjectId')
    );

    if (!assignment) {
        fail(404, 'Asignación docente no encontrada');
    }

    const institutionId = assignment.course.institutionId;

    let schedule = null;
    
    // Intentamos buscar el horario enviado por el frontend
    if (scheduleId && scheduleId !== 1) {
        schedule = await repo.findSchedule(integer(scheduleId, 'scheduleId'));
    }

    // Si no viene un ID válido o el 1 por defecto, buscamos el primer horario disponible para esta asignación y día
    if (!schedule) {
        const dateParsed = parseDate(classDate);
        const diaSemana = DAYS[dateParsed.getUTCDay()];
        
        // Buscamos los horarios de esta asignación docente
        const schedules = typeof repo.findSchedulesByAssignment === 'function' 
            ? await repo.findSchedulesByAssignment(assignment.id) 
            : [];
        
        // Filtramos por el día de la semana correspondiente a la fecha elegida
        schedule = schedules.find(s => s.day === diaSemana) || schedules[0];
    }

    if (!schedule) {
        fail(404, 'No se encontró un horario configurado para esta materia en la fecha seleccionada');
    }

    const date = parseDate(classDate);
    // También se aplica a avisos múltiples y al editor de clases afectadas.
    requireFutureClassStart(classDate, schedule.startTime);

    return {
        assignment,
        schedule,
        date,
        institutionId,
    };
};

export const earlyNoticeService = {
    /** Crea un aviso para clases concretas del mismo docente, en varios cursos/materias. */
    async createMultiple(jwtUser, body) {
        const user = await getContext(jwtUser);
        if (!canCreateNotices(user)) fail(403, 'No tenés permisos para crear avisos');
        if (!TYPES.includes(body?.type)) fail(400, 'Tipo de aviso inválido');
        if (!Array.isArray(body?.classes) || !body.classes.length || body.classes.length > 120) {
            fail(400, 'Seleccioná entre 1 y 120 clases');
        }
        const periodStart = parseDate(body.periodStart);
        const periodEnd = parseDate(body.periodEnd || body.periodStart);
        requireCurrentOrFutureDate(body.periodStart, 'El comienzo del período');
        const span = Math.round((periodEnd - periodStart) / 86400000);
        if (span < 0 || span > 90) fail(400, 'El período debe tener entre 1 y 91 días inclusive');
        const reason = cleanReason(body.reason);
        const classes = [];
        const seen = new Set();
        let teacherId = null;
        let teacherUserId = null;
        let institutionId = null;
        const assignmentById = new Map();
        for (const row of body.classes) {
            if (!row || typeof row !== 'object') fail(400, 'Clase inválida');
            const teacherSubjectId = integer(row.teacherSubjectId ?? body.teacherSubjectId, 'teacherSubjectId');
            const { assignment, schedule, date, institutionId: inst } = await validateAssignment(
                user, teacherSubjectId, row.scheduleId, row.classDate
            );
            if (date < periodStart || date > periodEnd) fail(400, 'Hay clases fuera del período indicado');
            if (teacherId !== null && teacherId !== assignment.teacherId) {
                fail(400, 'Todas las clases deben pertenecer al mismo docente');
            }
            if (institutionId !== null && institutionId !== inst) {
                fail(400, 'No se pueden combinar instituciones');
            }
            teacherId = assignment.teacherId;
            teacherUserId = assignment.teacher.userId;
            institutionId = inst;
            assignmentById.set(assignment.id, assignment);
            const key = `${assignment.id}:${schedule.id}:${row.classDate}`;
            if (seen.has(key)) fail(400, 'Hay clases duplicadas');
            seen.add(key);
            classes.push({
                teacherSubjectId: assignment.id, scheduleId: schedule.id,
                classDate: date, day: schedule.day, shift: schedule.shift,
                modality: schedule.modality,
                startTime: schedule.startTime, endTime: schedule.endTime,
            });
        }
        classes.sort((a, b) => a.classDate - b.classDate || a.startTime.localeCompare(b.startTime));
        const first = classes[0];
        const firstAssignment = assignmentById.get(first.teacherSubjectId);
        const isOwnTeacher = user.roles.includes('TEACHER') && user.teacherProfileId === teacherId;
        const status = isOwnTeacher ? 'CONFIRMED' : 'PENDING';
        let estimatedArrivalTime = null;
        if (body.type === 'LATE_ARRIVAL') {
            for (const item of classes) {
                estimatedArrivalTime = validateEstimatedArrival(
                    body.type, body.estimatedArrivalTime, item.startTime, item.endTime
                );
            }
        }
        const virtualMeetingUrl = body.type === 'VIRTUAL_SYNCHRONOUS'
            ? String(body.virtualMeetingUrl || '').trim() : null;
        const virtualInstructions = body.type === 'VIRTUAL_ASYNCHRONOUS'
            ? String(body.virtualInstructions || '').trim() : null;
        if (body.type === 'VIRTUAL_SYNCHRONOUS') {
            try {
                const url = new URL(virtualMeetingUrl);
                if (!['https:', 'http:'].includes(url.protocol)) throw new Error();
            } catch { fail(400, 'Ingresá un enlace válido de videollamada (https://...)'); }
        }
        if (body.type === 'VIRTUAL_ASYNCHRONOUS' && !virtualInstructions) {
            fail(400, 'Indicá el material o las instrucciones de la clase virtual');
        }
        if (virtualInstructions?.length > 5000) fail(400, 'Instrucciones demasiado extensas');
        const data = {
            type: body.type, status, reason, estimatedArrivalTime,
            virtualMeetingUrl, virtualInstructions,
            institutionId, teacherSubjectId: first.teacherSubjectId,
            subjectId: firstAssignment.subjectId, courseId: firstAssignment.courseId,
            teacherUserId, createdById: user.id, updatedById: user.id,
            classDate: first.classDate, periodStart, periodEnd,
            scheduleId: first.scheduleId, day: first.day, shift: first.shift,
            startTime: first.startTime, endTime: first.endTime,
            ...(status === 'CONFIRMED' ? { confirmedById: user.id, confirmedAt: new Date() } : {}),
        };
        const notice = await createNoticeWithClasses(data, classes, user.id);
        await notificationService.safePublish(notice);
        // Notificar a cada curso afectado por el conjunto de clases
        const uniqueCourseIds = [...new Set(classes.map(c => c.courseId))];
        for (const cId of uniqueCourseIds) {
            await sendPushNotificationToCourse(
                cId,
                'Nueva Alerta Temprana',
                `Se han emitido avisos académicos para tu curso.`,
                notice.id
            );
        }
        return { ...notice, affectedClasses: classes, revision: 1 };
    },

    /** Edita período y selección de clases de forma atómica y versionada. */
    async updateMultiple(jwtUser, id, body) {
        const user = await getContext(jwtUser);
        const notice = await loadNotice(user, id);
        if (!notice.isActive || notice.deletedAt) fail(409, 'No se puede editar un aviso inactivo');
        const responsible = isResponsibleTeacher(user, notice);
        if (!responsible && !isAuthority(user)) fail(403, 'No tenés permisos para editar este aviso');
        if (notice.status === 'REJECTED') fail(409, 'No se pueden editar avisos rechazados');
        if (!TYPES.includes(body?.type)) fail(400, 'Tipo de aviso inválido');
        if (!Array.isArray(body.classes) || body.classes.length < 1 || body.classes.length > 120) {
            fail(400, 'Seleccioná entre 1 y 120 clases');
        }
        const periodStart = parseDate(body.periodStart);
        const periodEnd = parseDate(body.periodEnd || body.periodStart);
        requireCurrentOrFutureDate(body.periodStart, 'El comienzo del período');
        const span = Math.round((periodEnd - periodStart) / 86400000);
        if (span < 0 || span > 90) fail(400, 'El período debe tener entre 1 y 91 días inclusive');
        const classes = [];
        const assignments = new Map();
        const seen = new Set();
        for (const row of body.classes) {
            if (!row || typeof row !== 'object') fail(400, 'Clase inválida');
            const validated = await validateAssignment(user, row.teacherSubjectId, row.scheduleId, row.classDate);
            const { assignment, schedule, date, institutionId } = validated;
            if (institutionId !== notice.institutionId || assignment.teacher.userId !== notice.teacherUserId) {
                fail(400, 'No se puede cambiar el docente ni la institución del aviso');
            }
            if (date < periodStart || date > periodEnd) fail(400, 'Hay clases fuera del período indicado');
            const key = `${assignment.id}:${schedule.id}:${date.toISOString().slice(0,10)}`;
            if (seen.has(key)) fail(400, 'Hay clases duplicadas');
            seen.add(key);
            assignments.set(assignment.id, assignment);
            classes.push({
                teacherSubjectId: assignment.id, scheduleId: schedule.id, classDate: date,
                day: schedule.day, shift: schedule.shift, modality: schedule.modality, startTime: schedule.startTime, endTime: schedule.endTime,
            });
        }
        classes.sort((a,b) => a.classDate - b.classDate || a.startTime.localeCompare(b.startTime));
        const first = classes[0];
        const firstAssignment = assignments.get(first.teacherSubjectId);
        const reason = cleanReason(body.reason);
        const estimatedArrivalTime = body.type === 'LATE_ARRIVAL'
            ? classes.reduce((_, c) => validateEstimatedArrival(body.type, body.estimatedArrivalTime, c.startTime, c.endTime), null)
            : null;
        const virtualMeetingUrl = body.type === 'VIRTUAL_SYNCHRONOUS' ? String(body.virtualMeetingUrl || '').trim() : null;
        const virtualInstructions = body.type === 'VIRTUAL_ASYNCHRONOUS' ? String(body.virtualInstructions || '').trim() : null;
        if (body.type === 'VIRTUAL_SYNCHRONOUS') {
            try { const url = new URL(virtualMeetingUrl); if (!['https:', 'http:'].includes(url.protocol)) throw new Error(); }
            catch { fail(400, 'Ingresá un enlace de videollamada válido'); }
        }
        if (body.type === 'VIRTUAL_ASYNCHRONOUS' && !virtualInstructions) fail(400, 'Indicá las instrucciones o materiales');
        if (virtualInstructions?.length > 5000) fail(400, 'Instrucciones demasiado extensas');
        // Cambios realizados por autoridades requieren nueva confirmación docente.
        const newStatus = responsible ? notice.status : 'PENDING';
        const data = {
            type: body.type, reason, periodStart, periodEnd, estimatedArrivalTime,
            virtualMeetingUrl, virtualInstructions, classDate: first.classDate,
            teacherSubjectId: first.teacherSubjectId, subjectId: firstAssignment.subjectId,
            courseId: firstAssignment.courseId, scheduleId: first.scheduleId,
            day: first.day, shift: first.shift, startTime: first.startTime, endTime: first.endTime,
            status: newStatus, updatedById: user.id,
            ...(newStatus === 'PENDING' ? { confirmedAt: null, confirmedById: null, rejectedAt: null, rejectionReason: null } : {}),
        };
        const { notice: updated, version } = await repo.replaceClassesWithRevision(notice.id, data, classes, user.id);
        await notificationService.safePublish(updated, { event: 'UPDATED', revision: version });
        return updated;
    },

    /**
- Opciones para el formulario de creación.
     *
- SUPER_ADMIN:
-   Todas las instituciones.
     *
- DIRECTOR / PRECEPTOR:
-   Todas las asignaciones vigentes de su institución.
     *
- TEACHER:
-   Solo sus asignaciones vigentes.
     *
- STUDENT:
-   Sin autorización.
     */
    async getCreationOptions(jwtUser) {
        const user = await getContext(jwtUser);

        if (!canCreateNotices(user)) {
            fail(
                403,
                'No tenés permisos para crear avisos tempranos'
            );
        }

        if (
            !user.isSuperAdmin &&
            !user.institutionId
        ) {
            fail(
                403,
                'Usuario sin institución asignada'
            );
        }

        const teacherProfileId =
            isAuthority(user)
                ? null
                : user.teacherProfileId;

        if (
            !isAuthority(user) &&
            !teacherProfileId
        ) {
            fail(
                403,
                'No tenés un perfil docente válido'
            );
        }

        return repo.listCreationOptions({
            institutionId: user.isSuperAdmin
                ? null
                : user.institutionId,

            teacherProfileId,
        });
    },

    /**
- Listado de avisos.
     *
- Los estudiantes solo reciben avisos confirmados.
- Las autoridades y docentes pueden consultar
- los estados del proceso de validación.
     */
    async list(jwtUser, query = {}) {
        const user = await getContext(jwtUser);

        const page = Math.max(
            1,
            Number(query.page) || 1
        );

        const limit = Math.min(
            100,
            Math.max(1, Number(query.limit) || 20)
        );

        const where = {};

        if (user.isSuperAdmin) {
            if (query.institutionId) {
                where.institutionId = integer(
                    query.institutionId,
                    'institutionId'
                );
            }
        } else {
            if (!user.institutionId) {
                fail(
                    403,
                    'Usuario sin institución asignada'
                );
            }

            where.institutionId =
                user.institutionId;
        }

        if (query.status) {
            if (!STATUSES.includes(query.status)) {
                fail(400, 'Estado inválido');
            }

            where.status = query.status;
        }

        if (isStudentOnly(user)) {
            // El alumnado ve los avisos de sus cursos en todas sus etapas.
            // Los PENDING son provisorios y los REJECTED informan la rectificación.
            // Se conserva estrictamente el filtro por matrícula, sin exponer
            // avisos de cursos ajenos.
            where.OR = [
                { course: { students: { some: { student: { userId: user.id } } } } },
                { affectedClasses: { some: { teacherSubject: { course: { students: { some: { student: { userId: user.id } } } } } } } },
            ];
        }

        if (query.courseId) {
            where.courseId = integer(
                query.courseId,
                'courseId'
            );
        }

        if (query.teacherSubjectId) {
            where.teacherSubjectId = integer(
                query.teacherSubjectId,
                'teacherSubjectId'
            );
        }

        if (query.classDate) {
            where.classDate = parseDate(
                query.classDate
            );
        }

        // Docentes sin rol administrativo: únicamente avisos propios.
        if (!isAuthority(user) && !isStudentOnly(user)) {
            if (!user.roles.includes('TEACHER')) fail(403, 'Sin permisos para consultar avisos');
            where.teacherUserId = user.id;
        }

        // Por defecto se muestran solo avisos vigentes; el historial es separado.
        // El borrado lógico nunca debe exponer datos eliminados.
        where.deletedAt = null;
        const mode = query.mode || 'active';
        if (!['active', 'history'].includes(mode)) fail(400, 'Modo inválido');
        const future = futureClassFilter();
        if (mode === 'active') {
            where.AND = [future];
            where.isActive = true;
        } else {
            where.AND = [{ OR: [{ NOT: future }, { isActive: false }] }];
        }

        const skip = (page - 1) * limit;

        const [data, total] = await Promise.all([
            repo.findMany(where, skip, limit),
            repo.count(where),
        ]);

        return {
            data,

            pagination: {
                page,
                limit,
                total,
                totalPages: Math.ceil(
                    total / limit
                ),
            },
        };
    },

    /**
- Consulta de un aviso concreto.
     */
    async getById(jwtUser, id) {
        const user = await getContext(jwtUser);
        const notice = await loadNotice(user, id);

        if (notice.deletedAt) fail(404, 'Aviso no encontrado');
        if (!isAuthority(user) && !isStudentOnly(user) &&
            (!user.roles.includes('TEACHER') || notice.teacherUserId !== user.id)) {
            fail(404, 'Aviso no encontrado');
        }

        // Los avisos desactivados siguen siendo consultables en el historial,
        // respetando los permisos de rol y la visibilidad del alumnado.

        if (
            isStudentOnly(user) &&
            (notice.status !== 'CONFIRMED' ||
                !(await repo.isStudentEnrolled(notice.courseId, user.id)) &&
                !(await Promise.all((notice.classes || []).map((c) => repo.isStudentEnrolled(c.teacherSubject.course.id, user.id)))).some(Boolean))
        ) {
            fail(404, 'Aviso no encontrado');
        }

        return notice;
    },

    /**
- Creación de avisos.
     *
- Si lo crea el docente responsable:
-   CONFIRMED.
     *
- Si lo crea una autoridad:
-   PENDING.
     */
    async create(jwtUser, body) {
        const user = await getContext(jwtUser);

        if (!canCreateNotices(user)) {
            fail(
                403,
                'No tenés permisos para crear avisos'
            );
        }

        if (!TYPES.includes(body?.type)) {
            fail(400, 'Tipo de aviso inválido');
        }

        const {
            assignment,
            schedule,
            date,
            institutionId,
        } = await validateAssignment(
            user,
            body.teacherSubjectId,
            body.scheduleId,
            body.classDate
        );

        const isOwnTeacher =
            user.roles.includes('TEACHER') &&
            user.teacherProfileId ===
            assignment.teacherId;

        const status = isOwnTeacher
            ? 'CONFIRMED'
            : 'PENDING';

        const createdNotice = await repo.create({
            type: body.type,
            status,
            classDate: date,
            reason: cleanReason(body.reason),

            estimatedArrivalTime: validateEstimatedArrival(
                body.type,
                body.estimatedArrivalTime,
                schedule.startTime,
                schedule.endTime
            ),

            institutionId,

            teacherSubjectId: assignment.id,
            subjectId: assignment.subjectId,
            courseId: assignment.courseId,

            scheduleId: schedule.id,
            day: schedule.day,
            shift: schedule.shift,
            startTime: schedule.startTime,
            endTime: schedule.endTime,

            teacherUserId:
                assignment.teacher.userId,

            createdById: user.id,
            updatedById: user.id,

            ...(status === 'CONFIRMED'
                ? {
                    confirmedById: user.id,
                    confirmedAt: new Date(),
                }
                : {}),
        });

        // El registro del aviso no se pierde si falla la creación de notificaciones.
        await notificationService.safePublish(createdNotice);
        // Disparar notificación push al curso específico
        await sendPushNotificationToCourse(
            assignment.courseId,
            'Nueva Alerta Temprana',
            `Se ha emitido un aviso para tu curso: ${createdNotice.reason}`,
            createdNotice.id
        );
        return createdNotice;
    },

    /**
- Edición de avisos.
     *
- Pendiente:
-   Autoridad o docente responsable.
     *
- Confirmado:
-   Solo docente responsable.
     *
- Rechazado:
-   Solo docente responsable, por ahora.
     *
- El reenvío de rechazados se implementará
- como una operación independiente.
     */
    async update(jwtUser, id, body) {
        const user = await getContext(jwtUser);
        const notice = await loadNotice(user, id);

        if (!notice.isActive) {
            fail(
                409,
                'No se puede editar un aviso desactivado'
            );
        }

        const responsible =
            isResponsibleTeacher(user, notice);

        if (
            !responsible &&
            !(
                isAuthority(user) &&
                notice.status === 'PENDING'
            )
        ) {
            fail(
                403,
                'No tenés permisos para editar este aviso'
            );
        }

        if (
            notice.status === 'CONFIRMED' &&
            !responsible
        ) {
            fail(
                403,
                'Solo el docente puede editar un aviso confirmado'
            );
        }

        // El formulario heredado no debe cambiar solo la primera clase de un aviso multiclase.
        if (has(body, 'classDate') || has(body, 'scheduleId')) {
            fail(409, 'La edición de fechas u horarios requiere el editor de clases afectadas; esta versión permite editar los demás datos');
        }

        const data = {
            updatedById: user.id,
        };

        if (has(body, 'reason')) {
            data.reason = cleanReason(
                body.reason
            );
        }

        if (has(body, 'type')) {
            if (!TYPES.includes(body.type)) {
                fail(
                    400,
                    'Tipo de aviso inválido'
                );
            }

            data.type = body.type;
        }

        if (
            has(body, 'classDate') ||
            has(body, 'scheduleId')
        ) {
            const classDate = has(
                body,
                'classDate'
            )
                ? body.classDate
                : notice.classDate
                    .toISOString()
                    .slice(0, 10);

            const scheduleId = has(
                body,
                'scheduleId'
            )
                ? body.scheduleId
                : notice.scheduleId;

            if (!scheduleId) {
                fail(
                    400,
                    'El aviso no tiene un horario asociado'
                );
            }

            const validated =
                await validateAssignment(
                    user,
                    notice.teacherSubjectId,
                    scheduleId,
                    classDate
                );

            data.classDate =
                validated.date;

            data.scheduleId =
                validated.schedule.id;

            data.day =
                validated.schedule.day;

            data.shift =
                validated.schedule.shift;

            data.startTime =
                validated.schedule.startTime;

            data.endTime =
                validated.schedule.endTime;
        }

        // Valida la combinación completa cuando cambia
        // el tipo, la hora prevista, la fecha o el horario.
        const effectiveType = data.type ?? notice.type;
        const effectiveStart = data.startTime ?? notice.startTime;
        const effectiveEnd = data.endTime ?? notice.endTime;

        const effectiveArrival = has(
            body,
            'estimatedArrivalTime'
        )
            ? body.estimatedArrivalTime
            : notice.estimatedArrivalTime;

        if (
            has(body, 'type') ||
            has(body, 'estimatedArrivalTime') ||
            has(body, 'classDate') ||
            has(body, 'scheduleId')
        ) {
            data.estimatedArrivalTime = validateEstimatedArrival(
                effectiveType,
                effectiveArrival,
                effectiveStart,
                effectiveEnd
            );
        }

        const { notice: updated, version } = await repo.updateWithRevision(
            notice.id, data, 'UPDATED', user.id
        );
        await notificationService.safePublish(updated, { event: 'UPDATED', revision: version });
        return updated;
    },

    /**
- Confirmación del docente responsable.
     */
    async confirm(jwtUser, id) {
        const user = await getContext(jwtUser);
        const notice = await loadNotice(user, id);

        if (!isResponsibleTeacher(user, notice)) {
            fail(
                403,
                'Solo el docente responsable puede confirmar'
            );
        }

        if (
            !notice.isActive ||
            notice.status !== 'PENDING'
        ) {
            fail(
                409,
                'El aviso no está pendiente y activo'
            );
        }

        const { notice: confirmedNotice, version } = await repo.updateWithRevision(notice.id, {
            status: 'CONFIRMED',

            confirmedAt: new Date(),
            confirmedById: user.id,

            rejectedAt: null,
            rejectionReason: null,

            updatedById: user.id,
        }, 'CONFIRMED', user.id);
        await notificationService.safePublish(confirmedNotice, { event: 'CONFIRMED', revision: version });
        // Notificar al curso cuando el aviso es confirmado oficialmente
        await sendPushNotificationToCourse(
            confirmedNotice.courseId,
            'Aviso Temprano Confirmado',
            `El aviso de inasistencia ha sido confirmado oficialmente.`,
            confirmedNotice.id
        );
        return confirmedNotice;
    },

    /**
- Rechazo del docente responsable.
     */
    async reject(jwtUser, id, body) {
        const user = await getContext(jwtUser);
        const notice = await loadNotice(user, id);

        if (!isResponsibleTeacher(user, notice)) {
            fail(
                403,
                'Solo el docente responsable puede rechazar'
            );
        }

        if (
            !notice.isActive ||
            notice.status !== 'PENDING'
        ) {
            fail(
                409,
                'El aviso no está pendiente y activo'
            );
        }

        const { notice: rejectedNotice, version } = await repo.updateWithRevision(notice.id, {
            status: 'REJECTED',

            rejectionReason: cleanReason(
                body?.rejectionReason
            ),

            rejectedAt: new Date(),

            confirmedAt: null,
            confirmedById: null,

            updatedById: user.id,
        }, 'REJECTED', user.id);
        await notificationService.safePublish(rejectedNotice, { event: 'REJECTED', revision: version });
        return rejectedNotice;
    },

    /**
- Desactivación lógica.
     *
- Conserva el registro para consulta histórica.
     */
    async deleteHistory(jwtUser, id) {
        const user = await getContext(jwtUser);
        if (!isAuthority(user)) {
            fail(403, 'Solo una autoridad puede eliminar historial');
        }
        const notice = await loadNotice(user, id);
        if (notice.deletedAt) fail(404, 'Aviso no encontrado');
        const future = futureClassFilter();
        const activeCount = await repo.count({ id: notice.id, isActive: true, ...future });
        if (activeCount) fail(409, 'El aviso todavía está vigente');
        return repo.softDeleteHistory(notice.id, user.id);
    },

    async deleteHistoryBatch(jwtUser, body) {
        const user = await getContext(jwtUser);
        if (!isAuthority(user)) fail(403, 'Solo una autoridad puede eliminar historial');
        if (!Array.isArray(body?.ids) || !body.ids.length || body.ids.length > 100) {
            fail(400, 'Seleccioná entre 1 y 100 avisos del historial');
        }
        const ids = body.ids.map((id) => integer(id, 'id'));
        if (new Set(ids).size !== ids.length) fail(400, 'No repitas avisos');
        return repo.bulkSoftDeleteHistory(
            ids, user.id, user.isSuperAdmin ? null : user.institutionId, futureClassFilter()
        );
    },

    async deactivate(jwtUser, id) {
        const user = await getContext(jwtUser);
        const notice = await loadNotice(user, id);

        if (!isAuthority(user)) {
            fail(
                403,
                'Solo una autoridad puede desactivar avisos'
            );
        }

        if (!notice.isActive) {
            fail(
                409,
                'El aviso ya está desactivado'
            );
        }

        // [NUEVO - LÍMITE DE CANCELACIÓN 1H] Verifica la ventana mínima de 1 hora antes de desactivar el aviso.
        await assertCanCancelBeforeOneHour(notice);

        return repo.update(notice.id, {
            isActive: false,
            updatedById: user.id,
        });
    },
};
const sendPushNotificationToCourse = async (courseId, title, body, noticeId) => {
    try {
        if (!courseId) return;

        // 1. Buscamos los estudiantes inscriptos en este curso
        const studentCourses = await repo.findStudentsByCourse(courseId);

        // 2. Extraemos todos los tokens de la tabla relacional UserDevice de cada usuario
        const tokens = [];
        for (const item of studentCourses) {
            const userDevices = item.student?.user?.devices || [];
            for (const device of userDevices) {
                if (device.token) {
                    tokens.push(device.token);
                }
            }
        }

        // Eliminamos tokens duplicados por seguridad
        const uniqueTokens = [...new Set(tokens)];

        if (uniqueTokens.length > 0) {
            const message = {
                tokens: uniqueTokens,
                notification: {
                    title: title,
                    body: body,
                },
                data: {
                    click_action: 'FLUTTER_NOTIFICATION_CLICK',
                    noticeId: String(noticeId),
                },
            };

            const response = await admin.messaging().sendEachForMulticast(message);
            console.log(`FCM enviado al curso ${courseId}: ${response.successCount} dispositivos notificados.`);
        }
    } catch (error) {
        console.error(`Error al enviar FCM al curso ${courseId}:`, error);
    }
};