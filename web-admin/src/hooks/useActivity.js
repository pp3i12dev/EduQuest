import {
    useMutation,
    useQuery,
    useQueryClient,
} from '@tanstack/react-query';

import { activityService } from '../services/activity.service';

export function useMatchingActivity(id) {
    return useQuery({
        queryKey: ['matching-activity', id],
        queryFn: () =>
            activityService.getMatching(id),
        enabled: Boolean(id),
    });
}

export function useCreateMatchingActivity() {
    const queryClient = useQueryClient();

    return useMutation({
        mutationFn: activityService.createMatching,

        onSuccess: () => {
            queryClient.invalidateQueries({
                queryKey: ['teacher-subjects'],
            });
        },
    });
}

export function useUpdateMatchingActivity() {
    const queryClient = useQueryClient();

    return useMutation({
        mutationFn: ({ id, payload }) =>
            activityService.updateMatching(
                id,
                payload
            ),

        onSuccess: (_, variables) => {
            queryClient.invalidateQueries({
                queryKey: [
                    'matching-activity',
                    variables.id,
                ],
            });

            queryClient.invalidateQueries({
                queryKey: ['teacher-subjects'],
            });
        },
    });
}