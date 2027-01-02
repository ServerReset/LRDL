/* Times, time zones, opening hours, calendar files, barcodes and torn paper. */
import { html, raw } from "../core/element.js";
import { onSize, unit, onSeen, still } from "../core/motion.js";
import { rtl } from "../core/input.js";
import { time, isoDay, toDate } from "../core/format.js";
import { addDays } from "./dates.js";
import { qr } from "./qr.js";

/* ── times of day, in minutes after midnight ─────────────────────────── */
/** minutes("9:30pm") -> 1290 · minutes("09:05+1") -> 1985 · "" -> null */
export const minutes = (s) => { const m = String(s ?? "").match(/(\d{1,2})(?:[:.h](\d{2}))?\s*([ap]m)?\s*(?:\+(\d))?\s*$/i); if (!m) return null; let h = +m[1]; if (m[3]) h = (h % 12) + (/p/i.test(m[3]) ? 12 : 0); return h * 60 + +(m[2] || 0) + +(m[4] || 0) * 1440; };
/** span("2h 55m" | "2h55" | "90") -> minutes */
export const span = (s) => { const h = String(s ?? "").match(/([\d.]+)\s*h\s*(\d+)?/i); return h ? Math.round(+h[1] * 60 + +(h[2] || 0)) : parseFloat(s) || 0; };
export const lasts = (m) => { m = Math.max(0, Math.round(m)); const h = Math.floor(m / 60); return [h && `${h}h`, (m % 60 || !h) && `${m % 60}m`].filter(Boolean).join(" "); };
const at = (m) => new Date(2024, 0, 1, 0, m);
export const wall = (m) => time(at(m));
/** face(665) -> 11:05 with a small AM, for big type */
export const face = (m) => { const p = new Intl.DateTimeFormat(document.documentElement.lang || undefined, { hour: "numeric", minute: "2-digit" }).formatToParts(at(m)); return html`<span class="lr-face">${p.filter((x) => x.type !== "dayPeriod").map((x) => x.value).join("").trim()}${p.filter((x) => x.type === "dayPeriod").map((x) => html`<small>${x.value}</small>`)}</span>`; };

