import type { Request, Response, NextFunction } from 'express';
import { ZodError } from 'zod';
import { createLogger } from '../logger.js';

const logger = createLogger();

export function errorHandler(
  err: unknown,
  _req: Request,
  res: Response,
  _next: NextFunction
): void {
  if (err instanceof ZodError) {
    res.status(400).json({
      success: false,
      error: 'Validation error',
      details: err.errors,
    });
    return;
  }

  if (err instanceof Error) {
    logger.error({ error: err.message, stack: err.stack }, 'Unhandled error');
    res.status(500).json({
      success: false,
      error: 'Internal server error',
    });
    return;
  }

  logger.error({ error: err }, 'Unknown error');
  res.status(500).json({
    success: false,
    error: 'Internal server error',
  });
}
