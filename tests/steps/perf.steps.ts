// Frame-rate steps. Each scenario samples RUNS times and judges the median run against budgets that are multiples of
// T (the measured frame interval, at least the refresh floor). A report per scenario goes to out/perf-YYYYMMDD/ with
// the adapter, Chrome version, whether shared-machine locks were held, and the spread across runs (noise floor).
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { test } from '../support/fixtures.ts';
import { Given, When, Then, expect, type App } from '../support/fixtures.ts';
import {
  DROPPED_FRAME_FACTOR,
  GPU_P95_FACTOR,
  MAX_DROPPED_FRACTION,
  MAX_INPUT_LATENCY_MS,
  MAX_LONG_TASK_MS,
  P95_FACTOR,
  P99_FACTOR,
  REFRESH_FLOOR_MS,
  REFRESH_SPREAD_LIMIT,
  RUNS,
  SAMPLE_MS,
  WARMUP_MS,
} from '../../src/config/perfBudgets.ts';
import type { PerfStats } from '../../src/scene/Probes.tsx';

/** Gesture shapes for the interaction scenarios (px, wheel deltas, cycle lengths): input recipes, not budgets. */
const GESTURE = {
  orbitRadiusX: 200,
  orbitRadiusY: 40,
  orbitPeriod: 10,
  wheelDelta: 120,
  wheelCycle: 20,
  panCycle: 8,
  scrubCycle: 60,
  clearEvery: 4,
} as const;
/** Percentiles reported and judged. */
const PCT = { median: 50, q1: 25, q3: 75, p95: 95, p99: 99, whole: 100 } as const;
/** Viewports the resize storm alternates between (landscape desktop, portrait tablet). */
const LANDSCAPE = { width: 1280, height: 800 } as const;
const PORTRAIT = { width: 800, height: 1100 } as const;

/** Summary of one sampling run. */
interface RunSummary {
  frames: number;
  median: number;
  p95: number;
  p99: number;
  dropped: number;
  gpuP95: number | null;
  maxLongTask: number;
}

/**
 * Percentile of a list (nearest rank).
 * @param xs - Values.
 * @param p - Percentile 0–100.
 * @returns The value, or NaN for an empty list.
 */
function percentile(xs: readonly number[], p: number): number {
  if (xs.length === 0) return NaN;
  const sorted = [...xs].sort((a, b) => a - b);
  return sorted[Math.min(sorted.length - 1, Math.max(0, Math.ceil((p / PCT.whole) * sorted.length) - 1))]!;
}

/**
 * The action each scenario performs while frames are sampled. Each runs for about `ms` milliseconds.
 * @param app - App helper.
 * @param scenario - Scenario name from the feature.
 * @param ms - Duration.
 */
