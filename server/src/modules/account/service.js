import { LIMITS, stateCodeFor } from '../../config/constants.js';
import { User, toAddressDto } from '../../models/User.js';
import { AppError } from '../../utils/AppError.js';
import { hashPassword, verifyPassword } from '../../utils/passwords.js';
import { signOutEverywhere } from '../../middleware/session.js';

const notFound = () => new AppError(404, 'NOT_FOUND', 'That address was not found.');

export async function updateProfile(userId, { name, phone }) {
  const set = { name };
  if (phone !== undefined) set.phone = phone;
  return User.findByIdAndUpdate(
    userId,
    { $set: set },
    { returnDocument: 'after', runValidators: true },
  ).lean();
}

/** PATCH /api/me/password (spec §6.3): signs out every other session. */
export async function changePassword(user, { currentPassword, newPassword }, currentSessionId) {
  const full = await User.findById(user._id, 'passwordHash').lean();
  if (full.passwordHash) {
    if (!currentPassword || !(await verifyPassword(currentPassword, full.passwordHash))) {
      throw new AppError(400, 'VALIDATION_ERROR', 'Your current password is not right.', {
        currentPassword: 'Your current password is not right',
      });
    }
  }
  const passwordHash = await hashPassword(newPassword);
  const updated = await User.findByIdAndUpdate(
    user._id,
    { $set: { passwordHash, passwordResetTokenHash: null, passwordResetExpiresAt: null } },
    { returnDocument: 'after' },
  ).lean();
  await signOutEverywhere(user._id, { exceptSessionId: currentSessionId });
  return updated;
}

/** POST /api/me/delete (spec §6.5): anonymise; orders are kept for tax records. */
export async function deleteAccount(user, { password }) {
  if (user.role === 'admin')
    throw new AppError(
      409,
      'CANNOT_MODIFY_SELF',
      'Ask another admin to remove your admin role before deleting this account.',
    );
  const full = await User.findById(user._id, 'passwordHash').lean();
  if (full.passwordHash && !(password && (await verifyPassword(password, full.passwordHash)))) {
    throw new AppError(400, 'VALIDATION_ERROR', 'Your password is not right.', {
      password: 'Your password is not right',
    });
  }
  const id = String(user._id);
  await User.updateOne(
    { _id: user._id },
    {
      $set: {
        name: 'Deleted user',
        email: `deleted-${id}@deleted.invalid`,
        passwordHash: null,
        googleId: null,
        avatarUrl: null,
        phone: null,
        addresses: [],
        emailVerifyTokenHash: null,
        emailVerifyExpiresAt: null,
        passwordResetTokenHash: null,
        passwordResetExpiresAt: null,
        deletedAt: new Date(),
        isBlocked: true,
      },
    },
  );
  await signOutEverywhere(id);
}

// ---------- Addresses (max 5; the first becomes the default) ----------

async function loadUserDoc(userId) {
  const doc = await User.findById(userId, 'addresses');
  if (!doc) throw new AppError(401, 'UNAUTHENTICATED', 'Please log in to continue.');
  return doc;
}

function ensureOneDefault(doc, preferredId) {
  if (!doc.addresses.length) return;
  if (preferredId) {
    for (const a of doc.addresses) a.isDefault = String(a._id) === String(preferredId);
  }
  if (!doc.addresses.some((a) => a.isDefault)) doc.addresses[0].isDefault = true;
  let seen = false;
  for (const a of doc.addresses) {
    if (a.isDefault && seen) a.isDefault = false;
    if (a.isDefault) seen = true;
  }
}

const list = (doc) => doc.addresses.map(toAddressDto);

export async function listAddresses(userId) {
  const u = await User.findById(userId, 'addresses').lean();
  return (u?.addresses ?? []).map(toAddressDto);
}

export async function addAddress(userId, body) {
  const doc = await loadUserDoc(userId);
  if (doc.addresses.length >= LIMITS.maxAddresses) {
    throw new AppError(400, 'VALIDATION_ERROR', 'You can save up to 5 addresses.');
  }
  doc.addresses.push({ ...body, stateCode: stateCodeFor(body.state), isDefault: false });
  const added = doc.addresses[doc.addresses.length - 1];
  ensureOneDefault(doc, body.isDefault ? added._id : null);
  await doc.save();
  return { address: toAddressDto(added), addresses: list(doc) };
}

export async function updateAddress(userId, id, body) {
  const doc = await loadUserDoc(userId);
  const a = doc.addresses.id(id);
  if (!a) throw notFound();
  const { isDefault, ...fields } = body;
  Object.assign(a, fields);
  if (fields.state) a.stateCode = stateCodeFor(fields.state);
  ensureOneDefault(doc, isDefault ? a._id : null);
  await doc.save();
  return { address: toAddressDto(a), addresses: list(doc) };
}

export async function deleteAddress(userId, id) {
  const doc = await loadUserDoc(userId);
  const a = doc.addresses.id(id);
  if (!a) throw notFound();
  a.deleteOne();
  ensureOneDefault(doc);
  await doc.save();
  return { addresses: list(doc) };
}

export async function setDefaultAddress(userId, id) {
  const doc = await loadUserDoc(userId);
  const a = doc.addresses.id(id);
  if (!a) throw notFound();
  ensureOneDefault(doc, a._id);
  await doc.save();
  return { addresses: list(doc) };
}
