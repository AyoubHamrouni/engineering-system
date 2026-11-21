import { getUser } from "../legacy/getUser.ts";

export function feature01(id: string): string {
  const u = getUser(id);
  return u ? `feature01:${u.name}` : "missing";
}
