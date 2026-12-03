import { randomBytes, createHash } from 'node:crypto';
import { getPrisma } from '../config/prisma.js';
import { generateToken } from '../utils/jwt.js';
import { getRolesFromUser } from '../utils/rols.js';

const hash = code => createHash('sha256').update(code).digest('hex');
const fail = (status, message) => Object.assign(new Error(message), { status });
const invalidCode = () => fail(401, 'El enlace venció o ya fue utilizado. Volvé a EduQuest y tocá Foro nuevamente.');
const profiles = { directorProfile: true, teacherProfile: true, preceptorProfile: true, studentProfile: true };
const eligible = user => Boolean(user?.studentProfile && user.isActive && !user.deletedAt &&
    (!user.requestedRole || (user.signupStatus === 'APPROVED' && user.emailVerifiedAt)));

export async function issueForumAccess(userId, sessionExp) {
    const now = new Date();
    const sessionExpiresAt = new Date(Number(sessionExp) * 1000);
    if (!Number.isFinite(sessionExpiresAt.getTime()) || sessionExpiresAt <= now)
        throw fail(401, 'Tu sesión venció. Volvé a iniciar sesión en EduQuest.');
    const prisma = getPrisma();
    const user = await prisma.user.findUnique({ where: { id: userId }, include: profiles });
    if (!eligible(user)) throw fail(403, 'El acceso desde EduQuest está reservado a estudiantes con una cuenta activa.');
    const code = randomBytes(32).toString('hex');
    const expiresAt = new Date(Math.min(now.getTime() + 120000, sessionExpiresAt.getTime()));
    await prisma.$transaction([
        prisma.webForumAccessCode.deleteMany({ where: { expiresAt: { lte: now } } }),
        prisma.webForumAccessCode.create({ data: { tokenHash: hash(code), userId, expiresAt, sessionExpiresAt } }),
    ]);
    return { code, expiresAt };
}

export async function exchangeForumAccess(code) {
    if (typeof code !== 'string' || !/^[a-f0-9]{64}$/.test(code)) throw invalidCode();
    const prisma = getPrisma();
    const tokenHash = hash(code);
    return prisma.$transaction(async tx => {
        const entry = await tx.webForumAccessCode.findUnique({ where: { tokenHash }, include: { user: { include: profiles } } });
        const now = new Date();
        if (!entry || entry.expiresAt <= now || entry.sessionExpiresAt <= now) throw invalidCode();
        if (!eligible(entry.user)) throw fail(403, 'Tu cuenta no está habilitada para ingresar al foro.');
        // DELETE condicionado: únicamente una solicitud concurrente puede consumir el código.
        const consumed = await tx.webForumAccessCode.deleteMany({ where: { tokenHash, expiresAt: { gt: now }, sessionExpiresAt: { gt: now } } });
        if (consumed.count !== 1) throw invalidCode();
        const remaining = Math.floor((entry.sessionExpiresAt.getTime() - Date.now()) / 1000);
        if (remaining <= 0) throw invalidCode();
        const user = entry.user;
        const isSuperAdmin = user.isSuperAdmin === true;
        const roles = [...new Set([...(isSuperAdmin ? ['SUPER_ADMIN'] : []), ...getRolesFromUser(user)])];
        const identity = { id: user.id, email: user.email, institutionId: user.institutionId, isSuperAdmin, roles };
        const token = generateToken(identity, remaining);
        return { token, user: { ...identity, firstName: user.firstName, lastName: user.lastName,
            directorProfile: user.directorProfile, teacherProfile: user.teacherProfile,
            preceptorProfile: user.preceptorProfile, studentProfile: user.studentProfile } };
    });
}
