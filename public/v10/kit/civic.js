/* Mechanics shared by the civic family: spatial arrow keys, split-flap turns,
   penny-exact sharing and loose times. */
import { animate, still } from "../core/motion.js";
import { feel } from "../core/feel.js";

/** spatial(c, sel, root): one tab stop, arrows go to the nearest neighbour on
    screen. At an edge the key is left alone, so a TV remote can walk out.
    Call the returned sync() after each render. */
export function spatial(c, sel, { current } = {}) {
  const all = () => c.$$(sel).filter((x) => !x.disabled && x.offsetParent !== null);
  const sync = (active) => { const list = all(); const a = active || (current && list.find((x) => x.matches(current))) || list.find((x) => x.tabIndex === 0) || list[0]; for (const x of c.$$(sel)) x.tabIndex = x === a ? 0 : -1; };
  c.on(c.el, "keydown", (e) => {
    const t = e.target.closest(sel); const d = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key];
    if (!t || !d || e.defaultPrevented) return;
    const mid = (x) => { const r = x.getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2, r]; };
    const [x, y, box] = mid(t); let best = null; let score = Infinity;
    for (const o of all()) {
      if (o === t) continue;
      const [ox, oy, r] = mid(o); const along = (ox - x) * d[0] + (oy - y) * d[1];
      const gap = d[0] ? Math.max(0, r.top - box.bottom, box.top - r.bottom) : Math.max(0, r.left - box.right, box.left - r.right);
      if (along <= 2) continue;
      const s = along + gap * 4 + Math.abs(d[0] ? oy - y : ox - x) * .5;
      if (s < score) { score = s; best = o; }
    }
    if (!best) return;
    e.preventDefault(); sync(best); best.focus(); feel("tick");
  });
  c.on(c.el, "focusin", (e) => { const t = e.target.closest(sel); if (t) sync(t); });
  return sync;
}

/** turn(els): the split-flap flip */
export const turn = (els) => { if (!still()) [...els].forEach((el, i) => animate(el, [{ transform: "rotateX(-88deg)" }, { transform: "none" }], { bounce: .3, ms: 420, delay: Math.min(i, 24) * 28 })); };

/** share(total, weights, from): whole units that add up to exactly `total`.
    Leftovers go to the largest fractions; ties start at `from`, so the odd penny moves round. */
export function share(total, weights, from = 0) {
  const sum = weights.reduce((a, b) => a + b, 0); const n = weights.length;
  if (!sum || !n) return weights.map(() => 0);
  const exact = weights.map((w) => (total * w) / sum); const out = exact.map(Math.floor);
  let left = total - out.reduce((a, b) => a + b, 0);
  const order = exact.map((v, i) => i).filter((i) => weights[i] > 0).sort((a, b) => (exact[b] - out[b]) - (exact[a] - out[a]) || ((a - from + n) % n) - ((b - from + n) % n));
  for (let i = 0; left > 0; i++, left--) out[order[i % order.length]]++;
  return out;
}

/** "14:05" (the nearest such time) or "+6" minutes from `now` -> epoch ms */
export function moment(s, now) {
  const rel = String(s).match(/^\s*([+-]\d+)\s*$/); if (rel) return now + +rel[1] * 6e4;
  const m = String(s).match(/(\d{1,2})[:.](\d{2})/); if (!m) return now;
  const d = new Date(now); d.setHours(+m[1], +m[2], 0, 0); let t = +d;
  if (t - now < -432e5) t += 864e5; else if (t - now > 432e5) t -= 864e5;
  return t;
}
/** "9:30-11" or "09:30-11:00" -> [570, 660] */
export const hours = (s) => { const t = String(s).split(/\s*[-–]\s*/).map((x) => { const [h, m] = x.split(/[:.h]/); return (+h || 0) * 60 + (+m || 0); }); return [t[0] || 0, t[1] > t[0] ? t[1] : (t[0] || 0) + 60]; };
