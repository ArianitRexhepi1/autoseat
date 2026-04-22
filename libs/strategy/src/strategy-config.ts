import type { StrategyConfig } from '@autoseat/shared';

export const STRATEGY_PRESETS: Record<string, StrategyConfig> = {
  mock: {
    maxRetries: 1,
    timeout: 10_000,
    preferences: {
      maxPrice: 200,
      preferredRows: ['A', 'B', 'C'],
      weightPrice: 0.4,
      weightDistance: 0.6,
    },
  },
  standard: {
    maxRetries: 3,
    timeout: 30_000,
    preferences: {
      maxPrice: 150,
      preferredRows: ['D', 'E', 'F'],
      weightPrice: 0.5,
      weightDistance: 0.5,
    },
  },
  aggressive: {
    maxRetries: 5,
    timeout: 60_000,
    preferences: {
      maxPrice: 0,
      preferredRows: ['A', 'B'],
      weightPrice: 0.2,
      weightDistance: 0.8,
    },
  },
};

export function getStrategyConfig(name: string): StrategyConfig {
  const config = STRATEGY_PRESETS[name];
  if (!config) {
    throw new Error(`Unknown strategy: ${name}. Available: ${Object.keys(STRATEGY_PRESETS).join(', ')}`);
  }
  return config;
}
