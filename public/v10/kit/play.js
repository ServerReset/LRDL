/* Game mechanics: fair chance, derived state, flip numerals, finish screens,
   clue matching, word scoring, brackets, noughts and crosses. */
import { html, attrs } from "../core/element.js";
import { animate, still } from "../core/motion.js";
import { num } from "../core/format.js";
import { icon } from "./parts.js";

/** chance(): 0..1 from the system's own randomness. rand(6): 0..5, unbiased */
export const chance = () => crypto.getRandomValues(new Uint32Array(1))[0] / 2 ** 32;
export const rand = (n) => Math.floor(chance() * n);
export const shuffle = (a) => { const o = [...a]; for (let i = o.length - 1; i > 0; i--) { const j = rand(i + 1); [o[i], o[j]] = [o[j], o[i]]; } return o; };
/** game(c, [props], init): c.state rebuilt whenever one of those props changes */
export const game = (c, keys, init) => { const s = c.state; if (!s.g || keys.some((k) => s.from[k] !== c.p[k])) { s.from = Object.fromEntries(keys.map((k) => [k, c.p[k]])); s.g = init(c); } return s.g; };
/** go(c, sel): re-render, then hand focus on if the focused thing has gone */
export const go = (c, sel) => { const had = c.el.contains(document.activeElement); c.refresh(); if (had && sel) c.$(sel)?.focus({ preventScroll: true }); };
export const plural = (n, one, many = `${one}s`) => `${num(n)} ${n === 1 ? one : many}`;
/** ranks([90,80,80,70]) -> [1,2,2,4] for a sorted list */
export const ranks = (v) => v.map((x) => v.indexOf(x) + 1);

/** digits(12): numerals that flip like a station board. Call flipDigits after a render */
export const digits = (v) => html`<span class="lr-digits lr-num" aria-hidden="true">${[...String(v)].map((d, i, a) => html`<span class="lr-digit" data-key="${a.length - i}" data-own>${d}</span>`)}</span>`;
export function flipDigits(el, was, now) {
  if (!el || was === now || still()) return;
  const a = [...String(was)].reverse(); const up = now > was ? 1 : -1;
  [...el.children].reverse().forEach((d, i) => {
    const v = d.firstChild?.nodeValue; if (a[i] === v) return;
    d.querySelectorAll("i").forEach((x) => x.remove());
    const half = (t, h) => d.appendChild(Object.assign(document.createElement("i"), { textContent: t ?? " ", className: h }));
    const top = up > 0; const rest = half(a[i], top ? "low" : "top"); const out = half(a[i], top ? "top" : "low"); const into = half(v, top ? "low" : "top");
    animate(out, [{ transform: "rotateX(0)" }, { transform: `rotateX(${top ? -90 : 90}deg)` }], { bounce: 0, ms: 150, easing: "ease-in", fill: "forwards" });
    animate(into, [{ transform: `rotateX(${top ? 90 : -90}deg)` }, { transform: "rotateX(0)" }], { ms: 260, bounce: .4, delay: 150 }).finished.then(() => { rest.remove(); out.remove(); into.remove(); }, () => {});
  });
}
/** finish({num, of, title, text, body}): the one end-of-game screen */
export const finish = (o) => html`<div class="lr-finish" data-key="finish"><p class="lr-num" size="xl" aria-hidden="true">${o.num}${o.of && html`<small>/${o.of}</small>`}</p><div class="lr-stack lr-finish-text"><h3 class="lr-title" size="lg" tabindex="-1">${o.title}</h3>${o.text && html`<p class="lr-sub">${o.text}</p>`}<div class="lr-cluster">${o.acts}</div></div>${o.body}</div>`;

/** seal("star", {n}): a scalloped medal. Used by achievements and levels */
export const SEAL = (() => { const p = []; for (let i = 0; i < 168; i++) { const t = (i / 168) * Math.PI * 2; const r = 43.5 + 4.5 * Math.abs(Math.cos(t * 7)); p.push(`${(50 + r * Math.sin(t)).toFixed(2)} ${(50 - r * Math.cos(t)).toFixed(2)}`); } return `M${p.join("L")}Z`; })();
export const seal = (ic, body = "") => html`<span class="lr-seal"><svg class="lr-seal-art" viewBox="0 0 100 100" aria-hidden="true"><path class="lr-seal-edge" d="${SEAL}"/><circle class="lr-seal-in" cx="50" cy="50" r="34"/></svg><i class="lr-seal-shine" aria-hidden="true"></i>${ic ? icon(ic) : html`<b class="lr-num">${body}</b>`}</span>`;

