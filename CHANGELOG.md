# Changelog

All notable changes are recorded here. Versions follow [Semantic Versioning 2.0.0](https://semver.org/spec/v2.0.0.html);
`VERSION` is the single source of the version.

## Unreleased

### Added

- MIT license.
- Lesson in seven chapters (set up, reciprocals, quotients, products, Pythagorean, exam use, quick test) on a 3D
  hexagon rendered with React Three Fiber on WebGPU only (no WebGL fallback), with looping step animations that
  render only while they move, and a pause control.
- Playground: tap corners to combine them with × ÷ + − (sticky operator); exact exponent-lattice engine with rule
  explanations, off-hexagon ghost results, sums with like terms and Pythagorean collapses, conjugate forms
  (1 + sin θ = cos² θ / (1 − sin θ)), build-and-check with counterexamples, undo/redo, shareable links.
- Exact unit-circle values at multiples of 15° shown alongside decimals, from exact arithmetic in Q(√2, √3).
- Triangle picture-in-picture: the right triangles behind the hexagon at θ, with the identity's sides and corners
  highlighted; Pythagorean triangles fill on the hexagon with ² badges.
- 3D text and math as glyph geometry (superscripts, fractions, radicals), labels facing the camera.
- Accessible DOM mirror (React Spectrum 2) for every 3D control and on-canvas text, live announcements, keyboard
  camera, reduced motion, WebGPU-required screen listing all 27 identities.
- Docker build/serve stages, host-run headless Playwright BDD tests, unit and property tests, frame-rate scenarios
  with GPU timing, privacy scan, single health check.
