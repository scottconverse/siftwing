import { test } from 'node:test';
import assert from 'node:assert/strict';
import { resolveHardwareProfile, preflightGpuOperation } from '../packages/hardware/index.ts';
const GiB = 1024 ** 3;
function observation(vendor, name, memory) { return { platform: 'win32', logicalCores: 32, ramBytes: 128 * GiB, gpus: [{ id: 'gpu-0', vendor, name, usableMemoryBytes: memory, freeMemoryBytes: null, memorySource: 'driver-reported' }], runtimes: [] }; }

test('hardware profiles use reported usable capacity and never treat model names or system RAM as GPU verification', () => {
  const low = resolveHardwareProfile(observation('amd', 'AMD Radeon 8060S', 64 * GiB));
  assert.equal(low.detectedProfile, 'generic'); assert.equal(low.effectiveProfile, 'generic');
  assert.ok(low.warnings.some(warning => warning.code === 'GPU_MEMORY_BELOW_PROFILE_MINIMUM'));
  const sufficient = resolveHardwareProfile(observation('amd', 'AMD Radeon 8060S', 96 * GiB));
  assert.equal(sufficient.detectedProfile, 'strix-halo-128'); assert.equal(sufficient.gpuPathVerified, false);
  assert.equal(sufficient.limits.contextTokens, 65536); assert.equal(sufficient.limits.cpuOcrWorkers, 16);
  const unknown = resolveHardwareProfile(observation('amd', 'AMD Radeon 8060S', null));
  assert.equal(unknown.detectedProfile, 'generic'); assert.ok(unknown.warnings.some(w => w.code === 'GPU_MEMORY_UNKNOWN'));
});

test('explicit profile override changes effective policy but cannot fabricate detected GPU capacity or verification', () => {
  const receipt = resolveHardwareProfile(observation('amd', 'AMD Radeon 8060S', 64 * GiB), { profile: 'strix-halo-128', residentOcr: true });
  assert.equal(receipt.detectedProfile, 'generic'); assert.equal(receipt.effectiveProfile, 'strix-halo-128');
  assert.equal(receipt.observation.gpus[0].usableMemoryBytes, 64 * GiB); assert.equal(receipt.gpuPathVerified, false);
  const preflight = preflightGpuOperation({ hardwareReceipt: receipt, gpuId: 'gpu-0', purpose: 'ocr', freeMemoryBytes: 10 * GiB, residentModels: [{ modelId: 'research', weightsBytes: 45 * GiB, kvCacheBytes: 8 * GiB }], requestedModel: { modelId: 'ocr', weightsBytes: 10 * GiB, kvCacheBytes: 2 * GiB } });
  assert.equal(preflight.allowed, false); assert.equal(preflight.decision, 'does_not_fit');
});

test('GPU OCR residency requires the Strix profile, explicit opt-in and estimated fit with measured free memory', () => {
  const residentModels = [{ modelId: 'research', weightsBytes: 32 * GiB, kvCacheBytes: 8 * GiB }];
  const requestedModel = { modelId: 'ocr', weightsBytes: 10 * GiB, kvCacheBytes: 2 * GiB };
  const base = observation('amd', 'AMD Radeon 8060S', 96 * GiB);
  const enabled = resolveHardwareProfile(base, { residentOcr: true });
  const checked = preflightGpuOperation({ hardwareReceipt: enabled, gpuId: 'gpu-0', purpose: 'ocr', residentModels, requestedModel, freeMemoryBytes: 56 * GiB });
  assert.equal(checked.allowed, true); assert.equal(checked.basis, 'estimated'); assert.equal(checked.headroomBytes, 16 * GiB);
  const disabled = resolveHardwareProfile(base);
  assert.equal(preflightGpuOperation({ hardwareReceipt: disabled, gpuId: 'gpu-0', purpose: 'ocr', residentModels, requestedModel, freeMemoryBytes: 56 * GiB }).allowed, false);
  const nvidia = resolveHardwareProfile(observation('nvidia', 'NVIDIA RTX 5070 Ti', 16 * GiB));
  assert.equal(nvidia.detectedProfile, 'nvidia-16gb'); assert.equal(nvidia.limits.maxResidentGpuModels, 1);
  assert.equal(preflightGpuOperation({ hardwareReceipt: nvidia, gpuId: 'gpu-0', purpose: 'ocr', residentModels: [{ modelId: 'research', weightsBytes: 8 * GiB, kvCacheBytes: 1 * GiB }], requestedModel: { modelId: 'ocr', weightsBytes: 2 * GiB, kvCacheBytes: 1 * GiB }, freeMemoryBytes: 7 * GiB }).decision, 'explicit_swap_required');
});

test('unknown free memory and invalid settings cannot silently authorize a GPU load', () => {
  const receipt = resolveHardwareProfile(observation('nvidia', 'NVIDIA RTX 5070 Ti', 16 * GiB));
  const result = preflightGpuOperation({ hardwareReceipt: receipt, gpuId: 'gpu-0', purpose: 'inference', residentModels: [], requestedModel: { modelId: 'research', weightsBytes: 8 * GiB, kvCacheBytes: 1 * GiB } });
  assert.equal(result.allowed, false); assert.equal(result.decision, 'unknown');
  assert.throws(() => resolveHardwareProfile(receipt.observation, { profile: 'invented' }), /profile/i);
  assert.throws(() => resolveHardwareProfile(receipt.observation, { residentOcr: 'true' }), /resident/i);
  assert.throws(() => resolveHardwareProfile(receipt.observation, { cpuOcrWorkers: -1 }), /workers/i);
});
