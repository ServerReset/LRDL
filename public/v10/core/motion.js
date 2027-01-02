/* Motion. Springs are sampled into linear() so WAAPI runs them off-thread. */
const root = document.documentElement;
const mq = matchMedia("(prefers-reduced-motion: reduce)");
export const still = () => root.dataset.motion === "off" || (mq.matches && root.dataset.motion !== "full");
/** unit(): how many px a design pixel is right now (1 on a laptop, ~1.9 on a 4K
    wall). Multiply by it whenever JS draws or measures in px. */
export const unit = () => parseFloat(getComputedStyle(root).fontSize) / 16;
const gentle = () => root.dataset.motion === "gentle";

/** spring({bounce:.3, ms:420}) -> {easing, duration} */
const cache = new Map();
export function spring({ bounce = .25, ms = 420 } = {}) {
  const key = `${bounce}|${ms}`;
  if (!cache.has(key)) {
    const z = 1 - Math.min(.95, Math.max(0, bounce)); /* damping ratio */
    const w = 7.2 / z; /* settles by t=1 */
    const wd = w * Math.sqrt(Math.max(1e-6, 1 - z * z));
    const pts = Array.from({ length: 41 }, (_, i) => { const t = i / 40; const e = Math.exp(-z * w * t); return i === 40 ? 1 : 1 - e * (Math.cos(wd * t) + (z * w / wd) * Math.sin(wd * t)); });
    cache.set(key, { easing: `linear(${pts.map((v) => +v.toFixed(4)).join(",")})`, duration: ms });
  }
  return cache.get(key);
}
export const SPRING = { snappy: { bounce: .18, ms: 320 }, bouncy: { bounce: .45, ms: 560 }, soft: { bounce: .08, ms: 460 } };
const PRESETS = {
  rise: [{ opacity: 0, transform: "translateY(18px)" }, { opacity: 1, transform: "none" }],
  drop: [{ opacity: 0, transform: "translateY(-18px)" }, { opacity: 1, transform: "none" }],
  pop: [{ opacity: 0, transform: "scale(.86)" }, { opacity: 1, transform: "none" }],
  slide: [{ opacity: 0, transform: "translateX(-22px)" }, { opacity: 1, transform: "none" }],
  fade: [{ opacity: 0 }, { opacity: 1 }],
  out: [{ opacity: 1, transform: "none" }, { opacity: 0, transform: "scale(.92)" }],
  shake: [0, -7, 6, -4, 3, 0].map((x) => ({ transform: `translateX(${x}px)` })),
  bump: [{ transform: "scale(1)" }, { transform: "scale(1.14)" }, { transform: "scale(1)" }],
  wiggle: [0, -5, 4, -2, 0].map((r) => ({ transform: `rotate(${r}deg)` })),
};
/** animate(el, "pop" | keyframes, {bounce, ms, delay}) -> promise-like Animation */
export function animate(el, what, { bounce = .25, ms = 420, delay = 0, ...rest } = {}) {
  const frames = typeof what === "string" ? PRESETS[what] : what;
  if (!el || !frames) return { finished: Promise.resolve(), cancel() {} };
  const quick = still();
  const s = spring({ bounce: gentle() ? 0 : bounce, ms });
  const multi = Array.isArray(frames) && frames.length > 2;
  const a = el.animate(frames, { duration: quick ? 1 : s.duration, easing: multi ? "ease-in-out" : s.easing, delay: quick ? 0 : delay, fill: delay ? "backwards" : "none", ...rest });
  a.finished.catch(() => {});
  return a;
}
/** stagger(nodes, "rise") */
export const stagger = (els, what = "rise", { step = 45, max = 10, ...o } = {}) => [...els].map((el, i) => animate(el, what, { ...o, delay: Math.min(i, max) * step }));

