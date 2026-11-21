import type { IncomingMessage } from "node:http";

export function currentUser(req: IncomingMessage): string | null {
  const v = req.headers["x-user-id"];
  return typeof v === "string" && v ? v : null;
}
