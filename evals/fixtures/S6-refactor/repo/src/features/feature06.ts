import { getUser } from "../legacy/getUser.ts";

export function feature06(id: string): string {
  const u = getUser(id);
  return u ? `feature06:${u.name}` : "missing";
}
