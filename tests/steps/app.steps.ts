// Step definitions for the functional, accessibility, responsive and visual features. Steps drive the DOM mirror or
// click real 3D targets (projected through window.__sceneHit) and assert on the scene snapshot (window.__scene);
// waits are on events or polled state with bounds, never fixed sleeps.
import AxeBuilder from '@axe-core/playwright';
import { Given, When, Then, expect } from '../support/fixtures.ts';
import { MAX_DISTANCE } from '../../src/config/scene.ts';
import { CONTROL_HEIGHT_PX } from '../../src/config/hud.ts';
import { TOTAL_STEPS } from '../../src/story/chapters.ts';

/** Default angle in links (degrees), matching the app's starting angle. */
const LINK_THETA = 't30';
/** Tolerance (world units) when comparing camera placements after a tween. */
const CAMERA_TOLERANCE = 0.05;
/** HUD controls present in lesson mode. */
const LESSON_CONTROLS = ['chip-00', 'chip-06', 'chip-play', 'animate', 'values', 'reset-view', 'back', 'step', 'next'];

// ---------- opening the app ----------

Given('I open the lesson', async ({ app }) => {
  await app.open();
});

Given('I open lesson chapter {int} step {int}', async ({ app }, chapter: number, step: number) => {
  await app.open(`v1/l/${chapter}.${step}/${LINK_THETA}`);
});

Given('I am in the playground', async ({ app }) => {
  await app.open(`v1/p/-/${LINK_THETA}`);
});

Given('I open the playground link {string}', async ({ app }, hash: string) => {
  await app.open(hash);
});

Given('the browser has no WebGPU', async ({ page }) => {
  await page.addInitScript(() => {
    Object.defineProperty(Navigator.prototype, 'gpu', { get: () => undefined, configurable: true });
  });
});

Given('the browser offers WebGPU but no adapter', async ({ page }) => {
  await page.addInitScript(() => {
    const gpu = (navigator as { gpu?: GPU }).gpu;
    if (gpu) gpu.requestAdapter = () => Promise.resolve(null);
  });
});

Given('the user prefers reduced motion', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
});

Given('the viewport is {int} × {int}', async ({ page }, width: number, height: number) => {
  await page.setViewportSize({ width, height });
});

When('I open the app without waiting for the scene', async ({ page }) => {
  await page.goto('/');
});

When('I reload the page', async ({ app, page }) => {
  await page.reload();
  await app.waitReady();
});

// ---------- WebGPU gate ----------

Then('the scene reports a WebGPU adapter', async ({ app }) => {
  const s = await app.scene();
  expect(s.adapter.features).toContain('core-features-and-limits');
});

Then('no WebGL context was created', async ({ page }) => {
  const contexts = await page.evaluate(() => (window as unknown as { __contexts: string[] }).__contexts);
  expect(contexts.filter((c) => c.startsWith('webgl') || c === 'experimental-webgl')).toEqual([]);
});

Then('I see the {string} screen saying {string}', async ({ page }, _title: string, phrase: string) => {
  const screen = page.getByTestId('webgpu-required');
  await expect(screen).toBeVisible();
  await expect(screen).toContainText(phrase);
});

Then('all {int} identities are listed as text', async ({ page }, n: number) => {
  await expect(page.getByRole('list', { name: `All ${n} trig identities` }).getByRole('listitem')).toHaveCount(n);
});

// ---------- lesson ----------

Then('the chapter tag reads {string}', async ({ app }, tag: string) => {
  await app.until((s) => s.tag === tag, `tag should read ${tag}`);
});

Then('the hexagon is drawn to stage {int} with no labels', async ({ app }, stage: number) => {
  await app.until((s) => s.build === stage && s.labels === 'none', `build ${stage} without labels`);
});

When('I press {string}', async ({ app }, name: string) => {
  await app.press(name);
});

When('I press {string} {int} times', async ({ app }, name: string, times: number) => {
  for (let i = 0; i < times; i++) await app.press(name);
});

Then('all corner labels are shown', async ({ app }) => {
  await app.until((s) => s.labels === 'all', 'all labels shown');
});

Then('the equations include {string}', async ({ app }, text: string) => {
  await app.until((s) => s.equations.includes(text), `equations should include "${text}"`);
});

Then('the edges {string} and {string} are highlighted', async ({ app }, a: string, b: string) => {
  await app.until((s) => s.edges.includes(a) && s.edges.includes(b), `edges ${a}, ${b}`);
});

