// Types for the values eslint.config.js exports to scripts/lint-baseline.ts (the config itself is plain JavaScript).
import type { Linter } from 'eslint';

/** Options for no-magic-numbers shared by strict files and the baseline script. */
export declare const MAGIC_NUMBERS: Linter.RuleEntry extends unknown ? Record<string, unknown> : never;
/** Presentational files held to the magic-number baseline. */
export declare const BASELINE_FILES: string[];
declare const config: Linter.Config[];
export default config;
