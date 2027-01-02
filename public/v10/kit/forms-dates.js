/* One calendar panel for date and daterange: days, then months, then years. */
import { html, attrs } from "../core/element.js";
import { ibtn } from "./parts.js";
import { monthGrid, weekNames, monthName, addDays, addMonths, weekOf } from "./dates.js";
import { isoDay, date, toDate } from "../core/format.js";
import { rtl } from "../core/input.js";

const DAY = { weekday: "long", day: "numeric", month: "long", year: "numeric" };
const valid = (y, m, d) => { const x = new Date(y < 100 ? 2000 + y : y, m, d); return x.getMonth() === m && x.getDate() === d ? isoDay(x) : ""; };
/** limit("today") or an ISO day */
export const limit = (s) => (s === "today" ? isoDay(new Date()) : s);
/** parseDate("tomorrow" | "fri" | "12 may" | "3/4/27" | "+10") -> ISO day or "" */
export function parseDate(text) {
  const s = text.trim().toLowerCase().replace(/(\d)(st|nd|rd|th)\b/g, "$1").replace(/,/g, " "); const now = new Date(); const y = now.getFullYear();
  const rel = { today: 0, tomorrow: 1, yesterday: -1 }[s] ?? (/^\+\d+$/.test(s) ? +s : s.match(/^in (\d+) days?$/)?.[1]);
  if (rel != null) return isoDay(addDays(now, +rel));
  const w = s.replace(/^next /, ""); const day = w.length > 2 && Array.from({ length: 7 }, (_, i) => addDays(now, i + 1)).find((d) => date(d, { weekday: "long" }).toLowerCase().startsWith(w)); if (day) return isoDay(day);
  let m = s.match(/^(\d{4})-(\d{1,2})-(\d{1,2})$/); if (m) return valid(+m[1], m[2] - 1, +m[3]);
  m = s.match(/^(\d{1,2})[./\-\s](\d{1,2})(?:[./\-\s](\d{2,4}))?$/);
  if (m) { const monthFirst = new Intl.DateTimeFormat(document.documentElement.lang || undefined).formatToParts(now).find((p) => p.type === "month" || p.type === "day").type === "month"; const [a, b] = monthFirst ? [m[1], m[2]] : [m[2], m[1]]; return valid(+(m[3] || y), a - 1, +b); }
  const word = s.match(/\p{L}{3,}/u)?.[0]; const n = s.match(/\d+/g) || [];
  const mon = word ? Array.from({ length: 12 }, (_, i) => i).find((i) => date(new Date(2024, i, 1), { month: "long" }).toLowerCase().startsWith(word)) : undefined;
  return mon != null && n.length && n.length < 3 ? valid(+(n[1] || y), mon, +n[0]) : "";
}

/** calendar({cursor, page, view, from, to, min, max, months}) markup */
export function calendar({ cursor, page = cursor, view = "days", from, to, min, max, months = 1 }) {
  const d = toDate(page); const year = d.getFullYear(); const y0 = Math.floor(year / 12) * 12; const now = new Date();
  const off = (a, b = a) => Boolean((min && b < min) || (max && a > max));
  const big = (label, a, b, on) => html`<button type="button" class="lr-cal-big" data-go="${a}" data-act="jump"${attrs({ "aria-current": on && "true", disabled: off(a, b) })}>${label}</button>`;
  const day = (c) => { const mid = from && to && from !== to && c.iso >= from && c.iso <= to; const on = c.iso === from || c.iso === to; return html`<td role="gridcell" aria-selected="${String(Boolean(on || mid))}"${attrs({ "data-mid": mid && "", "data-from": mid && c.iso === from && "", "data-to": mid && c.iso === to && "" })}><button type="button"${attrs({ "data-day": c.iso, "data-act": "day", tabindex: c.iso === cursor ? "0" : "-1", "aria-label": date(c.iso, DAY), "aria-current": c.today && "date", "data-on": on && "", "aria-disabled": off(c.iso) && "true" })}>${c.day}</button></td>`; };
  const grid = (at, k) => { const cells = monthGrid(at); return html`<table class="lr-cal-grid" role="grid" aria-label="${monthName(at)}" data-key="m${k}"><thead><tr>${weekNames("short").map((w, i) => html`<th scope="col" abbr="${weekNames("long")[i]}">${w.slice(0, 2)}</th>`)}</tr></thead><tbody>${[0, 1, 2, 3, 4, 5].map((w) => html`<tr>${cells.slice(w * 7, w * 7 + 7).map((c) => (c.out ? html`<td></td>` : day(c)))}</tr>`)}</tbody></table>`; };
  const title = view === "days" ? monthName(d) : view === "months" ? year : `${y0} to ${y0 + 11}`;
  const nav = (n) => ibtn(n < 0 ? "chevron-left" : "chevron-right", n < 0 ? "Previous" : "Next", { act: n < 0 ? "prev" : "next", size: "sm" });
  return html`<div class="lr-cal" data-view="${view}"><header class="lr-cal-head">${nav(-1)}<button type="button" class="lr-title lr-cal-title" size="sm" data-act="zoom" aria-label="${title}, change ${view === "days" ? "month" : "year"}">${title}</button>${months > 1 && view === "days" && html`<p class="lr-title lr-cal-title" size="sm">${monthName(addMonths(d, 1))}</p>`}${nav(1)}</header>${view === "days" ? html`<div class="lr-cal-months">${Array.from({ length: months }, (_, k) => grid(addMonths(d, k), k))}</div>` : html`<div class="lr-cal-bigs">${Array.from({ length: 12 }, (_, i) => (view === "months" ? big(date(new Date(2024, i, 1), { month: "short" }), isoDay(new Date(year, i, 1)), isoDay(new Date(year, i + 1, 0)), year === now.getFullYear() && i === now.getMonth()) : big(y0 + i, `${y0 + i}-01-01`, `${y0 + i}-12-31`, y0 + i === now.getFullYear())))}</div>`}</div>`;
}

