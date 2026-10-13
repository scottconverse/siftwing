import { openSync, closeSync, fstatSync, lstatSync, readSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { parse as parseToml } from '@iarna/toml';
import { z } from 'zod';

const MAX_BYTES = 64 * 1024;
const hardwareSchema = z.object({
  profile: z.enum(['generic', 'strix-halo-128', 'nvidia-16gb']).optional(),
  model_class: z.string().min(1).max(200).refine(value => value.trim().length > 0 && !/[\x00-\x1f\x7f]/.test(value)).optional(),
  context_tokens: z.number().int().min(1).max(131072).optional(),
  cpu_ocr_workers: z.number().int().positive().max(Number.MAX_SAFE_INTEGER).optional(),
  stronger_engine: z.enum(['none', 'paddle', 'chandra']).optional(),
  resident_ocr: z.boolean().optional(),
}).strict();
const policySchema = z.object({
  hardware: hardwareSchema.optional(),
  discovery: z.object({
    disabled_engines: z.array(z.enum(['duckduckgo', 'mojeek', 'wikipedia'])).max(3).optional(),
    engine_order: z.array(z.enum(['duckduckgo', 'mojeek', 'wikipedia'])).min(1).max(3)
      .refine(value => new Set(value).size === value.length).optional(),
  }).strict().optional(),
}).strict();
const names = {
  profile: 'profile', model_class: 'modelClass', context_tokens: 'contextTokens',
  cpu_ocr_workers: 'cpuOcrWorkers', stronger_engine: 'strongerEngine', resident_ocr: 'residentOcr',
};

function failure(code) {
  const messages = {
    CONFIG_READ_FAILED: 'Siftwing configuration must be a readable regular file.',
    CONFIG_TOO_LARGE: 'Siftwing configuration exceeds the 64 KiB limit.',
    CONFIG_INVALID: 'Siftwing configuration contains invalid TOML or unsupported settings.',
  };
  return Object.assign(new Error(messages[code]), { code });
}

function snapshot(supplied, present, bytes, hardwareOverrides = {}, discoveryEngineOrder = [], discoveryDisabledEngines = []) {
  return {
    hardwareOverrides, discoveryEngineOrder, discoveryDisabledEngines,
    receipt: {
      supplied, present, configured: Object.keys(hardwareOverrides).length > 0 || discoveryEngineOrder.length > 0 || discoveryDisabledEngines.length > 0,
      configHash: bytes === null ? null : createHash('sha256').update(bytes).digest('hex'),
      bytes: bytes?.length ?? 0,
      hardwareOverrides: { ...hardwareOverrides }, discoveryEngineOrder: [...discoveryEngineOrder], discoveryDisabledEngines: [...discoveryDisabledEngines],
    },
  };
}

/** Reads only the supplied file. No hardware probing, defaults, writes, or directory discovery. */
export function loadSiftwingConfig({ path, required = false } = {}) {
  if (typeof required !== 'boolean' || (path !== undefined && (typeof path !== 'string' || !path.trim()))) throw failure('CONFIG_READ_FAILED');
  if (path === undefined) {
    if (required) throw failure('CONFIG_READ_FAILED');
    return snapshot(false, false, null);
  }
  let fd;
  let bytes;
  try {
    if (!lstatSync(path).isFile()) throw failure('CONFIG_READ_FAILED');
    fd = openSync(path, 'r');
    const stat = fstatSync(fd);
    if (!stat.isFile()) throw failure('CONFIG_READ_FAILED');
    if (stat.size > MAX_BYTES) throw failure('CONFIG_TOO_LARGE');
    const buffer = Buffer.alloc(MAX_BYTES + 1);
    let size = 0;
    while (size < buffer.length) {
      const read = readSync(fd, buffer, size, buffer.length - size, null);
      if (read === 0) break;
      size += read;
    }
    if (size > MAX_BYTES) throw failure('CONFIG_TOO_LARGE');
    bytes = buffer.subarray(0, size);
  } catch (error) {
    if (error.code === 'ENOENT' && !required) return snapshot(true, false, null);
    if (['CONFIG_READ_FAILED', 'CONFIG_TOO_LARGE'].includes(error.code)) throw error;
    throw failure('CONFIG_READ_FAILED');
  } finally {
    if (fd !== undefined) closeSync(fd);
  }
  let policy;
  try {
    const raw = new TextDecoder('utf-8', { fatal: true }).decode(bytes);
    // Adapted from Wigolo src/cli/tui/config-writer-toml.ts, writeTomlConfig,
    // pinned da59eee72ee5e6c6a79a290e9c0f6d3720588711 (AGPL-3.0-only):
    // reuse its @iarna/toml parser and blank-input guard; omit all write/discovery behavior.
    let existing = {};
    if (raw.trim().length > 0) existing = parseToml(raw);
    policy = policySchema.parse(existing);
  } catch {
    // Parser/Zod diagnostics can contain source values. Public errors deliberately omit them.
    throw failure('CONFIG_INVALID');
  }
  const hardwareOverrides = Object.fromEntries(Object.entries(policy.hardware ?? {}).map(([key, value]) => [names[key], value]));
  return snapshot(true, true, bytes, hardwareOverrides, policy.discovery?.engine_order ?? [], policy.discovery?.disabled_engines ?? []);
}