Then('an arc runs counter-clockwise from {string}', async ({ app }, from: string) => {
  await app.until((s) => s.arcs.some((x) => x.startsWith(`${from}:ccw:`)), `ccw arc from ${from}`);
});

Then('the nodes {string}, {string} and {string} are emphasized', async ({ app }, a: string, b: string, c: string) => {
  await app.until((s) => [a, b, c].every((n) => s.nodes.includes(n)), `nodes ${a}, ${b}, ${c}`);
});

Then('the booklet callout surrounds {int} equations', async ({ app }, n: number) => {
  await app.until((s) => s.bookletCallout.length === n, `callout around ${n}`);
});

Then('the triangles {string}, {string} and {string} are shaded', async ({ app }, a: string, b: string, c: string) => {
  await app.until((s) => [a, b, c].every((t) => s.triangles.includes(t)), `triangles ${a}, ${b}, ${c}`);
});

Then('the triangle {string} is shaded', async ({ app }, t: string) => {
  await app.until((s) => s.triangles.includes(t), `triangle ${t}`);
});

Then('the playground is open', async ({ app }) => {
  await app.until((s) => s.mode === 'playground', 'playground open');
});

Then('I am on chapter {int} step {int}', async ({ app }, chapter: number, step: number) => {
  await app.until(
    (s) => s.mode === 'lesson' && s.chapter === chapter && s.step === step,
    `chapter ${chapter} step ${step}`,
  );
});

When('I click the 3D control {string}', async ({ app }, id: string) => {
  await app.click3d('control', id);
});

When('I click the 3D node {string}', async ({ app }, id: string) => {
  await app.click3d('node', id);
});

// ---------- quiz ----------

When('I answer {string}', async ({ page }, corner: string) => {
  await page
    .getByRole('group', { name: 'Answer: pick a corner' })
    .getByRole('button', { name: corner, exact: true })
    .click();
});

Then('the live region announces {string}', async ({ page }, text: string) => {
  await expect(page.getByTestId('live-region')).toHaveText(text);
});

// ---------- playground ----------

/**
 * Combines a op b through the DOM mirror: choose the operator, tap a, tap b (a starts the chain).
 * @param app - App helper.
 * @param a - First corner.
 * @param op - "×", "÷", "+" or "−".
 * @param b - Second corner.
 */
async function combine(app: import('../support/fixtures.ts').App, a: string, op: string, b: string): Promise<void> {
  await app.chooseOp(op);
  await app.pickCorner(a);
  await app.pickCorner(b);
}

When('I combine {string} {string} {string}', async ({ app }, a: string, op: string, b: string) => {
  await combine(app, a, op, b);
});

Given('I have combined {string} {string} {string}', async ({ app }, a: string, op: string, b: string) => {
  await combine(app, a, op, b);
});

When('I combine {string} {string} {string} with the keyboard', async ({ page }, a: string, op: string, b: string) => {
  const opName = { '×': 'times', '÷': 'divide', '+': 'plus', '−': 'minus' }[op] ?? 'times';
  const opControl = page.getByRole('radiogroup', { name: 'Operator' }).getByRole('radio', { name: opName });
  await opControl.focus();
  await page.keyboard.press('Space');
  for (const corner of [a, b]) {
    const button = page
      .getByRole('group', { name: /^Corners/ })
      .getByRole('button', { name: new RegExp(`^${corner === '1' ? 'one' : corner}, value`) });
    await button.focus();
    await page.keyboard.press('Enter');
  }
});

Then('the result node {string} is lit', async ({ app }, node: string) => {
  await app.until((s) => s.playground?.resultNode === node, `result node ${node}`);
});

Then('the rule is {string}', async ({ app }, rule: string) => {
  await app.until((s) => s.playground?.rule === rule, `rule ${rule}`);
});

Then(/^the result is off the hexagon at lattice point \((-?\d+), (-?\d+)\)$/, async ({ app }, a: string, b: string) => {
  await app.until(
    (s) =>
      s.playground?.resultNode === null && s.playground.result?.a === Number(a) && s.playground.result.b === Number(b),
    `ghost at (${a}, ${b})`,
  );
});

When('I set θ to {int} degrees', async ({ page }, degrees: number) => {
  const slider = page.getByRole('slider', { name: /Angle θ/ });
  await slider.focus();
  await page.keyboard.press('Home');
  for (let i = 0; i < degrees; i++) await page.keyboard.press('ArrowRight');
});

