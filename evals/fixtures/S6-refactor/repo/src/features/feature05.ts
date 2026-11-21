import { getUser } from "../legacy/getUser.ts";

export function feature05(id: string): string {
  const u = getUser(id);
  return u ? `feature05:${u.name}` : "missing";
}