async function perform(app: App, scenario: string, ms: number): Promise<void> {
  const page = app.page;
  const box = (await page.getByTestId('canvas-region').boundingBox())!;
  const cx = box.x + box.width / 2;
  const cy = box.y + box.height / 2;
  const until = Date.now() + ms;
  const loop = async (body: (i: number) => Promise<void>) => {
    for (let i = 0; Date.now() < until; i++) await body(i);
  };
  switch (scenario) {
    case 'idling with the prisms visible':
      await page.waitForTimeout(ms); // idle is the scenario: nothing to do but wait for the sampling window
      return;
    case 'orbiting the camera':
      await page.mouse.move(cx, cy);
      await page.mouse.down();
      await loop(async (i) =>
        page.mouse.move(
          cx + GESTURE.orbitRadiusX * Math.sin(i / GESTURE.orbitPeriod),
          cy + GESTURE.orbitRadiusY * Math.cos(i / GESTURE.orbitPeriod),
          { steps: 2 },
        ),
      );
      await page.mouse.up();
      return;
    case 'zooming in and out':
      await page.mouse.move(cx, cy);
      await loop(async (i) =>
        page.mouse.wheel(0, i % GESTURE.wheelCycle < GESTURE.wheelCycle / 2 ? -GESTURE.wheelDelta : GESTURE.wheelDelta),
      );
      return;
    case 'panning':
      await page.getByTestId('canvas-region').focus();
      await loop(async (i) =>
        page.keyboard.press(i % GESTURE.panCycle < GESTURE.panCycle / 2 ? 'Shift+ArrowLeft' : 'Shift+ArrowRight'),
      );
      return;
    case 'stepping through every chapter':
      // Past the last step the playground opens and Next disappears: wrap back to chapter 00 and keep stepping.
      await loop(async () => {
        if ((await app.scene()).mode === 'playground') await app.click3d('control', 'chip-00');
        else await app.press('Next');
      });
      return;
    case 'scrubbing θ in value mode': {
      if (!(await app.scene()).valueMode) {
        const valueSwitch = page.getByRole('switch', { name: 'Value mode' });
        await valueSwitch.focus();
        await page.keyboard.press('Space');
      }
      const slider = page.getByRole('slider', { name: /Angle θ/ });
      await slider.focus();
      await loop(async (i) =>
        page.keyboard.press(i % GESTURE.scrubCycle < GESTURE.scrubCycle / 2 ? 'ArrowRight' : 'ArrowLeft'),
      );
      return;
    }
    case 'resizing between orientations':
      await loop(async (i) => page.setViewportSize(i % 2 ? LANDSCAPE : PORTRAIT));
      await page.setViewportSize(LANDSCAPE);
      return;
    case 'combining in the playground': {
      if ((await app.scene()).mode !== 'playground') await app.press('Open the playground');
      const corners = ['sin', 'cos', 'tan', 'cot', 'sec', 'cosec'];
      await loop(async (i) => {
        if (i % GESTURE.clearEvery === 0) await app.press('Clear');
        await app.pickCorner(corners[i % corners.length]!);
      });
      return;
    }
    default:
      throw new Error(`unknown perf scenario "${scenario}"`);
  }
}

/**
 * One sampling run: warm up, start the sampler, perform, stop.
 * @param app - App helper.
 * @param scenario - Scenario name.
 * @returns The run's summary and the frame interval estimate.
 */
async function sample(app: App, scenario: string): Promise<{ summary: RunSummary; interval: number }> {
  await app.page.waitForTimeout(WARMUP_MS); // warm-up period before sampling, by design
  // Calibrate T on an idle window first: the scenario itself loads frames, so its deltas cannot reveal the refresh.
  await app.page.evaluate(() => window.__perf!.start());
  await app.page.waitForTimeout(WARMUP_MS); // the calibration window is the measurement
  const idle = await app.page.evaluate<PerfStats>(() => window.__perf!.stop());
  const idleMedian = percentile(idle.deltas, PCT.median);
  const spread = (percentile(idle.deltas, PCT.q3) - percentile(idle.deltas, PCT.q1)) / idleMedian;
  if (!(spread <= REFRESH_SPREAD_LIMIT)) {
    throw new Error(`refresh interval undetermined: idle interquartile spread ${spread.toFixed(2)} of the median`);
  }
  const T = Math.max(idleMedian, REFRESH_FLOOR_MS);
  await app.page.evaluate(() => window.__perf!.start());
  await perform(app, scenario, SAMPLE_MS);
  const stats = await app.page.evaluate<PerfStats>(() => window.__perf!.stop());
  const median = percentile(stats.deltas, PCT.median);
  return {
    interval: T,
    summary: {
      frames: stats.frames,
      median,
      p95: percentile(stats.deltas, PCT.p95),
      p99: percentile(stats.deltas, PCT.p99),
      dropped: stats.deltas.filter((d) => d > DROPPED_FRAME_FACTOR * T).length / Math.max(1, stats.deltas.length),
      gpuP95: stats.gpu.length > 0 ? percentile(stats.gpu, PCT.p95) : null,
      maxLongTask: Math.max(0, ...stats.longTasks),
    },
  };
}

