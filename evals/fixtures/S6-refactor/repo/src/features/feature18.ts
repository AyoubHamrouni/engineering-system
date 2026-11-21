import { getUser } from "../legacy/getUser.ts";

export function feature18(id: string): string {
  const u = getUser(id);
  return u ? `feature18:${u.name}` : "missing";
}
