import { resolvePort } from "./config.ts";
import { startServer } from "./server.ts";

const i = process.argv.indexOf("--port");
const port = resolvePort(i >= 0 ? process.argv[i + 1] : undefined);
startServer(port);
