import type { Job } from 'bullmq';
import type { Logger } from 'pino';
import Redis from 'ioredis';
import { JobStatus, REDIS_KEY_PREFIX } from '@autoseat/shared';
import type { JobPayload, JobResult, JobRecord, ScrapeResult } from '@autoseat/shared';
import { BrowserManager, navigateTo, takeScreenshot, findScraper, scrapeGeneric } from '@autoseat/browser';
import { getStrategyConfig, generateMockSeatMap, parseSeatMap, selectBestSeats } from '@autoseat/strategy';

function getRedis(): Redis {
  return new Redis({
    host: process.env.REDIS_HOST ?? 'localhost',
    port: parseInt(process.env.REDIS_PORT ?? '6379', 10),
    password: process.env.REDIS_PASSWORD ?? undefined,
  });
}

async function updateJobStatus(
  redis: Redis,
  jobId: string,
  status: JobStatus,
  result?: JobResult
): Promise<void> {
  const raw = await redis.get(`${REDIS_KEY_PREFIX.JOB}${jobId}`);
  if (!raw) return;

  const record = JSON.parse(raw) as JobRecord;
  const updated: JobRecord = {
    ...record,
    status,
    updatedAt: new Date().toISOString(),
    ...(result ? { result } : {}),
  };
  await redis.set(`${REDIS_KEY_PREFIX.JOB}${jobId}`, JSON.stringify(updated));
}

async function handleScrapeJob(
  job: Job<JobPayload>,
  browserManager: BrowserManager,
  log: (msg: string) => void
): Promise<{ scrapeResult: ScrapeResult; screenshotPath: string }> {
  const { url, maxPrice, minRating } = job.data;

  log('Launching browser...');
  const headless = process.env.BROWSER_HEADLESS !== 'false';
  const { browser, context } = await browserManager.launch({ headless });
  const page = await browserManager.createPage(context);

  try {
    log(`Navigating to ${url}`);
    await navigateTo(page, url, 30_000);
    log('Page loaded successfully');

    // Wait for content to render
    await page.waitForTimeout(1000);

    const scraper = findScraper(url);
    const filters = { maxPrice, minRating };

    let scrapeResult: ScrapeResult;
    if (scraper) {
      log(`Found specialized scraper for ${url}`);
      scrapeResult = await scraper(page, filters);
    } else {
      log(`Using generic scraper for ${url} — will auto-detect page structure`);
      scrapeResult = await scrapeGeneric(page, filters);
    }

    log(`Scraped ${scrapeResult.totalFound} items, ${scrapeResult.filtered} after filtering`);

    for (const item of scrapeResult.items.slice(0, 5)) {
      const priceStr = item.price != null ? ` | $${item.price}` : '';
      const ratingStr = item.rating != null ? ` | ${item.rating}/5 stars` : '';
      log(`  -> ${item.title}${priceStr}${ratingStr}`);
    }

    if (scrapeResult.items.length > 5) {
      log(`  ... and ${scrapeResult.items.length - 5} more items`);
    }

    const screenshotPath = `/tmp/autoseat-${job.id}.png`;
    await takeScreenshot(page, screenshotPath);
    log('Screenshot captured');

    return { scrapeResult, screenshotPath };
  } finally {
    await browserManager.close(browser);
  }
}

async function handleSeatJob(
  job: Job<JobPayload>,
  browserManager: BrowserManager,
  log: (msg: string) => void
): Promise<{ selectedSeats: JobResult['selectedSeats']; screenshotPath: string }> {
  const { url, strategy, ticketCount } = job.data;

  const config = getStrategyConfig(strategy);
  log(`Strategy config loaded: timeout=${config.timeout}ms, maxRetries=${config.maxRetries}`);

  log('Launching browser...');
  const headless = process.env.BROWSER_HEADLESS !== 'false';
  const { browser, context } = await browserManager.launch({ headless });
  const page = await browserManager.createPage(context);

  try {
    log(`Navigating to ${url}`);
    await navigateTo(page, url, config.timeout);
    log('Page loaded successfully');

    const waitTime = 1000 + Math.random() * 2000;
    log(`Simulating queue wait: ${Math.round(waitTime)}ms`);
    await page.waitForTimeout(waitTime);

    log('Parsing seat map...');
    const mockSvg = generateMockSeatMap(10, 20);
    const rawSeats = parseSeatMap(mockSvg);
    log(`Found ${rawSeats.length} seats in map`);

    const selectedSeats = selectBestSeats(rawSeats, config.preferences, ticketCount);
    log(`Selected ${selectedSeats.length} best seats`);

    for (const seat of selectedSeats) {
      log(`Clicking seat ${seat.row}${seat.number} (price: $${seat.price}, score: ${seat.score})`);
      await page.waitForTimeout(300 + Math.random() * 500);
    }

    const screenshotPath = `/tmp/autoseat-${job.id}.png`;
    await takeScreenshot(page, screenshotPath);
    log('Screenshot captured');

    return { selectedSeats, screenshotPath };
  } finally {
    await browserManager.close(browser);
  }
}

export function createJobHandler(logger: Logger) {
  const browserManager = new BrowserManager();

  return async function handleJob(job: Job<JobPayload>): Promise<JobResult> {
    const { strategy, userId } = job.data;
    const jobId = job.id ?? 'unknown';
    const logs: string[] = [];
    const redis = getRedis();

    const log = (message: string): void => {
      logs.push(`[${new Date().toISOString()}] ${message}`);
      logger.info({ jobId, userId }, message);
    };

    try {
      log(`Starting job with strategy: ${strategy}`);
      await updateJobStatus(redis, jobId, JobStatus.RUNNING);

      if (strategy === 'scrape') {
        const { scrapeResult, screenshotPath } = await handleScrapeJob(
          job, browserManager, log
        );

        const result: JobResult = {
          jobId,
          status: JobStatus.COMPLETED,
          selectedSeats: [],
          logs,
          screenshots: [screenshotPath],
          scrapeResult,
        };

        await updateJobStatus(redis, jobId, JobStatus.COMPLETED, result);
        log('Scrape job completed successfully');
        return result;
      }

      const { selectedSeats, screenshotPath } = await handleSeatJob(
        job, browserManager, log
      );

      const result: JobResult = {
        jobId,
        status: JobStatus.COMPLETED,
        selectedSeats,
        logs,
        screenshots: [screenshotPath],
      };

      await updateJobStatus(redis, jobId, JobStatus.COMPLETED, result);
      log('Job completed successfully');
      return result;
    } catch (error: unknown) {
      const errorMessage = error instanceof Error ? error.message : 'Unknown error';
      log(`Job failed: ${errorMessage}`);

      const result: JobResult = {
        jobId,
        status: JobStatus.FAILED,
        selectedSeats: [],
        logs,
        error: errorMessage,
      };

      await updateJobStatus(redis, jobId, JobStatus.FAILED, result);
      throw error;
    } finally {
      await redis.quit();
    }
  };
}
