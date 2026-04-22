import { Queue, QueueEvents } from 'bullmq';
import { QUEUE_NAME } from '@autoseat/shared';
import { createRedisConnection } from './config';

export class QueueEventListener {
  private readonly queueEvents: QueueEvents;
  private readonly queue: Queue;

  constructor() {
    const connection = createRedisConnection();

    this.queueEvents = new QueueEvents(QUEUE_NAME, {
      connection,
    });

    this.queue = new Queue(QUEUE_NAME, {
      connection,
    });
  }

  async getJobState(jobId: string): Promise<string> {
    if (!jobId) {
      throw new Error('jobId is required');
    }

    const job = await this.queue.getJob(jobId);
    if (!job) {
      throw new Error(`Job ${jobId} not found`);
    }

    const state = await job.getState();
    return state;
  }

  async close(): Promise<void> {
    await Promise.all([
      this.queueEvents.close(),
      this.queue.close(),
    ]);
  }
}
