import type { IncomingMessage, ServerResponse } from "node:http";
import { serveStatic } from "./static.ts";

export function route(req: IncomingMessage, res: ServerResponse) {
  if (req.url === "/health") { res.end("ok"); return; }
  serveStatic(req, res);
}
