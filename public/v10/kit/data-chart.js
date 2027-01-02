/* Charts drawn at their real size. draw(model) -> {H, svg, find, move, show}.
   model: {type, W, u, labels, series:[{name, data, tone, kind, off}], fmt, log, goal, flip, tw(text), h}
   Every x goes through fx() so right-to-left pages read right to left. */
import { html, raw } from "../core/element.js";
import { clamp } from "../core/input.js";
import { num } from "../core/format.js";
import { scale, ticks, linePath, areaPath, polar } from "./chart.js";
import { readout } from "./data.js";

/* CVD-checked order: any neighbours stay apart, and so do the first four together */
export const ORDER = ["rust", "sky", "pink", "sun", "teal", "plum", "mint"];
const r1 = (n) => Math.round(n * 10) / 10;
const sum = (a) => a.reduce((x, y) => x + (y || 0), 0);
const parse = (v) => (Array.isArray(v) ? v : String(v).split(",").map((x) => x.trim())).map((x) => { if (typeof x === "string" && x.includes(":")) { const [a, b, ...l] = x.split(":"); return { x: +a, y: +b, label: l.join(":") }; } if (x && typeof x === "object") return x; return x === "" || x == null || Number.isNaN(+x) ? null : +x; });

/** readSeries(list, labels, type) -> series with data, tone and kind. Extras past seven fold into "Other". */
export function readSeries(list, labels, type) {
  let s = list.map((x) => (x.data === "" && /^[\d.,:\s+-]+$/.test(x.name) ? { ...x, name: "", data: x.name } : x)).map((x) => ({ ...x, data: parse(x.data) }));
  if (type === "donut" && s.length) { const one = s.every((x) => x.data.length < 2); s = (one ? s : labels.map((name, i) => ({ name, data: [s[0].data[i]] }))).map((x) => ({ ...x, data: [Math.max(0, x.data[0] || 0)] })); }
  if (s.length > 7 && !["scatter", "radar"].includes(type)) { const n = Math.max(...s.map((x) => x.data.length)); const rest = s.slice(6); s = [...s.slice(0, 6), { name: "Other", tone: "ink", data: Array.from({ length: n }, (_, i) => sum(rest.map((x) => x.data[i]))) }]; }
  const bars = ["bar", "stacked", "horizontal"].includes(type);
  return s.map((x, i) => ({ ...x, i, name: x.name || "Value", tone: x.tone || ORDER[i] || "ink", kind: x.type || (bars || (type === "mixed" && !i) ? "bar" : type === "area" ? "area" : "line") }));
}

