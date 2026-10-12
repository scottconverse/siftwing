// Adapted from Wigolo src/daemon/rest/limits.ts, da59eee72ee5e6c6a79a290e9c0f6d3720588711.
// AGPL-3.0-only. Release ONLY when the handler promise settles.
export class ConcurrencySlots {
  private inFlight = 0;
  private cap: number;
  constructor(cap: number) { this.cap = cap; }
  tryAcquire(): boolean { if (this.inFlight >= this.cap) return false; this.inFlight++; return true; }
  release(): void { if (this.inFlight > 0) this.inFlight--; }
  get active(): number { return this.inFlight; }
}
