import api from '../api/axios';

export const forumService = {
    getSubjects: async () => {
        const { data } = await api.get(
            '/forum/subjects'
        );

        return data;
    },

    getThreadsBySubject: async (
        subjectId
    ) => {
        const { data } = await api.get(
            `/forum/subjects/${subjectId}/threads`
        );

        return data;
    },

    getThread: async (threadId) => {
        const { data } = await api.get(
            `/forum/threads/${threadId}`
        );

        return data;
    },

    createThread: async (
        payload
    ) => {
        const { data } = await api.post(
            '/forum/threads',
            payload
        );

        return data;
    },

    createReply: async (
        threadId,
        payload
    ) => {
        const { data } = await api.post(
            `/forum/threads/${threadId}/replies`,
            payload
        );

        return data;
    },
};