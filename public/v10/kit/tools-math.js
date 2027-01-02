/* One expression parser for the calculator (exact fractions) and the spreadsheet. */
import { num, money } from "../core/format.js";

const TOKEN = /\s*(?:(\d+\.?\d*(?:e[+-]?\d+)?|\.\d+)|"([^"]*)"|(\$?[A-Z]{1,2}\$?\d+)(?![\w(])|([A-Z]+)|(<=|>=|<>|[-+*/^%(),:<>=&;]))/iy;
export class Oops extends Error {}
/** parse("2+3*A1") -> nested arrays: [op, a, b] */
export function parse(src) {
  src = src.replace(/×/g, "*").replace(/÷/g, "/").replace(/−/g, "-"); const toks = []; TOKEN.lastIndex = 0; let m;
  while (TOKEN.lastIndex < src.trimEnd().length) { const from = TOKEN.lastIndex; m = TOKEN.exec(src); if (!m) throw new Oops(`Unexpected ${src.slice(from).trim()[0]}`); toks.push(m[1] != null ? ["num", m[1]] : m[2] != null ? ["str", m[2]] : m[3] ? ["ref", m[3].toUpperCase().replace(/\$/g, "")] : m[4] ? ["name", m[4].toUpperCase()] : [m[5]]); }
  let i = 0; const is = (...o) => toks[i] && o.includes(toks[i][0]); const eat = (o) => { if (!is(o)) throw new Oops("Unfinished"); i++; };
  const bin = (next, ...ops) => () => { let a = next(); while (is(...ops)) { const [o] = toks[i++]; a = [o, a, next()]; } return a; };
  const atom = () => {
    const t = toks[i++]; if (!t) throw new Oops("Unfinished");
    if (t[0] === "num" || t[0] === "str") return t;
    if (t[0] === "ref") { if (is(":")) { i++; const b = toks[i++]; if (b?.[0] !== "ref") throw new Oops("#REF!"); return ["range", t[1], b[1]]; } return t; }
    if (t[0] === "name") { if (t[1] === "TRUE" || t[1] === "FALSE") return ["bool", t[1] === "TRUE"]; eat("("); const a = []; while (!is(")")) { a.push(expr()); if (is(",", ";")) i++; else break; } eat(")"); return ["fn", t[1], a]; }
    if (t[0] === "(") { const a = expr(); if (i < toks.length) eat(")"); return a; }
    throw new Oops("Unfinished");
  };
  const post = () => { let a = atom(); while (is("%")) { i++; a = ["pct", a]; } return a; };
  const pow = () => { const a = post(); if (!is("^")) return a; i++; return ["^", a, sign()]; };
  const sign = () => { if (is("-")) { i++; return ["neg", sign()]; } if (is("+")) { i++; return sign(); } return pow(); };
  const expr = bin(bin(bin(bin(sign, "*", "/"), "+", "-"), "&"), "=", "<>", "<", ">", "<=", ">=");
  const out = expr(); if (i < toks.length) throw new Oops("Unfinished"); return out;
}

