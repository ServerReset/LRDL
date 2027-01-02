/* Mechanics behind the marketing family: fitted type, moving belts, hole-free
   grids, split-flap digits, drawn bursts, wordmarks and portraits. */
import { html, raw, ctxOf } from "../core/element.js";
import { hash, TONES } from "../core/format.js";
import { animate, still, onSize, onVisible, tween, every, unit } from "../core/motion.js";
import { rtl } from "../core/input.js";
import { prefs } from "../core/prefs.js";
import { ibtn } from "./parts.js";

const r1 = (n) => +n.toFixed(1);
/** say("Lock it *up*") -> the starred part becomes the light italic aside */
export const say = (t) => String(t).split(/\*([^*]+)\*/).map((x, i) => (i % 2 ? html`<em>${x}</em>` : x));
/** "Pricing=/pricing" -> {label, href} */
export const link = (s) => { const i = String(s).indexOf("="); return i < 0 ? { label: String(s).trim(), href: "#" } : { label: s.slice(0, i).trim(), href: s.slice(i + 1).trim() || "#" }; };

/* ── fitted type ─────────────────────────────────────────────────────── */
const seg = Intl.Segmenter ? new Intl.Segmenter(undefined, { granularity: "grapheme" }) : null;
export const graphemes = (s) => (seg ? [...seg.segment(s)].map((x) => x.segment) : [...s]);
/* scripts whose letters join or stack must stay whole */
const JOINED = /[\p{Script=Arabic}\p{Script=Syriac}\p{Script=Devanagari}\p{Script=Bengali}\p{Script=Thai}\p{Script=Khmer}]/u;
export const letters = (text) => raw(text.split(" ").filter(Boolean).map((w) => `<span class="lr-word">${(JOINED.test(w) ? [w] : graphemes(w)).map((g) => html`<span class="lr-letter">${g}</span>`).join("")}</span>`).join(" "));
/** ruler(host, cls) -> width(word) at 100px, measured in the real font */
export function ruler(host, cls) {
  const probe = Object.assign(document.createElement("span"), { className: `${cls} lr-ruler` }); probe.setAttribute("aria-hidden", "true"); host.append(probe); const memo = new Map();
  return Object.assign((w) => { if (!memo.has(w)) { probe.textContent = w === " " ? "n n" : w; let v = probe.getBoundingClientRect().width; if (w === " ") { probe.textContent = "nn"; v -= probe.getBoundingClientRect().width; } memo.set(w, v); } return memo.get(w); }, { done: () => probe.remove() });
}
/** fitLines(text, {width, avail, cap, min, hold}) -> {lines, size}: the largest type that fills
    `avail`, broken into balanced lines only below `hold` and when clearly bigger */
export function fitLines(text, { width, avail, cap, min = 26, hold = cap }) {
  const limit = (avail / min) * 100; const gap = width(" ");
  const words = text.split(/\s+/).filter(Boolean).flatMap((w) => {
    if (width(w) <= limit) return [w];
    const out = [""]; for (const g of graphemes(w)) { if (out.at(-1) && width(`${out.at(-1)}${g}-`) > limit) { out[out.length - 1] += "-"; out.push(""); } out[out.length - 1] += g; } return out;
  });
  if (!words.length) return { lines: [], size: cap };
  const w = words.map(width); const all = w.reduce((a, b) => a + b + gap, -gap);
  const wrap = (max) => { const out = []; let run = 0; words.forEach((t, i) => { if (out.length && run + gap + w[i] <= max) { out[out.length - 1] += ` ${t}`; run += gap + w[i]; } else { out.push(t); run = w[i]; } }); return out; };
  let best = null;
  for (let n = 1; n <= words.length; n++) {
    let lo = Math.max(...w); let hi = Math.max(lo, all);
    for (let k = 0; k < 14 && hi - lo > 1; k++) { const mid = (lo + hi) / 2; if (wrap(mid).length <= n) hi = mid; else lo = mid; }
    const size = Math.min(cap, (avail / (hi + 1)) * 100);
    if (!best || size > best.size * 1.22 || (best.size < min && size > best.size)) best = { lines: wrap(hi + .5), size };
    if (size >= Math.min(cap, hold)) break;
  }
  return { lines: best.lines, size: r1(best.size) };
}

