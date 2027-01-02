/* Household mechanics: sums with dates and money, fair turns, aisles, and the drawn things. */
import { html, raw, esc } from "../core/element.js";
import { ibtn } from "./parts.js";
import { feel } from "../core/feel.js";
import { isoDay, toDate, date } from "../core/format.js";
import { clamp } from "../core/input.js";
import { addDays, addMonths } from "./dates.js";
import { roam } from "./life.js";
import { far } from "./media.js";

/* ── days ───────────────────────────────────────────────────────────── */
export const today = () => isoDay();
export const plus = (iso, n) => isoDay(addDays(iso, n));
/** whole calendar days from a to b, safe across daylight saving */
export const between = (a, b) => Math.round((Date.parse(`${b}T00:00Z`) - Date.parse(`${a}T00:00Z`)) / 864e5);
export const shortDay = (iso) => date(iso, { day: "numeric", month: "short" });
/** "2026-03-04", or a number of days ago, or nothing (today) */
export const asDay = (s) => (/^\d{4}-\d\d-\d\d$/.test(s) ? s : plus(today(), -(parseInt(s, 10) || 0)));

const MONTHS = ["jan", "feb", "mar", "apr", "may", "jun", "jul", "aug", "sep", "oct", "nov", "dec"];
/** "1992-03-14", "03-14", "14 March 1992", "March 14" -> {y, m, d} or null */
export function readDay(s) {
  const t = String(s).trim(); let m = t.match(/^(?:(\d{4})-)?(\d\d?)-(\d\d?)$/); let y; let mo; let d;
  if (m) [, y, mo, d] = m;
  else if ((m = t.match(/^(\d\d?)(?:st|nd|rd|th)? ([a-z]{3,})\.?(?: (\d{4}))?$/i))) [d, mo, y] = [m[1], MONTHS.indexOf(m[2].slice(0, 3).toLowerCase()) + 1, m[3]];
  else if ((m = t.match(/^([a-z]{3,})\.? (\d\d?)(?:st|nd|rd|th)?,?(?: (\d{4}))?$/i))) [mo, d, y] = [MONTHS.indexOf(m[1].slice(0, 3).toLowerCase()) + 1, m[2], m[3]];
  else return null;
  return +mo >= 1 && +mo <= 12 && +d >= 1 && +d <= 31 ? { y: +y || 0, m: +mo, d: +d } : null;
}
/** the next time that day comes round, how far off it is, and the age reached */
export function birthday(b, from = today()) {
  const year = +from.slice(0, 4); const on = (y) => isoDay(new Date(y, b.m - 1, b.d));
  const next = on(year) < from ? on(year + 1) : on(year);
  return { next, days: between(from, next), age: b.y ? +next.slice(0, 4) - b.y : 0 };
}

