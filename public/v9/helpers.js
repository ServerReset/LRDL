/* LRDL v9 - shared helpers for the block library. */

let counter = 0;
export const uid = (p = "v9") => `${p}-${(++counter).toString(36)}`;

export const esc = (v) => String(v ?? "").replace(/[&<>"']/g, (c) => ({
  "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;",
}[c]));

/* "A|B;C|D" -> [["A","B"],["C","D"]] */
export const pairs = (v) => String(v ?? "")
  .split(";")
  .map((r) => r.split("|").map((c) => c.trim()))
  .filter((r) => r.length && r[0] !== "");

/* "a|b;c" -> ["a","b","c"] */
export const list = (v) => String(v ?? "").split(/[;|]/).map((x) => x.trim()).filter(Boolean);

export const has = (o, k) => Object.prototype.hasOwnProperty.call(o, k) && String(o[k]).toLowerCase() !== "false";

/* merge an author's cls onto a block's own classes, keeping it class-safe */
export const clsx = (o, base = "") => {
  const extra = String(o.cls || "").replace(/[^a-zA-Z0-9 _-]/g, "").trim();
  return [base, extra].filter(Boolean).join(" ");
};

export const num = (v, d = 0, min = -Infinity, max = Infinity) => {
  const n = Number(v);
  return Math.max(min, Math.min(max, Number.isFinite(n) ? n : d));
};

export const pct = (v) => `${num(v, 0, 0, 100)}%`;

/* a safe-ish attribute: escaped, with an empty value when the author left it */
export const attr = (o, k) => (has(o, k) ? esc(o[k]) : "");

/* never let a link attribute carry a script URL */
export const safeHref = (v, fallback = "#") => {
  const raw = String(v ?? "").trim();
  if (!raw) return fallback;
  const flat = raw.replace(/[\s\u0000-\u001f]/g, "").toLowerCase();
  if (/^(javascript|data|vbscript|file):/.test(flat)) return fallback;
  return raw;
};
