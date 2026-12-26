import { serveMedia } from './services/media.js';
import { catalog } from './modules/catalog/routes.js';
import { cartRouter } from './modules/cart/routes.js';
import { orders, webhook } from './modules/orders/routes.js';
import { contact } from './modules/contact/routes.js';
import compression from 'compression';
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';
import express from 'express';
import helmet from 'helmet';
import { pinoHttp } from 'pino-http';
import { env } from './config/env.js';
import { logger, requestLog } from './utils/logger.js';
import { errorHandler } from './middleware/errorHandler.js';
import { apiNotFound } from './middleware/notFound.js';
import { healthRouter } from './modules/health/routes.js';
import { settingsRouter } from './modules/settings/routes.js';
import { authRouter } from './modules/auth/routes.js';
import { accountRouter } from './modules/account/routes.js';
import { adminRouter } from './modules/admin/routes.js';
import { createSessionMiddleware } from './middleware/session.js';
import { originCheck } from './middleware/originCheck.js';
import { createRateLimits } from './middleware/rateLimits.js';
import { headForPath, seoRoutes } from './services/seo.js';

const here = path.dirname(fileURLToPath(import.meta.url));
export const CLIENT_DIST = path.resolve(here, '../../client/dist');

const CSP_DIRECTIVES = {
  defaultSrc: ["'self'"],
  scriptSrc: [
    "'self'",
    'https://checkout.razorpay.com',
    'https://*.razorpay.com',
    'https://accounts.google.com/gsi/client',
  ],
  frameSrc: [
    'https://api.razorpay.com',
    'https://*.razorpay.com',
    'https://accounts.google.com/gsi/',
  ],
  connectSrc: ["'self'", 'https://*.razorpay.com', 'https://accounts.google.com/gsi/'],
  imgSrc: [
    "'self'",
    'data:',
    'blob:',
    'https://*.razorpay.com',
    'https://*.googleusercontent.com',
    'https://ik.imagekit.io',
  ],
  styleSrc: ["'self'", "'unsafe-inline'", 'https://accounts.google.com/gsi/style'],
  fontSrc: ["'self'", 'data:'],
  objectSrc: ["'none'"],
  baseUri: ["'self'"],
  formAction: ["'self'"],
  frameAncestors: ["'none'"],
};

/**
 * Builds the Express app (spec §3 middleware order). Exported for tests.
 * @param {{ serveClient?: boolean, distDir?: string, apiRouters?: (api: import('express').Router) => void }} [options]
 */
export function createApp(options = {}) {
  const distDir = options.distDir ?? CLIENT_DIST;
  const indexPath = path.join(distDir, 'index.html');
  const serveClient = options.serveClient ?? (!env.isTest && fs.existsSync(indexPath));

  const app = express();
  app.disable('x-powered-by');
  app.set('trust proxy', 1); // Render terminates TLS

  app.use(
    pinoHttp({
      logger,
      serializers: { req: requestLog, res: ({ statusCode }) => ({ statusCode }) },
      genReqId(req, res) {
        const incoming = req.headers['x-request-id'];
        const id =
          typeof incoming === 'string' && /^[\w-]{8,64}$/.test(incoming)
            ? incoming
            : crypto.randomUUID();
        res.setHeader('X-Request-Id', id);
        return id;
      },
      autoLogging: { ignore: (req) => req.url === '/api/health' },
      customLogLevel(_req, res, err) {
        if (err || res.statusCode >= 500) return 'error';
        if (res.statusCode >= 400) return 'warn';
        return 'info';
      },
    }),
  );

  app.use(
    helmet({
      contentSecurityPolicy:
        env.isProd || (env.isTest && serveClient)
          ? { useDefaults: false, directives: CSP_DIRECTIVES }
          : false,
      crossOriginOpenerPolicy: { policy: 'same-origin-allow-popups' }, // Google sign-in popup
      crossOriginEmbedderPolicy: false,
    }),
  );

  app.post(
    '/api/webhooks/razorpay',
    express.raw({ type: 'application/json', limit: '1mb' }),
    webhook,
  );

  app.get('/api/media/:file', serveMedia());
  app.use(express.json({ limit: '100kb' }));

  const limits = createRateLimits(); // fresh in-memory counters per app instance
  const api = express.Router();
  api.use('/health', healthRouter); // before the session: Render polls it constantly
  api.use((req, res, next) => {
    res.set('Cache-Control', 'private, no-store');
    next();
  });
  api.use(createSessionMiddleware());
  api.use(originCheck);
  api.use(limits.api);
  api.use('/settings', settingsRouter);
  api.use('/auth', authRouter(limits));
  api.use('/me', accountRouter(limits));
  api.use('/admin', adminRouter());
  api.post('/contact', limits.contact, ...contact);
  api.use(catalog);
  api.use('/cart', cartRouter(limits));
  api.use('/orders', orders(limits));
  options.apiRouters?.(api);
  api.use(apiNotFound);
  app.use('/api', api);

  seoRoutes(app);

  if (serveClient) {
    app.use(compression());
    // Only redirect known storefront URLs. Keep campaign and variant query strings.
    app.get('/index.html', (req, res) => res.redirect(301, '/' + req.url.slice(req.path.length)));
    app.get(
      /^\/(?:shop|about|candle-care|contact|faq|shipping-policy|refund-policy|privacy-policy|terms|(?:shop|products)\/[a-z0-9-]+)\/$/,
      (req, res) => res.redirect(301, req.path.slice(0, -1) + req.url.slice(req.path.length)),
    );
    // Development previews can be rebuilt while running. Cache deployed HTML once.
    const indexHtml = env.NODE_ENV === 'development' ? null : fs.readFileSync(indexPath, 'utf8');
    app.use(
      express.static(distDir, {
        index: false,
        setHeaders(res, filePath) {
          if (filePath.includes(`${path.sep}assets${path.sep}`)) {
            res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
          } else {
            res.setHeader('Cache-Control', 'public, max-age=3600');
          }
        },
      }),
    );
    app.get('/{*splat}', async (req, res) => {
      const { status, head, noindex } = await headForPath(
        req.path,
        Object.hasOwn(req.query, 'preview'),
      );
      if (noindex) res.set({ 'X-Robots-Tag': 'noindex', 'Referrer-Policy': 'no-referrer' });

      res
        .status(status)
        .set('Cache-Control', noindex ? 'private, no-store' : 'no-cache')
        .type('html')
        .send(
          (indexHtml ?? (await fs.promises.readFile(indexPath, 'utf8'))).replace(
            '<!--app-head-->',
            () => head,
          ),
        );
    });
  }

  app.use(errorHandler);
  return app;
}
