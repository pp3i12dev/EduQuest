import api from '../api/axios';

export const activityService = {
    createMatching: async (payload) => {
        const { data } = await api.post(
            '/activities/matching',
            payload
        );

        return data;
    },

    getMatching: async (id) => {
        const { data } = await api.get(
            `/activities/matching/${id}`
        );

        return data;
    },

    updateMatching: async (id, payload) => {
        const { data } = await api.put(
            `/activities/matching/${id}`,
            payload
        );

        return data;
    },
};