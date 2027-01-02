/* Shared mechanics for everyday trackers: remembered state with undo, timers
   that cannot drift, fields that read plain English, clock maths, drawn marks. */
import { html, raw, esc, uid } from "../core/element.js";
import { store } from "../core/store.js";
import { icon, ibtn } from "./parts.js";
import { toast } from "../core/overlay.js";
import { roving, drag, clamp } from "../core/input.js";
import { feel } from "../core/feel.js";
import { isoDay, date, time, num } from "../core/format.js";
import { addDays } from "./dates.js";
import { parseTime } from "./forms.js";
import { polar } from "./chart.js";

/* ── state ──────────────────────────────────────────────────────────── */
/** book(c, "items", make): editable data made from a prop, remembered under save="key".
    daily: starts over each morning; make(yesterday) can carry things across */
export function book(c, src, make, { daily } = {}) {
  const s = c.state;
  if (!s.data || s.src !== c.p[src]) { const was = !s.data && c.p.save ? store.get(`save:${c.p.save}`) : null; s.src = c.p[src]; s.data = was && (!daily || was.day === isoDay()) ? structuredClone(was.data) : make(was?.data); }
  return s.data;
}
export function keep(c, type = "change") { if (c.p.save) store.set(`save:${c.p.save}`, { day: isoDay(), data: structuredClone(c.state.data) }); c.refresh(); c.emit(type, c.state.data); }
/** undoable(c, "Deleted", fn): run fn, save, offer the way back */
export function undoable(c, text, fn, ic = "trash-2") { const was = structuredClone(c.state.data); fn(); keep(c); toast({ text, icon: ic, action: { label: "Undo", run: () => { c.state.data = was; keep(c); } } }); }
export const acts = (map) => ({ "click [data-act]": (e, t, c) => map[t.dataset.act]?.(c, t, e) });
/** dress(c, tone, fill): the surface colour, unless the page chose one */
export function dress(c, tone, fill) { c.state.worn ??= { tone: c.el.getAttribute("tone"), fill: c.el.getAttribute("fill") }; const w = c.state.worn; if (w.tone || tone) c.el.setAttribute("tone", w.tone || tone); if (w.fill || fill) c.el.setAttribute("fill", w.fill || fill); }

/* ── time ───────────────────────────────────────────────────────────── */
/** countdown({tick(msLeft), done}): works from the clock, so a sleeping tab catches up */
export function countdown({ tick, done }) {
  let left = 0; let end = 0; let iv = 0;
  const now = () => (end ? Math.max(0, end - Date.now()) : left);
  const stop = () => { clearInterval(iv); left = now(); end = 0; };
  const beat = () => { const l = now(); tick?.(l); if (!l && end) { stop(); done?.(); } };
  return { get left() { return now(); }, get on() { return end > 0; }, set(ms) { left = ms; if (end) end = Date.now() + ms; }, start(ms = left) { clearInterval(iv); left = ms; end = Date.now() + ms; iv = setInterval(beat, 200); beat(); }, stop };
}
export const mins = (s) => { const t = parseTime(String(s ?? "")); return t ? +t.slice(0, 2) * 60 + +t.slice(3) : null; };
export const nowMins = () => { const d = new Date(); return d.getHours() * 60 + d.getMinutes() + d.getSeconds() / 60; };
export const at = (m) => time(new Date(2024, 0, 1, 0, Math.round(m)));
/** span(462) -> "7h 42m" */
export const span = (m) => { m = Math.max(0, Math.round(m)); const h = Math.floor(m / 60); return !h ? `${m} min` : m % 60 ? `${h}h ${m % 60}m` : `${h}h`; };
const gap = (iso) => Math.round((new Date(`${iso}T12:00`) - new Date(`${isoDay()}T12:00`)) / 864e5);
export const dayLabel = (iso) => { const n = gap(iso); return n === 0 ? "Today" : n === 1 ? "Tomorrow" : n === -1 ? "Yesterday" : n > 1 && n < 7 ? date(iso, { weekday: "long" }) : date(iso, { day: "numeric", month: "short" }); };
export const late = (iso) => gap(iso) < 0;

