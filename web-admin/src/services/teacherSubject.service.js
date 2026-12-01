import { directMode, stageFile } from './directUpload.service';
import api from '../api/axios';

export const teacherSubjectService = {
    getDetail: async (id) => {
        const { data } = await api.get(`/teacher-subjects/${id}`);
        return data;
    },
    listAssignable: async (id) => {
        const { data } = await api.get(`/teacher-subjects/${id}/assignable-activities`);
        return data;
    },
    save: async (id, { changes, files }) => {
        if (files.length && await directMode()) {
            const stagedFiles=[];
            for(const file of files) stagedFiles.push(await stageFile(id,file));
            return (await api.put(`/teacher-subjects/${id}`,{changes,stagedFiles})).data;
        }
        const formData = new FormData();
        files.forEach((file) => formData.append('files', file));
        formData.append('changes', JSON.stringify(changes));

        const { data } = await api.put(`/teacher-subjects/${id}`, formData);
        return data;
    },
        listMine: async () => {
        const { data } = await api.get('/teacher-subjects');
        return data;
    },
};