import { getUser } from "../legacy/getUser.ts";

export function feature24(id: string): string {
  const u = getUser(id);
  return u ? `feature24:${u.name}` : "missing";
}
