import { getUser } from "../legacy/getUser.ts";

export function feature25(id: string): string {
  const u = getUser(id);
  return u ? `feature25:${u.name}` : "missing";
}
