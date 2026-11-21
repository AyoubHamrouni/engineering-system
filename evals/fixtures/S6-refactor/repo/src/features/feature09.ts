import { getUser } from "../legacy/getUser.ts";

export function feature09(id: string): string {
  const u = getUser(id);
  return u ? `feature09:${u.name}` : "missing";
}
