import {
    useQuery,
    useMutation,
    useQueryClient,
} from '@tanstack/react-query';

import { forumService } from '../services/forum.service';

export function useForumSubjects() {
    return useQuery({
        queryKey: ['forum-subjects'],
        queryFn:
            forumService.getSubjects,
    });
}

export function useForumThreads(
    subjectId
) {
    return useQuery({
        queryKey: [
            'forum-threads',
            subjectId,
        ],
        queryFn: () =>
            forumService.getThreadsBySubject(
                subjectId
            ),
        enabled: Boolean(subjectId),
    });
}

export function useForumThread(id) {
    return useQuery({
        queryKey: [
            'forum-thread',
            id,
        ],
        queryFn: () =>
            forumService.getThread(id),
        enabled: Boolean(id),
    });
}

export function useCreateThread() {
    const queryClient =
        useQueryClient();

    return useMutation({
        mutationFn:
            forumService.createThread,

        onSuccess: () => {
            queryClient.invalidateQueries({
                queryKey: [
                    'forum-threads',
                ],
            });
        },
    });
}

export function useCreateReply() {
    const queryClient =
        useQueryClient();

    return useMutation({
        mutationFn: ({
            threadId,
            payload,
        }) =>
            forumService.createReply(
                threadId,
                payload
            ),

        onSuccess: (_, vars) => {
            queryClient.invalidateQueries({
                queryKey: [
                    'forum-thread',
                    vars.threadId,
                ],
            });
        },
    });
}