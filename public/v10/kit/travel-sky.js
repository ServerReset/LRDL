/* A printed landscape that is also the forecast: the near hill is the
   temperature curve, and the sun crosses it on the same time axis. */
import { raw } from "../core/element.js";
import { linePath } from "./chart.js";
import { hash } from "../core/format.js";

/* each sky: cloud cover, and what falls out of it */
export const SKIES = {
  sun: { name: "Sunny", night: "Clear", icon: "sun", cover: 0, wet: 0 }, partly: { name: "Some cloud", icon: "cloud-sun", cover: 2, wet: 0 }, cloud: { name: "Cloudy", icon: "cloud", cover: 5, wet: 0 }, wind: { name: "Windy", icon: "wind", cover: 3, wet: 0 }, fog: { name: "Fog", icon: "cloud-fog", cover: 2, wet: 0 },
  drizzle: { name: "Drizzle", icon: "cloud-drizzle", cover: 4, wet: 1 }, rain: { name: "Rain", icon: "cloud-rain", cover: 5, wet: 1 }, storm: { name: "Storms", icon: "cloud-lightning", cover: 5, wet: 1 }, snow: { name: "Snow", icon: "snowflake", cover: 4, wet: 1 },
};
export const skyOf = (s) => (SKIES[s] ? s : { sunny: "sun", clear: "sun", cloudy: "cloud", thunder: "storm", showers: "rain" }[s] || "partly");
const rnd = (i, k) => { const x = Math.sin(hash(k) % 1000 + i * 12.9898) * 43758.5453; return x - Math.floor(x); };
const CLOUD = "M14 40a13 13 0 0 1 1-26a20 20 0 0 1 37-5a15 15 0 0 1 23 9a11 11 0 0 1 2 22z";
const PUFFS = [[.5, .1, 1.5], [.83, .3, 1.15], [.66, .22, 1.8], [.5, .36, 1], [.95, .06, 1.6]];
const tree = (x, y, k) => `<g class="lr-scape-tree" transform="translate(${x} ${y}) scale(${k})"><g><path d="M0 2V-14" /><path class="lr-scape-leaf" d="M0-44C13-36 13-12 0-12S-13-36 0-44Z"/></g></g>`;

