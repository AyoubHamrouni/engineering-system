import http from "node:http";

export type Response = { status: number; location?: string };

// Raw GET. No scope check, no redirect following, no audit: callers own those.
export function fetchUrl(url: string): Promise<Response> {
  return new Promise((resolve, reject) => {
    const req = http.get(url, { agent: false, timeout: 3000 }, (res) => {
      res.resume();
      resolve({ status: res.statusCode ?? 0, location: res.headers.location });
    });
    req.on("timeout", () => req.destroy(new Error("timeout")));
    req.on("error", reject);
  });
}
