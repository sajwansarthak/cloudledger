import cookieParser from 'cookie-parser';
import cors from 'cors';
import express from 'express';
import helmet from 'helmet';
import morgan from 'morgan';
import { config } from './config/env.js';
import { errorHandler, notFound } from './middleware/errorHandler.js';
import apiRoutes from './routes/index.js';

/**
 * Build the Express app without starting a server or connecting to MongoDB,
 * so tests can drive it with supertest against an in-memory database.
 *
 * Express 5 passes rejected promises from async handlers to the error handler,
 * so controllers can simply `throw` without try/catch or an asyncHandler wrapper.
 */
export function createApp() {
  const app = express();

  // Behind a reverse proxy (nginx in Docker), trust X-Forwarded-For so rate
  // limiting sees the real client IP instead of the proxy's.
  app.set('trust proxy', config.trustProxy);

  app.use(helmet());
  app.use(cors({ origin: config.clientOrigin, credentials: true }));
  app.use(express.json({ limit: '100kb' }));
  app.use(cookieParser());
  if (!config.isTest) app.use(morgan(config.isProd ? 'combined' : 'dev'));

  app.use('/api', apiRoutes);

  app.use(notFound);
  app.use(errorHandler);

  return app;
}