/* largest-triangle-three-buckets: thousands of points, same silhouette */
function thin(p, n) { if (p.length <= n) return p; const out = [p[0]]; const k = (p.length - 2) / (n - 2); let a = 0; for (let i = 0; i < n - 2; i++) { const s = Math.floor((i + 1) * k) + 1; const e = Math.min(p.length, Math.floor((i + 2) * k) + 1); const nx = p.slice(s, e); const mx = sum(nx.map((q) => q[0])) / (nx.length || 1); const my = sum(nx.map((q) => q[1])) / (nx.length || 1); let best = -1; let at = a; for (let j = Math.floor(i * k) + 1; j < s; j++) { const ar = Math.abs((p[a][0] - mx) * (p[j][1] - p[a][1]) - (p[a][0] - p[j][0]) * (my - p[a][1])); if (ar > best) { best = ar; at = j; } } out.push(p[at]); a = at; } return [...out, p.at(-1)]; }
/* runs of points between gaps */
const runs = (p) => p.reduce((o, q) => { if (!q) o.push([]); else o.at(-1).push(q); return o; }, [[]]).filter((r) => r.length);
/* a capsule from base a to tip b along one axis; cross start c, thickness t. r0: corner at the base */
function capsule(a, b, c, t, vert, r0 = t / 2, r = t / 2) {
  const s = Math.sign(b - a) || -1; const L = Math.abs(b - a); const q = Math.min(r, L / 2, t / 2); const p = Math.min(r0, L / 2, t / 2); const P = (m, x) => (vert ? `${r1(x)} ${r1(m)}` : `${r1(m)} ${r1(x)}`);
  const o = (rr, m, x) => `A${r1(rr)} ${r1(rr)} 0 0 ${s > 0 !== vert ? 1 : 0} ${P(m, x)}`;
  return `M${P(a + s * p, c)}L${P(b - s * q, c)}${o(q, b, c + q)}L${P(b, c + t - q)}${o(q, b - s * q, c + t)}L${P(a + s * p, c + t)}${o(p, a, c + t - p)}L${P(a, c + p)}${o(p, a + s * p, c)}Z`;
}
/* a donut slice with soft corners */
function slice(cx, cy, r0, r, a, b, soft) {
  if (b - a > .998) return `M${cx - r} ${cy}a${r} ${r} 0 1 0 ${2 * r} 0a${r} ${r} 0 1 0 ${-2 * r} 0ZM${cx - r0} ${cy}a${r0} ${r0} 0 1 1 ${2 * r0} 0a${r0} ${r0} 0 1 1 ${-2 * r0} 0Z`;
  const q = Math.min(soft, (r - r0) / 2, (b - a) * Math.PI * r0 * .9); const o = q / r / 2 / Math.PI; const i = q / r0 / 2 / Math.PI; const P = (R, t) => polar(cx, cy, R, t).map(r1).join(" "); const big = b - a > .5 ? 1 : 0;
  return `M${P(r, a + o)}A${r} ${r} 0 ${big} 1 ${P(r, b - o)}Q${P(r, b)} ${P(r - q, b)}L${P(r0 + q, b)}Q${P(r0, b)} ${P(r0, b - i)}A${r0} ${r0} 0 ${big} 0 ${P(r0, a + i)}Q${P(r0, a)} ${P(r0 + q, a)}L${P(r - q, a)}Q${P(r, a)} ${P(r, a + o)}Z`;
}

const cut = (m, s, w) => { s = String(s); if (m.tw(s) <= w) return s; let n = s.length; while (n > 1 && m.tw(`${s.slice(0, n)}…`) > w) n--; return `${s.slice(0, n).trim()}…`; };
const text = (m, x, y, s, a = "middle", cls = "") => html`<text class="lr-ax ${cls}" x="${r1(x)}" y="${r1(y)}" text-anchor="${m.flip && a !== "middle" ? (a === "start" ? "end" : "start") : a}" dy=".35em">${s}</text>`;
const grid = (m, k, x, y, w) => html`<line class="lr-grid" data-key="g${k}" style="transform:translateY(${r1(y)}px)" x1="${x}" x2="${x + w}" y1="0" y2="0"/>`;
const dot = (x, y, r, tone) => html`<circle class="lr-pt" tone="${tone}" cx="${r1(x)}" cy="${r1(y)}" r="${r1(r)}"/>`;
const wrap = (i, n) => (i + n) % n;

export function draw(m) {
  m.on = m.series.filter((s) => !s.off); m.fx = (x) => (m.flip ? m.W - x : x); m.tiny = m.W < 220 * m.u;
  m.n = Math.max(0, ...m.series.map((s) => s.data.length)); m.label = (i) => m.labels[i] ?? (m.n > 1 ? num(i + 1) : m.series[0]?.name ?? "");
  return (m.type === "donut" ? donut : m.type === "radar" ? radar : m.type === "scatter" ? scatter : m.type === "horizontal" ? horizontal : cartesian)(m);
}
const rowsAt = (m, i) => m.on.map((s) => ({ name: s.name, tone: s.tone, raw: s.data[i], value: m.fmt(s.data[i]) })).filter((r) => r.raw != null);
const sayAt = (m, i) => `${m.label(i)}: ${rowsAt(m, i).map((r) => `${m.series.length > 1 ? `${r.name} ` : ""}${r.value}`).join(", ") || "no data"}`;
const stepper = (m, n) => (i, key) => (key === "Home" || i == null ? 0 : key === "End" ? n - 1 : wrap(i + (key === "ArrowUp" || key === (m.flip ? "ArrowLeft" : "ArrowRight") ? 1 : -1), n));
/* value domain with round ends; log runs on decades */
function domain(m, vals, zero, room) {
  if (!vals.length) vals = [0, 1]; let lo = Math.min(...vals); let hi = Math.max(...vals);
  if (m.log) { const a = Math.floor(Math.log10(Math.max(1e-9, Math.min(...vals.filter((v) => v > 0), hi)))); const b = Math.max(a + 1, Math.ceil(Math.log10(Math.max(hi, 1e-9)))); const t = Array.from({ length: b - a + 1 }, (_, i) => 10 ** (a + i)); const skip = Math.ceil(t.length / Math.max(2, room)); return { t: t.filter((_, i) => i % skip === 0), lo: a, hi: b, f: (v) => Math.log10(Math.max(v, 10 ** a)) }; }
  if (zero || (lo > 0 && lo < hi * .4)) { lo = Math.min(0, lo); hi = Math.max(0, hi); } if (lo === hi) { hi += Math.abs(hi) || 1; if (!zero) lo -= Math.abs(lo) * .5; }
  const t = ticks(lo, hi, Math.max(2, room)); return { t, lo: t[0], hi: t.at(-1), f: (v) => v };
}

