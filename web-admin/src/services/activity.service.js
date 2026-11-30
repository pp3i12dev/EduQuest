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

export const saveActivityDraft = async (activityData) => {
  if (activityData.id) {
    const response = await api.put(`/activities/${activityData.id}`, activityData);
    return response.data;
  }
  const response = await api.post('/activities', activityData);
  return response.data;
};