import { rows } from "./db.ts";
import type { User } from "./types.ts";

export const users = {
  find(q: { id: string }): User | undefined {
    return rows.find((u) => u.id === q.id);
  },
};
