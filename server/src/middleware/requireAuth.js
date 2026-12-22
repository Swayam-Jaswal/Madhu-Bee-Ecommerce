import { User } from '../models/User.js';
import { AppError } from '../utils/AppError.js';
import { logOut } from './session.js';

const FIELDS = 'name email role isBlocked deletedAt phone avatarUrl emailVerified passwordHash';

/** The session's user, or null (and the session is ended) if missing, blocked or deleted. */
export async function loadSessionUser(req, res) {
  const id = req.session?.userId;
  if (!id) return null;
  const user = await User.findById(id, FIELDS).lean();
  // An existing shopper session cannot inherit a later staff grant.
  if (
    !user ||
    user.isBlocked ||
    user.deletedAt ||
    user.role !== (req.session.loginRole ?? 'customer')
  ) {
    await logOut(req, res);
    return null;
  }
  return user;
}

// Spec §6.1: loads the user on every request, so role and block status are always current.
export async function requireAuth(req, res, next) {
  const user = await loadSessionUser(req, res);
  if (!user) throw new AppError(401, 'UNAUTHENTICATED', 'Please log in to continue.');
  req.user = user;
  next();
}

export async function requireAdmin(req, res, next) {
  await requireAuth(req, res, () => {});
  if (req.user.role !== 'admin')
    throw new AppError(403, 'FORBIDDEN', "You don't have access to this page.");
  next();
}
