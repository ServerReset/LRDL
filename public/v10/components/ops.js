/* Ops: the house and the rack. Logic lives in kit/ops.js, drawings in kit/ops-art.js. */
import { define, html, raw, list, nums, oneOf, json, attrs } from "../core/element.js";
import { num, money, time, date, ago, toDate, isoDay, clock } from "../core/format.js";
import { clamp, snap, drag, rtl, roving, copy, announce } from "../core/input.js";
import { animate, height, every, onSize, onVisible, loop, still, tween, stagger } from "../core/motion.js";
import { feel } from "../core/feel.js";
import { glass } from "../core/glass.js";
import { btn, ibtn, chip, head, track, empty, icon } from "../kit/parts.js";
import { range } from "../kit/controls.js";
import { arc, polar, spark } from "../kit/chart.js";
import { addDays } from "../kit/dates.js";
import { marked } from "../kit/data.js";
import * as K from "../kit/ops.js";
import { car, porch, nook, sunAt } from "../kit/ops-art.js";

const pct = (v) => clamp(Math.round(+v || 0), 0, 100);
const chips = (label, all, on, act) => html`<div class="lr-cluster lr-picks" role="group" aria-label="${label}" style="--g:.375rem">${all.map((x) => chip(x.label, { button: true, icon: x.icon, act, i: x.id, pressed: x.id === on }))}</div>`;

