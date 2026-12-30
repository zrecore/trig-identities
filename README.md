# Trig identities: the magic hexagon

**[▶ Open the live site](https://zrecore.github.io/trig-identities/)** (needs a browser with WebGPU)

Learn all 27 trigonometric identities from one hexagon, in interactive 3D.

The six functions sit on the corners of a hexagon with 1 in the middle (sin, tan, sec down the left; cos, cot,
cosec down the right). From that picture alone: opposite corners multiply to 1, each corner is the next one over
the one after (either way round), each corner is the product of its neighbours, and in each downward triangle the
top corners squared add up to the bottom one. The lesson walks through those rules chapter by chapter; the
**playground** lets you tap corners and combine them yourself (× ÷ + −) and see where the result lands, why, and
that the numbers agree, with exact unit-circle values at multiples of 15°.

Why it works: every corner is sinᵃθ·cosᵇθ for small integers (a, b), so multiplying functions adds those exponent
vectors and the hexagon is literally that lattice. The engine is exact; nothing is a lookup table.

## Run it

Requires a browser with **WebGPU** (current Chrome, Edge or Safari with hardware acceleration). WebGL is
deliberately not used; without WebGPU the app explains why and lists the 27 identities as text.

```sh
docker compose --env-file config/policy.env up app       # dev server with hot reload → http://127.0.0.1:5173
docker compose --env-file config/policy.env up -d --wait preview   # production build → http://127.0.0.1:4173
```

Without Docker: Node 24 (`.nvmrc`), `npm ci`, `npx vite`.

## Use it

- **Lesson:** Back/Next (3D buttons or the panel), chapter chips 00–06. Graphics loop each step; Pause stops them.
- **Playground:** tap corners in 3D (or the panel). Each tap combines with the current operator (× by default;
  choose ÷, + or − and it stays chosen). Undo, Clear, and "Use as left side" + Check to test your own identity.
- **Camera:** drag to orbit, right-drag or Shift+arrows to pan, wheel or +/− to zoom, 0 to reset. With the 3D view
  focused, arrow keys orbit; comma/period change step.
- **Values:** turn on value mode and drag the θ dial; values show as exact (√3/2) alongside decimals (0.866).
- **Triangle view:** the inset shows the right triangles behind the hexagon at θ, with the identity's sides and
  corners highlighted. Tap it to collapse.
- **Links:** the address bar always holds a shareable link to the current step or playground expression.

Accessibility: every 3D control and on-canvas text has a DOM counterpart, changes are announced, motion respects
`prefers-reduced-motion`, and the whole lesson works from the keyboard.

## Develop

```sh
scripts/check.sh        # the health check: image build (format, lint, types, unit tests), preview, browser BDD
                        # tests (headless Chrome), privacy scan; last line "check: all passed"
scripts/check-perf.sh   # frame-rate scenarios against the preview; reports in out/perf-YYYYMMDD/
npm run glyphs          # regenerate src/generated/glyphs.json from the bundled fonts
```

Browser tests run on the host (headless Chrome uses the real GPU even headless); Docker only builds and serves. On a
machine shared with other projects, copy `config/local.env.example` to `config/local.env` to have heavy jobs use
its CPU queue and GPU lock.

Code map: `src/domain` (hexagon, exponent lattice, identities, playground engine, exact values, verification),
`src/story` (chapters, state, view), `src/text` (glyph layout for 3D math), `src/scene` (React Three Fiber on
WebGPU), `src/ui` (React Spectrum shell), `features/` (Gherkin), `tests/` (Vitest and Playwright steps).
`PLAN.md` holds the design and decisions; `docs/standards-enforcement.md` maps each coding rule to its check.

## Credits

The hexagon mnemonic is a long-standing classroom device; this project's presentation was inspired by a short
explainer from math.with.dana. All narration, visuals and code here are original. Fonts and libraries are listed
in [CREDITS.md](CREDITS.md).

## License

[MIT](LICENSE). Bundled fonts are under the SIL Open Font License 1.1 (see CREDITS.md).
