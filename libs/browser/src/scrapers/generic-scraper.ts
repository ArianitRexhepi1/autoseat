import type { Page } from 'playwright';
import type { ScrapedItem, ScrapeFilters, ScrapeResult } from '@autoseat/shared';
import { scrapeBooks } from './books-scraper.js';
import { scrapeQuotes } from './quotes-scraper.js';

type ScraperFn = (page: Page, filters: ScrapeFilters) => Promise<ScrapeResult>;

const SCRAPER_REGISTRY: ReadonlyArray<{ readonly pattern: RegExp; readonly scraper: ScraperFn }> = [
  { pattern: /books\.toscrape\.com/, scraper: scrapeBooks },
  { pattern: /quotes\.toscrape\.com/, scraper: scrapeQuotes },
];

export function findScraper(url: string): ScraperFn | null {
  for (const entry of SCRAPER_REGISTRY) {
    if (entry.pattern.test(url)) {
      return entry.scraper;
    }
  }
  return null;
}

function parsePrice(text: string): number | null {
  const match = text.match(/[\$\£\€]\s*([\d,]+\.?\d*)/);
  if (match) return parseFloat(match[1].replace(/,/g, ''));
  const match2 = text.match(/([\d,]+\.?\d*)\s*[\$\£\€]/);
  if (match2) return parseFloat(match2[1].replace(/,/g, ''));
  return null;
}

function parseRating(el: string): number | null {
  // "4.5 out of 5" or "4.5/5" or "4.5 stars"
  const match = el.match(/([\d.]+)\s*(?:out of|\/)\s*5/i);
  if (match) return Math.round(parseFloat(match[1]));
  const starMatch = el.match(/([\d.]+)\s*star/i);
  if (starMatch) return Math.round(parseFloat(starMatch[1]));
  return null;
}

export async function scrapeGeneric(
  page: Page,
  filters: ScrapeFilters
): Promise<ScrapeResult> {
  // Try multiple common selectors for item containers
  const containerSelectors = [
    'article',
    '[data-testid*="card"]',
    '[class*="product"]',
    '[class*="card"]',
    '[class*="item"]',
    '[class*="listing"]',
    '[class*="result"]',
    '[class*="tile"]',
    '[class*="event"]',
    'li[class]',
    '.grid > div',
    'ul > li',
  ];

  let bestItems: ScrapedItem[] = [];

  for (const selector of containerSelectors) {
    const elements = await page.$$(selector);
    if (elements.length < 2) continue;

    const items: ScrapedItem[] = [];

    for (const el of elements) {
      const fullText = ((await el.textContent()) ?? '').trim();
      if (fullText.length < 5 || fullText.length > 2000) continue;

      // Extract title: first heading, or first link, or first bold text
      let title = '';
      const headingEl = await el.$('h1, h2, h3, h4, h5, h6');
      if (headingEl) {
        title = ((await headingEl.textContent()) ?? '').trim();
      }
      if (!title) {
        const linkEl = await el.$('a');
        if (linkEl) {
          title = ((await linkEl.textContent()) ?? '').trim();
        }
      }
      if (!title) {
        title = fullText.slice(0, 120);
      }
      if (title.length < 3) continue;

      // Extract price
      const price = parsePrice(fullText);

      // Extract rating
      const rating = parseRating(fullText);

      // Extract link
      let url: string | null = null;
      const linkEl = await el.$('a[href]');
      if (linkEl) {
        url = (await linkEl.getAttribute('href')) ?? null;
      }

      // Extract image
      let imageUrl: string | null = null;
      const imgEl = await el.$('img[src]');
      if (imgEl) {
        imageUrl = (await imgEl.getAttribute('src')) ?? null;
      }

      // Extract any availability / status text
      let availability: string | null = null;
      const statusEl = await el.$('[class*="status"], [class*="avail"], [class*="stock"], [class*="badge"], [class*="tag"], [class*="date"], [class*="time"], [class*="location"], [class*="venue"]');
      if (statusEl) {
        availability = ((await statusEl.textContent()) ?? '').trim().slice(0, 100) || null;
      }

      items.push({ title, price, rating, availability, url, imageUrl });
    }

    // Keep the selector that found the most structured items
    if (items.length > bestItems.length) {
      bestItems = items;
    }

    // If we found a good set, stop trying more selectors
    if (items.length >= 5) break;
  }

  // If no structured items found, fall back to extracting all meaningful links
  if (bestItems.length === 0) {
    bestItems = await page.$$eval(
      'a[href]',
      (links) =>
        links
          .filter((a) => {
            const text = (a.textContent ?? '').trim();
            return text.length > 5 && text.length < 200;
          })
          .slice(0, 50)
          .map((a) => ({
            title: (a.textContent ?? '').trim(),
            price: null,
            rating: null,
            availability: null,
            url: a.getAttribute('href'),
            imageUrl: null,
          }))
    );
  }

  // Apply filters
  const filtered = bestItems.filter((item) => {
    if (filters.maxPrice != null && item.price != null) {
      if (item.price > filters.maxPrice) return false;
    }
    if (filters.minRating != null && item.rating != null) {
      if (item.rating < filters.minRating) return false;
    }
    return true;
  });

  return {
    items: filtered,
    totalFound: bestItems.length,
    filtered: filtered.length,
    sourceUrl: page.url(),
    scrapedAt: new Date().toISOString(),
  };
}