function cartesian(m) {
  const { u, W, n, fx } = m; const stack = m.type === "stacked"; const bars = m.on.filter((s) => s.kind === "bar"); const lines = m.on.filter((s) => s.kind !== "bar"); const anyBar = m.series.some((s) => s.kind === "bar"); const H = m.h || clamp(W * .46, 92 * u, 330 * u);
  const acc = {}; for (const s of bars) { s.lo = []; s.hi = []; for (let i = 0; i < n; i++) { const v = s.data[i] ?? 0; const k = `${i}${v < 0}`; const b = stack ? acc[k] || 0 : 0; s.lo[i] = b; s.hi[i] = b + v; if (stack) acc[k] = b + v; } }
  const vals = [...bars.flatMap((s) => s.hi), ...lines.flatMap((s) => s.data), m.goal?.value].filter((v) => v != null && Number.isFinite(v));
  /* one short series of bars carries its own numbers, so it needs no axis */
  const plain = bars.length === 1 && !lines.length && !m.goal && !m.log && n <= 16 && Math.max(0, ...bars[0].data.map((v) => m.tw(m.fmt(v, true)))) < (W / n) * .94;
  const bottom = m.labels.length && !m.tiny ? 26 * u : 4 * u; const top = (plain ? 24 : 10) * u; const ph = H - top - bottom - (plain && vals.some((v) => v < 0) ? 22 * u : 0);
  const d = domain(m, vals, anyBar || m.type === "area", m.tiny ? 2 : Math.round(ph / (52 * u))); if (plain && !m.tiny) { d.hi = Math.max(0, ...vals) || (Math.min(...vals) < 0 ? 0 : 1); d.lo = Math.min(0, ...vals); } const Y = (v) => top + ph - ((d.f(v) - d.lo) / (d.hi - d.lo || 1)) * ph; const axis = !plain && !m.tiny; const short = d.t.some((t) => Math.abs(t) >= 1e4);
  const tick = (t) => m.fmt(t, short || m.log); const left = axis ? Math.max(...d.t.map((t) => m.tw(tick(t)))) + 12 * u : 0;
  /* names at the line ends when they sit clear of each other */
  const last = (s) => s.data.findLastIndex((v) => v != null); let ends = m.series.length > 1 && !anyBar && W > 430 * u ? lines.filter((s) => last(s) >= 0).map((s) => ({ s, y: Y(s.data[last(s)]) })).sort((a, b) => a.y - b.y) : [];
  ends.forEach((e, i) => { e.ly = Math.max(e.y, i ? ends[i - 1].ly + 17 * u : 0); }); if (ends.some((e) => e.ly - e.y > 16 * u)) ends = []; const right = ends.length ? Math.min(W * .22, Math.max(...ends.map((e) => m.tw(e.s.name))) + 16 * u) : 8 * u;
  const x0 = left + (anyBar ? 0 : 6 * u); const pw = W - x0 - (anyBar ? 0 : right); const band = pw / Math.max(1, n); const X = (i) => (anyBar ? x0 + band * (i + .5) : n < 2 ? x0 + pw / 2 : x0 + (pw * i) / (n - 1));
  const k = stack ? 1 : Math.max(1, bars.length); const gap = k > 1 ? 3 * u : 0; const bw = Math.max(1, Math.min((band * .74) / k - gap, 42 * u)); const base = Y(m.log ? 0 : clamp(0, d.lo, d.hi));
  const art = bars.map((s, b) => html`<g class="lr-ser" tone="${s.tone}" data-key="b${s.i}"${bw < 9 * u ? raw(" data-thin") : ""}>${s.data.map((v, i) => { if (!v) return ""; const c = X(i) - (k * (bw + gap) - gap) / 2 + (stack ? 0 : b * (bw + gap)); const a = stack ? Y(s.lo[i]) : base; const tip = Y(s.hi[i]); const end = !stack || !bars.slice(b + 1).some((o) => o.data[i] && o.data[i] < 0 === v < 0); const start = !stack || !s.lo[i]; const soft = Math.min(bw / 2, 5 * u); const dir = Math.sign(tip - a) || -1; const t = Math.abs(tip - a) < 3 * u ? a + dir * 3 * u : tip; return html`<path class="lr-vbar" data-key="${i}" d="${capsule(start ? a : a + dir * 2 * u, t, fx(c) - (m.flip ? bw : 0), bw, true, start ? bw / 2 : soft, end ? bw / 2 : soft)}"/>`; })}</g>`);
  for (const s of lines) s.pts = Array.from({ length: n }, (_, i) => (s.data[i] == null || (m.log && s.data[i] <= 0) ? null : [fx(X(i)), Y(s.data[i])]));
  const strokes = lines.map((s) => { const parts = runs(s.pts).map((r) => thin(r, Math.max(60, Math.round(W / u / 2)))).map((r) => (m.flip ? [...r].reverse() : r)); const e = s.pts[last(s)]; return html`<g class="lr-ser" tone="${s.tone}" data-key="l${s.i}">${s.kind === "area" && html`<path class="lr-dt-area" d="${parts.map((r) => areaPath(r, base)).join("")}"/>`}<path class="lr-line" pathLength="1" d="${parts.map(linePath).join("")}"/>${n <= 400 && e && dot(...e, 4.5 * u, s.tone)}</g>`; });
  /* x labels: as many as fit, evenly */
  const need = Math.min(110 * u, Math.max(20 * u, ...m.labels.map((l) => m.tw(l)))) + 14 * u; const room = anyBar ? band : pw / Math.max(1, n - 1); const step = Math.max(1, Math.ceil(need / room - .02)); const names = m.tiny ? [] : m.labels.map((l, i) => { if (i % step) return ""; const w = m.tw(l); const x = anyBar ? X(i) : clamp(X(i), w / 2, W - w / 2); return text(m, fx(x), H - 9 * u, cut(m, l, Math.max(room * step - 8 * u, 24 * u))); });
  /* the goal names itself at whichever end has clear air above the line */
  const near = (i) => m.goal ? Math.min(...[...bars, ...lines].map((q) => (q.data[i] == null ? 1e9 : Math.abs(Y(q.data[i]) - Y(m.goal.value) + 11 * u)))) : 0; const early = near(n - 1) < 24 * u && near(0) > near(n - 1);
  const gy = m.goal && Y(m.goal.value); const goalText = m.goal && `${m.goal.name || "Goal"} ${m.fmt(m.goal.value, true)}`;
  const svg = html`<g class="lr-hot" data-own data-key="under"></g>${!plain && html`<g data-key="grid">${d.t.map((t) => grid(m, t, m.flip ? 0 : left, Y(t), W - left))}${axis && d.t.map((t) => html`<g data-key="t${t}" class="lr-slide" style="transform:translateY(${r1(Y(t))}px)">${text(m, fx(0), 0, tick(t), "start")}</g>`)}</g>`}
    ${(anyBar || d.lo < 0) && html`<line class="lr-base" data-key="base" x1="${m.flip ? 0 : left}" x2="${m.flip ? W - left : W}" y1="0" y2="0" style="transform:translateY(${r1(base)}px)"/>`}<g class="lr-marks" data-key="marks">${art}${strokes}</g>
    ${plain && bars[0].data.map((v, i) => v != null && text(m, fx(X(i)), Y(v) + (v < 0 ? 12 : -12) * u, m.fmt(v, true), "middle", "lr-strong"))}${m.goal && html`<line class="lr-goal" x1="${m.flip ? 0 : left}" x2="${m.flip ? W - left : W}" y1="${r1(gy)}" y2="${r1(gy)}"/>${!m.tiny && text(m, fx(early ? left + 2 * u : W - 2 * u), gy - 11 * u, goalText, early ? "start" : "end", "lr-strong lr-halo")}`}
    ${ends.map((e) => text(m, fx(X(n - 1) + 11 * u), e.ly, cut(m, e.s.name, right - 12 * u), "start", "lr-strong"))}${names}<g class="lr-hot" data-own data-key="over"></g>`;
  return { H, svg, n, move: stepper(m, n), find: (x) => clamp(anyBar ? Math.floor((fx(x) - x0) / band) : Math.round(((fx(x) - x0) / (pw || 1)) * (n - 1)), 0, n - 1),
    show(i) { const x = fx(X(i)); const rows = rowsAt(m, i); const pts = lines.map((s) => s.pts[i] && dot(...s.pts[i], 6 * u, s.tone)); return { x: anyBar ? x + (m.flip ? -1 : 1) * 0 : x, y: top + ph * .3, under: anyBar ? html`<rect class="lr-band" x="${r1(x - Math.max(band, 6) / 2 + 1)}" y="${r1(top - 8 * u)}" width="${r1(Math.max(band, 6) - 2)}" height="${r1(H - bottom - top + 8 * u)}" rx="${r1(Math.min(14 * u, band / 3))}"/>` : html`<line class="lr-cross" x1="${r1(x)}" x2="${r1(x)}" y1="${r1(top)}" y2="${r1(top + ph)}"/>`, over: html`${pts}`, body: readout({ title: m.label(i), rows, foot: stack && rows.length > 1 && `${m.fmt(sum(rows.map((r) => r.raw)))} in all` }), say: sayAt(m, i), opt: anyBar ? { gap: band / 2 + 6 * u } : null }; } };
}

