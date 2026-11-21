import http from "node:http";

export function createServer(handler: http.RequestListener) {
  return http.createServer(handler);
}
