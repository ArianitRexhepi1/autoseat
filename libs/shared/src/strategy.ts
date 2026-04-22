import { SeatPreferences } from './seat';

export interface StrategyConfig {
  readonly maxRetries: number;
  readonly timeout: number;
  readonly preferences: SeatPreferences;
}
