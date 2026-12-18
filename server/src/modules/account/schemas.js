import { z } from 'zod';
import { PHONE_RE, PINCODE_RE, STATE_NAMES } from '../../config/constants.js';
import { name, password } from '../auth/schemas.js';

// "98765 43210", "+91 98765-43210" → "9876543210"
const phoneDigits = (v) =>
  typeof v === 'string'
    ? v.replace(/[\s-]/g, '').replace(/^(\+91|0091|91(?=\d{10}$)|0(?=\d{10}$))/, '')
    : v;

export const phone = z.preprocess(
  phoneDigits,
  z.string().regex(PHONE_RE, 'Enter a valid 10-digit mobile number'),
);
const optionalPhone = z.preprocess(
  (v) => (v === '' || v === null ? null : phoneDigits(v)),
  z.string().regex(PHONE_RE, 'Enter a valid 10-digit mobile number').nullable(),
);

export const profileBody = z.object({ name, phone: optionalPhone.optional() });

export const changePasswordBody = z.object({
  currentPassword: z.string().max(200).optional(),
  newPassword: password,
});

export const deleteAccountBody = z.object({
  confirm: z.literal('DELETE', { error: 'Type DELETE to confirm' }),
  password: z.string().max(200).optional(),
});

const text = (label, max) =>
  z.string().trim().max(max, `${label} must be at most ${max} characters`);
const required = (label, max) => text(label, max).min(1, `Enter ${label.toLowerCase()}`);

const addressFields = {
  fullName: z
    .string()
    .trim()
    .min(2, 'Full name must be at least 2 characters')
    .max(60, 'Full name must be at most 60 characters'),
  phone,
  line1: required('Address line 1', 120),
  line2: text('Address line 2', 120),
  landmark: text('Landmark', 80),
  city: required('City', 60),
  state: z.enum(STATE_NAMES, { error: 'Choose a state' }),
  pincode: z.string().trim().regex(PINCODE_RE, 'Enter a valid 6-digit pincode'),
  isDefault: z.boolean(),
};

export const addressBody = z.object({
  ...addressFields,
  line2: addressFields.line2.optional().default(''),
  landmark: addressFields.landmark.optional().default(''),
  isDefault: addressFields.isDefault.optional().default(false),
});

// PATCH: every field optional and no defaults, so missing fields are left unchanged.
export const addressPatchBody = z.object(addressFields).partial();

export const addressParams = z.object({ id: z.string().regex(/^[a-f0-9]{24}$/i) });
