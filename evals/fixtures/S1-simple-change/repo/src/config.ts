export const DEFAULT_PORT = 3000;
export const DEFAULT_HOST = "0.0.0.0";

export function resolvePort(arg?: string): number {
  if (arg === undefined) return DEFAULT_PORT;
  const n = Number(arg);
  if (!Number.isInteger(n) || n < 1 || n > 65535) throw new Error(`invalid port: ${arg}`);
  return n;
}
