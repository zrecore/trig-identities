// Shared BDD fixtures: an `app` helper that opens the app, waits for the 3D scene to be ready (an event, never a
// fixed sleep), reads the scene snapshot (window.__scene), drives the DOM mirror, and locates 3D targets on screen.
import { expect, type Page } from '@playwright/test';
import { test as base } from 'playwright-bdd';
import { createBdd } from 'playwright-bdd';

/** The snapshot SceneProbe publishes (fields the steps use). */
export interface SceneSnapshot {
  ready?: boolean;
  frames: number;
  mode: 'lesson' | 'playground';
  tag: string;
  chapter: number;
  step: number;
  caption: string;
  labels: string;
  build: number;
  nodes: string[];
  edges: string[];
  arcs: string[];
  triangles: string[];
  equations: string[];
  speech: string[];
  bookletCallout: number[];
  quiz: { picked: string | null; correct: boolean | null } | null;
  theta: number;
  valueMode: boolean;
  reducedMotion: boolean;
  announcement: string;
  focusId: string | null;
  camera: { position: number[]; target: number[]; distance: number; moving: boolean };
  adapter: { vendor: string; architecture: string; isFallbackAdapter: boolean; features: string[] };
  playground: {
    chain: string | null;
    resultNode: string | null;
    result: { a: number; b: number } | null;
    rule: string | null;
    ruleText: string | null;
    numericCheck: string | null;
    selected: string | null;
    op: 'mul' | 'div';
    triangle: string | null;
    verdict: { verdict: 'true' | 'false'; theta?: number; lhsValue?: number; rhsValue?: number } | null;
  } | null;
}

/** Screen rectangle of a 3D object. */
export interface Hit {
  x: number;
  y: number;
  width: number;
  height: number;
}

/** Helper bound to a page. */
export class App {
  /**
   * @param page - The Playwright page.
   */
  constructor(readonly page: Page) {}

  /**
   * Opens the app (optionally at a shareable hash) and waits until the scene has rendered a few frames.
   * @param hash - URL hash without '#', or '' for the start.
   */
  async open(hash = ''): Promise<void> {
    await this.page.goto(hash ? `/#${hash}` : '/');
    await this.waitReady();
  }

  /** Waits for the scene probe's ready flag (bounded by the expect timeout). */
  async waitReady(): Promise<void> {
    await this.page.waitForFunction(() => (window as { __scene?: { ready?: boolean } }).__scene?.ready === true);
  }

  /**
   * Waits until the camera stops moving (two snapshots a short interval apart agree), so tweens have finished.
   * @returns The settled camera.
   */
  async settledCamera(): Promise<SceneSnapshot['camera']> {
    let last = (await this.scene()).camera;
    await expect
      .poll(
        async () => {
          const now = (await this.scene()).camera;
          const same = !now.moving && JSON.stringify(now) === JSON.stringify(last);
          last = now;
          return same;
        },
        { message: 'camera did not settle', intervals: [250] },
      )
      .toBe(true);
    return last;
  }

  /**
   * Current scene snapshot.
   * @returns The snapshot.
   */
  async scene(): Promise<SceneSnapshot> {
    return this.page.evaluate(
      () => JSON.parse(JSON.stringify((window as unknown as { __scene: unknown }).__scene)) as SceneSnapshot,
    );
  }

  /**
   * Polls the snapshot until a predicate holds (event-driven wait, bounded).
   * @param check - Predicate on the snapshot.
   * @param message - Failure message.
   */
  async until(check: (s: SceneSnapshot) => boolean, message: string): Promise<void> {
    await expect.poll(async () => check(await this.scene()), { message }).toBe(true);
  }

  /**
   * Screen rectangle of a 3D object (a hexagon node or a HUD control).
   * @param kind - 'node' or 'control'.
   * @param id - Node id or control id.
   * @returns The rectangle.
   */
  async hit(kind: 'node' | 'control', id: string): Promise<Hit> {
    const h = await this.page.evaluate(
      ([k, i]) => (window as unknown as { __sceneHit: (k: string, i: string) => Hit | null }).__sceneHit(k, i),
      [kind, id] as const,
    );
    if (!h) throw new Error(`no 3D ${kind} "${id}" in the scene`);
    return h;
  }

  /**
   * Clicks a 3D object with the mouse at its projected center.
   * @param kind - 'node' or 'control'.
   * @param id - Id.
   */
  async click3d(kind: 'node' | 'control', id: string): Promise<void> {
    const h = await this.hit(kind, id);
    await this.page.mouse.click(h.x, h.y);
  }

  /**
   * Presses a DOM mirror button by accessible name.
   * @param name - Accessible name (exact or regex).
   */
  async press(name: string | RegExp): Promise<void> {
    await this.page
      .getByRole('button', { name, exact: typeof name === 'string' })
      .first()
      .click();
  }

  /**
   * Picks a corner in the playground through the DOM mirror.
   * @param corner - Corner id or "1".
   */
  async pickCorner(corner: string): Promise<void> {
    const name = new RegExp(`^${corner === 'one' ? '1' : corner}, value`);
    await this.page
      .getByRole('group', { name: /^Corners/ })
      .getByRole('button', { name })
      .click();
  }

  /**
   * Chooses an operator in the playground through the DOM mirror.
   * @param op - "×" or "÷".
   */
  async chooseOp(op: string): Promise<void> {
    const name = { '×': 'times', '÷': 'divide', '+': 'plus', '−': 'minus' }[op] ?? 'times';
    await this.page
      .getByRole('radiogroup', { name: 'Operator' })
      .getByRole('radio', { name: new RegExp(name) })
      .click();
  }
}

/** Per-scenario scratch state shared between steps (e.g. a camera snapshot to compare against). */
export interface Ctx {
  camera?: SceneSnapshot['camera'];
  home?: SceneSnapshot['camera'];
  perf?: Record<string, unknown>;
}

/**
 * Records every canvas getContext() type in window.__contexts before any page script runs, so a test can prove
 * that no WebGL context was ever created.
 */
function recordContexts(): void {
  const w = window as unknown as { __contexts: string[] };
  w.__contexts = [];
  // eslint-disable-next-line @typescript-eslint/unbound-method -- re-bound with .call(this) below.
  const original = HTMLCanvasElement.prototype.getContext;
  HTMLCanvasElement.prototype.getContext = function (this: HTMLCanvasElement, type: string, ...rest: unknown[]) {
    w.__contexts.push(type);
    return (original as (this: HTMLCanvasElement, t: string, ...r: unknown[]) => RenderingContext | null).call(
      this,
      type,
      ...rest,
    );
  } as typeof HTMLCanvasElement.prototype.getContext;
}

/** Test with the app and ctx fixtures. */
export const test = base.extend<{ app: App; ctx: Ctx }>({
  // Every page records canvas contexts from its first script, whichever steps the scenario uses.
  page: async ({ page }, use) => {
    await page.addInitScript(recordContexts);
    await use(page);
  },
  app: async ({ page }, use) => {
    await use(new App(page));
  },
  ctx: async ({}, use) => {
    await use({});
  },
});

export const { Given, When, Then } = createBdd(test);
export { expect };