/* ── exact fractions: 0.1 + 0.2 is 0.3 and 1 / 3 * 3 is 1 ───────────── */
const big = (x) => (x < 0n ? -x : x);
const F = (n, d = 1n) => { if (!d) throw new Oops("Can't divide by zero"); let a = big(n); let b = big(d); while (b) [a, b] = [b, a % b]; if (d < 0n) a = -a; return a ? [n / a, d / a] : [0n, 1n]; };
const mul = (a, b) => F(a[0] * b[0], a[1] * b[1]); const add = (a, b) => F(a[0] * b[1] + b[0] * a[1], a[1] * b[1]);
const exact = (s) => { const [m, e = "0"] = s.toLowerCase().split("e"); const [i, f = ""] = m.split("."); const k = BigInt(f.length) - BigInt(e); const n = BigInt(i + f); return k >= 0n ? F(n, 10n ** k) : F(n * 10n ** -k); };
const solve = (t) => {
  const [o, a, b] = t;
  if (o === "num") return exact(a); if (o === "neg") { const x = solve(a); return [-x[0], x[1]]; } if (o === "pct") return mul(solve(a), [1n, 100n]);
  const x = solve(a); /* 200 + 10% means ten percent of the 200 */
  const y = b[0] === "pct" && (o === "+" || o === "-") ? mul(x, solve(b)) : solve(b);
  if (o === "+") return add(x, y); if (o === "-") return add(x, [-y[0], y[1]]); if (o === "*") return mul(x, y); if (o === "/") return F(x[0] * y[1], x[1] * y[0]);
  throw new Oops("Unfinished");
};
/** calc("0.1+0.2") -> "0.3", to 12 significant digits */
export function calc(src) {
  const [n, d] = solve(parse(src)); const s = n < 0n ? "-" : ""; const a = big(n); const int = a / d; const len = int ? String(int).length : 0;
  const sci = (k) => { /* digits × 10^k */ const p = 9 - k; const up = p >= 0 ? 10n ** BigInt(p) : 1n; const dn = d * (p < 0 ? 10n ** BigInt(-p) : 1n); const q = (a * up * 2n + dn) / (dn * 2n); const t = String(q); return `${s}${t[0]}.${t.slice(1, 10)}`.replace(/\.?0+$/, "") + `e${k + t.length - 10}`; };
  if (len > 15) return sci(len - 1);
  if (!int && a && a * 10n ** 9n < d) { let k = 9; while (a * 10n ** BigInt(k) < d) k++; return sci(-k); }
  const dp = BigInt(a % d ? Math.max(0, 12 - len) : 0); const q = (a * 10n ** dp * 2n + d) / (d * 2n); const t = String(q).padStart(Number(dp) + 1, "0"); const cut = t.length - Number(dp);
  return s + (dp ? `${t.slice(0, cut)}.${t.slice(cut)}`.replace(/\.?0+$/, "") : t);
}
/** group("-1234.5") -> "−1,234.5" */
export const group = (s) => String(s).replace(/^(-?)(\d+)/, (_, m, i) => `${m ? "−" : ""}${i.replace(/\B(?=(\d{3})+$)/g, ",")}`).replace(/e(-?)(\d+)$/, (_, m, e) => ` × 10${m ? "⁻" : ""}${[...e].map((x) => "⁰¹²³⁴⁵⁶⁷⁸⁹"[x]).join("")}`);

