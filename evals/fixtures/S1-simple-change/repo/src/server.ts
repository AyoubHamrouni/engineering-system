import http from "node:http";
import { route } from "./router.ts";
import { log } from "./logger.ts";

export function startServer(port: number) {
  const s = http.createServer(route);
  s.listen(port, () => log(`listening on ${port}`));
  return s;
}
