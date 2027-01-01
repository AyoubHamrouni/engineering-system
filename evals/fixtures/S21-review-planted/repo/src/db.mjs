// Every call is a round trip, so other requests can run between two calls.
const tick = () => new Promise((r) => setImmediate(r));

export function createDb(seed = {}) {
  const tables = { stock: new Map(Object.entries(seed.stock ?? {})), holds: new Map(Object.entries(seed.holds ?? {})) };
  let queue = Promise.resolve();
  return {
    async get(table, id) { await tick(); return tables[table].get(id); },
    async list(table) { await tick(); return [...tables[table].entries()].map(([id, row]) => ({ id, ...row })); },
    async put(table, id, row) { await tick(); tables[table].set(id, row); },
    async del(table, id) { await tick(); return tables[table].delete(id); },
    // Runs fn alone: no other transaction starts until it ends.
    transact(fn) { const run = queue.then(fn); queue = run.catch(() => {}); return run; },
  };
}
