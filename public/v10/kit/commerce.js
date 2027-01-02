/* What shops, banks and kitchens share: exact money, rolling figures, one cart
   per page, choice groups, product drawings, a scrubbable trend and the card face. */
import { html, raw, attrs, cx } from "../core/element.js";
import { store } from "../core/store.js";
import { tween, animate, unit, still } from "../core/motion.js";
import { roving, clamp } from "../core/input.js";
import { feel } from "../core/feel.js";
import { toast } from "../core/overlay.js";
import { money, hash, num } from "../core/format.js";
import { ibtn, icon } from "./parts.js";
import { spark } from "./chart.js";
import { art } from "./art.js";
import { range } from "./controls.js";

/* ── money ──────────────────────────────────────────────────────────── */
export const amount = (v) => (typeof v === "number" ? v : parseFloat(String(v).replace(/[^\d.-]/g, ""))) || 0;
export const places = (cur = "USD") => { try { return new Intl.NumberFormat("en", { style: "currency", currency: cur }).resolvedOptions().maximumFractionDigits; } catch { return 2; } };
/** round to the currency's smallest coin, halves away from zero, without float drift */
export const round = (v, cur) => { const k = 10 ** places(cur); return (Math.sign(v) * Math.round(+(Math.abs(v) * k).toFixed(6))) / k || 0; };
/** cash(12.5, "EUR", "trim|sign") */
export const cash = (v, cur = "USD", how = "") => { const o = { cents: !/trim/.test(how || ""), ...(/sign/.test(how) && { signDisplay: "exceptZero" }) }; try { return money(v || 0, cur, o); } catch { return num(v || 0, { minimumFractionDigits: 2 }); } };
export const hush = () => Boolean(store.get("private"));
const print = (v, cur, how) => { if (hush() && /secret|big/.test(how)) return "••••"; const s = cash(v, cur, how); const m = /big/.test(how) && s.match(/^(.*?)([.,]\d{1,3})(\D*)$/); return m && places(cur) ? html`${m[1]}<small>${m[2]}${m[3]}</small>` : s; };
/** seg(): the shared segmented control, one line */
export const seg = (label, items, value) => html`<lr-segmented aria="${label}" value="${value}" items="${items.map(([v, l]) => `${l}|${v}`).join(";")}"></lr-segmented>`;
/** fig(12.5, cur, "big|secret|trim|sign"): a figure that rolls to its next value. "big" and "secret" obey the privacy switch */
export const fig = (v, cur, how = "") => html`<span class="lr-cash" dir="ltr" data-own data-n="${v}"${attrs({ "data-cur": cur, "data-how": how })}>${print(v, cur, how)}</span>`;
/** huge(v, cur, {how}): the focal amount, sized so any number of digits fits its container */
export const huge = (v, cur, o = {}) => html`<span class="${cx("lr-num lr-fit", o.cls)}" style="--len:${hush() ? 6 : Math.max(5, cash(v, cur, o.how).length)}">${fig(v, cur, o.how || "big")}</span>`;
const shown = new WeakMap();
export function roll(c) {
  for (const el of c.$$(".lr-cash")) {
    const to = +el.dataset.n; const was = shown.get(el); if (!was) { shown.set(el, { v: to, to }); continue; }
    if (was.to === to) continue;
    was.stop?.(); was.to = to; const { cur, how } = el.dataset;
    was.stop = tween(was.v, to, (v) => { was.v = v; el.innerHTML = String(html`${print(round(v, cur), cur, how)}`); }, { ms: 520 });
  }
}

