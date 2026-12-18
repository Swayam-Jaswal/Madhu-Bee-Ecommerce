import { z } from 'zod';

// Client-side rules mirror the server's (server/src/modules/auth/schemas.js).
export const emailField = z
  .string()
  .trim()
  .min(1, 'Enter your email')
  .pipe(z.email({ error: 'Enter a valid email' }));
export const nameField = z
  .string()
  .trim()
  .min(2, 'Name must be at least 2 characters')
  .max(60, 'Name must be at most 60 characters');
export const passwordField = z
  .string()
  .min(8, 'Use at least 8 characters')
  .max(64, 'Use at most 64 characters');

export const newPasswordSchema = z
  .object({ password: passwordField, confirm: z.string().min(1, 'Confirm your password') })
  .refine((v) => v.password === v.confirm, { path: ['confirm'], message: 'Passwords don’t match' });

/** Copy server field errors (error.details) onto a React Hook Form. Returns true if any were set. */
export function applyServerErrors(err, setError, fields) {
  const details = err?.details;
  if (!details) return false;
  let any = false;
  for (const [field, message] of Object.entries(details)) {
    if (!fields || fields.includes(field)) {
      setError(field, { type: 'server', message });
      any = true;
    }
  }
  return any;
}
