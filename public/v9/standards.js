/* LRDL v9 — Layer 1 Universal Standards Engine (DS.std)
   Genericized, reusable standards automatically pulled into every component:
   concentric corners, sizing, density, stroke, text roles, resizing, and feedback. */

import { esc } from "./helpers.js";
import { DS } from "./runtime.js";

const CORNERS = Object.freeze({
  none: 0, xs: 6, sm: 10, md: 14, lg: 18, xl: 22, "2xl": 28, pill: 999,
});
const SIZES = Object.freeze(["xs", "sm", "md", "lg", "xl"]);
const DENSITIES = Object.freeze(["compact", "cozy", "roomy"]);
const STROKES = Object.freeze(["none", "thin", "std", "bold"]);
const TEXT_ROLES = Object.freeze([
  "display", "title", "heading", "body", "label", "caption", "mono", "kpi", "badge",
]);
const RESIZE_MODES = Object.freeze(["auto", "height", "width", "both"]);

/* Shared single ResizeObserver across the entire page (zero per-component observers) */
let _sharedRO = null;
const _roMap = new WeakMap();
const getSharedRO = () => {
  if (_sharedRO || typeof ResizeObserver !== "function") return _sharedRO;
  _sharedRO = new ResizeObserver((entries) => {
    for (const entry of entries) {
      const el = entry.target;
      const w = Math.round(entry.contentRect.width);
      const h = Math.round(entry.contentRect.height);
      el.style.setProperty("--el-w", `${w}px`);
      el.style.setProperty("--el-h", `${h}px`);
      const cbs = _roMap.get(el);
      if (cbs) for (const fn of [...cbs]) { try { fn({ width: w, height: h, el }); } catch { /* noop */ } }
    }
  });
  return _sharedRO;
};

/* Concentric corner calculation: inner = max(minR, outer - padding) */
const corners = (outerPx, paddingPx = 0, minPx = 6) => {
  const outer = typeof outerPx === "string" ? (CORNERS[outerPx] ?? (parseFloat(outerPx) || 14)) : Number(outerPx) || 0;
  if (outer >= 900) return 999;
  return Math.max(minPx, Math.round(outer - (Number(paddingPx) || 0)));
};

const applyCorners = (el, mode = "lg", padPx = null) => {
  if (!el) return 0;
  const outer = typeof mode === "number" ? mode : (CORNERS[mode] ?? CORNERS.lg);
  const pad = padPx != null ? padPx : (parseFloat(getComputedStyle(el).paddingLeft) || 12);
  const inner = corners(outer, pad);
  el.dataset.radius = typeof mode === "string" && mode in CORNERS ? mode : "auto";
  el.style.setProperty("--std-r", `${outer}px`);
  el.style.setProperty("--std-r-inner", `${inner}px`);
  return inner;
};

/* Universal text-role HTML helper & imperative setter */
const text = (role, content, opts = {}) => {
  const r = TEXT_ROLES.includes(role) ? role : "body";
  const tag = opts.tag || (r === "display" ? "h1" : r === "title" ? "h2" : r === "heading" ? "h3" : "span");
  const cls = opts.cls ? ` class="${esc(opts.cls)}"` : "";
  const extra = opts.extra ? ` ${opts.extra}` : "";
  return `<${tag}${cls} data-text-role="${r}"${extra}>${esc(content ?? "")}</${tag}>`;
};

const applyTextRole = (el, role = "body") => {
  if (!el) return;
  el.dataset.textRole = TEXT_ROLES.includes(role) ? role : "body";
};

/* Unified attribute generator pulled into every component via DS.component.surfaceAttrs */
const attrs = (o = {}, defaults = {}) => {
  const out = [];
  const rad = o.radius || defaults.radius;
  if (rad && (rad in CORNERS || rad === "auto")) out.push(`data-radius="${esc(rad)}"`);
  const sz = o.size || defaults.size;
  if (sz && SIZES.includes(sz)) out.push(`data-size="${esc(sz)}"`);
  const den = o.density || defaults.density;
  if (den && DENSITIES.includes(den)) out.push(`data-density="${esc(den)}"`);
  const stk = o.stroke || defaults.stroke;
  if (stk && STROKES.includes(stk)) out.push(`data-stroke="${esc(stk)}"`);
  const tr = o["text-role"] || o.textRole || defaults.textRole;
  if (tr && TEXT_ROLES.includes(tr)) out.push(`data-text-role="${esc(tr)}"`);
  const rz = o.resize || defaults.resize;
  if (rz && RESIZE_MODES.includes(rz)) out.push(`data-resize="${esc(rz)}"`);
  return out.join(" ");
};

/* Shared resize observer registration (auto-GC'd via DS.component.cleanup) */
const resize = (el, cb = null, mode = null) => {
  if (!el) return () => {};
  if (mode && RESIZE_MODES.includes(mode)) el.dataset.resize = mode;
  const ro = getSharedRO();
  if (!ro) return () => {};
  if (!_roMap.has(el)) {
    _roMap.set(el, new Set());
    ro.observe(el);
  }
  if (typeof cb === "function") _roMap.get(el).add(cb);
  const stop = () => {
    const set = _roMap.get(el);
    if (!set) return;
    if (cb) set.delete(cb);
    if (!cb || !set.size) {
      ro.unobserve(el);
      _roMap.delete(el);
    }
  };
  DS.component?.cleanup?.(el, stop);
  return stop;
};

/* Unified smooth morph resize helper */
const morph = (el, fn, opts = {}) => {
  return DS.anim?.morphHeight ? DS.anim.morphHeight(el, fn, opts) : (typeof fn === "function" ? fn() : undefined);
};

/* Unified feedback service (haptic + sound + optional micro-pop) */
const feedback = (kind = "tap", el = null, opts = {}) => {
  DS.haptic?.(kind, el);
  if (opts.pop && el) DS.anim?.play?.(el, "pop", { duration: opts.duration ?? 200 });
  if (opts.confetti && el) DS.fx?.confetti?.(el, { count: opts.count ?? 12 });
  if (opts.toast) DS.toast?.(typeof opts.toast === "string" ? { text: opts.toast, origin: el } : opts.toast);
};

const std = Object.freeze({
  CORNERS,
  SIZES,
  DENSITIES,
  STROKES,
  TEXT_ROLES,
  RESIZE_MODES,
  corners,
  applyCorners,
  text,
  applyTextRole,
  attrs,
  resize,
  morph,
  feedback,
});

DS.std = std;

/* Declarative auto-wiring for any element carrying [data-resize] */
DS.addWirer?.((root) => {
  DS.component?.once?.(root, "[data-resize]", (el) => {
    resize(el);
  }, "std-resize");
});

export { std };
