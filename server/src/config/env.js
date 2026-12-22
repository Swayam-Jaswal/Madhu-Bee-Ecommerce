import crypto from 'node:crypto';
import { z } from 'zod';

// Validates process.env once at startup (spec §19).
// Each variable becomes required in production from the milestone that first uses it
// (PROGRESS.md, decision on open question 1). Add names to PROD_REQUIRED as milestones land.
const PROD_REQUIRED = [
  // M1
  'APP_URL',
  'MONGODB_URI',
  // M2
  'SESSION_SECRET',
  'GOOGLE_CLIENT_ID',
  'EMAIL_FROM',
  'ADMIN_ALERT_EMAIL',
  'R2_ACCOUNT_ID',
  'R2_BUCKET',
  'R2_ACCESS_KEY_ID',
  'R2_SECRET_ACCESS_KEY',
  'RAZORPAY_KEY_ID',
  'RAZORPAY_KEY_SECRET',
  'RAZORPAY_WEBHOOK_SECRET',
];

const blankToUndefined = (v) => (typeof v === 'string' && v.trim() === '' ? undefined : v);
const optionalString = z.preprocess(blankToUndefined, z.string().trim().optional());
const optionalUrl = z.preprocess(blankToUndefined, z.url().optional());

const schema = z.object({
  NODE_ENV: z.enum(['development', 'production', 'test']).default('development'),
  PORT: z.coerce.number().int().min(1).max(65535).default(4000),
  APP_URL: z.preprocess(blankToUndefined, z.url().default('http://localhost:5173')),
  MONGODB_URI: z.preprocess(
    blankToUndefined,
    z
      .string()
      .regex(/^mongodb(\+srv)?:\/\//, 'must start with mongodb:// or mongodb+srv://')
      .optional(),
  ),
  SESSION_SECRET: z.preprocess(
    blankToUndefined,
    z.string().min(32, 'must be at least 32 characters (64+ recommended)').optional(),
  ),
  GOOGLE_CLIENT_ID: optionalString,
  RAZORPAY_KEY_ID: optionalString,
  RAZORPAY_KEY_SECRET: optionalString,
  RAZORPAY_WEBHOOK_SECRET: optionalString,
  R2_ACCOUNT_ID: z.preprocess(
    blankToUndefined,
    z
      .string()
      .trim()
      .regex(/^[a-f0-9]{32}$/i, 'expected a Cloudflare account ID')
      .optional(),
  ),
  R2_BUCKET: z.preprocess(
    blankToUndefined,
    z
      .string()
      .trim()
      .regex(/^[a-z0-9][a-z0-9-]{1,61}[a-z0-9]$/, 'expected an R2 bucket name')
      .optional(),
  ),
  R2_ACCESS_KEY_ID: optionalString,
  R2_SECRET_ACCESS_KEY: optionalString,
  EMAIL_TRANSPORT: z.preprocess(blankToUndefined, z.enum(['console', 'resend']).default('console')),
  RESEND_API_KEY: optionalString,
  EMAIL_FROM: z.preprocess(blankToUndefined, z.string().default('Madhu-Bee <orders@example.com>')),
  ADMIN_ALERT_EMAIL: z.preprocess(blankToUndefined, z.email().optional()),
  LOG_LEVEL: z.preprocess(
    blankToUndefined,
    z.enum(['fatal', 'error', 'warn', 'info', 'debug', 'trace', 'silent']).default('info'),
  ),
  SENTRY_DSN: optionalUrl,
});

export function parseEnv(source = process.env) {
  const result = schema.safeParse(source);
  const problems = [];
  if (!result.success) {
    for (const issue of result.error.issues) {
      problems.push(`${issue.path.join('.')}: ${issue.message}`);
    }
    return { problems };
  }
  const env = result.data;

  const origin = new URL(env.APP_URL);
  if (
    !['http:', 'https:'].includes(origin.protocol) ||
    origin.username ||
    origin.password ||
    origin.pathname !== '/' ||
    origin.search ||
    origin.hash
  ) {
    problems.push('APP_URL: use a site origin without credentials, path, query or fragment');
  }
  env.APP_URL = origin.origin;
  const storageKeys = PROD_REQUIRED.filter((key) => key.startsWith('R2_'));
  if (
    env.NODE_ENV === 'development' &&
    storageKeys.some((k) => env[k]) &&
    storageKeys.some((k) => !env[k])
  ) {
    problems.push(
      'R2: supply all four storage settings or leave them all empty for local development',
    );
  }
  if (env.NODE_ENV === 'production') {
    if (env.EMAIL_TRANSPORT !== 'resend')
      problems.push('EMAIL_TRANSPORT: use resend in production');
    if (!env.APP_URL.startsWith('https://')) problems.push('APP_URL: use HTTPS in production');
    for (const name of PROD_REQUIRED) {
      if (!blankToUndefined(source[name])) problems.push(`${name}: required in production`);
    }
  }
  if (env.EMAIL_TRANSPORT === 'resend' && !env.RESEND_API_KEY) {
    problems.push('RESEND_API_KEY: required when EMAIL_TRANSPORT=resend');
  }
  if (!env.MONGODB_URI && !problems.some((p) => p.startsWith('MONGODB_URI'))) {
    problems.push('MONGODB_URI: required (your MongoDB Atlas connection string)');
  }
  if (problems.length) return { problems };

  if (!env.SESSION_SECRET) {
    // Development/test only: a random secret per process (sessions reset when the server restarts).
    env.SESSION_SECRET = crypto.randomBytes(48).toString('base64url');
    env.SESSION_SECRET_GENERATED = true;
  }
  env.isProd = env.NODE_ENV === 'production';
  env.isTest = env.NODE_ENV === 'test';
  env.APP_ORIGIN = new URL(env.APP_URL).origin;
  return { env };
}

function load() {
  const { env, problems } = parseEnv();
  if (problems) {
    console.error(
      `\nInvalid or missing environment variables:\n  - ${problems.join('\n  - ')}\n\n` +
        'Set them in server/.env, in .env at the repo root (see .env.example) or in the host environment.\n',
    );
    process.exit(1);
  }
  return Object.freeze(env);
}

export const env = load();