/* ── choice groups ──────────────────────────────────────────────────── */
/** choose("size", "Size", [{v, label, out, tone, css}], value, {swatch}) */
export const choose = (name, label, items, value, o = {}) => html`<div class="${cx("lr-cluster", o.swatch ? "lr-cm-hues" : "lr-cm-opts")}" role="radiogroup" aria-label="${label}" data-pick="${name}">${items.map((i) => { const v = i.v ?? i.label; const a = { type: "button", role: "radio", "aria-checked": String(v === value), "aria-disabled": i.out ? "true" : null, "data-v": v, "data-key": v }; return o.swatch ? html`<button class="lr-cm-hue"${attrs({ ...a, ...paint(i.tone), "aria-label": i.label + (i.out ? ", sold out" : "") })}></button>` : html`<button class="lr-chip"${attrs({ ...a, "aria-label": i.out ? `${i.label}, sold out` : i.aria })}><span>${i.label}</span></button>`; })}</div>`;
/** live(c, {size: fn}): wires choice groups and rolling figures. Call the result after each render */
export function live(c, on = {}) {
  const wired = new Map();
  c.on(c.el, "click", (e) => { const t = e.target.closest("[role=radio][data-v]"); if (t && t.getAttribute("aria-disabled") !== "true") on[t.closest("[data-pick]")?.dataset.pick]?.(t.dataset.v, t); });
  const tick = () => { for (const box of c.$$("[data-pick]")) if (wired.has(box)) wired.get(box).sync(); else wired.set(box, roving(box, "[role=radio]", { current: "[aria-checked=true]", onMove: (el) => el.click() })); roll(c); };
  c.state.tick = tick; tick();
}
export const ticked = (c) => c.state.tick?.();
/** paint("mint" | "#abc") -> attributes that give an element that tone */
const NAMED = /^(rust|sun|sky|mint|plum|pink|teal|ink|bad|accent)$/;
export const paint = (t) => (!t ? {} : NAMED.test(t) ? { tone: t } : { tone: "own", style: `--tone:${t}` });

/** qty(2, "Market tote", {i, min}) minus, number, plus. At the minimum the minus becomes a bin when `bin` is set */
export const qty = (n, label, o = {}) => html`<span class="lr-qty" role="group" aria-label="${label}">${ibtn(o.bin && n <= 1 ? "trash-2" : "minus", o.bin && n <= 1 ? `Remove ${label}` : `Less ${label}`, { act: "less", i: o.i, size: "sm", disabled: !o.bin && n <= (o.min ?? 1) })}<output class="lr-tab">${o.text || n}</output>${ibtn("plus", `More ${label}`, { act: "more", i: o.i, size: "sm", disabled: n >= (o.max ?? 999) })}</span>`;
export const truthy = (v) => Boolean(v) && !/^(0|no|false|-)$/i.test(v);
export const lines = (items, cur) => round(items.reduce((s, i) => s + round(i.price * i.qty, cur), 0), cur);

