/* Liquid glass. glass(el) gives a floating surface a real lens: the backdrop is
   bent through an SVG displacement map computed from the element's own corner
   radius (a convex bevel, Snell refraction, slight colour dispersion). The rim
   stays sharp and bends; the middle is frosted and tinted so text stays legible.
   The map is cut in nine slices: resizing only moves them, so a lens is exact
   on every frame of a morph and is shared by everything with the same corner.

   Chromium refracts. Safari and Firefox cannot run SVG filters on a backdrop,
   so they get the same surface with frost instead. html[data-glass] can force
   "frost" or "solid"; reduced transparency always gets solid. */
import { onSize, unit } from "./motion.js";
const root = document.documentElement;
const NS = "http://www.w3.org/2000/svg";
const canRefract = Boolean(window.chrome || navigator.userAgentData?.brands?.some((b) => /Chromium/.test(b.brand))) && CSS.supports("backdrop-filter", "url(#a)");
const svg = (name, at) => { const e = document.createElementNS(NS, name); for (const k in at) e.setAttribute(k, at[k]); return e; };
const merge = (names, at = {}) => { const m = svg("feMerge", at); m.append(...names.map((n) => svg("feMergeNode", { in: n }))); return m; };
let defs = null;
let id = 0;

/* bevel[t]: refracted offset (0..1) at t, 0 = rim, 64 = start of the flat */
const IOR = 1.5;
const bevel = Array.from({ length: 65 }, (_, i) => {
  const t = Math.max(.004, i / 64);
  const h = (x) => (1 - (1 - x) ** 3) ** (1 / 3); /* convex squircle profile */
  const a = Math.atan((h(Math.min(1, t + .004)) - h(Math.max(0, t - .004))) / .008);
  return Math.tan(a - Math.asin(Math.sin(a) / IOR)) * (h(t) * .5 + .5);
}).map((v, _, all) => Math.min(1, v / all[2]));

