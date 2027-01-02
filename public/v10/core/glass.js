/* Liquid glass. glass(el) gives a floating surface a real lens: the backdrop is
   bent through an SVG displacement map computed from the element's own size and
   corner radius (a convex bevel, Snell refraction, slight colour dispersion),
   then lit with a rim highlight that follows the pointer.

   Chromium refracts. Safari and Firefox cannot run SVG filters on a backdrop,
   so they get the same surface with frost instead. html[data-glass] can force
   "frost" or "solid"; reduced transparency always gets solid. */
import { onSize } from "./motion.js";
const root = document.documentElement;
const NS = "http://www.w3.org/2000/svg";
const canRefract = Boolean(window.chrome || navigator.userAgentData?.brands?.some((b) => /Chromium/.test(b.brand))) && CSS.supports("backdrop-filter", "url(#a)");
let defs = null;
let id = 0;
const maps = new Map();

/* bevel(t): refracted offset (0..1) at t, 0 = rim, 1 = start of the flat */
const IOR = 1.5;
const bevel = Array.from({ length: 65 }, (_, i) => {
  const t = Math.max(.001, i / 64);
  const h = (x) => (1 - (1 - x) ** 4) ** .25; /* convex squircle profile */
  const slope = (h(Math.min(1, t + .002)) - h(Math.max(0, t - .002))) / .004;
  const a = Math.atan(slope); const b = Math.asin(Math.sin(a) / IOR);
  return Math.tan(a - b) * (h(t) * .55 + .45);
});
const top = Math.max(...bevel.slice(2)); const curve = bevel.map((v) => Math.min(1, v / top));

function lens(w, h, r, edge) {
  const key = `${w}|${h}|${r}|${edge}`;
  if (maps.has(key)) return maps.get(key);
  const cv = document.createElement("canvas"); const s = Math.min(1, 900 / Math.max(w, h)); const W = cv.width = Math.max(1, Math.round(w * s)); const H = cv.height = Math.max(1, Math.round(h * s));
  const g = cv.getContext("2d"); const im = g.createImageData(W, H); const d = im.data;
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const px = (x + .5) / s - w / 2; const py = (y + .5) / s - h / 2;
    const qx = Math.abs(px) - (w / 2 - r); const qy = Math.abs(py) - (h / 2 - r);
    let nx = 0; let ny = 0; let dist;
    if (qx > 0 && qy > 0) { const l = Math.hypot(qx, qy) || 1; dist = r - l; nx = (qx / l) * Math.sign(px); ny = (qy / l) * Math.sign(py); } else if (qx > qy) { dist = r - qx; nx = Math.sign(px); } else { dist = r - qy; ny = Math.sign(py); }
    const t = Math.min(1, Math.max(0, dist / edge)); const m = t >= 1 ? 0 : curve[Math.round(t * 64)];
    const i = (y * W + x) * 4; d[i] = 128 - nx * m * 127; d[i + 1] = 128 - ny * m * 127; d[i + 2] = 128; d[i + 3] = 255;
  }
  g.putImageData(im, 0, 0);
  const url = cv.toDataURL(); maps.set(key, url); if (maps.size > 60) maps.delete(maps.keys().next().value);
  return url;
}
const svg = (name, at) => { const e = document.createElementNS(NS, name); for (const k in at) e.setAttribute(k, at[k]); return e; };
function build(fid, w, h, r) {
  const edge = Math.min(Math.max(r, 14) * 1.15, Math.min(w, h) / 2, 38); const power = Math.min(104, edge * 3.1); const url = lens(w, h, Math.min(r, w / 2, h / 2), edge);
  const f = svg("filter", { id: fid, x: 0, y: 0, width: w, height: h, filterUnits: "userSpaceOnUse", primitiveUnits: "userSpaceOnUse", "color-interpolation-filters": "sRGB" });
  f.append(svg("feImage", { href: url, x: 0, y: 0, width: w, height: h, preserveAspectRatio: "none", result: "map" }), svg("feGaussianBlur", { in: "SourceGraphic", stdDeviation: h > 110 ? 5 : 2.4, result: "soft" }));
  /* three channels, bent by slightly different amounts: chromatic dispersion */
  const pass = (ch, k) => { const m = ["0 0 0 0 0", "0 0 0 0 0", "0 0 0 0 0"]; m[ch] = [0, 0, 0, 0, 0].map((_, i) => (i === ch ? 1 : 0)).join(" "); f.append(svg("feDisplacementMap", { in: "soft", in2: "map", scale: power * k, xChannelSelector: "R", yChannelSelector: "G", result: `d${ch}` }), svg("feColorMatrix", { in: `d${ch}`, values: `${m.join(" ")} 0 0 0 1 0`, result: `c${ch}` })); };
  pass(0, 1); pass(1, .92); pass(2, .84);
  f.append(svg("feBlend", { in: "c0", in2: "c1", mode: "screen", result: "rg" }), svg("feBlend", { in: "rg", in2: "c2", mode: "screen", result: "rgb" }), svg("feColorMatrix", { in: "rgb", type: "saturate", values: "1.35" }));
  return f;
}
const solid = matchMedia("(prefers-reduced-transparency: reduce)");
/** glass(el, {lens:false}) -> cleanup. Re-cuts the lens when the element resizes. */
export function glass(el, { refract = true } = {}) {
  if (el.__unglass) return el.__unglass;
  const fid = `lr-glass-${++id}`; let node = null; let key = ""; let wait = 0;
  el.classList.add("lr-glass");
  const cut = () => {
    wait = 0; const w = el.offsetWidth; const h = el.offsetHeight; if (!w || !h) return;
    const on = refract && canRefract && !solid.matches && !["frost", "solid"].includes(root.dataset.glass) && w * h < 900000;
    if (!on) { el.style.removeProperty("--lens"); el.removeAttribute("data-lens"); key = ""; return; }
    const r = Math.min(parseFloat(getComputedStyle(el).borderTopLeftRadius) || 0, w / 2, h / 2); const k = `${w}|${h}|${Math.round(r)}`; if (k === key) return; key = k;
    if (!defs) { defs = svg("svg", { width: 0, height: 0, "aria-hidden": "true", style: "position:absolute;pointer-events:none" }); document.body.append(defs); }
    const next = build(fid, w, h, Math.round(r)); node ? node.replaceWith(next) : defs.append(next); node = next;
    el.style.setProperty("--lens", `url(#${fid})`); el.setAttribute("data-lens", "");
  };
  /* while a size animates, keep the last lens and re-cut at most every 48ms */
  const queue = () => { if (!wait) wait = setTimeout(cut, key ? 48 : 0); };
  cut(); const off = onSize(el, queue); const mo = new MutationObserver(queue); mo.observe(root, { attributes: true, attributeFilter: ["data-glass"] });
  const shine = (e) => { const r = el.getBoundingClientRect(); el.style.setProperty("--gx", `${((e.clientX - r.left) / r.width) * 100}%`); el.style.setProperty("--gy", `${((e.clientY - r.top) / r.height) * 100}%`); };
  el.addEventListener("pointermove", shine, { passive: true });
  return el.__unglass = () => { off(); mo.disconnect(); clearTimeout(wait); node?.remove(); el.removeEventListener("pointermove", shine); el.classList.remove("lr-glass"); el.style.removeProperty("--lens"); el.removeAttribute("data-lens"); delete el.__unglass; };
}
