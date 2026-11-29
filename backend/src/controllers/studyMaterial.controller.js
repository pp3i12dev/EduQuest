import { usesR2, readStaged, deleteStaged } from '../config/storage.js';
import * as service from '../services/studyMaterial.service.js';
import { handleServiceError } from '../utils/handleServiceError.js';

const wrap = (callback, status = 200) => async (req, res) => {
  try { return res.status(status).json(await callback(req)); }
  catch (error) { return handleServiceError(error, res); }
};
const encodeFilename = name => `UTF-8''${encodeURIComponent(name)}`;
export const list = wrap(req => service.listForTeacher(req.user, req.query.teacherSubjectId));
export const create = wrap(async req => {
  const meta=req.body?.stagedFile;
  if(meta && !usesR2()) throw Object.assign(new Error('Carga directa no disponible'),{status:400});
  const result=await service.createForTeacher(req.user,req.body,meta?await readStaged(req.user.id,meta):req.file);
  if(meta) await deleteStaged(meta.key).catch(()=>{});
  return result;
}, 201);
export const publish = wrap(req => service.setPublication(req.user, req.params.id, req.body?.isPublished));
export const downloadTeacher = async (req, res) => download(req, res, 'teacher');
export const downloadStudent = async (req, res) => download(req, res, 'student');
async function download(req, res, audience) {
  try {
    const { buffer, mimeType, name, url } = await service.getDownload(req.user, req.params.id, audience);
    res.setHeader('Cache-Control', 'private, no-store');
    if (req.query.link === '1') return res.json({url:url || null});
    if (url) return res.redirect(302,url);
    res.setHeader('Content-Type', mimeType);
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Cache-Control', 'private, no-store');
    res.setHeader('Content-Disposition', `attachment; filename*=${encodeFilename(name)}`);
    res.send(buffer);
  } catch (error) { handleServiceError(error, res); }
}