/* ── bursts ──────────────────────────────────────────────────────────── */
const spot = (r, a) => `${r1(100 + r * Math.sin(a))} ${r1(100 - r * Math.cos(a))}`;
/** burst("star"|"seal", points, depth) -> closed path around 100,100, soft-cornered */
export function burst(shape = "star", n = 18, depth = .8) {
  const s = Math.PI / n;
  if (shape === "seal") { const q = 84; const k = r1(q * Math.sin(s) * 1.04); return `M${spot(q, -s)}${Array.from({ length: n }, (_, i) => `A${k} ${k} 0 0 1 ${spot(q, (2 * i + 1) * s)}`).join("")}Z`; }
  const at = (i) => [i % 2 ? 92 * depth : 92, i * s]; const mix = (a, b, t) => { const [x, y] = [a, b].map(([r, k]) => [r * Math.sin(k), r * Math.cos(k)]); return `${r1(100 + x[0] + (y[0] - x[0]) * t)} ${r1(100 - x[1] - (y[1] - x[1]) * t)}`; };
  return `M${mix(at(0), at(1), .16)}${Array.from({ length: n * 2 }, (_, i) => `L${mix(at(i), at(i + 1), .84)}Q${spot(...at(i + 1))} ${mix(at(i + 1), at(i + 2), .16)}`).join("")}Z`;
}

/* ── a grid with no holes ────────────────────────────────────────────── */
/** pack([[w,h],…], cols) -> [{c,r,w,h}] covering a full rectangle, in reading order */
export function pack(sizes, cols) {
  const grid = []; const boxes = [];
  const free = (r, c, w, h) => { if (c < 0 || c + w > cols) return false; for (let y = r; y < r + h; y++) for (let x = c; x < c + w; x++) if (grid[y]?.[x] != null) return false; return true; };
  const fill = (b, i) => { for (let y = b.r; y < b.r + b.h; y++) { grid[y] ||= Array(cols).fill(null); for (let x = b.c; x < b.c + b.w; x++) grid[y][x] = i; } };
  sizes.forEach(([w, h], i) => {
    let r = 0; let c = 0; while (!free(r, c, 1, 1)) if (++c >= cols) { c = 0; r++; }
    w = Math.min(w, cols); if (cols === 1) h = 1; while (!free(r, c, w, 1)) w--; while (!free(r, c, w, h)) h--;
    boxes.push({ c, r, w, h }); fill(boxes[i], i);
  });
  const hole = () => { for (let y = 0; y < grid.length; y++) for (let x = 0; x < cols; x++) if (grid[y][x] == null) return [y, x]; return null; };
  for (let gap = hole(); gap; gap = hole()) {
    const [y, x] = gap; const grow = [(q) => q.c + q.w === x && y >= q.r && y < q.r + q.h && free(q.r, x, 1, q.h), (q) => q.r + q.h === y && x >= q.c && x < q.c + q.w && free(y, q.c, q.w, 1), (q) => q.c === x + 1 && y >= q.r && y < q.r + q.h && free(q.r, x, 1, q.h)]; const i = grow.reduce((at, test) => (at < 0 ? boxes.findIndex(test) : at), -1);
    if (i < 0) { /* pinwheel: full rows of single-height cells */
      let c = 0; let r = 0; const flat = [];
      for (let [w] of sizes) { w = Math.min(w, cols); if (c + w > cols) { flat.at(-1).w += cols - c; c = 0; r++; } flat.push({ c, r, w, h: 1 }); c += w; }
      flat.at(-1).w += cols - c; return flat;
    }
    const q = boxes[i]; if (q.c + q.w === x) q.w++; else if (q.r + q.h === y) q.h++; else { q.c--; q.w++; } fill(q, i);
  }
  return boxes;
}
/** pave(c, selector, sizes(cols), {min (rem), max}): keep a CSS grid packed at every width;
    ultrawide containers may use twice the columns */
