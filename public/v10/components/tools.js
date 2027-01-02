/* Tools: the parts people build apps, studios and back offices from. The heavy
   mechanics live in kit/tools-*.js; the smaller instruments are here. */
import { define, html, raw, attrs, list, oneOf } from "../core/element.js";
import { btn, chip, icon, avatar, track } from "../kit/parts.js";
import { tool, toolbar, bars, choose, scrub, past, mod, ink, onTheme } from "../kit/tools.js";
import { appShell, panes, win } from "../kit/tools-shell.js";
import { editor, codeEditor } from "../kit/tools-write.js";
import { sketch, imageEditor, nodes } from "../kit/tools-draw.js";
import { sheetGrid } from "../kit/tools-sheet.js";
import { files } from "../kit/tools-files.js";
import { calc, group, parse } from "../kit/tools-math.js";
import { audio, DRUMS, VOICES, voice, chord, noteName } from "../kit/tools-sound.js";
import { ratio, hex, pass } from "../kit/contrast.js";
import { ticks } from "../kit/chart.js";
import { drag, clamp, roving, copy, rtl, snap } from "../core/input.js";
import { animate, onSize, unit } from "../core/motion.js";
import { toast } from "../core/overlay.js";
import { num, date } from "../core/format.js";
import { store } from "../core/store.js";
import { feel } from "../core/feel.js";

const A = raw("a"); const B = raw("button"); const slug = (s) => String(s).trim().toLowerCase().replace(/[^\p{L}\p{N}]+/gu, "-");
const KEYS = [["C", "", "clear"], ["( )", "", "paren", "Brackets"], ["%", "%"], ["÷", "÷", "op", "Divide"], ["7"], ["8"], ["9"], ["×", "×", "op", "Times"], ["4"], ["5"], ["6"], ["−", "−", "op", "Minus"], ["1"], ["2"], ["3"], ["+", "+", "op", "Plus"], ["⌫", "", "back", "Backspace"], ["0"], ["."], ["=", "", "eq", "Equals"]];

/* units: [name, symbol, size in base units, offset] */
const UNITS = {
  length: { Miles: ["mi", 1609.344], Kilometres: ["km", 1000], Metres: ["m", 1], Feet: ["ft", .3048], Inches: ["in", .0254], Centimetres: ["cm", .01], Millimetres: ["mm", .001], Yards: ["yd", .9144] },
  weight: { Pounds: ["lb", .45359237], Kilograms: ["kg", 1], Grams: ["g", .001], Ounces: ["oz", .028349523125], Stone: ["st", 6.35029318], Tonnes: ["t", 1000] },
  temperature: { Fahrenheit: ["°F", 5 / 9, 459.67], Celsius: ["°C", 1, 273.15], Kelvin: ["K", 1] },
  volume: { Cups: ["cup", .2365882365], Millilitres: ["ml", .001], Litres: ["l", 1], Gallons: ["gal", 3.785411784], Pints: ["pt", .473176473], Tablespoons: ["tbsp", .01478676478], Teaspoons: ["tsp", .00492892159] },
  area: { Acres: ["ac", 4046.8564224], Hectares: ["ha", 10000], "Square metres": ["m²", 1], "Square feet": ["ft²", .09290304] },
  speed: { "Miles an hour": ["mph", .44704], "Kilometres an hour": ["km/h", 1 / 3.6], "Metres a second": ["m/s", 1], Knots: ["kn", .514444] },
  data: { Gigabytes: ["GB", 1e9], Gibibytes: ["GiB", 2 ** 30], Megabytes: ["MB", 1e6], Terabytes: ["TB", 1e12], Kilobytes: ["KB", 1000] },
  time: { Hours: ["h", 3600], Minutes: ["min", 60], Seconds: ["s", 1], Days: ["d", 86400], Weeks: ["wk", 604800] },
};
const RATES = { "US dollars": ["USD", 1], Euros: ["EUR", .92], "British pounds": ["GBP", .79], "Japanese yen": ["JPY", 151], "Swiss francs": ["CHF", .88], "Canadian dollars": ["CAD", 1.37], "Australian dollars": ["AUD", 1.53], "Indian rupees": ["INR", 84], "Mexican pesos": ["MXN", 18.2] };
const SWATCHES = ["ink", "paper", "raised", "rust", "sun", "sky", "mint", "plum", "pink", "teal", "bad"]; const HUES = { rust: 45, sun: 88, sky: 240, mint: 155, plum: 295, pink: 355, teal: 195, bad: 25 };

