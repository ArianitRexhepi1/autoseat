import { createApp } from './app.js';
import { createLogger } from './logger.js';

const logger = createLogger();
const port = parseInt(process.env.API_PORT ?? '3000', 10);

async function main(): Promise<void> {
  const app = await createApp();

  app.listen(port, () => {
    logger.info({ port }, 'API server started');
  });
}

main().catch((error: unknown) => {
  logger.error({ error }, 'Failed to start API server');
  process.exit(1);
});
