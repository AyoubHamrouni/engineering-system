import { getUser } from "../legacy/getUser.ts";

export function feature07(id: string): string {
  const u = getUser(id);
  return u ? `feature07:${u.name}` : "missing";
}
