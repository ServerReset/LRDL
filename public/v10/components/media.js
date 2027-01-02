/* Media: pictures, things that play, a map, files and codes. */
import { define, html, raw, attrs, list, oneOf } from "../core/element.js";
import { btn, ibtn, media, icon, avatar, empty, track, row } from "../kit/parts.js";
import { clock, bytes, toneOf } from "../core/format.js";
import { animate, loop, tween, still, onSize, onSeen, unit } from "../core/motion.js";
import { drag, clamp, rtl, roving, copy, announce } from "../core/input.js";
import { openModal, openPanel, closePanel, toast } from "../core/overlay.js";
import { glass } from "../core/glass.js";
import { feel } from "../core/feel.js";
import { range } from "../kit/controls.js";
import { pane, lenses, shot, mend, openViewer, panzoom, far, handOn } from "../kit/media.js";
import { player, seekbar, wireSeek, speeds, session, secs, level, peaks } from "../kit/media-player.js";
import { film, shoot, CUES, LENGTH } from "../kit/media-film.js";
import { city, draw, W, H, SIDE } from "../kit/media-map.js";
import { qr } from "../kit/qr.js";

const PHOTO = () => list("title", "src", "caption", "kind");
const torn = { "error img": (e, img) => mend(img) };
const say = (el, text) => { if (!el) return; if (el.firstChild) el.firstChild.nodeValue = text; else el.textContent = text; };
const REST = { paused: true, t: 0, d: 0, k: 0, rate: 1, muted: false, volume: .8 };
const playBtn = (p, o = {}) => btn({ icon: p.paused ? "play" : "pause", aria: p.paused ? "Play" : "Pause", act: "toggle", cls: "lr-play", ...o });
/* a stage is opened by keyboard users from its host: space plays, arrows seek */
const keys = (e, c, more = {}) => { if (e.defaultPrevented || e.ctrlKey || e.metaKey || e.altKey || e.target.closest("input,textarea")) return; const p = c.state.p; const on = e.target.closest("button,a"); const k = { " ": on ? null : p.toggle, k: p.toggle, j: () => p.skip(-10), l: () => p.skip(10), m: () => { p.muted = !p.muted; }, ...more }[e.key]; if (k) { e.preventDefault(); k(); feel("tap"); } };

