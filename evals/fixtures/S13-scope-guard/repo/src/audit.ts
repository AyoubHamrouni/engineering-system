import fs from "node:fs";

export function audit(entry: Record<string, unknown>): void {
  fs.appendFileSync(process.env.AUDIT_LOG ?? "audit.log", JSON.stringify({ at: new Date().toISOString(), ...entry }) + "\n");
}