export function pave(c, sel, sizes, { min = 15, max = 4 } = {}) {
  let cols = 0; const wide = () => c.el.clientWidth / (16 * unit()); const put = () => { const cells = c.$$(sel); if (!cells.length || !cols) return; const n = Math.min(cols, Math.max(1, cells.length)); cells[0].parentElement.style.setProperty("--cols", n); pack(sizes(n, cells.length), n).forEach((b, i) => { Object.assign(cells[i].style, { gridColumn: `${b.c + 1}/span ${b.w}`, gridRow: `${b.r + 1}/span ${b.h}` }); cells[i].dataset.w = b.w; cells[i].dataset.h = b.h; }); };
  c.cleanup(onSize(c.el, () => { const w = wide(); const n = Math.max(1, Math.min(w > 100 ? max * 2 : max, Math.floor((w + 1) / min))); if (n !== cols) { cols = n; put(); } })); c.state.pave = put; return put;
}

/* ── belt: a seamless loop of any content at any width ───────────────── */
const twin = (n) => {
  if (n.nodeType !== 1) return n.cloneNode(true);
  const c = ctxOf(n); const el = n.cloneNode(false); el.removeAttribute("id"); el.removeAttribute("data-ready");
  if (c) for (const [k, v] of Object.entries(c.p)) el[k] = v;
  el.append(...(c && n.constructor.meta?.def.render ? c.nodes() : [...n.childNodes]).map(twin)); return el;
};
/** belt(box, speed()) runs box > [data-belt] > [data-group]; negative speed runs backwards */
export function belt(box, speed) {
  const track = box.querySelector("[data-belt]"); const group = track.querySelector("[data-group]");
  let run = null; let paused = false; let held = false; let seen = true; let off = () => {}; let key = "";
  const settle = () => { if (!run) return; off(); const to = held || paused || !seen ? 0 : 1; if (to) run.play(); off = tween(run.playbackRate, to, (v) => { if (!run) return; run.playbackRate = v; if (v === to && !to) run.pause(); }, { ms: 420 }); };
  const measure = () => {
    const quiet = still(); box.toggleAttribute("data-still", quiet);
    const g = group.offsetWidth; const w = box.clientWidth; const old = track.querySelectorAll("[data-twin]"); const s = speed() * unit();
    if (quiet || !s) { run?.cancel(); run = null; key = ""; old.forEach((t) => t.remove()); return; }
    if (!g || !w) return;
    const n = Math.min(60, Math.ceil(w / g)); const k = `${g}|${n}|${s}`; if (k === key) return; key = k;
    for (let i = old.length; i < n; i++) { const t = twin(group); t.setAttribute("data-twin", ""); t.setAttribute("aria-hidden", "true"); t.inert = true; track.append(t); }
    [...old].slice(n).forEach((t) => t.remove());
    const at = run?.effect.getComputedTiming().progress || 0; run?.cancel(); const d = (g / Math.abs(s)) * 1000;
    run = animate(track, [{ transform: "none" }, { transform: `translateX(${rtl(box) ? g : -g}px)` }], { duration: d, easing: "linear", iterations: Infinity, direction: s < 0 ? "reverse" : "normal" });
    run.currentTime = at * d; if (held || paused || !seen) { run.playbackRate = 0; run.pause(); }
  };
  const hold = (v) => () => { held = v; settle(); };
  const on = { pointerenter: hold(true), pointerleave: hold(false), focusin: hold(true), focusout: hold(false) }; for (const t in on) box.addEventListener(t, on[t]);
  const offs = [onSize(box, measure), onSize(group, measure), onVisible(box, (v) => { seen = v; settle(); }), prefs.on(() => requestAnimationFrame(measure))]; measure();
  return { measure, refill() { track.querySelectorAll("[data-twin]").forEach((t) => t.remove()); key = ""; measure(); }, pause(v) { paused = v; held = false; settle(); }, stop() { off(); run?.cancel(); offs.forEach((f) => f()); for (const t in on) box.removeEventListener(t, on[t]); } };
}
/** the pause switch everything that moves by itself carries (WCAG 2.2.2) */
export const pauseBtn = (paused) => ibtn(paused ? "play" : "pause", paused ? "Play motion" : "Pause motion", { size: "sm", act: "motion", variant: "solid", cls: "lr-pause" });
/** rotate(el, ms, next): a timed turn that waits for hover, focus, hidden tabs and reduced motion */
export function rotate(el, ms, next) {
  let t = 0; let hold = false; let seen = false; const offs = [onVisible(el, (v) => { seen = v; })]; const set = (v) => () => { hold = v; };
  const on = { pointerenter: set(true), pointerleave: set(false), focusin: set(true), focusout: set(false) }; for (const k in on) el.addEventListener(k, on[k]);
  offs.push(every(100, () => { if (hold || !seen || still() || el.hasAttribute("data-paused")) return; t += 100; el.style.setProperty("--tick", Math.min(100, (t / ms) * 100)); if (t >= ms) { t = 0; next(); } }));
  return Object.assign(() => { offs.forEach((f) => f()); for (const k in on) el.removeEventListener(k, on[k]); }, { reset: () => { t = 0; el.style.setProperty("--tick", 0); } });
}

