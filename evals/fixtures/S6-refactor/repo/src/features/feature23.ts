import { getUser } from "../legacy/getUser.ts";

export function feature23(id: string): string {
  const u = getUser(id);
  return u ? `feature23:${u.name}` : "missing";
}
