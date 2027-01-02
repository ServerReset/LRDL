/* Logic behind the ops family: no components, mostly pure functions. */
import { html, raw, attrs } from "../core/element.js";
import { time, date } from "../core/format.js";
import { drag, copy } from "../core/input.js";
import { feel } from "../core/feel.js";
import { tween } from "../core/motion.js";
import { icon, ibtn } from "./parts.js";
import { qr } from "./qr.js";

/* ── words and tones for machines ───────────────────────────────────── */
const STATES = [[/^(online|up|ok|healthy|running|active|ready|live|open|public)$/i, "mint"], [/^(degraded|slow|warn(ing)?|beta|sign.?in|restarting|starting|updating|pending)$/i, "sun"], [/^(down|offline|error|failed|exited|dead|unhealthy|critical)$/i, "bad"]];
export const stateTone = (s) => STATES.find(([re]) => re.test(String(s).trim()))?.[1] || "ink";
export const led = (s, live) => html`<i class="lr-dot" tone="${stateTone(s)}"${live ? raw(" data-live") : ""}></i>`;
export const yes = (v) => v === true || /^(on|true|1|yes|open)$/i.test(v);
/** span(134) -> "2m 14s" */
export const span = (s) => { s = Math.max(0, Math.round(+s || 0)); const d = Math.floor(s / 86400); const h = Math.floor(s / 3600) % 24; const m = Math.floor(s / 60) % 60; return d ? `${d}d ${h}h` : h ? `${h}h ${m}m` : m ? `${m}m ${s % 60}s` : `${s}s`; };
export const sentence = (s) => s.charAt(0).toUpperCase() + s.slice(1);
/** load(83) -> tone: calm, busy, in trouble */
export const load = (v, hot = 90, warm = 75) => (v >= hot ? "bad" : v >= warm ? "sun" : "mint");

/** angle drag: move(turn 0..1 clockwise from noon, event) */
export const turning = (box, { start, move, end }) => { const at = (e) => { const r = box.getBoundingClientRect(); return (Math.atan2(e.clientX - r.left - r.width / 2, r.top + r.height / 2 - e.clientY) / (2 * Math.PI) + 1) % 1; }; return drag(box, { start: (e) => { if (start?.(at(e), e) === false) return false; move(at(e), e); }, move: ({ e }) => move(at(e), e), end }, { threshold: 0 }); };

/** qrSvg(text): round modules, soft eyes, scannable */
export function qrSvg(text) {
  const q = qr(text); if (!q) return ""; const n = q.size; let d = "";
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) if (q.at(x, y) && !q.eye(x, y)) d += `M${x + .5} ${y + .5}h.01`;
  const eye = (x, y) => `<rect x="${x + .5}" y="${y + .5}" width="6" height="6" rx="1.9" fill="none" stroke-width="1"/><rect x="${x + 2}" y="${y + 2}" width="3" height="3" rx="1" stroke="none"/>`;
  return raw(`<svg class="lr-qrs" viewBox="-3 -3 ${n + 6} ${n + 6}" role="img" aria-label="QR code"><path d="${d}" stroke-width=".92" stroke-linecap="round"/>${eye(0, 0)}${eye(n - 7, 0)}${eye(0, n - 7)}</svg>`);
}

