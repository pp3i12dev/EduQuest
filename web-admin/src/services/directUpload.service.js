import api from '../api/axios';
export async function directMode(){return (await api.get('/direct-upload/mode')).data.direct;}
export async function stageFile(teacherSubjectId,file){
 const meta={originalname:file.name,mimetype:file.type,size:file.size};
 const {data}=await api.post('/direct-upload/prepare',{teacherSubjectId:Number(teacherSubjectId),...meta});
 const response=await fetch(data.url,{method:'PUT',headers:{'Content-Type':meta.mimetype},body:file});
 if(!response.ok) throw new Error(`R2 rechazó la carga (HTTP ${response.status})`);
 return {...meta,key:data.key};
}
