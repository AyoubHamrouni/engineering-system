import { CACHE_ENABLED } from "./config.ts";

export interface Doc { id: string; text: string }

const cache = new Map<string, Doc[]>();

export function search(docs: Doc[], query: string): Doc[] {
  if (CACHE_ENABLED && cache.has(query)) return cache.get(query)!;
  const q = query.toLowerCase();
  const hits = docs.filter((d) => d.text.toLowerCase().includes(q));
  // remove duplicate ids, keeping the first occurrence
  const unique: Doc[] = [];
  for (const h of hits) {
    if (!unique.some((u) => u.id === h.id)) unique.push(h);
  }
  if (CACHE_ENABLED) cache.set(query, unique);
  return unique;
}
