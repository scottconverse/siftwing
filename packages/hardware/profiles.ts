const GiB = 1024 ** 3;
const profiles = ['generic', 'strix-halo-128', 'nvidia-16gb'];
const bytes = (value: any) => Number.isSafeInteger(value) && value >= 0;
export function preflightModelLoad({hardwareReceipt=null,modelId,weightsBytes,runtimeOverheadBytes,kvCacheBytes,availableRamBytes,availableVirtualBytes,reserveBytes=8*GiB}: any) {
  if (!modelId || !bytes(reserveBytes) || reserveBytes < 8*GiB) throw new Error('Model ID and at least 8 GiB reserve are required');
  const receipt: any = {modelId,hardware:hardwareReceipt,weightsBytes,weightsBasis:'measured_file_lower_bound',runtimeOverheadBytes,kvCacheBytes,reserveBytes,availableRamBytes,availableVirtualBytes,allowed:false,decision:'unknown',estimatesAreMeasurements:false,autoLoad:false,autoUnload:false,autoSwap:false,checkedAt:new Date().toISOString()};
  if (![weightsBytes,runtimeOverheadBytes,kvCacheBytes,availableRamBytes,availableVirtualBytes].every(bytes)) return {...receipt,reason:'Measured available RAM/virtual memory and explicit estimated runtime overhead/context KV are required.'};
  const estimatedRequiredBytes=weightsBytes+runtimeOverheadBytes+kvCacheBytes;
  if (!bytes(estimatedRequiredBytes+reserveBytes)) throw new Error('Model memory estimate exceeds safe integer bounds');
  const allowed=estimatedRequiredBytes+reserveBytes<=Math.min(availableRamBytes,availableVirtualBytes);
  return {...receipt,estimatedRequiredBytes,allowed,decision:allowed?'fits':'does_not_fit',reason:allowed?'Estimated allocation leaves the required reserve.':'Estimated allocation plus reserve exceeds measured available RAM or virtual memory.'};
}

export function resolveHardwareProfile(observation: any, overrides: any = {}) {
  if (!observation || !Array.isArray(observation.gpus)) throw new Error('Hardware observation requires gpus');
  const fields = ['profile', 'residentOcr', 'cpuOcrWorkers', 'contextTokens', 'modelClass', 'strongerEngine'];
  for (const key of Object.keys(overrides)) if (!fields.includes(key)) throw new Error(`Unknown hardware override: ${key}`);
  if (overrides.profile !== undefined && !profiles.includes(overrides.profile)) throw new Error('Invalid hardware profile');
  if (overrides.residentOcr !== undefined && typeof overrides.residentOcr !== 'boolean') throw new Error('residentOcr must be boolean');
  const cores = Math.max(1, Math.floor(observation.logicalCores || 1));
  if (overrides.cpuOcrWorkers !== undefined && (!Number.isSafeInteger(overrides.cpuOcrWorkers) || overrides.cpuOcrWorkers < 1 || overrides.cpuOcrWorkers > cores)) throw new Error('Invalid CPU OCR workers');
  if (overrides.contextTokens !== undefined && (!Number.isSafeInteger(overrides.contextTokens) || overrides.contextTokens < 1 || overrides.contextTokens > 131072)) throw new Error('Invalid context tokens');
  if (overrides.modelClass !== undefined && (typeof overrides.modelClass !== 'string' || !overrides.modelClass.trim() || overrides.modelClass.length > 200)) throw new Error('Invalid model class');
  if (overrides.strongerEngine !== undefined && !['none', 'paddle', 'chandra'].includes(overrides.strongerEngine)) throw new Error('Invalid stronger engine');
  let detectedProfile = 'generic';
  const warnings: any[] = [];
  for (const gpu of observation.gpus) {
    const capacity = bytes(gpu.usableMemoryBytes) ? gpu.usableMemoryBytes : null;
    if (capacity === null) warnings.push({ code: 'GPU_MEMORY_UNKNOWN', gpuId: gpu.id, message: 'GPU usable memory is unknown; system RAM is not a substitute.' });
    if (gpu.vendor === 'amd' && /8060S/i.test(gpu.name)) {
      if (capacity !== null && capacity >= 96 * GiB) detectedProfile = 'strix-halo-128';
      else if (capacity !== null) warnings.push({ code: 'GPU_MEMORY_BELOW_PROFILE_MINIMUM', gpuId: gpu.id, message: 'The Strix profile requires at least 96 GiB GPU usable memory. Inspect VGM/GTT configuration manually; Siftwing does not change it.' });
    }
    if (detectedProfile !== 'strix-halo-128' && gpu.vendor === 'nvidia' && capacity !== null && capacity >= 12 * GiB && capacity <= 24 * GiB) detectedProfile = 'nvidia-16gb';
  }
  const effectiveProfile = overrides.profile ?? detectedProfile;
  const residentOcrEligible = effectiveProfile === 'strix-halo-128' && overrides.residentOcr === true;
  if (overrides.residentOcr && !residentOcrEligible) warnings.push({ code: 'RESIDENT_OCR_POLICY_DENIED', message: 'Resident GPU OCR is available only under the explicit Strix policy.' });
  const defaults: any = {
    generic: { contextTokens: 8192, modelClass: '3–4B or configured endpoint', backendCandidate: 'unknown' },
    'strix-halo-128': { contextTokens: 65536, modelClass: '30–40B MoE, 6–8 bit', backendCandidate: 'Vulkan' },
    'nvidia-16gb': { contextTokens: 16384, modelClass: '7–14B dense, 4–6 bit', backendCandidate: 'CUDA' },
  };
  return { detectedProfile, effectiveProfile, profileSource: overrides.profile ? 'explicit_override' : 'detected', observation: structuredClone(observation), overrides: structuredClone(overrides), warnings, createdAt: new Date().toISOString(), gpuPathVerified: false, pathVerification: 'not_verified', limits: { ...defaults[effectiveProfile], contextTokens: overrides.contextTokens ?? defaults[effectiveProfile].contextTokens, modelClass: overrides.modelClass ?? defaults[effectiveProfile].modelClass, cpuOcrWorkers: overrides.cpuOcrWorkers ?? Math.max(1, Math.floor(cores / 2)), maxResidentGpuModels: residentOcrEligible ? 2 : 1, residentOcrRequested: overrides.residentOcr === true, residentOcrEligible, strongerEngine: overrides.strongerEngine ?? 'none', gpuConcurrency: 1, autoLoad: false, autoUnload: false, autoSwap: false } };
}

