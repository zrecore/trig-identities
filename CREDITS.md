# Credits

Each dependency was added after reading its license. Versions are pinned exactly in `package.json`.

## Content

- The hexagon mnemonic for trigonometric identities is a long-standing classroom device. The presentation here was
  inspired by a short explainer from math.with.dana; all narration, visuals and code in this repository are
  original.

## Fonts (bundled as glyph outlines in `src/generated/glyphs.json`, and as web fonts for the page)

| Font                                                      | Use                                 | License                   |
| --------------------------------------------------------- | ----------------------------------- | ------------------------- |
| STIX Two Text (`@fontsource/stix-two-text`)               | 3D math (function names, θ, digits) | SIL Open Font License 1.1 |
| Inter (`@fontsource/inter`, `@fontsource-variable/inter`) | 3D captions and controls; page text | SIL Open Font License 1.1 |
| JetBrains Mono (`@fontsource/jetbrains-mono`)             | Chapter tag                         | SIL Open Font License 1.1 |

## Runtime libraries

| Package                               | License    |
| ------------------------------------- | ---------- |
| react, react-dom                      | MIT        |
| three                                 | MIT        |
| @react-three/fiber, @react-three/drei | MIT        |
| @react-spectrum/s2                    | Apache-2.0 |
| zustand                               | MIT        |

## Build and test tools

| Package                                                                                           | License                    |
| ------------------------------------------------------------------------------------------------- | -------------------------- |
| vite, @vitejs/plugin-react, unplugin-parcel-macros                                                | MIT                        |
| @react-aria/optimize-locales-plugin                                                               | Apache-2.0                 |
| typescript                                                                                        | Apache-2.0                 |
| vitest, fast-check                                                                                | MIT                        |
| @playwright/test                                                                                  | Apache-2.0                 |
| playwright-bdd                                                                                    | MIT                        |
| @axe-core/playwright                                                                              | MPL-2.0                    |
| eslint, @eslint/js, typescript-eslint, eslint-plugin-react-hooks, eslint-plugin-jsx-a11y, globals | MIT                        |
| eslint-plugin-jsdoc                                                                               | BSD-3-Clause               |
| prettier                                                                                          | MIT                        |
| fontkit (glyph extraction at build time)                                                          | MIT                        |
| clipper2-js (glyph outline union at build time)                                                   | Boost Software License 1.0 |
| @webgpu/types, @types/*                                                                           | BSD-3-Clause / MIT         |

## Container images

| Image                       | License                                                 |
| --------------------------- | ------------------------------------------------------- |
| node (slim)                 | MIT (Node.js); Debian packages under their own licenses |
| nginxinc/nginx-unprivileged | BSD-2-Clause (nginx)                                    |