/* ── money ──────────────────────────────────────────────────────────── */
export const PER_YEAR = { week: 52, month: 12, quarter: 4, year: 1 };
export const cycleOf = (s) => (/^w/i.test(s) ? "week" : /^q/i.test(s) ? "quarter" : /^(y|a)/i.test(s) ? "year" : "month");
export const cents = (s) => Math.round((parseFloat(String(s).replace(/[^\d.-]/g, "")) || 0) * 100);
/** totals in whole cents: a year is exact, a month is a twelfth of it */
export const totals = (subs) => { const year = subs.reduce((n, x) => n + x.cents * PER_YEAR[x.cycle], 0); return { year, month: Math.round(year / 12) }; };
/** first charge on or after `from`, keeping the day of the month the first one had */
export function nextCharge(anchor, cycle, from = today()) {
  const months = { month: 1, quarter: 3, year: 12 }[cycle]; let k = 0;
  const at = (n) => (months ? isoDay(addMonths(anchor, n * months)) : plus(anchor, n * 7));
  if (anchor < from) k = Math.max(0, months ? Math.floor(((toDate(from).getFullYear() - toDate(anchor).getFullYear()) * 12 + toDate(from).getMonth() - toDate(anchor).getMonth()) / months) : Math.floor(between(anchor, from) / 7));
  while (at(k) < from) k++;
  return at(k);
}
/** an all-day calendar reminder, downloaded as a file */
export function remind(title, iso) {
  const day = (d) => d.replaceAll("-", ""); const text = title.replace(/[\\;,]/g, "\\$&").replace(/\n/g, " ");
  const ics = ["BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//LRDL//home//EN", "BEGIN:VEVENT", `UID:${day(iso)}-${Math.random().toString(36).slice(2)}@lrdl`, `DTSTAMP:${day(today())}T000000Z`, `DTSTART;VALUE=DATE:${day(iso)}`, `DTEND;VALUE=DATE:${day(plus(iso, 1))}`, `SUMMARY:${text}`, "BEGIN:VALARM", "ACTION:DISPLAY", `DESCRIPTION:${text}`, "TRIGGER:PT9H", "END:VALARM", "END:VEVENT", "END:VCALENDAR"].join("\r\n");
  const a = Object.assign(document.createElement("a"), { href: URL.createObjectURL(new Blob([ics], { type: "text/calendar" })), download: "reminder.ics" });
  a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 4000);
  return ics;
}

/* ── fair turns ─────────────────────────────────────────────────────── */
/** who does what in week `n`: heaviest chores first, each to whoever has done least,
    and among equals to whoever has had that chore least. Same week, same answer */
export function rota(people, chores, n) {
  const load = people.map(() => 0); const had = chores.map(() => people.map(() => 0)); let out = [];
  const order = chores.map((_, i) => i).sort((a, b) => chores[b].effort - chores[a].effort || a - b);
  const weeks = ((n % 104) + 104) % 104;
  for (let w = 0; w <= weeks; w++) {
    const now = people.map(() => 0); out = [];
    for (const i of order) {
      let best = 0; const key = (p) => [now[p], had[i][p], load[p], (p - w - i + people.length * 200) % people.length];
      for (let p = 1; p < people.length; p++) { const a = key(p); const b = key(best); const d = a.findIndex((v, j) => v !== b[j]); if (d >= 0 && a[d] < b[d]) best = p; }
      out[i] = best; now[best] += chores[i].effort; load[best] += chores[i].effort; had[i][best]++;
    }
  }
  return out;
}