/* red/green: where to look. blue: how much of this pixel belongs to the rim */
const cuts = new Map();
function slices(r, edge) {
  const key = `${r}|${edge}`; if (cuts.has(key)) return cuts.get(key);
  const c = Math.ceil(Math.max(r, edge)); const n = c * 2 + 2; const mid = n / 2; const far = n - c;
  const cv = (w, h) => Object.assign(document.createElement("canvas"), { width: w, height: h });
  const g = cv(n, n).getContext("2d"); const im = g.createImageData(n, n);
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
    const px = x + .5 - mid; const py = y + .5 - mid; const qx = Math.abs(px) - (mid - r); const qy = Math.abs(py) - (mid - r);
    let nx = 0; let ny = 0; let dist;
    if (qx > 0 && qy > 0) { const l = Math.hypot(qx, qy) || 1; dist = r - l; nx = (qx / l) * Math.sign(px); ny = (qy / l) * Math.sign(py); } else if (qx > qy) { dist = r - qx; nx = Math.sign(px); } else { dist = r - qy; ny = Math.sign(py); }
    const t = Math.min(1, Math.max(0, dist / edge)); const m = t >= 1 ? 0 : bevel[Math.round(t * 64)];
    im.data.set([128 - nx * m * 127, 128 - ny * m * 127, 255 * (1 - t) ** 1.25, 255], (y * n + x) * 4);
  }
  g.putImageData(im, 0, 0);
  const url = [[0, 0, n, c], [0, far, n, c], [0, 0, c, n], [far, 0, c, n]].map(([x, y, w, h], i) => { const o = cv(i < 2 ? 1 : w, i < 2 ? h : 1); o.getContext("2d").drawImage(g.canvas, i < 2 ? -c : -x, i < 2 ? -y : -c); return o.toDataURL(); });
  for (const [x, y] of [[0, 0], [far, 0], [0, far], [far, far]]) { const o = cv(c, c); o.getContext("2d").drawImage(g.canvas, -x, -y); url.push(o.toDataURL()); }
  const out = { c, url }; cuts.set(key, out); return out;
}
function build(fid, r, edge, blur) {
  const { url, c } = slices(r, edge); const power = edge * 4.4; 
  const f = svg("filter", { id: fid, x: 0, y: 0, filterUnits: "userSpaceOnUse", primitiveUnits: "userSpaceOnUse", "color-interpolation-filters": "sRGB" });
  const imgs = url.map((href, i) => svg("feImage", { href, preserveAspectRatio: "none", result: `s${i}` }));
  f.append(svg("feFlood", { "flood-color": "rgb(128,128,0)", result: "flat" }), ...imgs, merge(["flat", ...url.map((_, i) => `s${i}`)], { result: "map" }),
    svg("feGaussianBlur", { in: "SourceGraphic", stdDeviation: blur }), svg("feColorMatrix", { type: "saturate", values: 1.5, result: "fog" }), svg("feFlood", { style: "flood-color:var(--glass-tint)", result: "tint" }),
    svg("feGaussianBlur", { in: "SourceGraphic", stdDeviation: blur / 14, result: "clear" }));
  /* three channels, bent by slightly different amounts: chromatic dispersion */
  ["1 0 0 0 0 0 0 0 0 0 0 0 0 0 0", "0 0 0 0 0 0 1 0 0 0 0 0 0 0 0", "0 0 0 0 0 0 0 0 0 0 0 0 1 0 0"].forEach((only, i) => f.append(svg("feDisplacementMap", { in: "clear", in2: "map", scale: power * (1 - i * .07), xChannelSelector: "R", yChannelSelector: "G" }), svg("feColorMatrix", { values: `${only} 0 0 0 1 0`, result: `c${i}` })));
  f.append(svg("feBlend", { in: "c0", in2: "c1", mode: "screen", result: "rg" }), svg("feBlend", { in: "rg", in2: "c2", mode: "screen", result: "bent" }),
    svg("feColorMatrix", { in: "map", values: "0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 1 0 0", result: "mask" }), svg("feComposite", { in: "bent", in2: "mask", operator: "in", result: "rim" }), merge(["fog", "tint", "rim"]));
  /* top, bottom, left, right, then the corners over them */
  const fit = (w, h) => { const set = (e, v) => ["x", "y", "width", "height"].forEach((k, i) => e.setAttribute(k, v[i])); set(f, [0, 0, w, h]); [[0, 0, w, c], [0, h - c, w, c], [0, 0, c, h], [w - c, 0, c, h], [0, 0, c, c], [w - c, 0, c, c], [0, h - c, c, c], [w - c, h - c, c, c]].forEach((b, i) => set(imgs[i], b)); };
  return { f, fit };
}
const solid = matchMedia("(prefers-reduced-transparency: reduce)");
/** glass(el, {refract:false}) -> cleanup. The lens follows the element's size and corner. */
export function glass(el, { refract = true } = {}) {
  if (el.__unglass) return el.__unglass;
  const fid = `lr-glass-${++id}`; let lens = null; let key = "";
  el.classList.add("lr-glass");
  const drop = () => { lens?.f.remove(); lens = null; key = ""; el.style.removeProperty("--lens"); el.removeAttribute("data-lens"); };
  const cut = () => {
    const u = unit(); const cs = getComputedStyle(el); const w = parseFloat(cs.width); const h = parseFloat(cs.height); if (!w || !h) return;
    if (!refract || !canRefract || solid.matches || ["frost", "solid"].includes(root.dataset.glass) || w * h > 900000 * u * u) { drop(); return; }
    const corner = cs.borderTopLeftRadius; const half = Math.min(w, h) / 2; const r = Math.floor(Math.min(corner.includes("%") ? half : parseFloat(corner) || 0, half));
    const edge = Math.round(Math.min(half, Math.max(10 * u, Math.min(24 * u, r * .68)))); const blur = Math.round((h > 110 * u ? 9 : 6) * u); const k = `${r}|${edge}|${blur}`;
    if (k !== key) { lens?.f.remove(); lens = build(fid, r, edge, blur); defs ||= document.body.appendChild(svg("svg", { width: 0, height: 0, "aria-hidden": "true", style: "position:absolute;pointer-events:none" })); defs.append(lens.f); key = k; }
    lens.fit(w, h); el.style.setProperty("--lens", `url(#${fid})`); el.setAttribute("data-lens", "");
  };
  cut(); const off = onSize(el, cut); const mo = new MutationObserver(cut); mo.observe(root, { attributes: true, attributeFilter: ["data-glass"] });
  const shine = (e) => { const r = el.getBoundingClientRect(); el.style.setProperty("--gx", `${((e.clientX - r.left) / r.width) * 100}%`); el.style.setProperty("--gy", `${((e.clientY - r.top) / r.height) * 100}%`); };
  el.addEventListener("pointermove", shine, { passive: true });
  return el.__unglass = () => { off(); mo.disconnect(); drop(); el.removeEventListener("pointermove", shine); el.classList.remove("lr-glass"); delete el.__unglass; };
}