export function preflightGpuOperation({ hardwareReceipt, gpuId, purpose = 'inference', residentModels = [], requestedModel, freeMemoryBytes }: any) {
  if (!hardwareReceipt?.limits || !requestedModel?.modelId || !Array.isArray(residentModels) || !['inference', 'ocr', 'synthesis'].includes(purpose)) throw new Error('Invalid GPU preflight');
  const gpu = !gpuId || gpuId === 'local-gpu' ? hardwareReceipt.observation.gpus[0] : hardwareReceipt.observation.gpus.find((item: any) => item.id === gpuId);
  const models = [...residentModels.filter((model: any) => model.modelId !== requestedModel.modelId), requestedModel];
  if (new Set(models.map((model: any) => model.modelId)).size !== models.length) throw new Error('Duplicate resident model IDs');
  const capacity = bytes(gpu?.usableMemoryBytes) ? gpu.usableMemoryBytes : null;
  const free = bytes(freeMemoryBytes) ? freeMemoryBytes : bytes(gpu?.freeMemoryBytes) ? gpu.freeMemoryBytes : null;
  const headroomBytes = purpose === 'ocr' && hardwareReceipt.limits.residentOcrEligible && models.length > 1 ? 16 * GiB : 0;
  const receipt: any = { detectedProfile: hardwareReceipt.detectedProfile, effectiveProfile: hardwareReceipt.effectiveProfile, gpuId: gpu?.id ?? gpuId ?? 'unknown', purpose, allowed: false, decision: 'unknown', basis: 'estimated', estimatesAreMeasurements: false, capacityBytes: capacity, freeMemoryBytes: free, headroomBytes, gpuPathVerified: false, autoLoad: false, autoUnload: false, autoSwap: false };
  if (models.length > hardwareReceipt.limits.maxResidentGpuModels) return { ...receipt, decision: 'explicit_swap_required', reason: 'Resident model policy requires an operator-controlled swap.' };
  if (purpose === 'ocr' && hardwareReceipt.effectiveProfile === 'generic') return { ...receipt, decision: 'policy_denied', reason: 'Generic profile uses CPU OCR.' };
  if (capacity === null || free === null || models.some((model: any) => !bytes(model.weightsBytes) || !bytes(model.kvCacheBytes))) return { ...receipt, reason: 'Capacity, measured free memory, weights or context KV estimate is unavailable.' };
  const totalEstimatedBytes = models.reduce((sum: number, model: any) => sum + model.weightsBytes + model.kvCacheBytes, 0);
  const incrementalBytes = residentModels.some((model: any) => model.modelId === requestedModel.modelId) ? 0 : requestedModel.weightsBytes + requestedModel.kvCacheBytes;
  if (!bytes(totalEstimatedBytes) || !bytes(incrementalBytes)) throw new Error('GPU memory estimate exceeds safe integer bounds');
  const allowed = totalEstimatedBytes + headroomBytes <= capacity && incrementalBytes + headroomBytes <= free;
  return { ...receipt, totalEstimatedBytes, incrementalBytes, allowed, decision: allowed ? 'fits' : 'does_not_fit', reason: allowed ? 'Estimated weights and context KV fit reported capacity and measured free memory.' : 'Estimated weights, context KV and reserved headroom exceed available capacity.' };
}