/* ── plain English ──────────────────────────────────────────────────── */
const DAYS = ["sun", "mon", "tue", "wed", "thu", "fri", "sat"]; const MON = ["jan", "feb", "mar", "apr", "may", "jun", "jul", "aug", "sep", "oct", "nov", "dec"];
const DAY = "sun(?:day)?|mon(?:day)?|tue(?:s(?:day)?)?|wed(?:nesday)?|thu(?:rs(?:day)?)?|fri(?:day)?|sat(?:urday)?"; const MONTH = "jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|june?|july?|aug(?:ust)?|sep(?:t(?:ember)?)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?";
const W = (s) => new RegExp(`(?<![\\w])(?:${s})(?![\\w])`, "i");
const monthDay = (d, m) => { const n = new Date(); const x = new Date(n.getFullYear(), MON.indexOf(m.slice(0, 3).toLowerCase()), +d); return isoDay(x < new Date(n.getFullYear(), n.getMonth(), n.getDate()) ? new Date(x.getFullYear() + 1, x.getMonth(), +d) : x); };
const DATES = [
  [W("(?:by |on )?\\d{4}-\\d\\d-\\d\\d"), (m) => m[0].slice(-10)], [W("today|tonight"), () => isoDay()], [W("tomorrow|tmrw?"), () => isoDay(addDays(new Date(), 1))], [W("yesterday"), () => isoDay(addDays(new Date(), -1))],
  [W("in (\\d+|a) (day|week)s?"), (m) => isoDay(addDays(new Date(), (m[1] === "a" ? 1 : +m[1]) * (m[2].toLowerCase() === "week" ? 7 : 1)))], [W("next week"), () => isoDay(addDays(new Date(), 7))],
  [W(`(?:by |on )?(\\d{1,2})(?:st|nd|rd|th)? (${MONTH})`), (m) => monthDay(m[1], m[2])], [W(`(?:by |on )?(${MONTH}) (\\d{1,2})(?:st|nd|rd|th)?`), (m) => monthDay(m[2], m[1])],
  [W(`(?:by |on |this )?(next )?(${DAY})`), (m) => { const n = (DAYS.indexOf(m[2].slice(0, 3).toLowerCase()) - new Date().getDay() + 7) % 7 || 7; return isoDay(addDays(new Date(), n + (m[1] && n < 7 ? 7 : 0))); }],
];
const reader = (text) => { const marks = []; let rest = text; const take = (re, tone) => { const m = rest.match(re); if (m) { marks.push([m.index, m.index + m[0].length, tone]); rest = rest.slice(0, m.index) + "\u0000".repeat(m[0].length) + rest.slice(m.index + m[0].length); } return m; }; return { marks, take, get text() { return rest.replace(/\0+/g, " ").replace(/\s+/g, " ").trim(); } }; };
/** readTask("Call mum tomorrow 5pm !!") -> {label, due, at, pri, marks} */
export function readTask(text) {
  const r = reader(text); let due = "";
  const p = r.take(/(?<!\S)(!{1,3}|p[123])(?!\S)/i, "bad"); const pri = p ? (p[1][0] === "!" ? p[1].length : 4 - +p[1][1]) : 0;
  for (const [re, to] of DATES) { const m = r.take(re, "sky"); if (m) { due = to(m); break; } }
  const t = r.take(W("(?:at |@ ?)?(\\d{1,2}(?::\\d\\d)? ?[ap]m|\\d{1,2}:\\d\\d|noon|midnight)"), "sky"); const hour = t ? parseTime(t[1].replace(" ", "")) : "";
  return { label: r.text, due: due || (hour ? isoDay() : ""), at: hour, pri, marks: r.marks };
}
/** readFood("Chicken wrap 480 32p 45c 16f") -> {name, kcal, p, c, f, marks}; kcal is worked out when left off */
export function readFood(text) {
  const r = reader(text); const g = (k, tone) => +(r.take(new RegExp(`(?<![\\w.])(\\d+(?:\\.\\d+)?) ?g? ?(?:${k})(?![\\w])`, "i"), tone)?.[1] || 0);
  const p = g("p(?:rotein)?", "rust"); const c = g("c(?:arbs?)?", "sun"); const f = g("f(?:at)?", "plum"); const k = +(r.take(/(?<![\w.])(\d+) ?(?:k?cals?)?(?![\w%])/i, "sky")?.[1] || 0);
  return { name: r.text, kcal: k || Math.round(p * 4 + c * 4 + f * 9), p, c, f, marks: r.marks };
}
/** smart({placeholder, label}) + smartOn(c, read, add): a field that tints the words it understood */
export const smart = (o) => html`<form class="lr-control lr-smart" novalidate><span class="lr-smart-box"><span class="lr-smart-ink" data-own aria-hidden="true"></span><input type="text" placeholder="${o.placeholder}" aria-label="${o.label}" autocomplete="off" enterkeyhint="done"></span>${ibtn("plus", o.label, { act: "add", size: "sm", cls: "lr-smart-add", type: "submit" })}</form>`;
export function smartOn(c, read, add) {
  const form = c.$(".lr-smart"); const input = form.querySelector("input"); const ink = form.querySelector(".lr-smart-ink"); let n = 0;
  const paint = () => { const s = input.value; const marks = read(s).marks.sort((a, b) => a[0] - b[0]); let i = 0; let out = ""; for (const [a, b, tone] of marks) { out += `${esc(s.slice(i, a))}<mark tone="${tone}">${esc(s.slice(a, b))}</mark>`; i = b; } ink.innerHTML = out + esc(s.slice(i)); ink.scrollLeft = input.scrollLeft; if (marks.length > n) feel("tick"); n = marks.length; };
  c.on(form, "input", (e) => { e.stopPropagation(); paint(); }); c.on(form, "change", (e) => e.stopPropagation()); c.on(input, "scroll", () => { ink.scrollLeft = input.scrollLeft; });
  c.on(form, "submit", (e) => { e.preventDefault(); e.stopPropagation(); if (!input.value.trim()) return input.focus(); if (add(read(input.value), input.value) !== false) { input.value = ""; n = 0; paint(); } input.focus(); });
}

