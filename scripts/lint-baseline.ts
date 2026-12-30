// Locked, shrinking baseline for magic numbers in the presentational 3D components (eslint.config.js BASELINE_FILES).
// Logic modules are held to no-magic-numbers at error level; these files may keep their current count of literal
// layout offsets and mesh resolutions, but never more. When a file's count drops, the baseline is lowered with
// --update, and it can never be raised by this script.
// Usage: node scripts/lint-baseline.ts [--update]
import { readFileSync, writeFileSync } from 'node:fs';
import { ESLint } from 'eslint';
import { BASELINE_FILES, MAGIC_NUMBERS } from '../eslint.config.js';

/** Where the per-file counts are recorded. */
const BASELINE = 'config/lint-baseline.json';

const eslint = new ESLint({ overrideConfig: { rules: { 'no-magic-numbers': ['error', MAGIC_NUMBERS] } } });
const results = await eslint.lintFiles(BASELINE_FILES);
const counts: Record<string, number> = {};
for (const r of results) {
  const file = r.filePath.slice(r.filePath.indexOf('src/'));
  counts[file] = r.messages.filter((m) => m.ruleId === 'no-magic-numbers').length;
}

const recorded = JSON.parse(readFileSync(BASELINE, 'utf8')) as Record<string, number>;
const grew = Object.entries(counts).filter(([f, n]) => n > (recorded[f] ?? 0));
const shrank = Object.entries(counts).filter(([f, n]) => n < (recorded[f] ?? 0));

if (process.argv.includes('--update')) {
  const lowered = { ...recorded };
  for (const [f, n] of shrank) lowered[f] = n;
  writeFileSync(BASELINE, JSON.stringify(lowered, null, 2) + '\n');
  console.log(`lint-baseline: lowered ${shrank.length} file(s)`);
}
if (grew.length > 0) {
  for (const [f, n] of grew)
    console.error(
      `lint-baseline: ${f} has ${n} magic numbers, baseline ${recorded[f] ?? 0}; move new values to src/config`,
    );
  process.exit(1);
}
const total = Object.values(counts).reduce((a, b) => a + b, 0);
console.log(
  `lint-baseline: ${total} presentational literals, none above the baseline${shrank.length ? ` (${shrank.length} file(s) can be lowered with --update)` : ''}`,
);
