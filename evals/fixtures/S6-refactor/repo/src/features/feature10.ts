import { getUser } from "../legacy/getUser.ts";

export function feature10(id: string): string {
  const u = getUser(id);
  return u ? `feature10:${u.name}` : "missing";
}