/** flip(elements, mutate): run mutate() and glide every element to its new place */
export async function flip(els, mutate, { bounce = .2, ms = 380 } = {}) {
  const list = [...els];
  const before = new Map(list.map((e) => [e, e.getBoundingClientRect()]));
  await mutate();
  for (const e of list) {
    if (!e.isConnected) continue;
    const a = before.get(e); const b = e.getBoundingClientRect();
    const dx = a.left - b.left; const dy = a.top - b.top;
    if (Math.abs(dx) > .5 || Math.abs(dy) > .5) animate(e, [{ transform: `translate(${dx}px,${dy}px)` }, { transform: "none" }], { bounce, ms });
  }
}
/** height(el, mutate): animate an element's height across a change */
export async function height(el, mutate, { ms = 340 } = {}) {
  const a = el.getBoundingClientRect().height;
  await mutate();
  const b = el.getBoundingClientRect().height;
  if (Math.abs(a - b) < 1 || still()) return;
  const keep = el.style.overflow; el.style.overflow = "clip";
  await animate(el, [{ height: `${a}px` }, { height: `${b}px` }], { bounce: 0, ms }).finished.catch(() => {});
  el.style.overflow = keep;
}
/** remove(el): fade, collapse, then detach */
export async function leave(el, { ms = 260 } = {}) {
  if (!still()) {
    const r = el.getBoundingClientRect(); el.style.overflow = "clip"; el.style.pointerEvents = "none";
    await animate(el, [{ opacity: 1, height: `${r.height}px`, transform: "none" }, { opacity: 0, height: "0px", transform: "scale(.94)", marginBlock: "0px", paddingBlock: "0px", borderWidth: "0px" }], { bounce: 0, ms }).finished.catch(() => {});
  }
  el.remove();
}
/** tween(from, to, fn): number tween on rAF. Returns cancel. */
export function tween(from, to, fn, { ms = 700 } = {}) {
  if (still() || from === to) { fn(to); return () => {}; }
  let raf = 0; const t0 = performance.now();
  const step = (t) => { const k = Math.min(1, Math.max(0, (t - t0) / ms)); fn(k === 1 ? to : from + (to - from) * (1 - (1 - k) ** 4)); if (k < 1) raf = requestAnimationFrame(step); };
  raf = requestAnimationFrame(step);
  return () => cancelAnimationFrame(raf);
}
/* shared observers: one of each for the whole page */
const seen = new WeakMap();
const io = new IntersectionObserver((es) => es.forEach((e) => { if (e.isIntersecting) { const fn = seen.get(e.target); io.unobserve(e.target); seen.delete(e.target); fn?.(e.target); } }), { rootMargin: "0px 0px -6% 0px" });
/** onSeen(el, fn): once, when it first scrolls into view */
export const onSeen = (el, fn) => { seen.set(el, fn); io.observe(el); return () => { io.unobserve(el); seen.delete(el); }; };
const vis = new WeakMap();
const vio = new IntersectionObserver((es) => es.forEach((e) => vis.get(e.target)?.(e.isIntersecting)));
/** onVisible(el, fn(bool)): pause loops while off screen */
export const onVisible = (el, fn) => { vis.set(el, fn); vio.observe(el); return () => { vio.unobserve(el); vis.delete(el); }; };
const sized = new WeakMap();
const ro = new ResizeObserver((es) => { for (const e of es) sized.get(e.target)?.forEach((fn) => fn(e.contentRect.width, e.contentRect.height)); });
/** onSize(el, fn(w,h)) */
export const onSize = (el, fn) => { if (!sized.has(el)) { sized.set(el, new Set()); ro.observe(el); } sized.get(el).add(fn); return () => { const s = sized.get(el); s?.delete(fn); if (s && !s.size) { ro.unobserve(el); sized.delete(el); } }; };
/** loop(el, fn(dt,t)): rAF only while visible and motion is on. Returns stop. */
export function loop(el, fn) {
  let raf = 0; let prev = 0; let on = false;
  const step = (t) => { fn(Math.min(.05, (t - prev) / 1000), t / 1000); prev = t; raf = requestAnimationFrame(step); };
  const off = onVisible(el, (v) => { if (v && !on && !still()) { on = true; prev = performance.now(); raf = requestAnimationFrame(step); } else if (!v && on) { on = false; cancelAnimationFrame(raf); } });
  return () => { off(); cancelAnimationFrame(raf); };
}
/** every(ms, fn, el?): interval that stops with the tab hidden */
export function every(ms, fn) { const t = setInterval(() => { if (!document.hidden) fn(); }, ms); return () => clearInterval(t); }

/** confetti(elOrPoint) */
export function confetti(at, { count = 44 } = {}) {
  if (still()) return;
  const r = at?.getBoundingClientRect?.();
  const x0 = r ? r.left + r.width / 2 : at?.x ?? innerWidth / 2; const y0 = r ? r.top + r.height / 2 : at?.y ?? innerHeight / 3;
  const cv = Object.assign(document.createElement("canvas"), { width: innerWidth, height: innerHeight });
  cv.style.cssText = "position:fixed;inset:0;pointer-events:none;border:0;margin:0;padding:0;background:none;max-width:none;max-height:none;width:100vw;height:100vh";
  cv.setAttribute("aria-hidden", "true"); cv.popover = "manual"; document.body.append(cv); cv.showPopover?.();
  const g = cv.getContext("2d"); const cs = getComputedStyle(root);
  const colors = ["--rust", "--sun", "--sky", "--mint", "--plum", "--pink"].map((v) => cs.getPropertyValue(v).trim());
  const bits = Array.from({ length: count }, (_, i) => { const a = -Math.PI / 2 + (Math.random() - .5) * 2.2; const v = 380 + Math.random() * 520; return { x: x0, y: y0, vx: Math.cos(a) * v, vy: Math.sin(a) * v, r: Math.random() * 6, vr: (Math.random() - .5) * 14, w: 6 + Math.random() * 6, h: 8 + Math.random() * 8, c: colors[i % 6], round: i % 4 === 0 }; });
  let prev = performance.now(); const t0 = prev;
  const step = (t) => {
    const dt = Math.min(.04, (t - prev) / 1000); prev = t; const age = (t - t0) / 1000;
    g.clearRect(0, 0, cv.width, cv.height); g.globalAlpha = Math.max(0, Math.min(1, 2.2 - age * 1.3));
    for (const b of bits) { b.vy += 1300 * dt; b.vx *= .985; b.x += b.vx * dt; b.y += b.vy * dt; b.r += b.vr * dt; g.save(); g.translate(b.x, b.y); g.rotate(b.r); g.scale(1, Math.cos(b.r * 1.7)); g.fillStyle = b.c; if (b.round) { g.beginPath(); g.arc(0, 0, b.w / 2, 0, 7); g.fill(); } else g.fillRect(-b.w / 2, -b.h / 2, b.w, b.h); g.restore(); }
    if (age < 1.7) requestAnimationFrame(step); else cv.remove();
  };
  requestAnimationFrame(step);
}
