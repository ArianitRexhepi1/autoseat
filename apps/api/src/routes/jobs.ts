import { Router } from 'express';
import Redis from 'ioredis';
import { v4 as uuidv4 } from 'uuid';
import {
  createJobSchema,
  JobStatus,
  REDIS_KEY_PREFIX,
} from '@autoseat/shared';
import type { JobPayload, JobRecord } from '@autoseat/shared';
import { QueueProducer } from '@autoseat/queue';
import { authenticate } from '../middleware/auth.js';
import type { AuthRequest } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import { createLogger } from '../logger.js';

const logger = createLogger();
export const jobRouter = Router();

jobRouter.use(authenticate);

function getRedis(): Redis {
  return new Redis({
    host: process.env.REDIS_HOST ?? 'localhost',
    port: parseInt(process.env.REDIS_PORT ?? '6379', 10),
    password: process.env.REDIS_PASSWORD ?? undefined,
  });
}

let producer: QueueProducer | null = null;

function getProducer(): QueueProducer {
  if (!producer) {
    producer = new QueueProducer();
  }
  return producer;
}

jobRouter.post('/', validate(createJobSchema), async (req: AuthRequest, res, next) => {
  const redis = getRedis();
  try {
    const { url, strategy, ticketCount, maxPrice, minRating } = req.body as {
      url: string;
      strategy: string;
      ticketCount: number;
      maxPrice?: number;
      minRating?: number;
    };
    const userId = req.userId!;

    const jobId = uuidv4();
    const now = new Date().toISOString();

    const payload: JobPayload = {
      url, strategy, ticketCount, userId,
      ...(maxPrice != null ? { maxPrice } : {}),
      ...(minRating != null ? { minRating } : {}),
    };

    const record: JobRecord = {
      id: jobId,
      payload,
      status: JobStatus.PENDING,
      createdAt: now,
      updatedAt: now,
    };

    await redis.set(`${REDIS_KEY_PREFIX.JOB}${jobId}`, JSON.stringify(record));
    await redis.lpush(`${REDIS_KEY_PREFIX.USER_JOBS}${userId}`, jobId);

    const queueJobId = await getProducer().enqueueJob({ ...payload }, jobId);

    const updatedRecord: JobRecord = {
      ...record,
      status: JobStatus.QUEUED,
      updatedAt: new Date().toISOString(),
    };
    await redis.set(`${REDIS_KEY_PREFIX.JOB}${jobId}`, JSON.stringify(updatedRecord));

    logger.info({ jobId, queueJobId, userId, strategy }, 'Job created and queued');

    res.status(201).json({
      success: true,
      data: { jobId, status: JobStatus.QUEUED },
    });
  } catch (error) {
    next(error);
  } finally {
    await redis.quit();
  }
});

jobRouter.get('/:id', async (req: AuthRequest, res, next) => {
  const redis = getRedis();
  try {
    const { id } = req.params;

    const data = await redis.get(`${REDIS_KEY_PREFIX.JOB}${id}`);
    if (!data) {
      res.status(404).json({ success: false, error: 'Job not found' });
      return;
    }

    const record = JSON.parse(data) as JobRecord;

    if (record.payload.userId !== req.userId) {
      res.status(403).json({ success: false, error: 'Access denied' });
      return;
    }

    res.json({ success: true, data: record });
  } catch (error) {
    next(error);
  } finally {
    await redis.quit();
  }
});

jobRouter.get('/', async (req: AuthRequest, res, next) => {
  const redis = getRedis();
  try {
    const userId = req.userId!;
    const jobIds = await redis.lrange(`${REDIS_KEY_PREFIX.USER_JOBS}${userId}`, 0, -1);

    if (jobIds.length === 0) {
      res.json({ success: true, data: [], meta: { total: 0 } });
      return;
    }

    const pipeline = redis.pipeline();
    for (const id of jobIds) {
      pipeline.get(`${REDIS_KEY_PREFIX.JOB}${id}`);
    }
    const results = await pipeline.exec();

    const jobs: JobRecord[] = [];
    if (results) {
      for (const [err, data] of results) {
        if (!err && data) {
          jobs.push(JSON.parse(data as string) as JobRecord);
        }
      }
    }

    res.json({
      success: true,
      data: jobs,
      meta: { total: jobs.length },
    });
  } catch (error) {
    next(error);
  } finally {
    await redis.quit();
  }
});
