import { verifyToken } from '../utils/jwt.js';
import { handleServiceError } from '../utils/handleServiceError.js';
import { issueForumAccess, exchangeForumAccess } from '../services/webForumAccess.service.js';

export async function createForumAccess(req, res) {
    res.set('Cache-Control', 'no-store');
    try {
        const payload = verifyToken(req.headers.authorization.slice(7).trim());
        return res.status(201).json(await issueForumAccess(req.user.id, payload.exp));
    } catch (error) {
        if (error.name === 'TokenExpiredError' || error.name === 'JsonWebTokenError')
            return res.status(401).json({ message: 'Tu sesión venció. Volvé a iniciar sesión en EduQuest.' });
        return handleServiceError(error, res);
    }
}

export async function redeemForumAccess(req, res) {
    res.set('Cache-Control', 'no-store');
    try { return res.json(await exchangeForumAccess(req.body?.code)); }
    catch (error) { return handleServiceError(error, res); }
}
