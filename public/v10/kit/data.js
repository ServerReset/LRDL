/* Mechanics behind the data family: the glass readout, units, cells, trees,
   diffs and event layout. Chart drawing lives in kit/data-chart.js. */
import { html, raw } from "../core/element.js";
import { openPanel, place } from "../core/overlay.js";
import { animate } from "../core/motion.js";
import { roving, announce } from "../core/input.js";
import { feel } from "../core/feel.js";
import { num, compact, date, toDate, isoDay } from "../core/format.js";
import { avatar, track, icon } from "./parts.js";
import { spark } from "./chart.js";
import { addDays } from "./dates.js";

/* ── numbers ────────────────────────────────────────────────────────── */
const CUR = { $: "USD", "€": "EUR", "£": "GBP", "¥": "JPY", "₹": "INR" };
/** unitFmt("$")(12400, true) -> "$12.4K". Units: a currency sign, "%" or any word */
export const unitFmt = (unit = "") => (v, short = false) => {
  if (v == null || !Number.isFinite(+v)) return "–"; v = +v; const big = short && Math.abs(v) >= 1e4;
  if (CUR[unit]) return num(v, { style: "currency", currency: CUR[unit], ...(big ? { notation: "compact", maximumFractionDigits: 1 } : Number.isInteger(v) ? { maximumFractionDigits: 0 } : { minimumFractionDigits: 2 }) });
  const s = big ? compact(v) : num(v); return !unit ? s : /^[%°×]/.test(unit) ? s + unit : `${s} ${unit}`;
};
/** readNum("$12.4k") -> {pre:"$", n:12.4, dec:1, post:"k"}; null when there is no number */
export function readNum(s) { const m = String(s).match(/^([^\d]*?)([-−]?\d[\d,]*(?:\.\d+)?)(.*)$/s); if (!m) return null; const t = m[2].replace(/,/g, "").replace("−", "-"); return { pre: m[1], n: +t, dec: (t.split(".")[1] || "").length, post: m[3], group: m[2].includes(",") || (!m[1] && !m[3] && Math.abs(+t) >= 1e3) }; }
export const showNum = (r, n = r.n) => `${r.pre}${num(n, { minimumFractionDigits: r.dec, maximumFractionDigits: r.dec, useGrouping: r.group })}${r.post}`;
/** delta("+8%", "up"|"down" = which way is good) -> a toned arrow and figure */
export function delta(v, good = "up") {
  const s = String(v ?? "").trim(); if (!s) return ""; const r = readNum(s); const dir = !r?.n ? 0 : r.n < 0 || /^[-−–]/.test(s) ? -1 : 1; const ok = (dir > 0) === (good !== "down");
  return html`<span class="lr-delta"${dir ? raw(` tone="${ok ? "mint" : "bad"}"`) : ""}>${dir !== 0 && icon(dir > 0 ? "arrow-up-right" : "arrow-down-right")}${s.replace(/^[-–]/, "−")}${dir !== 0 && html`<span class="lr-sr"> ${ok ? "better" : "worse"}</span>`}</span>`;
}

/* ── the readout: one glass panel for every mark on the page ────────── */
let panel; let close; let owner; const at = { x: 0, y: 0 }; const OPT = { gap: 14, focus: "none", manual: true, quiet: true };
export const tip = {
  show(who, x, y, body, o) {
    if (!panel) { panel = Object.assign(document.createElement("div"), { className: "lr-read" }); panel.setAttribute("aria-hidden", "true"); document.body.append(panel); addEventListener("scroll", (e) => { if (e.target !== panel) tip.hide(); }, { capture: true, passive: true }); }
    owner = who; panel.innerHTML = String(body); Object.assign(OPT, { side: "right", align: "center" }, o); const was = close && panel.getBoundingClientRect(); at.x = x; at.y = y;
    if (!close) { const stop = openPanel(panel, at, OPT); close = () => { close = null; stop(false); }; return; }
    place(panel, at, OPT); const r = panel.getBoundingClientRect(); animate(panel, [{ transform: `translate(${was.left - r.left}px,${was.top - r.top}px)` }, { transform: "none" }], { bounce: 0, ms: 150 });
  },
  hide(who) { if (!who || who === owner) close?.(); },
};
/** readout({title, rows:[{name, value, tone}], foot}) markup for tip.show */
export const readout = ({ title, rows = [], foot }) => html`${title && html`<p class="lr-meta">${title}</p>`}${rows.length > 0 && html`<div class="lr-read-rows">${rows.map((r) => html`<i${r.tone ? raw(` tone="${r.tone}"`) : raw(" data-none")}></i><strong>${r.value}</strong><span>${r.name}</span>`)}</div>`}${foot && html`<p class="lr-meta">${foot}</p>`}`;