/* ── moving around ──────────────────────────────────────────────────── */
/** roam(box, sel): one tab stop, arrows in two dimensions by geometry */
export function roam(box, sel, current) {
  const r = roving(box, sel, { axis: "x", loop: false, current });
  const mid = (el) => { const b = el.getBoundingClientRect(); return [b.left + b.width / 2, b.top + b.height / 2]; };
  const key = (e) => { const d = { ArrowDown: 1, ArrowUp: -1 }[e.key]; const t = d && e.target.closest(sel); if (!t) return; const [x, y] = mid(t); let best; let cost = Infinity; for (const el of box.querySelectorAll(sel)) { if (!el.offsetParent || el.disabled) continue; const [a, b] = mid(el); const dy = (b - y) * d; if (dy < 4) continue; const k = dy * 3 + Math.abs(a - x); if (k < cost) { cost = k; best = el; } } if (best) { e.preventDefault(); best.focus(); } };
  box.addEventListener("keydown", key);
  return Object.assign(() => { r(); box.removeEventListener("keydown", key); }, { sync: r.sync });
}
/** dial(el, {get, set(v, final), min, max, text, label}): one turn is `max`. Never jumps across the top */
export function dial(el, { get, set, min, max, text, label, off }) {
  const sync = () => { for (const [k, v] of Object.entries({ role: "slider", "aria-label": label, "aria-valuemin": min, "aria-valuemax": max, "aria-valuenow": get(), "aria-valuetext": text(get()) })) el.setAttribute(k, v); el.tabIndex = 0; };
  const put = (v, final) => { v = clamp(Math.round(v), min, max); if (v !== get()) { set(v, final); feel(v % 5 ? "tick" : "select"); } else if (final) set(v, true); sync(); };
  const turn = (e) => { const r = el.getBoundingClientRect(); let v = (((Math.atan2(e.clientX - r.left - r.width / 2, r.top + r.height / 2 - e.clientY) / (2 * Math.PI)) + 1) % 1) * max; if (Math.abs(v - get()) > max / 2) v = get() > max / 2 ? max : min; return v; };
  const stop = drag(el, { start: (e) => { if (off?.()) return false; const r = el.getBoundingClientRect(); const v = (((Math.atan2(e.clientX - r.left - r.width / 2, r.top + r.height / 2 - e.clientY) / (2 * Math.PI)) + 1) % 1) * max; put(v || max); el.focus({ preventScroll: true }); }, move: ({ e }) => put(turn(e)), end: () => put(get(), true) }, { threshold: 0 });
  const key = (e) => { if (off?.()) return; const to = { ArrowRight: get() + 1, ArrowUp: get() + 1, ArrowLeft: get() - 1, ArrowDown: get() - 1, PageUp: get() + 5, PageDown: get() - 5, Home: min, End: max }[e.key]; if (to !== undefined) { e.preventDefault(); put(to, true); } };
  el.addEventListener("keydown", key); sync();
  return Object.assign(() => { stop(); el.removeEventListener("keydown", key); }, { sync });
}

