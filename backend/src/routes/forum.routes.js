import { Router } from 'express';

import {
    authenticate,
} from '../middlewares/auth.middleware.js';

import * as forumController from '../controllers/forum.controller.js';

const router = Router();

router.use(authenticate);

/*
|--------------------------------------------------------------------------
| Materias / Categorías
|--------------------------------------------------------------------------
*/

router.get(
    '/subjects',
    forumController.getSubjects
);

/*
|--------------------------------------------------------------------------
| Hilos por materia
|--------------------------------------------------------------------------
*/

router.get(
    '/subjects/:subjectId/threads',
    forumController.getThreadsBySubject
);

/*
|--------------------------------------------------------------------------
| Crear hilo
|--------------------------------------------------------------------------
*/

router.post(
    '/threads',
    forumController.createThread
);

/*
|--------------------------------------------------------------------------
| Detalle hilo
|--------------------------------------------------------------------------
*/

router.get(
    '/threads/:threadId',
    forumController.getThread
);

/*
|--------------------------------------------------------------------------
| Respuestas
|--------------------------------------------------------------------------
*/

router.post(
    '/threads/:threadId/replies',
    forumController.createReply
);

export default router;