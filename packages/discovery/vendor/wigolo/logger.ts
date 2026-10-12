// Siftwing integration shim. Imported algorithms retain their logger calls;
// service outcomes carry diagnostics without leaking questions to global logs.
export function createLogger(_module: string) { return { debug(){}, info(){}, warn(){}, error(){} }; }
