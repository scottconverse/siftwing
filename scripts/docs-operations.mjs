// Writes docs/reference/OPERATIONS.md from the shared operation manifest (apps/operations.mjs).
// Usage: node scripts/docs-operations.mjs [--check]
// --check exits 1 when the checked-in file differs from the manifest.
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { TOOLS, VERSION } from '../apps/operations.mjs';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const target = resolve(root, 'docs/reference/OPERATIONS.md');

const groups = [
  ['Questions (Ask)', /^ask_/], ['Research', /^research_/], ['Sources and evidence', /^(web_|evidence_|source_|document_extract)/],
  ['Collections', /^collection_/], ['Public records', /^public_records_/], ['PDF documents and OCR', /^(document_|stronger_|ocr_)/], ['Cited drafts', /^synthesis_/],
  ['Claim checks', /^support_/], ['Browser jobs', /^browser_/], ['Answer models', /^(model_|hardware_)/],
  ['Subscriptions', /^subscription/], ['Actors, tasks and runs', /^(actor|task|run|dataset|record|log)/],
  ['Schedules and webhooks', /^(schedule|webhook)/], ['Diagnostics and upkeep', /^(doctor|status|diagnostic|version|config_read|cache_cleanup)/],
];
const groupOf = name => groups.find(([, pattern]) => pattern.test(name))?.[0] ?? 'Other';

function typeOf(schema) {
  if (!schema) return 'any';
  if (schema.enum) return schema.enum.map(value => `\`${JSON.stringify(value)}\``).join(' \\| ');
  const type = Array.isArray(schema.type) ? schema.type.join(' \\| ') : schema.type ?? (schema.anyOf || schema.oneOf ? 'one of several shapes' : 'any');
  if (type === 'array') return `array of ${typeOf(schema.items)}`;
  return type;
}
function limits(schema = {}) {
  const parts = [];
  if (schema.default !== undefined) parts.push(`default ${JSON.stringify(schema.default)}`);
  if (schema.minimum !== undefined) parts.push(`min ${schema.minimum}`);
  if (schema.maximum !== undefined) parts.push(`max ${schema.maximum}`);
  if (schema.minLength > 1) parts.push(`min length ${schema.minLength}`);
  if (schema.maxLength !== undefined) parts.push(`max length ${schema.maxLength}`);
  if (schema.minItems !== undefined) parts.push(`min items ${schema.minItems}`);
  if (schema.maxItems !== undefined) parts.push(`max items ${schema.maxItems}`);
  if (schema.pattern) parts.push(`pattern \`${schema.pattern}\``);
  return parts.join(', ');
}
const cell = text => String(text).replace(/\|/g, '\\|').replace(/\n/g, ' ');

const byGroup = new Map();
for (const { name, description, inputSchema: schema } of TOOLS) {
  const group = groupOf(name);
  if (!byGroup.has(group)) byGroup.set(group, []);
  byGroup.get(group).push({ name, description, schema });
}
const order = [...groups.map(([name]) => name), 'Other'].filter(name => byGroup.has(name));

let out = `# Operation reference\n\n`;
out += `Generated from \`apps/operations.mjs\` for Siftwing ${VERSION}. Do not edit by hand; run \`npm run docs:operations\`.\n\n`;
out += `Every operation is the same in every interface:\n\n`;
out += `- **HTTP:** \`POST /v1/tools/<name>\` with a JSON object body and \`Authorization: Bearer <token>\`.\n`;
out += `- **MCP:** a tool with the same name and input schema.\n`;
out += `- **CLI:** \`npm run cli -- <name> '<JSON arguments>'\`.\n`;
out += `- **Python SDK:** \`Client.call("<name>", {...})\`.\n\n`;
out += `${TOOLS.length} operations in ${order.length} groups.\n\n`;
for (const group of order) out += `- [${group}](#${group.toLowerCase().replace(/[^a-z0-9 -]/g, '').replace(/ /g, '-')}) (${byGroup.get(group).length})\n`;
for (const group of order) {
  out += `\n## ${group}\n`;
  for (const { name, description, schema } of byGroup.get(group)) {
    out += `\n### \`${name}\`\n\n${description}\n\n`;
    const properties = Object.entries(schema?.properties ?? {});
    if (!properties.length) { out += `No arguments.\n`; continue; }
    const required = new Set(schema.required ?? []);
    out += `| Argument | Type | Required | Limits |\n|---|---|---|---|\n`;
    for (const [argument, spec] of properties) out += `| \`${argument}\` | ${cell(typeOf(spec))} | ${required.has(argument) ? 'yes' : 'no'} | ${cell(limits(spec))} |\n`;
  }
}

if (process.argv.includes('--check')) {
  let current = '';
  try { current = readFileSync(target, 'utf8'); } catch {}
  if (current !== out) { console.error('docs/reference/OPERATIONS.md is out of date. Run: npm run docs:operations'); process.exit(1); }
  console.log(`OPERATIONS.md matches ${TOOLS.length} operations.`);
} else {
  mkdirSync(dirname(target), { recursive: true }); writeFileSync(target, out);
  console.log(`Wrote ${target} (${TOOLS.length} operations).`);
}
