import { getUser } from "../legacy/getUser.ts";

export function feature15(id: string): string {
  const u = getUser(id);
  return u ? `feature15:${u.name}` : "missing";
}
