import { Router } from 'express';
import { authenticate, requirePermission } from '../middlewares/auth.middleware.js';
import { create, getOne, update } from '../controllers/activity.controller.js';

const router = Router();
router.use(authenticate, requirePermission('activity:manage'));

router.post('/matching', create);
router.get('/matching/:id', getOne);
router.put('/matching/:id', update);

export default router;