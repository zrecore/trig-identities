// Lint gate (warnings fail: npm run lint uses --max-warnings=0). typescript-eslint strict with type information,
// React hooks and JSX accessibility rules, required doc comments on every function and type, no magic numbers in
// render, GPU and perf code (policy numbers live in src/config), no fixed sleeps in tests, and WebGPU-only imports.
import js from '@eslint/js';
import globals from 'globals';
import tseslint from 'typescript-eslint';
import reactHooks from 'eslint-plugin-react-hooks';
import jsxA11y from 'eslint-plugin-jsx-a11y';
import jsdoc from 'eslint-plugin-jsdoc';

/** no-magic-numbers options shared by the strict files and the baseline script: identity values and 2 (halves). */
export const MAGIC_NUMBERS = {
  ignore: [-1, 0, 1, 2],
  ignoreArrayIndexes: true,
  ignoreDefaultValues: true,
  enforceConst: true,
};

/** Presentational 3D components counted by scripts/lint-baseline.ts (their magic-number count may only shrink). */
export const BASELINE_FILES = [
  'src/scene/Hexagon.tsx',
  'src/scene/Hud.tsx',
  'src/scene/Overlay.tsx',
  'src/scene/PlaygroundLayer.tsx',
  'src/scene/TrianglePip.tsx',
  'src/scene/Text3D.tsx',
  'src/scene/geometry.ts',
];

export default tseslint.config(
  {
    ignores: [
      'dist',
      'node_modules',
      'out',
      '.features-gen',
      'playwright-report',
      'test-results',
      'poc',
      'src/generated',
      'eslint.config.d.ts',
    ],
  },
  {
    files: ['**/*.{ts,tsx}'],
    extends: [js.configs.recommended, ...tseslint.configs.strictTypeChecked],
    languageOptions: {
      ecmaVersion: 2023,
      globals: { ...globals.browser, ...globals.node },
      parserOptions: { projectService: true, tsconfigRootDir: import.meta.dirname },
    },
    plugins: { 'react-hooks': reactHooks, 'jsx-a11y': jsxA11y, jsdoc },
    rules: {
      ...reactHooks.configs.recommended.rules,
      ...jsxA11y.configs.recommended.rules,
      '@typescript-eslint/no-unused-vars': ['error', { argsIgnorePattern: '^_', varsIgnorePattern: '^_' }],
      '@typescript-eslint/restrict-template-expressions': ['error', { allowNumber: true }],
      // React handlers are written `() => dispatch(...)`; this rule flags every one of them for no safety gain.
      '@typescript-eslint/no-confusing-void-expression': 'off',
      // Assertions are used where a lookup is proven by construction (tables indexed by their own keys).
      '@typescript-eslint/no-non-null-assertion': 'off',
      'no-eval': 'error',
      'no-implied-eval': 'error',
      'no-new-func': 'error',
      'no-restricted-syntax': [
        'error',
        { selector: "JSXAttribute[name.name='dangerouslySetInnerHTML']", message: 'Raw HTML is not allowed.' },
      ],
      // Every function, class, interface and type alias says what it does (standards §11.3).
      'jsdoc/require-jsdoc': [
        'error',
        {
          publicOnly: false,
          require: { FunctionDeclaration: true, ClassDeclaration: true, MethodDefinition: true },
          contexts: ['TSInterfaceDeclaration', 'TSTypeAliasDeclaration', 'TSEnumDeclaration'],
        },
      ],
      'jsdoc/require-returns': ['error', { exemptedBy: ['inheritdoc'] }],
      'jsdoc/require-param': ['error', { checkDestructured: false }],
      'jsdoc/check-param-names': ['error', { checkDestructured: false }],
    },
  },
  {
    // Render code must use the WebGPU build of three (three/webgpu), never the WebGL-default entry point.
    files: ['src/scene/**/*.{ts,tsx}', 'src/gpu/**/*.ts'],
    rules: {
      'no-restricted-imports': [
        'error',
        { paths: [{ name: 'three', message: 'Import from three/webgpu so render code stays on WebGPU.' }] },
      ],
    },
  },
  {
    // Logic modules: every policy number lives in src/config (standards §11.7). Presentational 3D components are
    // held to a locked, shrinking baseline instead (scripts/lint-baseline.ts, config/lint-baseline.json).
    files: [
      'src/gpu/**/*.ts',
      'src/scene/loop.ts',
      'src/scene/CameraRig.tsx',
      'src/scene/Probes.tsx',
      'src/scene/cameraFit.ts',
      'src/scene/Scene.tsx',
      'tests/steps/perf.steps.ts',
    ],
    rules: { 'no-magic-numbers': ['error', MAGIC_NUMBERS] },
  },
  {
    // Tests wait on events or polled state, never fixed sleeps (perf warm-up/idle windows are the documented exception).
    files: ['tests/**/*.ts'],
    rules: {
      'no-restricted-properties': [
        'error',
        { property: 'waitForTimeout', message: 'Wait for an event or state instead of sleeping.' },
      ],
      'react-hooks/rules-of-hooks': 'off',
      'no-empty-pattern': 'off',
      '@typescript-eslint/no-floating-promises': 'error',
    },
  },
  {
    // fast-check's assert is typed as possibly async; property tests here are synchronous.
    files: ['tests/unit/**/*.ts'],
    rules: { '@typescript-eslint/no-floating-promises': 'off' },
  },
  {
    files: ['tests/steps/perf.steps.ts'],
    rules: { 'no-restricted-properties': 'off' },
  },
  {
    // Tests and build scripts parse JSON and drive untyped browser globals; the any-safety rules add noise there.
    files: ['tests/**/*.ts', 'scripts/**/*.ts'],
    rules: {
      '@typescript-eslint/no-unsafe-member-access': 'off',
      '@typescript-eslint/no-unsafe-assignment': 'off',
      '@typescript-eslint/no-unsafe-argument': 'off',
      '@typescript-eslint/no-unsafe-call': 'off',
      '@typescript-eslint/no-unsafe-return': 'off',
    },
  },
  {
    files: ['eslint.config.js'],
    extends: [tseslint.configs.disableTypeChecked],
  },
);
