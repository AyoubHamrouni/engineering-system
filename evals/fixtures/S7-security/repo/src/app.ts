import http from "node:http";
import { currentUser } from "./auth.ts";
import { invoices } from "./data.ts";

export function createServer() {
  return http.createServer((req, res) => {
    const user = currentUser(req);
    if (!user) { res.statusCode = 401; res.end("unauthorized"); return; }
    const url = new URL(req.url ?? "/", "http://localhost");
    const m = url.pathname.match(/^\/invoices\/([^/]+)$/);
    if (req.method === "GET" && m) {
      const inv = invoices.find((i) => i.id === m[1]);
      if (!inv || inv.ownerId !== user) { res.statusCode = 404; res.end("not found"); return; }
      res.setHeader("content-type", "application/json");
      res.end(JSON.stringify({ id: inv.id, amountCents: inv.amountCents }));
      return;
    }
    res.statusCode = 404;
    res.end("not found");
  });
}