/** probe(c, sel, {find(x,y)->id, move(id,key,e)->id, show(id)->{x,y,body,say}|null, pick(id)})
    Pointer, touch-scrub and arrow-key inspection of a drawn plot. */
export function probe(c, sel, { find, move, show, pick }) {
  let cur = null; const box = () => c.$(sel);
  const go = (id, kb, touch) => { if (id === cur && !kb) return; const was = cur; cur = id; const r = show(id); if (id == null || !r) { cur = null; tip.hide(c); return; } const b = box().getBoundingClientRect(); if (r.body) tip.show(c, b.left + r.x, b.top + r.y, r.body, r.opt); if ((kb || touch) && was !== id) feel("tick"); if (kb && r.say) announce(r.say); };
  const over = (e) => { const touch = e.pointerType === "touch"; if (!e.target.closest?.(sel)) { if (!touch) go(null); return; } const b = box().getBoundingClientRect(); go(find(e.clientX - b.left, e.clientY - b.top), false, touch); };
  c.on(c.el, "pointermove", over); c.on(c.el, "pointerdown", over);
  c.on(c.el, "pointerleave", (e) => { if (e.pointerType !== "touch") go(null); });
  c.on(document, "pointerdown", (e) => { if (!c.el.contains(e.target)) go(null); });
  c.on(c.el, "click", (e) => { if (e.target.closest(sel) && cur != null) pick?.(cur); });
  c.on(c.el, "focusin", (e) => { if (e.target.matches?.(sel) && e.target.matches(":focus-visible")) go(cur ?? move(null, "Home", e), true); });
  c.on(c.el, "focusout", (e) => { if (e.target.matches?.(sel)) go(null); });
  c.on(c.el, "keydown", (e) => { if (!e.target.matches(sel)) return; if (e.key === "Escape") go(null); else if ((e.key === "Enter" || e.key === " ") && cur != null && pick) { e.preventDefault(); pick(cur); } else if (/^(Arrow|Home|End)/.test(e.key)) { e.preventDefault(); go(move(cur, e.key, e), true); } });
  c.cleanup(() => tip.hide(c));
  return { clear: () => go(null) };
}

/* ── tables ─────────────────────────────────────────────────────────── */
const GOOD = /^(active|paid|done|shipped|live|online|passed?|success|won|healthy|approved|completed?|open|yes|in stock|delivered)$/i; const WARN = /^(pending|trial|in review|review|waiting|paused|invited|low|scheduled|away|processing|warning)$/i; const BAD = /^(failed|overdue|churned|blocked|lost|error|cancell?ed|offline|rejected|declined|critical|out of stock|expired)$/i;
/** statusTone("Paid", "Paid=sky,Late=bad") */
export const statusTone = (s, map = "") => { s = String(s).trim(); for (const p of String(map).split(",")) { const [k, t] = p.split("="); if (t && k.trim().toLowerCase() === s.toLowerCase()) return t.trim(); } return GOOD.test(s) ? "mint" : WARN.test(s) ? "sun" : BAD.test(s) ? "bad" : "ink"; };
export const NUMERIC = new Set(["num", "money", "percent", "delta"]);
const val = (v) => (typeof v === "number" ? v : readNum(v)?.n ?? NaN); const series = (v) => (Array.isArray(v) ? v : String(v).split(/[\s,]+/)).map(Number);
/** cell kinds: text num money percent delta status avatar progress date spark check link */
export function cell(type, v, opt = "") {
  if (v == null || v === "") return html`<span class="lr-meta">–</span>`;
  const n = NUMERIC.has(type) || type === "progress" ? val(v) : 0; if (Number.isNaN(n)) return v;
  switch (type) {
    case "num": return unitFmt(opt)(n);
    case "money": return unitFmt(opt || "$")(n);
    case "percent": return `${num(n)}%`;
    case "delta": return delta(v, opt);
    case "status": case "chip": return html`<span class="lr-status" tone="${statusTone(v, opt)}"><i class="lr-dot"></i>${v}</span>`;
    case "avatar": { const m = String(v).match(/^(.*?)\s*<(.*)>$/); return html`<span class="lr-who">${avatar(m ? m[1] : v, { size: "sm", deco: true })}<span><span class="lr-label">${m ? m[1] : v}</span>${m && html`<span class="lr-meta">${m[2]}</span>`}</span></span>`; }
    case "progress": return html`<span class="lr-prog">${track(n, { size: "sm", tone: opt || "accent" })}<span>${Math.round(n)}%</span></span>`;
    case "date": return Number.isNaN(+toDate(v)) ? v : html`<time datetime="${isoDay(v)}">${date(v)}</time>`;
    case "spark": { const d = series(v); return html`<span class="lr-cellspark">${spark(d, { h: 26, area: false, tone: opt || (d.at(-1) < d[0] ? "bad" : "mint"), label: `From ${num(d[0])} to ${num(d.at(-1))}` })}</span>`; }
    case "check": { const y = /^(true|yes|1|x|on)$/i.test(v); return icon(y ? "check" : "minus", { label: y ? "Yes" : "No" }); }
    case "link": return html`<a href="${/^(https?:|\/|#|mailto:)/.test(v) ? v : `https://${v}`}">${String(v).replace(/^https?:\/\//, "")}</a>`;
    default: return v;
  }
}
/** a comparable for sorting any cell kind; null sorts last */
export const sortKey = (type, v) => { if (v == null || v === "") return null; const n = NUMERIC.has(type) || type === "progress" ? val(v) : type === "date" ? +toDate(v) : type === "spark" ? series(v).at(-1) : String(v).toLowerCase(); return Number.isNaN(n) ? null : n; };
export const compare = (a, b) => (typeof a === "number" && typeof b === "number" ? a - b : String(a).localeCompare(String(b), undefined, { numeric: true }));
export const toCsv = (table) => table.map((r) => r.map((v) => { const s = Array.isArray(v) ? v.join(" ") : String(v ?? ""); return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s; }).join(",")).join("\n");