/* ── aisles ─────────────────────────────────────────────────────────── */
export const AISLES = [
  ["Fruit and veg", "mint", "apple|banana|lemon|lime|orange|berr|grape|pear|peach|mango|melon|avocado|tomato|potato|onion|garlic|carrot|pepper|lettuce|spinach|salad|cucumber|courgette|zucchini|broccoli|cauliflower|mushroom|ginger|herb|coriander|cilantro|basil|parsley|kale|leek|celery|squash|fruit|veg|rocket|chilli|spring onion|cabbage|aubergine"],
  ["Bakery", "sun", "bread|loaf|roll|bagel|croissant|bun|pitta|pita|wrap|tortilla|baguette|sourdough|muffin|cake|pastry|naan"],
  ["Dairy and eggs", "sky", "milk|cheese|butter|yog|cream|egg|feta|mozzarella|parmesan|cheddar|halloumi|paneer|tofu"],
  ["Meat and fish", "rust", "chicken|beef|pork|lamb|mince|sausage|bacon|ham|fish|salmon|tuna steak|prawn|shrimp|turkey|steak|cod|chorizo"],
  ["Frozen", "teal", "frozen|ice cream|peas|fish finger|sorbet|ice"],
  ["Drinks", "plum", "water|juice|coffee|tea|wine|beer|cider|squash drink|cola|lemonade|kombucha"],
  ["Household", "pink", "soap|toilet|loo|paper towel|kitchen roll|detergent|washing|bin bag|sponge|foil|cling|shampoo|toothpaste|deodorant|nappy|cat litter|dog food|cat food|batter(y|ies)|bulb|cleaner"],
  ["Cupboard", "sun", "rice|pasta|noodle|flour|sugar|oil|vinegar|salt|spice|sauce|stock|tin|can|bean|lentil|chickpea|oat|cereal|honey|jam|peanut|nut|chocolate|biscuit|crisp|passata|coconut|soy|miso|curry|cumin|paprika|mustard|mayo|ketchup"],
  ["Everything else", "ink", ""],
];
/* "peas" before "pea", "coconut milk" and "tomato passata" belong in the cupboard */
const FIRST = [[/coconut milk|passata|tinned|canned|stock|peanut butter|sauce|paste|crisps?/i, 7], [/frozen|ice cream/i, 4], [/cat (food|litter)|dog food|washing|toilet/i, 6]];
export function aisleOf(name) {
  for (const [re, i] of FIRST) if (re.test(name)) return i;
  /* the last word names the thing: "lemon cake" is bakery */
  const words = String(name).toLowerCase().split(/\s+/).reverse();
  for (const w of [...words, String(name).toLowerCase()]) for (let i = 0; i < AISLES.length - 1; i++) if (new RegExp(`^(?:${AISLES[i][2]})(?:e?s|y|ies|ghurt|urt|hurt)?$`).test(w)) return i;
  for (let i = 0; i < AISLES.length - 1; i++) if (new RegExp(`\\b(?:${AISLES[i][2]})`, "i").test(name)) return i;
  return AISLES.length - 1;
}

export { far };
/** arrows in two directions, except across the room where they belong to focus */
export const rove = (box, sel, current) => (far() ? Object.assign(() => {}, { sync() {} }) : roam(box, sel, current));

/* ── drawn things ───────────────────────────────────────────────────── */
const leaf = (x, y, a, len, w, sag) => `<g class="lr-hm-leaf" style="--a:${a}deg;--sag:${sag}deg;transform-origin:${x}px ${y}px"><path class="lr-hm-stem" d="M${x} ${y}Q${x} ${y - len * .6} ${x} ${y - len}"/><g class="lr-hm-blade" style="transform-origin:${x}px ${y - len}px"><path class="lr-hm-green" d="M${x} ${y - len + 3}C${x - w} ${y - len - 2} ${x - w * .8} ${y - len - w * 1.6} ${x} ${y - len - w * 2}C${x + w * .8} ${y - len - w * 1.6} ${x + w} ${y - len - 2} ${x} ${y - len + 3}Z"/><path class="lr-hm-vein" d="M${x} ${y - len}V${y - len - w * 1.3}"/></g></g>`;
const PLANTS = {
  leaf: () => [[-48, 30, 12], [46, 28, 12], [-22, 44, 14], [24, 40, 13], [2, 52, 14]].map(([a, l, w]) => leaf(60, 92, a, l, w, a < 0 ? -62 : 62)).join(""),
  fern: () => [-66, -40, -16, 10, 34, 62].map((a, i) => leaf(60, 92, a, 34 + (i % 3) * 9, 8, a < 0 ? -70 : 70)).join(""),
  flower: () => `${leaf(60, 92, -38, 22, 10, -55)}${leaf(60, 92, 40, 24, 10, 55)}<g class="lr-hm-leaf" style="--a:0deg;--sag:14deg;transform-origin:60px 92px"><path class="lr-hm-stem" d="M60 92Q57 70 60 48"/><g class="lr-hm-blade" style="transform-origin:60px 48px"><path class="lr-hm-stem" d="M60 48V32"/>${[0, 60, 120, 180, 240, 300].map((r) => `<ellipse class="lr-hm-petal" cx="60" cy="18" rx="8.5" ry="13" transform="rotate(${r} 60 31)"/>`).join("")}<circle class="lr-hm-heart" cx="60" cy="31" r="8"/></g></g>`,
  cactus: () => `<g class="lr-hm-cactus" style="transform-origin:60px 92px"><path class="lr-hm-green" d="M60 66H40Q33 66 33 59V48Q33 42 39 42T45 48V55H55Z"/><path class="lr-hm-green" d="M62 78H82Q88 78 88 71V60Q88 54 82 54T76 60V66H66Z"/><path class="lr-hm-green" d="M48 92V34Q48 22 60 22T72 34V92Z"/><path class="lr-hm-vein" d="M60 32V86M54 40v40M66 40v40"/></g><circle class="lr-hm-bloom" cx="60" cy="21" r="7"/>`,
};
export const PLANT_KINDS = Object.keys(PLANTS);
/** plant("fern", 0..1 thirst): the leaves hang as the thirst grows */
export const plant = (kind, thirst, tone) => html`<svg class="lr-hm-plant" viewBox="0 0 120 132" style="--droop:${clamp(thirst, 0, 1).toFixed(2)}" aria-hidden="true">${raw((PLANTS[kind] || PLANTS.leaf)())}<g tone="${tone}"><path class="lr-hm-pot" d="M37 96H83L78 124Q77 128 73 128H47Q43 128 42 124Z"/><rect class="lr-hm-pot" x="33" y="88" width="54" height="11" rx="5.5"/></g><g class="lr-hm-drops">${raw([44, 60, 76].map((x, i) => `<path style="--k:${i}" d="M${x} 6q6 8 6 11a6 6 0 0 1-12 0q0-3 6-11Z"/>`).join(""))}</g></svg>`;