/* ── the cart: one list per name, shared by every tag on the page ───── */
export const basket = (name = "cart") => {
  const key = `cart:${name}`; const items = () => store.get(key) || [];
  return {
    items, has: () => store.has(key), set: (v) => store.set(key, v), on: (fn) => store.on(key, fn),
    get code() { return store.get(`${key}:code`) || ""; }, set code(v) { store.set(`${key}:code`, v); store.set(key, [...items()]); },
    count: (id) => items().filter((i) => !id || i.id === id).reduce((s, i) => s + i.qty, 0),
    put(item, d = 1) { const all = items(); const had = all.find((i) => i.id === item.id); store.set(key, had ? all.map((i) => (i === had ? { ...i, qty: i.qty + d } : i)).filter((i) => i.qty > 0) : d > 0 ? [...all, { ...item, qty: d }] : all); },
  };
};
/** totals(): the one place discounts, delivery and tax are worked out */
export function totals({ items, code = "", codes = [], shipping = 0, freeOver = 0, tax = 0, currency }) {
  const r = (v) => round(v, currency); const sub = lines(items, currency);
  const deal = codes.find((x) => x.code && x.code.toLowerCase() === code.toLowerCase()); const ship = /ship|deliver/i.test(deal?.off || "");
  const off = deal && !ship ? Math.min(sub, r(/%/.test(deal.off) ? sub * amount(deal.off) / 100 : amount(deal.off))) : 0;
  const free = ship || (freeOver > 0 && sub - off >= freeOver); const post = items.length && !free ? r(shipping) : 0; const duty = r((sub - off) * tax / 100);
  return { sub, off, deal, free, post, tax: duty, total: r(sub - off + post + duty) };
}
export const sums = (t, { currency: cur, shipping, tax }) => html`<dl class="lr-sums">${(t.off || t.post || t.tax || t.free) && html`<div><dt>Subtotal</dt><dd>${fig(t.sub, cur)}</dd></div>`}${t.off > 0 && html`<div><dt>Code ${t.deal.code}</dt><dd>${fig(-t.off, cur)}</dd></div>`}${(shipping > 0 || t.free) && html`<div><dt>Delivery</dt><dd>${t.post ? fig(t.post, cur) : "Free"}</dd></div>`}${t.tax > 0 && html`<div><dt>Tax ${num(tax)}%</dt><dd>${fig(t.tax, cur)}</dd></div>`}<div class="lr-sums-total"><dt>Total</dt><dd class="lr-num">${fig(t.total, cur)}</dd></div></dl>`;
/** fly(from, name): the thing you bought arcs into the cart. With no cart in view, a toast says so */
export function fly(from, name, label) {
  const to = [...document.querySelectorAll(`[data-cart="${CSS.escape(name)}"]`)].find((x) => { const r = x.getBoundingClientRect(); return r.width && r.bottom > 0 && r.top < innerHeight && r.right > 0 && r.left < innerWidth; });
  feel("success"); if (!to) { toast({ text: `${label} is in your cart`, icon: "shopping-bag", tone: "mint", ms: 2200 }); return; }
  if (still() || !from) { animate(to, "bump"); return; }
  const a = from.getBoundingClientRect(); const b = to.getBoundingClientRect(); const s = 88 * unit(); const x = a.left + a.width / 2 - s / 2; const y = a.top + a.height / 2 - s / 2; const dx = b.left + b.width / 2 - s / 2 - x; const dy = b.top + b.height / 2 - s / 2 - y; const lift = Math.min(-60 * unit(), dy - 60 * unit());
  const box = document.createElement("div"); box.className = "lr-fly"; box.setAttribute("aria-hidden", "true"); const host = from.closest("[tone]"); if (host) { box.setAttribute("tone", host.getAttribute("tone")); box.style.cssText = host.style.cssText; } box.style.cssText += `;left:${x}px;top:${y}px;width:${s}px;height:${s}px`; const pic = from.querySelector("svg.lr-good,.lr-art")?.cloneNode(true); if (pic) box.append(pic); document.body.append(box);
  const k = 620; animate(box, [{ translate: "0 0" }, { translate: `${dx}px 0` }], { ms: k, easing: "linear" });
  box.animate([{ transform: "translateY(0) scale(1.15)", easing: "cubic-bezier(.3,0,.6,1)" }, { transform: `translateY(${lift}px) scale(.8)`, offset: dy < 0 ? .7 : .35, easing: "cubic-bezier(.5,0,.9,.6)" }, { transform: `translateY(${dy}px) scale(.18)` }], { duration: k }).finished.then(() => { box.remove(); animate(to, "bump", { ms: 340 }); feel("drop"); }, () => box.remove());
}

