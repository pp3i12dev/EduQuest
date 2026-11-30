import * as repo from '../repositories/activity.repository.js';
import { validateMatchingPairs } from '../utils/matchingValidators.js';

const MATCHING = 'matching';

const httpError = (status, message) => {
    const error = new Error(message);
    error.status = status;
    return error;
};

const getTeacher = async (user) => {
    const teacher = await repo.findTeacherProfileByUserId(user.id);
    if (!teacher) throw httpError(403, 'Solo los docentes pueden gestionar actividades');
    return teacher;
};

const buildMatchingData = ({ title, pairs }) => {
    const cleanTitle = String(title ?? '').trim();
    if (!cleanTitle) throw httpError(400, 'El título es obligatorio');
    if (cleanTitle.length > 150) throw httpError(400, 'El título no puede superar 150 caracteres');

    const check = validateMatchingPairs(pairs);
    if (!check.ok) throw httpError(400, check.message);

    return {
        title: cleanTitle.normalize('NFC'),
        gameType: MATCHING,
        content: { pairs: check.pairs },
    };
};

export const createMatchingActivity = async (user, body) => {
    const teacher = await getTeacher(user);
    return repo.createActivity({ ...buildMatchingData(body), teacherId: teacher.id });
};

const getOwnedMatching = async (user, id) => {
    const teacher = await getTeacher(user);
    const activity = await repo.findActivityById(id);
    if (!activity) throw httpError(404, 'La actividad no existe');
    if (activity.teacherId !== teacher.id) throw httpError(403, 'No tenés permiso sobre esta actividad');
    if (activity.gameType !== MATCHING) throw httpError(400, 'La actividad no es de tipo relacionar conceptos');
    return activity;
};

export const getMatchingActivity = (user, id) => getOwnedMatching(user, id);

export const updateMatchingActivity = async (user, id, body) => {
    await getOwnedMatching(user, id);
    return repo.updateActivity(id, buildMatchingData(body));
};