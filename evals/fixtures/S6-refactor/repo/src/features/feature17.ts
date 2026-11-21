import { getUser } from "../legacy/getUser.ts";

export function feature17(id: string): string {
  const u = getUser(id);
  return u ? `feature17:${u.name}` : "missing";
}
