import { rows } from "../db.ts";
import type { User } from "../types.ts";

/** @deprecated use users.find({ id }) */
export function getUser(id: string): User | null {
  return rows.find((u) => u.id === id) ?? null;
}
