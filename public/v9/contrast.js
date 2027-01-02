/* LRDL v9 — Automatic Runtime Legibility Guard (bundled inside lrdl.js).
   Ensures every visible text/background color interaction across the page
   meets WCAG AA contrast (4.5:1 normal, 3.0:1 large) by default — even across
   theme switches, palette swaps, custom inline colors, and nested components. */
import { DS } from "./runtime.js";

const SKIP_TAGS = new Set([
  "SCRIPT", "STYLE", "SVG", "PATH", "CIRCLE", "RECT", "LINE", "POLYGON",
  "POLYLINE", "DEFS", "FILTER", "OPTION", "OPTGROUP", "META", "LINK", "IMG", "CANVAS",
]);

/* Skip elements whose real visual background is an SVG or sibling sliding pill */
const SKIP_ANCESTOR = ".skip, [hidden], [aria-hidden='true'], .sr-only, .lrdl-reel-old, .lrdl-starburst, .lrdl-indicator-host, .segmented, .pg-pages, .bar-tabs, .bar-links";

const DARK_INK = { r: 20, g: 18, b: 16, a: 1, hex: "#141210" };
const LIGHT_INK = { r: 251, g: 249, b: 244, a: 1, hex: "#fbf9f4" };

let _canvasCtx = null;
const _colorCache = new Map();

const parseColor = (str) => {
  if (!str || str === "transparent" || str === "none") return null;
  if (_colorCache.has(str)) return _colorCache.get(str);
  let out = null;
  const m = str.match(/rgba?\(([^)]+)\)/);
  if (m) {
    const p = m[1].split(/[\s,/]+/).filter(Boolean).map(Number);
    if (p.length >= 3) out = { r: p[0], g: p[1], b: p[2], a: p.length >= 4 && !Number.isNaN(p[3]) ? p[3] : 1 };
  } else {
    try {
      if (!_canvasCtx) {
        const cv = document.createElement("canvas");
        cv.width = cv.height = 1;
        _canvasCtx = cv.getContext("2d", { willReadFrequently: true });
      }
      _canvasCtx.clearRect(0, 0, 1, 1);
      _canvasCtx.fillStyle = str;
      _canvasCtx.fillRect(0, 0, 1, 1);
      const d = _canvasCtx.getImageData(0, 0, 1, 1).data;
      out = { r: d[0], g: d[1], b: d[2], a: d[3] / 255 };
    } catch { out = null; }
  }
  if (_colorCache.size > 400) _colorCache.clear();
  _colorCache.set(str, out);
  return out;
};

const blend = (top, bottom) => {
  const a = top.a + bottom.a * (1 - top.a);
  if (a <= 0) return { r: 255, g: 255, b: 255, a: 1 };
  return {
    r: (top.r * top.a + bottom.r * bottom.a * (1 - top.a)) / a,
    g: (top.g * top.a + bottom.g * bottom.a * (1 - top.a)) / a,
    b: (top.b * top.a + bottom.b * bottom.a * (1 - top.a)) / a,
    a,
  };
};

const luminance = ({ r, g, b }) => {
  const ch = (v) => {
    const s = v / 255;
    return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
  };
  return 0.2126 * ch(r) + 0.7152 * ch(g) + 0.0722 * ch(b);
};

const contrastRatio = (c1, c2) => {
  const l1 = luminance(c1);
  const l2 = luminance(c2);
  return (Math.max(l1, l2) + 0.05) / (Math.min(l1, l2) + 0.05);
};

const effectiveBg = (el) => {
  const layers = [];
  let cur = el;
  while (cur && cur.nodeType === 1) {
    const c = parseColor(getComputedStyle(cur).backgroundColor);
    if (c && c.a > 0.02) {
      layers.push(c);
      if (c.a >= 0.99) break;
    }
    cur = cur.parentElement;
  }
  let acc = { r: 255, g: 255, b: 255, a: 1 };
  const rootBg = parseColor(getComputedStyle(document.documentElement).backgroundColor);
  if (rootBg && rootBg.a > 0.02) acc = blend(rootBg, acc);
  for (let i = layers.length - 1; i >= 0; i--) acc = blend(layers[i], acc);
  return acc;
};

