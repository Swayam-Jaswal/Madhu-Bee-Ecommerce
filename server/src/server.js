import { env } from './config/env.js';
import { connectDb, disconnectDb } from './config/db.js';
import { logger } from './utils/logger.js';
import { createApp } from './app.js';

process.on('unhandledRejection', (reason) => {
  logger.fatal({ err: reason }, 'Unhandled promise rejection');
  process.exit(1);
});
process.on('uncaughtException', (err) => {
  logger.fatal({ err }, 'Uncaught exception');
  process.exit(1);
});

if (env.SESSION_SECRET_GENERATED) {
  logger.warn(
    'SESSION_SECRET is not set: using a random one, so logins reset when the server restarts.',
  );
}

await connectDb();
const app = createApp();
const server = app.listen(env.PORT, () => {
  logger.info(`Server listening on http://localhost:${env.PORT} (${env.NODE_ENV})`);
});
server.requestTimeout = 30_000; // spec §18
server.headersTimeout = 35_000;
server.keepAliveTimeout = 65_000; // longer than Render's load balancer idle timeout

let shuttingDown = false;
async function shutdown(signal) {
  if (shuttingDown) return;
  shuttingDown = true;
  logger.info({ signal }, 'Shutting down');
  const force = setTimeout(() => {
    logger.warn('In-flight requests did not finish within 10 s; exiting');
    process.exit(1);
  }, 10_000);
  force.unref();
  server.close(async () => {
    try {
      await disconnectDb();
    } finally {
      clearTimeout(force);
      process.exit(0);
    }
  });
  server.closeIdleConnections();
}
process.on('SIGTERM', () => shutdown('SIGTERM'));
process.on('SIGINT', () => shutdown('SIGINT'));