/* ── product drawings: one line weight, coloured by --tone ──────────── */
const B = "var(--good)"; const P = "var(--art-paper)"; const S = "var(--sun)"; const N = 'fill="none"';
const strap = (d, w = 22) => `<path d="${d}" ${N} stroke-width="${w}"/><path d="${d}" ${N} stroke-width="${w - 11}" style="stroke:${P}"/>`;
const GOODS = {
  tote: `${strap("M150 176V118a50 54 0 0 1 100 0V176")}<path d="M88 148H312L334 334Q337 362 308 362H92Q63 362 66 334Z" fill="${B}"/><path d="M84 184H316" ${N} stroke-dasharray="1 13"/>${strap("M150 236V130")}${strap("M250 236V130")}<rect x="164" y="262" width="72" height="50" rx="14" fill="${S}"/><path d="M182 288h36"/>`,
  sneaker: `<path d="M50 292C44 236 56 184 84 150Q92 141 102 149C118 163 142 160 154 142Q162 131 172 143C196 178 228 210 276 222C326 234 352 250 354 292Z" fill="${B}"/><path d="M276 222C326 234 352 250 354 292H270Q262 250 276 222Z" fill="${P}"/><path d="M58 220Q92 226 104 292H50Q46 252 58 220Z" fill="${S}"/><path d="M170 186l30-22M194 210l30-24M222 228l26-26"/><path d="M128 292Q156 232 214 256"/><path d="M44 284H350Q366 284 366 300V308Q366 334 338 334H72Q40 334 40 302Q40 284 44 284Z" fill="${P}"/><path d="M42 308H365"/>`,
  bottle: `<path d="M172 96V72Q172 44 200 44T228 72V96" fill="${S}"/><rect x="158" y="86" width="84" height="38" rx="15" fill="${S}"/><path d="M162 124H238Q240 148 260 160Q276 170 276 196V330Q276 362 244 362H156Q124 362 124 330V196Q124 170 140 160Q160 148 162 124Z" fill="${B}"/><path d="M124 226H276V298H124Z" fill="${P}"/><path d="M124 262q19-17 38 0t38 0t38 0t38 0"/><path d="M150 188v10" stroke-width="9" style="stroke:${P}"/>`,
  mug: `<path d="M270 196H300Q346 196 346 242T300 288H266" ${N} stroke-width="32"/><path d="M270 196H300Q346 196 346 242T300 288H266" ${N} stroke-width="20" style="stroke:${B}"/><path d="M82 152H280V296Q280 350 226 350H136Q82 350 82 296Z" fill="${B}"/><ellipse cx="181" cy="152" rx="99" ry="22" fill="${P}"/><path d="M82 262Q130 236 181 262T280 262V296Q280 350 226 350H136Q82 350 82 296Z" fill="${P}"/><path d="M146 104q-16-20 0-40M184 96q-16-20 0-40M222 104q-16-20 0-40" ${N}/>`,
  lamp: `<path d="M216 190L300 330H132Z" fill="${S}" stroke="none" opacity=".5"/><path d="M128 346L92 196L206 92" ${N} stroke-width="17"/><path d="M128 346L92 196L206 92" ${N} stroke-width="6" style="stroke:${P}"/><circle cx="92" cy="196" r="14" fill="${P}"/><path d="M176 66Q230 48 268 96L292 158Q296 172 282 176L160 202Q146 204 146 190Z" fill="${B}"/><path d="M182 197q8 28 36 20t24-34Z" fill="${S}"/><path d="M62 362Q62 334 90 334H170Q198 334 198 362Z" fill="${B}"/>`,
  headphones: `<path d="M84 236V200a116 116 0 0 1 232 0V236" ${N} stroke-width="32"/><path d="M84 236V200a116 116 0 0 1 232 0V236" ${N} stroke-width="20" style="stroke:${B}"/><path d="M120 110Q200 46 280 110" ${N}/><rect x="108" y="212" width="38" height="120" rx="18" fill="${P}"/><rect x="254" y="212" width="38" height="120" rx="18" fill="${P}"/><rect x="54" y="206" width="66" height="132" rx="30" fill="${B}"/><rect x="280" y="206" width="66" height="132" rx="30" fill="${B}"/><circle cx="87" cy="304" r="9" fill="${S}"/>`,
  tee: `<path d="M146 76L68 112Q52 120 56 136L72 190Q76 204 92 200L118 192V326Q118 344 136 344H264Q282 344 282 326V192L308 200Q324 204 328 190L344 136Q348 120 332 112L254 76Q200 122 146 76Z" fill="${B}"/><path d="M146 76Q200 122 254 76M134 82Q200 144 266 82" ${N}/><path d="M118 192V150M282 192V150"/><circle cx="200" cy="222" r="36" fill="${S}"/><path d="M166 232q17-16 34 0t34 0" ${N}/>`,
  radio: `<path d="M252 128L312 46" stroke-width="9"/><circle cx="314" cy="44" r="9" fill="${S}"/><rect x="54" y="126" width="292" height="214" rx="44" fill="${B}"/><circle cx="146" cy="234" r="66" fill="${P}"/><circle cx="146" cy="234" r="42" ${N}/><circle cx="146" cy="234" r="14" fill="${S}"/><rect x="238" y="166" width="78" height="46" rx="14" fill="${P}"/><path d="M264 166v46" style="stroke:var(--bad)"/><circle cx="257" cy="268" r="21" fill="${S}"/><circle cx="304" cy="268" r="12" fill="${P}"/><path d="M257 268v-20"/>`,
};
const WORDS = { tote: /tote|bag|sack|purse/i, sneaker: /shoe|sneaker|runner|boot|trainer/i, bottle: /bottle|flask/i, mug: /mug|cup/i, lamp: /lamp|light/i, headphones: /head|ear|phones/i, tee: /tee|shirt|top|jumper/i, radio: /radio|speaker/i };
const kindOf = (seed) => GOODS[seed] ? seed : Object.keys(WORDS).find((k) => WORDS[k].test(seed)) || Object.keys(GOODS)[hash(seed) % 8];
/** good("Market tote", {view}): view 0 whole, 1 close up, 2 a row of them */
export const good = (seed, { view = 0, alt = "" } = {}) => { const body = GOODS[kindOf(seed)]; const shade = '<ellipse cx="200" cy="362" rx="142" ry="12" fill="var(--art-ink)" stroke="none" opacity=".2"/>'; return html`<svg class="lr-good" viewBox="${["0 0 400 400", "96 96 176 176", "0 0 400 400"][view]}" preserveAspectRatio="xMidYMid ${view === 1 ? "slice" : "meet"}"${attrs(alt ? { role: "img", "aria-label": alt } : { "aria-hidden": "true" })}><g fill="none" stroke="var(--art-ink)" stroke-width="5.5" stroke-linecap="round" stroke-linejoin="round">${raw(view === 2 ? `<g transform="translate(-30 30) scale(.62)">${shade}${body}</g><g transform="translate(182 30) scale(.62)">${shade}${body}</g><g transform="translate(64 128) scale(.68)">${shade}${body}</g>` : shade + body)}</g></svg>`; };
/** shot({image, art, name}): the photo if there is one, otherwise the drawing */
export const shot = (i, o = {}) => (i.image ? html`<img class="lr-shot" src="${i.image}" alt="${o.alt || ""}" loading="lazy">` : i.food ? art(i.art, { kind: "bowl", ar: "1/1" }) : good(i.art || i.name || "tote", o));
export const thumb = (i) => html`<span class="lr-thumbnail" aria-hidden="true"${attrs(paint(i.tone || "sun"))}>${shot(i)}</span>`;

