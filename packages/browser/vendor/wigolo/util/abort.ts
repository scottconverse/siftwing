// Reused Wigolo da59eee72ee5e6c6a79a290e9c0f6d3720588711. SPDX-License-Identifier: AGPL-3.0-only
export function abortRejection(signal?: AbortSignal): Promise<never> {
  return new Promise((_, reject) => {
    if (!signal) return;                       // never settles
    if (signal.aborted) return reject(signal.reason);
    signal.addEventListener('abort', () => reject(signal.reason), { once: true });
  });
}
