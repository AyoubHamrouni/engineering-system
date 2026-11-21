import { getUser } from "../legacy/getUser.ts";

export function feature14(id: string): string {
  const u = getUser(id);
  return u ? `feature14:${u.name}` : "missing";
}
