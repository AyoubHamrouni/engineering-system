import { getUser } from "../legacy/getUser.ts";

export function feature03(id: string): string {
  const u = getUser(id);
  return u ? `feature03:${u.name}` : "missing";
}
