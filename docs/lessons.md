# Lessons

Mistakes that cost real time, each with the rule that now prevents it and how that rule is enforced.

1. **Font outlines can overlap; triangulators cannot.** Inter's v, w and V (even the static cut) and STIX's θ draw
   overlapping contours that rasterizers fill with the nonzero rule, but earcut produced wrong triangles (a "▼"
   inside "Values"). Rule: glyphs are resolved with a nonzero polygon union at build time and stored as simple
   outline + holes. Enforced by a unit test that triangulates every glyph of every font and checks the triangles
   cover exactly the glyph's area.
2. **A library's documented API can be broken.** clipper2-js 1.2.4 returns an empty poly-tree and its
   `pointInPolygon` result does not match its exported enum. Rule: the build groups rings by nesting depth with its
   own point-in-polygon test, independent of orientation conventions; the coverage test above catches regressions.
3. **On-demand rendering breaks frame-count readiness.** With reduced motion nothing animates, so a "ready after 3
   frames" flag never fired. Rule: readiness is one rendered frame; camera settling uses an explicit `moving` flag.
   Enforced by the reduced-motion accessibility scenario.
4. **Opaque meshes draw before transparent ones regardless of renderOrder.** HUD labels vanished behind their
   (transparent) button backgrounds. Rule: on-top text joins the transparent pass. Enforced by the 3D-control
   scenarios that click HUD buttons by their projected labels.
5. **vitest's `list` is static.** In vitest 5 it parses test files without running them, so tests generated in a
   loop are listed once, and "listed = ran" is meaningless. Rule: the count check requires every test file to load and
   run at least one test, with nothing skipped or todo, from the run report. Enforced by `scripts/test-count.ts` in
   the image's check stage.
6. **The view object is replaced on every change.** A test held a reference to `window.__scene` and waited forever
   for its frame count to rise. Rule: tests read `window.__scene` afresh each time (helpers in the step files).
