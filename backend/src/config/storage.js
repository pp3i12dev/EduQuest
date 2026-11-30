import fs from 'node:fs/promises';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { S3Client, PutObjectCommand, GetObjectCommand, HeadObjectCommand, DeleteObjectCommand } from '@aws-sdk/client-s3';
import { getSignedUrl } from '@aws-sdk/s3-request-presigner';
const root = fileURLToPath(new URL('../../', import.meta.url));
export const usesR2 = () => process.env.STORAGE_DRIVER === 's3';
let client;
function s3() {
  if (!client) {
    for (const key of ['S3_ENDPOINT','S3_BUCKET','S3_ACCESS_KEY_ID','S3_SECRET_ACCESS_KEY']) if (!process.env[key]) throw new Error(`Falta ${key}`);
    client = new S3Client({region: process.env.S3_REGION || 'auto', endpoint: process.env.S3_ENDPOINT, forcePathStyle: true, credentials: {accessKeyId: process.env.S3_ACCESS_KEY_ID, secretAccessKey: process.env.S3_SECRET_ACCESS_KEY}, requestChecksumCalculation: 'WHEN_REQUIRED', responseChecksumValidation: 'WHEN_REQUIRED'});
  }
  return client;
}
const params = Key => ({Bucket: process.env.S3_BUCKET, Key});
const fail = (status,message) => Object.assign(new Error(message),{status});
function local(key, privateFile) { if (!/^[a-f0-9-]{36}\.[a-z0-9]+$/i.test(key)) throw fail(400,'Clave inválida'); return path.join(root,privateFile?'private_study_materials':'uploads',key); }
const objectKey = (key, privateFile) => `${privateFile?'private-study-materials':'uploads'}/${key}`;
export async function uploadFile(file, privateFile=false) {
  const storageKey = crypto.randomUUID()+path.extname(file.originalname).toLowerCase();
  if (usesR2()) await s3().send(new PutObjectCommand({...params(objectKey(storageKey,privateFile)),Body:file.buffer,ContentType:file.mimetype || ({'.png':'image/png','.jpg':'image/jpeg','.jpeg':'image/jpeg','.webp':'image/webp'}[path.extname(storageKey)] || 'application/octet-stream')}));
  else { const target=local(storageKey,privateFile); await fs.mkdir(path.dirname(target),{recursive:true}); await fs.writeFile(target,file.buffer,{flag:'wx'}); }
  return {storageKey,url:`/uploads/${storageKey}`};
}
export async function deleteFile(key,privateFile=false) { if (usesR2()) await s3().send(new DeleteObjectCommand(params(objectKey(key,privateFile)))); else await fs.rm(local(key,privateFile),{force:true}); }
export async function readFile(key,privateFile=false) { if (!usesR2()) return fs.readFile(local(key,privateFile)); const obj=await s3().send(new GetObjectCommand(params(objectKey(key,privateFile)))); return Buffer.from(await obj.Body.transformToByteArray()); }
export async function downloadUrl(key,privateFile=false,name) { return getSignedUrl(s3(),new GetObjectCommand({...params(objectKey(key,privateFile)),...(name?{ResponseContentDisposition:`attachment; filename*=UTF-8''${encodeURIComponent(name)}`}:{})}),{expiresIn:120}); }
export async function stageUpload(userId, file) {
  const key=`staging/${userId}/${crypto.randomUUID()}`;
  const url=await getSignedUrl(s3(),new PutObjectCommand({...params(key),ContentType:file.mimetype}),{expiresIn:300});
  return {key,url};
}
export async function readStaged(userId, meta, max=10*1024*1024) {
  if (!meta || typeof meta.originalname!=='string' || typeof meta.mimetype!=='string' || typeof meta.key!=='string' || !new RegExp(`^staging/${Number(userId)}/[a-f0-9-]{36}$`).test(meta.key)) throw fail(400,'Referencia de carga inválida');
  const head=await s3().send(new HeadObjectCommand(params(meta.key)));
  if (!head.ContentLength || head.ContentLength>max || head.ContentType!==meta.mimetype) throw fail(400,'Tamaño o tipo de archivo inválido');
  const obj=await s3().send(new GetObjectCommand({...params(meta.key),IfMatch:head.ETag}));
  const buffer=Buffer.from(await obj.Body.transformToByteArray());
  if (buffer.length!==head.ContentLength || buffer.length>max) throw fail(400,'Archivo inválido');
  return {originalname:meta.originalname,mimetype:meta.mimetype,size:buffer.length,buffer};
}
export async function deleteStaged(key) { await s3().send(new DeleteObjectCommand(params(key))); }
