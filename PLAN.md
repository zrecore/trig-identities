# Trig Identities: 3D "Magic Hexagon"

Plan for an interactive 3D explainer that teaches all 27 trig identities from one hexagon. It follows the
screen recording `ScreenRecording_12-30-2026 12-24-22_1.MP4` (an 88 s portrait clip of a math.with.dana explainer).

Stack: Docker Compose · TypeScript (strict) · Vite · React · Adobe React Spectrum · React Three Fiber on
**WebGPU only** · Vitest · Playwright · Cucumber/Gherkin (BDD).

> **Status (2026-12-30): implemented through Phase 6 in one pass; see "Implementation notes" below for what
> changed from this plan.** Unit/property tests (266), 50 functional BDD scenarios (headless Chrome, real WebGPU),
> lint, types, formatting, lint baseline and privacy scan pass. Not yet run: the full `scripts/check.sh` gate (its
> Docker build was queued behind other projects' jobs), the full perf suite under locks, and visual baselines.
>
> **Implementation notes (decisions made while building, at your request or from evidence):**
>
> - Playground: tap corners; the operator is sticky (× by default) and includes **+ and −**. Sums are polynomials
>   over lattice points; like terms merge; single-term collapses are labelled Pythagorean; two-term sums show their
>   **conjugate form** (1 + sin θ = cos² θ / (1 − sin θ)) with the product that proves it. The Pythagorean triangle
>   behind a collapse or conjugate **fills on the hexagon with ² badges**, as in the video.
> - **Exact unit-circle values** (√3/2) alongside decimals at multiples of 15°, from exact arithmetic in Q(√2, √3).
> - **Triangle picture-in-picture** (top-right inset): the three similar right triangles on the unit circle, with
>   the identity's sides and corners highlighted; collapsed by default on narrow screens.
> - All scene text **faces the camera** (billboards); the center "1" sits on a clear disc that spokes stop at.
> - Lessons **loop**; frames are requested only during the moving part of each loop (on-demand rendering), with a
>   Pause control (WCAG 2.2.2) and reduced motion starting paused.
> - 3D text is glyph geometry built from OFL fonts with a nonzero-fill polygon union (fontkit + clipper2-js), not
>   MSDF; radicals are drawn as strokes.
> - Legibility floor: all scene text ≥ 12 px at the fitted framing (scaled on small canvases, unit-tested); the
>   3D caption, tag and tiles are left out below a 520 px canvas width, where the panel just below shows them.
> - Docker builds and serves only; all Playwright runs are host-side and **headless**.
> - Machine-specific lock paths live in the untracked `config/local.env`; the repo is intended to be public.
>
> **Prior art on this Mac:** a reference project of the owner's already ships this stack in production
> (Spectrum S2, R3F, three, playwright-bdd, axe, Compose). Its configuration and its WebGPU findings are cited
> here, and reuse is governed by §11.12. Engineering standards come from other projects on the development machine (§11), and versions are listed in §12.

---

## 1. What the video teaches

The video teaches the hexagon in chapters. Each chapter becomes one scene in the app and one Gherkin feature.

The layout comes first, because every rule refers to it.

```
            sin ●───────● cos
               ╱ ╲     ╱ ╲
              ╱   ╲   ╱   ╲
       tan ● ──────(1)────── ● cot
              ╲   ╱   ╲   ╱
               ╲ ╱     ╲ ╱
            sec ●───────● cosec
```

- **Corners:** the left column (sin, tan, sec) is teal and the right column (cos, cot, cosec) is orange.
- **Center and accent:** "1" sits in the center, and purple is the accent for active edges and highlights.
- **Narration:** a caption line with word-by-word emphasis sits at the bottom.
- **Chapter tag:** a mono-spaced chapter tag such as `• 02 / QUOTIENTS` sits at the top.

| # | Chapter | Rule shown | Identities | App scene |
|---|---------|------------|-----------:|-----------|
| 00 | Set up | Draw the hexagon. Left side: sin, tan, sec. Right side: cos, cot, cosec. Put 1 in the middle | — | The hexagon builds itself point, edges, spokes, center, labels in that order |
| 01 | Reciprocals | Opposite corners multiply to 1: sin·cosec, cos·sec, tan·cot | 6 (x = 1/y, both ways) | A beam lights through the center and the product equation assembles |
| 02 | Quotients | Going either way round, a corner = next ÷ the one after (tan = sin/cos = sec/cosec) | 12 (6 corners × 2 directions) | An arc arrow travels around the rim, clockwise and then counter-clockwise |
| 03 | Products | Every corner = the product of its two neighbours (sin = tan·cos) | 6 | Both neighbours pulse and their edges light |
| 04 | Pythagorean | In each downward triangle, the two top corners squared add to the bottom one | 3 | Three shaded triangles extrude in 3D, with ² badges on the corners |
| 05 | In the exam | Swap tan² for sec² − 1 to get a quadratic: tan²x + sec x = 1 → sec²x + sec x − 2 = 0 | — | A step-by-step worked example morphs between lines |
| 06 | Quick test | sin θ × sec θ = ? (answer: tan θ) | — | An interactive quiz: pick a corner or a pair and answer |
| ▶ | **Playground** (ours, not in the video) | Combine any corners and see the result | All 27, and more | Free 3D sandbox (§2.4) |

The count works out: 6 + 12 + 6 + 3 = **27**, the number the video opens with. The identity engine
(§4) must generate exactly these 27 identities, and a unit test asserts that.

The video also calls the three Pythagorean identities "Not in the formula booklet". Chapter 05 shows that callout
as a red-outlined box.

---

## 2. What the third dimension is for

The source is flat, so the 3D has to do work. Otherwise orbit controls are only decoration. The plan:

1. **Layered depth (MVP).** Edges, spokes, nodes, labels and equations each sit on their own Z layer.
   - Orbiting shows how each rule is built, for example the reciprocal beam passing *through* the 1.
   - Each Pythagorean triangle extrudes as a translucent prism when it is active.
2. **Value mode (MVP).** A θ control raises each corner node along Z to its live value.
   - Heights are clamped and their sign is shown, so sec and tan going to infinity read clearly.
   - Pythagorean tiles show sin² + cos² = 1 as stacked areas whose sum stays at height 1 as θ changes.
   - This turns the mnemonic into something the learner can check for themselves.
3. **Unit-circle plane (stretch).** A second plane at 90° to the hexagon shows the unit circle.
   - Each hexagon corner is tied to its geometric segment on the circle (sin, cos, tan, sec and so on).
   - Rotating the camera moves the view between the mnemonic and its geometry.

Each chapter step tweens the camera to an authored pose. Free orbit, pan and zoom are always available. A
"Reset view" control (3D button plus DOM mirror) returns to the authored pose.

### 2.4 Playground: combine identities yourself (core feature)

The chapters show the rules. The **Playground** lets people combine corners on the 3D model and see what they get.
It opens after chapter 06 and from a persistent "Play" chip. Every chapter also ends with a "Try it" step that
opens the Playground preset for that rule.

**The engine (exact, not a lookup table).** Every corner is a power product sinᵃθ·cosᵇθ, recorded as an exponent
vector (a, b):

| Corner | Vector | Corner | Vector |
|---|---|---|---|
| sin | (1, 0) | cosec | (−1, 0) |
| cos | (0, 1) | sec | (0, −1) |
| tan | (1, −1) | cot | (−1, 1) |
| **1** (center) | (0, 0) | | |

- **The lattice is the hexagon.** One fixed linear map sends these vectors to exactly the positions in the video,
  in the same order. The six corners are the first ring of a triangular lattice, with the center at 1.
- **Multiplying adds vectors and dividing subtracts them.** So every rule from chapters 01–03 is vector
  arithmetic on the 3D plane:
  - opposite corners sum to (0, 0), which is 1;
  - each corner is the sum of its two neighbours;
  - a quotient is a difference of two corners.
- **Results off the hexagon** land on outer lattice points, shown as ghost nodes. For example, sin × sin = (2, 0)
  = sin²θ, and sin ÷ cos² = (1, −2) = tan θ·sec θ. The engine names every such point in its simplest forms using
  the corners.
- **Pythagorean identities are additive,** not multiplicative, so they have their own interaction (triangles,
  below). The engine keeps the two kinds of rule separate and labels which one applies.

**Interactions** (every one has a pointer, touch and keyboard path, §5):

1. **Combine.**
   - **Select** a corner, then pick **×** or **÷** and a second corner. On a pointer device, dragging one corner
     token onto another also works.
   - **The animation** chains the two vectors tip to tail across the lattice in 3D: they rise off the plane, arc
     and land. The result node lights up and the equation assembles in 3D text, for example
     `sin θ × sec θ = tan θ`.
   - **Chaining.** Combinations chain up to `playground.maxTerms` from config, with undo and redo.
2. **Explain.** After each combination, a 3D callout names the rule that produced it. The rule is **derived from
   the operands' ring distance and the vector result**, never from a hand-written table:
   - **× of opposite corners** (3 apart) gives 1: the reciprocal rule.
   - **× of corners 2 apart** gives the corner between them (tan × cos = sin): the neighbours or product rule.
   - **÷ of adjacent corners** gives the next corner beyond the numerator (sin ÷ cos = tan): the "going round" or
     quotient rule.
   - **Anything else** lands off the hexagon (sin × cos, sin ÷ cosec, …). The callout then says "off the hexagon"
     and shows the simplest corner forms, for example sin²θ ÷ cos θ = sin θ·tan θ.
3. **Check with numbers.**
   - **Live values.** The θ dial (3D ring + DOM slider) drives live values on every node and on both sides of the
     current equation, for example `0.500 × 1.155 = 0.577`, so learners can confirm an identity numerically.
   - **Poles.** At a pole (θ where a term is undefined) the node shows "undefined", its column caps, and the
     equation says why. It never shows a bogus number.
4. **Pythagorean triangles.**
   - **Selecting** one of the three downward triangles extrudes it.
   - **Live tiles.** Two square tiles sized by the squared top corners stack beside a tile for the bottom corner,
     for example sin² + cos² beside 1. Dragging θ resizes them live, and the stacks always match in height.
   - **Exam swaps.** "Swap" rewrites the identity into the forms used in the exam chapter (tan² = sec² − 1, and
     so on).
5. **Build and check.** Learners assemble a left side and a right side from corner tokens and operators. The
   engine then gives **True** (naming the rule chain), **False** (showing a counterexample θ with both values),
   or **True but off-hexagon** (showing the simplified form).
6. **Challenges.** This extends chapter 06 with generated questions such as "cos × cosec = ?" and "which two
   corners make tan?". They draw only on the engine and are seeded, so tests are deterministic.
7. **Free camera throughout.** Orbit, pan and zoom stay live. The lattice is depth-layered: base plane,
   vector arcs, result nodes and equations. Tilting the view separates the parts of a combination.
8. **Shareable state.** The current combination, θ and camera pose are encoded in the URL hash, with no server.
   This also gives tests a direct way to set up states.

**Accessibility of the Playground.**

- **DOM mirror.** Corners are a listbox, operators are a radio group, and the θ slider plus the
  build-and-check slots are combo boxes.
- **Keyboard.** Arrows move between corners, `*` and `/` pick the operator, Enter combines, and
  Backspace/Ctrl+Z undo.
- **Announcements.** The live region reads every result: "sine theta times secant theta equals tangent theta, by
  the neighbours rule".
- **Drag has a non-drag path.** WCAG 2.2 2.5.7 requires one, and select-then-combine is it.

---

## 3. Key decisions

### 3.1 Docker builds and serves, Playwright runs on the host (decided 2026-12-30)

**Decision (yours):**

- **Docker Compose** does everything that needs no GPU: install, lint, typecheck, unit tests, the production
  build, and serving (the dev server and the production preview).
- **Playwright runs on the Mac, outside Docker,** and drives the installed Google Chrome with its real
  Metal-backed WebGPU against the containerized server. That covers every browser test: functional BDD, a11y,
  the WebGPU gate, visual and perf.
- **Nothing GPU-related runs in a container.**

**Why** (background for this decision). The host is an **Apple M1 Pro with 16 GB**. Docker on macOS runs a Linux
VM with no Metal passthrough, so Chromium in a container gets a **software** WebGPU adapter or none at all.

**Evidence from the reference project** (its Playwright config):

- **Local runs:** Playwright drives the installed Chrome with `--use-angle=swiftshader --enable-unsafe-webgpu
  --use-webgpu-adapter=swiftshader`. That gives software WebGPU deliberately: "never the machine's real GPU, the
  same answer everywhere."
- **CI runs:** "a software WebGPU passes the probe and then fails unpredictably under three.js". So the reference project's CI
  tests the WebGL path and skips `@webgpu` scenarios.
- **Other software-adapter failures** (the reference project its WebGPU probe and renderer factory):
  - a device that fails on its first buffers;
  - `requestDevice()` taking about 2 minutes when several browsers start at once;
  - `renderer.init()` taking minutes on busy machines.
- **No GPU passthrough to containers on macOS.**
  - Docker VMM/libkrun has none.
  - Apple `container` is still an open request (#1511).
  - Podman krunkit/Venus is compute-only, with no rendering.
- **Software WebGPU in a Linux container is possible** (Playwright `-jammy` image plus Vulkan/SwiftShader flags,
  vercel-labs/vgpu #109). It isn't used here, because frame times would measure a CPU rasterizer.

| What | Where | How |
|------|-------|-----|
| Install, lint, typecheck, unit (Vitest) | **Docker**: the `check` stage of the Dockerfile | `docker compose build` fails if any check fails, so a broken commit never produces an image |
| Production build + serve | **Docker**: `preview` service (static server on `127.0.0.1:4173`) | Every Playwright run targets this, so tests exercise the real bundle |
| Dev server | **Docker**: `app` service (Vite + hot module reload, `127.0.0.1:5173`) | Source bind-mounted |
| Functional BDD, a11y, WebGPU gate, visual | **Host** Playwright + installed Chrome (`channel: 'chrome'`) | Wrapped in the CPU lock with `-c` (correctness work, sharing cores). No GPU lock, since nothing is timed |
| **fps checks** | **Host** Playwright + installed Chrome | Holds both locks (below) |

**Phase 0 result (2026-12-30, measured on this M1 Pro):** **all Playwright runs are headless** (your request).

- **Adapter:** headless installed Chrome 159 (`channel: 'chrome'`) gets the real adapter: `vendor apple`,
  `architecture metal-3`, `isFallbackAdapter false`.
- **Device:** 24 features, including `timestamp-query` and `core-features-and-limits`.
- **Renderer:** three r188 runs on the gate's device with `isWebGPUBackend true` and `compatibilityMode false`.
- **Frame timing:** headless rAF runs at a synthetic 60 Hz (median 16.7 ms), so perf runs measure *T* = 16.7 ms.

**Host browser setup:**

- **Profiles:** Playwright gets a fresh, throwaway profile per worker (§11.6). It never uses your own Chrome
  profile.
- **Real GPU, functional tests too:** functional tests run on the real GPU as well, which avoids the reference project's
  flaky software-WebGPU experience. If other projects' GPU jobs are running, functional tests get slower but
  still pass. Their timeouts allow for that, and they assert no timing.
- **Visual baselines** are per-machine (M1 Pro + Chrome version, recorded in the snapshot directory name).

**Rules for fps tests:**

- **Adapter guard (perf only).** Before timing, the test reads the adapter info and `isFallbackAdapter`.
  - If the adapter is a software or fallback one, the test **skips with a reason**.
  - A software run must never pass or fail a perf budget.
  - The app itself accepts software WebGPU (§3.2). This guard applies only to fps tests.
- **Shared-machine locks.** The other projects on the development machine confirmed this protocol on
  2026-12-30.
  - Every timed run holds **both** machine-wide locks:
    `$TRIG_CPU_LOCK -l trig-fps \`
    `$TRIG_GPU_LOCK nice -n 10 <playwright perf cmd>`
  - **Lock order:** the CPU lock goes outside and the GPU lock inside. The GPU is then held only while measuring,
    never idle while waiting for the CPU queue.
  - **No deadlock is possible.** another project on the development machine confirmed this on 2026-12-30: its jobs release the CPU queue
    before waiting for the GPU lock, or take only one lock. another project on the development machine also takes one lock at
    a time.
  - The only idle hold is CPU-exclusive time spent waiting for the GPU, which blocks only CPU-queue jobs. Keep it
    short by building and setting up before taking either lock.
  - The app server (`compose up preview`) and the browser warm-up start *before* the locks, so only the timed
    command runs under them.
  - The CPU lock is taken without `-c`, which makes it exclusive.
  - another project runs GPU-heavy jobs at full load on the M1 GPU, in bursts of about 1–10 min.
  - Never run `the GPU lock script ($TRIG_GPU_LOCK) --status`, because it queues a job; check with `ps` instead.
  - Hold the GPU lock only for the timing run itself, never while idle.
- **Heavy non-timing runs.** `docker compose build` (the check stage) and host functional Playwright runs go
  through `the CPU queue script ($TRIG_CPU_LOCK) -c <cores> -l trig-<what>`.
  - Containers get explicit `mem_limit`, because the lock budgets cores, not the 16 GB of shared RAM.
  - The number of Playwright workers comes from the cores the lock grants (§11.7), never a fixed count.
- **Run hygiene.**
  - Only timings taken while holding both locks count.
  - Run each scenario N = 5 times and report the median of p95s.
  - Include an **A-vs-A noise-floor pair** in every perf report.
  - Record what else was running (`the CPU queue script ($TRIG_CPU_LOCK) --status` and `ps` snapshots) in the report.

### 3.2 Enforce WebGPU (no WebGL fallback)

"WebGPU only" means **the WebGPU backend, never three's WebGL 2 backend**. A software WebGPU adapter is still
WebGPU, so the app accepts it, and other people's browsers may only have one. Only the perf tests reject
fallback adapters (§3.1).

- **Capability gate before `<Canvas>` mounts.** The gate requires all of the following:
  - `navigator.gpu` exists.
  - `requestAdapter()` returns an adapter. Set no `powerPreference`: the reference project found that an unmatched preference
    is one way three quietly drops to WebGL.
  - `requestDevice()` succeeds **within a time limit**.
  - A **buffer probe** passes: create one mapped buffer of each usage three creates, inside error scopes.
- **What the gate does not check.** It doesn't reject `isFallbackAdapter`. It records adapter info for test
  reports and for the perf guard.
- **No option turns three's fallback off.** On three r188, `WebGPURenderer` installs a WebGL 2 fallback
  whenever `forceWebGL` is false, and swaps to it if `requestAdapter`, `requestDevice` or `requiredLimits` fails.
  `forceWebGL: true` does the opposite and forces WebGL.
- **Renderer:** pass the gate's own `GPUDevice` in, so three never requests an adapter of its own.
  - `<Canvas gl={async ({ canvas }) => { const r = new WebGPURenderer({ canvas, device: gate.device }); await withTimeout(r.init()); assertWebGPU(r); return r }}>`.
  - `assertWebGPU` throws unless `renderer.backend.isWebGPUBackend === true`. The WebGL backend sets
    `isWebGLBackend` instead.
  - The gate also checks `adapter.limits` against `src/config/gpuRequirements.ts` before requesting the device
    (§11.7).
- **Core vs compatibility WebGPU.** three requests `featureLevel: 'compatibility'` when it picks its own adapter.
  Our gate requests a **core** adapter and device. `assertWebGPU` also rejects `backend.compatibilityMode`, which
  is our decision: core WebGPU is the target.
- **Fallback detection:** read `adapter.info.isFallbackAdapter`, the spec's current location. The old
  `GPUAdapter.isFallbackAdapter` is deprecated.
- **Sources:** threejs.org WebGPURenderer docs and `src/renderers/common/Renderer.js` at r188, plus the reference project
  its renderer factory.
- **Failure screen.** If the gate or the assertion fails, show an accessible Spectrum "WebGPU required" screen:
  - what's missing and which browsers support WebGPU;
  - a text-only list of all 27 identities, so the content is still reachable.
- **Device loss.** Handle `renderer.backend.device.lost` by showing the same screen with a retry. Ignore the
  reason `'destroyed'`, which is our own teardown.
- **Late GPU errors.** A late GPU error during the first frames, such as a validation or out-of-memory error from
  Dawn, also shows the same screen. It never switches to WebGL.
- **Enforcement.** A unit test proves the WebGL path throws, and a lint rule bans imports from `three` (not
  `three/webgpu`) in render code.

### 3.3 3D text and math typesetting

> **Decided in Phase 0 (supersedes the table below).** All 3D text, labels and equations alike, is **glyph
> geometry**:
>
> - `scripts/build-glyphs.ts` uses fontkit to extract outlines from the OFL fonts (STIX Two Text upright and
>   italic, Inter, JetBrains Mono) into `src/generated/glyphs.json`.
> - Our own `src/text/layout.ts` lays out text and math: superscripts, stacked fractions, TeX spacing.
> - `src/text/geometry.ts` triangulates each glyph once, with our own hole assignment, because three's
>   `toShapes` drops θ's crossbar. It then merges each block into one mesh.
> - The approach was verified headless on WebGPU. It needs no runtime MathJax and no atlas tool, and it handles
>   open-ended playground results.
>

**What doesn't work.** drei `<Text>` (troika) is **GLSL-only and does not work on WebGPU**.

- In drei: fix #2588 is open and draft PR #2927 is in progress.
- In troika: PR #393 is open.
- uikit is WebGL-only until 2.0.
- No maintained library renders math as 3D text in three.js.

**What does work:** any approach that produces geometry or uses a TSL material.

| Use | Plan | Fallback |
|---|---|---|
| Corner labels, chapter tag, captions, 3D buttons | **MSDF text with `MSDFTextNodeMaterial`** (three-msdf-text-utils 1.5.x): sharp at every zoom, one draw call per text block | `three-text` 0.7.x (TSL, OpenType features) |
| Equations (`sin²θ + cos²θ = 1`, fractions) | **MathJax 4 (SVG output) → three `SVGLoader` → `ShapeGeometry`**, optionally extruded. The geometry works on any backend, and MathJax gets superscripts, fractions, italics and spacing right | Our own glyph layout (`mathLayout.ts`) over MSDF or `Text3D` geometry, which is practical for our small fixed set of forms |
| Big extruded hero text (optional) | drei `Text3D` (TextGeometry plus a node material) | — |

**Making equations cheap.**

- Equations come from a fixed set, so they are typeset **at build time**. A Vite plugin or script runs MathJax
  and writes the SVG paths to JSON.
- MathJax stays out of the runtime bundle, and the runtime only triangulates cached paths.
- The DOM mirror gets MathML from the same source.

**Phase 0 spike.** Render `sin²θ`, `tan θ = sin θ⁄cos θ` and a label on r188, then check three things:

- the WebGPU backend is asserted;
- zoom shows no visible artifacts;
- the chapter 04 scene stays under the GPU budget.

(Sources: drei #2927 and #2803, troika #393, uikit #275, three-msdf-text-utils on npm, and the three.js forum
thread on rendering LaTeX math.)
- **Fonts.**
  - Math uses **STIX Two Math** or **Latin Modern Math**.
  - The UI and chapter tag use **Inter** or the Spectrum font, with **JetBrains Mono** for the `• 02 / QUOTIENTS` tag.

### 3.4 React Spectrum version: **Spectrum 2**

- **Package:** `@react-spectrum/s2`, with `unplugin-parcel-macros` for the style macros and
  `@react-aria/optimize-locales-plugin`.
- **Evidence:** the reference project runs this combination in production on Vite 7 (S2 1.9.x).
- **Still to check:** the latest patch, when versions are pinned in Phase 1.

Spectrum supplies the DOM chrome: the WebGPU-required screen, settings (reduced motion, captions, θ entry),
skip links, the accessible control mirror, and the type, spacing and color tokens.

### 3.5 BDD wiring: **`playwright-bdd`**

- **How it works:** `bddgen && playwright test` compiles `.feature` files into Playwright tests. That keeps
  Playwright's runner, fixtures, projects, traces and parallelism.
- **Evidence:** the reference project uses `defineBddProject` with tag-filtered projects (9.2.x).
- **Tags:** `@webgpu`, `@touch`, `@perf`, `@visual`, `@a11y`.

---

## 4. Architecture

```
src/
  domain/                 # pure TS, no React/three. 100% unit-tested
    hexagon.ts            # nodes, positions, colors, opposite(), neighbours(), around(dir), triangles
    identities.ts         # generates the 27 Identity objects {kind, lhs, rhs, chapter, nodesInvolved}
    evaluate.ts           # numeric evaluation for value mode + property tests
    mathAst.ts            # expression AST used by identities + layout
    lattice.ts            # exponent vectors (a,b) ↔ corners, lattice → hexagon-plane linear map
    combine.ts            # ×/÷ as vector add/sub, simplify to corner forms, rule explanation
    verify.ts             # build-and-check: symbolic equality via vectors + Pythagorean rewrite rules,
                          #   counterexample θ search for false claims
    challenges.ts         # seeded challenge generator for the quick test + playground
  layout/
    mathLayout.ts         # AST → glyph placements (superscripts, fractions)  [unit-tested]
    typeScale.ts          # px ↔ world-unit type scale, min apparent size
    cameraFit.ts          # bounding-sphere fit for any aspect/FOV          [unit-tested]
  story/
    chapters.ts           # chapters 00–06: steps, narration (with emphasis spans), camera poses, highlights
    store.ts              # zustand: chapter, step, θ, selection, focus, prefs, playground
                          #   (terms, operator, history/undo, build slots). The single source of truth
    urlState.ts           # playground + θ + camera pose ↔ URL hash (versioned schema)
  gpu/
    capability.ts         # WebGPU gate + adapter info
    renderer.ts           # WebGPURenderer factory + assertWebGPU
    perfProbe.ts          # frame-time ring buffer exposed as window.__perf (test builds only)
  scene/                  # R3F, reads the store and never owns state
    Hexagon.tsx Node.tsx Edge.tsx Spoke.tsx TrianglePrism.tsx
    Label3D.tsx Equation3D.tsx Caption3D.tsx ChapterTag3D.tsx
    controls3d/ StepButton3D.tsx ThetaDial3D.tsx ChapterChips3D.tsx ResetView3D.tsx
    playground/           # LatticePlane, CornerToken (draggable), OperatorPicker3D, VectorArc,
                          #   GhostNode, ResultCallout, PythagoreanTiles, BuildSlots3D
    CameraRig.tsx         # OrbitControls + authored-pose tweens + keyboard camera
    FocusRing3D.tsx       # visible 3D focus indicator synced with DOM focus
  a11y/
    DomMirror.tsx         # Spectrum controls mirroring every 3D control (see §5)
    LiveRegion.tsx        # announces step narration + equation text
    MathText.ts           # AST → speakable text ("sine theta equals tan theta times cos theta")
  ui/                     # Spectrum shell: WebGPURequired, Settings, SkipLinks
features/                 # Gherkin, one per chapter + camera, a11y, responsive, perf, webgpu-gate
tests/
  unit/                   # Vitest
  steps/                  # playwright-bdd step definitions
  perf/                   # fps scenarios + reporters
Dockerfile                # stages: deps → check → build → dev / runtime (§8)
compose.yaml              # app (dev) + preview (production bundle); no test or GPU containers
playwright.config.ts      # host-only: installed Chrome, real WebGPU, baseURL = preview
```

**Data flow:** the store drives both the 3D scene and the DOM mirror. 3D clicks and DOM clicks dispatch the same
actions, so the two views can't drift, and BDD steps can drive the DOM mirror with reliable selectors.

**Render loop:**

- Use `frameloop="demand"` while nothing animates, and switch to always only during tweens or orbiting.
  This saves battery and keeps the GPU free on a shared machine.
- **Geometry:** nodes and edges use `InstancedMesh`, glyphs come from a shared atlas or instanced geometry, and the
  whole scene uses under ~50 draw calls.
- **Pixel ratio:** DPR is clamped to `[1, 2]`.
- **Reduced resolution:** an adaptive-resolution step lowers DPR if p95 exceeds budget for 2 s.

---

## 5. Accessibility (WCAG 2.2 AA)

Canvas content is invisible to assistive technology, so **every 3D element has a DOM counterpart**.

- **DOM mirror.** Spectrum controls cover step back/next, chapter picker, θ slider, corner list, reset view and
  settings.
  - By default they sit in a compact panel. They may be visually hidden *only* when a matching 3D control is
    visible and focus is shown on it.
  - DOM focus moves `FocusRing3D` to the matching 3D object.
- **Keyboard.**
  - Tab and Shift-Tab move through controls and then hexagon corners.
  - Arrows orbit, Shift+Arrows pan, `+`/`-` zoom, `0` resets the view, `←`/`→` (with modifier) step, `Space` plays/pauses.
  - There are no keyboard traps, and the shortcuts are listed in a help dialog.
- **Announcements.**
  - An `aria-live="polite"` region speaks each step's narration and the equation through `MathText`, for example
    "tan theta equals sine theta over cos theta".
  - Equations also get MathML in the DOM mirror.
- **Color is never the only signal.** Teal and orange are paired with position, shape (circle vs diamond nodes)
  and text.
  - Every text color must meet **4.5:1** against the background. Large 3D labels must meet **3:1**, measured on
    rendered screenshots.
  - The video's dim "inactive" labels must still meet 3:1.
- **Reduced motion.** `prefers-reduced-motion` (or the in-app toggle) replaces camera tweens and arc animations
  with cuts and fades and disables auto-play.
- **Targets and captions.**
  - Touch targets are at least 44×44 CSS px, for both the DOM mirror and the hit areas of 3D controls.
  - Captions are on by default, and there is no audio dependency.
- **Checks.** Run axe-core in Playwright on every scenario. A manual VoiceOver pass (macOS and iOS) is a release
  gate.

---

## 6. Responsive design, typography and spacing

**Responsive layout:**

- **Portrait** (as in the video): the chapter tag goes top, the scene middle, the caption bottom and the controls
  in a bottom sheet.
- **Landscape and desktop:** the scene sits left, and narration plus the equation stack sit in a side panel.
- **Camera:** `cameraFit` refits on every resize, using the bounding sphere, FOV and aspect, and accounting for the
  safe areas that panels cover.
- **Targets:** tested at 320, 375, 768, 1024, 1440 and 2560 px widths and at 200% zoom, which must not break
  the layout.

**Typography:**

- **Font sizes:** one modular type scale (Spectrum tokens, ratio about 1.25).
  - 3D text uses `typeScale.ts`, which converts token px to world units at the authored camera distance.
  - A **minimum apparent size** (about 12 CSS px) rescales labels when the user zooms out.
- **Math:** set in the math font with proper italic θ, true superscripts, fraction bars and operator spacing
  (thin space around ×, =, +).
- **Captions:** at most about 45 characters per line, with emphasis words in the accent color (as in the video).

**Spacing:**

- **Grid:** a 4/8 px grid, using Spectrum spacing tokens only and no arbitrary px.
- **Enforcement:** S2 style macros enforce this at build time, or a stylelint rule does for v3.

---

## 7. Testing strategy

### 7.1 Unit tests (Vitest, in the Dockerfile `check` stage)

- **Domain:**
  - `opposite`, `neighbours` and `around` are correct.
  - **Exactly 27 identities** are generated, with no duplicates, in kinds split 6/12/6/3.
  - **Property tests** (fast-check): each identity holds numerically for random θ (|error| < 1e-9), skipping
    poles where a term is undefined.
  - The Chapter 05 quadratic reduces correctly. Quiz answers match the product rule (sin × sec = tan).
- **Playground engine:**
  - **Lattice map.** The six corner vectors map to the six hexagon positions in the video's order, and the map
    is a fixed linear transform.
  - **All pairs, exhaustively.** All 6 × 6 × {×, ÷} corner pairs are tested, plus the center:
    - the result vector equals the sum or difference;
    - the named result is numerically equal to the product or quotient for random θ (|error| < 1e-9 away from
      poles);
    - the rule label is correct: × opposite → reciprocal (1), × two apart → product (the middle corner),
      ÷ adjacent → quotient, and all other pairs → off-hexagon. The test checks that × of adjacent corners is
      off-hexagon (sin × cos = (1,1)).
  - **Property tests on chains:** for random chains up to `maxTerms`, the simplified form evaluates equal to the
    chain.
  - **Undo and redo** are inverses.
  - **Build-and-check:** never reports a false identity as true.
    - Every "False" comes with a counterexample θ where both sides differ by > 1e-6 and are defined.
    - The Pythagorean rewrites (the 3 identities and their rearrangements) are verified numerically.
  - **URL state** round-trips. Unknown or old schema versions fail with a clear message.
  - **Challenges** are identical for the same seed.
- **Layout:** the math-layout snapshot tests check glyph boxes for superscripts and fractions. `cameraFit` keeps
  the hexagon inside the frustum for aspects 0.4–3.0.
- **GPU gate:** with mocked `navigator.gpu` and renderer:
  - the gate rejects a missing adapter, a slow device request, a failed buffer probe and a WebGL backend;
  - it **accepts** a fallback adapter and flags it for the perf guard.
- **Components:** DOM mirror and live region tests with React Testing Library.
- **Coverage:** at least 90% for `domain/`, `layout/` and `gpu/capability`.

### 7.2 BDD (Gherkin + playwright-bdd)

Each chapter gets one feature, and there are also features for camera, a11y, responsive, the WebGPU gate and
perf. Example:

```gherkin
Feature: 02 Quotients
  Scenario: A corner is the next corner over the one after
    Given I am on chapter "02 Quotients"
    When I select corner "tan"
    And I choose direction "clockwise"
    Then the equation reads "tan θ = sin θ / cos θ"
    And the live region announces "tan theta equals sine theta over cos theta"

  Scenario: Going the other way round gives the same corner
    Given I am on chapter "02 Quotients" with corner "tan" selected
    When I choose direction "counter-clockwise"
    Then the equation reads "tan θ = sec θ / cosec θ"

Feature: Playground
  Scenario: Neighbours multiply to the corner between them
    Given I am in the playground
    When I combine "tan" "×" "cos"
    Then the result node "sin" is lit
    And the equation reads "tan θ × cos θ = sin θ"
    And the explanation says "neighbours rule"

  Scenario: A combination off the hexagon lands on a ghost node
    Given I am in the playground
    When I combine "sin" "×" "sin"
    Then a ghost node "sin²θ" appears outside the hexagon

  Scenario: Checking an identity with numbers
    Given I am in the playground with "sin" "×" "sec" combined
    When I set θ to 30 degrees
    Then both sides of the equation show "0.577"

  Scenario: A false claim gets a counterexample
    Given I build "sin θ × cos θ" = "tan θ"
    When I check it
    Then the verdict is "False"
    And a counterexample θ is shown where the two sides differ

  Scenario Outline: Every action works without a pointer
    Given I am in the playground using only the keyboard
    When I combine "<a>" "<op>" "<b>" with keys
    Then the live region announces "<spoken>"
    Examples:
      | a   | op | b     | spoken                                               |
      | sin | ×  | cosec | sine theta times cosecant theta equals one            |
      | sin | ÷  | cos   | sine theta over cosine theta equals tangent theta     |

Feature: WebGPU required
  Scenario: No WebGPU adapter
    Given the browser has no WebGPU adapter
    When I open the app
    Then I see the "WebGPU required" screen
    And no WebGL context was created
    And the 27 identities are listed as text
```

The step definitions drive the **DOM mirror and store**, and they read scene state from a test-only
`window.__scene` (selected nodes, active edges, camera pose). That avoids pixel-guessing in functional tests.

### 7.3 E2E projects (Playwright)

| Project | Where | Covers |
|---------|-------|--------|
| `functional` | host, against `preview` | All BDD features except perf and visual. Runs at mobile, tablet and desktop viewports |
| `a11y` | host, against `preview` | axe on every step of every chapter, keyboard-only full walkthrough, reduced-motion run |
| `webgpu-gate` | host, against `preview` | Chrome launched with WebGPU disabled (`--disable-features=WebGPU`), and an init script that stubs a WebGL-only renderer, then the failure screen is checked |
| `visual` | host, real GPU | Screenshot per chapter key frame and viewport, with tolerance thresholds |
| `perf` | host, real GPU, **both locks** | §7.4 |

### 7.4 Framerate and responsiveness

**Probe.** `perfProbe.ts` runs in test builds only.

- It keeps a ring buffer of rAF deltas, plus GPU frame time from three r188's **`GPUTimer`**
  (`begin()` / `await end()` → `delta` ms). That works only where the adapter offers `timestamp-query`, so it's
  likely missing on SwiftShader.
- `renderer.info` gives counters only (draw calls, triangles, memory), which are recorded for the reports.
- CDP `Performance.getMetrics` has no fps metric. `browser.startTracing()` frame events are a diagnostic tool for
  regressions, not the assertion source.
- A `PerformanceObserver` records long tasks.
- Results are exposed as `window.__perf.start() / stop() → {p50, p95, p99, maxLongTask, gpuP95?}`.

**Scenarios.** Each runs for about 5 s of sampling after a 1 s warm-up:

1. Idle with the chapter 04 prisms visible.
2. A scripted orbit: 360° over 4 s through synthetic pointer drags.
3. A zoom sweep, min to max distance and back.
4. A pan sweep.
5. A rapid step-through of all chapters, with tweens and text morphs.
6. Scrubbing θ in value mode (nodes animating and tiles restacking).
7. A resize storm between portrait and landscape every 250 ms.
8. **Playground stress:**
   - repeated combine animations (vector arcs, ghost nodes, equation morphs) as fast as the input allows;
   - dragging a corner token across the lattice while orbiting;
   - a chain at `maxTerms` with live θ scrubbing.

   Input-to-next-frame latency for a drag must stay within budget.

**Perf mode.** Perf builds force `frameloop="always"` while sampling. The normal `"demand"` loop renders nothing
when idle, so the idle scenario would measure nothing.

**Budgets.** Let *T* be the larger of two values:

- the display refresh interval **measured at run time** (§11.7);
- the configured refresh floor (`perfBudgets.refreshFloorMs`, 60 fps by default).

So a 120 Hz panel isn't held to a stricter bar than the product target. rAF deltas jitter around *T*, so a budget of exactly
1.0 × *T* would fail on noise alone. The budgets are:

- **Dropped frames:** at most 1% of frames take longer than 1.5 × *T*. This is the primary smoothness metric.
- **p95 frame time ≤ 1.25 × *T*.**
- **p99 ≤ 2 × *T*.**
- **GPU p95 ≤ 0.6 × *T*** when `timestamp-query` is available, so there is headroom to spare.
- **No long task over 50 ms** during interaction.
- **Input-to-next-frame latency ≤ 100 ms** for a step click.

The numbers live in `src/config/perfBudgets.ts`, with this rationale as the source comment. They are fixed before
the first measured run (§11.2).

**Run protocol.** Every perf run:

- skips if the adapter is a fallback adapter;
- holds both locks (§3.1);
- repeats 5× and reports the median of p95s with an A-vs-A noise floor;
- writes a JSON and HTML report, including the contention snapshot.

The CI threshold fails only when the median exceeds budget by more than the measured noise floor.

---

## 8. Docker Compose

Docker builds and serves only. There is no Playwright image and no GPU in any container.

**Dockerfile stages** (one multi-stage `Dockerfile`, the reference project's pattern):

```
deps     node:24-slim@sha256:<digest>, lockfile install (--frozen-lockfile), cached
check    deps + source → lint, typecheck, comment check, vitest (+ test-count check)
build    check → vite build → /app/dist          (cannot build without passing check)
dev      deps, non-root, `vite --host 0.0.0.0`   (source bind-mounted)
runtime  minimal static server (nginx or Caddy, pinned by digest) serving dist/, non-root,
         read-only FS, cap_drop ALL, healthcheck, COOP/COEP + CSP headers
```

```yaml
# compose.yaml (sketch)
name: trig-identities
services:
  app:        # dev: Vite + hot module reload
    build: { context: ., target: dev }
    ports: ["127.0.0.1:5173:5173"]
    volumes: ["./src:/app/src", "./public:/app/public"]
    mem_limit: 1g
  preview:    # production bundle; every Playwright run targets this
    build: { context: ., target: runtime }
    ports: ["127.0.0.1:4173:8080"]
    read_only: true
    tmpfs: [/tmp]
    cap_drop: [ALL]
    security_opt: [no-new-privileges:true]
    healthcheck: { test: ["CMD", "wget", "-qO-", "http://127.0.0.1:8080/healthz"], interval: 10s }
    mem_limit: 256m
```

**Host scripts** (all POSIX `sh`, clean under shellcheck):

- `scripts/check.sh` (§11.1) runs, in order:
  1. `docker compose build` under `the CPU queue script ($TRIG_CPU_LOCK) -c "$CORES_SHARED" -l trig-build`. `scripts/env.sh` derives
     `$CORES_SHARED` from the queue's `budget: N cores` and a share ratio from config (§11.7). Ports and limits come from
     the generated `.env`; the literals in the Compose sketch above are placeholders;
  2. `docker compose up -d --wait preview`;
  3. host `bddgen && playwright test --project=functional --project=a11y --project=webgpu-gate` under
     `the CPU queue script ($TRIG_CPU_LOCK) -c "$CORES_SHARED" -l trig-e2e`;
  4. the privacy scan and the leftover-files check;
  5. `docker compose down`.

  It ends with the literal line `check: all passed`.
- `scripts/check-perf.sh`:
  1. builds and starts `preview` and warms the browser, with no locks held;
  2. runs `the CPU queue script ($TRIG_CPU_LOCK) -l trig-fps the GPU lock script ($TRIG_GPU_LOCK) nice -n 10 npx playwright test --project=perf`;
  3. writes the report to `out/perf-YYYYMMDD/`.

**Host prerequisites:**

- Node 24 (`.nvmrc`) for Playwright and the BDD tooling only;
- Google Chrome stable, with its version recorded in every report;
- `npm ci` on the host installs the test tooling from the same lockfile.

**Pinning:** base images by digest, `@playwright/test` exact. Host Chrome isn't pinnable, so its version is
logged, and visual baselines are keyed by it.

---

## 9. Phases and exit criteria

| Phase | Work | Exit criteria |
|-------|------|---------------|
| **0 · Spikes** (de-risk) | (a) R3F 9.8.2 + three r188 with a gate-provided core `GPUDevice`, the backend asserted, and the WebGL path proven unreachable. (b) 3D text: MSDF labels + MathJax→SVGLoader equations (`sin²θ`, `sin θ⁄cos θ`) under WebGPU, checking zoom quality and GPU time. (c) Host Playwright + installed Chrome against the Docker `preview` service reports a real Metal adapter (`adapter.info`), and `GPUTimer` works. (d) Spectrum S2 macros on Vite 7, built inside the Docker `build` stage, and a quick check on Vite 8 | Each spike has a one-page result in `out/`, and the §3 **⚠ verify** items are resolved |
| **1 · Skeleton** | Vite + TS strict + ESLint, Spectrum shell, Dockerfile stages + Compose (`app`, `preview`), WebGPU gate + failure screen, Vitest, playwright-bdd wired up, first `webgpu-gate` feature. Standards tooling (§11): `scripts/check.sh`, the comment lint, the test-count check, the privacy scan, the optional pre-commit hook, `docs/standards-enforcement.md` and `docs/lessons.md`, each check with a planted failing case | `check.sh` prints `check: all passed` on a fresh clone. The gate feature passes on the host against the containerized `preview` |
| **2 · Domain** | `hexagon`, `lattice`, `combine`, `verify`, `challenges`, `identities`, `evaluate`, `mathAst`, `mathLayout`, `MathText`. `identities` derives the 27 identities from the lattice relations (opposite, neighbour and quotient vector sums) plus the three triangles, rather than listing them by hand | 27 identities, exhaustive pair tests, property tests green, ≥90% coverage |
| **3 · Scene** | Hexagon geometry, 3D labels and equations, CameraRig (orbit/pan/zoom, limits, damping, keyboard, authored poses), `cameraFit`, `perfProbe` | The perf harness runs on the host under the locks, and the idle/orbit/zoom scenarios meet budget |
| **4 · Chapters 00–04** | Story steps, narration with emphasis, animations, 3D controls + DOM mirror, live region | The BDD features for 00–04 are green, and axe is clean |
| **5 · Chapters 05–06 + value mode** | Exam walkthrough, quiz, θ value mode, Pythagorean tiles | All chapter features are green, and the value-mode perf scenario meets budget |
| **5b · Playground** (§2.4) | `lattice`/`combine`/`verify`/`challenges` engine (scenario-first, written in Phase 2 alongside the domain), lattice plane + draggable tokens + vector arcs + ghost nodes, explanation callouts, θ numeric check, Pythagorean tiles, build-and-check, URL state, a "Try it" step per chapter, the DOM mirror and keyboard path | Exhaustive pair tests and property tests green. `playground.feature` green on pointer, touch and keyboard. axe clean. Playground stress perf scenario within budget |
| **6 · Hardening** | Responsive matrix, reduced motion, contrast audit, VoiceOver pass, visual baselines, adaptive DPR, device-loss handling | The full suite is green, the perf report shows all scenarios within budget beyond the noise floor, and the manual a11y checklist is signed off |
| **7 · Stretch** | Unit-circle plane (§2.3) | — |

---

## 10. Risks and open questions

1. **Host-run browser tests (§3.1, decided).** Tests depend on the Mac's installed Chrome, which updates itself,
   so the version is logged and visual baselines are keyed by it.
   - CI off this Mac would need a runner with a real GPU and Chrome. That's out of scope for now.
2. **3D math text under WebGPU (§3.3).** This is the highest technical risk. The fallback is MSDF + TSL with
   hand-written layout.
3. **Library churn since June 2026:** R3F major version, three WebGPU API names, Spectrum 2 maturity. All are
   covered by Phase 0.
4. **Shared-machine noise.** Even under the locks, thermal state varies, so use medians, the noise floor and
   repeats.
5. **Content and IP.** The video belongs to math.with.dana, and the hexagon mnemonic itself is a long-standing
   classroom device. Re-author all narration and visuals. Don't copy the video's script, styling assets or
   branding. Use our own palette tokens inspired by the teal/orange/purple scheme.
6. **Browser support.** WebGPU only means no Firefox on some platforms and no older Safari. The failure screen
   plus the text identity list is the accepted degradation.
7. **Shared standards (decided 2026-12-30: adopt where applicable).** other projects on the development machine are
   drafting a portable `CODING-STANDARDS.md` for every repo on this Mac. trig-identities is its third adopter.
   - **When it lands:** copy it in, and record in `docs/standards-enforcement.md` how each rule is enforced here,
     or why it doesn't apply.
   - **Example of a rule that doesn't apply:** driver-only rules such as no allocation after setup and the
     DriverKit symbol checks. These are marked "n/a: driver-specific", never silently dropped.
   - **Until then,** §11 is the interim adaptation.
8. **Branching (decided 2026-12-30).** This is a personal project, so commits go straight to `main`. There are no
   PRs, no `develop` branch and no branch-protection hooks.

---

## 11. Engineering standards (interim)

**How the standards are organized in the repo.** The repo keeps two documents:

| File | Contents |
|---|---|
| `CODING-STANDARDS.md` | The shared standards, **copied as is**. These are general programming practices, each stated generally, with language specifics in sub-sections (including a TS/React/WebGPU one). No project names, incidents or tooling. |
| `docs/standards-enforcement.md` | **Ours.** For each rule: how it is enforced here (script, config, lint rule, Playwright project, lock usage), its planted failing case, any "n/a" with the reason, and our history with it. |

**Until the shared file lands,** this section is the interim draft. Each subsection opens with the general rule
in bold. The bullets beneath it are **trig-identities enforcement specifics** (ESLint rules, Playwright
projects, lock commands, file paths), and they move into `docs/standards-enforcement.md` at adoption.

A rule with no enforcement entry isn't done.

### 11.1 One health check

**`scripts/check.sh`** runs, in this order:

1. `docker compose build`. Its `check` stage runs the format check (Prettier), lint (ESLint), typecheck
   (`tsc -b`), the comment check, and the unit tests (Vitest) with the test-count check.
2. `docker compose up -d --wait preview`.
3. On the host: `bddgen` and Playwright functional, a11y and webgpu-gate against `preview`.
4. The privacy scan and the leftover-files check, then `docker compose down`.

See §8 for the lock wrapping.

**Done gate:** a change is done when check.sh's literal last line is `check: all passed`. Before a version tag,
it must pass on a fresh clone of the exact commit, which catches untracked files that a working tree hides.

**Exclusions:** perf and visual runs are separate, because they need the host GPU and locks
(`scripts/check-perf.sh`).

### 11.2 Scenario first

- **Write the Gherkin scenario or Vitest `describe('GIVEN…')/it('WHEN… THEN…')` before the code.**
- **Every numeric expectation states its tolerance in the assertion itself.** Examples: `|err| < 1e-9`,
  `p95 ≤ 16.7 ms on <device>`.
- **Perf budgets and the significance threshold are written down before a run**, never tuned after.

### 11.3 Comments say what and why

- **Coverage.** Every file opens with a comment saying what it is and why it exists. Every exported function,
  hook, component, type and test fixture has a TSDoc block: what it does, units, what it returns, and what it
  throws.
- **Why.** Non-obvious decisions say why, with the number or source behind it (for example, the DPR cap cites the
  perf report that set it). A comment never repeats the code.
- **Enforcement:** `eslint-plugin-jsdoc` (`require-jsdoc` for exports, `require-returns`, `require-throws`) and a
  file-header check, both at error level, with planted failing files.

### 11.4 Strict TypeScript and lint as a gate

- **Compiler.** `tsconfig`: `strict`, `noUncheckedIndexedAccess`, `exactOptionalPropertyTypes`,
  `noUnusedLocals`/`Parameters`, `noFallthroughCasesInSwitch`, `verbatimModuleSyntax`. the reference project's tsconfig is the
  base, plus the stricter flags.
- **Linter.** ESLint flat config: typescript-eslint `strictTypeChecked`, react-hooks, jsx-a11y, `no-eval`, and a ban
  on `dangerouslySetInnerHTML` (as in the reference project).
- **Project bans:**
  - `three` imports in render code (only `three/webgpu` and `three/tsl` are allowed);
  - magic numbers in `scene/` and `gpu/`;
  - fixed sleeps (`waitForTimeout`) in tests.
- **Gate.** Warnings fail. Any existing finding goes in a locked baseline that may only shrink. Prettier is the
  one formatter.

### 11.5 Every check shows it can fail

- **Planted cases.** Each custom lint, checker and the WebGPU gate has a planted bad case that the check must catch.
- **Test count.** The number of tests run must equal the number listed (`vitest list` / `playwright test --list`
  vs the report). "0 collected" or a filter that matches nothing is a failure.

### 11.6 Deterministic, clean tests

- **Isolated runs.** Each run builds its own environment: an allowlist, not the caller's env; its own
  HOME/TMPDIR; its own browser profile and port.
- **Clean up.** Each run removes what it made, and check.sh fails on leftovers.
- **Seed and wait.** Every random source is seeded (fast-check seed recorded on failure). Waits are on events
  with a bound: a `window.__scene.ready` flag, DOM state or a log line. Never a fixed sleep.
- **Animation.** Animation in functional tests uses an injectable clock, so step transitions finish
  deterministically.

### 11.7 No hard coding

**General rule:** never assume facts about hardware, environment or input. Policy values live once, with their
source. Format constants are derived from a single layout description and pinned by tests.

**1. Discover hardware and environment facts at run time, then confirm them.** Never assume them.

- **GPU adapter.** The adapter, its `info`, its `features` (e.g. `timestamp-query`) and its `limits` come from
  `requestAdapter()`.
  - The gate compares the limits against the scene's declared needs in `src/config/gpuRequirements.ts`: MSDF
    atlas size vs `maxTextureDimension2D`, instance buffers vs `maxBufferSize` and
    `maxStorageBufferBindingSize`, bind groups vs `maxBindGroups`.
  - Only what's needed is requested with `requiredLimits`.
  - If a limit is short or missing, the "WebGPU required" screen names the exact limit, so it's clear why.
    Nothing is guessed.
- **Display refresh.** The refresh interval *T* is measured during perf warm-up from the median rAF delta. If the
  spread is too wide to decide, the run fails with "refresh rate undetermined" rather than assuming 60 Hz.
  `devicePixelRatio` and viewport size are always read live (ResizeObserver).
- **CPU cores.** The share for `-c` comes from **the CPU queue's own budget**, not the raw core count and never
  written as `-c 4`.
  - The budget is the queue's own budget setting, 6 on this Mac. `the CPU queue script ($TRIG_CPU_LOCK) --status` (safe to run) prints it as the
    line `budget: N cores`.
  - `scripts/env.sh` parses that line, takes `ceil(budget × shareRatio)` from config, and caps the result at the
    budget. If the line is missing or can't be parsed, it fails with a message.
  - A `-c` above the budget can't fit alongside other jobs and would wait or be refused (another project on the development machine,
    2026-12-30).
  - Timed fps runs pass **no `-c` at all**, so they run exclusively.
- **Playwright workers** are derived from the granted cores (`TRIG_CORES_GRANTED`). They are never fixed.
- **Lock script paths** come from one file, `scripts/env.sh`, with environment overrides. Scripts check that each
  path exists and is executable, and exit with a clear message if not.
- **Chrome.** The Chrome channel and version are discovered and recorded, never assumed.

**2. Policy numbers live once, with their source.** Frame-time budgets, the refresh floor, timeouts (renderer
start, device request), the DPR cap, camera limits, the type scale, the palette, contrast targets, memory limits
and ports all live in `src/config/*.ts`, with units in names or types and a source comment.

- Shell and Compose read them from one generated `.env`. A test proves `.env` matches the TS config.
- Nothing is inline or duplicated. ESLint `no-magic-numbers` runs at error level in `scene/`, `gpu/` and
  `tests/perf/`, with a small allowlist (0, 1, −1, 2).

**3. Format constants are defined once, named, derived from a layout description, and pinned by a test.**

- Instance attribute layouts (node and edge instance buffers) and any uniform or storage struct come from a
  single layout description in `src/gpu/layouts.ts`. Field order, type and alignment are listed there, and
  offsets and strides are computed from them.
- TSL and any WGSL binding numbers come from the same file.
- A unit test pins the computed offsets, sizes and alignment.
- **One place per fact.** The hexagon topology is defined once (`domain/hexagon.ts`), and both the scene and the
  identity engine read it.

### 11.8 Honest performance reports

- **Context.** Every report gives the device (M1 Pro), OS, Chrome version and adapter info, warm or cold, N runs
  with the median of p95s, and the A-vs-A noise floor. A single run is labeled as one.
- **Claims.** A difference of a few percent is "not established". Name the limit (frame-, GPU- or CPU-bound)
  before claiming a speedup. Timings count only when taken while holding both locks (§3.1).
- **Storage.** Reports go to the git-ignored `out/perf-YYYYMMDD/` in the repo on the external volume, never `/tmp`.

### 11.9 Pin everything

- **Lockfile.** Commit the lockfile, and install with `--frozen-lockfile` or `npm ci`.
- **Exact versions** in `package.json`, with no `^` or `~`. This is stricter than the reference project, which uses ranges.
- **Images and engines.** Docker base images are pinned by **digest**, as the reference project's Dockerfile does. Node is set
  through `engines` and `.nvmrc`. The Playwright image tag equals the `@playwright/test` version.
- **Dependencies.** A dependency is added only after reading its license, recorded in `CREDITS.md` in the same
  change.

### 11.10 Containers

Follow the reference project's pattern:

- **Images:** multi-stage `Dockerfile` (`deps` → `dev` → `build` → `runtime`), a non-root user, and `read_only:
  true` with `cap_drop: [ALL]` and `no-new-privileges` on the runtime image.
- **Health:** a healthcheck, with `compose up --wait`.
- **Resources:** an explicit `mem_limit` on every service, keeping the parallel total under about 3 GB on this
  16 GB shared Mac.
- **Network:** ports bound to `127.0.0.1` only.

### 11.11 Privacy and the shared Mac

- **No personal data.** Keep names, emails, machine names and hardware IDs out of commits, fixtures and URLs.
  Scan before every push (`scripts/privacy_scan.sh`).
- **No secrets.** Keys and certificates are never committed.
- **Heavy work** goes through the CPU queue (exclusive for timing). Every job has a memory ceiling. Launch nothing
  new while `memory_pressure` shows under 30% free, or `df -h /System/Volumes/Data` is under 15 GiB.
- **Processes.** Kill only processes you started, by pid with the command line checked, never `pkill -f`.

### 11.12 Repo hygiene

- **Reuse (decided 2026-12-30).** Configuration and small helpers from the owner's own reference project may be adapted,
  with a source comment naming the file they came from. Examples: tsconfig, ESLint, Dockerfile stages, the
  WebGPU probe and the renderer factory.
  - Third-party code is never copied.
  - another project's stricter clean-room rule is a driver-licensing rule and doesn't apply here.
- **Throwaway work.** Prototypes go in `poc/`, promoted or deleted at the end of a phase. Experiment output goes
  in the git-ignored `out/`.
- **Lessons.** A mistake that costs more than an hour gets a `docs/lessons.md` entry in the same change, naming
  how its rule is now enforced.
- **Commits:** a plain subject in the form "area: what changes, in user terms", with no conventional-commit type
  prefixes, and a body that says why and what was measured. American spelling. Harness attribution trailers go
  last.
- **Branches and versions.**
  - Commit directly to `main` (§10.8).
  - Run `scripts/check.sh` before each commit. An optional pre-commit hook runs the fast part (lint, typecheck,
    unit), so the slow Docker and Playwright run isn't on every commit.
  - `VERSION` follows SemVer, and `CHANGELOG.md` has an Unreleased section.

---

## 12. Versions (npm registry and the reference project, checked 2026-12-30)

All versions are pinned exactly. Re-check the patch level on the day Phase 1 pins them.

| Package | Latest | the reference project | Plan |
|---|---|---|---|
| Node | 24 LTS | `node:24-slim@sha256:…` | Node 24, image pinned by digest |
| react / react-dom | 19.3.1 | 19.3.x | **19.3.1** (R3F needs ≥19 <19.4) |
| three / @types/three | **0.188.0** (2026-12-21) | 0.187.0 | **0.188.0** (adds `GPUTimer`, `SVGLoader` handles `defs`/`use`) |
| @react-three/fiber | 9.8.2 stable; 10.0.0-beta.1 | 9.8.2 | **9.8.2**. v10 makes WebGPU the default renderer but is beta and still falls back to WebGL. Re-evaluate at v10 stable |
| @react-three/drei | 10.7.9 (v11 alpha) | — | 10.7.9, for `OrbitControls` and `Text3D` only. Never `<Text>` (§3.3) |
| three-msdf-text-utils | 1.5.0 | — | 1.5.0 |
| mathjax (build-time only) | 4.1.3 | — | 4.1.3 |
| @react-spectrum/s2 | 1.9.0 | 1.9.x | 1.9.0 |
| unplugin-parcel-macros | 0.2.0 | 0.2.x | 0.2.0, as the **first** Vite plugin |
| vite | **8.4.6** (Rolldown) | 7.3.x | **7.3.x**. Spectrum's macro docs still assume Rollup's `manualChunks`, and the plugin has an open pre-bundling issue (#21). Move to Vite 8 only after a spike |
| typescript | — | 5.9.x | 5.9.x |
| @playwright/test | 1.66.1 (Chromium 161) | 1.66.x | 1.66.1, installed on the host only and driving installed Chrome |
| playwright-bdd | **10.0.0** (2026-12-18) | 9.2.x | 10.0.0 |
| @axe-core/playwright | — | 4.14.x | same |
| eslint / typescript-eslint | — | 9.39 / 8.76 | same, plus eslint-plugin-jsdoc |
| vitest, fast-check, zustand | — | not used | latest, exact |