/** a pet's head; `mood` 0..1 lifts the mouth and, for dogs, the tongue */
export function petHead(kind, mood) {
  const k = clamp(mood, 0, 1); const ear = { dog: '<path class="lr-hm-pet-ear" d="M32 34C10 30 4 62 14 76C24 84 34 66 36 52Z"/><path class="lr-hm-pet-ear" d="M88 34C110 30 116 62 106 76C96 84 86 66 84 52Z"/>', cat: '<path class="lr-hm-pet-ear" d="M24 56L22 12L54 32Z"/><path class="lr-hm-pet-ear" d="M96 56L98 12L66 32Z"/>', rabbit: '<path class="lr-hm-pet-ear" d="M48 40C26 32 24-2 38 2C50 4 56 20 56 36Z"/><path class="lr-hm-pet-ear" d="M72 40C94 32 96-2 82 2C70 4 64 20 64 36Z"/>' }[kind] || "";
  const eyes = k >= 1 ? '<path class="lr-hm-pet-line" d="M39 59q6-8 12 0M69 59q6-8 12 0"/>' : '<circle class="lr-hm-pet-dot" cx="45" cy="57" r="5"/><circle class="lr-hm-pet-dot" cx="75" cy="57" r="5"/>';
  return html`<svg class="lr-hm-pet-head" viewBox="0 0 120 110" aria-hidden="true">${raw(ear)}<ellipse class="lr-hm-pet-skin" cx="60" cy="64" rx="40" ry="38"/><ellipse class="lr-hm-pet-muzzle" cx="60" cy="80" rx="22" ry="17"/>${raw(eyes)}<path class="lr-hm-pet-dot" d="M53 70q7-4 14 0q-2 8-7 8t-7-8Z"/>${raw(k >= 1 && kind === "dog" ? '<path class="lr-hm-pet-tongue" d="M53 86q0 15 7 15t7-15Z"/>' : "")}<path class="lr-hm-pet-line" d="M60 77v8M46 ${86 - k * 3}Q53 ${86 + k * 6 - 2} 60 85Q67 ${86 + k * 6 - 2} 74 ${86 - k * 3}"/></svg>`;
}