/* ── drawn marks ────────────────────────────────────────────────────── */
/** tick box that draws its own tick */
export const check = (on, label, o = {}) => html`<button type="button" class="lr-lf-check" role="checkbox" aria-checked="${String(Boolean(on))}" aria-label="${label}" data-act="${o.act || "check"}"${o.i == null ? "" : raw(` data-i="${o.i}"`)} data-feel="${on ? "tap" : "success"}"><svg class="lr-check-mark" viewBox="0 0 24 24" aria-hidden="true"><path d="M5.5 12.6l4.3 4.3 8.8-9.6" pathLength="1"/></svg></button>`;
/* eyes, brows and mouth at five moods; everything between is a straight mix */
/*            w   corner mid  open | eye: rx bend stroke | brow: y tilt | cheek */
const MOODS = [[13, 72, 58, 1, 3, 3, 7, 28, 5, 0], [14, 69, 63, 0, 1, 0, 9, 26, 3, 0], [15, 66, 66, 0, .5, 0, 10.5, 24, .5, 0], [18, 63, 75, 2, .5, 0, 11.5, 22, .5, .6], [24, 60, 74, 20, 7, -12, 5, 20, 1, 1]];
/** face(0..1): one drawn face, continuous from rough to brilliant */
export function face(v) {
  const x = clamp(v, 0, 1) * 4; const i = Math.min(3, Math.floor(x)); const k = x - i; const [w, yc, ym, open, rx, bend, ew, by, tilt, cheek] = MOODS[i].map((a, j) => +(a + (MOODS[i + 1][j] - a) * (i === 3 && j > 3 && j < 7 ? 1 - (1 - k) ** 3 : k)).toFixed(2));
  const eye = (cx) => `M${cx - rx} 43Q${cx} ${43 + bend} ${cx + rx} 43`;
  return html`<svg class="lr-lf-face" viewBox="0 0 100 100" aria-hidden="true"><circle class="lr-face-skin" cx="50" cy="50" r="47"/><g class="lr-face-cheek" opacity="${cheek}"><ellipse cx="21" cy="57" rx="7" ry="5"/><ellipse cx="79" cy="57" rx="7" ry="5"/></g><path class="lr-face-line" stroke-width="${ew}" d="${eye(34)}${eye(66)}"/><path class="lr-face-line" stroke-width="3.4" d="M27 ${by + tilt + 2}Q33 ${by - 2.5} 40 ${by - tilt}M73 ${by + tilt + 2}Q67 ${by - 2.5} 60 ${by - tilt}"/><path class="lr-face-mouth" d="M${50 - w} ${yc}Q50 ${ym} ${50 + w} ${yc}Q50 ${ym + open * 2} ${50 - w} ${yc}Z"/></svg>`;
}
export const MOOD_WORDS = ["Rough", "Low", "Fine", "Good", "Brilliant"];
export const moodWord = (v) => MOOD_WORDS[Math.round((clamp(v, 0, 100) / 100) * 4)];
const MOOD_TONES = ["plum", "sky", "teal", "mint", "sun"];
export const moodTone = (v) => { const x = (clamp(v, 0, 100) / 100) * 4; const i = Math.min(3, Math.floor(x)); return `color-mix(in oklab, var(--${MOOD_TONES[i + 1]}) ${Math.round((x - i) * 100)}%, var(--${MOOD_TONES[i]}))`; };
/** pill("capsule" | "tablet" | "drop") */
export const pill = (shape) => html`<svg class="lr-pill" viewBox="0 0 48 48" aria-hidden="true">${raw(shape === "tablet" ? '<circle class="lr-pill-a" cx="24" cy="24" r="16"/><path class="lr-pill-line" d="M13 24h22"/>' : shape === "drop" ? '<path class="lr-pill-a" d="M24 6c8 10 13 16 13 23a13 13 0 0 1-26 0C11 22 16 16 24 6Z"/><path class="lr-pill-line" d="M17 30a7 7 0 0 0 6 6"/>' : '<g transform="rotate(-45 24 24)"><rect class="lr-pill-b" x="5" y="14" width="38" height="20" rx="10"/><path class="lr-pill-a" d="M24 14h9a10 10 0 0 1 0 20h-9Z"/></g>')}</svg>`;
export { uid, icon, num, polar };