/* ── trees: ARIA tree keys over a flat list of visible [role=treeitem] ─ */
/** treeKeys(c, boxSel, {toggle(row, open), pick(row)}) -> sync() after a render */
export function treeKeys(c, boxSel, { toggle, pick }) {
  const box = c.$(boxSel); const sel = "[role=treeitem]"; const all = () => c.$$(`${boxSel} ${sel}`); const lv = (r) => +r.getAttribute("aria-level"); let typed = ""; let t = 0;
  const nav = roving(box, sel, { axis: "y", loop: false, current: "[aria-selected=true]" }); c.cleanup(nav);
  const to = (r) => { if (r) { nav.sync(r); r.focus(); feel("tick"); } };
  c.on(box, "keydown", (e) => {
    const r = e.target; if (!r.matches(sel)) return; const list = all(); const i = list.indexOf(r); const open = r.getAttribute("aria-expanded"); const flip = getComputedStyle(box).direction === "rtl"; const k = flip ? { ArrowLeft: "ArrowRight", ArrowRight: "ArrowLeft" }[e.key] || e.key : e.key;
    if (k === "ArrowRight") { e.preventDefault(); if (open === "false") toggle(r, true); else if (open === "true" && list[i + 1] && lv(list[i + 1]) > lv(r)) to(list[i + 1]); } else if (k === "ArrowLeft") { e.preventDefault(); if (open === "true") toggle(r, false); else to(list.slice(0, i).findLast((x) => lv(x) < lv(r))); } else if (k === "Enter" || k === " ") { e.preventDefault(); pick(r); } else if (k.length === 1 && !e.ctrlKey && !e.metaKey && !e.altKey) { clearTimeout(t); typed += k.toLowerCase(); t = setTimeout(() => { typed = ""; }, 600); to([...list.slice(i + (typed.length > 1 ? 0 : 1)), ...list.slice(0, i)].find((x) => x.dataset.name.toLowerCase().startsWith(typed))); }
  });
  return () => nav.sync(all().find((r) => r === document.activeElement));
}
/** marked("text", "query") wraps hits in <mark> */
export const marked = (text, q) => { text = String(text); if (!q) return text; const out = []; const low = text.toLowerCase(); q = q.toLowerCase(); let i = 0; for (let j; (j = low.indexOf(q, i)) >= 0; i = j + q.length) out.push(text.slice(i, j), html`<mark>${text.slice(j, j + q.length)}</mark>`); return [...out, text.slice(i)]; };

