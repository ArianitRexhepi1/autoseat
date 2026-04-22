import type { ConnectionOptions } from 'bullmq';

interface RedisConfig {
  readonly host: string;
  readonly port: number;
  readonly password: string | undefined;
}

function loadRedisConfig(): RedisConfig {
  const host = process.env.REDIS_HOST;
  if (!host) {
    throw new Error('REDIS_HOST environment variable is required');
  }

  const portStr = process.env.REDIS_PORT;
  if (!portStr) {
    throw new Error('REDIS_PORT environment variable is required');
  }

  const port = parseInt(portStr, 10);
  if (Number.isNaN(port) || port < 1 || port > 65535) {
    throw new Error(`REDIS_PORT must be a valid port number, got: ${portStr}`);
  }

  return {
    host,
    port,
    password: process.env.REDIS_PASSWORD || undefined,
  };
}

export function createRedisConnection(): ConnectionOptions {
  const config = loadRedisConfig();

  return {
    host: config.host,
    port: config.port,
    password: config.password,
  };
}
