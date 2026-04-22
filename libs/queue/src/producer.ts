import { Queue } from 'bullmq';
import type { JobsOptions } from 'bullmq';
import { QUEUE_NAME } from '@autoseat/shared';
import type { JobPayload } from '@autoseat/shared';
import { createRedisConnection } from './config';

const DEFAULT_JOB_OPTIONS: JobsOptions = {
  attempts: 3,
  backoff: {
    type: 'exponential',
    delay: 5000,
  },
  removeOnComplete: { count: 100 },
  removeOnFail: { count: 500 },
};

export class QueueProducer {
  private readonly queue: Queue<JobPayload>;

  constructor() {
    this.queue = new Queue<JobPayload>(QUEUE_NAME, {
      connection: createRedisConnection(),
    });
  }

  async enqueueJob(payload: JobPayload, customJobId?: string): Promise<string> {
    const opts = customJobId
      ? { ...DEFAULT_JOB_OPTIONS, jobId: customJobId }
      : DEFAULT_JOB_OPTIONS;
    const job = await this.queue.add(QUEUE_NAME, payload, opts);

    const resultId = job.id;
    if (!resultId) {
      throw new Error('Failed to obtain job ID from BullMQ');
    }

    return resultId;
  }

  async close(): Promise<void> {
    await this.queue.close();
  }
}
