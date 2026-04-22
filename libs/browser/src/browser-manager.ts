import { chromium, type Browser, type BrowserContext, type Page } from 'playwright';

const DEFAULT_VIEWPORT = { width: 1920, height: 1080 } as const;
const DEFAULT_USER_AGENT =
  'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36';
const DEFAULT_LOCALE = 'en-US';
const DEFAULT_TIMEOUT_MS = 30_000;

export interface LaunchOptions {
  readonly headless?: boolean;
  readonly proxy?: string;
}

export interface LaunchResult {
  readonly browser: Browser;
  readonly context: BrowserContext;
}

export class BrowserManager {
  async launch(options?: LaunchOptions): Promise<LaunchResult> {
    const headless = options?.headless ?? true;
    const proxyConfig = options?.proxy
      ? { server: options.proxy }
      : undefined;

    try {
      const browser = await chromium.launch({
        headless,
        ...(proxyConfig ? { proxy: proxyConfig } : {}),
      });

      const context = await browser.newContext({
        viewport: DEFAULT_VIEWPORT,
        userAgent: DEFAULT_USER_AGENT,
        locale: DEFAULT_LOCALE,
      });

      return { browser, context };
    } catch (error: unknown) {
      const message = error instanceof Error ? error.message : 'Unknown error';
      throw new Error(`Failed to launch browser: ${message}`);
    }
  }

  async createPage(context: BrowserContext): Promise<Page> {
    try {
      const page = await context.newPage();
      page.setDefaultTimeout(DEFAULT_TIMEOUT_MS);
      return page;
    } catch (error: unknown) {
      const message = error instanceof Error ? error.message : 'Unknown error';
      throw new Error(`Failed to create page: ${message}`);
    }
  }

  async close(browser: Browser): Promise<void> {
    try {
      await browser.close();
    } catch (error: unknown) {
      const message = error instanceof Error ? error.message : 'Unknown error';
      throw new Error(`Failed to close browser: ${message}`);
    }
  }
}
