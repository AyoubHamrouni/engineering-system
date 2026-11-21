import { getUser } from "../legacy/getUser.ts";

export function feature04(id: string): string {
  const u = getUser(id);
  if (u === null) return "none";
  return `feature04:${u.name}`;
}
