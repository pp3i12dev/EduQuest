import { Router } from 'express';
import { authenticate, requirePermission } from '../middlewares/auth.middleware.js';
import {
    list,
    getOne,
    create,
    update,
    changeStatus,
    createMatching,
    getMatching,
    updateMatching,
} from '../controllers/activity.controller.js';

const router = Router();
router.use(authenticate, requirePermission('activity:manage'));

router.post('/matching', createMatching);
router.get('/matching/:id', getMatching);
router.put('/matching/:id', updateMatching);

router.get('/', list);
router.get('/:id', getOne);
router.post('/', create);
router.put('/:id', update);
router.patch('/:id/status', changeStatus);

export default router;