import { QueueConsumer } from '@autoseat/queue';
import { createJobHandler } from './job-handler.js';
import { createLogger } from './logger.js';

const logger = createLogger();

async function main(): Promise<void> {
  logger.info('Starting worker...');

  const consumer = new QueueConsumer();
  const handler = createJobHandler(logger);

  consumer.createWorker(handler);
  logger.info('Worker is listening for jobs');

  const shutdown = async (signal: string): Promise<void> => {
    logger.info({ signal }, 'Shutting down worker...');
    await consumer.close();
    process.exit(0);
  };

  process.on('SIGTERM', () => void shutdown('SIGTERM'));
  process.on('SIGINT', () => void shutdown('SIGINT'));
}

main().catch((error: unknown) => {
  const err = error instanceof Error ? error : new Error(String(error));
  logger.error({ err }, 'Worker failed to start');
  process.exit(1);
});