function horizontal(m) {
  const { u, W, fx } = m; const bars = m.on; const k = Math.max(1, bars.length); const over = W < 340 * u; const names = over ? 0 : Math.min(W * .34, Math.max(0, ...m.labels.map((l) => m.tw(l))) + 14 * u); const vals = bars.flatMap((s) => s.data).filter((v) => v != null);
  const bw = (k > 1 ? 15 : 22) * u; const row = k * (bw + 3 * u) + (over ? 36 : 14) * u; const n = m.n; const H = m.h || Math.max(1, n) * row; const vw = Math.max(0, ...vals.map((v) => m.tw(m.fmt(v, true)))) + 10 * u; const neg = vals.some((v) => v < 0); const lo = Math.min(0, ...vals); const hi = Math.max(0, ...vals, lo + 1e-9);
  const X = scale(lo, hi, names + (neg ? vw : 0), W - vw - 2 * u); const top = (i) => i * row + (over ? 26 : 7) * u;
  const svg = html`<g class="lr-hot" data-own data-key="under"></g>${m.labels.slice(0, n).map((l, i) => (over ? text(m, fx(0), top(i) - 13 * u, cut(m, l, W), "start") : text(m, fx(0), i * row + row / 2, cut(m, l, names - 12 * u), "start", "lr-name")))}<g class="lr-marks" data-key="marks">${bars.map((s, b) => html`<g class="lr-ser" tone="${s.tone}" data-key="b${s.i}">${s.data.map((v, i) => v != null && html`<path class="lr-hbar" data-key="${i}" d="${capsule(fx(X(0)), fx(Math.abs(X(v) - X(0)) < bw * .5 ? X(0) + Math.sign(v || 1) * bw * .5 : X(v)), top(i) + b * (bw + 3 * u), bw, false)}"/>${(k === 1 || !m.tiny) && text(m, fx(X(v) + (v < 0 ? -7 : Math.max(7 * u, bw * .5 - (X(v) - X(0)) + 7 * u))), top(i) + b * (bw + 3 * u) + bw / 2, m.fmt(v, true), v < 0 ? "end" : "start", "lr-strong")}`)}</g>`)}</g>`;
  return { H, svg, n, move: (i, key) => (key === "Home" || i == null ? 0 : key === "End" ? n - 1 : wrap(i + (key === "ArrowDown" || key === "ArrowRight" ? 1 : -1), n)), find: (x, y) => clamp(Math.floor(y / row), 0, n - 1),
    show: (i) => ({ x: fx(X(Math.max(0, ...rowsAt(m, i).map((r) => r.raw)))), y: top(i) + (k * (bw + 3 * u)) / 2, under: html`<rect class="lr-band" x="${-8 * u}" y="${r1(i * row)}" width="${W + 16 * u}" height="${r1(row)}" rx="${13 * u}"/>`, body: readout({ title: m.label(i), rows: rowsAt(m, i) }), say: sayAt(m, i), opt: { gap: vw + 4 * u } }) };
}

