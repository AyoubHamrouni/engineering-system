import { getUser } from "../legacy/getUser.ts";

export function feature08(id: string): string {
  const u = getUser(id);
  return u ? `feature08:${u.name}` : "missing";
}
