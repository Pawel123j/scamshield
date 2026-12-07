import { spawnSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';

const output = resolve(process.argv[2] ?? 'holdout-results.json');
const run = spawnSync(process.execPath, ['node_modules/vitest/vitest.mjs', 'run', 'tests/holdout.test.ts'], {
  stdio: 'inherit',
  env: { ...process.env, SCAM_HOLDOUT_OUTPUT: output },
});
if (run.error) throw run.error;
if (run.signal) throw new Error(`Evaluation interrupted by ${run.signal}`);
const report = JSON.parse(readFileSync(output, 'utf8'));
console.log(`Held-out synthetic set: ${report.total} messages (${report.scams} scam, ${report.legit} legit); NOT real-world accuracy.`);
console.log(`Missed scams (scored low): ${report.missedScams}/${report.scams}`);
console.log(`False alarms (legit scored medium/high): ${report.falseAlarms}/${report.legit}`);
console.log(`Strict band agreement (scam=high, legit=low): ${report.strictMatches}/${report.total}`);
console.table(report.bands);
for (const item of report.errors) {
  console.log(`${item.missedScam ? 'MISSED' : 'FALSE ALARM'} ${item.id} [${item.type}] ${item.actual}/${item.score}: ${item.text}`);
}
console.log(`Full report: ${output}`);
process.exitCode = run.status ?? 1;