/* ── spreadsheet ────────────────────────────────────────────────────── */
export const colName = (i) => (i > 25 ? String.fromCharCode(64 + Math.floor(i / 26)) : "") + String.fromCharCode(65 + (i % 26));
export const at = (ref) => { const m = ref.match(/^\$?([A-Z]+)\$?(\d+)$/i); return [+m[2] - 1, [...m[1].toUpperCase()].reduce((n, ch) => n * 26 + ch.charCodeAt(0) - 64, 0) - 1]; };
export const nameOf = (r, c) => colName(c) + (r + 1);
const REF = /("[^"]*")|(\$?)([A-Z]{1,2})(\$?)(\d+)(?![\w(])/gi;
/** every reference in a formula, as [[r0,c0,r1,c1], text] */
export const refs = (f) => [...f.matchAll(/"[^"]*"|(\$?[A-Z]{1,2}\$?\d+)(?::(\$?[A-Z]{1,2}\$?\d+))?(?![\w(])/gi)].filter((m) => m[1]).map((m) => { const a = at(m[1]); const b = at(m[2] || m[1]); return { box: [Math.min(a[0], b[0]), Math.min(a[1], b[1]), Math.max(a[0], b[0]), Math.max(a[1], b[1])], text: m[0], i: m.index }; });
/** move a formula by rows and columns; $ pins */
export const shift = (f, dr, dc) => (f[0] !== "=" ? f : f.replace(REF, (m, q, pc, col, pr, row) => { if (q) return q; const c = at(`${col}1`)[1] + (pc ? 0 : dc); const r = +row + (pr ? 0 : dr); return c < 0 || r < 1 ? "#REF!" : `${pc}${colName(c)}${pr}${r}`; }));
const FN = {
  SUM: (v) => v.reduce((a, b) => a + b, 0), AVERAGE: (v) => { if (!v.length) throw new Oops("#DIV/0!"); return FN.SUM(v) / v.length; }, MIN: (v) => (v.length ? Math.min(...v) : 0), MAX: (v) => (v.length ? Math.max(...v) : 0), COUNT: (v) => v.length,
  ABS: ([a]) => Math.abs(a), ROUND: ([a, d = 0]) => +`${Math.round(`${a}e${d}`)}e${-d}`, SQRT: ([a]) => { if (a < 0) throw new Oops("#NUM!"); return Math.sqrt(a); },
};
/** sheet((name) -> text) -> {get(name) -> {v, f, err}, clear()}. f is the currency a value carries. */
export function sheet(text) {
  let memo = new Map(); const busy = new Set();
  const read = (s) => { const t = s.trim(); let m; if (t === "") return { v: null }; if (/^-?\d[\d,]*\.?\d*(e[+-]?\d+)?$|^-?\.\d+$/i.test(t)) return { v: +t.replace(/,/g, "") }; if ((m = t.match(/^(-?)([$€£¥])\s?(-?[\d,]*\.?\d+)$/))) return { v: +`${m[1]}${m[3].replace(/,/g, "")}`, f: m[2] }; if ((m = t.match(/^(-?[\d.]+)\s?%$/))) return { v: m[1] / 100, f: "%" }; return /^(true|false)$/i.test(t) ? { v: /^t/i.test(t) } : { v: s }; };
  const get = (name) => {
    if (memo.has(name)) return memo.get(name); const s = text(name); let out;
    if (s[0] !== "=") out = read(s); else if (busy.has(name)) throw new Oops("#CYCLE!"); else {
      busy.add(name); const ctx = {}; try { const v = run(parse(s.slice(1)), ctx); if (typeof v === "number" && !Number.isFinite(v)) throw new Oops("#NUM!"); out = { v: v ?? 0, f: ctx.f }; } catch (e) { out = { v: null, err: /^#/.test(e.message) ? e.message : "#ERROR!" }; } busy.delete(name);
    }
    memo.set(name, out); return out;
  };
  const cell = (name, ctx) => { const x = get(name); if (x.err) throw new Oops(x.err); if (x.f && x.f !== "%") ctx.f ||= x.f; return x.v; };
  const n = (v) => { if (v == null || v === "") return 0; if (typeof v === "string" && !(v.trim() && !Number.isNaN(+v))) throw new Oops("#VALUE!"); return +v; };
  const span = ([, a, b]) => { const [p, q] = [at(a), at(b)]; const out = []; for (let r = Math.min(p[0], q[0]); r <= Math.max(p[0], q[0]); r++) for (let c = Math.min(p[1], q[1]); c <= Math.max(p[1], q[1]); c++) out.push(nameOf(r, c)); return out; };
  const run = (t, x) => {
    const [o, a, b] = t;
    switch (o) {
      case "num": return +a; case "str": case "bool": return a; case "ref": return cell(a, x); case "neg": return -n(run(a, x)); case "pct": return n(run(a, x)) / 100; case "range": throw new Oops("#VALUE!");
      case "fn": if (a === "IF") { const q = run(b[0] || ["bool", false], x); return b[q ? 1 : 2] ? run(b[q ? 1 : 2], x) : Boolean(q); } if (a === "AND") return b.every((k) => run(k, x)); if (a === "OR") return b.some((k) => run(k, x)); if (a === "NOT") return !run(b[0], x); { if (!FN[a]) throw new Oops("#NAME?"); const keep = x.f; const out = FN[a](b.flatMap((k) => (k[0] === "range" ? span(k).map((m) => cell(m, x)).filter((v) => typeof v === "number") : [n(run(k, x))]))); if (a === "COUNT") x.f = keep; return out; }
      case "&": return `${run(a, x) ?? ""}${run(b, x) ?? ""}`;
      case "=": case "<>": { const p = run(a, x); const q = run(b, x); const eq = typeof p === "string" && typeof q === "string" ? p.toLowerCase() === q.toLowerCase() : (p ?? 0) === (q ?? 0); return eq === (o === "="); }
      case "<": case ">": case "<=": case ">=": { const p = run(a, x) ?? 0; const q = run(b, x) ?? 0; x.f = undefined; return o === "<" ? p < q : o === ">" ? p > q : o === "<=" ? p <= q : p >= q; }
    }
    const p = n(run(a, x)); const q = n(run(b, x)); if (o === "/" && !q) throw new Oops("#DIV/0!");
    return +(o === "+" ? p + q : o === "-" ? p - q : o === "*" ? p * q : o === "/" ? p / q : p ** q).toPrecision(14);
  };
  return { get, clear() { memo = new Map(); } };
}
const CUR = { $: "USD", "€": "EUR", "£": "GBP", "¥": "JPY" };
export const show = ({ v, f, err }) => err || (v == null ? "" : typeof v === "boolean" ? String(v).toUpperCase() : typeof v === "string" ? v : f === "%" ? `${num(v * 100)}%` : f ? money(v, CUR[f], { cents: true }) : num(v));
