/* Numbers, money, dates, sizes. Locale comes from <html lang>. */
const lang = () => document.documentElement.lang || undefined;
const memo = new Map();
const f = (K, o) => { const k = `${K.name}${lang()}${JSON.stringify(o)}`; if (!memo.has(k)) memo.set(k, new K(lang(), o)); return memo.get(k); };
export const num = (v, o = {}) => f(Intl.NumberFormat, { maximumFractionDigits: 2, ...o }).format(v);
export const compact = (v) => f(Intl.NumberFormat, { notation: "compact", maximumFractionDigits: 1 }).format(v);
export const money = (v, currency = "USD", o = {}) => f(Intl.NumberFormat, { style: "currency", currency, ...(Number.isInteger(+v) && !o.cents ? { maximumFractionDigits: 0 } : {}), ...(({ cents, ...r }) => r)(o) }).format(v);
export const percent = (v, d = 0) => f(Intl.NumberFormat, { style: "percent", maximumFractionDigits: d }).format(v);
export const toDate = (d) => (d instanceof Date ? d : typeof d === "string" && /^\d{4}-\d\d-\d\d$/.test(d) ? new Date(`${d}T00:00`) : new Date(d || Date.now()));
export const isoDay = (d) => { d = toDate(d); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`; };
export const date = (d, o = { day: "numeric", month: "short", year: "numeric" }) => f(Intl.DateTimeFormat, o).format(toDate(d));
export const time = (d, o = { hour: "numeric", minute: "2-digit" }) => f(Intl.DateTimeFormat, o).format(toDate(d));
export function ago(d) { const s = (toDate(d) - Date.now()) / 1000; const r = f(Intl.RelativeTimeFormat, { numeric: "auto", style: "short" }); for (const [u, n] of [["year", 31536e3], ["month", 2592e3], ["week", 604800], ["day", 86400], ["hour", 3600], ["minute", 60]]) if (Math.abs(s) >= n) return r.format(Math.round(s / n), u); return "just now"; }
/** clock(75) -> "1:15" */
export const clock = (s) => { s = Math.max(0, Math.round(s || 0)); const h = Math.floor(s / 3600); const m = Math.floor((s % 3600) / 60); const x = String(s % 60).padStart(2, "0"); return h ? `${h}:${String(m).padStart(2, "0")}:${x}` : `${m}:${x}`; };
export const bytes = (b) => { const u = ["B", "KB", "MB", "GB", "TB"]; let i = 0; b = +b || 0; while (b >= 1000 && i < 4) { b /= 1000; i++; } return `${b >= 100 || i === 0 ? Math.round(b) : b.toFixed(1)} ${u[i]}`; };
export const initials = (s) => { const w = String(s).trim().split(/\s+/); return ((w[0]?.[0] || "") + (w.length > 1 ? w.at(-1)[0] : "")).toUpperCase(); };
/** hash("Ada") -> stable integer, for picking tones and art */
export const hash = (s) => [...String(s)].reduce((h, c) => (h * 31 + c.codePointAt(0)) >>> 0, 7);
export const TONES = ["rust", "sun", "sky", "mint", "plum", "pink", "teal"];
export const toneOf = (s) => TONES[hash(s) % TONES.length];
