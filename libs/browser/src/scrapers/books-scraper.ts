import type { Page } from 'playwright';
import type { ScrapedItem, ScrapeFilters, ScrapeResult } from '@autoseat/shared';

const RATING_MAP: Record<string, number> = {
  One: 1,
  Two: 2,
  Three: 3,
  Four: 4,
  Five: 5,
};

const MAX_PAGES = 100;

function parseRating(classNames: string): number | null {
  for (const [word, value] of Object.entries(RATING_MAP)) {
    if (classNames.includes(word)) {
      return value;
    }
  }
  return null;
}

function parsePrice(text: string): number | null {
  const match = text.match(/[\d.]+/);
  return match ? parseFloat(match[0]) : null;
}

async function extractBooksFromPage(page: Page): Promise<ScrapedItem[]> {
  const items: ScrapedItem[] = [];
  const articles = await page.$$('article.product_pod');

  for (const article of articles) {
    const titleEl = await article.$('h3 a');
    const title = titleEl
      ? (await titleEl.getAttribute('title')) ?? ''
      : '';

    const priceEl = await article.$('.price_color');
    const priceText = priceEl
      ? (await priceEl.textContent()) ?? ''
      : '';
    const price = parsePrice(priceText);

    const ratingEl = await article.$('.star-rating');
    const ratingClass = ratingEl
      ? (await ratingEl.getAttribute('class')) ?? ''
      : '';
    const rating = parseRating(ratingClass);

    const availEl = await article.$('.availability');
    const availability = availEl
      ? ((await availEl.textContent()) ?? '').trim()
      : null;

    const linkEl = await article.$('h3 a');
    const href = linkEl
      ? (await linkEl.getAttribute('href')) ?? null
      : null;

    const imgEl = await article.$('img');
    const imgSrc = imgEl
      ? (await imgEl.getAttribute('src')) ?? null
      : null;

    items.push({ title, price, rating, availability, url: href, imageUrl: imgSrc });
  }

  return items;
}

export async function scrapeBooks(
  page: Page,
  filters: ScrapeFilters
): Promise<ScrapeResult> {
  const allItems: ScrapedItem[] = [];
  let currentPage = 1;

  while (currentPage <= MAX_PAGES) {
    const pageItems = await extractBooksFromPage(page);
    allItems.push(...pageItems);

    // Check if there's a "next" button
    const nextButton = await page.$('li.next a');
    if (!nextButton) {
      break;
    }

    await nextButton.click();
    await page.waitForLoadState('domcontentloaded');
    await page.waitForTimeout(500);
    currentPage++;
  }

  const totalFound = allItems.length;

  const filtered = allItems.filter((item) => {
    if (filters.maxPrice != null && item.price != null) {
      if (item.price > filters.maxPrice) return false;
    }
    if (filters.minRating != null && item.rating != null) {
      if (item.rating < filters.minRating) return false;
    }
    return true;
  });

  const finalItems = filtered;

  return {
    items: finalItems,
    totalFound,
    filtered: filtered.length,
    sourceUrl: page.url(),
    scrapedAt: new Date().toISOString(),
  };
}