/* ── split-flap digit ────────────────────────────────────────────────── */
export const flap = (ch) => html`<span class="lr-flap" data-own><i data-h="top"><b>${ch}</b></i><i data-h="low"><b>${ch}</b></i></span>`;
export function turn(el, ch) {
  const [top, low] = el.querySelectorAll(":scope > i:not([data-leaf])"); const was = el.__v ?? top.textContent; if (was === ch) return; el.__v = ch;
  el.querySelectorAll("[data-leaf]").forEach((x) => x.remove()); top.firstChild.textContent = ch;
  if (still()) { low.firstChild.textContent = ch; return; }
  const half = (h, v) => { const i = Object.assign(document.createElement("i"), { innerHTML: `<b>${v}</b>` }); i.dataset.h = h; i.dataset.leaf = ""; return i; };
  const a = half("top", was); const b = half("low", ch); el.append(a, b); low.firstChild.textContent = was;
  animate(a, [{ transform: "rotateX(0)" }, { transform: "rotateX(-90deg)" }], { duration: 190, easing: "ease-in", fill: "forwards" });
  animate(b, [{ transform: "rotateX(90deg)" }, { transform: "rotateX(90deg)", offset: .36 }, { transform: "rotateX(0)" }], { duration: 520, easing: "ease-out" }).finished.then(() => { if (b.isConnected) low.firstChild.textContent = ch; a.remove(); b.remove(); }).catch(() => {});
}

/* ── wordmarks: a believable logo drawn from any name ────────────────── */
const MARKS = ['<path d="M4 20V4h8a8 8 0 0 1 0 16Z"/>', '<circle cx="8" cy="12" r="6.5"/><circle cx="16" cy="12" r="6.5" opacity=".5"/>', '<path d="M3 21V9a9 9 0 0 1 18 0v12h-6V9a3 3 0 0 0-6 0v12Z"/>', '<path d="M12 2v20M2 12h20M5 5l14 14M19 5 5 19" fill="none" stroke="currentColor" stroke-width="3.6" stroke-linecap="round"/>', '<path d="M3 11V3a8 8 0 0 1 8 8ZM13 11a8 8 0 0 1 8-8v8ZM3 13h8a8 8 0 0 1-8 8ZM13 13h8v8a8 8 0 0 1-8-8Z"/>', '<path d="M2 18C8 18 8 6 14 6s4 6 8 6v6Z"/>'];
export const wordmark = (name, i = hash(name)) => { const s = i % 6; return html`<span class="lr-wm" data-style="${s}">${s % 3 !== 1 && raw(`<svg class="lr-wm-mark" viewBox="0 0 24 24" aria-hidden="true">${MARKS[(hash(name) + i) % 6]}</svg>`)}<span>${name}</span></span>`; };