export default () => {
  /* ═══ home ═══ */

  /* a tile is a switch and a fader: tap to toggle, drag sideways for the level */
  const dims = (d) => d.value !== "" && d.value != null && +d.value >= 0;
  const devTile = (d, i) => {
    const away = /offline|unavailable/i.test(d.on); const on = !away && K.yes(d.on); const level = dims(d); const v = pct(d.value);
    return html`<div class="lr-surface lr-press lr-dev" data-i="${i}"${attrs({ tone: on && (d.tone || "sun"), fill: on && "solid", "data-on": on, "data-dim": level, "aria-disabled": away && "true" })} style="--v:${level ? v : 100}"><button type="button" class="lr-dev-hit" role="switch" aria-checked="${String(on)}" aria-label="${d.title || "Device"}" data-feel="toggle"${away ? raw(" disabled") : ""}></button>${on && level && html`<i class="lr-dev-level"></i>`}<span class="lr-dev-icon">${icon(d.icon || "power")}</span>${on && level && html`<span class="lr-num lr-dev-v">${v}<small>%</small></span>`}<span class="lr-dev-text"><b class="lr-clamp">${d.title || "Device"}</b><span class="lr-meta">${away ? "Not answering" : on ? d.note || "On" : "Off"}</span></span>${on && level && html`<i class="lr-dev-grip" role="slider" tabindex="0" aria-label="${d.title || "Device"} level" aria-valuemin="1" aria-valuemax="100" aria-valuenow="${v}"></i>`}</div>`;
  };
  define("device", {
    props: { title: "", icon: "power", tone: "sun", on: "", value: -1, note: "", items: list("title", "icon", "room", "on", "value", "tone", "note") },
    setup: (c) => {
      let i; let from; let moved;
      c.cleanup(drag(c.el, {
        start: (e) => { const t = e.target.closest(".lr-dev[data-dim]"); if (!t || t.matches("[aria-disabled]")) return false; i = +t.dataset.i; const d = c.state.all[i]; from = K.yes(d.on) ? pct(d.value) : 0; moved = false; },
        move: ({ dx }) => { const t = c.$(`.lr-dev[data-i="${i}"]`); const v = clamp(Math.round(from + (dx / t.offsetWidth) * 100 * (rtl(t) ? -1 : 1)), 0, 100); if (v !== +c.state.all[i].value || !moved) { if (v === 0 || v === 100) feel("select"); else if (v % 5 === 0) feel("tick"); moved = true; c.state.put(i, v ? { on: "on", value: v } : { on: "off" }); } },
        end: () => c.emit("change", { ...c.state.all[i] }),
      }, { axis: "x", threshold: 6 }));
    },
    render: (c) => {
      const s = c.state; const src = c.p.items; if (src.length ? s.src !== src : true) { s.src = src; s.all = src.length ? src.map((x) => ({ ...x })) : [{ title: c.p.title, icon: c.p.icon, tone: c.p.tone, on: c.p.on, value: c.p.value, note: c.p.note }]; }
      s.put = (i, o) => { Object.assign(s.all[i], o); if (!src.length) c.set(o); else c.refresh(); };
      if (!src.length) return devTile(s.all[0], 0);
      const rooms = [...new Set(s.all.map((d) => d.room))];
      return html`<div class="lr-rooms">${rooms.map((r) => { const ds = s.all.map((d, i) => [d, i]).filter(([d]) => d.room === r); const n = ds.filter(([d]) => K.yes(d.on)).length; return html`<section class="lr-room" aria-label="${r || "Devices"}">${r && html`<header class="lr-between"><h3 class="lr-title">${r} <em>${n ? `${n} on` : "all off"}</em></h3>${n > 0 && ibtn("power", `Turn off everything in ${r}`, { act: "off", i: r, size: "sm" })}</header>`}<div class="lr-devs">${ds.map(([d, i]) => devTile(d, i))}</div></section>`; })}</div>`;
    },
    on: {
      "click .lr-dev-hit": (e, t, c) => { const i = +t.closest(".lr-dev").dataset.i; const d = c.state.all[i]; const on = !K.yes(d.on); c.state.put(i, { on: on ? "on" : "off", ...(on && dims(d) && !+d.value ? { value: 100 } : {}) }); queueMicrotask(() => { animate(c.$(`.lr-dev[data-i="${i}"] .lr-dev-icon`), "bump", { ms: 260 }); c.emit("change", { ...c.state.all[i] }); }); },
      "keydown .lr-dev-grip": (e, t, c) => { const i = +t.closest(".lr-dev").dataset.i; const v = +c.state.all[i].value; const d = rtl(t) ? -1 : 1; const to = { ArrowRight: v + 5 * d, ArrowLeft: v - 5 * d, ArrowUp: v + 5, ArrowDown: v - 5, PageUp: v + 20, PageDown: v - 20, Home: 1, End: 100 }[e.key]; if (to == null) return; e.preventDefault(); feel("tick"); c.state.put(i, { value: clamp(to, 1, 100) }); c.emit("change", { ...c.state.all[i] }); },
      "click [data-act=off]": (e, t, c) => { c.state.all.forEach((d, i) => { if (d.room === t.dataset.i && K.yes(d.on)) { d.on = "off"; c.emit("change", { ...d }); } }); c.refresh(); },
    },
  });

  /* the ring is the scale. The card takes the colour of whatever is running */
  const MODES = [{ id: "heat", label: "Heat", icon: "flame", tone: "rust" }, { id: "cool", label: "Cool", icon: "snowflake", tone: "sky" }, { id: "auto", label: "Auto", icon: "thermometer" }, { id: "off", label: "Off", icon: "power" }];
  const T = (c) => { const p = c.p; const f = p.unit === "F"; const min = p.min || (f ? 50 : 10); const max = p.max || (f ? 90 : 30); const mid = f ? 70 : 21; const step = p.step || (f ? 1 : .5); const gap = f ? 3 : 1.5; const v = clamp(p.value || mid, min, max); const low = clamp(p.low || mid - gap, min, max - gap); const high = clamp(p.high || mid + gap * 2, low + gap, max); const now = p.current; const run = p.mode === "off" || !now ? "" : p.mode === "auto" ? (now < low ? "heat" : now > high ? "cool" : "") : p.mode === "heat" ? (now < v ? "heat" : "") : now > v ? "cool" : ""; return { min, max, step, gap, v, low, high, now, run, auto: p.mode === "auto", off: p.mode === "off" }; };
  const SWEEP = .74; const turnOf = (t, v) => -SWEEP / 2 + ((v - t.min) / (t.max - t.min)) * SWEEP; const deg = (v) => num(v, { maximumFractionDigits: 1 });
  const setT = (c, k, v, done) => { const t = T(c); v = clamp(snap(v, t.step, t.min), k === "high" ? t.low + t.gap : t.min, k === "low" ? t.high - t.gap : t.max); const was = t[k === "value" ? "v" : k]; if (v !== was) { feel("tick"); c.set({ [k]: v }); } if (done) c.emit("change", { mode: c.p.mode, value: c.p.value || t.v, low: c.p.low || t.low, high: c.p.high || t.high }); };
  define("thermostat", {
    host: "lr-surface",
    props: { title: "", value: 0, low: 0, high: 0, current: 0, humidity: 0, mode: oneOf("heat", "cool", "auto", "off"), unit: oneOf("C", "F"), min: 0, max: 0, step: 0 },
    render: (c) => {
      const t = T(c); const n = Math.min(56, Math.round((t.max - t.min) / t.step)); const a = t.auto ? t.low : Math.min(t.v, t.now || t.v); const b = t.auto ? t.high : Math.max(t.v, t.now || t.v);
      const ticks = Array.from({ length: n + 1 }, (_, i) => { const v = t.min + (i / n) * (t.max - t.min); const w = turnOf(t, v); const hot = !t.off && v >= a - 1e-6 && v <= b + 1e-6; const [x0, y0] = polar(50, 50, hot ? 34.5 : 37.5, w); const [x1, y1] = polar(50, 50, 42.5, w); return `<path${hot ? " data-hot" : ""} d="M${x0.toFixed(2)} ${y0.toFixed(2)}L${x1.toFixed(2)} ${y1.toFixed(2)}"/>`; }).join("");
      const knob = (k, v, label) => html`<i class="lr-dial-knob" data-k="${k}" role="slider" tabindex="0" aria-label="${label}" aria-valuemin="${t.min}" aria-valuemax="${t.max}" aria-valuenow="${v}" aria-valuetext="${deg(v)} degrees" style="--turn:${turnOf(t, v)}"></i>`;
      const [nx, ny] = polar(50, 50, 30.5, turnOf(t, clamp(t.now, t.min, t.max)));
      const word = t.off ? "Off" : t.run ? (t.run === "heat" ? "Heating" : "Cooling") : "Holding";
      return html`<div class="lr-thermo" data-auto="${String(t.auto)}"><div class="lr-op-dial"><svg viewBox="0 0 100 100" aria-hidden="true">${raw(ticks)}${t.now > 0 && html`<circle class="lr-dial-now" cx="${nx.toFixed(2)}" cy="${ny.toFixed(2)}" r="1.6"/>`}</svg>
        ${t.off ? "" : t.auto ? html`${knob("low", t.low, "Heat to")}${knob("high", t.high, "Cool to")}` : knob("value", t.v, "Target temperature")}
        <div class="lr-dial-mid"><span class="lr-num">${t.off ? (t.now ? deg(t.now) : "Off") : t.auto ? html`${deg(t.low)}<i>–</i>${deg(t.high)}` : deg(t.v)}${!(t.off && !t.now) && "°"}</span><span class="lr-sub">${t.now && !t.off ? html`now ${deg(t.now)}°` : t.now ? "inside" : ""}</span></div>
        ${!t.off && html`<div class="lr-dial-step">${ibtn("minus", "Cooler", { act: "step", i: -1, variant: "solid" })}${ibtn("plus", "Warmer", { act: "step", i: 1, variant: "solid" })}</div>`}</div>
        <div class="lr-stack lr-thermo-side"><div><h3 class="lr-title" size="lg">${c.p.title || "Thermostat"} <em>${word.toLowerCase()}</em></h3>${c.p.humidity > 0 && html`<p class="lr-sub">${pct(c.p.humidity)}% humidity</p>`}</div>${chips("Mode", MODES, c.p.mode, "mode")}</div></div>`;
    },
    setup: (c) => {
      let k = "value"; c.state.k = "low";
      const paint = () => { const { run } = T(c); const el = c.el; el.toggleAttribute("data-run", Boolean(run)); if (run) { el.setAttribute("fill", "solid"); el.setAttribute("tone", run === "heat" ? "rust" : "sky"); } else { el.removeAttribute("fill"); el.removeAttribute("tone"); } }; paint(); c.state.paint = paint;
      const val = (turn) => { const t = T(c); let w = turn > .5 ? turn - 1 : turn; w = clamp(w, -SWEEP / 2, SWEEP / 2); return t.min + ((w + SWEEP / 2) / SWEEP) * (t.max - t.min); };
      c.cleanup(K.turning(c.$(".lr-op-dial"), {
        start: (turn, e) => { const t = T(c); if (t.off || e.target.closest("button")) return false; const r = c.$(".lr-op-dial").getBoundingClientRect(); const q = Math.hypot(e.clientX - r.left - r.width / 2, e.clientY - r.top - r.height / 2) / r.width; if (q < .28 || q > .56) return false; const v = val(turn); k = t.auto ? (Math.abs(v - t.low) <= Math.abs(v - t.high) ? "low" : "high") : "value"; c.state.k = k; c.$(`[data-k=${k}]`).focus({ preventScroll: true }); },
        move: (turn) => setT(c, k, val(turn)), end: () => setT(c, k, T(c)[k === "value" ? "v" : k], true),
      }));
    },
    update: (c) => c.state.paint(),
    on: {
      "click [data-act=mode]": (e, t, c) => { c.set({ mode: t.dataset.i }); c.emit("change", { mode: c.p.mode }); },
      "click [data-act=step]": (e, b, c) => { const t = T(c); const k = t.auto ? c.state.k : "value"; setT(c, k, t[k === "value" ? "v" : k] + b.dataset.i * t.step, true); },
      "focusin .lr-dial-knob": (e, t, c) => { c.state.k = t.dataset.k; },
      "keydown .lr-dial-knob": (e, el, c) => { const t = T(c); const k = el.dataset.k; const v = t[k === "value" ? "v" : k]; const to = { ArrowUp: v + t.step, ArrowRight: v + t.step, ArrowDown: v - t.step, ArrowLeft: v - t.step, PageUp: v + t.step * 4, PageDown: v - t.step * 4, Home: t.min, End: t.max }[e.key]; if (to == null) return; e.preventDefault(); setT(c, k, to, true); },
    },
  });

  /* the card is a room; what you drag is how lit it is */
  const lampColour = (p) => (p.hue >= 0 ? `oklch(.8 .15 ${p.hue % 360})` : p.temp <= 4300 ? `color-mix(in oklab, var(--sun) ${Math.round(clamp((4300 - p.temp) / 21, 0, 100) * .62 + 20)}%, color-mix(in oklab, var(--rust) ${Math.round(clamp((3000 - p.temp) / 8, 0, 100) * .32)}%, var(--art-paper)))` : `color-mix(in oklab, var(--sky) ${Math.round(clamp((p.temp - 4300) / 22, 0, 100) * .42)}%, var(--art-paper))`);
  const lightTo = (c, o, done) => { c.set(o); if (done) c.emit("change", { on: c.p.on, value: c.p.value, temp: c.p.temp, hue: c.p.hue }); };
  define("light", {
    host: "lr-surface",
    props: { title: "", on: true, value: 70, temp: 2700, hue: -1, color: false, scenes: list("title", "value", "temp", "hue") },
    render: (c) => {
      const p = c.p; const b = p.on ? pct(p.value) : 0; const scene = p.scenes.findIndex((s) => p.on && +s.value === p.value && (s.hue !== "" ? +s.hue === p.hue : p.hue < 0 && +(s.temp || 2700) === p.temp));
      return html`<div class="lr-lamp" style="--b:${b / 100};--lamp:${lampColour(p)}"><div class="lr-lamp-room">${nook()}<div class="lr-lamp-text"><h3 class="lr-title">${p.title || "Light"}</h3><span class="lr-num" size="xl">${p.on ? html`${b}<small>%</small>` : "Off"}</span></div><i class="lr-lamp-fader" aria-label="${p.title || "Light"} brightness"></i>${ibtn("power", `${p.title || "Light"} power`, { act: "power", pressed: p.on, variant: "solid", size: "lg", feel: "toggle" })}</div>
      <div class="lr-lamp-side"><div class="lr-op-hue" data-k="temp"${p.hue < 0 ? "" : raw(" data-idle")} style="--k:${(p.temp - 2200) / 43}%"><i class="lr-hue-thumb" aria-label="Warmth"></i></div>${(p.color || p.hue >= 0) && html`<div class="lr-op-hue" data-k="hue"${p.hue >= 0 ? "" : raw(" data-idle")} style="--k:${Math.max(0, p.hue) / 3.59}%"><i class="lr-hue-thumb" aria-label="Colour"></i></div>`}${p.scenes.length > 0 && chips("Scenes", p.scenes.map((s, i) => ({ id: i, label: s.title })), scene, "scene")}</div></div>`;
    },
    setup: (c) => {
      const rs = [range(c.$(".lr-op-hue[data-k=temp]"), { thumb: c.$(".lr-op-hue[data-k=temp] i"), min: 2200, max: 6500, step: 50, get: () => c.p.temp, set: (v, f) => lightTo(c, { temp: v, hue: -1, on: true }, f), text: (v) => `${v} kelvin` })];
      const hue = c.$(".lr-op-hue[data-k=hue]"); if (hue) rs.push(range(hue, { thumb: hue.querySelector("i"), min: 0, max: 359, step: 3, get: () => Math.max(0, c.p.hue), set: (v, f) => lightTo(c, { hue: v, on: true }, f), text: (v) => `${v} degrees` }));
      const room = c.$(".lr-lamp-room"); let from = 0; const fader = c.$(".lr-lamp-fader");
      const key = range(document.createElement("i"), { thumb: fader, min: 1, max: 100, step: 1, get: () => c.p.value, set: (v, f) => lightTo(c, { value: v, on: true }, f), text: (v) => (c.p.on ? `${v}%` : "Off") });
      c.cleanup(drag(room, { start: (e) => { if (e.target.closest("button")) return false; from = c.p.on ? c.p.value : 0; }, move: ({ dx }) => { const v = clamp(Math.round(from + (dx / room.offsetWidth) * 110 * (rtl(room) ? -1 : 1)), 0, 100); if (v === (c.p.on ? c.p.value : 0)) return; feel(v === 0 || v === 100 ? "select" : "tick"); lightTo(c, v ? { value: v, on: true } : { on: false }); }, end: () => lightTo(c, {}, true) }, { axis: "x", threshold: 4 }));
      rs.push(key); rs.forEach((r) => c.cleanup(r)); c.state.sync = () => rs.forEach((r) => r.sync());
    },
    update: (c) => c.state.sync(),
    on: {
      "click [data-act=power]": (e, t, c) => lightTo(c, { on: !c.p.on }, true),
      "click [data-act=scene]": (e, t, c) => { const s = c.p.scenes[t.dataset.i]; const from = c.p.on ? c.p.value : 0; const to = pct(s.value || 100); c.state.stop?.(); lightTo(c, { on: true, hue: s.hue === "" ? -1 : +s.hue, temp: +s.temp || 2700 }); c.state.stop = tween(from, to, (v) => lightTo(c, { value: Math.round(v) || 1 }, v === to), { ms: 600 }); },
    },
  });

  /* says what it knows. It never claims "locked" until the lock has said so */
  const LOCK = { locked: { word: "Locked", tone: "mint", icon: "lock", hint: "Slide to unlock", to: "unlocked" }, unlocked: { word: "Unlocked", tone: "sun", icon: "lock-open", hint: "Slide to lock", to: "locked" }, locking: { word: "Locking", busy: "locked", hint: "Turning the bolt", to: "locked" }, unlocking: { word: "Unlocking", busy: "unlocked", hint: "Turning the bolt", to: "unlocked" }, jammed: { word: "Jammed", tone: "bad", icon: "triangle-alert", hint: html`<span>Lock</span><span>Unlock</span>`, to: "locked" }, unknown: { word: "No answer", tone: "ink", icon: "wifi-off", hint: "Slide to lock", to: "locked" } };
  const askLock = (c, want) => { const was = c.p.state; if (LOCK[was].busy) return; feel("heavy"); if (!c.emit("request", { want })) return; clearTimeout(c.state.late); c.state.was = was; c.set({ state: want === "locked" ? "locking" : "unlocking" }); if (c.p.demo) c.state.late = setTimeout(() => c.set({ state: want }), 1500); else c.state.late = setTimeout(() => { if (LOCK[c.p.state].busy) c.set({ state: "unknown" }); }, 15000); };
  define("lock", {
    host: "lr-surface",
    props: { title: "", state: oneOf("locked", "unlocked", "locking", "unlocking", "jammed", "unknown"), since: "", auto: 0, battery: -1, demo: false },
    render: (c) => {
      const p = c.p; const s = LOCK[p.state]; const left = c.state.left; const at = { unlocked: 1, unlocking: 1, jammed: .5 }[p.state] || 0;
      const aside = s.busy ? "waiting for the bolt" : p.state === "unlocked" && left > 0 ? `locks itself in ${clock(left)}` : p.state === "jammed" ? "push the door shut, then try again" : p.state === "unknown" ? "go and check the door" : p.since && `since ${p.since}`;
      return html`<div class="lr-locker"><div class="lr-lock-say"><p class="lr-label">${p.title || "Door"}${p.battery >= 0 && p.battery <= 20 && html` <span class="lr-lock-bat">${icon("battery-low")}${p.battery}%</span>`}</p><p class="lr-lock-word" role="status">${s.word}</p><p class="lr-lock-aside">${aside}</p></div>
      <div class="lr-op-slide" data-at="${at}"${s.busy ? raw(" data-busy") : ""} style="--k:${at};--left:${p.state === "unlocked" && left > 0 ? left / p.auto : 0}"><span class="lr-slide-hint">${s.hint}</span><button type="button" class="lr-slide-puck lr-press" role="switch" aria-checked="${String(at === 0)}" aria-label="${p.title || "Door"} lock"${s.busy ? raw(' aria-disabled="true"') : ""}>${s.busy ? raw('<i class="lr-spin"></i>') : icon(s.icon)}</button></div></div>`;
    },
    setup: (c) => {
      let k0; const box = () => c.$(".lr-op-slide"); const room = () => box().offsetWidth - box().offsetHeight;
      const paint = (first) => { const s = LOCK[c.p.state]; clearInterval(c.state.tick); if (s.tone) { c.el.setAttribute("tone", s.tone); c.el.setAttribute("fill", "solid"); } else { c.el.setAttribute("tone", LOCK[s.busy].tone); c.el.setAttribute("fill", "stripe"); }
        c.state.left = 0; if (c.p.state === "unlocked" && c.p.auto > 0) { c.state.left = c.p.auto; c.state.tick = setInterval(() => { if (--c.state.left <= 0) askLock(c, "locked"); else c.refresh(); }, 1000); if (!first) c.refresh(); }
        if (first) return; if (!s.busy) { clearTimeout(c.state.late); feel(c.p.state === "jammed" || c.p.state === "unknown" ? "error" : "success"); c.emit("change", { state: c.p.state }); } if (c.p.state === "jammed") animate(box(), "shake"); };
      c.state.paint = paint; paint(true); if (c.state.left) c.refresh();
      c.cleanup(() => { clearInterval(c.state.tick); clearTimeout(c.state.late); });
      c.cleanup(drag(box(), {
        start: () => { if (box().hasAttribute("data-busy")) return false; k0 = +box().dataset.at; },
        move: ({ dx }) => box().style.setProperty("--k", clamp(k0 + (dx / room()) * (rtl(box()) ? -1 : 1), 0, 1)),
        end: () => { const k = +box().style.getPropertyValue("--k"); const s = LOCK[c.p.state]; box().style.setProperty("--k", k0); if (k0 === .5 ? Math.abs(k - .5) > .3 : Math.abs(k - k0) > .7) askLock(c, k0 === .5 ? (k > .5 ? "unlocked" : "locked") : s.to === "locked" && k0 === 0 ? "locked" : k0 ? "locked" : "unlocked"); else feel("drop"); },
      }, { axis: "x", threshold: 3 }));
    },
    update: (c, ch) => { if (ch.has("state")) c.state.paint(); },
    /* a mouse tap only nudges, a slide commits; keyboards and screen readers press once */
    on: { "click .lr-slide-puck": (e, t, c) => { const s = LOCK[c.p.state]; if (s.busy) return; if (e.detail) animate(t, [{ transform: "none" }, { transform: `translateX(${(+t.parentElement.dataset.at ? -1 : 1) * (rtl(t) ? -1 : 1) * 14}px)` }, { transform: "none" }], { ms: 320 }); else askLock(c, s.to); } },
  });

  /* drag through the day; the light outside follows the clock */
  const DAY = 1440; const mins = (s) => { const [h, m] = String(s).split(":"); return (+h || 0) * 60 + (+m || 0); };
  const KIND = { person: "user-round", parcel: "package", cat: "cat", car: "car-front", motion: "activity" };
  define("camera", {
    host: "lr-surface",
    props: { title: "", src: "", now: "", items: list("time", "kind", "title"), offline: false },
    render: (c) => {
      const p = c.p; const s = c.state; const clockNow = p.now ? mins(p.now) : s.clock ?? (s.clock = new Date().getHours() * 60 + new Date().getMinutes()); s.at ??= DAY; const live = s.at >= DAY;
      s.ev = p.items.map((e) => ({ ...e, at: DAY - ((clockNow - mins(e.time) + DAY) % DAY) })).sort((a, b) => a.at - b.at);
      const m = (clockNow + s.at + DAY) % DAY; const sky = sunAt(m / 60); const near = s.ev.find((e) => Math.abs(e.at - s.at) <= 7 && !live); const at = new Date(2024, 0, 1, 0, m);
      return html`<div class="lr-cam"${attrs({ "data-who": near?.kind, "data-live": live && !p.offline, "data-off": p.offline })} style="--night:${sky.night};--dusk:${sky.dusk};--ox:${sky.x}px;--oy:${sky.y}px" data-up="${String(sky.up)}">
        ${p.offline ? html`<div class="lr-cam-gone">${empty({ icon: "camera-off", title: "Camera is offline", text: "It was there a minute ago." })}</div>` : p.src ? html`<img class="lr-cam-art" src="${p.src}" alt="${p.title || "Camera"}">` : html`<div role="img" aria-label="${p.title || "Camera"}, ${near ? near.title || near.kind : "nobody there"}">${porch()}</div>`}
        <div class="lr-cam-top lr-cam-glass">${!p.offline && html`<i class="lr-dot" tone="${live ? "bad" : "ink"}"${live ? raw(" data-live") : ""}></i>`}<span class="lr-label lr-ellip">${p.title || "Camera"}</span><time class="lr-tab">${time(at)}</time></div>
        ${!p.offline && html`<div class="lr-cam-acts lr-cam-glass">${ibtn(s.talk ? "mic" : "mic-off", "Talk", { act: "talk", pressed: Boolean(s.talk), variant: "ghost" })}${ibtn("maximize", "Full screen", { act: "full" })}</div>`}</div>
        ${!p.offline && html`<div class="lr-cam-bar">${ibtn("chevron-left", "Previous event", { act: "jump", i: -1, size: "sm" })}<div class="lr-cam-line"><div class="lr-cam-rail">${[0, 1, 2, 3].map((i) => html`<i class="lr-cam-hour" style="--x:${(i + .5) * 25}%"></i>`)}${s.ev.map((e) => html`<i class="lr-cam-ev"${near === e ? raw(" data-on") : ""} style="--x:${e.at / 14.4}%">${icon(KIND[e.kind] || "activity")}</i>`)}<i class="lr-cam-head" aria-label="Time" style="--x:${s.at / 14.4}%"></i></div><p class="lr-cam-note lr-ellip">${near ? near.title || K.sentence(near.kind) : live ? "Live. Nobody there." : "Nothing happened."}</p></div>${live ? ibtn("chevron-right", "Next event", { size: "sm", disabled: true }) : ibtn("chevron-right", "Next event", { act: "jump", i: 1, size: "sm" })}</div>`}`;
    },
    setup: (c) => {
      c.state.go = (v) => { c.state.at = clamp(Math.round(v), 0, DAY); const was = c.state.who; c.refresh(); const box = c.$(".lr-cam"); c.state.who = box?.dataset.who; if (c.state.who && c.state.who !== was) { feel("select"); animate(c.$(`[data-is="${c.state.who}"] > g`), "fade", { ms: 260 }); } };
      const head = c.$(".lr-cam-head"); if (head) { const r = range(c.$(".lr-cam-rail"), { thumb: head, min: 0, max: DAY, step: 5, get: () => c.state.at, set: (v) => c.state.go(v), text: () => `${c.$(".lr-cam-top time").textContent}, ${c.$(".lr-cam-note").textContent}` }); c.cleanup(r); c.state.sync = r.sync; }
      c.$$(".lr-cam-glass").forEach((g) => c.cleanup(glass(g)));
      if (!c.p.now) c.cleanup(every(30000, () => { const d = new Date(); c.state.clock = d.getHours() * 60 + d.getMinutes(); c.refresh(); }));
    },
    on: {
      "click [data-act=jump]": (e, t, c) => { const d = +t.dataset.i; const { ev, at } = c.state; const to = d > 0 ? ev.find((x) => x.at > at + 7)?.at ?? DAY : ev.findLast((x) => x.at < at - 7)?.at ?? 0; tween(at, to, (v) => { c.state.go(v); c.state.sync?.(); }, { ms: 500 }); },
      "click [data-act=talk]": (e, t, c) => { c.state.talk = !c.state.talk; c.refresh(); c.emit("talk", { on: c.state.talk }); },
      "click [data-act=full]": (e, t, c) => { if (document.fullscreenElement) document.exitFullscreen(); else c.el.requestFullscreen?.().catch(() => {}); },
    },
  });

  /* a ledger you can watch: ribbons are kilowatts, left always equals right */
  const SRC = { solar: ["Solar", "sun", "sun"], battery: ["Battery", "battery-medium", "mint"], grid: ["Grid", "plug", "plum"] }; const DST = { home: ["Home", "house"], car: ["Car", "car-front"], charge: ["Battery", "battery-charging"], export: ["Sold", "plug"] };
  define("energy", {
    host: "lr-surface",
    props: { title: "", solar: 0, battery: 0, home: 0, car: 0, level: -1, price: 0, sell: 0, currency: "USD", demo: false },
    render: (c) => {
      const p = c.p; const b = K.balance({ ...p, ...c.state.sim }); const SPAN = 13; const GAP = .625; const kw = (v) => num(v, { minimumFractionDigits: 1, maximumFractionDigits: 1 });
      const side = (o, names) => { const ks = Object.keys(names).filter((k) => o[k] > 0 || (names === SRC ? k === "grid" && !b.total || k === "solar" : k === "home")); let y = 0; return ks.map((k) => { const w = b.total ? (o[k] / b.total) * SPAN : 0; const h = Math.max(3.875, w + .5); const n = { k, v: o[k], y, h, w, at: y + (h - w) / 2 }; y += h + GAP; return n; }); };
      const L = side(b.from, SRC); const R = side(b.to, DST); const tall = (a) => a.at(-1).y + a.at(-1).h; const H = Math.max(tall(L), tall(R)); for (const a of [L, R]) { const d = (H - tall(a)) / 2; a.forEach((n) => { n.y += d; n.at += d; }); }
      const off = Object.fromEntries([...L.map((n) => [n.k, n.at]), ...R.map((n) => [n.k, n.at])]); const hot = c.state.pick;
      const ribbons = b.links.map((l) => { const w = (l.v / b.total) * SPAN; const y0 = off[l.s]; const y1 = off[l.t]; off[l.s] += w; off[l.t] += w; const m = (a) => (a * 16).toFixed(1); return html`<g tone="${SRC[l.s][2]}"${hot && hot !== l.s && hot !== l.t ? raw(" data-dim") : ""}><path class="lr-flow-band" d="M0 ${m(y0)}C50 ${m(y0)} 50 ${m(y1)} 100 ${m(y1)}V${m(y1 + w)}C50 ${m(y1 + w)} 50 ${m(y0 + w)} 0 ${m(y0 + w)}Z"/><path class="lr-flow-dots" vector-effect="non-scaling-stroke" style="--ms:${Math.round(2600 / Math.max(.5, Math.sqrt(l.v)))}ms" d="M0 ${m(y0 + w / 2)}C50 ${m(y0 + w / 2)} 50 ${m(y1 + w / 2)} 100 ${m(y1 + w / 2)}"/></g>`; });
      const node = (n, [name, ic, tone]) => html`<button type="button" class="lr-flow-node" data-key="${n.k}" data-act="pick" data-i="${n.k}" aria-pressed="${String(hot === n.k)}"${attrs({ tone, "data-zero": !n.v, "data-dim": hot && hot !== n.k && !b.links.some((l) => (l.s === hot && l.t === n.k) || (l.t === hot && l.s === n.k)) })} style="--y:${n.y}rem;--hh:${n.h}rem"><span class="lr-flow-name">${icon(ic)}<span>${name}${/Battery/.test(name) && p.level >= 0 && html` <i>${pct(p.level)}%</i>`}</span></span><span class="lr-num">${kw(n.v)}<small> kW</small></span></button>`;
      const g = b.grid; const cost = g > 0 ? g * p.price : -g * p.sell; const rate = cost > 0 && money(cost, p.currency, { cents: true });
      const say = g > 0 ? [`Buying ${kw(g)} kW`, rate && `costing ${rate} an hour`] : g < 0 ? [`Selling ${kw(-g)} kW`, rate ? `earning ${rate} an hour` : "to the neighbours"] : [b.total ? "Off the grid" : "All quiet", b.total ? "and costing nothing" : "nothing is running"];
      return html`<header class="lr-flow-head"><p class="lr-label">${p.title || "Power now"}</p><p class="lr-title" size="lg">${say[0]} <em>${say[1]}</em></p></header><div class="lr-op-flow" style="--hh:${H}rem"><div class="lr-flow-col">${L.map((n) => node(n, SRC[n.k]))}</div><svg class="lr-flow-art" viewBox="0 0 100 ${(H * 16).toFixed(1)}" preserveAspectRatio="none" aria-hidden="true">${ribbons}</svg><div class="lr-flow-col">${R.map((n) => node(n, DST[n.k]))}</div></div>`;
    },
    setup: (c) => { if (c.p.demo && !still()) { let seen = false; c.cleanup(onVisible(c.el, (v) => { seen = v; })); c.cleanup(every(2600, () => { if (!seen) return; const w = () => (Math.random() - .5) * .8; c.state.sim = { solar: c.p.solar ? Math.max(0, c.p.solar + w()) : 0, home: Math.max(.2, c.p.home + w() * .6) }; c.refresh(); })); } },
    on: { "click [data-act=pick]": (e, t, c) => { c.state.pick = c.state.pick === t.dataset.i ? "" : t.dataset.i; c.refresh(); } },
  });

  /* the paint is the gauge: the body fills from tail to nose, the limit is a flag on the sill */
  define("ev", {
    host: "lr-surface", reflect: ["charging"],
    props: { title: "", value: 50, limit: 80, range: 0, unit: "mi", power: 0, battery: 77, plugged: false, charging: false, climate: false, temp: "", locked: true, updated: "", demo: false },
    render: (c) => {
      const p = c.p; const v = pct(p.value); const lim = clamp(p.limit, 50, 100); const plug = p.plugged || p.charging; const hours = p.power > 0 ? (((lim - v) / 100) * p.battery) / p.power : 0; const done = new Date(Date.now() + hours * 36e5);
      const say = p.charging && v >= lim ? "full enough" : p.charging ? (hours ? `${lim}% by ${time(done)}` : "charging") : plug ? "plugged in, waiting" : v < 15 ? "please feed it" : p.climate ? "getting comfortable" : "parked";
      return html`<div class="lr-op-ev" data-plug="${String(plug)}" data-charging="${String(p.charging && v < lim)}" data-air="${String(p.climate)}" style="--c:${v / 100}"><header class="lr-between"><h3 class="lr-title" size="lg">${p.title || "Car"} <em>${say}</em></h3><button type="button" class="lr-ev-fresh lr-meta lr-hit" data-act="refresh" aria-label="Refresh${p.updated ? `, updated ${ago(p.updated)}` : ""}">${p.updated && html`<span>${ago(p.updated)}</span>`}${icon("refresh-cw")}</button></header>
        <div class="lr-ev-stage">${car(c.id("art"))}<div class="lr-ev-rail"><i class="lr-ev-limit" aria-label="Charge limit" style="--x:${lim}%"><b>${lim}%</b></i></div></div>
        <div class="lr-op-ev-foot"><p class="lr-ev-nums"><span class="lr-num" size="xl">${v}<small>%</small></span>${p.range > 0 && html`<span class="lr-ev-range"><b class="lr-num">${num(Math.round(p.range))}</b> ${p.unit}${p.charging && p.power > 0 && html`<br><span class="lr-sub">at ${num(p.power)} kW</span>`}</span>`}</p>
        <div class="lr-ev-acts">${btn({ label: p.charging ? "Stop" : "Charge", icon: p.charging ? "pause" : "zap", act: "charge", tone: p.charging ? "sun" : "", disabled: !p.charging && v >= lim })}${btn({ label: p.climate ? p.temp || "On" : "Climate", icon: "fan", act: "climate", pressed: p.climate, tone: p.climate ? "sky" : "", aria: p.climate ? `Climate ${p.temp}` : null, cls: "lr-ev-fan" })}${btn({ label: p.locked ? "Locked" : "Unlocked", icon: p.locked ? "lock" : "lock-open", act: "lock", tone: p.locked ? "" : "rust", feel: "heavy" })}</div></div></div>`;
    },
    setup: (c) => {
      const r = range(c.$(".lr-ev-rail"), { thumb: c.$(".lr-ev-limit"), min: 0, max: 100, step: 5, get: () => clamp(c.p.limit, 50, 100), set: (v, f) => { c.set({ limit: clamp(v, 50, 100) }); if (f) c.emit("change", { limit: c.p.limit }); }, text: (v) => `${v}%` }); c.cleanup(r); c.state.sync = () => { r.sync(); c.$(".lr-ev-limit").setAttribute("aria-valuemin", 50); }; c.state.sync();
      if (c.p.demo) c.cleanup(every(2400, () => { if (c.p.charging && c.p.value < c.p.limit) { const per = c.p.range / (c.p.value || 1); c.set({ value: c.p.value + 1, range: Math.round(per * (c.p.value + 1)) }); } }));
    },
    update: (c, ch) => { c.state.sync(); if (ch.has("value") && c.p.charging && c.p.value >= c.p.limit) { c.set({ charging: false, plugged: true }); feel("success"); c.emit("charged", { value: c.p.value }); } },
    on: {
      "click [data-act=charge]": (e, t, c) => { const on = !c.p.charging; if (c.emit("charge", { on })) c.set({ charging: on, plugged: true }); },
      "click [data-act=climate]": (e, t, c) => { const on = !c.p.climate; if (c.emit("climate", { on })) c.set({ climate: on }); },
      "click [data-act=lock]": (e, t, c) => { const locked = !c.p.locked; if (!c.emit("lock", { locked })) return; c.set({ locked }); animate(c.$(".lr-ev-art"), [{ transform: "none" }, { transform: "translateY(3%)" }, { transform: "none" }], { ms: 300 }); },
      "click [data-act=refresh]": (e, t, c) => { animate(t.querySelector("svg"), [{ rotate: "0deg" }, { rotate: "360deg" }], { ms: 700, bounce: 0 }); c.emit("refresh"); if (c.p.demo) c.set({ updated: new Date().toISOString() }); },
    },
  });

  /* every button says its name to the app: on "key", e.detail.key */
  const PAD = [["up", "chevron-up", "Up"], ["left", "chevron-left", "Left"], ["ok", "", "OK"], ["right", "chevron-right", "Right"], ["down", "chevron-down", "Down"]];
  const press = (c, key) => { c.emit("key", { key }); const p = c.p; if (key === "power") c.set({ on: !p.on }); else if (key === "volume-up" || key === "volume-down") c.set({ volume: clamp(p.volume + (key === "volume-up" ? 2 : -2), 0, 100), muted: false }); else if (key === "mute") c.set({ muted: !p.muted }); else if (key === "play") c.set({ playing: !p.playing }); };
  const TILT = { up: "18deg, 1, 0", down: "-18deg, 1, 0", left: "-18deg, 0, 1", right: "18deg, 0, 1" };
  define("remote", {
    host: "lr-surface",
    props: { title: "", playing: false, now: "", volume: 30, muted: false, on: true, items: list("title", "tone") },
    render: (c) => { const p = c.p; const k = (ic, name, key, o = {}) => ibtn(ic, name, { act: "key", i: key, variant: "solid", size: "lg", ...o }); return html`<div class="lr-remote"${p.on ? "" : raw(" data-off")}><header class="lr-between"><div class="lr-remote-now"><p class="lr-label lr-ellip">${p.title || "Television"}</p><p class="lr-title lr-clamp" size="sm">${!p.on ? "Off" : p.now || "Nothing playing"}</p></div>${k("power", "Power", "power", { tone: p.on ? "bad" : "", size: "md" })}</header>
      <div class="lr-dpad" role="group" aria-label="Direction pad"><div class="lr-dpad-disc">${PAD.map(([key, ic, name]) => html`<button type="button" class="lr-dpad-k" data-act="key" data-i="${key}" data-dir="${key}" aria-label="${name}">${ic ? icon(ic) : "OK"}</button>`)}</div></div>
      <div class="lr-remote-side"><div class="lr-rocker" style="--v:${p.muted ? 0 : p.volume}"><button type="button" data-act="key" data-i="volume-up" aria-label="Volume up">${icon("plus")}</button><span class="lr-num" role="status" aria-label="Volume ${p.muted ? "muted" : p.volume}">${p.muted ? icon("volume-x") : p.volume}</span><button type="button" data-act="key" data-i="volume-down" aria-label="Volume down">${icon("minus")}</button></div><div class="lr-remote-keys">${k("undo-2", "Back", "back")}${k("house", "Home", "home")}${k(p.playing ? "pause" : "play", p.playing ? "Pause" : "Play", "play", { tone: "accent" })}${k("volume-x", "Mute", "mute", { pressed: p.muted })}</div></div>
      ${p.items.length > 0 && html`<div class="lr-remote-apps">${p.items.map((a) => btn({ label: a.title, tone: a.tone, act: "app", i: a.title }))}</div>`}</div>`; },
    setup: (c) => {
      let t = 0; let wait = 0; const stop = () => { clearTimeout(wait); clearInterval(t); c.$(".lr-dpad-disc")?.style.removeProperty("rotate"); };
      const lean = (k) => { const d = c.$(".lr-dpad-disc"); if (d && !still()) { if (TILT[k]) d.style.transform = `perspective(30rem) rotate3d(${TILT[k].split(", ").slice(1).join(",")},0,${TILT[k].split(",")[0]})`; else d.style.transform = k === "ok" ? "scale(.97)" : ""; } }; c.state.lean = lean;
      c.on(c.el, "pointerdown", (e) => { const k = e.target.closest("[data-act=key]")?.dataset.i; if (!k || e.button) return; if (k in TILT || k === "ok") lean(k); if (!/up|down|left|right/.test(k)) return; c.state.held = false; wait = setTimeout(() => { c.state.held = true; t = setInterval(() => { press(c, k); feel("tick"); }, 110); }, 420); });
      for (const ev of ["pointerup", "pointercancel", "pointerleave"]) c.on(c.el, ev, () => { stop(); lean(""); });
      c.cleanup(stop);
    },
    on: {
      "click [data-act=key]": (e, t, c) => { if (c.state.held) { c.state.held = false; return; } press(c, t.dataset.i); },
      "click [data-act=app]": (e, t, c) => c.emit("key", { key: "app", app: t.dataset.i }),
      "keydown .lr-dpad": (e, t, c) => { const k = { ArrowUp: "up", ArrowDown: "down", ArrowLeft: "left", ArrowRight: "right" }[e.key]; if (!k) return; e.preventDefault(); c.state.lean(k); setTimeout(() => c.state.lean(""), 130); feel("tick"); press(c, k); },
    },
  });

  /* ═══ rack ═══ */

  const hostOf = (u) => { try { return new URL(u, location.href).host; } catch { return u; } };
  define("service", {
    host: "lr-surface",
    props: { title: "", text: "", icon: "server", url: "", status: "online", latency: nums(), user: "", pass: "", steps: list("text"), reset: false, tone: "" },
    render: (c) => {
      const p = c.p; const v = c.state.view || ""; const ms = p.latency.at(-1); const keys = p.user || p.pass || p.reset; const list = c.state.keys = [{ label: "User", value: p.user, kind: "plain" }, { label: "Password", value: c.state.fresh || p.pass, kind: "secret" }].filter((x) => x.value);
      return html`<header class="lr-svc-head">${html`<span class="lr-tile"${attrs({ tone: p.tone || K.stateTone(p.status) })} aria-hidden="true">${icon(p.icon)}</span>`}<div class="lr-svc-name"><h3 class="lr-title lr-clamp">${p.title || "Service"}</h3><p class="lr-svc-state">${K.led(p.status, /^(online|up|live)$/i.test(p.status))}<span>${K.sentence(p.status.replace(/-/g, " "))}</span>${ms != null && html`<span class="lr-tab lr-svc-ms">${num(ms, { maximumFractionDigits: 0 })} ms</span>`}</p></div></header>
      <div class="lr-svc-body">${v === "qr" ? html`<div class="lr-svc-qr" data-key="qr">${K.qrSvg(p.url)}<p class="lr-meta">${hostOf(p.url)}</p></div>` : v === "keys" ? html`<div data-key="keys">${list.length > 0 && K.secrets(c, list)}${p.steps.length > 0 && html`<ol class="lr-svc-steps">${p.steps.map((s) => html`<li>${s.text}</li>`)}</ol>`}${p.reset && btn({ label: "Make a new password", icon: "refresh-cw", act: "reset", size: "sm", variant: "soft" })}</div>` : html`<div data-key="about">${p.text && html`<p class="lr-sub">${p.text}</p>`}${p.latency.length > 1 && spark(p.latency, { tone: ms > 400 ? "bad" : ms > 150 ? "sun" : "mint", h: 36, label: `Response time, now ${ms} ms` })}</div>`}</div>
      <footer class="lr-svc-foot">${p.url && btn({ label: "Open", trail: "arrow-up-right", href: p.url, target: "_blank", tone: K.stateTone(p.status) === "bad" ? "" : "accent" })}${p.url && ibtn("qr-code", "QR code", { act: "view", i: "qr", pressed: v === "qr", variant: "solid" })}${keys && ibtn("key-round", "Credentials", { act: "view", i: "keys", pressed: v === "keys", variant: "solid" })}</footer>`;
    },
    on: {
      ...K.secretsOn((c) => c.state.keys),
      "click [data-act=view]": (e, t, c) => { c.state.view = c.state.view === t.dataset.i ? "" : t.dataset.i; c.state.show?.clear(); height(c.$(".lr-svc-body"), () => c.refresh()); animate(c.$(".lr-svc-body > *"), "rise", { ms: 320 }); },
      "click [data-act=reset]": (e, t, c) => { c.state.fresh = K.passphrase(); c.refresh(); c.$("[data-key='1'] [data-act=peek], [data-key='0'] [data-act=peek]")?.click(); c.emit("reset", { user: c.p.user, password: c.state.fresh }); },
    },
  });

  /* days are derived from incidents, so the bars and the percentage cannot disagree */
  define("uptime", {
    host: "lr-surface",
    props: { title: "", days: 90, until: "", items: list("title", "href"), incidents: list("date", "service", "minutes", "title") },
    render: (c) => {
      const p = c.p; const n = clamp(Math.round(p.days), 7, 365); const last = toDate(p.until || isoDay(new Date())); const day = (i) => addDays(last, i - n + 1); const keys = Array.from({ length: n }, (_, i) => isoDay(day(i)));
      const svc = (p.items.length ? p.items : [{ title: p.title || "Service" }]).map((s) => { const hits = p.incidents.filter((x) => keys.includes(x.date) && (x.service === s.title || x.service === "all")); const by = Object.groupBy ? Object.groupBy(hits, (x) => x.date) : hits.reduce((o, x) => ((o[x.date] ||= []).push(x), o), {}); const lost = hits.reduce((a, x) => a + Math.min(1440, +x.minutes || 0), 0); return { ...s, by, up: 100 - (lost / (n * 1440)) * 100 }; });
      const avg = svc.reduce((a, s) => a + s.up, 0) / svc.length; const show = (v) => `${v > 99.995 ? 100 : Math.min(99.99, Math.floor(v * 100) / 100)}%`; const min = (x) => x.reduce((a, y) => a + Math.min(1440, +y.minutes || 0), 0);
      c.state.say = (k, i) => { const x = svc[k]?.by[keys[i]]; return html`<b>${date(day(i), { weekday: "short", day: "numeric", month: "short" })}</b> ${x ? html`${x.map((y) => y.title).filter(Boolean).join(", ") || "Trouble"}, down ${K.span(min(x) * 60)}` : "No trouble at all"}`; };
      const past = p.incidents.filter((x) => keys.includes(x.date)).sort((a, b) => (a.date < b.date ? 1 : -1));
      const now = svc.filter((s) => s.by[keys.at(-1)]);
      return html`<header class="lr-up-head"><div><h3 class="lr-title" size="lg">${now.length ? `${now.map((s) => s.title).join(", ")}` : "All good."} <em>${now.length ? "had trouble today" : past.length ? `Last wobble ${date(past[0].date, { day: "numeric", month: "long" })}.` : `Not one wobble in ${n} days.`}</em></h3></div><span class="lr-num">${show(avg)}</span></header>
      <div class="lr-up-rows">${svc.map((s, k) => html`<div class="lr-up-row"><div class="lr-between"><span class="lr-label lr-clamp">${s.title}</span><span class="lr-sub lr-tab">${show(s.up)}</span></div><div class="lr-up-bars" tabindex="0" role="slider" data-k="${k}" aria-label="${s.title}, by day" aria-valuemin="0" aria-valuemax="${n - 1}" aria-valuenow="${n - 1}" aria-valuetext="${date(day(n - 1))}">${keys.map((d, i) => { const x = s.by[d]; const m = x ? min(x) : 0; return raw(`<i${x ? ` tone="${m < 45 ? "sun" : "bad"}"` : ""}></i>`); })}</div></div>`)}</div>
      <p class="lr-up-say lr-sub" data-own></p>`;
    },
    setup: (c) => {
      const out = c.$(".lr-up-say"); let cur; const short = (d) => date(d, { day: "numeric", month: "short" }); const rest = () => { const last = toDate(c.p.until || isoDay(new Date())); const bars = [...c.$(".lr-up-bars").children]; const n = bars.filter((x) => x.offsetWidth).length; out.textContent = `${short(addDays(last, 1 - n))} to ${short(last)}${n < bars.length ? `. Percentages cover ${bars.length} days.` : ""}`; }; c.cleanup(onSize(c.el, () => cur || rest())); rest();
      const at = (bars, i) => { const all = bars.children; const was = cur; cur?.removeAttribute("data-on"); cur = all[i]; cur.setAttribute("data-on", ""); if (cur !== was) feel("tick"); out.innerHTML = String(c.state.say(+bars.dataset.k, i)); bars.setAttribute("aria-valuenow", i); bars.setAttribute("aria-valuetext", out.textContent); };
      const off = () => { cur?.removeAttribute("data-on"); cur = null; rest(); };
      const over = (e) => { const b = e.target.closest(".lr-up-bars"); if (!b) return e.pointerType === "touch" ? 0 : cur && off(); const r = b.getBoundingClientRect(); let k = (e.clientX - r.left) / r.width; if (rtl(b)) k = 1 - k; const n = b.children.length; const shown = [...b.children].filter((x) => x.offsetWidth).length; at(b, clamp(n - shown + Math.floor(k * shown), n - shown, n - 1)); };
      c.on(c.el, "pointermove", over); c.on(c.el, "pointerdown", over); c.on(c.el, "pointerleave", (e) => e.pointerType !== "touch" && off()); c.on(c.el, "focusout", off);
      c.on(c.el, "focusin", (e) => { const b = e.target.closest(".lr-up-bars"); if (b?.matches(":focus-visible")) at(b, +b.getAttribute("aria-valuenow")); });
      c.on(c.el, "keydown", (e) => { const b = e.target.closest(".lr-up-bars"); if (!b) return; const n = b.children.length; const i = +b.getAttribute("aria-valuenow"); const d = rtl(b) ? -1 : 1; const to = { ArrowLeft: i - d, ArrowRight: i + d, Home: 0, End: n - 1, PageUp: i + 7, PageDown: i - 7 }[e.key]; if (to == null) return; e.preventDefault(); at(b, clamp(to, [...b.children].findIndex((x) => x.offsetWidth), n - 1)); });
    },
  });

  /* each stage is as wide as it took */
  const STEP = { done: { ic: "check", tone: "mint" }, running: { ic: "", tone: "sun" }, failed: { ic: "x", tone: "bad" }, skipped: { ic: "chevrons-right", tone: "" }, queued: { ic: "", tone: "" } };
  define("deploy", {
    host: "lr-surface",
    props: { title: "", note: "", branch: "", items: list("title", "state", "seconds", "log"), demo: false },
    render: (c) => {
      const s = c.state; if (s.src !== c.p.items) { s.src = c.p.items; s.all = c.p.items.map((x) => ({ ...x, state: STEP[x.state] ? x.state : "queued", seconds: +x.seconds || 0, log: String(x.log || "") })); s.pick = null; }
      const all = s.all; const bad = all.find((x) => x.state === "failed"); const run = all.find((x) => x.state === "running"); const sum = all.reduce((a, x) => a + (x.state === "queued" || x.state === "skipped" ? 0 : x.seconds), 0); const ok = all.length && all.every((x) => /done|skipped/.test(x.state)); const pick = s.pick ?? Math.max(0, all.indexOf(bad || run || all.at(-1))); const cur = all[pick];
      return html`<header class="lr-between lr-dep-head"><div><p class="lr-sub lr-dep-note">${c.p.branch && html`<span class="lr-mono">${icon("git-branch")}${c.p.branch}</span>`}<span>${c.p.note}</span></p><h3 class="lr-dep-word" role="status">${!all.length ? "Nothing to ship" : bad ? "Broke at" : run ? run.title : ok ? "Live" : "Waiting"} <em>${bad ? bad.title : run ? K.span(sum) : ok ? `in ${K.span(sum)}` : ""}</em></h3></div>${all.length > 0 && !run && btn({ label: bad ? "Try again" : "Run again", icon: "rotate-cw", act: "rerun", tone: bad ? "accent" : "" })}</header>
      ${all.length > 0 && html`<div class="lr-dep-line" role="group" aria-label="Stages">${all.map((x, i) => html`<button type="button" class="lr-dep-step" data-act="pick" data-i="${i}" data-state="${x.state}"${attrs({ tone: STEP[x.state].tone })} aria-pressed="${String(i === pick)}" style="--w:${Math.max(1, Math.sqrt(x.seconds || 12))}"><span class="lr-dep-ic">${x.state === "running" ? raw('<i class="lr-spin"></i>') : STEP[x.state].ic ? icon(STEP[x.state].ic) : raw('<i class="lr-dep-dot"></i>')}</span><span class="lr-dep-name lr-ellip">${x.title}</span><span class="lr-dep-t">${x.state === "queued" ? "waiting" : x.state === "skipped" ? "skipped" : K.span(x.seconds)}</span></button>`)}</div>
      ${cur?.log && html`<pre class="lr-tty lr-dep-log" tabindex="0" aria-label="${cur.title} log">${K.ansi(cur.log)}</pre>`}`}`;
    },
    setup: (c) => { c.cleanup(every(1000, () => { const r = c.state.all.find((x) => x.state === "running"); if (r) { r.seconds++; c.refresh(); } })); c.cleanup(() => clearTimeout(c.state.sim)); },
    methods: {
      /** stage("Test", {state, seconds, log}) - name or index. log is appended */
      stage: (c, which, o) => { const x = typeof which === "number" ? c.state.all[which] : c.state.all.find((y) => y.title === which); if (!x) return; if (o.log) { x.log += (x.log && "\n") + o.log; } Object.assign(x, { ...o, log: x.log }); if (o.state === "failed") feel("error"); if (o.state === "done") feel("success"); c.refresh(); const l = c.$(".lr-dep-log"); if (l) l.scrollTop = 1e6; },
    },
    on: {
      "click [data-act=pick]": (e, t, c) => { c.state.pick = +t.dataset.i; c.refresh(); },
      "click [data-act=rerun]": (e, t, c) => {
        if (!c.emit("rerun") || !c.p.demo) return; const all = c.state.all; const from = Math.max(0, all.findIndex((x) => x.state === "failed")); const logs = all.map((x) => x.log); all.forEach((x, i) => { if (i >= from) { x.was = x.seconds || 4; x.state = "queued"; x.seconds = 0; x.log = ""; } }); c.state.pick = null; let i = from;
        const go = () => { if (i) c.el.stage(i - 1, i - 1 >= from ? { state: "done" } : {}); if (i >= all.length) return; c.el.stage(i, { state: "running", log: logs[i].split("\n").filter((l) => !/fail|error|exit 1/i.test(l)).join("\n") }); i++; c.state.sim = setTimeout(go, still() ? 300 : 2300); }; go();
      },
    },
  });

  /* four tanks; the one in trouble changes colour, the rest stay calm */
  define("host", {
    host: "lr-surface",
    props: { title: "", note: "", cpu: 0, ram: 0, disk: 0, temp: 0, hot: 85, items: list("title", "status", "cpu", "note"), demo: false },
    render: (c) => {
      const p = { ...c.p, ...c.state.sim }; const tanks = [["CPU", p.cpu, "%", K.load(p.cpu)], ["Memory", p.ram, "%", K.load(p.ram, 94, 85)], ["Disk", p.disk, "%", K.load(p.disk, 92, 80)], ...(p.temp ? [["Temp", p.temp, "°", K.load(p.temp, p.hot, p.hot - 12)]] : [])]; const bad = tanks.filter((t) => t[3] === "bad"); const down = p.items.filter((i) => K.stateTone(i.status) === "bad");
      const say = bad.length ? `${bad.map((t) => (t[0] === "Temp" ? "heat" : t[0] === "CPU" ? t[0] : t[0].toLowerCase())).join(" and ")} trouble` : down.length ? (down.length > 1 ? `${down.length} things stopped` : `${down[0].title} stopped`) : "humming along";
      return html`<header class="lr-host-head"><h3 class="lr-title" size="lg">${p.title || "Server"} <em>${say}</em></h3>${p.note && html`<p class="lr-sub">${p.note}</p>`}</header>
      <div class="lr-tanks">${tanks.map(([n, v, u, t]) => html`<div class="lr-tank" tone="${t}" role="meter" aria-label="${n}" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${pct(v)}" style="--v:${pct(v)}"><i></i><span class="lr-num">${Math.round(v)}<small>${u}</small></span><span class="lr-label">${n}</span></div>`)}</div>
      ${p.items.length > 0 && html`<ul class="lr-rows lr-boxes">${p.items.map((i) => html`<li class="lr-row">${K.led(i.status)}<span class="lr-row-text"><span class="lr-label lr-clamp">${i.title}</span></span><span class="lr-row-trail lr-sub">${K.stateTone(i.status) === "mint" && i.cpu !== "" ? `${num(+i.cpu)}%` : K.sentence(i.status || "unknown")}</span></li>`)}</ul>`}`;
    },
    setup: (c) => { if (c.p.demo && !still()) { let v = false; c.cleanup(onVisible(c.el, (x) => { v = x; })); c.cleanup(every(1800, () => { if (!v) return; const j = (x, k) => clamp(x + (Math.random() - .5) * k, 1, 99); c.state.sim = { cpu: j(c.p.cpu, 16), ram: j(c.p.ram, 3), temp: c.p.temp && j(c.p.temp, 4) }; c.refresh(); })); } },
  });

  /* ten thousand lines cost the same as thirty: only what you see exists */
  const LV = { debug: "", info: "sky", warn: "sun", error: "bad" }; const level = (s) => (/^(err|fatal|crit|panic)/i.test(s) ? "error" : /^warn/i.test(s) ? "warn" : /^(debug|trace)/i.test(s) ? "debug" : "info");
  const readLine = (s) => { if (s && typeof s === "object") return { time: s.time || "", level: level(s.level || "info"), from: s.from || "", text: String(s.text ?? "") }; const m = String(s).match(/^(?:\d{4}-\d\d-\d\d[T ])?(\d\d:\d\d(?::\d\d)?)?\S*\s*(?:\[?(debug|trace|info|warn(?:ing)?|err(?:or)?|fatal|critical|panic)\]?\s+)?(?:([\w./@-]+):\s+)?(.*)$/is); return { time: m[1] || "", level: level(m[2] || "info"), from: m[3] || "", text: m[4] }; };
  define("log", {
    props: { title: "", lines: { default: [], parse: (v) => (Array.isArray(v) ? v : String(v || "").split("\n")).filter((x) => x && (typeof x !== "string" || x.trim())).map(readLine) }, max: 10000, rows: 12, demo: false },
    render: (c) => html`<div class="lr-tty lr-log" style="--rows:${clamp(c.p.rows, 4, 40)}"><header class="lr-log-head"><h3 class="lr-title lr-ellip" size="sm">${c.p.title || "Log"}</h3><div class="lr-control lr-log-find" size="sm">${icon("search")}<input type="search" aria-label="Search the log" placeholder="Search"></div><div class="lr-log-lv" role="group" aria-label="Levels">${["error", "warn", "info", "debug"].map((l) => html`<button type="button" class="lr-log-chip" data-act="lv" data-i="${l}" aria-pressed="true"${attrs({ tone: LV[l] })}><i class="lr-dot"></i><span data-own>0</span> ${l}</button>`)}</div></header>
      <div class="lr-log-view"><div class="lr-log-scroll" tabindex="0" role="listbox" aria-label="${c.p.title || "Log"} lines"><div class="lr-log-all" data-own></div></div><div class="lr-log-map" data-own aria-hidden="true"></div><button type="button" class="lr-btn lr-press lr-log-follow" size="sm" data-act="follow" hidden>${icon("arrow-down")}<span data-own>Follow</span></button></div>
      <footer class="lr-log-foot" aria-live="off"><span class="lr-log-pick" data-own></span>${ibtn("copy", "Copy this line", { act: "copy", size: "sm", disabled: true })}</footer></div>`,
    setup: (c) => {
      const s = c.state; s.all = [...c.p.lines]; s.off = new Set(); s.q = ""; s.follow = true; s.pick = null; const box = c.$(".lr-log-scroll"); const all = c.$(".lr-log-all"); const map = c.$(".lr-log-map"); const btnF = c.$(".lr-log-follow"); let list = []; let raf = 0; let missed = 0; let rh = 24;
      const line = (l, i) => html`<div class="lr-log-l" role="option" id="${c.id(`l${i}`)}" aria-selected="${String(l === s.pick)}" aria-setsize="${list.length}" aria-posinset="${i + 1}" data-i="${i}" tone="${LV[l.level]}" data-lv="${l.level}" style="top:${i * rh}px">${l.time && html`<time>${l.time}</time>`}<i></i>${l.from && html`<b>${l.from}</b>`}<span>${marked(l.text, s.q)}</span></div>`;
      const paint = () => { raf = 0; rh = parseFloat(getComputedStyle(all).lineHeight) || 24; all.style.height = `${Math.max(1, list.length) * rh}px`; if (s.follow) box.scrollTop = list.length * rh; const a = Math.max(0, Math.floor(box.scrollTop / rh) - 6); const b = Math.min(list.length, a + Math.ceil(box.clientHeight / rh) + 12); all.innerHTML = list.length ? String(html`${list.slice(a, b).map((l, i) => line(l, a + i))}`) : `<p class="lr-log-none">${s.all.length ? "Nothing matches." : "Quiet so far."}</p>`; const at = list.indexOf(s.pick); if (at >= 0) box.setAttribute("aria-activedescendant", c.id(`l${at}`)); else box.removeAttribute("aria-activedescendant"); btnF.hidden = s.follow; btnF.querySelector("span").textContent = missed ? `${num(missed)} new` : "Follow"; };
      const soon = () => { raf ||= requestAnimationFrame(paint); };
      const marks = () => { const n = list.length || 1; const seen = new Map(); list.forEach((l, i) => { if (l.level !== "error" && l.level !== "warn") return; const k = Math.floor((i / n) * 80); if (seen.get(k) !== "bad") seen.set(k, LV[l.level]); }); map.innerHTML = [...seen].map(([k, t]) => `<i tone="${t}" style="top:${k * 1.25}%"></i>`).join(""); };
      const count = () => { for (const b of c.$$("[data-act=lv]")) b.querySelector("span").textContent = num(s.all.reduce((a, l) => a + (l.level === b.dataset.i), 0)); };
      const sift = () => { const q = s.q.toLowerCase(); list = s.all.filter((l) => !s.off.has(l.level) && (!q || `${l.from} ${l.text}`.toLowerCase().includes(q))); marks(); count(); soon(); };
      s.sift = sift; s.soon = soon; s.add = (x) => { s.all.push(...x); if (s.all.length > c.p.max) s.all.splice(0, s.all.length - c.p.max); if (!s.follow) missed += x.length; sift(); };
      s.choose = (l) => { s.pick = l; const p = c.$(".lr-log-pick"); p.textContent = l ? [l.time, l.from, l.text].filter(Boolean).join("  ") : `${num(s.all.length)} lines`; c.$("[data-act=copy]").disabled = !l; soon(); };
      s.stick = () => { s.follow = true; missed = 0; soon(); };
      c.on(box, "scroll", () => { const end = box.scrollTop + box.clientHeight >= box.scrollHeight - rh; if (end !== s.follow && (end || !raf)) { s.follow = end; if (end) missed = 0; } soon(); }, { passive: true });
      c.on(c.$("input"), "input", (e) => { e.stopPropagation(); s.q = e.target.value.trim(); sift(); });
      c.on(box, "click", (e) => { const t = e.target.closest(".lr-log-l"); if (t) s.choose(list[t.dataset.i]); });
      c.on(box, "keydown", (e) => { const i = list.indexOf(s.pick); const pg = Math.floor(box.clientHeight / rh) - 1; const to = { ArrowDown: i + 1, ArrowUp: i < 0 ? list.length - 1 : i - 1, PageDown: i + pg, PageUp: i - pg, Home: 0, End: list.length - 1 }[e.key]; if (to == null || !list.length) return; e.preventDefault(); const k = clamp(to, 0, list.length - 1); s.follow = k === list.length - 1; s.choose(list[k]); if (!s.follow) { const y = k * rh; if (y < box.scrollTop) box.scrollTop = y; else if (y + rh > box.scrollTop + box.clientHeight) box.scrollTop = y + rh - box.clientHeight; } });
      c.on(map, "click", (e) => { const r = map.getBoundingClientRect(); s.follow = false; box.scrollTop = ((e.clientY - r.top) / r.height) * box.scrollHeight - box.clientHeight / 2; });
      c.cleanup(onSize(box, soon)); c.cleanup(() => cancelAnimationFrame(raf)); s.choose(null); sift();
      if (c.p.demo && s.all.length) { let on = false; let k = 0; const pool = [...s.all]; c.cleanup(onVisible(c.el, (v) => { on = v; })); c.cleanup(every(1100, () => { if (on) s.add([{ ...pool[k++ % pool.length], time: new Date().toTimeString().slice(0, 8) }]); })); }
    },
    update: (c, ch) => { if (ch.has("lines")) { c.state.all = [...c.p.lines]; c.state.sift(); } },
    methods: { push: (c, x) => c.state.add((Array.isArray(x) ? x : String(x).split("\n")).map(readLine)), clear: (c) => { c.state.all = []; c.state.choose(null); c.state.sift(); } },
    on: {
      "click [data-act=lv]": (e, t, c) => { const on = c.state.off.has(t.dataset.i); c.state.off[on ? "delete" : "add"](t.dataset.i); t.setAttribute("aria-pressed", String(on)); c.state.sift(); },
      "click [data-act=follow]": (e, t, c) => c.state.stick(),
      "click [data-act=copy]": (e, t, c) => { const l = c.state.pick; if (l) copy([l.time, l.level, l.from, l.text].filter(Boolean).join(" ")); },
    },
  });

  /* el.command("name", fn(args, {print})) adds one; fn may return text or a promise */
  define("terminal", {
    props: { title: "", prompt: "~", intro: "", commands: json({}), rows: 12 },
    render: (c) => html`<div class="lr-tty lr-term" style="--rows:${clamp(c.p.rows, 4, 40)}"><p class="lr-term-title">${c.p.title || "Terminal"}</p><div class="lr-term-scroll" tabindex="0" role="log" aria-label="Output"><div data-own class="lr-term-out"></div><label class="lr-term-in"><span aria-hidden="true">${c.p.prompt} <b>❯</b></span><input type="text" aria-label="Command" autocapitalize="off" autocomplete="off" autocorrect="off" spellcheck="false" enterkeyhint="send"></label></div></div>`,
    setup: (c) => {
      const s = c.state; s.past = []; s.at = 0; s.fns = { help: () => `${Object.keys(all()).sort().map((k) => `\x1b[36m${k}\x1b[0m`).join("  ")}\n\x1b[2mTab completes, the up arrow remembers.\x1b[0m`, clear: () => { c.$(".lr-term-out").replaceChildren(); }, echo: (a) => a.join(" "), date: () => new Date().toString(), history: () => s.past.map((x, i) => `${String(i + 1).padStart(4)}  ${x}`).join("\n") };
      const all = () => ({ ...s.fns, ...c.p.commands }); const input = c.$("input"); const box = c.$(".lr-term-scroll"); const out = c.$(".lr-term-out");
      const print = (t, cls = "") => { if (t == null || t === "") return; const d = document.createElement("div"); d.className = `lr-term-l ${cls}`; d.innerHTML = String(K.ansi(t)); out.append(d); while (out.children.length > 500) out.firstChild.remove(); box.scrollTop = box.scrollHeight; return d; }; s.print = print;
      s.run = async (text) => { const d = print(text || " ", "lr-term-cmd"); d.dataset.p = c.p.prompt; text = text.trim(); s.at = s.past.length; if (!text) return; if (s.past.at(-1) !== text) s.past.push(text); s.at = s.past.length; const [name, ...args] = text.match(/"[^"]*"|'[^']*'|\S+/g).map((x) => x.replace(/^(["'])(.*)\1$/, "$2")); const f = Object.hasOwn(all(), name) ? all()[name] : null; c.emit("command", { name, args }); if (f == null) { feel("warn"); print(`\x1b[31m${name}\x1b[0m: no such command. \x1b[2mTry help.\x1b[0m`); return; } const turn = s.turn = Symbol(name); c.el.toggleAttribute("data-busy", true); try { const r = typeof f === "function" ? await f(args, { print: (t) => s.turn === turn && print(t), el: c.el }) : f; if (s.turn === turn) print(r); } catch (e) { print(`\x1b[31m${e.message || e}\x1b[0m`); } if (s.turn === turn) c.el.removeAttribute("data-busy"); box.scrollTop = box.scrollHeight; };
      print(c.p.intro);
      c.on(input, "keydown", (e) => {
        if (e.key === "Enter") { const v = input.value; input.value = ""; s.run(v); } else if (e.key === "ArrowUp" || e.key === "ArrowDown") { e.preventDefault(); if (!s.past.length) return; s.at = clamp(s.at + (e.key === "ArrowUp" ? -1 : 1), 0, s.past.length); input.value = s.past[s.at] || ""; } else if (e.key === "Tab" && input.value && !e.shiftKey) { const hit = Object.keys(all()).filter((k) => k.startsWith(input.value)); if (hit.length === 1 && hit[0] !== input.value) { e.preventDefault(); input.value = `${hit[0]} `; } else if (hit.length > 1) { e.preventDefault(); let p = hit[0]; while (!hit.every((h) => h.startsWith(p))) p = p.slice(0, -1); if (p !== input.value) input.value = p; else print(hit.join("  ")); } } else if (e.ctrlKey && e.key === "l") { e.preventDefault(); s.fns.clear(); } else if (e.ctrlKey && e.key === "c" && input.selectionStart === input.selectionEnd) { e.preventDefault(); print(`${input.value}^C`, "lr-term-cmd").dataset.p = c.p.prompt; input.value = ""; s.turn = null; c.el.removeAttribute("data-busy"); }
      });
      c.on(box, "click", () => { if (!String(getSelection())) input.focus({ preventScroll: true }); });
    },
    methods: { print: (c, t) => { c.state.print(t); }, run: (c, t) => c.state.run(t), command: (c, name, fn) => { c.state.fns[name] = fn; } },
  });

  define("creds", {
    host: "lr-surface",
    props: { title: "", note: "", items: list("label", "value", "kind") },
    render: (c) => html`${head({ title: c.p.title, sub: c.p.note })}${c.p.items.length ? K.secrets(c, c.p.items) : empty({ icon: "key-round", title: "No secrets here", text: "Or a very good one." })}`,
    on: K.secretsOn((c) => c.p.items),
  });

  /* the sentence is the form */
  const UNITS = [["minute", "minutes"], ["hour", "hour"], ["day", "day"], ["week", "week"], ["month", "month"], ["custom", "custom"]];
  const shape = (v) => { const c = K.parseCron(v); if (!c) return null; const [m, h, d, mo, w] = c.parts; const N = (x) => /^\d+$/.test(x); if (mo !== "*") return { u: "custom" }; if (/^(\*|\*\/\d+)$/.test(m) && h === "*" && d === "*" && w === "*") return { u: "minute", n: m === "*" ? 1 : +m.slice(2) }; if (!N(m)) return { u: "custom" }; if (h === "*" && d === "*" && w === "*") return { u: "hour", m: +m }; if (!N(h)) return { u: "custom" }; const t = `${h.padStart(2, "0")}:${m.padStart(2, "0")}`; if (d === "*" && w === "*") return { u: "day", t }; if (d === "*") return { u: "week", t, w: c.f[4] }; if (w === "*" && N(d)) return { u: "month", t, d: +d }; return { u: "custom" }; };
  const build = (s) => { const [h, m] = (s.t || "03:30").split(":").map(Number); const w = s.w?.length ? s.w : [1, 2, 3, 4, 5]; return { minute: `${s.n > 1 ? `*/${s.n}` : "*"} * * * *`, hour: `${s.m || 0} * * * *`, day: `${m} ${h} * * *`, week: `${m} ${h} * * ${w.length === 7 ? "0-6" : w.join() === "1,2,3,4,5" ? "1-5" : w.join()}`, month: `${m} ${h} ${s.d || 1} * *` }[s.u]; };
  const putCron = (c, v) => { c.set({ value: v }); feel("tick"); c.emit("change", { value: v }); };
  define("cron", {
    host: "lr-surface",
    props: { title: "", value: "30 3 * * 1-5", now: "", runs: 4 },
    render: (c) => {
      const cron = K.parseCron(c.p.value); const s = shape(c.p.value) || { u: "custom" }; const sel = (k, name, opts, v) => html`<select class="lr-cron-pick" data-k="${k}" aria-label="${name}">${opts.map(([id, l]) => html`<option value="${id}"${String(id) === String(v) ? raw(" selected") : ""}>${l}</option>`)}</select>`;
      const at = html` at <input class="lr-cron-pick" data-k="t" type="time" aria-label="Time" value="${s.t}">`; const nn = [1, 2, 5, 10, 15, 20, 30]; const unit = sel("u", "Repeats", UNITS.filter(([u]) => u !== "custom" || s.u === "custom"), s.u); const from = toDate(c.p.now || undefined); const runs = cron ? K.nextRuns(cron, clamp(c.p.runs, 1, 20), from) : []; const [when, then] = cron ? K.describe(cron) : ["That is not a schedule", "yet"]; const mon = (i) => (i + 1) % 7;
      const words = { minute: html`Every ${sel("n", "How many minutes", (nn.includes(s.n) ? nn : [...nn, s.n].sort((a, b) => a - b)).map((n) => [n, n]), s.n)} ${unit}`, hour: html`Every ${unit} at ${sel("m", "Minutes past", Array.from({ length: 60 }, (_, i) => [i, `:${String(i).padStart(2, "0")}`]), s.m)}`, day: html`Every ${unit}${at}`, week: html`Every ${unit}${at}`, month: html`Every ${unit} on the ${sel("d", "Day of the month", Array.from({ length: 31 }, (_, i) => [i + 1, i + 1]), s.d)}${at}`, custom: html`${when} <em>${then}</em>` }[s.u];
      const grid = cron && s.u !== "month" ? html`<div class="lr-cron-grid" role="img" aria-label="${when} ${then}">${Array.from({ length: 7 }, (_, r) => html`<span>${date(new Date(2024, 0, 1 + r), { weekday: "narrow" })}</span>${Array.from({ length: 24 }, (_, h) => raw(`<i${cron.f[4].includes(mon(r)) && cron.f[1].includes(h) ? ` data-on style="--n:${Math.min(1, .45 + cron.f[0].length / 12)}"` : ""}></i>`))}`)}</div>` : "";
      return html`${c.p.title && html`<p class="lr-label">${c.p.title}</p>`}<p class="lr-cron-say">${words}</p>${s.u === "week" && html`<div class="lr-cron-days" role="group" aria-label="Days">${[1, 2, 3, 4, 5, 6, 0].map((d) => html`<button type="button" data-act="dow" data-i="${d}" aria-pressed="${String(s.w.includes(d))}" aria-label="${date(new Date(2024, 0, 7 + d), { weekday: "long" })}">${date(new Date(2024, 0, 7 + d), { weekday: "narrow" })}</button>`)}</div>`}
      <div class="lr-cron-more"><div class="lr-cron-left"><label class="lr-control lr-cron-raw"${cron ? "" : raw(" data-invalid")}>${icon("clock")}<input class="lr-mono" data-k="raw" aria-label="Cron expression" spellcheck="false" autocomplete="off" aria-invalid="${String(!cron)}" value="${c.p.value}"></label>${grid}</div>
      <ol class="lr-rows lr-cron-next" aria-label="Next runs">${runs.length ? runs.map((d, i) => html`<li class="lr-row"><span class="lr-label">${date(d, { weekday: "short", day: "numeric", month: "short" })}</span><span class="lr-row-trail"><span class="lr-tab">${time(d)}</span></span></li>`) : html`<li class="lr-row lr-sub">${cron ? "This never runs." : "Five fields: minute, hour, date, month, weekday."}</li>`}</ol></div>`;
    },
    on: {
      change: (e, t, c) => { const k = e.target.dataset?.k; if (!k) return; e.stopPropagation(); const v = e.target.value; if (k === "raw") return; const s = { ...shape(c.p.value) }; if (k === "u") { s.u = v; s.n ||= 15; } else if (k === "t") { if (!v) return; s.t = v; } else s[k] = +v; if (s.u !== "custom") putCron(c, build(s)); },
      "input [data-k]": (e, t, c) => { e.stopPropagation(); if (t.dataset.k !== "raw") return; c.set({ value: t.value }); if (K.parseCron(t.value)) c.emit("change", { value: t.value }); },
      "click [data-act=dow]": (e, t, c) => { const s = shape(c.p.value); const d = +t.dataset.i; const w = s.w.includes(d) ? s.w.filter((x) => x !== d) : [...s.w, d].sort(); if (w.length) putCron(c, build({ ...s, w })); else animate(t, "shake"); },
    },
  });

  /* layers from the root outwards: sideways when there is room, down when there is not */
  const GEAR = { internet: "globe", router: "router", switch: "network", server: "server", nas: "hard-drive", vm: "box", phone: "smartphone", laptop: "laptop", tv: "tv", car: "car-front", camera: "cctv", pi: "cpu", ap: "wifi", db: "database" };
  define("topology", {
    host: "lr-surface",
    props: { title: "", root: "", nodes: list("id", "title", "kind", "status", "note"), links: list("from", "to", "load") },
    render: (c) => {
      const { nodes, links } = c.p; const s = c.state; if (!nodes.length) return empty({ icon: "network", title: "No machines yet", text: "Enjoy the silence." });
      s.off ||= new Map(); const { rows, near } = K.layered(nodes, links, c.p.root); const w = s.w || 40; const wide = w >= 34 && rows.length > 2; const pos = new Map(); const COL = 6.25; const ROW = 6.5; let H;
      if (wide) { H = Math.max(2, ...rows.map((r) => r.length)) * ROW; rows.forEach((r, d) => r.forEach((id, i) => pos.set(id, [(d + .5) / rows.length, (i + .5) / r.length]))); } else { const per = Math.max(2, Math.floor((w - .5) / COL)); const lines = rows.flatMap((r) => { const n = Math.ceil(r.length / per); return Array.from({ length: n }, (_, k) => r.slice(Math.round((k * r.length) / n), Math.round(((k + 1) * r.length) / n))); }); H = lines.length * ROW; lines.forEach((r, y) => r.forEach((id, i) => pos.set(id, [(i + .5) / r.length, (y + .5) / lines.length]))); }
      for (const [id, [dx, dy]] of s.off) { const p = pos.get(id); if (p) pos.set(id, [clamp(p[0] + dx, .04, .96), clamp(p[1] + dy, .04, .94)]); }
      s.pos = pos; const pick = near.has(s.pick) ? s.pick : ""; const lit = pick && new Set([pick, ...near.get(pick)]); const max = Math.max(1, ...links.map((l) => +l.load || 0)); const P = (v) => (v * 100).toFixed(2); const n0 = nodes.find((n) => n.id === pick); const sick = nodes.filter((n) => K.stateTone(n.status) === "bad");
      const say = n0 ? html`<b>${n0.title || n0.id}</b> ${[n0.note, K.stateTone(n0.status) === "ink" ? "" : n0.status, `${near.get(pick).length} ${near.get(pick).length === 1 ? "link" : "links"}`].filter(Boolean).join(", ")}` : sick.length ? html`<b>${sick[0].title}</b> is not answering` : html`${nodes.length} machines, all talking`;
      return html`<header class="lr-topo-head">${c.p.title && html`<h3 class="lr-title">${c.p.title}</h3>`}<p class="lr-sub" role="status">${say}</p></header><div class="lr-topo" data-wide="${String(wide)}" style="--hh:${H}rem"><svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">${links.map((l) => { const a = pos.get(l.from); const b = pos.get(l.to); if (!a || !b) return ""; const [x0, y0, x1, y1] = [...a, ...b]; const d = wide ? `M${P(x0)} ${P(y0)}C${P((x0 + x1) / 2)} ${P(y0)} ${P((x0 + x1) / 2)} ${P(y1)} ${P(x1)} ${P(y1)}` : `M${P(x0)} ${P(y0)}C${P(x0)} ${P((y0 + y1) / 2)} ${P(x1)} ${P((y0 + y1) / 2)} ${P(x1)} ${P(y1)}`; const k = (+l.load || 0) / max; const dead = [l.from, l.to].some((id) => K.stateTone(nodes.find((n) => n.id === id)?.status) === "bad"); return html`<g${attrs({ "data-lit": pick && (l.from === pick || l.to === pick), "data-dim": pick && l.from !== pick && l.to !== pick, "data-dead": dead })}><path class="lr-topo-link" vector-effect="non-scaling-stroke" style="--k:${k.toFixed(2)}" d="${d}"/>${k > 0 && !dead && html`<path class="lr-topo-flow" vector-effect="non-scaling-stroke" style="--ms:${Math.round(2600 - 1900 * Math.sqrt(k))}ms" d="${d}"/>`}</g>`; })}</svg>${nodes.map((n) => { const [x, y] = pos.get(n.id); const t = K.stateTone(n.status); return html`<button type="button" class="lr-topo-n" data-key="${n.id}" data-id="${n.id}" aria-pressed="${String(n.id === pick)}"${attrs({ "data-dim": lit && !lit.has(n.id) })} style="left:${P(x)}%;top:${P(y)}%"><span class="lr-tile"${attrs({ tone: t === "bad" ? "bad" : t === "sun" ? "sun" : n.id === pick ? "accent" : "" })}>${icon(GEAR[n.kind] || n.kind || "box")}</span><span class="lr-topo-name lr-clamp">${n.title || n.id}</span></button>`; })}</div>`;
    },
    setup: (c) => {
      const box = () => c.$(".lr-topo"); if (!box()) return; let id; let from; const s = c.state; const nudge = (k, dx, dy) => { const [x, y] = s.off.get(k) || [0, 0]; s.off.set(k, [x + dx, y + dy]); c.refresh(); };
      c.cleanup(onSize(c.el, (w) => { const v = Math.round(w / parseFloat(getComputedStyle(document.documentElement).fontSize)); if (v !== s.w) { s.w = v; c.refresh(); } }));
      c.cleanup(drag(c.el, { start: (e) => { id = e.target.closest(".lr-topo-n")?.dataset.id; if (!id) return false; from = s.off.get(id) || [0, 0]; }, move: ({ dx, dy }) => { s.off.set(id, [from[0] + dx / box().offsetWidth, from[1] + dy / box().offsetHeight]); c.refresh(); }, end: () => feel("drop") }, { threshold: 5 }));
      c.cleanup(roving(box(), ".lr-topo-n"));
      c.on(c.el, "keydown", (e) => { const t = e.target.closest(".lr-topo-n"); const d = { ArrowLeft: [-.03, 0], ArrowRight: [.03, 0], ArrowUp: [0, -.04], ArrowDown: [0, .04] }[e.key]; if (e.key === "Escape") { s.pick = ""; c.refresh(); } if (!t || !d || !e.shiftKey) return; e.preventDefault(); e.stopPropagation(); nudge(t.dataset.id, ...d); }, { capture: true });
    },
    on: { "click .lr-topo-n": (e, t, c) => { c.state.pick = c.state.pick === t.dataset.id ? "" : t.dataset.id; c.refresh(); animate(t.firstElementChild, "bump", { ms: 260 }); c.emit("pick", { id: c.state.pick }); } },
  });

  /* type and it lights up; hold a layer key and the legends change under it */
  const BASE = "# Base\nEsc Q W E R T | Y U I O P Bsp\nTab A S D F G | H J K L ; '\nShift Z X C V B | N M , . / Ent\nCtrl Gui Spc | Spc Alt Del";
  define("keymap", {
    host: "lr-surface",
    props: { title: "", keys: "", layer: "", stagger: nums([.55, .42, .14, 0, .14, .24]) },
    render: (c) => {
      const s = c.state; const src = c.p.keys.trim() || c.text() || BASE; if (s.src !== src) { s.src = src; s.layers = K.parseKeymap(src); s.hit = new Set(); } const L = s.layers; const find = (n) => L.findIndex((l) => l.name.toLowerCase() === String(n).toLowerCase()); const at = s.held ?? Math.max(0, find(s.at ?? c.p.layer)); s.now = at; const base = K.keyPlan(L[0].rows, c.p.stagger); const top = K.keyPlan(L[at].rows, c.p.stagger); const by = new Map(top.keys.map((k) => [k.id, k])); s.base = base; const gap = base.split ? 1 : 0; const uw = base.cols[0] + base.cols[1] + gap;
      const cap = (k) => { const t = by.get(k.id) || { ghost: true }; const ghost = at > 0 && t.ghost; const v = ghost ? k : t; if (k.gap) return ""; const go = find(v.hold || v.tap); const main = v.gap ? "" : v.tap === "__" ? "" : v.tap; const IC = { bsp: "delete", ent: "undo-2", shift: "arrow-up" }; return html`<button type="button" class="lr-key-c" data-key="${k.id}" data-id="${k.id}"${attrs({ "data-ghost": ghost, "data-go": go > 0 ? go : null, "data-long": main.length > 1, "data-hit": s.hit.has(k.id) })} ${main ? "" : raw(' aria-label="Nothing"')} style="--x:${k.x};--y:${k.y};--w:${k.w};--rot:${k.rot}deg"><span>${main}</span>${v.hold && html` <small>${v.hold}</small>`}</button>`; };
      const half = (h) => html`<div class="lr-kb-half" style="--cols:${base.cols[h]}">${base.keys.filter((k) => k.h === h).map(cap)}</div>`; const n = base.keys.filter((k) => !k.gap).length;
      return html`<header class="lr-between lr-kb-head"><h3 class="lr-title" size="lg">${c.p.title || "Keyboard"} <em>${s.last ? s.last : `${n} keys`}</em></h3>${L.length > 1 && chips("Layer", L.map((l, i) => ({ id: i, label: l.name })), at, "layer")}</header><div class="lr-kb" tabindex="0" role="group" aria-label="${c.p.title || "Keyboard"}, ${L[at].name} layer" data-split="${String(base.split)}" style="--units:${uw};--half:${Math.max(...base.cols)};--high:${base.high}">${half(0)}${base.cols[1] > 0 && half(1)}</div>`;
    },
    setup: (c) => {
      const s = c.state; const light = (id, on) => { s.hit[on ? "add" : "delete"](id); c.refresh(); };
      const key = (e) => { if (e.target.closest?.("input,textarea,select,[contenteditable]") || !s.seen) return; const down = e.type === "keydown"; if (down && e.repeat) return; const plan = s.base.keys; const live = K.keyPlan(s.layers[s.now].rows, c.p.stagger).keys; const hits = [...live, ...(s.now ? [] : plan)].filter((k) => K.keyHit(k, e)); const side = e.location === 2 ? hits.at(-1) : hits[0]; if (!down) { [...s.hit].forEach((id) => light(id, false)); return; } if (!side) return; s.last = side.tap.length > 1 ? side.tap : `you pressed ${side.tap}`; light(side.id, true); feel("tick"); c.emit("key", { key: side.tap, id: side.id }); };
      c.cleanup(onVisible(c.el, (v) => { s.seen = v; })); c.on(window, "keydown", key); c.on(window, "keyup", key); c.on(window, "blur", () => { s.hit.clear(); c.refresh(); });
      c.cleanup(roving(c.$(".lr-kb"), ".lr-key-c"));
      c.on(c.el, "pointerdown", (e) => { const t = e.target.closest(".lr-key-c"); if (!t) return; if (t.dataset.go) s.held = +t.dataset.go; light(t.dataset.id, true); });
      for (const ev of ["pointerup", "pointercancel"]) c.on(window, ev, () => { if (!s.hit.size && s.held == null) return; s.held = null; s.hit.clear(); c.refresh(); });
    },
    on: { "click [data-act=layer]": (e, t, c) => { c.state.at = c.state.layers[t.dataset.i].name; c.refresh(); c.emit("change", { layer: c.state.at }); }, "click .lr-key-c": (e, t, c) => c.emit("key", { key: t.textContent.trim(), id: t.dataset.id }) },
  });
};
