import { getUser } from "../legacy/getUser.ts";

export function feature20(id: string): string {
  const u = getUser(id);
  return u ? `feature20:${u.name}` : "missing";
}