function donut(m) {
  const { u, W, on } = m; const total = sum(on.map((s) => s.data[0])); const H = W; const R = W / 2 - 6 * u; const r0 = R * .64; const c = W / 2; let t = 0; const pad = on.filter((s) => s.data[0]).length > 1 ? (4 * u) / R / 2 / Math.PI : 0;
  const parts = on.filter((s) => s.data[0] > 0).map((s) => { const a = t; t += s.data[0] / total; return { s, a, b: t, k: s.data[0] / total }; });
  const svg = html`${!parts.length && html`<path class="lr-hollow" fill-rule="evenodd" d="${slice(c, c, r0, R, 0, 1, 0)}"/>`}<g class="lr-marks">${parts.map((p, i) => { const [dx, dy] = polar(0, 0, 5 * u, (p.a + p.b) / 2); return html`<path class="lr-slice" fill-rule="evenodd" tone="${p.s.tone}" data-key="${p.s.i}" data-n="${i}" style="--dx:${r1(dx)}px;--dy:${r1(dy)}px" d="${slice(c, c, r0, R, p.a, Math.max(p.a + .004, p.b - pad), 9 * u)}"/>`; })}</g>`;
  return { H, svg, n: parts.length, total, parts, move: stepper({ flip: false }, parts.length), find(x, y) { const d = Math.hypot(x - c, y - c); if (d < r0 - 8 * u || d > R + 8 * u) return null; const a = (Math.atan2(x - c, c - y) / 2 / Math.PI + 1) % 1; const i = parts.findIndex((p) => a >= p.a && a < p.b); return i < 0 ? null : i; }, show: (i) => ({ part: parts[i], say: `${parts[i].s.name}: ${m.fmt(parts[i].s.data[0])}, ${num(parts[i].k, { style: "percent", maximumFractionDigits: 0 })}` }) };
}