export default () => {
  define("app-shell", appShell); define("panes", panes); define("window", win);
  define("editor", editor); define("code-editor", codeEditor);
  define("sketch", sketch); define("image-editor", imageEditor); define("nodes", nodes);
  define("sheet-grid", sheetGrid); define("files", files);

  /* ── calculator: the answer shows before you ask for it ───────────── */
  define("calculator", {
    host: "lr-surface",
    props: { value: "", tape: true },
    render: (c) => { const s = c.state; s.x ??= c.p.value; s.tape ||= []; let out = s.x; let live = false; if (!s.done) try { if (!/^-?[\d.]*$/.test(s.x)) { let t = s.x; while (/[+×÷−(.]$/.test(t)) t = t.slice(0, -1); out = calc(t); live = true; } } catch (e) { out = /zero/.test(e.message) ? e.message : s.last || ""; live = true; } s.last = out; const shown = s.bad || (out === "" ? "0" : /^-?[\d.]+(e-?\d+)?$/.test(out) ? group(out) : out);
      const pretty = (x) => x.replace(/\d+(\.\d*)?/g, (m) => group(m)).replace(/([+×÷−])/g, " $1 ");
      return html`<div class="lr-calc"${attrs({ "data-tape": c.p.tape && s.tape.length > 0 })}><div class="lr-calc-top"><p class="lr-sub lr-tab lr-calc-x" dir="ltr">${s.done ? `${pretty(s.done)} =` : live ? pretty(s.x) : raw("&nbsp;")}</p><output class="lr-num lr-calc-out" dir="ltr" aria-live="polite"${attrs({ "data-live": live, "data-word": /[a-z]{2}/i.test(shown) })} style="--n:${shown.length}">${shown}</output></div>
      <div class="lr-calc-keys" role="group" aria-label="Keypad">${KEYS.map(([k, put, act, aria], i) => html`<button type="button" class="lr-btn lr-press" data-i="${i}"${attrs({ tone: act === "eq" ? "accent" : act === "op" ? "ink" : null, "data-k": act, "aria-label": aria || (k === "C" ? "Clear" : null), "data-feel": "none" })}>${act === "back" ? icon("eraser") : k === "C" ? (s.x && !s.done ? "C" : "AC") : k}</button>`)}</div>
      ${c.p.tape && html`<div class="lr-calc-tape" role="region" aria-label="History"${attrs({ tabindex: s.tape.length ? "0" : null })}>${s.tape.map((t, i) => html`<button type="button" class="lr-calc-line" data-act="reuse" data-i="${i}" data-key="t${t.id}" dir="ltr"><span class="lr-meta lr-tab">${pretty(t.x)}</span><b class="lr-tab">${group(t.out)}</b></button>`)}${!s.tape.length && html`<p class="lr-meta">Sums you finish end up here.</p>`}</div>`}</div>`; },
    on: { "click .lr-calc-keys button": (e, t, c) => c.state.press(KEYS[t.dataset.i]), "click [data-act=reuse]": (e, t, c) => { c.state.type(c.state.tape[t.dataset.i].out); feel("select"); } },
    setup: (c) => {
      const s = c.state; const show = () => { c.set({ value: s.last }); c.refresh(); const t = c.$(".lr-calc-x"); t.scrollLeft = t.scrollWidth; }; const open = (x) => (x.match(/\(/g) || []).length - (x.match(/\)/g) || []).length;
      s.type = (t) => { s.bad = ""; const op = /^[+×÷−]$/.test(t); if (s.done) { s.x = op || t === "%" ? s.last : ""; s.done = ""; } let x = s.x; if (t[0] === "-" && /[+×÷−]$/.test(x)) t = `(${t})`; if (op) { if (!x) { if (t !== "−") x = "0"; } else if (/[+×÷−]$/.test(x)) x = t === "−" && /[×÷]$/.test(x) ? x : x.replace(/[+×÷−]+$/, ""); } if (t === "." && /\d*\.\d*$/.test(x)) return; if (t === "." && !/\d$/.test(x)) t = "0."; if (/^[\d(]/.test(t) && /[)%]$/.test(x)) t = `×${t}`; if (t === "%" && !/[\d)%]$/.test(x)) return; if (/^\d$/.test(t) && /(^|[^\d.])0$/.test(x)) x = x.slice(0, -1); if (x.length > 60) { feel("warn"); return; } s.x = x + t; show(); };
      s.press = ([k, , act]) => { feel(act === "eq" ? "toggle" : "tick"); if (act === "clear") { s.x = s.bad = ""; if (!s.x && s.done) s.done = ""; s.done = ""; show(); } else if (act === "back") { if (s.done) { s.done = ""; s.x = ""; } else s.x = s.x.slice(0, -1); s.bad = ""; show(); } else if (act === "paren") { s.type(open(s.x) > 0 && /[\d)%]$/.test(s.x) && !s.done ? ")" : "("); } else if (act === "eq") { if (!s.x || s.done) return; try { let x = s.x.replace(/[+×÷−(.]+$/, ""); x += ")".repeat(Math.max(0, open(x))); const out = calc(x); parse(x); if (x !== out) { s.tape.unshift({ x, out, id: (s.n = (s.n || 0) + 1) }); s.tape.length = Math.min(50, s.tape.length); } s.x = x; s.done = x; s.last = out; c.set({ value: out }); const was = s.x; s.x = out; c.refresh(); s.x = was; animate(c.$(".lr-calc-out"), [{ transform: "translateY(18%) scale(.94)", opacity: .3 }, { transform: "none", opacity: 1 }], { ms: 300, bounce: .35 }); c.emit("change"); } catch (e) { s.bad = e.message === "Unfinished" ? "Not a sum yet" : e.message; c.refresh(); animate(c.$(".lr-calc-out"), "shake", { ms: 260 }); feel("error"); s.bad = ""; } } else s.type(k); };
      c.el.tabIndex = 0; c.el.setAttribute("role", "group"); c.el.setAttribute("aria-label", "Calculator. Type on your keyboard.");
      c.on(c.el, "keydown", (e) => { if (mod(e) || e.altKey) return; if (e.key === " " || (e.key === "Enter" && e.target.matches(".lr-calc-line"))) return; const k = { "*": "×", x: "×", "/": "÷", "-": "−", Enter: "=", "=": "=", Backspace: "⌫", Escape: "C", Delete: "C", ",": "." }[e.key] || e.key; if (k === "(" || k === ")") { e.preventDefault(); s.type(k); return; } const i = KEYS.findIndex((x) => x[0] === k); if (i < 0) return; e.preventDefault(); const b = c.$$(".lr-calc-keys button")[i]; b.setAttribute("data-down", ""); setTimeout(() => b.removeAttribute("data-down"), 110); s.press(KEYS[i]); });
      c.cleanup(roving(c.$(".lr-calc-keys"), "button", { axis: "x" }));
    },
    update: (c, ch) => { if (ch.has("value") && c.p.value !== c.state.last) { c.state.x = c.p.value; c.state.done = ""; c.refresh(); } },
  });

  /* ── converter: two rulers glued together ─────────────────────────── */
  const table = (c) => { if (c.p.kind !== "currency") return UNITS[c.p.kind]; const t = { ...RATES }; for (const r of c.p.rates) { const k = Object.keys(t).find((n) => t[n][0] === r.code) || r.code; t[k] = [r.code, +r.rate]; } return Object.fromEntries(Object.entries(t).map(([k, [s, r]]) => [k, [s, 1 / r]])); };
  const named = (t, v) => Object.keys(t).find((k) => slug(k) === slug(v) || t[k][0].toLowerCase() === String(v).toLowerCase());
  const conv = (t, a, b) => (v) => { const [, x, o = 0] = t[a]; const [, y, p = 0] = t[b]; return (v + o) * x / y - p; };
  const tidy = (v, k) => (k === "currency" ? num(v, { maximumFractionDigits: Math.abs(v) < 1 ? 4 : 2, minimumFractionDigits: v % 1 ? 2 : 0 }) : Math.abs(v) >= 1e12 || (v && Math.abs(v) < 1e-4) ? group(Number(v.toPrecision(5)).toExponential().replace("+", "")) : num(v, { maximumFractionDigits: Math.max(0, Math.min(6, 4 - Math.floor(Math.log10(Math.abs(v) || 1)))) }));
  define("converter", {
    host: "lr-surface",
    props: { kind: oneOf("length", ...Object.keys(UNITS).slice(1), "currency"), value: NaN, from: "", to: "", rates: list("code", "rate"), asof: "2026-12-31" },
    render: (c) => { const t = table(c); const ks = Object.keys(t); const s = c.state; s.a = named(t, c.p.from) || ks[0]; s.b = named(t, c.p.to) || ks.find((k) => k !== s.a); if (Number.isNaN(c.p.value)) c.p.value = c.p.kind === "temperature" ? 72 : c.p.kind === "currency" ? 100 : 10; s.f = conv(t, s.a, s.b); const side = (k, n, body) => html`<div class="lr-conv-side" data-side="${n}">${body}<button type="button" class="lr-conv-unit" data-act="unit" data-side="${n}" aria-haspopup="menu" aria-label="${n === "a" ? "From" : "To"} ${k}"><span>${k}</span>${icon("chevron-down")}</button></div>`; const out = tidy(s.f(c.p.value), c.p.kind);
      return html`<div class="lr-conv">${side(s.a, "a", html`<input class="lr-num" inputmode="decimal" autocomplete="off" aria-label="${s.a}" data-own>`)}<button type="button" class="lr-btn lr-ibtn lr-press lr-conv-swap" tone="accent" data-act="swap" aria-label="Swap">${icon("arrow-left-right")}</button>${side(s.b, "b", html`<output class="lr-num" aria-live="polite" style="--n:${out.length}">${out}</output>`)}<div class="lr-conv-rule"><canvas data-own></canvas><i aria-hidden="true"></i></div></div>${c.p.kind === "currency" && html`<p class="lr-meta lr-conv-note">Sample rates, ${date(c.p.asof)}. Do not plan a holiday on them.</p>`}`; },
    on: {
      "click [data-act=swap]": (e, t, c) => { const { a, b, f } = c.state; const v = +f(c.p.value).toPrecision(6); c.set({ from: b, to: a, value: v }); c.refresh(); c.emit("change"); animate(t, [{ rotate: "0deg" }, { rotate: "180deg" }], { ms: 420 }); },
      "click [data-act=unit]": (e, t, c) => { const tb = table(c); const k = t.dataset.side; choose(t, Object.keys(tb).map((n) => ({ label: n, note: tb[n][0], on: n === c.state[k] })), { label: "Unit", pick: (_, i) => { const other = k === "a" ? "b" : "a"; if (i.label === c.state[other]) { c.set({ from: c.state.b, to: c.state.a }); } else c.set(k === "a" ? { from: i.label, to: c.state.b } : { to: i.label, from: c.state.a }); c.emit("change"); } }); },
    },
    setup: (c) => {
      const s = c.state; const input = c.$("input"); const cv = c.$("canvas"); const rule = c.$(".lr-conv-rule"); const g = cv.getContext("2d"); let span = 0;
      const fit = () => { const v = Math.abs(c.p.value); const p = 10 ** Math.floor(Math.log10(v || 1)); span = c.p.kind === "temperature" ? 60 : [1, 2, 5, 10].map((k) => k * p).find((k) => k >= v) * 1.2; };
      s.draw = () => {
        const u = unit(); const w = rule.clientWidth; const h = rule.clientHeight; const d = Math.min(3, devicePixelRatio || 1); if (!w) return; cv.width = w * d; cv.height = h * d; g.setTransform(d, 0, 0, d, 0, 0); g.clearRect(0, 0, w, h); const col = ink(c.el, "--ink"); const soft = ink(c.el, "--ink-3"); g.font = `600 ${11.5 * u}px ${ink(c.el, "--sans")}`; g.textAlign = "center"; g.lineCap = "round"; g.direction = "ltr"; const sx = rtl(c.el) ? -1 : 1; const k = w / (span * (w / u > 420 ? 1.5 : .9)); const v = c.p.value; const X = (q) => w / 2 + (q - v) * k * sx; const half = w / 2 / k;
        const inv = conv(table(c), s.b, s.a); const scale = (lo, hi, pos, y, dir) => { const n = Math.max(2, Math.round(w / (92 * u))); const t = ticks(Math.min(lo, hi), Math.max(lo, hi), n); const st = t[1] - t[0]; for (let i = -5; i <= t.length * 5; i++) { const q = t[0] + (st * i) / 5; const x = pos(q); if (x < -20 || x > w + 20) continue; const big = i % 5 === 0; g.strokeStyle = big ? col : soft; g.lineWidth = (big ? 2.25 : 1.5) * u; g.beginPath(); g.moveTo(x, y); g.lineTo(x, y + dir * (big ? 15 : 8) * u); g.stroke(); if (big) { g.fillStyle = col; g.fillText(tidy(+q.toPrecision(10), ""), x, y + dir * 20 * u + (dir > 0 ? 9 * u : 0)); } } };
        scale(v - half, v + half, X, h / 2 - 3 * u, -1); scale(s.f(v - half), s.f(v + half), (q) => X(inv(q)), h / 2 + 3 * u, 1);
      };
      const set = (v, final) => { c.set({ value: v }); c.refresh(); c.emit("input"); if (final) c.emit("change"); };
      const write = () => { if (document.activeElement !== input) input.value = tidy(c.p.value, c.p.kind); input.style.setProperty("--n", Math.max(1, input.value.length)); }; s.write = write; s.fit = fit;
      c.on(input, "input", (e) => { e.stopPropagation(); const v = parseFloat(input.value.replace(/[,\s]/g, "")); input.style.setProperty("--n", Math.max(1, input.value.length)); if (Number.isFinite(v)) { c.set({ value: v }); c.refresh(); fit(); s.draw(); c.emit("input"); } }); c.on(input, "focus", () => { input.value = String(+c.p.value.toPrecision(12)); input.select(); }); c.on(input, "blur", write); c.on(input, "keydown", (e) => { const d = { ArrowUp: 1, ArrowDown: -1 }[e.key]; if (d) { e.preventDefault(); set(snap(c.p.value + d * (e.shiftKey ? 10 : 1), 0), true); input.value = c.p.value; } });
      let v0; let step = 1; c.cleanup(drag(rule, { start: () => { v0 = c.p.value; const k = rule.clientWidth / span; step = 10 ** Math.ceil(Math.log10(3 / k)); }, move: ({ dx }) => { const k = rule.clientWidth / (span * (rule.clientWidth / unit() > 420 ? 1.5 : .9)); let v = snap(v0 - (dx * (rtl(c.el) ? -1 : 1)) / k, step); if (c.p.kind !== "temperature") v = Math.max(0, v); if (v !== c.p.value) { feel("tick"); set(v); } }, end: () => { c.emit("change"); } }, { axis: "x", threshold: 2 }));
      fit(); write(); c.cleanup(onSize(rule, s.draw)); onTheme(c, s.draw); document.fonts?.ready.then(() => c.el.isConnected && s.draw());
    },
    update: (c, ch) => { if (ch.has("kind") || ch.has("from") || !c.$(".lr-conv-rule[data-dragging]") && ch.has("value") && document.activeElement === document.body) c.state.fit(); c.state.write(); c.state.draw(); },
  });

  /* ── sequencer ────────────────────────────────────────────────────── */
  const KIT = [{ label: "Kick", sound: "kick", steps: "x---x---x---x---" }, { label: "Clap", sound: "clap", steps: "----x-------x---" }, { label: "Hat", sound: "hat", steps: "--x---x---x---x-" }, { label: "Rim", sound: "rim", steps: "x--x--x---x-x---" }]; const LANES = ["rust", "sky", "sun", "plum", "mint", "pink"];
  define("sequencer", {
    host: "lr-surface",
    props: { tracks: list("label", "sound", "steps"), bpm: 112, swing: 0, title: "" },
    render: (c) => { const s = c.state; s.tr = c.p.tracks.length ? c.p.tracks : KIT; s.pat ||= ["A", "B", "C", "D"].map((_, p) => s.tr.map((t) => Array.from({ length: 16 }, (_, i) => p === 0 && /[xX1]/.test(t.steps[i] || "")))); s.now ??= 0; s.lane ??= 0; const p = s.pat[s.now]; return html`<div class="lr-seq"><header class="lr-seq-head">${btn({ icon: s.on ? "square" : "play", aria: s.on ? "Stop" : "Play", tone: "accent", size: "lg", act: "play", feel: "none" })}<div class="lr-seq-bpm" aria-label="Tempo"><span class="lr-num" data-own></span><em>bpm</em></div><div class="lr-seq-swing"><lr-slider label="Swing" min="0" max="60" value="${c.p.swing}"></lr-slider></div><div class="lr-tools lr-seq-pats" role="group" aria-label="Pattern">${["A", "B", "C", "D"].map((l, i) => chip(l, { button: true, pressed: i === s.now, act: "pat", i, aria: `Pattern ${l}` }))}${tool("copy", "Copy to next pattern", "dup")}</div></header>
      <div class="lr-seq-lanes" role="group" aria-label="Pick a drum">${s.tr.map((t, i) => chip(t.label, { button: true, tone: LANES[i % 6], pressed: i === s.lane, act: "lane", i }))}</div>
      <div class="lr-seq-grid" role="group" aria-label="Steps">${s.tr.map((t, r) => html`<div class="lr-seq-row" tone="${LANES[r % 6]}"${attrs({ "data-on": r === s.lane })}><button type="button" class="lr-label lr-seq-name" data-act="hear" data-i="${r}" data-feel="none" aria-label="Hear ${t.label}"><span class="lr-ellip">${t.label}</span></button>${p[r].map((on, i) => html`<button type="button" class="lr-step-cell" data-r="${r}" data-s="${i}" aria-pressed="${String(on)}" aria-label="${t.label}, step ${i + 1}" tabindex="${r === 0 && i === 0 ? 0 : -1}" data-feel="none"></button>`)}</div>`)}</div></div>`; },
    on: {
      "click [data-act=play]": (e, t, c) => c.state.toggle(), "click [data-act=pat]": (e, t, c) => { c.state.now = +t.dataset.i; c.refresh(); }, "click [data-act=lane]": (e, t, c) => { c.state.lane = +t.dataset.i; c.refresh(); }, "click [data-act=hear]": (e, t, c) => c.state.hit(+t.dataset.i), "input lr-slider": (e, t, c) => { c.p.swing = t.value; },
      "click [data-act=dup]": (e, t, c) => { const s = c.state; const to = (s.now + 1) % 4; s.pat[to] = s.pat[s.now].map((r) => [...r]); s.now = to; c.refresh(); toast({ text: `Copied to pattern ${"ABCD"[to]}`, tone: "mint", ms: 1400 }); },
      "click .lr-step-cell": (e, t, c) => { if (!e.detail) c.state.put(t, t.ariaPressed !== "true"); },
      "keydown .lr-step-cell": (e, t, c) => { const d = { ArrowLeft: [0, -1], ArrowRight: [0, 1], ArrowUp: [-1, 0], ArrowDown: [1, 0] }[e.key]; if (!d) return; e.preventDefault(); const one = c.$(".lr-seq-row:not([data-on])")?.offsetParent == null; const r = one ? +t.dataset.r : clamp(+t.dataset.r + d[0], 0, c.state.tr.length - 1); const k = clamp(+t.dataset.s + d[1] * (rtl(c.el) ? -1 : 1) + (one ? d[0] * 4 : 0), 0, 15); const n = c.$(`[data-r="${r}"][data-s="${k}"]`); if (!n) return; t.tabIndex = -1; n.tabIndex = 0; n.focus(); },
    },
    setup: (c) => {
      const s = c.state; const tell = () => c.emit("change", { bpm: c.p.bpm, pattern: s.now, steps: s.pat[s.now].map((r) => r.map((x) => (x ? "x" : "-")).join("")) }); s.hit = (r) => { const a = audio(); (DRUMS[s.tr[r].sound] || DRUMS[slug(s.tr[r].label)] || DRUMS.rim)(a.currentTime + .005); };
      s.put = (b, on) => { const r = +b.dataset.r; const i = +b.dataset.s; if (s.pat[s.now][r][i] === on) return; s.pat[s.now][r][i] = on; c.refresh(); animate(b, "bump", { ms: 220 }); feel(on ? "tap" : "tick"); if (on && !s.on) s.hit(r); tell(); };
      let brush = true; c.cleanup(drag(c.$(".lr-seq-grid"), { start: (e) => { const b = e.target.closest(".lr-step-cell"); if (!b) return false; brush = b.ariaPressed !== "true"; s.put(b, brush); }, move: ({ x, y }) => { const b = document.elementFromPoint(x, y)?.closest(".lr-step-cell"); if (b && c.el.contains(b)) s.put(b, brush); } }, { threshold: 0 }));
      const bpm = c.$(".lr-seq-bpm"); const n = bpm.firstElementChild; const draw = () => { n.textContent = c.p.bpm; }; draw(); s.sync = draw; c.cleanup(scrub(bpm, { get: () => c.p.bpm, set: (v, f) => { c.p.bpm = v; draw(); if (f) tell(); }, min: 40, max: 220, text: (v) => `${v} beats a minute` }));
      /* lookahead: a lazy timer books exact audio times; the lights follow the audio clock */
      let timer = 0; let raf = 0; let step = 0; let next = 0; let queue = []; const light = (i) => { for (const b of c.$$("[data-now]")) b.removeAttribute("data-now"); if (i >= 0) for (const b of c.$$(`[data-s="${i}"]`)) b.setAttribute("data-now", ""); };
      const book = () => { const a = audio(); while (next < a.currentTime + .12) { const six = 15 / c.p.bpm; const at = next + (step % 2 ? six * (c.p.swing / 100) * .66 : 0); s.pat[s.now].forEach((r, k) => r[step] && (DRUMS[s.tr[k].sound] || DRUMS[slug(s.tr[k].label)] || DRUMS.rim)(at)); queue.push([at, step]); next += six; step = (step + 1) % 16; } };
      const watch = () => { const t = audio().currentTime; let hit = -1; while (queue.length && queue[0][0] <= t) hit = queue.shift()[1]; if (hit >= 0) light(hit); raf = requestAnimationFrame(watch); };
      s.toggle = (to = !s.on) => { if (to === s.on) return; s.on = to; clearInterval(timer); cancelAnimationFrame(raf); queue = []; if (to) { step = 0; next = audio().currentTime + .06; book(); timer = setInterval(book, 25); watch(); } else light(-1); feel("toggle"); c.refresh(); }; s.on = false; c.cleanup(() => s.toggle(false));
      c.on(c.el, "keydown", (e) => { if (e.key === " " && !e.target.closest("button,input")) { e.preventDefault(); s.toggle(); } });
    },
    update: (c, ch) => { if (ch.has("tracks")) { c.state.pat = null; c.refresh(); } c.state.sync(); },
    methods: { play: (c) => c.state.toggle(true), stop: (c) => c.state.toggle(false) },
  });

  /* ── piano: it tells you what you just played ─────────────────────── */
  const PC = "awsedftgyhujkolp;'"; const white = (m) => ![1, 3, 6, 8, 10].includes(m % 12);
  define("piano", {
    host: "lr-surface",
    props: { sound: oneOf(...VOICES), octave: 4, octaves: 0 },
    render: (c) => { const s = c.state; s.o ??= c.p.octave; s.n ||= 1; const lo = s.o * 12 + 12; const keys = Array.from({ length: s.n * 12 + 1 }, (_, i) => lo + i); const w = keys.filter(white).length; let k = -1; const ch = s.ch; return html`<div class="lr-piano"><header class="lr-between"><p class="lr-display lr-piano-name" role="status">${ch ? html`${ch.root}${ch.kind && !ch.loose && html` <em>${ch.kind}</em>`}${ch.over && html` <em>over ${ch.over}</em>`}` : html`Play <em>something</em>`}</p><div class="lr-tools">${tool("chevron-left", "Octave down", "down", { disabled: s.o <= 1 })}${tool("chevron-right", "Octave up", "up", { disabled: s.o + s.n >= 8 })}${btn({ label: c.p.sound[0].toUpperCase() + c.p.sound.slice(1), trail: "chevron-down", size: "sm", variant: "ghost", act: "sound", popup: "menu" })}</div></header>
      <div class="lr-pno" role="group" aria-label="Piano keys" dir="ltr" style="--w:${w}">${keys.map((m) => { if (white(m)) k++; const pc = PC[m - lo]; return html`<button type="button" class="lr-key-${white(m) ? "w" : "b"}" data-m="${m}" data-key="${m}" style="--k:${k}" aria-label="${noteName(m)} ${Math.floor(m / 12) - 1}" tabindex="${m === lo ? 0 : -1}" data-feel="none">${pc && html`<kbd aria-hidden="true">${pc.toUpperCase()}</kbd>`}</button>`; })}</div></div>`; },
    on: { "click [data-act=down]": (e, t, c) => c.state.shift(-1), "click [data-act=up]": (e, t, c) => c.state.shift(1), "click [data-act=sound]": (e, t, c) => choose(t, VOICES.map((v) => ({ label: v[0].toUpperCase() + v.slice(1), on: v === c.p.sound, v })), { label: "Sound", align: "end", pick: (_, i) => c.set({ sound: i.v }) }) },
    setup: (c) => {
      const s = c.state; const held = new Map(); const box = c.$(".lr-pno"); let t = 0;
      const name = () => { clearTimeout(t); const ms = [...new Set(held.values())].map((h) => h.m); if (!ms.length) { c.$(".lr-piano-name").setAttribute("data-past", ""); return; } t = setTimeout(() => { s.ch = chord(ms); c.refresh(); c.$(".lr-piano-name").removeAttribute("data-past"); c.emit("change", { notes: ms.sort((a, b) => a - b), chord: s.ch }); }, 18); };
      const on = (id, m) => { if (held.get(id)?.m === m) return; off(id, true); if (m == null) return name(); held.set(id, { m, stop: voice(m, c.p.sound) }); c.$(`[data-m="${m}"]`)?.setAttribute("data-held", ""); feel("tick"); name(); };
      const off = (id, quiet) => { const h = held.get(id); if (!h) return; held.delete(id); h.stop(); if (![...held.values()].some((x) => x.m === h.m)) c.$(`[data-m="${h.m}"]`)?.removeAttribute("data-held"); if (!quiet) name(); }; const hush = () => [...held.keys()].forEach((k) => off(k));
      const at = (e) => { const k = document.elementFromPoint(e.clientX, e.clientY)?.closest("[data-m]"); return k && box.contains(k) ? +k.dataset.m : null; };
      c.on(box, "pointerdown", (e) => { if (e.button) return; const k = e.target.closest("[data-m]"); if (!k) return; k.releasePointerCapture?.(e.pointerId); k.focus({ preventScroll: true }); on(e.pointerId, +k.dataset.m); }); c.on(window, "pointermove", (e) => { if (held.has(e.pointerId)) { const m = at(e); if (m != null) on(e.pointerId, m); } }); for (const k of ["pointerup", "pointercancel"]) c.on(window, k, (e) => off(e.pointerId));
      c.cleanup(roving(box, "button", { axis: "x", loop: false }));
      c.on(c.el, "keydown", (e) => { if (e.repeat || mod(e) || e.altKey) return; if ((e.key === " " || e.key === "Enter") && e.target.matches("[data-m]")) { e.preventDefault(); on("key", +e.target.dataset.m); return; } if (e.key === "z" || e.key === "x") return s.shift(e.key === "z" ? -1 : 1); const i = PC.indexOf(e.key.toLowerCase()); if (i >= 0) { e.preventDefault(); on(e.code, s.o * 12 + 12 + i); } }); c.on(c.el, "keyup", (e) => { if (e.key === " " || e.key === "Enter") off("key"); else off(e.code); }); c.on(c.el, "focusout", (e) => { if (!c.el.contains(e.relatedTarget)) hush(); }); c.on(window, "blur", hush);
      s.shift = (d) => { hush(); const o = clamp(s.o + d, 1, 8 - s.n); if (o !== s.o) { s.o = o; c.refresh(); animate(c.$(".lr-pno"), [{ transform: `translateX(${d * 30 * unit()}px)` }, { transform: "none" }], { ms: 300, bounce: .1 }); } };
      c.cleanup(onSize(box, (w) => { const n = c.p.octaves || clamp(Math.floor(w / unit() / 300), 1, 4); if (n !== s.n) { s.n = n; s.o = clamp(c.p.octave - (n > 2 ? 1 : 0), 1, 8 - n); c.refresh(); } })); c.cleanup(() => { hush(); clearTimeout(t); }); s.on = on; s.off = off;
    },
    methods: { play: (c, ms) => [].concat(ms).forEach((m, i) => { c.state.on(`api${i}`, m); setTimeout(() => c.state.off(`api${i}`), 700); }) },
  });

  /* ── theme builder ────────────────────────────────────────────────── */
  const BASE = ["ink", "paper", "raised"]; const cap = (s) => s[0].toUpperCase() + s.slice(1);
  define("theme-builder", {
    host: "lr-surface",
    props: { name: "mine", value: "" },
    render: (c) => { const s = c.state; if (!s.v) return html`<div class="lr-theme" aria-busy="true"></div>`; const v = s.v; const k = (n) => v[BASE.includes(n) ? `${n}-${s.mode}` : n]; const on = (n) => (n === "ink" ? k("paper") : BASE.includes(n) ? k("ink") : s.bright); const vars = ["ink", "paper", "raised", ...SWATCHES.slice(3)].map((n) => `--p-${n}:${k(n)}`).join(";"); const bad = SWATCHES.filter((n) => ratio(k(n), on(n)) < 4.5);
      return html`<div class="lr-theme"><div class="lr-theme-strips">${SWATCHES.map((n) => { const r = ratio(k(n), on(n)); return html`<label class="lr-theme-strip" data-key="${n}"${attrs({ "data-bad": r < 4.5 })} style="--c:${k(n)};--t:${on(n)}"><span class="lr-label">${cap(n)}</span><span class="lr-tab lr-theme-r">${r >= 4.5 ? num(r, { maximumFractionDigits: 1 }) : `${num(r, { maximumFractionDigits: 1 })} too close`}</span><input type="color" data-n="${n}" value="${k(n)}" aria-label="${cap(n)}, contrast ${num(r, { maximumFractionDigits: 1 })} to 1"></label>`; })}</div>
      <div class="lr-theme-show" data-theme="${s.mode}" data-palette="" style="${vars};--p-accent:var(--p-${v.accent})"><div class="lr-between"><h3 class="lr-title" size="lg">Looks like <em>this</em></h3>${avatar("Ada Lovelace", { tone: "plum", deco: true })}</div><p class="lr-sub">Text you can read on every one of these, or the strip tells you off.</p>${track(64, { tone: "accent" })}<div class="lr-cluster">${btn({ label: "Keep it", tone: "accent", act: "apply", icon: "check" })}${btn({ label: "Shuffle", act: "shuffle", icon: "shuffle" })}${chip("Calm", { tone: "mint" })}${chip("Loud", { tone: "sun", fill: "solid" })}</div></div>
      <footer class="lr-between lr-theme-foot"><div class="lr-tools">${tool(s.mode === "dark" ? "sun" : "moon", s.mode === "dark" ? "Edit light" : "Edit dark", "mode")}${tool("undo-2", "Undo", "undo", { disabled: !s.past.back })}${btn({ label: `Accent: ${cap(v.accent)}`, size: "sm", variant: "ghost", act: "accent", popup: "menu", trail: "chevron-down" })}${bad.length > 0 && btn({ label: `Fix ${bad.length} contrast ${bad.length === 1 ? "problem" : "problems"}`, size: "sm", tone: "bad", act: "fix" })}</div>${btn({ label: "Copy CSS", icon: "copy", size: "sm", act: "copy" })}</footer></div>`; },
    on: {
      "input input[type=color]": (e, t, c) => { e.stopPropagation(); c.state.set(t.dataset.n, t.value); c.refresh(); }, "change input[type=color]": (e, t, c) => { e.stopPropagation(); c.state.done(); },
      "click [data-act=mode]": (e, t, c) => { c.state.mode = c.state.mode === "dark" ? "light" : "dark"; c.refresh(); }, "click [data-act=undo]": (e, t, c) => c.state.past.undo(), "click [data-act=accent]": (e, t, c) => choose(t, SWATCHES.slice(3, 10).map((n) => ({ label: cap(n), on: n === c.state.v.accent, n })), { label: "Accent", side: "top", pick: (_, i) => { c.state.v.accent = i.n; c.state.done(); } }),
      "click [data-act=fix]": (e, t, c) => { const s = c.state; const v = s.v; for (const m of ["light", "dark"]) { v[`ink-${m}`] = pass(v[`ink-${m}`], v[`paper-${m}`], 7); v[`raised-${m}`] = pass(v[`raised-${m}`], v[`ink-${m}`], 7); } for (const n of SWATCHES.slice(3)) v[n] = pass(v[n], s.bright, 4.6); s.done(); feel("success"); },
      "click [data-act=shuffle]": (e, t, c) => { const s = c.state; const r = Math.random; const h = r() * 360; const turn = (r() - .5) * 34; const L = .7 + r() * .1; const C = .09 + r() * .1; const o = (l, k, q) => hex(`oklch(${l} ${k} ${(q + 360) % 360})`); const v = s.v; Object.assign(v, { "ink-light": o(.2, .02, h), "paper-light": o(.972, .014, h), "raised-light": o(.995, .004, h), "ink-dark": o(.955, .014, h), "paper-dark": o(.18, .018, h), "raised-dark": o(.235, .022, h) }); for (const n of SWATCHES.slice(3, 10)) v[n] = pass(o(n === "sun" ? L + .11 : L, C, HUES[n] + turn + (r() - .5) * 14), s.bright, 4.6); v.accent = ["rust", "sky", "mint", "plum", "pink", "teal", "sun"][Math.floor(r() * 7)]; s.done(); animate(c.$(".lr-theme-show"), "bump", { ms: 260 }); },
      "click [data-act=apply]": (e, t, c) => { const s = c.state; const root = document.documentElement; const was = root.getAttribute("style") || ""; const m = root.dataset.theme; for (const n of SWATCHES) root.style.setProperty(`--p-${n}`, s.v[BASE.includes(n) ? `${n}-${m}` : n]); root.style.setProperty("--p-accent", `var(--p-${s.v.accent})`); c.emit("apply", { css: c.el.css() }); toast({ text: "The whole page is wearing it", tone: "mint", action: { label: "Undo", run: () => root.setAttribute("style", was) } }); },
      "click [data-act=copy]": async (e, t, c) => { if (await copy(c.el.css())) toast({ text: "Palette copied as CSS", tone: "mint", ms: 1800 }); }, keydown: (e, t, c) => c.state.past.key(e),
    },
    setup: (c) => {
      const s = c.state; const probe = c.el.appendChild(document.createElement("i")); probe.hidden = true; probe.__lr = true; const get = (m) => { probe.dataset.theme = m; const cs = getComputedStyle(probe); return Object.fromEntries(SWATCHES.map((n) => [n, hex(cs.getPropertyValue(`--p-${n}`).trim())])); }; const L = get("light"); const D = get("dark"); probe.remove();
      s.bright = hex(ink(c.el, "--on-bright")); s.mode = document.documentElement.dataset.theme === "dark" ? "dark" : "light"; s.v = { ...Object.fromEntries(SWATCHES.slice(3).map((n) => [n, L[n]])), ...Object.fromEntries(BASE.flatMap((n) => [[`${n}-light`, L[n]], [`${n}-dark`, D[n]]])), accent: "rust" }; if (c.p.value) try { Object.assign(s.v, JSON.parse(c.p.value)); } catch { /* keep the page's own */ }
      s.set = (n, x) => { s.v[BASE.includes(n) ? `${n}-${s.mode}` : n] = x; }; s.past = past(() => JSON.stringify(s.v), (x) => { s.v = JSON.parse(x); c.refresh(); }); s.done = () => { s.past.push(); c.refresh(); c.emit("change", { ...s.v }); }; c.refresh();
    },
    methods: { css: (c) => { const v = c.state.v; const n = slug(c.p.name); const b = (m) => BASE.map((k) => `--p-${k}: ${v[`${k}-${m}`]};`).join(" "); return `[data-palette="${n}"] {\n  ${b("light")}\n  ${SWATCHES.slice(3).map((k) => `--p-${k}: ${v[k]};`).join(" ")}\n  --p-accent: var(--p-${v.accent});\n}\n[data-theme="dark"][data-palette="${n}"] { ${b("dark")} }`; } },
  });

  /* ── settings from one attribute ──────────────────────────────────── */
  const set = (c, i) => { const k = `${c.p.save ? "save:" : ""}${c.p.name}.${slug(i.label)}`; if (!store.has(k)) store.set(k, i.kind === "switch" ? /^(on|true|yes)$/i.test(i.value) : i.kind === "slider" ? +i.value || 0 : i.value || i.options.split(",")[0].trim()); return k; };
  define("setting-list", {
    props: { items: list("label", "kind", "value", "options", "note"), name: "settings", save: false },
    render: (c) => { const groups = []; for (const i of c.p.items) { if (i.label[0] === "#") { groups.push({ title: i.label.slice(1).trim(), rows: [] }); continue; } if (!groups.length) groups.push({ title: "", rows: [] }); groups.at(-1).rows.push(i); }
      return html`<div class="lr-opts">${groups.map((g) => html`<section class="lr-opts-group">${g.title && html`<h3 class="lr-title">${g.title}</h3>`}<div class="lr-surface lr-rows">${g.rows.map((i) => { const k = ["link", "action"].includes(i.kind) ? "" : set(c, i); const v = k && store.get(k); const text = html`<span class="lr-row-text"><span class="lr-label">${i.label}</span>${i.note && html`<span class="lr-meta">${i.note}</span>`}</span>`; if (i.kind === "link" || i.kind === "action") return html`<${i.kind === "link" ? A : B} class="lr-row lr-opts-row"${attrs({ href: i.kind === "link" && (i.options || "#"), type: i.kind === "action" && "button", "data-act": "go", "data-label": i.label })}>${text}<span class="lr-row-trail lr-opts-go"><span class="lr-sub">${i.value}</span>${icon("chevron-right")}</span></${i.kind === "link" ? A : B}>`;
        const [lo = 0, hi = 100, st = 1] = i.options.split(",").map(Number); return html`<div class="lr-row lr-opts-row" data-kind="${i.kind || "text"}">${text}<span class="lr-opts-ctl">${i.kind === "switch" ? html`<lr-switch aria="${i.label}" bind="${k}"${attrs({ checked: v })}></lr-switch>` : i.kind === "slider" ? html`<lr-slider aria="${i.label}" bind="${k}" min="${lo}" max="${hi || 100}" step="${st || 1}" value="${v}"></lr-slider>` : i.kind === "select" ? html`<lr-select aria="${i.label}" bind="${k}" items="${i.options.split(",").map((o) => o.trim()).join(";")}" value="${v}"></lr-select>` : html`<lr-input aria="${i.label}" bind="${k}" value="${v}"></lr-input>`}</span></div>`; })}</div></section>`)}${!groups.length && html`<p class="lr-sub">Nothing to adjust. Enjoy it while it lasts.</p>`}</div>`; },
    on: { "click [data-act=go]": (e, t, c) => { if (!c.emit("action", { label: t.dataset.label })) e.preventDefault(); } },
    setup: (c) => { for (const i of c.p.items) if (i.label[0] !== "#" && !["link", "action"].includes(i.kind)) { const k = set(c, i); c.cleanup(store.on(k, (v) => c.emit("setting", { key: slug(i.label), label: i.label, value: v }))); } },
    methods: { values: (c) => Object.fromEntries(c.p.items.filter((i) => i.label[0] !== "#" && !["link", "action"].includes(i.kind)).map((i) => [slug(i.label), store.get(set(c, i))])) },
  });
};