/** wires calendar() inside a control. c.state holds {cursor, page, view}; pick(iso) chooses */
export function calendarKeys(c, { pick, months = () => 1 }) {
  const s = c.state; const panel = c.$(".lr-pop"); const nth = (d) => +d.slice(0, 4) * 12 + +d.slice(5, 7);
  const keep = (d) => { const lo = limit(c.p.min); const hi = limit(c.p.max); return lo && d < lo ? lo : hi && d > hi ? hi : d; };
  /* with two months showing, only turn the page when the cursor leaves both */
  const go = (d, focus) => { s.cursor = keep(d); const k = nth(s.cursor) - nth(s.page); if (k < 0) s.page = s.cursor; else if (k >= months()) s.page = isoDay(addMonths(s.cursor, 1 - Math.min(months(), k))); c.refresh(); if (focus) c.$(`[data-day="${s.cursor}"]`)?.focus({ preventScroll: true }); };
  const turn = (n) => { const by = n * ({ months: 12, years: 144 }[s.view] || 1); s.page = keep(isoDay(addMonths(s.page, by))); go(isoDay(addMonths(s.cursor, by))); };
  c.on(panel, "click", (e) => {
    const t = e.target.closest("[data-act]"); if (!t) return; const act = t.dataset.act;
    if (act === "prev") turn(-1); else if (act === "next") turn(1);
    else if (act === "zoom") { s.view = s.view === "months" ? "years" : s.view === "years" ? "days" : "months"; c.refresh(); }
    else if (act === "jump") { s.view = s.view === "years" ? "months" : "days"; s.page = t.dataset.go; go(t.dataset.go, s.view === "days"); if (s.view === "months") c.$(".lr-cal-big:not(:disabled)")?.focus(); }
    else if (act === "day" && t.getAttribute("aria-disabled") !== "true") { s.cursor = t.dataset.day; pick(t.dataset.day); }
  });
  c.on(panel, "keydown", (e) => {
    const day = e.target.closest("[data-day]")?.dataset.day; const x = rtl(panel) ? -1 : 1;
    if (!day) { const all = c.$$(".lr-cal-big"); const i = all.indexOf(e.target); const d = { ArrowRight: x, ArrowLeft: -x, ArrowDown: 3, ArrowUp: -3 }[e.key]; if (i >= 0 && d) { e.preventDefault(); all[i + d]?.focus(); } return; }
    const week = weekOf(day).map(isoDay);
    const to = { ArrowRight: () => addDays(day, x), ArrowLeft: () => addDays(day, -x), ArrowDown: () => addDays(day, 7), ArrowUp: () => addDays(day, -7), Home: () => week[0], End: () => week[6], PageDown: () => addMonths(day, e.shiftKey ? 12 : 1), PageUp: () => addMonths(day, e.shiftKey ? -12 : -1) }[e.key];
    if (to) { e.preventDefault(); go(isoDay(to()), true); }
  });
}