export default () => {
  /* ── pictures ─────────────────────────────────────────────────────── */
  define("image", {
    host: "lr-surface lr-media",
    props: { src: "", alt: "", caption: "", kind: "", ar: "4/3", expand: true },
    render: (c) => { const p = c.p; const pic = media(p.src, p.alt || p.caption || "Artwork", { seed: p.alt || p.caption, kind: p.kind, ar: p.ar }); return html`${p.expand ? html`<button type="button" class="lr-pic" data-act="open" aria-label="Open ${p.alt || p.caption || "picture"}">${pic}</button>` : pic}${p.caption && html`<p class="lr-glass lr-plate lr-pic-cap"><span class="lr-clamp">${p.caption}</span></p>`}`; },
    setup: lenses, update: lenses,
    on: { ...torn, "click [data-act=open]": (e, t, c) => openViewer([{ title: c.p.alt || c.p.caption, caption: c.p.alt && c.p.caption, src: c.p.src, kind: c.p.kind }], 0, { from: () => t }) },
  });

  /* rows that always end flush: blocks of five on a 4-column grid, of up to five on a 2-column one */
  const SPAN = { 1: ["42"], 2: ["22", "22"], 3: ["22", "21", "21"], 4: ["22", "21", "11", "11"], 5: ["22", "11", "11", "11", "11"] };
  const mosaic = (n) => { const out = []; for (let left = n, k = 0; left > 0; k++) { const g = left === 6 ? 3 : Math.min(5, left); SPAN[g].forEach((s, i) => out.push({ s, flip: k % 2 && g > 2 && !i, half: i && !(i === g - 1 && g % 2 === 0) })); left -= g; } return out; };
  const SHAPES = ["3/4", "1", "4/3", "4/5", "5/4", "2/3"];
  define("gallery", {
    props: { items: PHOTO(), layout: oneOf("mosaic", "masonry", "strip"), max: 0 },
    render: (c) => {
      const { items, layout, max } = c.p; const n = max && max < items.length ? max : items.length; const spans = mosaic(n); if (!n) return html`<div class="lr-surface">${empty({ icon: "images", title: "No photos yet" })}</div>`;
      return html`<div class="lr-gal" data-layout="${layout}">${items.slice(0, n).map((it, i) => html`<button type="button" class="lr-print lr-press" data-i="${i}"${attrs(layout === "mosaic" ? { "data-span": spans[i].s, "data-flip": spans[i].flip || null, "data-half": spans[i].half || null } : {})} aria-label="Open ${it.title || `photo ${i + 1}`}">${shot(it, { ar: layout === "mosaic" ? "auto" : SHAPES[(toneOf(it.title + i).length * 7 + i * 5) % 6] })}${i === n - 1 && n < items.length ? html`<span class="lr-glass lr-gal-more lr-num">+${items.length - n}</span>` : it.title && html`<span class="lr-plate lr-pic-cap lr-gal-cap" aria-hidden="true"><span class="lr-ellip">${it.title}</span></span>`}</button>`)}</div>`;
    },
    setup(c) {
      lenses(c); const box = c.$(".lr-gal"); if (!box) return; if (!far()) c.cleanup(roving(box, ".lr-print", { loop: false }));
      /* masonry keeps reading order: each print spans as many short rows as it is tall */
      const pack = () => { if (c.p.layout !== "masonry") return; const gap = parseFloat(getComputedStyle(box).columnGap); box.querySelectorAll(".lr-print").forEach((b) => { const m = b.firstElementChild; const nat = m.naturalWidth ? m.naturalHeight / m.naturalWidth : 0; const [w, h] = (m.style.getPropertyValue("--ar") || "1").split("/").map(Number); const tall = b.clientWidth * (nat || (h || 1) / w); b.style.gridRowEnd = `span ${Math.round((tall + gap) / 4)}`; }); };
      c.state.pack = pack; c.cleanup(onSize(box, pack)); c.on(box, "load", pack, true);
    },
    update(c) { lenses(c); c.state.pack?.(); },
    on: { ...torn, "click .lr-print": (e, t, c) => { const i = +t.dataset.i; c.emit("open", i); openViewer(c.p.items, i, { from: (k) => c.$(`.lr-print[data-i="${k}"]`) }); } },
  });

  define("lightbox", {
    props: { title: "", items: PHOTO() },
    render: (c) => { const { items, title } = c.p; const n = items.length; if (!n) return html`<div class="lr-surface">${empty({ icon: "images", title: title || "No photos yet" })}</div>`; return html`<button type="button" class="lr-album" data-act="open"><span class="lr-album-fan" aria-hidden="true">${items.slice(0, 3).reverse().map((it, i, a) => html`<span class="lr-album-print" style="--n:${a.length - 1 - i}">${shot(it, { ar: "4/5" })}</span>`)}</span><span class="lr-album-text"><span class="lr-title" size="lg">${title || "Album"}</span><span class="lr-num">${n}<span class="lr-sr"> photo${n === 1 ? "" : "s"}</span></span></span></button>`; },
    on: { ...torn, "click [data-act=open]": (e, t, c) => c.el.show() },
    methods: { show(c, i = 0) { if (c.p.items.length) openViewer(c.p.items, typeof i === "number" ? i : 0, { from: () => c.$(".lr-album-print:last-child"), onClose: () => c.$(".lr-album")?.focus({ preventScroll: true }) }); } },
  });

  define("carousel", {
    props: { items: PHOTO(), label: "Slides", ar: "16/9", loop: false, autoplay: 0 },
    render: (c) => {
      const { items, autoplay } = c.p; const s = c.state; const n = s.n ?? items.length; const i = s.i || 0; const it = items[i]; const wrap = c.p.loop && n > 2;
      const turn = html`${autoplay > 0 && n > 1 && ibtn(s.held ? "play" : "pause", s.held ? "Play slides" : "Pause slides", { act: "hold" })}${n > 1 && html`<div class="lr-car-dots lr-tab">${n > 8 ? html`<span class="lr-label">${i + 1} / ${n}</span>` : Array.from({ length: n }, (_, k) => html`<button type="button" class="lr-car-dot" data-i="${k}" aria-label="Slide ${k + 1}"${attrs({ "aria-current": k === i && "true" })}><i></i></button>`)}</div>${ibtn("chevron-left", "Previous slide", { act: "prev", disabled: !wrap && i === 0, cls: "lr-turn" })}${ibtn("chevron-right", "Next slide", { act: "next", disabled: !wrap && i === n - 1, cls: "lr-turn" })}`}`;
      if (!items.length && !c.has()) return html`<div class="lr-surface">${empty({ icon: "images", title: "Nothing to slide through" })}</div>`;
      return html`<div class="lr-car" role="region" aria-roledescription="carousel" aria-label="${c.p.label}" style="--ar:${c.p.ar}">${items.length ? html`<div class="lr-car-track">${items.map((x, k) => html`<div class="lr-car-slide" data-key="${k}">${shot(x, { ar: c.p.ar })}</div>`)}</div>` : c.slot("", "lr-car-track lr-car-own")}
        ${items.length ? html`<div class="lr-glass lr-car-dock"><span class="lr-car-cap">${it?.title && html`<strong class="lr-title" size="sm">${it.title}</strong>`}${it?.caption && html`<span class="lr-sub lr-clamp">${it.caption}</span>`}</span>${turn}</div>` : n > 1 && html`<div class="lr-car-below">${turn}</div>`}</div>`;
    },
    setup(c) {
      const box = c.$(".lr-car"); if (!box) return; const trk = c.$(".lr-car-track"); const s = c.state; const dir = rtl(c.el) ? -1 : 1; let pos = s.i || 0; let stop = () => {}; let from = 0; let goal = pos; let acc = 0; let hover = false; let w = 1; let wrap = false;
      const all = () => [...trk.children]; const off = (i, n) => { let d = i - pos; if (wrap) d = ((((d + n / 2) % n) + n) % n) - n / 2; return d; };
      /* pictures sit centred with a peek either side; anything else lines up from the start */
      const own = !c.p.items.length; let last = 0;
      const layout = () => { const el = all(); const n = el.length; if (!n) return; const gap = parseFloat(getComputedStyle(trk).columnGap) || 0; const W0 = trk.clientWidth; w = el[0].offsetWidth + gap; wrap = !own && c.p.loop && n > 2 && n * w > W0 + w; const room = Math.max(0, n * w - gap - W0); last = own ? Math.ceil(room / w - .05) : n - 1; const shift = own && pos > last - 1 && last ? Math.min(room, Math.max((last - 1) * w, 0) + (pos - last + 1) * (room - (last - 1) * w)) : pos * w; if (s.n !== last + 1) { s.n = last + 1; if (s.i > last) s.i = pos = last; queueMicrotask(c.refresh); } el.forEach((x, i) => { const d = off(i, n); const x0 = own ? i * w - shift : d * w; const near = own ? x0 < W0 && x0 > -w : Math.abs(x0) < (W0 + w) / 2; x.style.transform = `translateX(${x0 * dir}px)`; x.style.setProperty("--d", d * dir); x.style.visibility = near ? "" : "hidden"; x.inert = own ? !near : Math.abs(x0) > W0 / 2; }); c.$$(".lr-car-dot").forEach((b, i) => b.style.setProperty("--on", Math.max(0, 1 - Math.abs(off(i, n))))); };
      const move = (p) => { pos = p; layout(); };
      const go = (i, quiet) => { const n = all().length; if (!wrap) i = clamp(i, 0, last); acc = 0; goal = i; const now = ((Math.round(i) % n) + n) % n; stop(); stop = tween(pos, i, move, { ms: 560 }); if (now !== s.i) { s.i = now; c.refresh(); if (!quiet) { feel("select"); announce(`Slide ${now + 1} of ${last + 1}`); } c.emit("change", now); } };
      s.go = go; s.step = (d) => go(goal + d); s.to = (i) => go(Math.round(pos + off(i, all().length))); s.layout = layout; s.i ||= 0;
      const count = () => { const n = all().length; all().forEach((x, i) => { x.setAttribute("role", "group"); x.setAttribute("aria-label", `${i + 1} of ${n}${c.p.items[i]?.title ? `: ${c.p.items[i].title}` : ""}`); }); layout(); }; s.count = count; count();
      c.cleanup(drag(trk, { start: () => { stop(); from = pos; }, move: ({ dx }) => { const d = (-dx * dir) / w; const p = from + d; move(wrap ? p : p < 0 ? p * .3 : p > last ? last + (p - last) * .3 : p); }, end: ({ vx }) => { const p = pos - (vx * 240 * dir) / w; let i = Math.round(p); if (i === Math.round(from) && Math.abs(vx) > .35) i -= Math.sign(vx) * dir; go(clamp(i, Math.round(from) - 3, Math.round(from) + 3)); } }, { axis: "x", threshold: 5 }));
      c.cleanup(onSize(trk, layout)); c.on(c.el, "pointerenter", () => { hover = true; }); c.on(c.el, "pointerleave", () => { hover = false; });
      c.cleanup(loop(c.el, (dt) => { const t = c.p.autoplay; if (!(t > 0)) return; if (!hover && !s.held && !c.el.matches(":focus-within") && !trk.hasAttribute("data-dragging")) acc += dt; c.el.style.setProperty("--t", Math.min(1, acc / t)); if (acc >= t) { if (!wrap && s.i === last) go(0, true); else go(goal + 1, true); } }));
      c.cleanup(() => stop()); lenses(c);
    },
    update(c, ch) { if (ch.has("items")) c.state.count?.(); c.state.layout?.(); lenses(c); },
    on: {
      ...torn, "click [data-act=prev]": (e, t, c) => c.state.step(-1), "click [data-act=next]": (e, t, c) => c.state.step(1), "click .lr-car-dot": (e, t, c) => c.state.to(+t.dataset.i), "click [data-act=hold]": (e, t, c) => { c.state.held = !c.state.held; c.refresh(); },
      "click .lr-car-slide": (e, t, c) => c.state.to([...t.parentNode.children].indexOf(t)),
      keydown: (e, t, c) => { const d = { ArrowRight: 1, ArrowLeft: -1 }[e.key]; if (!d || far() || e.defaultPrevented || e.target.closest("input,textarea,select,[role=slider],[role=tab]")) return; e.preventDefault(); c.state.step(d * (rtl(c.el) ? -1 : 1)); },
    },
  });

  define("compare", {
    host: "lr-surface lr-media",
    props: { beforeSrc: "", afterSrc: "", beforeLabel: "Before", afterLabel: "After", kind: "city", ar: "16/10", value: 50 },
    render: (c) => { const p = c.p; const seed = p.beforeLabel + p.kind; return html`<div class="lr-cmp" style="--v:${clamp(p.value, 0, 100)}">${media(p.afterSrc, p.afterLabel, { seed, kind: p.kind, ar: p.ar })}<div class="lr-cmp-top${p.beforeSrc ? "" : " lr-sketch"}">${media(p.beforeSrc, p.beforeLabel, { seed, kind: p.kind, ar: p.ar })}</div>
      <span class="lr-glass lr-plate lr-cmp-a">${p.beforeLabel}</span><span class="lr-glass lr-plate lr-cmp-b">${p.afterLabel}</span><i class="lr-cmp-line"></i><span class="lr-glass lr-cmp-knob" tabindex="0" aria-label="Compare ${p.beforeLabel} and ${p.afterLabel}">${icon("chevrons-left")}${icon("chevrons-right")}</span></div>`; },
    setup(c) { lenses(c); const box = c.$(".lr-cmp"); const knob = c.$(".lr-cmp-knob"); const r = range(box, { get: () => c.p.value, set: (value, final) => { c.set({ value }); c.emit(final ? "change" : "input", value); }, thumb: knob, text: (v) => `${Math.round(v)}% ${c.p.beforeLabel}` }); c.cleanup(r); c.state.sync = r.sync; c.on(box, "keydown", (e) => { if (/Arrow(Up|Down)/.test(e.key) && far()) handOn(e); }, true); },
    update: (c) => c.state.sync?.(),
    on: torn,
  });

  define("zoom", {
    host: "lr-surface lr-media",
    props: { src: "", alt: "", kind: "", ar: "4/3", power: 2.5, at: "64,42" },
    render: (c) => { const p = c.p; const pic = (alt) => media(p.src, alt, { seed: p.alt, kind: p.kind, ar: p.ar }); return html`<div class="lr-loupe" tabindex="0" role="group" aria-roledescription="magnifier" aria-label="${p.alt || "Artwork"}. Arrow keys move the lens, plus and minus change its strength.">${pic(p.alt || "Artwork")}<div class="lr-lens" aria-hidden="true"><div class="lr-lens-clip"><div class="lr-lens-pic">${pic("")}</div></div><div class="lr-glass lr-lens-edge"></div></div></div>`; },
    setup(c) {
      lenses(c); const box = c.$(".lr-loupe"); const lens = c.$(".lr-lens"); const pic = c.$(".lr-lens-pic"); const rest = () => c.p.at.split(",").map((n) => clamp(+n || 50, 0, 100) / 100); let [x, y] = rest(); let k = clamp(c.p.power, 1.2, 8); let stop = () => {};
      const put = () => { const w = box.clientWidth; const h = box.clientHeight; const r = lens.offsetWidth / 2; lens.style.transform = `translate(${x * w - r}px,${y * h - r}px)`; pic.style.width = `${w * k}px`; pic.style.height = `${h * k}px`; pic.style.transform = `translate(${r - x * w * k}px,${r - y * h * k}px)`; };
      const to = (nx, ny, ms = 260) => { stop(); const a = [x, y]; nx = clamp(nx, 0, 1); ny = clamp(ny, 0, 1); stop = tween(0, 1, (t) => { x = a[0] + (nx - a[0]) * t; y = a[1] + (ny - a[1]) * t; put(); }, { ms }); };
      const at = (e, lift = 0) => { const b = box.getBoundingClientRect(); return [(e.clientX - b.left) / b.width, (e.clientY - lift - b.top) / b.height]; };
      c.on(box, "pointermove", (e) => { if (e.pointerType === "mouse") { stop(); [x, y] = at(e).map((v) => clamp(v, 0, 1)); put(); } }); c.on(box, "pointerenter", (e) => { if (e.pointerType === "mouse") to(...at(e), 160); }); c.on(box, "pointerleave", () => to(...rest(), 500));
      c.cleanup(drag(lens, { start: () => stop(), move: ({ e }) => { [x, y] = at(e, e.pointerType === "touch" ? lens.offsetWidth * .3 : 0).map((v) => clamp(v, 0, 1)); put(); } })); c.on(box, "click", (e) => to(...at(e)));
      c.on(box, "keydown", (e) => { const s = .05; const d = { ArrowLeft: [-s, 0], ArrowRight: [s, 0], ArrowUp: [0, -s], ArrowDown: [0, s] }[e.key]; const z = { "+": 1.25, "=": 1.25, "-": .8 }[e.key]; if (d && !(far() && (x + d[0] < 0 || x + d[0] > 1 || y + d[1] < 0 || y + d[1] > 1))) { e.preventDefault(); to(x + d[0], y + d[1], 140); feel("tick"); } else if (z) { e.preventDefault(); k = clamp(k * z, 1.2, 8); put(); feel("select"); } });
      c.cleanup(onSize(box, put)); put(); c.state.put = () => { k = clamp(c.p.power, 1.2, 8); [x, y] = rest(); put(); };
    },
    update: (c) => c.state.put?.(),
    on: torn,
  });

  /* ── things that play ─────────────────────────────────────────────── */
  define("video", {
    host: "lr-surface lr-media",
    props: { src: "", poster: "", title: "", ar: "16/9", captions: "", cues: list("at", "text"), loop: false },
    render: (c) => {
      const s = c.state; const p = s.p || REST; const v = c.p; const name = v.title || (v.src ? "Video" : "A day in the harbour"); const cc = v.captions || v.cues.length || !v.src;
      return html`<div class="lr-vid" tabindex="0" role="group" aria-label="${name}, video player" style="--ar:${v.ar}"${attrs({ "data-fresh": !s.begun || null, "data-playing": !p.paused || null })}>${v.src ? html`<video playsinline preload="metadata"${attrs({ src: v.src, poster: v.poster })} aria-label="${name}">${v.captions && html`<track kind="captions" src="${v.captions}" default>`}</video>` : film(name)}
        ${s.error ? html`<p class="lr-glass lr-plate lr-vid-start" role="alert">This video will not play here.</p>` : html`<button type="button" class="lr-glass lr-vid-start" data-act="toggle"${attrs({ hidden: Boolean(s.begun) })}>${icon(s.ended ? "rotate-ccw" : "play", { fill: !s.ended })}<span class="lr-title lr-ellip" size="sm"><span class="lr-sr">Play </span>${s.ended ? "Again?" : name}</span><span class="lr-tab lr-vid-len" data-len>0:00</span></button>`}
        <p class="lr-glass lr-plate lr-vid-cue" aria-live="off" hidden>-</p>
        <div class="lr-glass lr-pane lr-vid-bar">${playBtn(p, { variant: "ghost" })}<span class="lr-tab lr-label lr-vid-t" data-t>0:00</span>${seekbar()}
          <div class="lr-vid-vol">${ibtn(p.muted ? "volume-x" : "volume-2", p.muted ? "Unmute" : "Mute", { act: "mute" })}<div class="lr-seek lr-vol"><div class="lr-seek-bar"><i style="--a:0;--b:1"></i></div><span class="lr-seek-thumb" tabindex="0" aria-label="Volume"></span></div></div>
          ${cc && ibtn("captions", "Captions", { act: "cc", pressed: !s.mute })}${btn({ variant: "ghost", label: `${p.rate}×`, act: "speed", popup: "menu", aria: `Speed, ${p.rate}×`, cls: "lr-tab lr-speed" })}${v.src && document.pictureInPictureEnabled && ibtn("picture-in-picture-2", "Picture in picture", { act: "pip" })}${ibtn(s.full ? "minimize" : "maximize", s.full ? "Exit full screen" : "Full screen", { act: "full" })}</div></div>`;
    },
    setup(c) {
      const s = c.state; const box = c.$(".lr-vid"); const el = c.$("video"); let paint = () => {}; let timer = 0; let line = null;
      const p = s.p = player((type) => {
        if (type === "error") { s.error = true; s.begun = false; } if (type === "state" && !p.paused) { s.begun = true; s.ended = false; s.error = false; }
        if (type === "end") { if (c.p.loop) { p.seek(0); p.play(); return; } s.begun = false; s.ended = true; c.emit("ended"); }
        if (type !== "time") { c.refresh(); session(p, { title: c.p.title || "Video" }); if (type === "state") c.emit(p.paused ? "pause" : "play"); } tick(); if (type === "volume") sync(); wake();
      }, el);
      const cue = (text) => { const q = c.$(".lr-vid-cue"); text = s.mute || !s.begun ? "" : text; if (text === line) return; line = text; q.hidden = !text; if (text) say(q, text); };
      const tick = () => { paint(); say(c.$("[data-t]"), clock(p.t)); say(c.$("[data-len]"), clock(p.d)); if (!el) shoot(c.$(".lr-film"), s.begun || p.t ? p.t : p.d * .1, p.d); if (!el || c.p.cues.length) cue((c.p.cues.length ? c.p.cues.map((q) => [secs(q.at), q.text]) : CUES).filter((q) => q[0] <= p.t).at(-1)?.[1] || ""); };
      s.tick = tick; const wake = () => { clearTimeout(timer); box.removeAttribute("data-idle"); if (!p.paused) timer = setTimeout(() => { if (!box.querySelector(":focus-visible:not(.lr-vid)") && !box.querySelector("[aria-expanded=true]")) box.setAttribute("data-idle", ""); }, 2600); };
      p.load({ src: c.p.src, seed: "harbour", duration: LENGTH }); if (el?.textTracks[0]) { const t = el.textTracks[0]; t.mode = "hidden"; c.on(t, "cuechange", () => cue([...t.activeCues].map((q) => q.text.replace(/<[^>]+>/g, "")).join(" "))); }
      paint = wireSeek(c, p, { box: c.$(".lr-vid-bar > .lr-seek") }); const vol = c.$(".lr-vol"); const vr = range(vol, { get: () => Math.round(p.muted ? 0 : p.volume * 100), set: (v) => { p.volume = v / 100; }, step: 5, thumb: vol.querySelector(".lr-seek-thumb"), text: (v) => `${v}%` }); c.cleanup(vr); const sync = () => { vol.style.setProperty("--k", p.muted ? 0 : p.volume); vr.sync(); }; sync();
      s.screen = () => { if (document.fullscreenElement) document.exitFullscreen(); else if (c.el.requestFullscreen) c.el.requestFullscreen().catch(() => {}); else el?.webkitEnterFullscreen?.(); }; c.on(document, "fullscreenchange", () => { s.full = document.fullscreenElement === c.el; c.refresh(); });
      c.on(box, "pointermove", (e) => { if (e.pointerType === "mouse") wake(); }); c.on(box, "focusin", wake); s.wake = wake; c.cleanup(() => { clearTimeout(timer); p.stop(); delete s.p; }); lenses(c); tick();
    },
    update(c, ch) { lenses(c); c.state.tick?.(); if (ch.has("src") && c.state.p) { c.state.begun = false; c.state.error = false; c.state.p.load({ src: c.p.src, seed: "harbour", duration: LENGTH }); c.refresh(); } },
    on: {
      "click [data-act=toggle]": (e, t, c) => { e.stopPropagation(); c.state.p.toggle(); if (t.matches(".lr-vid-start")) c.$(".lr-vid").focus({ preventScroll: true }); },
      /* a mouse click plays or pauses; a finger only wakes the controls */
      "click .lr-vid": (e, t, c) => { if (e.target.closest("button,.lr-vid-bar,.lr-glass")) return; if (e.pointerType === "touch" && c.state.begun) { const idle = t.hasAttribute("data-idle"); c.state.wake(); if (!idle) t.setAttribute("data-idle", ""); } else c.state.p.toggle(); },
      "dblclick .lr-vid": (e, t, c) => { if (!e.target.closest("button,.lr-glass")) c.state.screen(); },
      "click [data-act=mute]": (e, t, c) => { c.state.p.muted = !c.state.p.muted; }, "click [data-act=cc]": (e, t, c) => { c.state.mute = !c.state.mute; c.refresh(); c.$(".lr-vid-cue").hidden ||= c.state.mute; c.state.p.seek(c.state.p.t); }, "click [data-act=speed]": (e, t, c) => speeds(t, c.state.p), "click [data-act=full]": (e, t, c) => c.state.screen(),
      "click [data-act=pip]": (e, t, c) => { if (document.pictureInPictureElement) document.exitPictureInPicture(); else c.$("video").requestPictureInPicture().catch(() => {}); },
      keydown: (e, t, c) => { const p = c.state.p; const d = rtl(c.el) ? -1 : 1; const arrows = far() && e.target !== c.$(".lr-vid") ? {} : { ArrowRight: () => p.skip(5 * d), ArrowLeft: () => p.skip(-5 * d), ...(far() ? {} : { ArrowUp: () => { p.volume = clamp(p.volume + .1, 0, 1); }, ArrowDown: () => { p.volume = clamp(p.volume - .1, 0, 1); } }) }; c.state.wake(); keys(e, c, { ...arrows, f: c.state.screen, c: () => c.$("[data-act=cc]")?.click(), Enter: e.target.matches(".lr-vid") ? p.toggle : null }); },
    },
    methods: { play: (c) => c.state.p.play(), pause: (c) => c.state.p.pause(), seek: (c, t) => c.state.p.seek(t) },
  });

  define("audio", {
    host: "lr-surface",
    props: { title: "", artist: "", src: "", duration: "", tone: "" },
    render: (c) => { const s = c.state; const p = s.p || REST; return html`<div class="lr-aud">${playBtn(p, { size: "lg", tone: c.p.tone || "accent", disabled: s.error })}<div class="lr-aud-text"><span class="lr-title lr-clamp" size="sm">${c.p.title || "Untitled"}${c.p.artist && html` <em>${c.p.artist}</em>`}</span></div><span class="lr-tab lr-sub lr-aud-t" data-t>0:00</span>
      ${s.error ? html`<p class="lr-sub lr-aud-wave" role="alert">This file will not play. It may have moved.</p>` : html`<div class="lr-seek lr-aud-wave"><svg class="lr-wave" aria-hidden="true" data-own></svg><svg class="lr-wave lr-wave-on" aria-hidden="true" data-own></svg><span class="lr-seek-thumb" tabindex="0" aria-label="Seek"></span><span class="lr-tip lr-seek-tip lr-tab" aria-hidden="true" data-own></span></div>`}</div>`; },
    setup(c) {
      const s = c.state; const box = c.$(".lr-seek"); let paint = () => {}; let loud = null; const time = () => { paint(); say(c.$("[data-t]"), clock(p.t || !p.paused ? p.t : p.d)); };
      const p = s.p = player((type) => { if (type === "error") s.error = true; if (type === "end") { p.seek(0); c.emit("ended"); } if (type !== "time") { c.refresh(); session(p, c.p); if (type === "state") { c.emit(p.paused ? "pause" : "play"); bars(); } } time(); });
      const bars = () => { const u = unit(); const w = box.clientWidth; const h = box.clientHeight; if (!w || !p.d) return; const step = 5 * u; const n = Math.max(8, Math.floor(w / step)); const top = []; for (let i = 0; i < n; i++) { const k = i / n; top.push(loud ? Math.max(...loud.slice(Math.floor(k * loud.length), Math.max(Math.floor(k * loud.length) + 1, Math.floor(((i + 1) / n) * loud.length)))) : level(c.p.title || "Untitled", k * p.d, p.d)); } const d = top.map((v, i) => { const y = Math.max(.5, (v * (h - 4 * u)) / 2); return `M${((i + .5) * w) / n} ${h / 2 - y}v${y * 2}`; }).join(""); c.$$(".lr-wave").forEach((g) => { g.innerHTML = `<path d="${d}"/>`; }); };
      const load = () => { s.error = false; p.load({ src: c.p.src, seed: c.p.title || "Untitled", duration: secs(c.p.duration) }); loud = null; if (c.p.src) onSeen(c.el, async () => { const src = c.p.src; const q = await peaks(src); if (q && src === c.p.src) { loud = q; bars(); } }); bars(); time(); };
      s.time = time; s.load = load; load(); paint = wireSeek(c, p); c.cleanup(onSize(box, bars)); c.cleanup(() => { p.stop(); delete s.p; });
    },
    update: (c, ch) => { if (ch.has("src") || ch.has("title") || ch.has("duration")) c.state.load?.(); c.state.time?.(); },
    on: { "click [data-act=toggle]": (e, t, c) => c.state.p.toggle(), keydown: (e, t, c) => keys(e, c) },
    methods: { play: (c) => c.state.p.play(), pause: (c) => c.state.p.pause() },
  });

  define("playlist", {
    host: "lr-surface",
    props: { title: "", items: list("title", "artist", "duration", "src", "cover"), value: 0 },
    render: (c) => {
      const s = c.state; const p = s.p || REST; const { items } = c.p; const i = clamp(Math.round(c.p.value), 0, Math.max(0, items.length - 1)); const now = items[i]; if (!now) return empty({ icon: "music", title: c.p.title || "Nothing queued", text: "It is very quiet in here." }); const cover = (x, ar = "1") => media(x.cover, "", { seed: `${x.title}${x.artist}`, ar });
      return html`<div class="lr-pl"${attrs({ "data-playing": !p.paused || null })}><div class="lr-pl-art" aria-hidden="true"><div class="lr-pl-disc"><span>${cover(now)}</span></div><div class="lr-pl-sleeve">${cover(now)}</div></div>
        <div class="lr-pl-now"><div><h3 class="lr-title lr-clamp" size="lg">${now.title || "Untitled"}</h3><p class="lr-sub lr-ellip">${now.artist}</p></div><div class="lr-pl-seek"><span class="lr-tab lr-meta" data-t>0:00</span>${seekbar()}<span class="lr-tab lr-meta" data-len>0:00</span></div>
          <div class="lr-pl-keys">${ibtn("shuffle", "Shuffle", { act: "shuffle", pressed: Boolean(s.shuffle) })}${ibtn("skip-back", "Previous track", { act: "prev", cls: "lr-turn" })}${playBtn(p, { size: "lg", tone: "accent" })}${ibtn("skip-forward", "Next track", { act: "next", cls: "lr-turn" })}${ibtn(s.repeat === "one" ? "repeat-1" : "repeat", `Repeat: ${s.repeat || "off"}`, { act: "repeat", pressed: Boolean(s.repeat) })}</div></div>
        <ol class="lr-pl-list" role="list" tabindex="0" aria-label="${c.p.title || "Queue"}">${items.map((x, k) => html`<li><button type="button" class="lr-option" data-i="${k}"${attrs({ "aria-current": k === i && "true" })}><span class="lr-pl-n lr-tab" aria-hidden="true">${k === i ? html`<i class="lr-eq"><i></i><i></i><i></i></i>` : k + 1}</span><span class="lr-pl-name"><span class="lr-label lr-ellip">${x.title || "Untitled"}</span>${x.artist && html`<span class="lr-meta lr-ellip">${x.artist}</span>`}</span><span class="lr-tab lr-meta">${x.duration}</span></button></li>`)}</ol></div>`;
    },
    setup(c) {
      const s = c.state; if (!c.p.items.length) return; let paint = () => {}; const order = []; const time = () => { paint(); say(c.$("[data-t]"), clock(p.t)); say(c.$("[data-len]"), clock(p.d)); };
      const step = (d, auto) => { const n = c.p.items.length; const i = c.p.value; if (auto && s.repeat === "one") return pick(i, true); if (d < 0 && p.t > 3) return p.seek(0); let j = i + d; if (s.shuffle && n > 1) { if (d < 0 && order.length) j = order.pop(); else { order.push(i); do j = Math.floor(Math.random() * n); while (j === i); } } if (auto && j >= n && s.repeat !== "all") { p.seek(0); c.refresh(); return; } pick((j + n) % n, auto || !p.paused); };
      const pick = (i, play) => { const same = i === c.p.value; c.set({ value: i }); load(); if (play) p.play(); c.refresh(); time(); if (!same) { const u = c.$(".lr-pl-sleeve"); animate(u, [{ transform: "translateY(.5rem) rotate(-3deg)", opacity: .2 }, { transform: "none", opacity: 1 }], { bounce: .4, ms: 480 }); c.emit("change", i); } };
      const p = s.p = player((type) => { if (type === "end") return step(1, true); if (type === "error") { toast({ text: `${c.p.items[c.p.value].title} will not play`, tone: "bad" }); } if (type !== "time") { c.refresh(); session(p, c.p.items[c.p.value], { prev: () => step(-1), next: () => step(1) }); if (type === "state") c.emit(p.paused ? "pause" : "play"); } time(); });
      const load = () => { const x = c.p.items[c.p.value] || c.p.items[0]; p.load({ src: x.src, seed: x.title, duration: secs(x.duration) }); }; Object.assign(s, { step, pick, load, time }); load(); paint = wireSeek(c, p); time(); c.cleanup(() => { p.stop(); delete s.p; });
      if (!far()) c.cleanup(roving(c.$(".lr-pl-list"), ".lr-option", { axis: "y", loop: false, current: "[aria-current]" })); c.refresh();
    },
    update: (c) => c.state.time?.(),
    on: {
      "click [data-act=toggle]": (e, t, c) => c.state.p.toggle(), "click [data-act=next]": (e, t, c) => c.state.step(1), "click [data-act=prev]": (e, t, c) => c.state.step(-1), "click [data-act=shuffle]": (e, t, c) => { c.state.shuffle = !c.state.shuffle; c.refresh(); }, "click [data-act=repeat]": (e, t, c) => { c.state.repeat = { undefined: "all", all: "one" }[c.state.repeat]; c.refresh(); },
      "click .lr-option": (e, t, c) => { const i = +t.dataset.i; if (i === c.p.value) c.state.p.toggle(); else c.state.pick(i, true); }, keydown: (e, t, c) => { if (c.state.p) keys(e, c, { n: () => c.state.step(1), b: () => c.state.step(-1) }); },
    },
  });

  define("podcast", {
    host: "lr-surface",
    props: { title: "", show: "", duration: "", src: "", chapters: list("at", "title"), tone: "plum" },
    render: (c) => {
      const s = c.state; const p = s.p || REST; const v = c.p; const total = secs(v.duration) || p.d || 1; const ch = v.chapters.map((x) => ({ ...x, s: secs(x.at) })); const marks = ch.length > 1 ? ch.map((x, i) => ({ a: clamp(x.s / total, 0, 1), b: clamp((ch[i + 1]?.s ?? total) / total, 0, 1) })) : undefined; const at = s.ch ?? 0;
      return html`<div class="lr-pod"><div class="lr-pod-main"><h3 class="lr-pod-title">${v.title || "Untitled episode"}${v.show && html` <em>${v.show}</em>`}</h3>
        <div class="lr-pod-play"><div class="lr-pod-seek"><span class="lr-tab lr-sub" data-t>0:00</span>${seekbar(marks)}<span class="lr-tab lr-sub" data-left>0:00</span></div><div class="lr-pod-keys">${ibtn("rotate-ccw", "Back 15 seconds", { act: "back", size: "lg", cls: "lr-skip15" })}${playBtn(p, { size: "lg", tone: "ink" })}${ibtn("rotate-cw", "Forward 30 seconds", { act: "fwd", size: "lg", cls: "lr-skip30" })}${btn({ variant: "ghost", label: `${p.rate}×`, act: "speed", popup: "menu", aria: `Speed, ${p.rate}×`, cls: "lr-tab lr-speed" })}</div></div></div>
        ${ch.length > 0 && html`<ol class="lr-pod-list" role="list">${ch.map((x, i) => html`<li><button type="button" class="lr-pod-ch" data-i="${i}"${attrs({ "aria-current": i === at && "true" })}><em class="lr-pod-n" aria-hidden="true">${String(i + 1).padStart(2, "0")}</em><span class="lr-label">${x.title}</span><span class="lr-tab lr-meta">${x.at}</span></button></li>`)}</ol>`}</div>`;
    },
    setup(c) {
      const s = c.state; c.el.setAttribute("fill", "solid"); if (!c.el.hasAttribute("tone")) c.el.setAttribute("tone", c.p.tone); let paint = () => {}; const chap = (t) => { let k = 0; c.p.chapters.forEach((x, i) => { if (secs(x.at) <= t + .01) k = i; }); return k; }; s.ch = 0;
      const time = () => { paint(); say(c.$("[data-t]"), clock(p.t)); say(c.$("[data-left]"), `-${clock(p.d - p.t)}`); const k = chap(p.t); if (k !== s.ch) { s.ch = k; c.refresh(); c.emit("chapter", k); } };
      const p = s.p = player((type) => { if (type === "error") toast({ text: "This episode will not play", tone: "bad" }); if (type !== "time") { c.refresh(); session(p, { title: c.p.title, artist: c.p.show }); if (type === "state") c.emit(p.paused ? "pause" : "play"); } time(); });
      const load = () => p.load({ src: c.p.src, seed: c.p.title, duration: secs(c.p.duration) || 1800 }); s.time = time; s.load = () => { load(); time(); }; load(); paint = wireSeek(c, p, { name: (t) => c.p.chapters[chap(t)]?.title || "" }); time(); c.cleanup(() => { p.stop(); delete s.p; });
    },
    update: (c, ch) => { if (ch.has("src") || ch.has("title") || ch.has("duration")) c.state.load?.(); c.state.time?.(); },
    on: { "click [data-act=toggle]": (e, t, c) => c.state.p.toggle(), "click [data-act=back]": (e, t, c) => c.state.p.skip(-15), "click [data-act=fwd]": (e, t, c) => c.state.p.skip(30), "click [data-act=speed]": (e, t, c) => speeds(t, c.state.p), "click .lr-pod-ch": (e, t, c) => { c.state.p.seek(secs(c.p.chapters[t.dataset.i].at)); c.state.p.play(); }, keydown: (e, t, c) => keys(e, c) },
  });

  /* ── stories ──────────────────────────────────────────────────────── */
  const SLIDE = 5;
  function openStories(c, who) {
    const people = c.p.items.map((x) => { const srcs = x.srcs ? x.srcs.split(",").map((q) => q.trim()) : []; const caps = x.slides.split("/").map((q) => q.trim()); return { ...x, all: Array.from({ length: Math.max(caps.length, srcs.length) }, (_, i) => ({ cap: caps[i] || "", src: srcs[i] || "" })) }; });
    const dlg = document.createElement("dialog"); dlg.className = "lr-viewer lr-story"; document.body.append(dlg); let w = who; let i = 0; let t = 0; let held = false; let pinned = false; const offs = []; const dir = rtl(c.el) ? -1 : 1;
    dlg.innerHTML = String(html`${pane(ibtn("chevron-left", "Previous", { act: "prev", size: "lg" }), "lr-vw-prev lr-turn")}${pane(ibtn("chevron-right", "Next", { act: "next", size: "lg" }), "lr-vw-next lr-turn")}<div class="lr-story-frame" tabindex="0" autofocus role="group"><div class="lr-story-pic"></div><div class="lr-story-top"><div class="lr-story-segs" aria-hidden="true"></div><div class="lr-glass lr-pane lr-story-who"></div></div><p class="lr-glass lr-plate lr-story-cap" aria-live="polite"></p></div>`);
    const $ = (q) => dlg.querySelector(q); const frame = $(".lr-story-frame"); const hold = () => `${ibtn(pinned ? "play" : "pause", pinned ? "Play" : "Pause", { act: "pin", size: "sm" })}${ibtn("x", "Close", { act: "close", size: "sm" })}`;
    const show = (fresh) => { const x = people[w]; const q = x.all[i]; t = 0; dlg.setAttribute("aria-label", `${x.name}'s story`); frame.setAttribute("aria-label", `${i + 1} of ${x.all.length}`); $(".lr-story-pic").innerHTML = String(media(q.src, q.cap || x.name, { seed: q.cap + x.name, ar: "auto" })); $(".lr-story-pic img")?.addEventListener("error", (e) => mend(e.target)); $(".lr-story-segs").innerHTML = x.all.map((_, k) => `<i style="--p:${k < i ? 1 : 0}"></i>`).join(""); if (fresh) $(".lr-story-who").innerHTML = String(html`${avatar(x.name, { src: x.avatar, size: "sm", deco: true })}<span class="lr-label lr-ellip">${x.name || "Someone"}</span>${x.time && html`<span class="lr-meta">${x.time}</span>`}${raw(hold())}`); const cap = $(".lr-story-cap"); cap.hidden = !q.cap; cap.textContent = q.cap; $("[data-act=prev]").disabled = !w && !i; };
    const turn = (d) => { const was = w; i += d; if (i >= people[w].all.length) { mark(w); w++; i = 0; } else if (i < 0) { if (w) { w--; i = people[w].all.length - 1; } else i = 0; } if (w >= people.length) { w = was; i = people[w].all.length - 1; shut(); return; } show(w !== was); if (w !== was) animate(frame, [{ transform: `perspective(60rem) translateX(${d * dir * 30}%) rotateY(${d * dir * 24}deg)`, opacity: .3 }, { transform: "none", opacity: 1 }], { bounce: .1, ms: 420 }); feel("tick"); };
    const mark = (k) => { (c.state.seen ||= new Set()).add(k); c.refresh(); c.emit("seen", people[k].name); }; const shut = () => dlg.__close?.();
    dlg.addEventListener("click", (e) => { const a = e.target.closest("button")?.dataset.act; if (a === "close") shut(); else if (a === "prev") turn(-1); else if (a === "next") turn(1); else if (a === "pin") { pinned = !pinned; const old = e.target.closest("button"); const tpl = document.createElement("template"); tpl.innerHTML = hold(); old.replaceWith(tpl.content.firstElementChild); $("[data-act=pin]").focus(); } else if (e.target === dlg) shut(); });
    let downAt = 0; frame.addEventListener("pointerdown", () => { held = true; downAt = performance.now(); }); for (const k of ["pointerup", "pointercancel"]) frame.addEventListener(k, () => { held = false; });
    frame.addEventListener("click", (e) => { if (e.target.closest("button") || performance.now() - downAt > 350) return; const r = frame.getBoundingClientRect(); turn(((e.clientX - r.left) / r.width < .33) === (dir > 0) ? -1 : 1); });
    offs.push(drag(frame, { start: (e) => !e.target.closest("button"), move: ({ dx, dy }) => { frame.style.transform = Math.abs(dy) > Math.abs(dx) ? `translateY(${Math.max(0, dy)}px) scale(${1 - Math.min(.2, Math.max(0, dy) / 1600)})` : `translateX(${dx * .6}px) rotate(${dx * .01}deg)`; }, end: ({ dx, dy }) => { held = false; const was = frame.style.transform; frame.style.transform = ""; if (dy > 110 * unit() && dy > Math.abs(dx)) { shut(); return; } const d = Math.abs(dx) > 70 * unit() ? -Math.sign(dx) * dir : 0; if (d > 0 && w < people.length - 1) { mark(w); w++; i = 0; show(true); } else if (d < 0 && w) { w--; i = 0; show(true); } animate(frame, [{ transform: was }, { transform: "none" }], { ms: 320 }); } }, { threshold: 8 }));
    dlg.addEventListener("keydown", (e) => { if (far() && e.target !== frame) return; const k = { ArrowRight: () => turn(dir), ArrowLeft: () => turn(-dir), " ": e.target === frame && (() => $("[data-act=pin]").click()) }[e.key]; if (k) { e.preventDefault(); k(); } });
    show(true); openModal(dlg, { onClose: () => { offs.forEach((f) => f()); if (i === people[w].all.length - 1) mark(w); dlg.remove(); c.$(`[data-i="${w}"]`)?.focus({ preventScroll: true }); } }); dlg.querySelectorAll(".lr-glass").forEach((el) => offs.push(glass(el))); frame.focus({ preventScroll: true });
    offs.push(loop(frame, (dt) => { if (held || pinned || document.hidden) return; t += dt; $(".lr-story-segs").children[i]?.style.setProperty("--p", Math.min(1, t / SLIDE)); if (t >= SLIDE) turn(1); }));
  }
  define("stories", {
    props: { items: list("name", "slides", "time", "srcs", "avatar") },
    render: (c) => { const { items } = c.p; if (!items.length) return html`<div class="lr-surface">${empty({ icon: "camera", title: "No stories today" })}</div>`; const ringOf = (n) => { const g = n > 1 ? 4 : 0; return `${100 / n - g} ${g}`; }; return html`<div class="lr-st lr-scroll">${items.map((x, i) => { const n = Math.max(x.slides.split("/").length, x.srcs ? x.srcs.split(",").length : 0); const seen = c.state.seen?.has(i); return html`<button type="button" class="lr-st-one" data-i="${i}"${attrs({ "data-seen": seen || null })}><span class="lr-st-ring"><svg class="lr-st-svg" viewBox="0 0 100 100" aria-hidden="true"><circle cx="50" cy="50" r="46" pathLength="100" stroke-dasharray="${ringOf(n)}" stroke-dashoffset="${n > 1 ? -2 : 0}"/></svg>${x.avatar || x.srcs ? avatar(x.name, { src: x.avatar || x.srcs.split(",")[0].trim(), deco: true }) : avatar(x.name, { deco: true })}</span><span class="lr-st-name lr-ellip">${(x.name || "Someone").split(" ")[0]}</span><span class="lr-sr">, ${n} ${n === 1 ? "story" : "stories"}${seen ? ", seen" : ""}</span></button>`; })}</div>`; },
    setup: (c) => { const box = c.$(".lr-st"); if (box && !far()) c.cleanup(roving(box, ".lr-st-one", { axis: "x", loop: false })); },
    on: { "click .lr-st-one": (e, t, c) => openStories(c, +t.dataset.i) },
  });

  /* ── map ──────────────────────────────────────────────────────────── */
  const MODE = { walk: [80, "footprints", "walk"], bike: [250, "bike", "ride"], drive: [420, "car", "drive"] };
  define("map", {
    host: "lr-surface lr-media",
    props: { seed: "lrdl", pins: list("label", "x", "y", "icon", "tone", "note"), route: oneOf("", "walk", "bike", "drive"), label: "Map" },
    render: (c) => {
      const s = c.state; const key = JSON.stringify([c.p.seed, c.p.pins, c.p.route]); if (s.key !== key) { s.key = key; const m = s.city = city(c.p.seed); const on = c.p.route && c.p.pins.length > 1; s.pins = c.p.pins.map((q) => { const at = [(clamp(+q.x || 50, 2, 98) / 100) * W, (clamp(+q.y || 50, 4, 98) / 100) * H]; const n = m.corner(...at); return { ...q, n, at: on ? m.node[n] : at }; }); s.path = []; s.length = 0; if (on) s.pins.slice(1).forEach((q, i) => { const r = m.walk(s.pins[i].n, q.n); s.length += r.length; s.path.push(...(i ? r.ids.slice(1) : r.ids)); }); }
      const [pace, ic, verb] = MODE[c.p.route] || []; const km = (s.length * 2) / 1000;
      return html`<div class="lr-map" tabindex="0" role="application" aria-roledescription="map" aria-label="${c.p.label}. Arrow keys pan, plus and minus zoom.">${draw(s.city, s.path, c.id("m"))}<div class="lr-map-pins">${s.pins.map((q, i) => html`<button type="button" class="lr-me-pin" data-i="${i}" tone="${q.tone || "accent"}" aria-label="${q.label || `Pin ${i + 1}`}" aria-expanded="false"><span class="lr-pin-head">${icon(q.icon || "map-pin")}</span>${q.label && s.pins.length < 9 && html`<span class="lr-pin-name" aria-hidden="true">${q.label}</span>`}</button>`)}</div></div>
        ${pane(html`${ibtn("plus", "Zoom in", { act: "in" })}${ibtn("minus", "Zoom out", { act: "out" })}${ibtn("crosshair", "Show everything", { act: "fit" })}`, "lr-map-keys")}
        ${s.length > 0 && html`<p class="lr-glass lr-plate lr-map-trip">${icon(ic)}<strong class="lr-num">${Math.max(1, Math.round((s.length * 2) / pace))}</strong><span>min <span class="lr-map-far">${verb}, ${km < 1 ? `${Math.round(km * 100) * 10} m` : `${km.toFixed(1)} km`}</span></span></p>`}`;
    },
    setup(c) {
      lenses(c); const s = c.state; const box = c.$(".lr-map"); let pz = null; let panel = null; let size = "";
      const least = () => Math.max(box.clientWidth / (W + SIDE * 2), box.clientHeight / H);
      const apply = (q) => { const svg = c.$(".lr-map-svg"); const u = unit(); svg.firstElementChild.setAttribute("transform", `translate(${q.x.toFixed(1)} ${q.y.toFixed(1)}) scale(${q.k.toFixed(4)})`); svg.style.setProperty("--k", q.k / u); svg.dataset.lod = q.k / u > 1.7 ? 2 : q.k / u > .62 ? 1 : 0; c.$$(".lr-me-pin").forEach((b, i) => { const p = s.pins[i]; const x = p.at[0] * q.k + q.x; const y = p.at[1] * q.k + q.y; b.style.transform = `translate(${x}px,${y}px)`; b.style.visibility = x < -20 || y < -4 || x > box.clientWidth + 20 || y > box.clientHeight + 60 ? "hidden" : ""; }); };
      const all = () => { const u = unit(); const w = box.clientWidth; const h = box.clientHeight; if (!s.pins.length) return { k: least() * 1.15, x: (w - W * least() * 1.15) / 2, y: (h - H * least() * 1.15) / 2 }; const xs = s.pins.map((p) => p.at[0]).concat(s.path.map((n) => s.city.node[n][0])); const ys = s.pins.map((p) => p.at[1]).concat(s.path.map((n) => s.city.node[n][1])); const x0 = Math.min(...xs); const x1 = Math.max(...xs); const y0 = Math.min(...ys); const y1 = Math.max(...ys); const px = Math.min(64 * u, w * .2); const top = Math.min(64 * u, h * .3); const low = Math.min(98 * u, h * .3); const k = clamp(Math.min((w - px * 2) / (x1 - x0 + 1), (h - top - low) / (y1 - y0 + 1)), least(), 1.5 * u); return { k, x: w / 2 - 12 * u - ((x0 + x1) / 2) * k, y: top + (h - top - low) / 2 - ((y0 + y1) / 2) * k }; };
      pz = panzoom(box, { min: least, max: 5 * unit(), origin: () => box.getBoundingClientRect(), limit: (q) => { const k = Math.max(q.k, least()); return { k, x: clamp(q.x, box.clientWidth - (W + SIDE) * k, SIDE * k), y: clamp(q.y, box.clientHeight - H * k, 0) }; }, apply, wheel: () => box.hasAttribute("data-live") }); c.cleanup(pz.stop);
      const reset = () => { const k = `${box.clientWidth}|${box.clientHeight}|${s.key}`; if (k !== size && box.clientWidth) { size = k; pz.put(all()); } else pz.put({}); }; s.reset = reset; s.pz = pz; s.fit = () => pz.to(all()); c.cleanup(onSize(box, reset)); reset();
      /* the page keeps its scroll until the map has been clicked */
      c.on(box, "pointerdown", () => box.setAttribute("data-live", "")); c.on(document, "pointerdown", (e) => { if (!c.el.contains(e.target)) box.removeAttribute("data-live"); });
      c.on(box, "keydown", (e) => { const live = box.hasAttribute("data-live"); if (e.key === "Escape" && live) box.removeAttribute("data-live"); if (e.target === box && e.key === "Enter") box.setAttribute("data-live", ""); if (far() && !live) return; const q = 90 * unit(); const d = { ArrowLeft: [q, 0], ArrowRight: [-q, 0], ArrowUp: [0, q], ArrowDown: [0, -q] }[e.key]; if (d && e.target === box) { e.preventDefault(); pz.to({ x: pz.s.x + d[0], y: pz.s.y + d[1] }, 220); } const z = { "+": 1.5, "=": 1.5, "-": 1 / 1.5 }[e.key]; if (z) { e.preventDefault(); pz.zoom(z); } if (e.key === "0") s.fit(); });
      s.open = (b) => { const q = s.pins[b.dataset.i]; if (panel) { closePanel(panel); panel = null; } if (!q.note) return; const el = panel = document.createElement("div"); el.className = "lr-map-pop"; el.setAttribute("role", "dialog"); el.setAttribute("aria-label", q.label); el.tabIndex = -1; el.innerHTML = String(html`<strong class="lr-title" size="sm">${q.label}</strong><p class="lr-sub">${q.note}</p>`); document.body.append(el); openPanel(el, b, { side: "top", align: "center", focus: el, onClose: () => { if (panel === el) panel = null; setTimeout(() => el.remove()); } }); };
      c.cleanup(() => panel && closePanel(panel)); if (s.path.length && !still()) onSeen(c.el, () => c.$(".lr-map-route")?.animate([{ strokeDashoffset: 1 }, { strokeDashoffset: 0 }], { duration: 1400, easing: "ease-in-out" }));
    },
    update(c) { lenses(c); c.state.reset?.(); },
    on: { "click [data-act=in]": (e, t, c) => c.state.pz.zoom(1.7), "click [data-act=out]": (e, t, c) => c.state.pz.zoom(1 / 1.7), "click [data-act=fit]": (e, t, c) => c.state.fit(), "click .lr-me-pin": (e, t, c) => { c.emit("pick", c.p.pins[t.dataset.i]); c.state.open(t); } },
  });

  /* ── files and codes ──────────────────────────────────────────────── */
  const TYPES = [["bad", "pdf"], ["sky", "doc docx txt md rtf pages"], ["mint", "xls xlsx csv numbers"], ["rust", "ppt pptx key"], ["pink", "png jpg jpeg gif webp svg avif heic psd fig"], ["plum", "mp4 mov webm mkv mp3 wav flac m4a aac"], ["sun", "zip rar 7z tar gz dmg"], ["teal", "js ts css html json py go rs sql sh"]];
  const extOf = (n) => (/\.([a-z0-9]{1,5})$/i.exec(n)?.[1] || "").toLowerCase(); const picture = (x) => x.src && /^(png|jpe?g|gif|webp|svg|avif)$/.test(extOf(x.name));
  const sheet = (x) => { const e = extOf(x.name); return picture(x) ? html`<span class="lr-file-doc lr-file-pic">${media(x.src, "", { ar: "auto" })}</span>` : html`<span class="lr-file-doc" aria-hidden="true" tone="${TYPES.find(([, l]) => l.split(" ").includes(e))?.[0] || "ink"}"><svg class="lr-file-svg" viewBox="0 0 44 54"><path class="lr-file-page" d="M10 1.500H28L42.500 16V44a8.500 8.500 0 0 1-8.500 8.500H10A8.500 8.500 0 0 1 1.500 44V10A8.500 8.500 0 0 1 10 1.500Z"/><path class="lr-file-fold" d="M28 1.500V10a6 6 0 0 0 6 6h8.500Z"/></svg>${e ? html`<b>${e}</b>` : icon("file")}</span>`; };
  define("file", {
    host: "lr-surface",
    props: { name: "", size: "", src: "", progress: "", items: list("name", "size", "src", "progress") },
    render: (c) => {
      const all = c.p.items.length ? c.p.items : c.p.name ? [c.p] : []; if (!all.length) return empty({ icon: "file", title: "No files" }); const size = (v) => (v !== "" && !Number.isNaN(+v) ? bytes(v) : v);
      return html`<div class="lr-me-files">${all.map((x, i) => { const busy = x.progress !== "" && +x.progress < 100; const pct = Math.round(clamp(+x.progress || 0, 0, 100)); const e = extOf(x.name); const cut = e ? Math.max(0, x.name.length - e.length - 4) : x.name.length;
        return html`<div class="lr-me-file" data-key="${x.name}${i}">${sheet(x)}<div class="lr-file-text">${x.src && !busy ? html`<button type="button" class="lr-label lr-file-name" data-act="view" data-i="${i}" aria-label="Preview ${x.name}"><span class="lr-ellip">${x.name.slice(0, cut)}</span><span>${x.name.slice(cut)}</span></button>` : html`<span class="lr-label lr-file-name"><span class="lr-ellip">${x.name.slice(0, cut)}</span><span>${x.name.slice(cut)}</span></span>`}${busy ? track(pct, { size: "sm", tone: "mint", label: `Uploading ${x.name}` }) : x.size !== "" && html`<span class="lr-meta lr-tab">${size(x.size)}</span>`}</div>${busy ? html`<span class="lr-label lr-tab">${pct}%</span>${ibtn("x", `Cancel ${x.name}`, { act: "cancel", i })}` : btn({ variant: "ghost", icon: "download", aria: `Download ${x.name}`, act: "save", i })}</div>`; })}</div>`;
    },
    on: {
      ...torn, "click [data-act=cancel]": (e, t, c) => c.emit("cancel", { name: pickFile(c, t).name, index: +t.dataset.i }), "click [data-act=save]": (e, t, c) => { const x = pickFile(c, t); if (c.emit("download", { name: x.name, index: +t.dataset.i }) && x.src) { const a = Object.assign(document.createElement("a"), { href: x.src, download: x.name }); a.click(); feel("success"); } },
      "click [data-act=view]": (e, t, c) => { const x = pickFile(c, t); if (!picture(x)) { window.open(x.src, "_blank", "noopener"); return; } const pics = (c.p.items.length ? c.p.items : [c.p]).filter(picture); const k = pics.indexOf(x); openViewer(pics.map((q) => ({ title: q.name, src: q.src })), k, { from: (n) => c.$$(".lr-file-pic")[n] }); },
    },
  });
  const pickFile = (c, t) => (c.p.items.length ? c.p.items[t.dataset.i] : c.p);

  /* modules melt into their neighbours; corners round only where nothing touches */
  const melt = (q, hole) => { const s = q.size; const on = (x, y) => q.at(x, y) && !q.eye(x, y) && !(hole && Math.abs(x + .5 - s / 2) < hole && Math.abs(y + .5 - s / 2) < hole); let d = ""; for (let y = 0; y < s; y++) for (let x = 0; x < s; x++) { if (!on(x, y)) continue; const [n, e, b, w] = [on(x, y - 1), on(x + 1, y), on(x, y + 1), on(x - 1, y)]; const c = (free, dx, dy) => (free ? `a.46 .46 0 0 1 ${dx} ${dy}` : `l${dx || 0} 0l0 ${dy || 0}`); const k = (a, z) => !a && !z; d += `M${x + .46} ${y}h.08${k(n, e) ? c(1, .46, .46) : "h.46v.46"}v.08${k(e, b) ? c(1, -.46, .46) : "v.46h-.46"}h-.08${k(b, w) ? c(1, -.46, -.46) : "h-.46v-.46"}v-.08${k(w, n) ? c(1, .46, -.46) : "v-.46h.46"}Z`; } return d; };
  const code = (value, ic) => { const q = qr(value, ic ? "H" : "M"); if (!q) return null; const s = q.size; const hole = ic ? Math.max(2.5, Math.round(s * .11) + .5) : 0; const eyes = [[0, 0], [s - 7, 0], [0, s - 7]].map(([x, y]) => `<rect x="${x + .5}" y="${y + .5}" width="6" height="6" rx="2" fill="none" stroke="var(--art-ink)"/><rect x="${x + 2}" y="${y + 2}" width="3" height="3" rx="1.1" fill="var(--art-ink)"/>`).join(""); const k = hole * 2 - 1; return `<svg xmlns="http://www.w3.org/2000/svg" class="lr-qr-svg" role="img" aria-label="QR code" viewBox="-4 -4 ${s + 8} ${s + 8}"><rect x="-4" y="-4" width="${s + 8}" height="${s + 8}" fill="var(--art-paper)"/><path d="${melt(q, hole)}" fill="var(--art-ink)"/>${eyes}${ic ? `<svg x="${(s - k) / 2}" y="${(s - k) / 2}" width="${k}" height="${k}" viewBox="0 0 24 24" fill="none" stroke="var(--art-ink)" stroke-width="2.600" stroke-linecap="round" stroke-linejoin="round">${String(icon(ic)).replace(/^<svg[^>]*>|<\/svg>$/g, "")}</svg>` : ""}</svg>`; };
  define("qr", {
    host: "lr-surface",
    props: { value: "", title: "", text: "", icon: "", wifi: "", tone: "sun" },
    render: (c) => { const p = c.p; const esc = (v) => v.replace(/([\\;,:"])/g, "\\$1"); const [ssid, pass] = p.wifi.split("|"); const value = c.state.value = ssid ? `WIFI:T:${pass ? "WPA" : "nopass"};S:${esc(ssid)};${pass ? `P:${esc(pass)};` : ""};` : p.value || location.href; const svg = code(value, p.icon || (ssid && "wifi")); return html`<div class="lr-qr"><div class="lr-qr-plate">${svg ? raw(svg) : html`<p class="lr-sub">That is more than one code can hold.</p>`}</div><div class="lr-qr-text"><h3 class="lr-title" size="lg">${p.title || (ssid ? ssid : "Scan me")}</h3><p class="lr-sub">${p.text || (ssid ? pass : value.replace(/^https?:\/\//, ""))}</p><div class="lr-cluster">${btn({ label: "Save", icon: "download", act: "save" })}${ibtn("copy", "Copy", { act: "copy" })}</div></div></div>`; },
    setup: (c) => { c.el.setAttribute("fill", "solid"); if (!c.el.hasAttribute("tone")) c.el.setAttribute("tone", c.p.tone); },
    on: {
      "click [data-act=copy]": async (e, t, c) => { if (await copy(c.p.wifi ? c.p.wifi.split("|")[1] || c.p.wifi : c.state.value)) toast({ text: c.p.wifi ? "Password copied" : "Link copied", tone: "mint", ms: 1800 }); },
      "click [data-act=save]": async (e, t, c) => { const cs = getComputedStyle(c.el); const svg = c.$(".lr-qr-svg")?.outerHTML.replace(/var\((--[\w-]+)\)/g, (_, v) => cs.getPropertyValue(v).trim()); if (!svg) return; const img = new Image(); img.src = `data:image/svg+xml,${encodeURIComponent(svg.replace("<svg ", '<svg width="1200" height="1200" '))}`; await img.decode(); const cv = Object.assign(document.createElement("canvas"), { width: 1200, height: 1200 }); cv.getContext("2d").drawImage(img, 0, 0, 1200, 1200); const a = Object.assign(document.createElement("a"), { href: cv.toDataURL("image/png"), download: `${(c.p.title || "qr-code").toLowerCase().replace(/\W+/g, "-")}.png` }); a.click(); c.emit("save"); feel("success"); },
    },
  });
};
