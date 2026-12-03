import * as forumService from '../services/forum.service.js';
import { handleServiceError } from '../utils/handleServiceError.js';

const parseId = (value) => {
    const id = Number(value);

    if (!Number.isInteger(id) || id <= 0) {
        const error = new Error('Id inválido');
        error.status = 400;
        throw error;
    }

    return id;
};

export const getSubjects = async (req, res) => {
    try {
        const subjects = await forumService.getSubjects(req.user);

        return res.json(subjects);
    } catch (error) {
        return handleServiceError(error, res);
    }
};

export const getThreadsBySubject =
    async (req, res) => {
        try {
            const subjectId = parseId(
                req.params.subjectId
            );

            const threads =
                await forumService.getThreadsBySubject(
                    req.user, subjectId
                );

            return res.json(threads);
        } catch (error) {
            return handleServiceError(
                error,
                res
            );
        }
    };

export const createThread = async (
    req,
    res
) => {
    try {
        const thread =
            await forumService.createThread(
                req.user,
                req.body
            );

        return res.status(201).json(
            thread
        );
    } catch (error) {
        return handleServiceError(
            error,
            res
        );
    }
};

export const getThread = async (
    req,
    res
) => {
    try {
        const threadId = parseId(
            req.params.threadId
        );

        const thread =
            await forumService.getThread(
                req.user, threadId
            );

        return res.json(thread);
    } catch (error) {
        return handleServiceError(
            error,
            res
        );
    }
};

export const createReply = async (
    req,
    res
) => {
    try {
        const threadId = parseId(
            req.params.threadId
        );

        const reply =
            await forumService.createReply(
                req.user,
                threadId,
                req.body
            );

        return res.status(201).json(
            reply
        );
    } catch (error) {
        return handleServiceError(
            error,
            res
        );
    }
};