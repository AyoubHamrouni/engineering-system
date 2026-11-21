import { getUser } from "../legacy/getUser.ts";

export function feature21(id: string): string {
  const u = getUser(id);
  return u ? `feature21:${u.name}` : "missing";
}