function radar(m) {
  const { u, W, on, n } = m; const tags = !m.tiny && n > 2; const side = tags ? Math.min(W * .26, Math.max(0, ...m.labels.map((l) => m.tw(l))) + 12 * u) : 4 * u; const R = Math.max(20 * u, Math.min(W / 2 - side, 150 * u)); const cy = R + (tags ? 24 : 6) * u; const H = R * 2 + (tags ? 44 : 12) * u; const cx = W / 2; const d = domain(m, on.flatMap((s) => s.data).filter((v) => v != null), true, 3);
  const at = (i, v) => polar(cx, cy, (R * (v - d.lo)) / (d.hi - d.lo || 1), (m.flip ? -i : i) / n); const poly = (f) => `M${Array.from({ length: n }, (_, i) => f(i).map(r1).join(" ")).join("L")}Z`;
  const svg = html`${n > 2 && d.t.slice(1).map((t) => html`<path class="lr-web" d="${poly((i) => at(i, t))}"/>`)}${Array.from({ length: n }, (_, i) => { const [x, y] = at(i, d.hi); return html`<line class="lr-grid" x1="${cx}" y1="${cy}" x2="${r1(x)}" y2="${r1(y)}"/>`; })}
    <g class="lr-marks">${on.map((s) => html`<g class="lr-ser" tone="${s.tone}" data-key="r${s.i}"><path class="lr-blob" d="${poly((i) => at(i, s.data[i] ?? d.lo))}"/>${s.data.map((v, i) => v != null && dot(...at(i, v), 4 * u, s.tone))}</g>`)}</g>${tags && m.labels.slice(0, n).map((l, i) => { const [x, y] = polar(cx, cy, R + 13 * u, (m.flip ? -i : i) / n); const a = Math.abs(x - cx) < 6 * u ? "middle" : x > cx !== m.flip ? "start" : "end"; return text(m, x, y, cut(m, l, a === "middle" ? W * .5 : side - 8 * u), a); })}<g class="lr-hot" data-own data-key="over"></g>`;
  return { H, svg, n, move: stepper(m, n), find: (x, y) => (n ? wrap(Math.round((Math.atan2(x - cx, cy - y) / 2 / Math.PI) * n * (m.flip ? -1 : 1)), n) : null), show(i) { const [x, y] = at(i, d.hi); return { x, y, over: html`<line class="lr-cross" x1="${cx}" y1="${cy}" x2="${r1(x)}" y2="${r1(y)}"/>${on.map((s) => s.data[i] != null && dot(...at(i, s.data[i]), 6 * u, s.tone))}`, body: readout({ title: m.label(i), rows: rowsAt(m, i) }), say: sayAt(m, i) }; } };
}