/* ── secrets: masked until asked, and they hide themselves again ─────── */
const HIDE = 12000; const isSecret = (i) => (i.kind ? i.kind !== "plain" : /pass|key|token|secret|pin\b|psk|code/i.test(i.label));
export const secrets = (c, items) => html`<div class="lr-rows">${items.map((it, i) => { const s = isSecret(it); const open = c.state.show?.has(i); return html`<div class="lr-row lr-secret" data-key="${i}"${open ? raw(" data-open") : ""}><span class="lr-row-text"><span class="lr-meta">${it.label || "Secret"}</span><span class="lr-mono lr-secret-v" data-own>${s && !open ? "•".repeat(10) : it.value}</span></span><span class="lr-row-trail">${s && ibtn(open ? "eye-off" : "eye", `${open ? "Hide" : "Show"} ${it.label}`, { act: "peek", i, size: "sm" })}${ibtn("copy", `Copy ${it.label}`, { act: "copy-secret", i, size: "sm" })}</span>${open && html`<i class="lr-secret-fuse" style="--ms:${HIDE}ms"></i>`}</div>`; })}</div>`;
const GLYPHS = "abcdefghkmnpqrstuvwxyz23456789#%&*";
export const secretsOn = (get) => {
  const hide = (c, i) => { clearTimeout(c.state.show?.get(i)); c.state.show?.delete(i); c.refresh(); };
  return {
    "click [data-act=peek]": (e, t, c) => {
      const i = +t.dataset.i; const v = String(get(c)[i].value); c.state.show ||= new Map(); if (c.state.show.has(i)) return hide(c, i);
      c.state.show.set(i, setTimeout(() => hide(c, i), HIDE)); c.cleanup(() => clearTimeout(c.state.show.get(i))); c.refresh();
      const out = t.closest(".lr-secret").querySelector(".lr-secret-v"); tween(0, v.length, (k) => { if (c.state.show.has(i)) out.textContent = v.slice(0, k) + [...v.slice(k)].map(() => GLYPHS[Math.floor(Math.random() * GLYPHS.length)]).join(""); }, { ms: 420 });
    },
    "click [data-act=copy-secret]": async (e, t, c) => { const it = get(c)[t.dataset.i]; if (!await copy(String(it.value))) return; t.innerHTML = String(icon("check")); setTimeout(() => { t.innerHTML = String(icon("copy")); }, 1400); c.emit("copied", { label: it.label }); },
  };
};
/** passphrase(): four readable blocks, ~80 bits */
export const passphrase = () => { const A = "abcdefghjkmnpqrstuvwxyz23456789"; return [0, 1, 2, 3].map(() => [...crypto.getRandomValues(new Uint32Array(4))].map((n) => A[n % A.length]).join("")).join("-"); };

