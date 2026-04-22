import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import pinoHttp from 'pino-http';
import { createLogger } from './logger.js';
import { jobRouter } from './routes/jobs.js';
import { authRouter } from './routes/auth.js';
import { healthRouter } from './routes/health.js';
import { errorHandler } from './middleware/error-handler.js';

export async function createApp(): Promise<express.Application> {
  const app = express();
  const logger = createLogger();

  app.use(helmet());
  app.use(cors({ origin: process.env.CORS_ORIGIN ?? '*' }));
  app.use(express.json());
  app.use(pinoHttp({ logger }));

  app.use('/health', healthRouter);
  app.use('/auth', authRouter);
  app.use('/jobs', jobRouter);

  app.use(errorHandler);

  return app;
}
