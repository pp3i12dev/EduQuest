import * as repo from '../repositories/forum.repository.js';

const httpError = (status, message) => {
    const error = new Error(message);
    error.status = status;
    return error;
};

const getUserRole = (user) => {
    if (user?.isSuperAdmin) {
        return 'SUPER_ADMIN';
    }

    if (user?.directorProfile) {
        return 'DIRECTOR';
    }

    if (user?.teacherProfile) {
        return 'TEACHER';
    }

    if (user?.studentProfile) {
        return 'STUDENT';
    }

    return 'USER';
};

const mapAuthor = (author) => ({
    id: author.id,
    firstName: author.firstName,
    lastName: author.lastName,
    role: getUserRole(author),
});

async function assertSubjectAccess(user, subjectId) {
    const allowed = await repo.findSubjects(user);
    if (!allowed.some(subject => subject.id === subjectId))
        throw httpError(403, 'No tenés acceso a esta materia del foro.');
}

export const getSubjects = async (user) => {
    return repo.findSubjects(user);
};

export const getThreadsBySubject = async (
    user, subjectId
) => {
    await assertSubjectAccess(user, Number(subjectId));
    const threads =
        await repo.findThreadsBySubject(
            Number(subjectId)
        );

    return threads.map((thread) => ({
        id: thread.id,
        title: thread.title,
        content: thread.content,

        isPinned: thread.isPinned,

        createdAt: thread.createdAt,

        repliesCount:
            thread._count?.replies ?? 0,

        author: mapAuthor(thread.author),
    }));
};

export const createThread = async (
    user,
    body
) => {
    const title = String(
        body?.title ?? ''
    ).trim();

    const content = String(
        body?.content ?? ''
    ).trim();

    const subjectId = Number(
        body?.subjectId
    );

    if (!title) {
        throw httpError(
            400,
            'El título es obligatorio'
        );
    }

    if (title.length > 200) {
        throw httpError(
            400,
            'El título no puede superar los 200 caracteres'
        );
    }

    if (!content) {
        throw httpError(
            400,
            'El mensaje es obligatorio'
        );
    }

    if (
        !Number.isInteger(subjectId) ||
        subjectId <= 0
    ) {
        throw httpError(
            400,
            'Materia inválida'
        );
    }

    await assertSubjectAccess(user, subjectId);
    return repo.createThread({
        title,
        content,

        authorId: user.id,

        subjectId,
    });
};

export const getThread = async (
    user, threadId
) => {
    const thread =
        await repo.findThreadById(
            Number(threadId)
        );

    if (!thread) {
        throw httpError(
            404,
            'El hilo no existe'
        );
    }

    await assertSubjectAccess(user, thread.subjectId);
    return {
        id: thread.id,

        title: thread.title,

        content: thread.content,

        createdAt: thread.createdAt,

        subject: {
            id: thread.subject.id,
            nombre: thread.subject.nombre,
        },

        author: mapAuthor(
            thread.author
        ),

        replies: thread.replies.map(
            (reply) => ({
                id: reply.id,

                content:
                    reply.content,

                createdAt:
                    reply.createdAt,

                author: mapAuthor(
                    reply.author
                ),
            })
        ),
    };
};

export const createReply = async (
    user,
    threadId,
    body
) => {
    const content = String(
        body?.content ?? ''
    ).trim();

    if (!content) {
        throw httpError(
            400,
            'La respuesta es obligatoria'
        );
    }

    const thread =
        await repo.findThreadById(
            Number(threadId)
        );

    if (!thread) {
        throw httpError(
            404,
            'El hilo no existe'
        );
    }

    await assertSubjectAccess(user, thread.subjectId);
    if (thread.isLocked) {
        throw httpError(
            400,
            'El hilo está bloqueado'
        );
    }

    return repo.createReply({
        content,

        threadId: thread.id,

        authorId: user.id,
    });
};