import { existsSync } from 'node:fs';
import { defineConfig } from 'vitest/config';

const thresholds = {
  // Service layer - refactored services with 90%+ coverage
  'src/services/validation.ts': { branches: 93, functions: 100, lines: 100, statements: 100 },
  'src/services/loading-state.ts': { branches: 100, functions: 100, lines: 100, statements: 100 },
  'src/services/plugin-messenger.ts': { branches: 95, functions: 100, lines: 95, statements: 95 },
  'src/services/api.ts': { branches: 85, functions: 90, lines: 90, statements: 90 },
  // Some error paths not fully tested
  'src/services/chat-generation.ts': { branches: 70, functions: 90, lines: 85, statements: 85 },
  // Integration layer - hooks and components
  'src/ui/hooks/use-chat-generation.ts': { branches: 70, functions: 70, lines: 80, statements: 80 },
  'src/ui/components/overlays/loading.tsx': { branches: 100, functions: 100, lines: 100, statements: 100 },
};

// Vitest passes a threshold whose file no longer exists, so a rename has to fail here.
for (const file of Object.keys(thresholds)) {
  if (!existsSync(new URL(file, import.meta.url))) {
    throw new Error(`Coverage threshold set for a missing file: ${file}`);
  }
}

export default defineConfig({
  test: {
    globals: true,
    environment: 'jsdom',
    include: ['src/**/__tests__/**/*.{js,jsx,ts,tsx}', 'src/**/*.{spec,test}.{js,jsx,ts,tsx}'],
    setupFiles: ['src/test/setup.ts'],
    coverage: {
      provider: 'istanbul',
      include: ['src/**/*.{ts,tsx}'],
      exclude: [
        'src/**/*.d.ts',
        'src/ui/index.tsx',
        'src/plugin/index.ts',
        'src/typings/**',
        'src/services/component.ts', // Legacy service, not part of refactor
      ],
      thresholds,
    },
  },
});
