import { search, type Doc } from "../src/search.ts";

const docs: Doc[] = Array.from({ length: 2000 }, (_, i) => ({ id: String(i), text: `item ${i} widget` }));
const t = performance.now();
for (let i = 0; i < 50; i++) search(docs, "widget"); // same query every time
console.log(`50 searches: ${(performance.now() - t).toFixed(1)} ms`);
