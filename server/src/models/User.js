import mongoose from 'mongoose';
import { LIMITS, PHONE_RE, PINCODE_RE, ROLES, STATE_NAMES } from '../config/constants.js';

const { Schema } = mongoose;

// Spec §5.1.
const addressSchema = new Schema({
  fullName: { type: String, required: true, trim: true, minlength: 2, maxlength: 60 },
  phone: { type: String, required: true, match: PHONE_RE },
  line1: { type: String, required: true, trim: true, maxlength: 120 },
  line2: { type: String, trim: true, maxlength: 120, default: '' },
  landmark: { type: String, trim: true, maxlength: 80, default: '' },
  city: { type: String, required: true, trim: true, maxlength: 60 },
  state: { type: String, required: true, enum: STATE_NAMES },
  stateCode: { type: String, required: true },
  pincode: { type: String, required: true, match: PINCODE_RE },
  isDefault: { type: Boolean, default: false },
});

const userSchema = new Schema(
  {
    name: { type: String, required: true, trim: true, minlength: 2, maxlength: 60 },
    email: { type: String, required: true, unique: true, lowercase: true, trim: true },
    passwordHash: { type: String, default: null },
    googleId: { type: String, default: null },
    avatarUrl: { type: String, default: null },
    emailVerified: { type: Boolean, default: false },
    role: { type: String, enum: ROLES, default: 'customer' },
    isBlocked: { type: Boolean, default: false },
    phone: { type: String, default: null, match: PHONE_RE },
    addresses: {
      type: [addressSchema],
      default: [],
      validate: {
        validator: (v) => v.length <= LIMITS.maxAddresses,
        message: 'Too many addresses',
      },
    },
    emailVerifyTokenHash: { type: String, default: null },
    emailVerifyExpiresAt: { type: Date, default: null },
    passwordResetTokenHash: { type: String, default: null },
    passwordResetExpiresAt: { type: Date, default: null },
    lastLoginAt: { type: Date, default: null },
    deletedAt: { type: Date, default: null },
  },
  { timestamps: true },
);

// Unique only when set: partial indexes, not sparse (spec §4).
userSchema.index(
  { googleId: 1 },
  { unique: true, partialFilterExpression: { googleId: { $type: 'string' } } },
);
userSchema.index(
  { emailVerifyTokenHash: 1 },
  { partialFilterExpression: { emailVerifyTokenHash: { $type: 'string' } } },
);
userSchema.index(
  { passwordResetTokenHash: 1 },
  { partialFilterExpression: { passwordResetTokenHash: { $type: 'string' } } },
);
userSchema.index({ role: 1 });

export const User = mongoose.models.User ?? mongoose.model('User', userSchema);

/** Public user DTO (spec §5.1). Never includes hashes or tokens. */
export function toUserDto(u) {
  return {
    id: String(u._id),
    name: u.name,
    email: u.email,
    avatarUrl: u.avatarUrl ?? null,
    role: u.role,
    phone: u.phone ?? null,
    emailVerified: Boolean(u.emailVerified),
    hasPassword: Boolean(u.passwordHash),
  };
}

export function toAddressDto(a) {
  return {
    id: String(a._id),
    fullName: a.fullName,
    phone: a.phone,
    line1: a.line1,
    line2: a.line2 ?? '',
    landmark: a.landmark ?? '',
    city: a.city,
    state: a.state,
    stateCode: a.stateCode,
    pincode: a.pincode,
    isDefault: Boolean(a.isDefault),
  };
}
