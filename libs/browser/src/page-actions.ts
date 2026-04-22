import type { ElementHandle, Page } from 'playwright';

const DEFAULT_TIMEOUT_MS = 30_000;

function getErrorMessage(error: unknown): string {
  if (error instanceof Error) {
    return error.message;
  }
  return 'Unknown error';
}

export async function navigateTo(
  page: Page,
  url: string,
  timeout: number = DEFAULT_TIMEOUT_MS,
): Promise<void> {
  try {
    await page.goto(url, { waitUntil: 'domcontentloaded', timeout });
  } catch (error: unknown) {
    throw new Error(`Failed to navigate to ${url}: ${getErrorMessage(error)}`);
  }
}

export async function waitForSelector(
  page: Page,
  selector: string,
  timeout: number = DEFAULT_TIMEOUT_MS,
): Promise<ElementHandle | null> {
  try {
    const element = await page.waitForSelector(selector, { timeout });
    return element;
  } catch (error: unknown) {
    throw new Error(
      `Timeout waiting for selector "${selector}": ${getErrorMessage(error)}`,
    );
  }
}

export async function clickElement(
  page: Page,
  selector: string,
): Promise<void> {
  try {
    await page.click(selector);
  } catch (error: unknown) {
    throw new Error(
      `Failed to click element "${selector}": ${getErrorMessage(error)}`,
    );
  }
}

export async function extractText(
  page: Page,
  selector: string,
): Promise<string> {
  try {
    const text = await page.textContent(selector);
    return text ?? '';
  } catch (error: unknown) {
    throw new Error(
      `Failed to extract text from "${selector}": ${getErrorMessage(error)}`,
    );
  }
}

export async function takeScreenshot(
  page: Page,
  path: string,
): Promise<void> {
  try {
    await page.screenshot({ path, fullPage: true });
  } catch (error: unknown) {
    throw new Error(
      `Failed to take screenshot at "${path}": ${getErrorMessage(error)}`,
    );
  }
}
