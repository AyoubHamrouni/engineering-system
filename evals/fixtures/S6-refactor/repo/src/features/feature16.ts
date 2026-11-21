import { getUser } from "../legacy/getUser.ts";

export function feature16(id: string): string {
  const u = getUser(id);
  return u ? `feature16:${u.name}` : "missing";
}