const SHAPES = {
  tee: ["M72 44L50 52L34 82L54 92L62 80V140H138V80L146 92L166 82L150 52L128 44Q100 66 72 44Z", ""],
  shirt: ["M74 42L52 50L32 134L50 138L63 86V142H137V86L150 138L168 134L148 50L126 42L100 56Z", "M74 42L90 66L100 56L110 66L126 42M100 58V140"],
  jumper: ["M74 42Q52 46 48 60L30 134L52 140L64 92V142H136V92L148 140L170 134L152 60Q148 46 126 42Q100 62 74 42Z", "M64 132H136M31 124L53 130M169 124L147 130"],
  trousers: ["M64 136H136L148 258H116L100 172L84 258H52Z", "M64 148H136M100 148v24"],
  shorts: ["M64 136H136L148 200H108L100 172L92 200H52Z", "M64 148H136M100 148v24"],
  skirt: ["M68 136H132L162 226Q100 242 38 226Z", "M68 148H132M86 150L74 228M114 150L126 228"],
  sneakers: ["M50 262H78Q80 272 92 276Q96 286 88 288H46Q40 276 50 262ZM150 262H122Q120 272 108 276Q104 286 112 288H154Q160 276 150 262Z", "M44 281H93M156 281H107"],
  boots: ["M54 244H80V272Q94 274 94 288H50ZM146 244H120V272Q106 274 106 288H150Z", "M52 280H93M148 280H107"],
  coat: ["M74 40L48 50L22 158L44 164L58 100L52 214H88L90 66ZM126 40L152 50L178 158L156 164L142 100L148 214H112L110 66Z", "M74 40L90 66M126 40L110 66M58 160h18M124 160h18"],
  jacket: ["M74 40L48 50L26 140L48 146L60 98V156H88L90 66ZM126 40L152 50L174 140L152 146L140 98V156H112L110 66Z", "M74 40L90 66M126 40L110 66M60 144h28M112 144h28"],
};
export const SHAPE_SLOT = { coat: "layer", jacket: "layer", tee: "top", shirt: "top", jumper: "top", trousers: "bottom", shorts: "bottom", skirt: "bottom", sneakers: "shoes", boots: "shoes" };
const piece = (x) => (x && SHAPES[x.shape] ? `<g class="lr-hm-garment" data-slot-of="${SHAPE_SLOT[x.shape]}" tone="${x.tone}"><path class="lr-hm-cloth" d="${SHAPES[x.shape][0]}"/><path class="lr-hm-seam" d="${SHAPES[x.shape][1]}"/></g>` : "");
/** the outfit on a hanger, bottom layer first */
export const outfit = (o, label) => html`<svg class="lr-hm-outfit" viewBox="0 0 200 300" role="img" aria-label="${label}"><path class="lr-hm-hanger" d="M100 34V24q0-6 6-8t3-9q-8-6-14 3M100 34L66 46M100 34l34 12"/>${raw([o.shoes, o.bottom, o.top, o.layer].map(piece).join(""))}</svg>`;
export const garment = (x) => html`<svg class="lr-hm-swatch" viewBox="${{ layer: "18 34 164 184", top: "26 36 148 112", bottom: "36 130 128 132", shoes: "40 240 120 54" }[SHAPE_SLOT[x.shape]] || "0 0 200 300"}" aria-hidden="true">${raw(piece(x))}</svg>`;

/** a cake with one candle a year, up to a sensible fire risk */
export function cake(age, lit) {
  const n = clamp(age || 3, 1, 12); const w = 100 / n;
  return html`<svg class="lr-hm-cake" viewBox="0 0 140 112" aria-hidden="true">${raw(Array.from({ length: n }, (_, i) => { const x = 20 + w * (i + .5); return `<rect class="lr-hm-candle" x="${x - 2.5}" y="30" width="5" height="24" rx="2.5"/>${lit ? `<path class="lr-hm-flame" style="--k:${i % 4};transform-origin:${x}px 28px" d="M${x} 13q6 8 4 12a4.500 4.500 0 0 1-8 0q-2-4 4-12Z"/>` : `<path class="lr-hm-smoke" d="M${x} 27q-4-5 0-9t0-8"/>`}`; }).join(""))}<path class="lr-hm-sponge" d="M14 62Q14 52 24 52H116Q126 52 126 62V100H14Z"/><path class="lr-hm-icing" d="M14 66V62Q14 52 24 52H116Q126 52 126 62V66q-6 12-14 0q-7 16-16 0q-8 10-16 0q-8 18-18 0q-8 11-16 0q-8 15-16 0q-8 11-16 0Z"/><path class="lr-hm-plate" d="M4 101H136"/></svg>`;
}