/* ── diff ───────────────────────────────────────────────────────────── */
/** lcs(a, b) -> [[" "|"-"|"+", indexA, indexB]] */
export function lcs(a, b) {
  let s = 0; while (s < a.length && s < b.length && a[s] === b[s]) s++; let e = 0; while (e < a.length - s && e < b.length - s && a[a.length - 1 - e] === b[b.length - 1 - e]) e++;
  const n = a.length - s - e; const m = b.length - s - e; const out = []; for (let i = 0; i < s; i++) out.push([" ", i, i]); let i = 0; let j = 0;
  if (n * m > 4e6) { while (i < n) out.push(["-", s + i++, -1]); while (j < m) out.push(["+", -1, s + j++]); } else {
    const w = m + 1; const t = new Uint32Array((n + 1) * w); for (let y = n - 1; y >= 0; y--) for (let x = m - 1; x >= 0; x--) t[y * w + x] = a[s + y] === b[s + x] ? t[(y + 1) * w + x + 1] + 1 : Math.max(t[(y + 1) * w + x], t[y * w + x + 1]);
    while (i < n || j < m) { if (i < n && j < m && a[s + i] === b[s + j]) out.push([" ", s + i++, s + j++]); else if (i < n && (j >= m || t[(i + 1) * w + j] >= t[i * w + j + 1])) out.push(["-", s + i++, -1]); else out.push(["+", -1, s + j++]); }
  }
  for (let k = e; k > 0; k--) out.push([" ", a.length - k, b.length - k]); return out;
}
const words = (s) => s.match(/\w+|\s+|[^\w\s]/g) || []; const solid = (l) => l.filter((w) => w.trim()).length; const lines = (s) => (s ? s.replace(/\r/g, "").split("\n") : []);
const join = (l) => l.reduce((o, [t, ch]) => { if (o.length && o.at(-1)[1] === ch) o.at(-1)[0] += t; else o.push([t, ch]); return o; }, []);
/** diff(before, after) -> {rows:[{a, b, old, new, same}], add, del}; old/new are [[text, changed]] or null */
export function diff(before, after) {
  const A = lines(before); const B = lines(after); const rows = []; let del = []; let add = []; let nd = 0; let na = 0;
  const flush = () => {
    for (let k = 0; k < Math.max(del.length, add.length); k++) {
      const a = del[k]; const b = add[k]; const r = { a: a + 1 || 0, b: b + 1 || 0, old: a == null ? null : [[A[a], false]], new: b == null ? null : [[B[b], false]] };
      if (r.old && r.new) { const x = words(A[a]); const y = words(B[b]); const ops = lcs(x, y); if (solid(ops.filter((o) => o[0] === " ").map((o) => x[o[1]])) / Math.max(1, Math.min(solid(x), solid(y))) > .34) { r.old = join(ops.filter((o) => o[0] !== "+").map((o) => [x[o[1]], o[0] === "-"])); r.new = join(ops.filter((o) => o[0] !== "-").map((o) => [y[o[2]], o[0] === "+"])); } }
      rows.push(r);
    } nd += del.length; na += add.length; del = []; add = [];
  };
  for (const [op, a, b] of lcs(A, B)) { if (op === "-") del.push(a); else if (op === "+") add.push(b); else { flush(); rows.push({ a: a + 1, b: b + 1, same: true, old: [[A[a], false]], new: [[B[b], false]] }); } } flush();
  return { rows, add: na, del: nd };
}

/* ── events on a calendar ───────────────────────────────────────────── */
const mins = (s) => { const m = String(s).match(/(?:^|T|\s)(\d{1,2}):(\d{2})/); return m ? +m[1] * 60 + +m[2] : null; };
export const dayDiff = (a, b) => Math.round((toDate(b) - toDate(a)) / 864e5);
/** readEvent({start:"2027-01-04 09:30", end:"10:15"}) adds from, to (days) and t0, t1 (minutes, null = all day) */
export function readEvent(e, i) { const from = isoDay(String(e.start || isoDay(new Date())).slice(0, 10)); const end = String(e.end || ""); const to = /^\d{4}-/.test(end) ? end.slice(0, 10) : from; const t0 = mins(e.start); let t1 = t0 == null ? null : mins(end) ?? t0 + 60; if (t1 != null && to <= from) t1 = Math.min(1440, Math.max(t0 + 20, t1)); return { ...e, id: e.id ?? `e${i}`, from, to: to < from ? from : to, t0, t1 }; }
/** lanes(events, firstDay, n) -> [{e, col, span, lane, before, after}] bars that never overlap */
export function lanes(events, first, n = 7) {
  const f = isoDay(first); const last = isoDay(addDays(first, n - 1)); const busy = [];
  return events.filter((e) => e.to >= f && e.from <= last).sort((a, b) => a.from.localeCompare(b.from) || dayDiff(b.from, b.to) - dayDiff(a.from, a.to) || (a.t0 ?? -1) - (b.t0 ?? -1)).map((e) => { const col = Math.max(0, dayDiff(f, e.from)); const end = Math.min(n - 1, dayDiff(f, e.to)); let lane = 0; while (busy[lane]?.slice(col, end + 1).some(Boolean)) lane++; (busy[lane] ||= Array(n).fill(false)).fill(true, col, end + 1); return { e, col, span: end - col + 1, lane, before: e.from < f, after: e.to > last }; });
}
/** overlap(events) -> [{e, col, cols}] so clashing times sit side by side */
export function overlap(events) { const out = []; let group = []; let until = -1; const done = () => { const cols = Math.max(0, ...group.map((g) => g.col)) + 1; for (const g of group) out.push({ ...g, cols }); group = []; until = -1; }; for (const e of [...events].sort((a, b) => a.t0 - b.t0 || b.t1 - a.t1)) { if (e.t0 >= until) done(); let col = 0; while (group.some((g) => g.col === col && g.e.t1 > e.t0)) col++; group.push({ e, col }); until = Math.max(until, e.t1); } done(); return out; }