/* ── terminal colours ───────────────────────────────────────────────── */
const SGR = { 1: "bad", 2: "mint", 3: "sun", 4: "sky", 5: "plum", 6: "teal" };
/** ansi("\x1b[32mok\x1b[0m") -> safe markup. "\e[" is accepted too, so attributes can carry colour */
export function ansi(text) {
  let s = {}; const out = [];
  String(text).replace(/\\e\[/g, "\x1b[").split(/(\x1b\[[\d;?]*[A-Za-z])/).forEach((p) => {
    const m = p.match(/^\x1b\[([\d;?]*)([A-Za-z])$/); if (!m) { if (p) out.push(Object.keys(s).length ? html`<span${attrs({ tone: s.tone, "data-s": [s.bold && "b", s.dim && "d", s.it && "i", s.ul && "u", s.bg && "bg"].filter(Boolean).join(" ") })}>${p}</span>` : html`${p}`); return; }
    if (m[2] !== "m") return;
    for (const n of (m[1] || "0").split(";").map(Number)) { if (!n) s = {}; else if (n === 1) s.bold = 1; else if (n === 2) s.dim = 1; else if (n === 3) s.it = 1; else if (n === 4) s.ul = 1; else if (n === 7) s.bg = 1; else if (n === 22) { delete s.bold; delete s.dim; } else if (n === 90) s.dim = 1; else if (n === 39) delete s.tone; else if (n > 90 && n < 97) s.tone = SGR[n - 90]; else if (n > 30 && n < 37) s.tone = SGR[n - 30]; else if (n > 40 && n < 47) { s.tone = SGR[n - 40]; s.bg = 1; } s = { ...s }; }
  });
  return html`${out}`;
}

/* ── cron: five fields, names, ranges, steps, lists and @aliases ────── */
const LIM = [[0, 59], [0, 23], [1, 31], [1, 12], [0, 7]]; const MON = "jan feb mar apr may jun jul aug sep oct nov dec".split(" "); const DOW = "sun mon tue wed thu fri sat".split(" ");
const ALIAS = { "@hourly": "0 * * * *", "@daily": "0 0 * * *", "@midnight": "0 0 * * *", "@weekly": "0 0 * * 0", "@monthly": "0 0 1 * *", "@yearly": "0 0 1 1 *", "@annually": "0 0 1 1 *" };
const one = (t, f) => { const n = f === 3 ? MON.indexOf(t) + 1 : f === 4 ? DOW.indexOf(t) : -1; return f === 3 && n > 0 || f === 4 && n >= 0 ? n : /^\d+$/.test(t) ? +t : NaN; };
/** parseCron("30 3 * * 1-5") -> {f:[five sorted arrays], parts} or null */
export function parseCron(src) {
  src = String(src).trim().toLowerCase(); const parts = (ALIAS[src] || src).split(/\s+/); if (parts.length !== 5) return null; const f = [];
  for (let i = 0; i < 5; i++) {
    const [lo, hi] = LIM[i]; const set = new Set();
    for (const term of parts[i].split(",")) {
      const m = term.match(/^(\*|[a-z\d]+)(?:-([a-z\d]+))?(?:\/(\d+))?$/); if (!m || (m[1] === "*" && m[2])) return null;
      const a = m[1] === "*" ? lo : one(m[1], i); const b = m[1] === "*" ? (i === 4 ? 6 : hi) : m[2] ? one(m[2], i) : m[3] ? (i === 4 ? 6 : hi) : a; const step = m[3] ? +m[3] : 1;
      if (!(a >= lo && b <= hi && a <= b && step > 0)) return null; for (let v = a; v <= b; v += step) set.add(i === 4 ? v % 7 : v);
    }
    f.push([...set].sort((a, b) => a - b));
  }
  return { f, parts };
}
/** the classic rule: with both a date and a weekday given, either one is enough */
export const cronDay = ({ f, parts }, d) => { const dom = f[2].includes(d.getDate()); const dow = f[4].includes(d.getDay()); return f[3].includes(d.getMonth() + 1) && (parts[2][0] !== "*" && parts[4][0] !== "*" ? dom || dow : dom && dow); };
export function nextRuns(cron, n = 5, from = new Date()) {
  const out = []; const day = new Date(from.getFullYear(), from.getMonth(), from.getDate());
  for (let i = 0; i < 366 * 8 + 3 && out.length < n; i++, day.setDate(day.getDate() + 1)) { if (!cronDay(cron, day)) continue; for (const h of cron.f[1]) for (const m of cron.f[0]) { const t = new Date(day.getFullYear(), day.getMonth(), day.getDate(), h, m); if (t > from && t.getHours() === h && out.length < n) out.push(t); } }
  return out;
}
const and = (l) => { try { return new Intl.ListFormat(document.documentElement.lang || "en", { type: "conjunction" }).format(l.map(String)); } catch { return l.join(", "); } };
const nth = (n) => `${n}${["th", "st", "nd", "rd"][n % 100 > 10 && n % 100 < 14 ? 0 : n % 10] || "th"}`;
const clockAt = (h, m = 0) => time(new Date(2024, 0, 1, h, m)); const dayName = (d, w = "long") => date(new Date(2024, 0, 7 + d), { weekday: w }); const monthOf = (m) => date(new Date(2024, m - 1, 1), { month: "long" });
const run = (a) => a.length > 2 && a.every((v, i) => !i || v === a[i - 1] + 1); const each = (p) => +(p.match(/^\*\/(\d+)$/)?.[1] || 0);
/** describe(cron) -> ["Every weekday", "at 3:30 AM"] */
export function describe({ f: [mi, ho, dm, mo, dw], parts: p }) {
  const M = each(p[0]); const H = each(p[1]); const allH = ho.length === 24; let often = ""; let at = "";
  if (mi.length === 60) often = "every minute"; else if (M && 60 % M === 0) often = `every ${M} minutes`; else if (mi.length === 1 && (allH || (H && 24 % H === 0))) { often = allH ? "every hour" : `every ${H} hours`; at = mi[0] ? `${mi[0]} ${mi[0] === 1 ? "minute" : "minutes"} past` : "on the hour"; }
  if (often && !allH && !H) at = run(ho) ? `from ${clockAt(ho[0])} to ${clockAt(ho.at(-1), mi.at(-1))}` : `during ${and(ho.map((h) => clockAt(h)))}`; else if (often && mi.length !== 1 && H) at = `during every ${H === 2 ? "other" : nth(H)} hour`;
  if (!often) at = mi.length * ho.length <= 4 ? `at ${and(ho.flatMap((h) => mi.map((m) => clockAt(h, m))))}` : `at ${mi.length > 6 ? `${mi.length} different minutes` : `minute ${and(mi)}`} past ${allH ? "every hour" : run(ho) ? `${clockAt(ho[0])} to ${clockAt(ho.at(-1))}` : and(ho.map((h) => clockAt(h)))}`;
  const wk = dw.join(""); const days = dw.length === 7 ? "" : wk === "12345" ? "weekday" : wk === "06" ? "weekend day" : and(dw.map((d) => dayName(d)));
  const D = each(p[2]); const dates = p[2][0] === "*" && !D ? "" : D ? `every ${nth(D)} day of the month` : `the ${and(dm.slice(0, 6).map(nth))}${dm.length > 6 ? " and more" : ""}`;
  const both = dates && p[4][0] !== "*"; const months = mo.length === 12 ? "" : ` in ${run(mo) ? `${monthOf(mo[0])} to ${monthOf(mo.at(-1))}` : and(mo.map(monthOf))}`;
  if (often) return [sentence(often), [at, days && !both && `on ${days === "weekday" ? "weekdays" : days === "weekend day" ? "weekends" : days}`, dates && `on ${dates}`, both && `and every ${days}`].filter(Boolean).join(" ") + months];
  return [both ? `On ${dates}, and every ${days}` : dates ? (D ? sentence(dates) : `On ${dates}`) : `Every ${days || "day"}`, at + months];
}

/* ── energy: who feeds whom. Sources and sinks always balance ────────── */
const kw = (v) => Math.round((+v || 0) * 10) / 10;
/** battery > 0 discharges, < 0 charges. Grid is whatever is left over */
export function balance({ solar, battery, home, car }) {
  const S = Math.max(0, kw(solar)); const B = kw(battery); const H = Math.max(0, kw(home)); const C = Math.max(0, kw(car)); const grid = kw(H + C - S - B);
  const from = { solar: S, battery: Math.max(0, B), grid: Math.max(0, grid) }; const to = { home: H, car: C, charge: Math.max(0, -B), export: Math.max(0, -grid) };
  const L = { ...from }; const R = { ...to }; const links = [];
  for (const s of Object.keys(L)) for (const t of Object.keys(R)) { const v = kw(Math.min(L[s], R[t])); if (v > 0) { links.push({ s, t, v }); L[s] = kw(L[s] - v); R[t] = kw(R[t] - v); } }
  return { grid, from, to, links, total: kw(from.solar + from.battery + from.grid) };
}

/* ── topology: breadth-first layers from the root, fewest crossings ──── */
export function layered(nodes, links, root) {
  const near = new Map(nodes.map((n) => [n.id, []])); for (const l of links) if (near.has(l.from) && near.has(l.to)) { near.get(l.from).push(l.to); near.get(l.to).push(l.from); }
  const depth = new Map(); const walk = (id, d) => { const q = [id]; depth.set(id, d); while (q.length) { const x = q.shift(); for (const y of near.get(x)) if (!depth.has(y)) { depth.set(y, depth.get(x) + 1); q.push(y); } } };
  if (nodes.length) walk(near.has(root) ? root : nodes[0].id, 0); for (const n of nodes) if (!depth.has(n.id)) walk(n.id, 1);
  const out = []; for (const n of nodes) (out[depth.get(n.id)] ||= []).push(n.id);
  const pos = new Map(); out.forEach((l) => l.forEach((id, i) => pos.set(id, i / l.length)));
  out.forEach((l, d) => { if (!d) return; const pull = (id) => { const up = near.get(id).filter((x) => depth.get(x) === d - 1); return up.length ? up.reduce((s, x) => s + pos.get(x), 0) / up.length : pos.get(id); }; l.sort((a, b) => pull(a) - pull(b)); l.forEach((id, i) => pos.set(id, (i + .5) / l.length)); });
  return { rows: out.filter(Boolean), near };
}

/* ── keymaps. One layer per "# Name", one row per line, "|" splits the
   hands. key:2 is two units wide, key/Hold is a hold-tap, __ falls through
   to the first layer, .. is a gap ───────────────────────────────────── */
export function parseKeymap(src) {
  const layers = []; for (const ln of String(src).split("\n").map((x) => x.trim()).filter(Boolean)) { const h = ln.match(/^#\s+(.+)$/); if (h) layers.push({ name: h[1], rows: [] }); else { if (!layers.length) layers.push({ name: "Base", rows: [] }); layers.at(-1).rows.push(ln); } }
  const key = (t) => { const [, body, w] = t.match(/^(.+?)(?::([\d.]+))?$/); const m = body.match(/^(.+)\/(.+)$/); return { tap: m ? m[1] : body, hold: m ? m[2] : "", w: +w || 1, gap: body === "..", ghost: body === "__" }; };
  return layers.map((l) => ({ name: l.name, rows: l.rows.map((r) => (/\s\|\s/.test(r) ? r.split(/\s\|\s/) : [r]).map((h) => h.trim().split(/\s+/).map(key))) }));
}
/** place every key in units: column stagger on split boards, thumbs fanned to the middle */
export function keyPlan(rows, stagger) {
  const split = rows.some((r) => r.length > 1); const sum = (r) => r.reduce((s, k) => s + k.w, 0); const cols = [0, 1].map((h) => Math.max(0, ...rows.map((r) => (r[h] ? sum(r[h]) : 0)))); const st = split ? stagger : []; const keys = [];
  rows.forEach((r, y) => r.forEach((half, h) => { const thumbs = split && y === rows.length - 1 && y > 0 && sum(half) < cols[h]; let x = thumbs && !h ? cols[0] - sum(half) : 0; half.forEach((k, i) => { const col = h ? cols[1] - 1 - Math.round(x) : Math.round(x); const fan = h ? half.length - 1 - i : i; keys.push({ ...k, h, x, y: y + (thumbs ? .2 + fan * .14 + Math.max(0, ...st) * .5 : st[col] || 0), rot: thumbs ? (h ? -9 : 9) * fan : 0, id: `${y}.${h}.${i}` }); x += k.w; }); }));
  return { split, cols, keys, high: Math.max(0, ...keys.map((k) => k.y + (k.rot ? .12 : 0))) + 1 };
}
const NAMES = { escape: "esc", backspace: "bsp", enter: "ent", " ": "spc", delete: "del", control: "ctrl", meta: "gui", arrowleft: "←", arrowright: "→", arrowup: "↑", arrowdown: "↓", pageup: "pgup", pagedown: "pgdn", capslock: "caps" };
const ALT = { bksp: "bsp", back: "bsp", "⌫": "bsp", enter: "ent", ret: "ent", "⏎": "ent", space: "spc", "␣": "spc", escape: "esc", cmd: "gui", win: "gui", super: "gui", shft: "shift", sft: "shift", ctl: "ctrl", option: "alt", left: "←", right: "→", up: "↑", down: "↓" };
const plain = (s) => { s = String(s).toLowerCase(); return ALT[s] || s; };
/** does this legend belong to the pressed key? */
export const keyHit = (k, e) => { const p = e.key.toLowerCase(); const n = NAMES[p] || p; const code = (e.code || "").replace(/^(Key|Digit)/, "").toLowerCase(); return [k.tap, k.hold].some((l) => l && (plain(l) === n || (code.length === 1 && plain(l) === code))); };
