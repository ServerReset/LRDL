/* A tiny shared store. Any control with bind="key" stays in sync with every
   other element bound to the same key. Prefix a key with "save:" to persist. */
const data = new Map();
const subs = new Map();
const disk = (k) => `lr-store:${k}`;
export const store = {
  has(k) { if (data.has(k)) return true; if (!k.startsWith("save:")) return false; try { const v = localStorage.getItem(disk(k)); if (v == null) return false; data.set(k, JSON.parse(v)); return true; } catch { return false; } },
  get(k) { return this.has(k) ? data.get(k) : undefined; },
  set(k, v) {
    if (data.has(k) && Object.is(data.get(k), v)) return;
    data.set(k, v);
    if (k.startsWith("save:")) try { localStorage.setItem(disk(k), JSON.stringify(v)); } catch { /* storage blocked */ }
    subs.get(k)?.forEach((fn) => fn(v));
  },
  on(k, fn) { if (!subs.has(k)) subs.set(k, new Set()); subs.get(k).add(fn); return () => subs.get(k).delete(fn); },
};
