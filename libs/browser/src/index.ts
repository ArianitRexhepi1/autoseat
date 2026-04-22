export { BrowserManager } from './browser-manager.js';
export type { LaunchOptions, LaunchResult } from './browser-manager.js';
export {
  navigateTo,
  waitForSelector,
  clickElement,
  extractText,
  takeScreenshot,
} from './page-actions.js';
export { findScraper, scrapeGeneric } from './scrapers/generic-scraper.js';
export { scrapeBooks } from './scrapers/books-scraper.js';
export { scrapeQuotes } from './scrapers/quotes-scraper.js';
