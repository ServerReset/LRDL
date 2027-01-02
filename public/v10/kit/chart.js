/* Chart geometry and tiny charts shared by every data component. */
import { html, raw } from "../core/element.js";
const r2 = (n) => +n.toFixed(2);
export const scale = (d0, d1, r0, r1) => (v) => r0 + ((v - d0) / (d1 - d0 || 1)) * (r1 - r0);
/** ticks(min,max,n) -> nice round values covering the range */
export function ticks(lo, hi, n = 4) { if (lo === hi) { hi = lo + 1; } const raw0 = (hi - lo) / n; const mag = 10 ** Math.floor(Math.log10(raw0)); const step = [1, 2, 2.5, 5, 10].map((k) => k * mag).find((s) => s >= raw0); const out = []; for (let v = Math.floor(lo / step) * step; v <= hi + step * .999; v += step) out.push(+v.toPrecision(12)); return out; }
/** monotone smooth path through [[x,y],…] (never overshoots the data) */
export function linePath(p) {
  if (p.length < 2) return p.length ? `M${r2(p[0][0])} ${r2(p[0][1])}h.01` : "";
  const n = p.length; const m = []; const s = [];
  for (let i = 0; i < n - 1; i++) s[i] = (p[i + 1][1] - p[i][1]) / (p[i + 1][0] - p[i][0] || 1);
  m[0] = s[0]; m[n - 1] = s[n - 2]; for (let i = 1; i < n - 1; i++) m[i] = s[i - 1] * s[i] <= 0 ? 0 : (2 * s[i - 1] * s[i]) / (s[i - 1] + s[i]);
  return p.reduce((d, q, i) => { if (!i) return `M${r2(q[0])} ${r2(q[1])}`; const a = p[i - 1]; const h = (q[0] - a[0]) / 3; return `${d}C${r2(a[0] + h)} ${r2(a[1] + m[i - 1] * h)} ${r2(q[0] - h)} ${r2(q[1] - m[i] * h)} ${r2(q[0])} ${r2(q[1])}`; }, "");
}
export const areaPath = (p, y0) => (p.length ? `${linePath(p)}L${r2(p.at(-1)[0])} ${r2(y0)}L${r2(p[0][0])} ${r2(y0)}Z` : "");
export const polar = (cx, cy, r, turn) => [cx + r * Math.sin(turn * 2 * Math.PI), cy - r * Math.cos(turn * 2 * Math.PI)];
/** arc(cx,cy,r,from,to) stroke path; turns 0..1 clockwise from 12 o'clock */
export function arc(cx, cy, r, a, b) { if (b - a >= 1) b = a + .9999; const [x0, y0] = polar(cx, cy, r, a); const [x1, y1] = polar(cx, cy, r, b); return `M${r2(x0)} ${r2(y0)}A${r} ${r} 0 ${b - a > .5 ? 1 : 0} 1 ${r2(x1)} ${r2(y1)}`; }
/** wedge(cx,cy,r0,r1,from,to) filled donut slice */
export function wedge(cx, cy, r0, r1, a, b) { if (b - a >= 1) b = a + .9999; const big = b - a > .5 ? 1 : 0; const P = (r, t) => polar(cx, cy, r, t).map(r2).join(" "); return `M${P(r1, a)}A${r1} ${r1} 0 ${big} 1 ${P(r1, b)}L${P(r0, b)}A${r0} ${r0} 0 ${big} 0 ${P(r0, a)}Z`; }
/** spark([..], {tone, area, h}) inline sparkline that stretches to its box */
export function spark(v, { tone, area = true, h = 40, label = "" } = {}) {
  if (!v?.length) return ""; if (v.length === 1) v = [v[0], v[0]]; const lo = Math.min(...v); const hi = Math.max(...v); const X = scale(0, v.length - 1, 0, 100); const Y = scale(lo, hi === lo ? lo + 1 : hi, h - 4, 4); const p = v.map((y, i) => [X(i), Y(y)]);
  return html`<svg class="lr-spark" ${tone ? raw(`tone="${tone}"`) : ""} viewBox="0 0 100 ${h}" preserveAspectRatio="none" style="height:${h / 16}rem" ${label ? html`role="img" aria-label="${label}"` : raw('aria-hidden="true"')}>${area && html`<path class="lr-spark-area" d="${areaPath(p, h)}"/>`}<path class="lr-spark-line" vector-effect="non-scaling-stroke" d="${linePath(p)}"/></svg>`;
}
/** ring(72, {size, width, tone, body, label}) progress ring with centred content */
export function ring(v, { size = 120, width = 14, tone, body = "", label = "Progress" } = {}) {
  const r = 50 - (width / size) * 50 - 1; const w = (width / size) * 100; const k = Math.max(0, Math.min(100, +v || 0));
  return html`<span class="lr-ring" ${tone ? raw(`tone="${tone}"`) : ""} role="img" aria-label="${label}: ${Math.round(k)}%" style="--size:${size / 16}rem;--v:${k}"><svg viewBox="0 0 100 100" aria-hidden="true"><circle class="lr-ring-edge" cx="50" cy="50" r="${r}" stroke-width="${w + 3}"/><circle class="lr-ring-base" cx="50" cy="50" r="${r}" stroke-width="${w}"/><circle class="lr-ring-val" cx="50" cy="50" r="${r}" stroke-width="${w}" pathLength="100"/></svg><span class="lr-ring-body">${body}</span></span>`;
}
/** the fixed series order; never cycle past it - fold extras into "Other" */
export const SERIES = ["rust", "sky", "sun", "plum", "mint", "pink", "teal"];
