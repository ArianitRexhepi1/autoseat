export interface ScrapedItem {
  readonly title: string;
  readonly price: number | null;
  readonly rating: number | null;
  readonly availability: string | null;
  readonly url: string | null;
  readonly imageUrl: string | null;
}

export interface ScrapeFilters {
  readonly maxPrice?: number;
  readonly minRating?: number;
  readonly limit?: number;
}

export interface ScrapeResult {
  readonly items: readonly ScrapedItem[];
  readonly totalFound: number;
  readonly filtered: number;
  readonly sourceUrl: string;
  readonly scrapedAt: string;
}