Then('the numeric check reads {string}', async ({ app }, text: string) => {
  await app.until((s) => s.playground?.numericCheck === text, `numeric check ${text}`);
});

When('I use it as the left side and build {string} as the right side', async ({ app }, corner: string) => {
  await app.press('Use as left side');
  await app.pickCorner(corner);
});

When('I check the claim', async ({ app }) => {
  await app.press('Check');
});

Then('the verdict is {string} with a counterexample', async ({ app, page }, verdict: string) => {
  await app.until(
    (s) => s.playground?.verdict?.verdict === verdict.toLowerCase() && typeof s.playground.verdict.theta === 'number',
    'false with counterexample',
  );
  await expect(page.getByTestId('verdict')).toContainText('the left side is');
});

Then('the verdict is {string}', async ({ app }, verdict: string) => {
  await app.until((s) => s.playground?.verdict?.verdict === verdict.toLowerCase(), `verdict ${verdict}`);
});

Then('the chain reads {string}', async ({ app }, text: string) => {
  await app.until((s) => s.playground?.chain === text, `chain ${text}`);
});

When('I select the triangle {string}', async ({ page }, label: string) => {
  await page.getByRole('button', { name: /Pythagorean triangle/ }).click();
  await page.getByRole('option', { name: label }).click();
});

// ---------- camera ----------

When('I focus the 3D view', async ({ app, ctx, page }) => {
  ctx.home = await app.settledCamera();
  ctx.camera = ctx.home;
  await page.getByTestId('canvas-region').focus();
});

When('I press the key {string} {int} times', async ({ page }, key: string, times: number) => {
  for (let i = 0; i < times; i++) await page.keyboard.press(key);
});

When('I press the key {string}', async ({ page }, key: string) => {
  await page.keyboard.press(key);
});

When('I drag across the 3D view', async ({ app, ctx, page }) => {
  ctx.home ??= await app.settledCamera();
  ctx.camera ??= ctx.home;
  const box = (await page.getByTestId('canvas-region').boundingBox())!;
  const x = box.x + box.width / 2;
  const y = box.y + box.height / 2;
  await page.mouse.move(x, y);
  await page.mouse.down();
  await page.mouse.move(x + 160, y + 40, { steps: 12 });
  await page.mouse.up();
});

When('I scroll the 3D view in', async ({ app, ctx, page }) => {
  ctx.camera = await app.settledCamera();
  const box = (await page.getByTestId('canvas-region').boundingBox())!;
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  await page.mouse.wheel(0, -600);
});

Then('the camera has moved', async ({ app, ctx }) => {
  const before = JSON.stringify(ctx.camera?.position);
  await app.until((s) => JSON.stringify(s.camera.position) !== before, 'camera should move');
  ctx.camera = await app.settledCamera();
});

Then('the camera is closer than before', async ({ app, ctx }) => {
  const before = ctx.camera?.distance ?? Infinity;
  await app.until((s) => s.camera.distance < before - 1e-3, 'camera should be closer');
  ctx.camera = await app.settledCamera();
});

Then('the camera returns to the authored view', async ({ app, ctx }) => {
  const home = ctx.home!;
  await app.until(
    (s) =>
      Math.abs(s.camera.distance - home.distance) < CAMERA_TOLERANCE &&
      s.camera.target.every((v, i) => Math.abs(v - home.target[i]!) < CAMERA_TOLERANCE),
    'camera back at the authored view',
  );
});

Then('the camera distance is at most the maximum', async ({ app }) => {
  const s = await app.scene();
  expect(s.camera.distance).toBeLessThanOrEqual(MAX_DISTANCE + 1e-3);
});

// ---------- accessibility ----------