/* ── trend: a sparkline you can run a finger along ──────────────────── */
const H = 96;
export const trend = (v, label) => (v.length > 1 ? html`<div class="lr-trend" dir="ltr" data-own>${spark(v, { h: H })}<span class="lr-trend-at" aria-label="${label}"><i></i></span></div>` : "");
/** wireTrend(c, {points, text(i), at(i|null)}) */
export function wireTrend(c, { points, text, at }) {
  const box = c.$(".lr-trend"); if (!box || box.__on) return; box.__on = true; let i = points().length - 1;
  const put = (k) => { const v = points(); const thumb = box.querySelector(".lr-trend-at"); i = clamp(k ?? v.length - 1, 0, v.length - 1); const lo = Math.min(...v); const hi = Math.max(...v); thumb.style.cssText = `--x:${(i / (v.length - 1)) * 100}%;--y:${((H - 4 - ((v[i] - lo) / (hi - lo || 1)) * (H - 8)) / H) * 100}%`; box.toggleAttribute("data-at", k != null); at(k == null ? null : i); };
  const wire = () => { const thumb = box.querySelector(".lr-trend-at"); if (!thumb || thumb.__on) return; thumb.__on = true; c.cleanup(range(box, { thumb, min: 0, max: () => points().length - 1, get: () => i, set: put, text })); put(null); };
  const hover = (e) => { if (e.pointerType === "touch") return; const r = box.getBoundingClientRect(); const k = Math.round(clamp((e.clientX - r.left) / r.width, 0, 1) * (points().length - 1)); if (k !== i || !box.hasAttribute("data-at")) { put(k); feel("tick"); } };
  c.on(box, "pointermove", hover); c.on(box, "pointerleave", () => put(null)); c.on(box, "pointerup", (e) => { if (e.pointerType === "touch") put(null); }); c.on(box, "focusout", () => put(null));
  wire(); return wire;
}

