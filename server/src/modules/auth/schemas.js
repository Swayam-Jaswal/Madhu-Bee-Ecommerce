import { z } from 'zod';

export const email = z
  .string({ error: 'Enter your email' })
  .trim()
  .toLowerCase()
  .max(254, 'Enter a valid email')
  .pipe(z.email({ error: 'Enter a valid email' }));

export const name = z
  .string({ error: 'Enter your name' })
  .trim()
  .min(2, 'Name must be at least 2 characters')
  .max(60, 'Name must be at most 60 characters');

// 8–64 characters (bcrypt only reads 72 bytes), spec §6.2.
export const password = z
  .string({ error: 'Enter a password' })
  .min(8, 'Use at least 8 characters')
  .max(64, 'Use at most 64 characters')
  .refine((v) => Buffer.byteLength(v, 'utf8') <= 72, 'That password is too long');

const token = z.string().regex(/^[a-f0-9]{64}$/, 'This link has expired or was already used.');

export const signupBody = z.object({ name, email });
export const completeSignupBody = z.object({ token, password });
export const emailOnlyBody = z.object({ email });
export const loginBody = z.object({
  email,
  password: z.string({ error: 'Enter your password' }).min(1, 'Enter your password').max(200),
});
export const googleBody = z.object({ credential: z.string().min(20).max(4096) });
export const resetPasswordBody = z.object({ token, password });
export const tokenInfoBody = z.object({ token, purpose: z.enum(['signup', 'reset']) });
