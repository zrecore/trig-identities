// End-to-end tests (BDD) run on the host, outside Docker, against the containerized production preview
// (docker compose up -d --wait preview). Chrome runs headless; the installed Google Chrome is used because it
// exposes the machine's real GPU to WebGPU even headless (Phase 0, PLAN.md §3.1).
//   npx bddgen && npx playwright test --project=functional
import { defineConfig, devices } from '@playwright/test';
import { defineBddProject } from 'playwright-bdd';
import { readFileSync } from 'node:fs';

/**
 * Reads one KEY=value from config/policy.env (shared with Docker Compose and the shell scripts).
 * @param key - Variable name.
 * @returns Its value.
 * @throws {Error} If the key is missing.
 */
function policy(key: string): string {
  const line = readFileSync('config/policy.env', 'utf8')
    .split('\n')
    .find((l) => l.startsWith(`${key}=`));
  if (!line) throw new Error(`config/policy.env has no ${key}`);
  return line.slice(key.length + 1).trim();
}

/** The app under test: the production preview container unless overridden (e.g. the dev server while iterating). */
const BASE_URL = process.env['E2E_BASE_URL'] ?? `http://127.0.0.1:${policy('PREVIEW_PORT')}`;

/**
 * Workers: half the cores the shared-machine CPU queue granted this run (TRIG_CORES_GRANTED, set by
 * scripts/env.sh run_shared), else E2E_WORKERS, else one, so a run never takes more than its share.
 */
const granted = Number(process.env['TRIG_CORES_GRANTED'] ?? process.env['E2E_WORKERS'] ?? 1);
const WORKERS = Math.max(1, Math.floor(granted / 2) || 1);

/** Headless installed Chrome with its own fresh profile per worker (Playwright default). */
const chrome = {
  ...devices['Desktop Chrome'],
  channel: 'chrome',
  headless: true,
  viewport: { width: 1280, height: 800 },
  launchOptions: { args: ['--disable-background-timer-throttling', '--disable-renderer-backgrounding'] },
};

/**
 * A BDD project over the feature files, filtered by tags.
 * @param name - Project name.
 * @param tags - Tag expression.
 * @returns The project config.
 */
const bdd = (name: string, tags: string) =>
  defineBddProject({
    name,
    features: 'features/**/*.feature',
    steps: ['tests/steps/*.ts', 'tests/support/fixtures.ts'],
    tags,
    missingSteps: 'fail-on-gen',
  });

export default defineConfig({
  testDir: '.',
  outputDir: 'test-results',
  fullyParallel: true,
  forbidOnly: true,
  retries: 0,
  workers: WORKERS,
  timeout: 60_000,
  expect: { timeout: 10_000 },
  reporter: [
    ['list'],
    ['html', { open: 'never', outputFolder: 'playwright-report' }],
    ['json', { outputFile: 'test-results/results.json' }],
  ],
  use: { baseURL: BASE_URL, trace: 'retain-on-failure', screenshot: 'only-on-failure' },
  // Visual baselines are per machine and browser: GPU rasterization differs across devices.
  snapshotPathTemplate: 'tests/visual-baselines/{platform}/{arg}{ext}',
  projects: [
    { ...bdd('functional', 'not @perf and not @visual'), use: chrome },
    { ...bdd('visual', '@visual'), use: chrome },
    { ...bdd('perf', '@perf'), use: chrome, timeout: 300_000, fullyParallel: false, workers: 1 },
  ],
});