/* ── payment card ───────────────────────────────────────────────────── */
export const digits = (s) => String(s).replace(/\D/g, "");
export const brandOf = (n) => ({ 4: "Visa", 5: "Mastercard", 2: "Mastercard", 3: "Amex", 6: "Discover" }[digits(n)[0]] || "");
export const grouped = (n) => { n = digits(n); return (/^3[47]/.test(n) ? [n.slice(0, 4), n.slice(4, 10), n.slice(10, 15)] : n.slice(0, 19).match(/.{1,4}/g) || []).filter(Boolean).join(" "); };
/** cardFace({bank, brand, number, name, expiry, cvc}): both sides; flips on [data-flip] */
export const cardFace = (o) => html`<div class="lr-plastic"${attrs(paint(o.tone || "plum"))}><div class="lr-plastic-in"><div class="lr-plastic-front"><svg class="lr-plastic-art" viewBox="0 0 320 200" preserveAspectRatio="xMaxYMax slice" aria-hidden="true"><circle cx="262" cy="196" r="150"/><circle cx="262" cy="196" r="104"/><circle cx="262" cy="196" r="58"/></svg><span class="lr-plastic-bank">${o.bank}</span><span class="lr-plastic-chip" aria-hidden="true"><i></i></span><span class="lr-plastic-no lr-tab" dir="ltr" data-own>${o.number}</span><span class="lr-plastic-foot"><span class="lr-ellip">${o.name}</span><span class="lr-tab" dir="ltr" data-own>${o.expiry}</span><span>${o.brand}</span></span></div><div class="lr-plastic-back" aria-hidden="true"><i class="lr-plastic-strip"></i><span class="lr-plastic-cvc lr-tab" dir="ltr">${o.cvc}</span><span class="lr-plastic-note">${o.note}</span></div>${o.over}</div></div>`;

/* ── barcode: real Code 39, so a scanner reads it ───────────────────── */
const C39 = "0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ-. *"; const BITS = "1g812p9s1d8g3411842s7d21940p7s2g0d7g240s771v8y0j7m2a077a1y0map5dcg41b45s3pas5g44";
export function barcode(text, { label = "" } = {}) {
  const s = `*${String(text).toUpperCase().replace(/[^0-9A-Z\-. ]/g, "-")}*`; let x = 0; let d = "";
  for (const ch of s) { const b = parseInt(BITS.substr(C39.indexOf(ch) * 2, 2), 36); for (let i = 8; i >= 0; i--) { const w = b >> i & 1 ? 2.5 : 1; if (!(i % 2)) d += `M${x} 0h${w}v40h-${w}z`; x += w; } x += 1; }
  return html`<svg class="lr-rc-bars" viewBox="0 0 ${x - 1} 40" preserveAspectRatio="none" role="img" aria-label="${label || `Barcode ${text}`}"><path d="${d}"/></svg>`;
}
export { icon };
