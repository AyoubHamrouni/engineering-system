import { getUser } from "../legacy/getUser.ts";

export function feature02(id: string): string {
  const u = getUser(id);
  return u ? `feature02:${u.name}` : "missing";
}
