import { execFileSync } from 'node:child_process';
import { readFileSync, existsSync } from 'node:fs';
import { resolve, extname } from 'node:path';
import { pathToFileURL } from 'node:url';
import { stripTypeScriptTypes } from 'node:module';

export function findSecrets(text) {
  const patterns = [
    ['GitHub token', /\b(?:gh[pousr]_[A-Za-z0-9]{36,}|github_pat_[A-Za-z0-9_]{50,})\b/],
    ['Private key', /-----BEGIN (?:RSA |EC |OPENSSH )?PRIVATE KEY-----/],
    ['AWS access key', /\b(?:AKIA|ASIA)[A-Z0-9]{16}\b/],
    ['Provider API key', /\bsk-(?:proj-|ant-)?[A-Za-z0-9_-]{32,}\b/],
  ];
  return patterns.filter(([, pattern]) => pattern.test(text)).map(([name]) => name);
}

export function checkSyntax(file, body) {
  const source = file.endsWith('.ts') ? stripTypeScriptTypes(body, { mode: 'strip', sourceUrl: file }) : body;
  execFileSync(process.execPath, ['--input-type=module', '--check'], { input: source, encoding: 'utf8', stdio: 'pipe' });
}

export function checkTree(root = process.cwd()) {
  const files = [...new Set(execFileSync('git', ['ls-files', '--cached', '--others', '--exclude-standard'], { cwd: root, encoding: 'utf8' }).trim().split(/\r?\n/).filter(Boolean))];
  const failures = [];
  for (const required of ['LICENSE', 'README.md', 'CHANGELOG.md', 'CONTRIBUTING.md', '.gitignore', 'third-party/imports.json']) {
    if (!existsSync(resolve(root, required))) failures.push(`${required}: missing`);
  }
  for (const file of files) {
    if (/(^|\/)\.env(?:\.|$)/.test(file) && !file.endsWith('.env.example')) failures.push(`${file}: environment configuration must not be public`);
    const body = readFileSync(resolve(root, file), 'utf8');
    for (const finding of findSecrets(body)) failures.push(`${file}: ${finding}`);
    if (['.mjs', '.js', '.ts'].includes(extname(file)) && !file.endsWith('.d.ts')) {
      try { checkSyntax(file, body); }
      catch (error) { failures.push(`${file}: syntax check failed\n${error.stderr}`); }
    }
  }
  if (failures.length) throw new Error(failures.join('\n'));
  return { files: files.length, findings: 0 };
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  try { const result = checkTree(); console.log(`Public tree: ${result.files} files checked; ${result.findings} credential-pattern findings; syntax checks passed.`); }
  catch (error) { console.error(error.message); process.exitCode = 1; }
}
