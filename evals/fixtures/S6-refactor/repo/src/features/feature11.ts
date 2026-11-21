import { getUser } from "../legacy/getUser.ts";

export function feature11(id: string): string {
  const u = getUser(id);
  if (u === null) return "none";
  return `feature11:${u.name}`;
}
