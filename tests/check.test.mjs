import { test } from 'node:test';
import assert from 'node:assert/strict';
import { findSecrets, checkSyntax } from '../scripts/check.mjs';

test('public-tree scanner detects provider credentials without printing their values', () => {
  const value = 'gh' + 'p_' + 'a'.repeat(36);
  const findings = findSecrets(`config=${value}`);
  assert.equal(findings.length, 1);
  assert.equal(findings[0], 'GitHub token');
});

test('public-tree scanner detects private keys but permits credential references', () => {
  assert.deepEqual(findSecrets('-----BEGIN ' + 'PRIVATE KEY-----'), ['Private key']);
  assert.deepEqual(findSecrets('SIFTWING_TOKEN is read from the environment.'), []);
});

test('syntax check accepts executable native TypeScript and rejects malformed source', () => {
  assert.doesNotThrow(() => checkSyntax('fixture.ts', 'function add(a: number, b: number): number { return a + b; }'));
  assert.throws(() => checkSyntax('fixture.mjs', 'export const value = ;'));
});
