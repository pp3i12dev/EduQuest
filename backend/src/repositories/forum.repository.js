import { getPrisma } from '../config/prisma.js';

export const findSubjects = async (user) => {
    const prisma = getPrisma();

    const isAdminOrStaff = Boolean(
        user?.isSuperAdmin ||
        user?.directorProfile ||
        user?.preceptorProfile ||
        user?.roles?.some((role) =>
            ['SUPER_ADMIN', 'DIRECTOR', 'PRECEPTOR'].includes(role)
        )
    );

    if (!user?.isSuperAdmin && !user?.institutionId) return [];

    if (isAdminOrStaff) {
        return prisma.subject.findMany({
            where: {
                isActive: true,
                deletedAt: null,
                ...(user?.institutionId != null
                    ? { institutionId: user.institutionId }
                    : {}),
            },
            orderBy: {
                nombre: 'asc',
            },
            select: {
                id: true,
                nombre: true,
            },
        });
    }

    if (!user?.id) {
        return [];
    }

    // 1. Si es docente: materias donde tiene asignación docente activa
    const teacherProfile = await prisma.teacherProfile.findUnique({
        where: { userId: user.id },
        select: { id: true },
    });

    if (teacherProfile) {
        return prisma.subject.findMany({
            where: {
                isActive: true,
                deletedAt: null,
                institutionId: user.institutionId,
                teachers: {
                    some: {
                        teacherId: teacherProfile.id,
                        isActive: true,
                    },
                },
            },
            distinct: ['id'],
            orderBy: {
                nombre: 'asc',
            },
            select: {
                id: true,
                nombre: true,
            },
        });
    }

    // 2. Si es alumno: materias dictadas en los cursos donde está inscripto
    const studentProfile = await prisma.studentProfile.findUnique({
        where: { userId: user.id },
        select: {
            courses: {
                select: { courseId: true },
            },
        },
    });

    const courseIds =
        studentProfile?.courses?.map((c) => c.courseId) ?? [];

    if (courseIds.length === 0) {
        return [];
    }

    return prisma.subject.findMany({
        where: {
            isActive: true,
            deletedAt: null,
            institutionId: user.institutionId,
            OR: [
                {
                    teachers: {
                        some: {
                            courseId: { in: courseIds },
                            isActive: true,
                        },
                    },
                },
                {
                    schedules: {
                        some: {
                            courseId: { in: courseIds },
                        },
                    },
                },
            ],
        },
        distinct: ['id'],
        orderBy: {
            nombre: 'asc',
        },
        select: {
            id: true,
            nombre: true,
        },
    });
};

export const findThreadsBySubject = (
    subjectId
) => {
    const prisma = getPrisma();

    return prisma.forumThread.findMany({
        where: {
            subjectId,
        },

        include: {
            author: {
                select: {
                    id: true,
                    firstName: true,
                    lastName: true,
                    isSuperAdmin: true,
                    teacherProfile: {
                        select: { id: true },
                    },
                    studentProfile: {
                        select: { id: true },
                    },
                    directorProfile: {
                        select: { id: true },
                    },
                },
            },

            _count: {
                select: {
                    replies: true,
                },
            },
        },

        orderBy: [
            {
                isPinned: 'desc',
            },
            {
                updatedAt: 'desc',
            },
        ],
    });
};

export const createThread = (data) => {
    const prisma = getPrisma();

    return prisma.forumThread.create({
        data,
    });
};

export const findThreadById = (id) => {
    const prisma = getPrisma();

    return prisma.forumThread.findUnique({
        where: {
            id,
        },

        include: {
            subject: true,

            author: {
                select: {
                    id: true,
                    firstName: true,
                    lastName: true,
                    isSuperAdmin: true,
                    teacherProfile: {
                        select: { id: true },
                    },
                    studentProfile: {
                        select: { id: true },
                    },
                    directorProfile: {
                        select: { id: true },
                    },
                },
            },

            replies: {
                include: {
                    author: {
                        select: {
                            id: true,
                            firstName: true,
                            lastName: true,
                            isSuperAdmin: true,
                            teacherProfile: {
                                select: { id: true },
                            },
                            studentProfile: {
                                select: { id: true },
                            },
                            directorProfile: {
                                select: { id: true },
                            },
                        },
                    },
                },

                orderBy: {
                    createdAt: 'asc',
                },
            },
        },
    });
};

export const createReply = (data) => {
    const prisma = getPrisma();

    return prisma.forumReply.create({
        data,
    });
};