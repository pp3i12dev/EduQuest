import { Router } from 'express';

import directUploadRoutes from './directUpload.routes.js';
import authRoutes from './auth.routes.js';
import usersRoutes from './users.routes.js';
import institutionsRoutes from './institutions.routes.js';
import careerRoutes from './career.routes.js';
import courseRoutes from './course.routes.js';
import subjectRoutes from './subject.routes.js';
import teacherSubjectRoutes from './teacherSubject.routes.js';
import assignmentsRoutes from './assignment.routes.js';
import unitRoutes from './unit.routes.js';
import dashboardRoutes from './dashboard.routes.js';
import activityRoutes from './activity.routes.js';
<<<<<<< HEAD
=======
import aiActivityRoutes from './aiActivity.routes.js';
import studyMaterialRoutes from './studyMaterial.routes.js';
import assessmentRoutes from './assessment.routes.js';
>>>>>>> e02008ba08c3b72abd82c94bc5c76a8ad014749e

// Notificaciones
import notificationRoutes from './notification.routes.js';
import webPushRoutes from './webPush.routes.js';
import serviceConfigRoutes from './serviceConfig.routes.js';

import forumRoutes from './forum.routes.js';

const router = Router();

router.use('/direct-upload', directUploadRoutes);
router.use('/auth', authRoutes);
router.use('/users', usersRoutes);

router.use('/institutions', institutionsRoutes);

router.use('/careers', careerRoutes);
router.use('/courses', courseRoutes);
router.use('/subjects', subjectRoutes);
router.use('/teacher-subjects', teacherSubjectRoutes);
router.use('/activities', activityRoutes);
router.use('/ai-activities', aiActivityRoutes);
router.use('/units', unitRoutes);
router.use('/study-materials', studyMaterialRoutes);
router.use('/teacher-assessments', assessmentRoutes);

router.use('/assignments', assignmentsRoutes);
router.use('/dashboard', dashboardRoutes);
router.use('/activities', activityRoutes);

// Notificaciones
router.use('/notifications', notificationRoutes);
router.use('/push', webPushRoutes);
router.use('/service-config', serviceConfigRoutes);

router.use('/forum', forumRoutes);

export default router;
