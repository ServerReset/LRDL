/* One transport for everything that plays: real files through a media element,
   or a small tune composed from the title when there is no file. */
import { html } from "../core/element.js";
import { hash, clock } from "../core/format.js";
import { store } from "../core/store.js";
import { clamp, rtl } from "../core/input.js";
import { feel } from "../core/feel.js";
import { openPanel } from "../core/overlay.js";
import { range, picker } from "./controls.js";
import { far, handOn } from "./media.js";

/** secs("3:42") -> 222 */
export const secs = (v) => String(v ?? "").split(":").reduce((a, x) => a * 60 + (parseFloat(x) || 0), 0);
export const spoken = (s) => { s = Math.round(s); return `${s >= 60 ? `${Math.floor(s / 60)} min ` : ""}${s % 60} sec`; };
const dice = (...k) => { let x = hash(k.join("/")); x = Math.imul(x ^ (x >>> 15), x | 1); x ^= x + Math.imul(x ^ (x >>> 7), x | 61); return ((x ^ (x >>> 14)) >>> 0) / 4294967296; };

/* ── the tune: every note is a pure function of (seed, step), so seeking is exact ── */
const CHORDS = [[0, 5, 3, 4], [0, 3, 5, 4], [5, 3, 0, 4], [0, 2, 3, 4], [3, 4, 5, 0]]; const SCALE = [0, 2, 4, 5, 7, 9, 11]; const PENTA = [0, 2, 4, 7, 9];
const hz = (n) => 440 * 2 ** ((n - 69) / 12); const deg = (d) => SCALE[((d % 7) + 7) % 7] + 12 * Math.floor(d / 7);
const voice = (seed) => ({ key: 55 + Math.floor(dice(seed, "k") * 9), beat: 30 / (76 + Math.floor(dice(seed, "b") * 34)), chords: CHORDS[Math.floor(dice(seed, "c") * 5)] });
const energy = (seed, bar, bars) => clamp(Math.min(1, (bar + 1) / 3, (bars - bar) / 2) * [.62, 1, .78, 1][Math.floor(bar / 8) % 4] * (.9 + dice(seed, "e", bar) * .2), .2, 1);
const notes = (seed, v, step, bars) => {
  const bar = Math.floor(step / 8); const s = step % 8; const c = v.chords[bar % 4]; const e = energy(seed, bar, bars); const o = [];
  if (!s) [0, 2, 4].forEach((d) => o.push([v.key + deg(c + d), v.beat * 8.6, .05 * e, "sine", .25])); if (s === 0 || s === 5) o.push([v.key - 24 + deg(c), v.beat * 3, .17 * e, "triangle", .01]);
  if (dice(seed, "a", bar % 8, s) < .35 + e * .45) o.push([v.key + 12 + deg(c + [0, 2, 4, 7][Math.floor(dice(seed, "p", bar % 4, s) * 4)]), .5, .07 * e, "triangle", .004]);
  if (e > .7 && dice(seed, "m", bar % 8, s) < .42) o.push([v.key + 12 + PENTA[Math.floor(dice(seed, "n", bar % 8, s) * 5)] + (s > 4 ? 12 : 0), .9, .09 * e, "sine", .008]);
  return o;
};
/** level(seed, t, d): how loud the tune is at t, 0..1, for its waveform */
export const level = (seed, t, d) => { const v = voice(seed); const step = Math.floor(t / v.beat); return clamp(energy(seed, Math.floor(step / 8), Math.ceil(d / v.beat / 8)) * (.3 + (step % 8 === 0 ? .36 : step % 8 === 5 ? .2 : 0) + dice(seed, "w", Math.floor(t * 5)) * .5), .06, 1); };
let audio = null;
function tune(emit) {
  let seed = "lrdl"; let d = 0; let at = 0; let t0 = 0; let bus = null; let timer = 0; let next = 0; let v = voice(seed); let rate = 1; let vol = 1;
  const now = () => (timer ? clamp(at + ((performance.now() - t0) / 1000) * rate, 0, d) : at);
  const hush = () => { const b = bus; bus = null; clearInterval(timer); timer = 0; if (b) { b.gain.setTargetAtTime(0, audio.currentTime, .03); setTimeout(() => b.disconnect(), 250); } };
  const pump = () => {
    const t = now(); if (t >= d) { at = d; hush(); emit("end"); return; }
    for (; next * v.beat < t + .35 * rate; next++) if (bus) for (const [n, len, g, type, soft] of notes(seed, v, next, Math.ceil(d / v.beat / 8))) { const when = audio.currentTime + Math.max(0, (next * v.beat - t) / rate) + .02; const o = audio.createOscillator(); const a = audio.createGain(); o.type = type; o.frequency.value = hz(n); a.gain.setValueAtTime(.0001, when); a.gain.linearRampToValueAtTime(g, when + soft); a.gain.exponentialRampToValueAtTime(.0002, when + len / rate); o.connect(a).connect(bus); o.start(when); o.stop(when + len / rate + .05); }
  };
  const begin = () => { hush(); t0 = performance.now(); next = Math.ceil(at / v.beat - .001); try { audio ||= new AudioContext(); audio.resume(); bus = audio.createGain(); bus.gain.value = vol * .9; bus.connect(audio.destination); } catch { bus = null; } timer = setInterval(pump, 90); pump(); };
  const move = (fn) => { const on = timer; at = now(); hush(); fn(); if (on) begin(); };
  return { load(o) { hush(); seed = o.seed || "lrdl"; d = o.duration || 96; at = 0; v = voice(seed); }, play() { if (at >= d) at = 0; begin(); emit("state"); }, pause() { at = now(); hush(); emit("state"); }, get t() { return now(); }, set t(x) { move(() => { at = clamp(x, 0, d); }); }, get d() { return d; }, get paused() { return !timer; }, buffered: 1, set rate(x) { move(() => { rate = x; }); }, set vol(x) { vol = x; if (bus) bus.gain.setTargetAtTime(x * .9, audio.currentTime, .02); } };
}
function file(el, emit) {
  let hint = 0; const on = { play: "state", pause: "state", loadedmetadata: "state", durationchange: "state", ended: "end", error: "error", seeked: "time", progress: "time" }; for (const k in on) el.addEventListener(k, () => { if (el.getAttribute("src")) emit(on[k]); });
  return { load(o) { hint = o.duration || 0; if (el.getAttribute("src") !== o.src) el.src = o.src; el.preload = "metadata"; }, play: () => el.play().catch((e) => { if (e.name === "NotSupportedError") emit("error"); }), pause: () => el.pause(), get t() { return el.currentTime; }, set t(x) { el.currentTime = x; }, get d() { return Number.isFinite(el.duration) ? el.duration : hint; }, get paused() { return el.paused; }, get buffered() { const b = el.buffered; for (let i = 0; i < b.length; i++) if (b.start(i) <= el.currentTime && b.end(i) >= el.currentTime) return b.end(i) / (el.duration || 1); return 0; }, set rate(x) { el.playbackRate = x; }, set vol(x) { el.volume = x; } };
}

