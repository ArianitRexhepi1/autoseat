export const QUEUE_NAME = 'autoseat-jobs';

export const REDIS_KEY_PREFIX = {
  JOB: 'job:',
  USER_JOBS: 'user:jobs:',
  USER: 'user:',
  SESSION: 'session:',
} as const;

export const DEFAULT_CONCURRENCY = 2;
export const DEFAULT_MAX_RETRIES = 3;
export const DEFAULT_JOB_TIMEOUT = 60_000;

export const STRATEGIES = ['mock', 'standard', 'aggressive', 'scrape'] as const;