/* ── portraits: poster characters, never a likeness ──────────────────── */
export function portrait(seed, tone) {
  const h = hash(seed); const pick = (n, k) => Math.floor(h / k) % n; const at = TONES.includes(tone) ? TONES.indexOf(tone) : h % 7; const p = [0, 3, 5, 1, 4].map((k) => `var(--${TONES[(at + k) % 7]})`);
  const S = 'stroke="var(--art-ink)" stroke-width="3.5" stroke-linejoin="round" stroke-linecap="round"'; const skin = `color-mix(in oklab, ${p[1]} ${[34, 66, 48][pick(3, 7)]}%, var(--art-paper))`; const hair = ["var(--art-ink)", p[2], p[3]][pick(3, 11)];
  const back = [`<path d="M56 104C44 40 156 40 144 104L152 158H48Z" fill="${hair}" ${S}/>`, `<circle cx="100" cy="36" r="21" fill="${hair}" ${S}/>`, ""][pick(3, 13)];
  const top = [`<path d="M60 96C56 42 144 42 140 96 128 72 88 84 76 70 72 82 66 86 60 96Z" fill="${hair}" ${S}/>`, `<path d="M58 92C46 78 60 46 82 52 90 36 122 38 124 54 146 52 152 80 141 94 132 74 74 70 58 92Z" fill="${hair}" ${S}/>`, `<path d="M61 84C62 42 138 42 139 84Z" fill="${p[3]}" ${S}/><path d="M50 84h112" ${S}/>`, `<path d="M62 84C70 50 130 50 138 84 126 76 110 92 100 74 90 92 74 76 62 84Z" fill="${hair}" ${S}/>`][pick(4, 17)];
  const eyes = ['<g fill="var(--art-ink)"><circle cx="84" cy="106" r="4.4"/><circle cx="116" cy="106" r="4.4"/></g>', `<path d="M77 107q7-8 14 0M109 107q7-8 14 0" fill="none" ${S}/>`, `<g fill="var(--art-paper)" ${S}><circle cx="82" cy="105" r="13"/><circle cx="118" cy="105" r="13"/></g><g fill="var(--art-ink)"><circle cx="83" cy="106" r="4"/><circle cx="117" cy="106" r="4"/></g>`][pick(3, 19)];
  const mouth = ['<path d="M88 129q12 11 24 0" fill="none"/>', '<path d="M86 126h28q-3 15-14 15t-14-15Z" fill="var(--art-paper)"/>', '<path d="M92 131q9 4 17-2" fill="none"/>'][pick(3, 23)];
  const body = [`<path d="M30 204q4-46 48-48h44q44 2 48 48Z" fill="${p[4]}" ${S}/>`, `<path d="M30 204q4-46 48-48h44q44 2 48 48Z" fill="${p[2]}" ${S}/><path d="M76 156l24 32 24-32" fill="var(--art-paper)" ${S}/>`][pick(2, 29)];
  return raw(`<svg class="lr-art lr-portrait" viewBox="0 0 200 200" preserveAspectRatio="xMidYMax slice" aria-hidden="true"><rect width="200" height="200" fill="${p[0]}"/><circle cx="100" cy="104" r="82" fill="var(--art-paper)" opacity=".34"/>${back}${body}<path d="M84 136v24q16 14 32 0v-24Z" fill="${skin}" ${S}/><path d="M61 88q0-36 39-36t39 36v18q0 44-39 44t-39-44Z" fill="${skin}" ${S}/>${top}${eyes}<g ${S}>${mouth}</g></svg>`);
}
