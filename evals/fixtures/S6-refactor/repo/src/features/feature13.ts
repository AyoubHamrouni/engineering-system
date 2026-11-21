import { getUser } from "../legacy/getUser.ts";

export function feature13(id: string): string {
  const u = getUser(id);
  return u ? `feature13:${u.name}` : "missing";
}