Given('a real WebGPU adapter is required for timing', async ({ app }) => {
  await app.open();
  const s = await app.scene();
  test.skip(s.adapter.isFallbackAdapter, 'software/fallback adapter: frame times would not mean anything');
});

When(/^I sample frames while (.+)$/, async ({ app, ctx }, scenario: string) => {
  const runs: RunSummary[] = [];
  let T = REFRESH_FLOOR_MS;
  for (let i = 0; i < RUNS; i++) {
    const { summary, interval } = await sample(app, scenario);
    runs.push(summary);
    T = interval;
  }
  const byP95 = [...runs].sort((a, b) => a.p95 - b.p95);
  const medianRun = byP95[Math.floor(byP95.length / 2)]!;
  const noise = (byP95[byP95.length - 1]!.p95 - byP95[0]!.p95) / T;
  const version = app.page.context().browser()?.version() ?? 'unknown';
  const s = await app.scene();
  ctx.perf = { scenario, T, medianRun, runs, noise };
  const day = new Date().toISOString().slice(0, 'YYYY-MM-DD'.length).replaceAll('-', '');
  const dir = join('out', `perf-${day}`);
  mkdirSync(dir, { recursive: true });
  writeFileSync(
    join(dir, `${scenario.replaceAll(/[^a-z0-9]+/gi, '-')}.json`),
    JSON.stringify(
      {
        scenario,
        chrome: version,
        adapter: s.adapter,
        locks: process.env['TRIG_LOCKS'] ?? 'none',
        T,
        medianRun,
        runs,
        noiseFloorInT: noise,
      },
      null,
      2,
    ),
  );
});

/**
 * The median run and T recorded by the sampling step.
 * @param ctx - Scenario state.
 * @returns The run and interval.
 */
function measured(ctx: { perf?: Record<string, unknown> }): { run: RunSummary; T: number } {
  if (!ctx.perf) throw new Error('no frames were sampled in this scenario');
  return { run: ctx.perf['medianRun'] as RunSummary, T: ctx.perf['T'] as number };
}

Then('dropped frames are at most {int} percent', ({ ctx }, pct: number) => {
  expect(pct / PCT.whole).toBeLessThanOrEqual(MAX_DROPPED_FRACTION);
  expect(measured(ctx).run.dropped).toBeLessThanOrEqual(MAX_DROPPED_FRACTION);
});

Then('the 95th percentile frame time is within {float} T', ({ ctx }) => {
  const { run, T } = measured(ctx);
  expect(run.p95).toBeLessThanOrEqual(P95_FACTOR * T);
});

Then('the 99th percentile frame time is within {int} T', ({ ctx }) => {
  const { run, T } = measured(ctx);
  expect(run.p99).toBeLessThanOrEqual(P99_FACTOR * T);
});

Then('the GPU time is within budget when it can be measured', ({ ctx }) => {
  const { run, T } = measured(ctx);
  if (run.gpuP95 !== null) expect(run.gpuP95).toBeLessThanOrEqual(GPU_P95_FACTOR * T);
});

Then('no long task exceeds {int} ms', ({ ctx }) => {
  expect(measured(ctx).run.maxLongTask).toBeLessThanOrEqual(MAX_LONG_TASK_MS);
});

Then('pressing {string} shows the next frame within {int} ms', async ({ app }, name: string) => {
  const latency = await app.page.evaluate(async (label) => {
    const button = [...document.querySelectorAll('button')].find((b) => b.textContent.trim() === label);
    if (!button) throw new Error(`no button "${label}"`);
    // Read window.__scene afresh each check: the probe replaces the object whenever the view changes.
    const frames = () => (window as unknown as { __scene: { frames: number } }).__scene.frames;
    const f0 = frames();
    const t0 = performance.now();
    button.click();
    await new Promise<void>((resolve) => {
      const check = () => (frames() > f0 ? resolve() : requestAnimationFrame(check));
      requestAnimationFrame(check);
    });
    return performance.now() - t0;
  }, name);
  expect(latency).toBeLessThanOrEqual(MAX_INPUT_LATENCY_MS);
});