function scatter(m) {
  const { u, W, on, fx } = m; const pts = on.flatMap((s) => s.data.map((p, i) => p && { s, ...(typeof p === "object" ? p : { x: i, y: p }) })).filter(Boolean).sort((a, b) => a.x - b.x); const H = m.h || clamp(W * .68, 92 * u, 360 * u); const top = (m.labels[1] && !m.tiny ? 30 : 10) * u; const bottom = m.tiny ? 6 * u : (m.labels[0] ? 44 : 26) * u; const ph = H - top - bottom;
  const dy = domain(m, pts.map((p) => p.y), false, m.tiny ? 2 : Math.round(ph / (52 * u))); const left = m.tiny ? 6 * u : Math.max(...dy.t.map((t) => m.tw(m.fmt(t, true)))) + 12 * u; const dx = domain({ ...m, log: false }, pts.map((p) => p.x), false, Math.max(2, Math.round((W - left) / (76 * u)))); const X = (v) => fx(scale(dx.lo, dx.hi, left + 8 * u, W - 10 * u)(v)); const Y = (v) => top + ph - ((dy.f(v) - dy.lo) / (dy.hi - dy.lo || 1)) * ph; const r = pts.length > 250 ? 3 : pts.length > 60 ? 4.5 : 6;
  const svg = html`${dy.t.map((t) => html`${grid(m, t, m.flip ? 0 : left, Y(t), W - left)}${!m.tiny && text(m, fx(0), Y(t), m.fmt(t, true), "start")}`)}${!m.tiny && dx.t.map((t) => text(m, X(t), top + ph + 17 * u, num(t)))}${!m.tiny && m.labels[1] && text(m, fx(0), 8 * u, m.labels[1], "start", "lr-strong")}${!m.tiny && m.labels[0] && text(m, fx(W), H - 7 * u, m.labels[0], "end", "lr-strong")}
    <g class="lr-marks"${r < 4 ? raw(" data-many") : ""}>${on.map((s) => html`<g class="lr-ser" tone="${s.tone}" data-key="p${s.i}">${pts.filter((p) => p.s === s).map((p) => dot(X(p.x), Y(p.y), r * u, s.tone))}</g>`)}</g><g class="lr-hot" data-own data-key="over"></g>`;
  const near = (x, y) => { let b = null; let q = 1e9; pts.forEach((p, i) => { const d = Math.hypot(X(p.x) - x, Y(p.y) - y); if (d < q) { q = d; b = i; } }); return q < 40 * u ? b : null; };
  return { H, svg, n: pts.length, find: near, move: stepper(m, pts.length), show(i) { const p = pts[i]; const name = p.label || (m.series.length > 1 ? p.s.name : ""); const rows = [{ name: m.labels[0] || "x", value: num(p.x) }, { name: m.labels[1] || "y", value: m.fmt(p.y), tone: p.s.tone }]; return { x: X(p.x), y: Y(p.y), over: dot(X(p.x), Y(p.y), (r + 3) * u, p.s.tone), body: readout({ title: name, rows }), say: `${name} ${rows.map((q) => `${q.name} ${q.value}`).join(", ")}` }; } };
}
