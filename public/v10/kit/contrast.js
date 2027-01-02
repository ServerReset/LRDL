/* Contrast maths: WCAG ratios and the smallest nudge that makes a pair pass. */
let g;
/** rgb("any css colour") -> [r, g, b] 0..255 */
export function rgb(c) { g ||= Object.assign(document.createElement("canvas"), { width: 1, height: 1 }).getContext("2d", { willReadFrequently: true }); g.clearRect(0, 0, 1, 1); g.fillStyle = "#000"; g.fillStyle = c; g.fillRect(0, 0, 1, 1); return [...g.getImageData(0, 0, 1, 1).data].slice(0, 3); }
export const hex = (c) => `#${(Array.isArray(c) ? c : rgb(c)).map((v) => Math.round(Math.min(255, Math.max(0, v))).toString(16).padStart(2, "0")).join("")}`;
export const light = (c) => { const [r, b, d] = rgb(c).map((v) => { v /= 255; return v <= .04045 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4; }); return .2126 * r + .7152 * b + .0722 * d; };
/** ratio("#fff", "navy") -> 1..21 */
export const ratio = (a, b) => { const x = light(a); const y = light(b); return (Math.max(x, y) + .05) / (Math.min(x, y) + .05); };
/** pass(colour, against, 4.5): same hue, moved just far enough from `against` */
export function pass(c, on, want = 4.5) {
  if (ratio(c, on) >= want) return hex(c);
  for (let k = 2; k <= 100; k += 2) for (const to of light(c) > light(on) ? ["white", "black"] : ["black", "white"]) { const x = hex(`color-mix(in oklab, ${to} ${k}%, ${hex(c)})`); if (ratio(x, on) >= want) return x; }
  return hex(c);
}
