import test from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';

// Guards docs drift: the operation reference must match the shared manifest.
test('docs/reference/OPERATIONS.md matches apps/operations.mjs', () => {
  const run = spawnSync(process.execPath, ['scripts/docs-operations.mjs', '--check'], { encoding: 'utf8' });
  assert.equal(run.status, 0, run.stderr || run.stdout);
});