let solo = null; const VOL = "save:lr-volume";
/** player(emit, mediaEl?) -> transport. emit("state"|"time"|"end"|"error"|"volume"). One thing plays at a time */
export function player(emit, el) {
  let cur = null; let raf = 0; let muted = false; let rate = 1; let last = -1; const engines = {};
  const tick = () => { raf = 0; if (cur.paused) return; const t = Math.floor(p.t * 12); if (t !== last) { last = t; emit("time"); } raf = requestAnimationFrame(tick); };
  const send = (type) => { if (type === "error") p.error = true; if (type === "state" && !cur.paused) { solo = p; if (!raf) raf = requestAnimationFrame(tick); } emit(type); };
  const volume = () => { if (cur) cur.vol = muted ? 0 : p.volume; }; const off = store.on(VOL, () => { volume(); emit("volume"); });
  const p = {
    error: false,
    load(o) { if (cur && !cur.paused) cur.pause(); p.error = false; cur = o.src ? engines.file ||= file(el || new Audio(), send) : engines.tune ||= tune(send); cur.load(o); cur.rate = rate; volume(); last = -1; },
    play() { if (p.error) return; if (solo && solo !== p) solo.pause(); solo = p; cur.play(); }, pause() { if (!cur.paused) cur.pause(); }, toggle() { if (cur.paused) p.play(); else p.pause(); },
    seek(t) { cur.t = clamp(t, 0, p.d); emit("time"); }, skip(s) { p.seek(p.t + s); },
    get t() { return cur.t; }, get d() { return cur.d; }, get k() { return p.d ? clamp(p.t / p.d, 0, 1) : 0; }, get paused() { return cur.paused; }, get buffered() { return cur.buffered; },
    get rate() { return rate; }, set rate(x) { rate = x; cur.rate = x; emit("state"); }, get volume() { return store.get(VOL) ?? .8; }, set volume(x) { muted = false; store.set(VOL, x); }, get muted() { return muted || !p.volume; }, set muted(x) { muted = x; if (!x && !p.volume) store.set(VOL, .5); volume(); emit("volume"); },
    stop() { off(); cancelAnimationFrame(raf); cur?.pause(); if (solo === p) solo = null; },
  };
  return p;
}