/* ── clues: two clues are "the same" when any reading of them meets ─── */
const plain = (s) => String(s).normalize("NFD").replace(/\p{M}/gu, "").toLowerCase().replace(/[^\p{L}\p{N}]/gu, "").replace(/([a-z]{2})our/g, "$1or").replace(/grey/g, "gray");
const readings = (s) => {
  const w = plain(s); const r = new Set([w]); const add = (x) => { if (x.length > 2) { r.add(x); r.add(x.replace(/([b-df-hj-np-tv-z])\1$/, "$1")); } };
  if (/ies$/.test(w)) add(w.replace(/ies$/, "y")); if (/(s|sh|ch|x|z|o)es$/.test(w)) add(w.slice(0, -2)); if (/[^s]s$/.test(w)) add(w.slice(0, -1));
  for (const x of ["ing", "ed"]) if (w.endsWith(x) && w.length > x.length + 2) { const b = w.slice(0, -x.length); add(b); r.add(`${b}e`); }
  if (/er$/.test(w) && w.length > 6) add(w.slice(0, -2)); if (/([b-df-hj-np-tv-z])\1y$/.test(w)) r.add(w.slice(0, -2)); if (/ly$/.test(w) && w.length > 5) add(w.slice(0, -2));
  return r;
};
export const sameWord = (a, b) => { const x = readings(a); return [...readings(b)].some((w) => w && x.has(w)); };
/** judge(clues, word) -> "" | "same" | "word" for each clue */
export const judge = (clues, word) => clues.map((c, i) => (word && (sameWord(c, word) || plain(word).length > 3 && plain(c).includes(plain(word))) ? "word" : clues.some((d, j) => j !== i && sameWord(c, d)) ? "same" : ""));

/** score("lever","eleve") -> ["near",…]: each letter is only credited as often as it occurs */
export function scoreWord(guess, word) {
  const g = [...guess]; const w = [...word]; const left = {}; const out = g.map((x, i) => (x === w[i] ? "hit" : "miss"));
  w.forEach((x, i) => { if (g[i] !== x) left[x] = (left[x] || 0) + 1; });
  g.forEach((x, i) => { if (out[i] === "miss" && left[x] > 0) { left[x]--; out[i] = "near"; } });
  return out;
}

/* ── noughts and crosses ────────────────────────────────────────────── */
export const LINES = [[0, 1, 2], [3, 4, 5], [6, 7, 8], [0, 3, 6], [1, 4, 7], [2, 5, 8], [0, 4, 8], [2, 4, 6]];
export const winLine = (b) => LINES.find(([x, y, z]) => b[x] && b[x] === b[y] && b[x] === b[z]);
export function bestMove(board, me) {
  const you = me === "x" ? "o" : "x"; const free = (b) => b.flatMap((v, i) => (v ? [] : [i]));
  const value = (b, turn, depth) => { const l = winLine(b); if (l) return b[l[0]] === me ? 10 - depth : depth - 10; const f = free(b); if (!f.length) return 0; const v = f.map((i) => { b[i] = turn; const s = value(b, turn === me ? you : me, depth + 1); b[i] = ""; return s; }); return turn === me ? Math.max(...v) : Math.min(...v); };
  const b = [...board]; const moves = free(b); if (moves.length > 8) return [4, 0, 2, 6, 8].filter((i) => !b[i])[rand(4)];
  const s = moves.map((i) => { b[i] = me; const v = value(b, you, 1); b[i] = ""; return v; }); const top = Math.max(...s); const good = moves.filter((_, i) => s[i] === top); return good[rand(good.length)];
}

/* ── knockout brackets ──────────────────────────────────────────────── */
/** seeds(8) -> [0,7,3,4,1,6,2,5]: the best meet last, byes go to the top */
export const seeds = (n) => { let o = [0]; while (o.length < n) o = o.flatMap((s) => [s, o.length * 2 - 1 - s]); return o; };
/** rounds(slots, picks) -> [[{a,b,win,key}]]: who plays whom given the picks so far */
export function rounds(slots, picks) {
  const out = []; let row = slots;
  for (let r = 0; row.length > 1; r++) {
    const ms = []; for (let m = 0; m < row.length; m += 2) { const a = row[m]; const b = row[m + 1]; const key = `${r}.${m / 2}`; const bye = r === 0 && (a === null || b === null); ms.push({ a, b, key, bye, win: bye ? a ?? b : picks[key] != null && (picks[key] === a || picks[key] === b) ? picks[key] : undefined }); }
    out.push(ms); row = ms.map((m) => m.win);
  }
  return out;
}
export const at = (o) => attrs({ style: Object.entries(o).map(([k, v]) => `--${k}:${v}`).join(";") });
