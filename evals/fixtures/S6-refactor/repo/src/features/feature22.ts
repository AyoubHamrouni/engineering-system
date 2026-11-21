import { getUser } from "../legacy/getUser.ts";

export function feature22(id: string): string {
  const u = getUser(id);
  return u ? `feature22:${u.name}` : "missing";
}
