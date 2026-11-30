import { Router } from 'express';
import { authenticate, requirePermission } from '../middlewares/auth.middleware.js';
import { getAssignableActivities } from '../services/teacherSubject.service.js';
import { stageUpload, usesR2 } from '../config/storage.js';
import { isAllowedFile, validateContentName, MAX_FILE_SIZE_BYTES } from '../utils/fileValidators.js';
import { handleServiceError } from '../utils/handleServiceError.js';
const router=Router();
router.use(authenticate,requirePermission('subjectContent:manage'));
router.get('/mode',(_req,res)=>res.json({direct:usesR2()}));
router.post('/prepare',async(req,res)=>{try {
  if (!usesR2()) return res.sendStatus(409);
  const {teacherSubjectId,originalname,mimetype,size}=req.body || {};
  if(typeof originalname!=='string'|| !validateContentName(originalname).ok || !isAllowedFile({originalname,mimetype}) || !Number.isSafeInteger(size)||size<1||size>MAX_FILE_SIZE_BYTES) return res.status(400).json({message:'Archivo inválido (máximo 10 MB)'});
  await getAssignableActivities(req.user,Number(teacherSubjectId));
  res.json(await stageUpload(req.user.id,{mimetype}));
} catch(error){handleServiceError(error,res);}});
export default router;
