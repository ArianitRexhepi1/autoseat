import { Seat } from './seat';
import type { ScrapeResult } from './scrape';

export enum JobStatus {
  PENDING = 'PENDING',
  QUEUED = 'QUEUED',
  RUNNING = 'RUNNING',
  COMPLETED = 'COMPLETED',
  FAILED = 'FAILED',
  RETRYING = 'RETRYING',
}

export interface JobPayload {
  readonly url: string;
  readonly strategy: string;
  readonly ticketCount: number;
  readonly userId: string;
  readonly maxPrice?: number;
  readonly minRating?: number;
}

export interface JobResult {
  readonly jobId: string;
  readonly status: JobStatus;
  readonly selectedSeats: readonly Seat[];
  readonly logs: readonly string[];
  readonly error?: string;
  readonly screenshots?: readonly string[];
  readonly scrapeResult?: ScrapeResult;
}

export interface JobRecord {
  readonly id: string;
  readonly payload: JobPayload;
  readonly status: JobStatus;
  readonly result?: JobResult;
  readonly createdAt: string;
  readonly updatedAt: string;
}