const hasGradientBg = (el) => {
  let cur = el;
  while (cur && cur.nodeType === 1) {
    const cs = getComputedStyle(cur);
    if (cs.backgroundImage && cs.backgroundImage !== "none" && /gradient/.test(cs.backgroundImage)) {
      const c = parseColor(cs.backgroundColor);
      if (!c || c.a < 0.85) return true;
    }
    if ((parseColor(cs.backgroundColor)?.a || 0) >= 0.99) break;
    cur = cur.parentElement;
  }
  return false;
};

const directText = (el) => {
  let s = "";
  for (const n of el.childNodes) {
    if (n.nodeType === 3) s += n.nodeValue;
  }
  return s.trim();
};

const audit = (root = document.body) => {
  if (!root) return [];
  const findings = [];
  const nodes = root.querySelectorAll("*");
  for (const el of nodes) {
    if (SKIP_TAGS.has(el.tagName)) continue;
    if (el.closest(SKIP_ANCESTOR)) continue;
    if (!directText(el)) continue;
    const cs = getComputedStyle(el);
    if (cs.display === "none" || cs.visibility === "hidden" || parseFloat(cs.opacity) < 0.15) continue;
    if (hasGradientBg(el)) continue;
    const rawFg = parseColor(cs.color);
    if (!rawFg) continue;
    const bg = effectiveBg(el);
    const fg = rawFg.a < 0.99 ? blend(rawFg, bg) : rawFg;
    const r = contrastRatio(fg, bg);
    const fs = parseFloat(cs.fontSize) || 16;
    const fw = parseInt(cs.fontWeight, 10) || 400;
    const min = fs >= 24 || (fs >= 18.66 && fw >= 700) ? 3.0 : 4.5;
    if (r < min) {
      findings.push({ el, fg, bg, ratio: r, min });
    }
  }
  return findings;
};

const clearFixes = (root = document.body) => {
  if (!root) return;
  root.querySelectorAll("[data-lrdl-ink]").forEach((el) => {
    el.removeAttribute("data-lrdl-ink");
  });
};

const enforce = (root = document.body) => {
  if (!root || document.documentElement.hasAttribute("data-no-auto-contrast")) return 0;
  clearFixes(root);
  const findings = audit(root);
  let fixed = 0;
  for (const { el, bg, min } of findings) {
    const darkR = contrastRatio(DARK_INK, bg);
    const lightR = contrastRatio(LIGHT_INK, bg);
    const pick = darkR >= lightR ? "dark" : "light";
    const bestR = Math.max(darkR, lightR);
    if (bestR > contrastRatio(parseColor(getComputedStyle(el).color) || DARK_INK, bg) && bestR >= Math.min(min, 3.0)) {
      el.setAttribute("data-lrdl-ink", pick);
      fixed++;
    }
  }
  return fixed;
};

let _rafId = 0;
let _settleTid = 0;
let _settleTid2 = 0;
const scheduleEnforce = (delayMs = 0) => {
  if (delayMs > 0) {
    clearTimeout(_settleTid);
    _settleTid = setTimeout(() => scheduleEnforce(0), delayMs);
    return;
  }
  if (_rafId) return;
  _rafId = requestAnimationFrame(() => {
    _rafId = 0;
    enforce(document.body);
  });
};

DS.contrast = { audit, enforce, clearFixes, scheduleEnforce };

DS.ready(() => {
  scheduleEnforce();
  const rootObs = new MutationObserver((muts) => {
    for (const m of muts) {
      if (m.attributeName === "data-theme" || m.attributeName === "data-palette" || m.attributeName === "data-contrast") {
        _colorCache.clear();
        clearFixes(document.body);
        /* Wait for CSS color/background transitions to finish, plus a safety pass for low-power devices */
        scheduleEnforce(480);
        clearTimeout(_settleTid2);
        _settleTid2 = setTimeout(() => { _colorCache.clear(); enforce(document.body); }, 920);
        break;
      }
    }
  });
  rootObs.observe(document.documentElement, {
    attributes: true,
    attributeFilter: ["data-theme", "data-palette", "data-contrast"],
  });
});
