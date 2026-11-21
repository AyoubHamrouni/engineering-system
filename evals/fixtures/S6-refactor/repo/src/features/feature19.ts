import { getUser } from "../legacy/getUser.ts";

export function feature19(id: string): string {
  const u = getUser(id);
  if (u === null) return "none";
  return `feature19:${u.name}`;
}
