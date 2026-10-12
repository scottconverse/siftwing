// Siftwing integration shim: service envelopes carry extraction diagnostics.
export function createLogger(_module: string) { return { debug(){}, info(){}, warn(){}, error(){} }; }
