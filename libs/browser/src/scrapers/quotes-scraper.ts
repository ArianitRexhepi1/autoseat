import type { Page } from 'playwright';
import type { ScrapedItem, ScrapeFilters, ScrapeResult } from '@autoseat/shared';

const MAX_PAGES = 100;

async function extractQuotesFromPage(page: Page): Promise<ScrapedItem[]> {
  const items: ScrapedItem[] = [];
  const quoteElements = await page.$$('.quote');

  for (const quoteEl of quoteElements) {
    const textEl = await quoteEl.$('.text');
    const text = textEl
      ? ((await textEl.textContent()) ?? '').replace(/\u201c|\u201d/g, '').trim()
      : '';

    const authorEl = await quoteEl.$('.author');
    const author = authorEl
      ? ((await authorEl.textContent()) ?? '').trim()
      : '';

    const tagElements = await quoteEl.$$('.tag');
    const tags: string[] = [];
    for (const tagEl of tagElements) {
      const tagText = (await tagEl.textContent()) ?? '';
      tags.push(tagText.trim());
    }

    items.push({
      title: `"${text}" — ${author}`,
      price: null,
      rating: null,
      availability: tags.length > 0 ? `Tags: ${tags.join(', ')}` : null,
      url: null,
      imageUrl: null,
    });
  }

  return items;
}

export async function scrapeQuotes(
  page: Page,
  _filters: ScrapeFilters
): Promise<ScrapeResult> {
  const allItems: ScrapedItem[] = [];
  let currentPage = 1;

  while (currentPage <= MAX_PAGES) {
    const pageItems = await extractQuotesFromPage(page);
    allItems.push(...pageItems);

    // Check if there's a "Next" button
    const nextButton = await page.$('li.next a');
    if (!nextButton) {
      break;
    }

    // Click next and wait for page to load
    await nextButton.click();
    await page.waitForLoadState('domcontentloaded');
    await page.waitForTimeout(500);
    currentPage++;
  }

  const totalFound = allItems.length;
  const finalItems = allItems;

  return {
    items: finalItems,
    totalFound,
    filtered: finalItems.length,
    sourceUrl: page.url(),
    scrapedAt: new Date().toISOString(),
  };
}
