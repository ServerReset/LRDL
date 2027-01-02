/* Month maths for calendars, pickers, habit grids. */
import { isoDay, date, toDate } from "../core/format.js";
export const addDays = (d, n) => { const x = new Date(toDate(d)); x.setDate(x.getDate() + n); return x; };
export const addMonths = (d, n) => { const x = new Date(toDate(d)); const day = x.getDate(); x.setDate(1); x.setMonth(x.getMonth() + n); x.setDate(Math.min(day, new Date(x.getFullYear(), x.getMonth() + 1, 0).getDate())); return x; };
export const firstDay = () => { try { const l = new Intl.Locale(document.documentElement.lang || navigator.language); return (l.getWeekInfo?.() || l.weekInfo)?.firstDay % 7 || 0; } catch { return 0; } };
/** monthGrid(date) -> 42 cells {date, iso, day, out, today} */
export function monthGrid(d) { d = toDate(d); const first = new Date(d.getFullYear(), d.getMonth(), 1); const lead = (first.getDay() - firstDay() + 7) % 7; const today = isoDay(new Date()); return Array.from({ length: 42 }, (_, i) => { const x = addDays(first, i - lead); const iso = isoDay(x); return { date: x, iso, day: x.getDate(), out: x.getMonth() !== d.getMonth(), today: iso === today }; }); }
/** weekNames("short") in locale order */
export const weekNames = (w = "short") => Array.from({ length: 7 }, (_, i) => date(new Date(2024, 0, 7 + firstDay() + i), { weekday: w }));
export const weekOf = (d) => { d = toDate(d); return Array.from({ length: 7 }, (_, i) => addDays(d, i - ((d.getDay() - firstDay() + 7) % 7))); };
export const sameDay = (a, b) => isoDay(a) === isoDay(b);
export const monthName = (d) => date(d, { month: "long", year: "numeric" });
