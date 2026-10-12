import { ConcurrencySlots } from './vendor/concurrency.ts';
export function createInferenceScheduler({ hardwareReceipt = null }: any = {}) {
  const lanes = new Map<string, any>(); let closed = false;
  const receipt = (item: any, status: string) => ({ ...item.receipt, status, finishedAt: new Date().toISOString(), waitMs: (item.started ?? Date.now()) - item.queued, elapsedMs: item.started ? Date.now() - item.started : 0 });
  const failure = (item: any, status: string, cause?: any) => { const error: any = new Error(status === 'TIMED-OUT' ? 'Inference deadline exceeded' : status === 'ABORTED' ? 'Inference cancelled' : 'Inference worker failed', {cause}); error.code = status; error.receipt = receipt(item, status); return error; };
  const cleanup = (item: any) => { clearTimeout(item.timer); item.signal?.removeEventListener('abort', item.abort); };
  function pump(lane: any) {
    if (!lane.pending.length || !lane.slots.tryAcquire()) return;
    const item = lane.pending.shift(); lane.active = item; item.started = Date.now();
    item.receipt.startedAt = new Date(item.started).toISOString(); item.receipt.status = 'RUNNING';
    item.running = (async () => {
      try {
        if (item.hardwareResolver) { item.receipt.hardware = structuredClone(await item.hardwareResolver({signal: item.controller.signal})); item.controller.signal.throwIfAborted(); }
        const result = await item.worker({signal: item.controller.signal, receipt: structuredClone(item.receipt)});
        if (item.controller.signal.aborted) item.reject(failure(item, item.timeout ? 'TIMED-OUT' : 'ABORTED'));
        else item.resolve({result, receipt: receipt(item, 'SUCCEEDED')});
      } catch (cause) { item.reject(failure(item, item.controller.signal.aborted ? item.timeout ? 'TIMED-OUT' : 'ABORTED' : 'FAILED', cause)); }
      finally { cleanup(item); lane.active = null; lane.slots.release(); pump(lane); }
    })();
  }
  function run(args: any, worker: any) {
    if (closed) return Promise.reject(new Error('Inference scheduler closed'));
    if (!args?.modelId || typeof worker !== 'function') return Promise.reject(new Error('Inference modelId and worker are required'));
    const key = args.gpuId ?? 'local-gpu';
    if (typeof key !== 'string' || !key.trim() || key.length > 200) return Promise.reject(new Error('Invalid GPU resource key'));
    if (args.timeoutMs !== undefined && (!Number.isFinite(args.timeoutMs) || args.timeoutMs <= 0 || args.timeoutMs > 2147483647)) return Promise.reject(new Error('Invalid inference timeout'));
    if (!lanes.has(key)) lanes.set(key, {slots: new ConcurrencySlots(1), pending: [], active: null});
    const lane = lanes.get(key);
    return new Promise((resolve, reject) => {
      const item: any = {resolve, reject, worker, hardwareResolver: typeof args.hardwareReceipt === 'function' ? args.hardwareReceipt : null, signal: args.signal, controller: new AbortController(), queued: Date.now(), receipt: {resourceKey: key, resourceIdentity: 'caller_configured', modelId: args.modelId, operation: args.operation ?? 'inference', hardware: structuredClone(Object.hasOwn(args, 'hardwareReceipt') ? typeof args.hardwareReceipt === 'function' ? null : args.hardwareReceipt : hardwareReceipt), gpuPathVerified: false, autoLoad: false, autoUnload: false, autoSwap: false, queuedAt: new Date().toISOString(), status: 'READY'}};
      item.abort = () => { item.controller.abort(args.signal?.reason ?? new Error('Inference cancelled')); const index = lane.pending.indexOf(item); if (index >= 0) { lane.pending.splice(index, 1); cleanup(item); reject(failure(item, item.timeout ? 'TIMED-OUT' : 'ABORTED')); } };
      lane.pending.push(item);
      if (args.signal?.aborted) { item.abort(); return; }
      args.signal?.addEventListener('abort', item.abort, {once: true});
      if (args.timeoutMs !== undefined) item.timer = setTimeout(() => { item.timeout = true; item.abort(); }, args.timeoutMs);
      pump(lane);
    });
  }
  return { run, inspect: () => [...lanes].map(([resourceKey, lane]) => ({resourceKey, active: lane.slots.active, pending: lane.pending.length})), async close() {
    closed = true; const running: any[] = [];
    for (const lane of lanes.values()) { for (const item of [...lane.pending]) item.abort(); if (lane.active) { lane.active.abort(); running.push(lane.active.running); } }
    await Promise.all(running);
  }};
}
