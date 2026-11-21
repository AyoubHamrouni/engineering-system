import { getUser } from "../legacy/getUser.ts";

export function feature12(id: string): string {
  const u = getUser(id);
  return u ? `feature12:${u.name}` : "missing";
}
