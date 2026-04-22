import { defineConfig } from 'vitest/config';
import path from 'path';

export default defineConfig({
  test: {
    globals: true,
    environment: 'node',
    coverage: {
      provider: 'v8',
      reporter: ['text', 'json', 'html'],
      thresholds: {
        global: {
          branches: 80,
          functions: 80,
          lines: 80,
          statements: 80,
        },
      },
    },
  },
  resolve: {
    alias: {
      '@autoseat/shared': path.resolve(__dirname, 'libs/shared/src'),
      '@autoseat/queue': path.resolve(__dirname, 'libs/queue/src'),
      '@autoseat/browser': path.resolve(__dirname, 'libs/browser/src'),
      '@autoseat/strategy': path.resolve(__dirname, 'libs/strategy/src'),
      '@autoseat/session': path.resolve(__dirname, 'libs/session/src'),
    },
  },
});