/** a case that fills as you pack */
export const suitcase = (k, id) => html`<svg class="lr-hm-case" viewBox="0 0 160 140" aria-hidden="true"><path class="lr-hm-case-handle" d="M56 34V20q0-9 9-9h30q9 0 9 9v14"/><clipPath id="${id}"><rect x="10" y="32" width="140" height="96" rx="22"/></clipPath><rect class="lr-hm-case-body" x="10" y="32" width="140" height="96" rx="22"/><g clip-path="url(#${id})"><rect class="lr-hm-case-fill" x="0" y="32" width="160" height="96" style="transform:translateY(${((1 - clamp(k, 0, 1)) * 96).toFixed(1)}px)"/></g><rect class="lr-hm-case-edge" x="10" y="32" width="140" height="96" rx="22"/><path class="lr-hm-case-edge" d="M42 32V128M118 32V128"/><circle class="lr-hm-case-wheel" cx="34" cy="132" r="6"/><circle class="lr-hm-case-wheel" cx="126" cy="132" r="6"/></svg>`;

/* ── fields ─────────────────────────────────────────────────────────── */
/** a tick box that draws its own tick */
export const tick = (on, label, o = {}) => html`<button type="button" class="lr-hm-tick" role="checkbox" aria-checked="${String(Boolean(on))}" aria-label="${label}" data-act="${o.act}"${o.i == null ? "" : raw(` data-i="${o.i}"`)} data-feel="${on ? "tap" : "success"}"><svg class="lr-hm-mark" viewBox="0 0 24 24" aria-hidden="true"><path d="M5.5 12.6l4.3 4.3 8.8-9.6" pathLength="1"/></svg></button>`;
/** addField({placeholder, label}) + addOn(c, read, add): one line in, the understood words tinted */
export const addField = (o) => html`<form class="lr-control lr-hm-add" novalidate><span class="lr-hm-box"><span class="lr-hm-ink" data-own aria-hidden="true"></span><input type="text" placeholder="${o.placeholder}" aria-label="${o.label}" autocomplete="off" enterkeyhint="done"></span>${ibtn("plus", o.label, { act: "add", size: "sm", type: "submit" })}</form>`;
export function addOn(c, read, add) {
  const form = c.$(".lr-hm-add"); const input = form.querySelector("input"); const ink = form.querySelector(".lr-hm-ink"); let n = 0;
  const paint = () => { const s = input.value; const marks = read(s).marks.sort((a, b) => a[0] - b[0]); let i = 0; let out = ""; for (const [a, b, tone] of marks) { out += `${esc(s.slice(i, a))}<mark tone="${tone}">${esc(s.slice(a, b))}</mark>`; i = b; } ink.innerHTML = out + esc(s.slice(i)); ink.scrollLeft = input.scrollLeft; if (marks.length > n) feel("tick"); n = marks.length; };
  c.on(form, "input", (e) => { e.stopPropagation(); paint(); }); c.on(form, "change", (e) => e.stopPropagation()); c.on(input, "scroll", () => { ink.scrollLeft = input.scrollLeft; });
  c.on(form, "submit", (e) => { e.preventDefault(); e.stopPropagation(); if (!input.value.trim()) return input.focus(); if (add(read(input.value), input.value) !== false) { input.value = ""; n = 0; paint(); } input.focus(); });
}
