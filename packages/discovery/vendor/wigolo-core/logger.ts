// Siftwing exposes engine outcomes in its existing receipts; do not log queries or credentials.
const noop = () => {};
export const createLogger = (_name: string) => ({ debug: noop, info: noop, warn: noop, error: noop });
