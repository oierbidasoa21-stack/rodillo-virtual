import { describe, expect, it } from 'vitest';

// Every source file of the app, as text (tests excluded: they may use dev tools).
const sources = import.meta.glob(['/src/**/*.{ts,tsx}', '!/src/**/*.test.{ts,tsx}'], {
  query: '?raw',
  import: 'default',
  eager: true,
}) as Record<string, string>;

describe('licences', () => {
  it('never bundles Garmin’s FIT SDK: its licence forbids publishing it (only tests use it)', () => {
    expect(Object.keys(sources).length).toBeGreaterThan(50);
    const offenders = Object.entries(sources)
      .filter(([, text]) =>
        /from\s+['"]@garmin\/fitsdk['"]|import\(\s*['"]@garmin\/fitsdk/.test(text),
      )
      .map(([file]) => file);
    expect(offenders).toEqual([]);
  });
});