/** seekbar(marks): buffered, chapters, hover time. wireSeek(c, p) makes it live -> paint() */
export const seekbar = (marks = [{ a: 0, b: 1 }]) => html`<div class="lr-seek"><div class="lr-seek-bar">${marks.map((m) => html`<i style="--a:${+m.a.toFixed(4)};--b:${+m.b.toFixed(4)}"></i>`)}</div><span class="lr-seek-thumb" tabindex="0" aria-label="Seek"></span><span class="lr-tip lr-seek-tip lr-tab" aria-hidden="true" data-own></span></div>`;
export function wireSeek(c, p, { box = c.$(".lr-seek"), name = () => "" } = {}) {
  const tip = box.querySelector(".lr-seek-tip"); let said = -1;
  const r = range(box, { get: () => Math.round(p.t), set: (v) => { p.seek(v); paint(); }, max: () => Math.max(1, Math.round(p.d)), thumb: box.querySelector(".lr-seek-thumb"), text: (v) => `${spoken(v)} of ${spoken(p.d)}${name(v) && `, ${name(v)}`}` }); c.cleanup(r);
  c.on(box, "keydown", (e) => { if (/Arrow(Up|Down)/.test(e.key) && far()) return handOn(e); const d = { ArrowRight: 5, ArrowLeft: -5 }[e.key]; if (!d) return; e.preventDefault(); e.stopPropagation(); p.skip(rtl(box) ? -d : d); paint(); feel("tick"); }, true);
  c.on(box, "pointermove", (e) => { const b = box.getBoundingClientRect(); let k = clamp((e.clientX - b.left) / b.width, 0, 1); if (rtl(box)) k = 1 - k; const t = k * p.d; box.style.setProperty("--h", k); tip.textContent = `${clock(t)}${name(t) && `  ${name(t)}`}`; });
  const paint = () => { box.style.setProperty("--k", p.k); box.style.setProperty("--buf", p.buffered); const s = Math.round(p.t) + p.d; if (s !== said) { said = s; r.sync(); } }; paint(); return paint;
}

/** speeds(anchor, p): the playback speed menu */
export function speeds(anchor, p) {
  const box = document.createElement("div"); box.setAttribute("role", "menu"); box.setAttribute("aria-label", "Playback speed"); box.tabIndex = -1; box.className = "lr-speeds";
  box.innerHTML = String(html`${[2, 1.5, 1.25, 1, .75].map((r) => html`<div class="lr-option lr-tab" role="menuitemradio" aria-checked="${String(r === p.rate)}" data-r="${r}">${r}×</div>`)}`); document.body.append(box);
  let close = () => {}; const keys = picker(box, box, { typeahead: true, close: () => close(), pick: (o) => { p.rate = +o.dataset.r; close(); } });
  close = openPanel(box, anchor, { side: "top", align: "center", focus: box, onClose: () => { keys.stop(); setTimeout(() => box.remove()); } }); keys.active(box.querySelector("[aria-checked=true]"));
}
/** session(p, {title, artist}): lock-screen and hardware media keys */
export function session(p, { title, artist = "" }, { prev, next } = {}) { const m = navigator.mediaSession; if (!m || p.paused) return; m.metadata = new MediaMetadata({ title, artist }); for (const [k, f] of [["play", p.play], ["pause", p.pause], ["previoustrack", prev], ["nexttrack", next]]) try { m.setActionHandler(k, f || null); } catch { /* unsupported */ } }

/** peaks(src, n): loudness of a real file, or null when it cannot be read */
export async function peaks(src, n = 240) { try { const r = await fetch(src); if (!r.ok || +r.headers.get("content-length") > 3e7) return null; const d = (await new OfflineAudioContext(1, 1, 22050).decodeAudioData(await r.arrayBuffer())).getChannelData(0); const w = Math.floor(d.length / n) || 1; const out = Array.from({ length: n }, (_, i) => { let m = 0; for (let j = i * w; j < (i + 1) * w; j += 8) m = Math.max(m, Math.abs(d[j] || 0)); return m; }); const top = Math.max(...out, .01); return out.map((x) => x / top); } catch { return null; } }
