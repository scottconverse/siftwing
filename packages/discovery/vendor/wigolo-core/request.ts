import { AsyncLocalStorage } from 'node:async_hooks';
const context = new AsyncLocalStorage<any>();
export function withSearchRequest<T>(request: any, signal: AbortSignal, fn: () => Promise<T>) {
  const state={ request, signal, requests: 0 };
  return context.run(state,async()=>Object.assign(await fn() as any,{requestCount:state.requests}));
}
export async function searchRequest(input: any, init: any = {}) {
  const ctx = context.getStore();
  if (!ctx) throw new Error('SEARCH_REQUEST_CONTEXT_REQUIRED');
  ctx.signal.throwIfAborted();
  if (++ctx.requests > 16) throw Object.assign(new Error('Search engine request budget exhausted'), { code: 'SEARCH_REQUEST_BUDGET' });
  return ctx.request(input, { ...init, signal: init.signal ? AbortSignal.any([ctx.signal, init.signal]) : ctx.signal });
}
