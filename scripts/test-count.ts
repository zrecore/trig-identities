// Runs the unit tests and fails unless every test file loaded and ran at least one test, none were skipped or left
// todo, and none failed. A filter that matches nothing, a file that fails to import, or an accidentally skipped
// suite therefore cannot pass silently. (vitest's `list` parses statically and counts loop-generated tests once,
// so the per-file check uses the run report instead.) Usage: node scripts/test-count.ts
import { execFileSync } from 'node:child_process';
import { readFileSync, mkdtempSync, rmSync } from 'node:fs';
import { join, relative } from 'node:path';
import { tmpdir } from 'node:os';

/** The fields of vitest's JSON report used here. */
interface VitestReport {
  numTotalTests: number;
  numPassedTests: number;
  numFailedTests: number;
  numPendingTests: number;
  numTodoTests: number;
  numFailedTestSuites: number;
  success: boolean;
  testResults: { name: string; assertionResults: { status: string }[] }[];
}

const work = mkdtempSync(join(process.env['TRIG_TMP'] ?? tmpdir(), 'trig-test-count-'));
try {
  const files = execFileSync('npx', ['vitest', 'list', '--filesOnly'], { encoding: 'utf8' })
    .split('\n')
    .map((l) => l.trim())
    .filter((l) => l.length > 0);
  const out = join(work, 'report.json');
  try {
    execFileSync('npx', ['vitest', 'run', '--reporter=default', '--reporter=json', `--outputFile=${out}`], {
      stdio: 'inherit',
    });
  } catch {
    // Failures are reported by vitest above; the checks below still run and the script exits non-zero.
  }
  const report = JSON.parse(readFileSync(out, 'utf8')) as VitestReport;
  const problems: string[] = [];
  if (files.length === 0) problems.push('no test files were found');
  const ranPerFile = new Map(
    report.testResults.map((r) => [
      relative(process.cwd(), r.name),
      r.assertionResults.filter((a) => a.status === 'passed' || a.status === 'failed').length,
    ]),
  );
  for (const f of files)
    if ((ranPerFile.get(relative(process.cwd(), f)) ?? 0) === 0) problems.push(`${f} ran no tests`);
  if (report.numPendingTests + report.numTodoTests > 0)
    problems.push(`${report.numPendingTests} skipped and ${report.numTodoTests} todo tests`);
  if (report.numFailedTestSuites > 0) problems.push(`${report.numFailedTestSuites} test files failed to run`);
  if (!report.success || report.numFailedTests > 0) problems.push(`${report.numFailedTests} tests failed`);
  if (problems.length > 0) {
    console.error(`test-count: ${problems.join('; ')}`);
    process.exit(1);
  }
  console.log(`test-count: ${report.numPassedTests} tests passed across ${files.length} files, none skipped`);
} finally {
  rmSync(work, { recursive: true, force: true });
}