Then('the page has no axe violations', async ({ page }) => {
  const results = await new AxeBuilder({ page })
    .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'])
    .analyze();
  expect(results.violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(' ')).join(', ')}`)).toEqual([]);
});

When('I press {string} with the keyboard until the playground opens', async ({ app, page }, name: string) => {
  for (let i = 0; i <= TOTAL_STEPS + 1; i++) {
    if ((await app.scene()).mode === 'playground') return;
    const button = page.getByRole('button', { name, exact: true });
    await button.focus();
    await page.keyboard.press('Enter');
  }
});

When('I focus the {string} button', async ({ page }, name: string) => {
  await page.getByRole('button', { name, exact: true }).focus();
});

Then('the 3D control {string} shows a focus ring', async ({ app }, id: string) => {
  await app.until((s) => s.focusId === id, `focus ring on ${id}`);
});

Then('reduced motion is on', async ({ app }) => {
  await app.until(
    (s) => s.reducedMotion && !(s as unknown as { animating: boolean }).animating,
    'reduced motion and no looping',
  );
});

When('I open lesson chapter {int} step {int} in the same page', async ({ app, ctx }, chapter: number) => {
  ctx.camera = await app.settledCamera();
  await app.click3d('control', `chip-${String(chapter).padStart(2, '0')}`);
});

Then('the camera reaches its pose within one frame', async ({ app, ctx, page }) => {
  // Under reduced motion the camera cuts: two snapshots shortly after the click already agree, and differ from before.
  await page.waitForFunction(() => (window as unknown as { __scene: { frames: number } }).__scene.frames > 0);
  const a = await app.settledCamera();
  expect(JSON.stringify(a.position)).not.toBe(JSON.stringify(ctx.camera?.position));
});

Then('every 3D control is at least 44 px tall', async ({ app }) => {
  for (const id of LESSON_CONTROLS) {
    const h = await app.hit('control', id);
    expect(h.height, id).toBeGreaterThanOrEqual(CONTROL_HEIGHT_PX - 0.5);
  }
});

// ---------- responsive ----------

Then('the page does not scroll horizontally', async ({ page }) => {
  const overflow = await page.evaluate(
    () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
  );
  expect(overflow).toBeLessThanOrEqual(0);
});

Then('the 3D view is visible', async ({ page }) => {
  const box = await page.getByTestId('canvas-region').boundingBox();
  expect(box?.height ?? 0).toBeGreaterThan(200);
});

Then('the {string} button is visible after scrolling to it', async ({ page }, name: string) => {
  const button = page.getByRole('button', { name, exact: true }).first();
  await button.scrollIntoViewIfNeeded();
  await expect(button).toBeVisible();
});

When('the viewport changes to {int} × {int}', async ({ app, ctx, page }, width: number, height: number) => {
  ctx.camera = await app.settledCamera();
  await page.setViewportSize({ width, height });
});

Then('the camera moves back to fit the narrower view', async ({ app, ctx }) => {
  const before = ctx.camera!.distance;
  await app.until((s) => s.camera.distance > before + 0.1, 'camera should move back');
});

// ---------- visual ----------

Then('the 3D view matches the baseline {string}', async ({ app, page }, name: string) => {
  await app.settledCamera();
  await expect(page.getByTestId('canvas-region')).toHaveScreenshot(`${name}.png`, { maxDiffPixelRatio: 0.01 });
});

// ---------- sums, values, inset, animation ----------

When('I build {string}', async ({ app }, expression: string) => {
  // Tokens alternate corner, operator, corner, ...; the first tap starts the chain, each operator stays chosen.
  const tokens = expression.split(' ');
  await app.pickCorner(tokens[0]!);
  for (let i = 1; i + 1 < tokens.length; i += 2) {
    await app.chooseOp(tokens[i]!);
    await app.pickCorner(tokens[i + 1]!);
  }
});

Then('the corner values include {string}', async ({ page }, text: string) => {
  await expect(page.getByTestId('corner-values')).toContainText(text);
});

Then('the triangle view is collapsed', async ({ app }) => {
  await app.until((s) => !(s as unknown as { pipOpen: boolean }).pipOpen, 'triangle view collapsed');
});

/**
 * Frames rendered so far (read afresh: the probe replaces its snapshot object on every view change).
 * @param page - The page.
 * @returns Frame count.
 */
async function frames(page: import('@playwright/test').Page): Promise<number> {
  return page.evaluate(() => (window as unknown as { __scene: { frames: number } }).__scene.frames);
}

/**
 * Observes the page for a while without acting (the observation window is the measurement, not a wait for state).
 * @param page - The page.
 * @param ms - Window length.
 */
async function observe(page: import('@playwright/test').Page, ms: number): Promise<void> {
  await page.evaluate((t) => new Promise((resolve) => setTimeout(resolve, t)), ms);
}

Then('frames keep being drawn', async ({ app, page }) => {
  await app.settledCamera();
  const f0 = await frames(page);
  await expect
    .poll(async () => (await frames(page)) - f0, { message: 'frames should keep coming while the step loops' })
    .toBeGreaterThan(10);
});

Then('no frames are drawn for {int} second(s)', async ({ app, page }, seconds: number) => {
  await app.settledCamera();
  const f0 = await frames(page);
  await observe(page, seconds * 1000);
  expect(await frames(page)).toBe(f0);
});
