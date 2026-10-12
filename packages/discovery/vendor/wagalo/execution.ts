import { AsyncLocalStorage } from "node:async_hooks";
import { randomUUID } from "node:crypto";

type Execution = { id: string; signal: AbortSignal; deadline: number };
const current = new AsyncLocalStorage<Execution>();
export function execution() { return current.getStore(); }
export function checkCancelled() { current.getStore()?.signal.throwIfAborted(); }
function abortable<T>(promise: Promise<T>, signal: AbortSignal): Promise<T> {
  return new Promise((resolve, reject) => {
    const abort = () => reject(signal.reason);
    signal.addEventListener("abort", abort, { once: true });
    promise.then(value => { signal.removeEventListener("abort", abort); resolve(value); }, error => { signal.removeEventListener("abort", abort); reject(error); });
    if (signal.aborted) abort();
  });
}
export function operationSignal(signal?: AbortSignal): AbortSignal | undefined {
  const inherited = current.getStore()?.signal;
  return signal && inherited ? AbortSignal.any([signal, inherited]) : signal ?? inherited;
}
export async function runOperation<T>(run: () => Promise<T>, options: { id?: string; signal?: AbortSignal; timeoutMs?: number; detached?: boolean } = {}): Promise<T> {
  const parent = options.detached ? undefined : execution();
  const deadline = Math.min(Date.now() + (options.timeoutMs ?? 180_000), parent?.deadline ?? Infinity);
  const ctrl = new AbortController();
  const signals = [ctrl.signal, ...[options.signal, parent?.signal].filter((v): v is AbortSignal => Boolean(v))];
  const signal = AbortSignal.any(signals);
  const timer = setTimeout(() => ctrl.abort(Object.assign(new Error("Operation deadline exceeded"), { code: "TIMEOUT" })), Math.max(0, deadline - Date.now()));
  try {
    signal.throwIfAborted();
    return await abortable(current.run({ id: options.id ?? randomUUID(), signal, deadline }, async () => {
      const result = await run();
      signal.throwIfAborted();
      return result;
    }), signal);
  } finally { clearTimeout(timer); }
}
let browsers = 0;
export function reserveBrowser(): () => void {
  checkCancelled();
  if (browsers >= 4) throw Object.assign(new Error("Four browser sessions are already active; close a session or retry"), { code: "BROWSER_CAPACITY" });
  browsers++;
  let released = false;
  return () => { if (!released) { browsers--; released = true; } };
}
export function browserCount() { return browsers; }