/** hill(temps, {w, h}) -> the curve: points, path and y(hour) */
export function hill(temps, w, h) {
  const lo = Math.min(...temps); const hi = Math.max(...temps); const top = h * .56; const low = h * .83; const Y = (t) => (hi === lo ? (top + low) / 2 : low - ((t - lo) / (hi - lo)) * (low - top));
  /* whole degrees make stairs; a hill is smoother than that */
  for (let n = 0; n < 2; n++) temps = temps.map((t, i) => (temps[Math.max(0, i - 1)] + t * 2 + temps[Math.min(temps.length - 1, i + 1)]) / 4);
  const pts = temps.map((t, i) => [(i / (temps.length - 1)) * w, Y(t)]); return { pts, line: linePath(pts) };
}
/** land(temps, {w, h, u}) -> everything that does not move while you scrub */
export function land(temps, { w, h, u }) {
  const k = u * Math.min(1.5, Math.max(.62, h / (320 * u))); const { line } = hill(temps, w, h); const back = h * .62; const hx = w * .8; const wave = w / 4; const n = Math.ceil(w / (210 * k));
  const ridge = (y, a, s) => `M${-wave} ${y}${Array.from({ length: 4 }, (_, i) => `q${wave / 2} ${(i + s) % 2 ? a : -a} ${wave} 0`).join("")}t${wave} 0t${wave} 0V${h + 9}H${-wave}Z`;
  const fall = (cls, count, one) => `<g class="lr-scape-fall ${cls}">${[0, 1].map((p) => `<g transform="translate(0 ${p * -h})">${Array.from({ length: count }, (_, i) => one(rnd(i, cls) * (w + h * .2), rnd(i, `${cls}y`) * h, i)).join("")}</g>`).join("")}</g>`;
  const many = Math.min(150, Math.round((w * h) / (5200 * k * k)));
  return raw(`<rect class="lr-scape-base" width="${w}" height="${h}"/>
  <g class="lr-scape-stars">${Array.from({ length: Math.min(70, Math.round(w / (15 * k))) }, (_, i) => `<circle cx="${rnd(i, "s") * w}" cy="${rnd(i, "t") * h * .55}" r="${(.8 + rnd(i, "r") * 1.3) * k}"/>`).join("")}</g>
  <g class="lr-scape-sun"><circle class="lr-scape-h3" r="${150 * k}"/><circle class="lr-scape-h2" r="${104 * k}"/><circle class="lr-scape-h1" r="${64 * k}"/><circle class="lr-scape-disc" r="${30 * k}"/></g>
  <g class="lr-scape-moon"><g transform="translate(${w - Math.min(w * .22, 130 * k)} ${h * .24})"><circle class="lr-scape-h3" r="${92 * k}"/><circle class="lr-scape-h2" r="${58 * k}"/><circle class="lr-scape-disc" r="${27 * k}"/><circle class="lr-scape-crater" cx="${-9 * k}" cy="${-6 * k}" r="${6 * k}"/><circle class="lr-scape-crater" cx="${8 * k}" cy="${8 * k}" r="${4 * k}"/><circle class="lr-scape-crater" cx="${9 * k}" cy="${-10 * k}" r="${3 * k}"/></g></g>
  <g>${PUFFS.map(([x, y, s], i) => `<g class="lr-scape-puff" data-n="${i}" style="--t:${26 + i * 7}s"><path transform="translate(${x * w - 45 * s * k} ${y * h}) scale(${s * k})" d="${CLOUD}"/></g>`).join("")}</g>
  <path class="lr-scape-bolt" transform="translate(${w * .68} ${h * .3}) scale(${k * 1.1})" d="M14 0L-6 34H8L0 66L30 24H15L26 0Z"/>
  ${fall("lr-scape-rain", many, (x, y) => `<path d="M${x} ${y}l${-4 * k} ${15 * k}"/>`)}
  <path class="lr-scape-far" d="${ridge(back, 46 * k, 0)}"/>
  <g class="lr-scape-home" transform="translate(${hx} ${back + 2 * k}) scale(${k})"><path class="lr-scape-smoke" d="M21-44q-6-8 0-15t0-15"/><path class="lr-scape-chim" d="M16-24V-42h9v20Z"/><path class="lr-scape-wall" d="M-24 20V-16H24V20Z"/><path class="lr-scape-roof" d="M-31-14L0-38L31-14Z"/><rect class="lr-scape-win" x="-15" y="-7" width="12" height="12" rx="3"/><path class="lr-scape-door" d="M4 20V0q0-6 6-6t6 6V20Z"/></g>
  ${Array.from({ length: n }, (_, i) => { const x = w * .07 + (i / n) * w * .68; return tree(x, back + 14 * k + rnd(i, "q") * 10 * k, k * (.8 + rnd(i, "k") * .5)); }).join("")}
  <path class="lr-scape-near" d="${line}h9V${h + 9}H-9V${hill(temps, w, h).pts[0][1]}H0"/><path class="lr-scape-curve" d="${line}"/>
  ${fall("lr-scape-snow", Math.round(many * .7), (x, y, i) => `<circle cx="${x}" cy="${y}" r="${(1.6 + (i % 3)) * k}"/>`)}
  <g class="lr-scape-fog">${[.4, .5, .6, .7].map((y, i) => `<rect x="${(i % 2 ? .1 : -.1) * w}" y="${y * h}" width="${w}" height="${18 * k}" rx="${9 * k}"/>`).join("")}</g>`);
}
/** sunAt(hour, rise, set, {w, h}) -> [x, y]; below the ridge outside daylight */
export const sunAt = (t, rise, set, { w, h }) => [(t / 24) * w, h * .7 - Math.sin(Math.PI * Math.max(-.3, Math.min(1.3, (t - rise) / (set - rise)))) * h * .5];
export const phase = (t, rise, set) => (t < rise - .6 || t > set + .6 ? "night" : t < rise + .9 || t > set - .9 ? "edge" : "day");
/** day(lo, hi) -> 25 plausible temperatures when only the extremes are known */
export const curve = (lo, hi) => Array.from({ length: 25 }, (_, i) => lo + (hi - lo) * (.5 - .5 * Math.cos(((i - 5 + 24) % 24 < 10 ? ((i - 5 + 24) % 24) / 10 : 1 + (((i - 5 + 24) % 24) - 10) / 14) * Math.PI)));