/* ── time zones, by way of Intl ──────────────────────────────────────── */
export const HERE = Intl.DateTimeFormat().resolvedOptions().timeZone;
export const zoneOk = (tz) => { try { new Intl.DateTimeFormat("en", { timeZone: tz }); return Boolean(tz); } catch { return false; } };
export const zoneName = (tz) => (tz || "").split("/").at(-1).replace(/_/g, " ");
const zf = new Map();
/** zoned(date, tz) -> {day: "2027-01-05", min, dow} on the clock of that zone */
export function zoned(d, tz = HERE) {
  if (!zf.has(tz)) zf.set(tz, new Intl.DateTimeFormat("en-US", { timeZone: zoneOk(tz) ? tz : HERE, hourCycle: "h23", year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit" }));
  const p = Object.fromEntries(zf.get(tz).formatToParts(d).map((x) => [x.type, +x.value])); const u = Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute);
  return { day: new Date(u).toISOString().slice(0, 10), min: p.hour * 60 + p.minute, dow: new Date(u).getUTCDay(), utc: u };
}
/** unzoned("2027-01-05", 570, tz) -> the Date when that zone's clock shows it */
export function unzoned(day, min, tz = HERE) { const want = Date.parse(`${day}T00:00Z`) + min * 6e4; let t = want; for (let i = 0; i < 2; i++) t += want - zoned(new Date(t), tz).utc; return new Date(t); }

/* ── weekly hours ────────────────────────────────────────────────────── */
const DOW = ["sun", "mon", "tue", "wed", "thu", "fri", "sat"];
const ranges = (s) => (/24/.test(s) && !/:/.test(s) ? [[0, 1440]] : String(s).split(",").map((r) => r.split(/\s*(?:-|–|to)\s*/).map(minutes)).filter(([a, b]) => a != null && b != null).map(([a, b]) => [a, b <= a ? b + 1440 : b]));
/** week([{days:"Mon-Fri", hours:"09:00-17:00"}]) -> seven lists of [open, close]; past midnight runs over 1440 */
export function week(items) {
  const out = Array.from({ length: 7 }, () => []);
  for (const { days, hours } of items) for (const part of String(days).toLowerCase().split(",")) {
    const [a, b] = part.trim().split(/\s*(?:-|–|to)\s*/).map((d) => DOW.indexOf(d.slice(0, 3))); const all = a < 0 || a === undefined;
    for (let i = all ? 0 : a, n = 0; n < 7; i = (i + 1) % 7, n++) { out[i] = ranges(hours); if (!all && i === (b ?? a)) break; }
  }
  return out;
}
export { ranges };

/* ── calendar file ───────────────────────────────────────────────────── */
const stampOf = (d) => toDate(d).toISOString().replace(/[-:]|\.\d+/g, "");
const line = (s) => String(s || "").replace(/([\\,;])/g, "\\$1").replace(/\n/g, "\\n");
/** ics({title, start, end, place, about}) -> text of an .ics file */
export const ics = (e) => ["BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//LRDL//EN", "BEGIN:VEVENT", `UID:${stampOf(e.start)}-${line(e.title).length}@lrdl`, `DTSTAMP:${stampOf(new Date())}`, `DTSTART:${stampOf(e.start)}`, `DTEND:${stampOf(e.end || new Date(+toDate(e.start) + 36e5))}`, `SUMMARY:${line(e.title)}`, e.place && `LOCATION:${line(e.place)}`, e.about && `DESCRIPTION:${line(e.about)}`, "END:VEVENT", "END:VCALENDAR"].filter(Boolean).join("\r\n");
export function saveIcs(e) { const a = Object.assign(document.createElement("a"), { href: URL.createObjectURL(new Blob([ics(e)], { type: "text/calendar" })), download: `${String(e.title || "event").toLowerCase().replace(/[^\p{L}\d]+/gu, "-")}.ics` }); a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 4000); }

/* ── codes that scan ─────────────────────────────────────────────────── */
const C128 = "212222222122222221121223121322131222122213122312132212221213221312231212112232122132122231113222123122123221223211221132221231213212223112312131311222321122321221312212322112322211212123212321232121111323131123131321112313132113132311211313231113231311112133112331132131113123113321133121313121211331231131213113213311213131311123311321331121312113312311332111314111221411431111111224111422121124121421141122141221112214112412122114122411142112142211241211221114413111241112134111111242121142121241114212124112124211411212421112421211212141214121412121111143111341131141114113114311411113411311113141114131311141411131211412211214211232".match(/.{6}/g);
/** barcode("TKT-48213") -> Code 128 (set B, digits packed with set C), drawn with quiet zones */
export function barcode(text, label = "") {
  const s = [...String(text)].map((c) => (c >= " " && c <= "~" ? c : "-")).join("");
  const digits = /^(\d\d){2,}$/.test(s); const v = digits ? [105, ...s.match(/../g).map(Number)] : [104, ...[...s].map((c) => c.charCodeAt(0) - 32)];
  v.push(v.reduce((a, c, i) => a + c * (i || 1), 0) % 103);
  let x = 10; let d = ""; for (const w of `${v.map((c) => C128[c]).join("")}2331112`.match(/../g).concat("20")) { if (w !== "20") d += `M${x} 0h${w[0]}v1h-${w[0]}z`; x += +w[0] + +w[1]; }
  return html`<svg class="lr-barcode" viewBox="0 0 ${x + 6} 1" preserveAspectRatio="none" role="img" aria-label="${label || `Barcode ${s}`}"><path d="${d}"/></svg>`;
}
/** matrix("text", "label") -> QR code as one path, round finder eyes left to the scanner's taste */
export function matrix(text, label) { const q = qr(text, "M"); let d = ""; for (let y = 0; y < q.size; y++) for (let x = 0; x < q.size; x++) if (q.at(x, y)) { let n = 1; while (q.at(x + n, y)) n++; d += `M${x} ${y}h${n}v1h-${n}z`; x += n; } return html`<svg class="lr-matrix" viewBox="-3 -3 ${q.size + 6} ${q.size + 6}" role="img" aria-label="${label}"><path d="${d}"/></svg>`; }

/* ── perforated paper: each .lr-stub is its own piece with its own outline ─ */
/** stubs(c): cuts the notches, keeps them exact at any size. Returns cleanup */
export function stubs(c) {
  const box = c.$(".lr-stubs"); const pieces = [...box.children];
  const cut = () => {
    const u = unit(); const [p, q] = pieces; const side = q && q.offsetTop < p.offsetTop + p.offsetHeight / 2; const flip = side && rtl(box); box.toggleAttribute("data-side", Boolean(side));
    pieces.forEach((el, i) => {
      const w = el.offsetWidth; const h = el.offsetHeight; if (!w) return; const o = Math.max(1, u); const R = Math.min(26 * u, h / 3) - o; const n = 11 * u; const first = i === 0;
      /* corners clockwise from top left: does the perforation pass here? */
      const E = side ? (first !== flip ? "right" : "left") : first ? "bottom" : "top"; const X0 = E === "left" ? 0 : o; const X1 = E === "right" ? w : w - o; const Y0 = E === "top" ? 0 : o; const Y1 = E === "bottom" ? h : h - o;
      const corner = (x, y, a, b) => ((E === "left" && x === X0) || (E === "right" && x === X1) || (E === "top" && y === Y0) || (E === "bottom" && y === Y1) ? [`${x + a[0] * n} ${y + a[1] * n}`, `A${n} ${n} 0 0 0 ${x + b[0] * n} ${y + b[1] * n}`] : [`${x + a[0] * R} ${y + a[1] * R}`, `A${R} ${R} 0 0 1 ${x + b[0] * R} ${y + b[1] * R}`]);
      const c4 = [corner(X1, Y0, [-1, 0], [0, 1]), corner(X1, Y1, [0, -1], [-1, 0]), corner(X0, Y1, [1, 0], [0, -1]), corner(X0, Y0, [0, 1], [1, 0])];
      const from = { right: 1, bottom: 2, left: 3, top: 0 }[E]; const path = Array.from({ length: 4 }, (_, k) => { const [s, a] = c4[(from + k) % 4]; return `${k ? "L" : "M"}${s}${a}`; }).join("");
      const perf = { right: `M${w} ${n + 6 * u}V${h - n - 4 * u}`, left: `M0 ${n + 6 * u}V${h - n - 4 * u}`, top: `M${n + 6 * u} 0H${w - n - 4 * u}`, bottom: `M${n + 6 * u} ${h}H${w - n - 4 * u}` }[E]; const s = 5 * u;
      el.firstElementChild.innerHTML = `<path class="lr-stub-shade" d="${path}Z" transform="translate(${s} ${s})"/><path class="lr-stub-face" d="${path}Z"/><path class="lr-stub-line" d="${path}"/><path class="lr-stub-perf" d="${perf}"/>`;
    });
  };
  const offs = pieces.map((p) => onSize(p, cut)); cut();
  return () => offs.forEach((f) => f());
}
export const EDGE = raw('<svg class="lr-stub-edge" data-own aria-hidden="true"></svg>');

/* ── small shared behaviour ──────────────────────────────────────────── */
/** relative("+3h" | "+2d 19:30" | ISO) -> Date, so examples never go stale */
export function when(s) { const m = String(s).match(/^([+-]?)(\d+)\s*(m|h|d)(?:\s+(.+))?$/); if (!m) return toDate(s); const n = +m[2] * (m[1] === "-" ? -1 : 1); if (m[3] === "d") { const t = minutes(m[4] ?? "12:00"); const d = addDays(new Date(`${isoDay(new Date())}T00:00`), n); d.setMinutes(t); return d; } return new Date(Date.now() + n * { m: 6e4, h: 36e5 }[m[3]]); }
/** once it is seen, add data-in so CSS can play an entrance */
export const entrance = (c) => (still() ? c.el.setAttribute("data-in", "") : onSeen(c.el, () => c.el.setAttribute("data-in", "")));
