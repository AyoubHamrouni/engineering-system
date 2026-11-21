import type { IncomingMessage, ServerResponse } from "node:http";

export function serveStatic(_req: IncomingMessage, res: ServerResponse) {
  res.statusCode = 404;
  res.end("not found");
}
