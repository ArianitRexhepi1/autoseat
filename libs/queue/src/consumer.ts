import { Worker } from 'bullmq';
import type { Job } from 'bullmq';
import { QUEUE_NAME, DEFAULT_CONCURRENCY } from '@autoseat/shared';
import type { JobPayload, JobResult } from '@autoseat/shared';
import { createRedisConnection } from './config';

type JobHandler = (job: Job<JobPayload>) => Promise<JobResult>;

function parseConcurrency(): number {
  const envValue = process.env.QUEUE_CONCURRENCY;
  if (!envValue) {
    return DEFAULT_CONCURRENCY;
  }

  const parsed = parseInt(envValue, 10);
  if (Number.isNaN(parsed) || parsed < 1) {
    return DEFAULT_CONCURRENCY;
  }

  return parsed;
}

export class QueueConsumer {
  private worker: Worker<JobPayload, JobResult> | undefined;

  createWorker(handler: JobHandler): Worker<JobPayload, JobResult> {
    const concurrency = parseConcurrency();

    const worker = new Worker<JobPayload, JobResult>(
      QUEUE_NAME,
      async (job) => handler(job),
      {
        connection: createRedisConnection(),
        concurrency,
      },
    );

    worker.on('completed', (job: Job<JobPayload, JobResult>) => {
      const jobId = job.id ?? 'unknown';
      process.stdout.write(`[queue] Job ${jobId} completed\n`);
    });

    worker.on('failed', (job: Job<JobPayload, JobResult> | undefined, error: Error) => {
      const jobId = job?.id ?? 'unknown';
      process.stdout.write(`[queue] Job ${jobId} failed: ${error.message}\n`);
    });

    worker.on('stalled', (jobId: string) => {
      process.stdout.write(`[queue] Job ${jobId} stalled\n`);
    });

    this.worker = worker;
    return worker;
  }

  async close(): Promise<void> {
    if (this.worker) {
      await this.worker.close();
      this.worker = undefined;
    }
  }
}
