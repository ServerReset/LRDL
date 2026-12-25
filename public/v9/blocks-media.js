/* LRDL v9 - Audio, Video, Image & SVG Media Studio
   Registers four interactive one-line studio blocks via register() and wires
   them via DS.addWirer(). Zero external dependencies. */

import { register } from "./blocks.js";
import { DS } from "./runtime.js";
import { esc, clsx, num, list, safeHref } from "./helpers.js";
import { pack as pack3d } from "./blocks-3d.js";

/* ── shared utilities ───────────────────────────────────────────────── */

const fmtTime = (sec) => {
  const s = Math.max(0, Number.isFinite(sec) ? sec : 0);
  const m = Math.floor(s / 60);
  const r = Math.floor(s % 60);
  return `${m}:${String(r).padStart(2, "0")}`;
};

const parseChapters = (raw) => {
  if (!raw) return [];
  return String(raw)
    .split(/[,;|]/)
    .map((entry) => entry.trim())
    .filter(Boolean)
    .map((entry) => {
      const parts = entry.split(":");
      if (parts.length >= 3 && /^\d+$/.test(parts[0].trim()) && /^\d+$/.test(parts[1].trim())) {
        const t = num(parts[0], 0, 0) * 60 + num(parts[1], 0, 0);
        return { time: t, label: parts.slice(2).join(":").trim() || fmtTime(t) };
      }
      const t = num(parts[0], 0, 0);
      const label = parts.slice(1).join(":").trim() || fmtTime(t);
      return { time: t, label };
    })
    .sort((a, b) => a.time - b.time);
};

const readTheme = (el) => {
  const cs = getComputedStyle(el || document.documentElement);
  const g = (v, fb = "") => cs.getPropertyValue(v).trim() || fb;
  return {
    paper: g("--paper", "#fbf6ec"),
    white: g("--white", "#fffdf8"),
    ink: g("--ink", "#15130f"),
    muted: g("--muted", "#666"),
    rust: g("--rust", "#e2552b"),
    sun: g("--sun", "#ffc83d"),
    sky: g("--sky", "#6fc3ff"),
    mint: g("--mint", "#8fe3b1"),
    plum: g("--plum", "#3b1f4a"),
    codeBg: g("--code-bg", "#17130d"),
    codeInk: g("--code-ink", "#f7f1e4"),
    hairline: g("--hairline", "rgba(0,0,0,0.14)"),
  };
};

const sanitizeSvg = (raw) => {
  const doc = new DOMParser().parseFromString(String(raw || ""), "image/svg+xml");
  const svg = doc.querySelector("svg");
  if (!svg || doc.querySelector("parsererror")) return null;
  svg.querySelectorAll("script, foreignObject").forEach((n) => n.remove());
  svg.querySelectorAll("*").forEach((el) => {
    for (const attr of [...el.attributes]) {
      const k = attr.name.toLowerCase();
      if (k.startsWith("on") || ((k === "href" || k === "xlink:href") && /^\s*javascript:/i.test(attr.value))) {
        el.removeAttribute(attr.name);
      }
    }
  });
  return svg;
};

const wireDropzone = (el, acceptFn, onFile) => {
  let depth = 0;
  const setOver = (on) => el.classList.toggle("is-dragover", on);
  el.addEventListener("dragenter", (e) => {
    e.preventDefault();
    depth++;
    setOver(true);
  });
  el.addEventListener("dragover", (e) => {
    e.preventDefault();
    if (e.dataTransfer) e.dataTransfer.dropEffect = "copy";
  });
  el.addEventListener("dragleave", () => {
    depth = Math.max(0, depth - 1);
    if (depth === 0) setOver(false);
  });
  el.addEventListener("drop", (e) => {
    e.preventDefault();
    depth = 0;
    setOver(false);
    const file = e.dataTransfer?.files?.[0];
    if (!file) return;
    if (!acceptFn(file)) {
      DS.toast({ text: `Unsupported file: ${file.name}`, tone: "warn" });
      return;
    }
    onFile(file);
  });
};

const DEMO_SVG = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 360 240" width="360" height="240" role="img" aria-label="LRDL Geometric Specimen">
  <defs>
    <linearGradient id="ms-g1" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0%" stop-color="var(--rust, currentColor)" stop-opacity="0.95"/>
      <stop offset="100%" stop-color="var(--sun, currentColor)" stop-opacity="0.95"/>
    </linearGradient>
    <linearGradient id="ms-g2" x1="0" y1="1" x2="1" y2="0">
      <stop offset="0%" stop-color="var(--sky, currentColor)" stop-opacity="0.9"/>
      <stop offset="100%" stop-color="var(--mint, currentColor)" stop-opacity="0.9"/>
    </linearGradient>
  </defs>
  <rect x="24" y="20" width="312" height="200" rx="22" fill="var(--paper, none)" stroke="var(--ink, currentColor)" stroke-width="3"/>
  <path d="M56 184 A96 96 0 0 1 248 184 Z" fill="url(#ms-g2)" stroke="var(--ink, currentColor)" stroke-width="3"/>
  <circle cx="244" cy="96" r="46" fill="url(#ms-g1)" stroke="var(--ink, currentColor)" stroke-width="3"/>
  <polygon points="108,74 156,158 60,158" fill="var(--sun, currentColor)" stroke="var(--ink, currentColor)" stroke-width="3" stroke-linejoin="round"/>
  <path d="M44 184 L316 184" stroke="var(--ink, currentColor)" stroke-width="3" stroke-linecap="round"/>
  <circle cx="108" cy="130" r="12" fill="var(--paper, none)" stroke="var(--ink, currentColor)" stroke-width="2.5"/>
  <path d="M214 96 Q244 62 274 96 T304 96" fill="none" stroke="var(--ink, currentColor)" stroke-width="2.5" stroke-linecap="round"/>
</svg>`;

/* ── block definitions ──────────────────────────────────────────────── */

const pack = {
  /* 1. Audio Studio */
  "audio-studio": (o) => {
    const title = o.title || (o.src ? o.src.split("/").pop() : "Paperback Synth");
    const src = o.src ? safeHref(o.src, "") : "";
    const demo = o.demo || (!src ? "ambient" : "");
    const speeds = list(o.speeds || "0.75|1|1.25|1.5|2").map((v) => num(v, 1, 0.25, 4));
    const speedOpts = (speeds.length ? speeds : [0.75, 1, 1.25, 1.5, 2])
      .map((s) => `<option value="${s}"${s === 1 ? " selected" : ""}>${s}x</option>`)
      .join("");
    return `<section class="${clsx(o, "ms-card ms-audio")}" data-audio-studio data-src="${esc(src)}" data-demo="${esc(demo)}" data-title="${esc(title)}" aria-label="${esc(title)} audio studio">`
      + `<header class="ms-head">`
      + `<div class="ms-title-wrap"><span class="ms-badge" data-ms-badge>${src ? "Audio" : `Synth · ${esc(demo)}`}</span><h3 class="ms-title" data-ms-title>${esc(title)}</h3></div>`
      + `<div class="ms-head-acts">`
      + `<div class="ms-seg" role="group" aria-label="Visualizer mode">`
      + `<button class="ms-seg-btn" type="button" data-as-viz="both" aria-pressed="true">Dual</button>`
      + `<button class="ms-seg-btn" type="button" data-as-viz="bars" aria-pressed="false">FFT</button>`
      + `<button class="ms-seg-btn" type="button" data-as-viz="wave" aria-pressed="false">Wave</button>`
      + `</div>`
      + `<label class="ms-btn ms-file-btn"><span>Drop / Load</span><input type="file" accept=".mp3,.wav,.ogg,.m4a,audio/*" data-as-file hidden></label>`
      + `</div></header>`
      + `<div class="ms-stage ms-audio-stage">`
      + `<canvas class="ms-canvas" data-as-canvas width="720" height="190" aria-label="Live audio spectrum and waveform visualizer"></canvas>`
      + `<div class="ms-drop-hint" aria-hidden="true">Drop .mp3, .wav, .ogg, or .m4a</div>`
      + `</div>`
      + `<div class="ms-scrub-row">`
      + `<span class="ms-time" data-as-cur>0:00</span>`
      + `<div class="ms-track-wrap">`
      + `<div class="ms-ab-range" data-as-ab-bar hidden></div>`
      + `<input class="ms-range" type="range" min="0" max="1000" value="0" step="1" data-as-scrub aria-label="Playback position">`
      + `</div>`
      + `<span class="ms-time" data-as-dur>0:00</span>`
      + `</div>`
      + `<div class="ms-controls">`
      + `<div class="ms-ctrl-group">`
      + `<button class="ms-btn ms-btn-primary" type="button" data-as-play aria-pressed="false" aria-label="Play">▶ Play</button>`
      + `<button class="ms-btn" type="button" data-as-ab aria-pressed="false" title="Click once for A, again for B, third to clear">A–B Loop</button>`
      + `<span class="ms-meta-pill" data-as-ab-label hidden></span>`
      + `</div>`
      + `<div class="ms-ctrl-group">`
      + `<label class="ms-inline-ctl"><span>Speed</span><select class="ms-select" data-as-speed aria-label="Playback speed">${speedOpts}</select></label>`
      + `<button class="ms-btn" type="button" data-as-mute aria-pressed="false" aria-label="Mute">🔊</button>`
      + `<input class="ms-range ms-vol" type="range" min="0" max="1" step="0.02" value="0.8" data-as-vol aria-label="Volume">`
      + `</div></div>`
      + `<audio preload="metadata" crossorigin="anonymous" data-as-el${src ? ` src="${esc(src)}"` : ""}></audio>`
      + `</section>`;
  },

  /* 2. Video Studio */
  "video-studio": (o) => {
    const title = o.title || (o.src ? o.src.split("/").pop() : "Motion Study");
    const src = o.src ? safeHref(o.src, "") : "";
    const chapters = parseChapters(o.chapters || (!src ? "0:Intro,15:Geometry,35:Spectrum,50:Finale" : ""));
    const chapJson = esc(JSON.stringify(chapters));
    const chapPills = chapters
      .map((c, i) => `<button class="ms-pill" type="button" data-vs-chap="${c.time}" data-vs-chap-idx="${i}"><span>${esc(fmtTime(c.time))}</span><b>${esc(c.label)}</b></button>`)
      .join("");
    return `<section class="${clsx(o, "ms-card ms-video")}" data-video-studio data-src="${esc(src)}" data-chapters="${chapJson}" data-title="${esc(title)}" tabindex="0" aria-label="${esc(title)} video studio">`
      + `<header class="ms-head">`
      + `<div class="ms-title-wrap"><span class="ms-badge" data-ms-badge>${src ? "Video" : "Canvas Demo"}</span><h3 class="ms-title" data-ms-title>${esc(title)}</h3></div>`
      + `<div class="ms-head-acts">`
      + `<span class="ms-kbd-hint" aria-hidden="true">Space · ←/→ · M · F</span>`
      + `<label class="ms-btn ms-file-btn"><span>Drop / Load</span><input type="file" accept=".mp4,.webm,video/*" data-vs-file hidden></label>`
      + `</div></header>`
      + `<div class="ms-stage ms-video-stage" data-vs-stage>`
      + `<video class="ms-video-el" playsinline preload="metadata" data-vs-video${src ? ` src="${esc(src)}"` : " hidden"}></video>`
      + `<canvas class="ms-canvas ms-video-canvas" width="960" height="540" data-vs-canvas${src ? " hidden" : ""} aria-label="Animated demo video canvas"></canvas>`
      + `<div class="ms-drop-hint" aria-hidden="true">Drop .mp4 or .webm</div>`
      + `</div>`
      + `<div class="ms-scrub-row">`
      + `<span class="ms-time" data-vs-cur>0:00</span>`
      + `<div class="ms-track-wrap">`
      + `<div class="ms-ticks" data-vs-ticks aria-hidden="true"></div>`
      + `<input class="ms-range" type="range" min="0" max="1000" value="0" step="1" data-vs-scrub aria-label="Video timeline">`
      + `</div>`
      + `<span class="ms-time" data-vs-dur>1:00</span>`
      + `</div>`
      + (chapters.length ? `<div class="ms-chapters" role="group" aria-label="Chapters" data-vs-chaps>${chapPills}</div>` : `<div class="ms-chapters" role="group" aria-label="Chapters" data-vs-chaps hidden></div>`)
      + `<div class="ms-controls">`
      + `<div class="ms-ctrl-group">`
      + `<button class="ms-btn ms-btn-primary" type="button" data-vs-play aria-pressed="false" aria-label="Play">▶ Play</button>`
      + `<button class="ms-btn" type="button" data-vs-step="-1" title="Previous frame">-1f</button>`
      + `<button class="ms-btn" type="button" data-vs-step="1" title="Next frame">+1f</button>`
      + `</div>`
      + `<div class="ms-ctrl-group">`
      + `<label class="ms-inline-ctl"><span>Speed</span><select class="ms-select" data-vs-speed aria-label="Playback speed">`
      + `<option value="0.5">0.5x</option><option value="0.75">0.75x</option><option value="1" selected>1x</option><option value="1.25">1.25x</option><option value="1.5">1.5x</option><option value="2">2x</option>`
      + `</select></label>`
      + `<button class="ms-btn" type="button" data-vs-mute aria-pressed="false" aria-label="Mute">🔊</button>`
      + `<input class="ms-range ms-vol" type="range" min="0" max="1" step="0.02" value="0.85" data-vs-vol aria-label="Volume">`
      + `<button class="ms-btn" type="button" data-vs-pip title="Picture-in-Picture">PiP</button>`
      + `<button class="ms-btn" type="button" data-vs-fs title="Fullscreen">⛶</button>`
      + `</div></div>`
      + `</section>`;
  },

  /* 3. Image Studio */
  "image-studio": (o) => {
    const title = o.title || (o.src ? o.src.split("/").pop() : "Editorial Specimen");
    const src = o.src ? safeHref(o.src, "") : "";
    return `<section class="${clsx(o, "ms-card ms-image")}" data-image-studio data-src="${esc(src)}" data-title="${esc(title)}" aria-label="${esc(title)} image studio">`
      + `<header class="ms-head">`
      + `<div class="ms-title-wrap"><span class="ms-badge" data-ms-badge>${src ? "Image" : "Procedural Print"}</span><h3 class="ms-title" data-ms-title>${esc(title)}</h3></div>`
      + `<div class="ms-head-acts">`
      + `<button class="ms-btn" type="button" data-is-download>Download PNG</button>`
      + `<label class="ms-btn ms-file-btn"><span>Drop / Load</span><input type="file" accept="image/*" data-is-file hidden></label>`
      + `</div></header>`
      + `<div class="ms-split">`
      + `<div class="ms-stage-col">`
      + `<div class="ms-stage ms-pan-stage" data-is-stage tabindex="0" aria-label="Image canvas. Drag to pan, scroll to zoom.">`
      + `<canvas class="ms-canvas ms-img-canvas" data-is-canvas width="720" height="480"></canvas>`
      + `<div class="ms-zoom-chip" data-is-zoom-lbl>Fit</div>`
      + `<div class="ms-drop-hint" aria-hidden="true">Drop an image file</div>`
      + `</div>`
      + `<div class="ms-toolbar">`
      + `<div class="ms-ctrl-group">`
      + `<button class="ms-btn" type="button" data-is-zoom="fit">Fit</button>`
      + `<button class="ms-btn" type="button" data-is-zoom="1">100%</button>`
      + `<button class="ms-btn" type="button" data-is-zoom="2">200%</button>`
      + `<button class="ms-btn" type="button" data-is-zoom="out" aria-label="Zoom out">−</button>`
      + `<button class="ms-btn" type="button" data-is-zoom="in" aria-label="Zoom in">+</button>`
      + `</div>`
      + `<div class="ms-ctrl-group">`
      + `<button class="ms-btn" type="button" data-is-rot title="Rotate 90 degrees">↻ 90°</button>`
      + `<button class="ms-btn" type="button" data-is-flip="h" aria-pressed="false">⇆ Flip H</button>`
      + `<button class="ms-btn" type="button" data-is-flip="v" aria-pressed="false">⇅ Flip V</button>`
      + `</div></div></div>`
      + `<aside class="ms-panel" aria-label="Image adjustments and RGB histogram">`
      + `<div class="ms-panel-head"><b>Adjustments</b><button class="ms-btn ms-btn-sm" type="button" data-is-reset>Reset</button></div>`
      + `<div class="ms-sliders">`
      + `<label class="ms-slider-row"><span>Brightness <output data-is-out="brightness">100%</output></span><input class="ms-range" type="range" min="40" max="180" value="100" data-is-flt="brightness"></label>`
      + `<label class="ms-slider-row"><span>Contrast <output data-is-out="contrast">100%</output></span><input class="ms-range" type="range" min="40" max="180" value="100" data-is-flt="contrast"></label>`
      + `<label class="ms-slider-row"><span>Saturation <output data-is-out="saturate">100%</output></span><input class="ms-range" type="range" min="0" max="200" value="100" data-is-flt="saturate"></label>`
      + `<label class="ms-slider-row"><span>Grayscale <output data-is-out="grayscale">0%</output></span><input class="ms-range" type="range" min="0" max="100" value="0" data-is-flt="grayscale"></label>`
      + `</div>`
      + `<div class="ms-hist-box">`
      + `<div class="ms-panel-head"><b>RGB Histogram</b><span class="ms-dim" data-is-dims>720×480</span></div>`
      + `<canvas class="ms-hist-canvas" data-is-hist width="280" height="104" aria-label="Live RGB channel histogram"></canvas>`
      + `</div></aside></div>`
      + `</section>`;
  },

  /* 4. SVG Studio */
  "svg-studio": (o) => {
    const title = o.title || (o.src ? o.src.split("/").pop() : "Vector Mark");
    const src = o.src ? safeHref(o.src, "") : "";
    return `<section class="${clsx(o, "ms-card ms-svg")}" data-svg-studio data-src="${esc(src)}" data-title="${esc(title)}" aria-label="${esc(title)} SVG studio">`
      + `<header class="ms-head">`
      + `<div class="ms-title-wrap"><span class="ms-badge" data-ms-badge>${src ? "SVG" : "Vector Demo"}</span><h3 class="ms-title" data-ms-title>${esc(title)}</h3></div>`
      + `<div class="ms-head-acts">`
      + `<button class="ms-btn" type="button" data-ss-copy>Copy SVG</button>`
      + `<button class="ms-btn" type="button" data-ss-export>Export PNG</button>`
      + `<label class="ms-btn ms-file-btn"><span>Drop / Load</span><input type="file" accept=".svg,image/svg+xml" data-ss-file hidden></label>`
      + `</div></header>`
      + `<div class="ms-split">`
      + `<div class="ms-stage-col">`
      + `<div class="ms-stage ms-pan-stage ms-svg-stage" data-ss-stage data-backdrop="paper" tabindex="0" aria-label="SVG vector stage. Drag to pan, scroll to zoom.">`
      + `<div class="ms-svg-viewport" data-ss-viewport></div>`
      + `<div class="ms-zoom-chip" data-ss-zoom-lbl>100%</div>`
      + `<div class="ms-drop-hint" aria-hidden="true">Drop an .svg file</div>`
      + `</div>`
      + `<div class="ms-toolbar">`
      + `<div class="ms-ctrl-group">`
      + `<button class="ms-btn" type="button" data-ss-zoom="fit">Fit</button>`
      + `<button class="ms-btn" type="button" data-ss-zoom="1">100%</button>`
      + `<button class="ms-btn" type="button" data-ss-zoom="2">200%</button>`
      + `<button class="ms-btn" type="button" data-ss-zoom="out" aria-label="Zoom out">−</button>`
      + `<button class="ms-btn" type="button" data-ss-zoom="in" aria-label="Zoom in">+</button>`
      + `</div>`
      + `<div class="ms-ctrl-group">`
      + `<div class="ms-seg" role="group" aria-label="Stage backdrop">`
      + `<button class="ms-seg-btn" type="button" data-ss-bg="paper" aria-pressed="true">Paper</button>`
      + `<button class="ms-seg-btn" type="button" data-ss-bg="grid" aria-pressed="false">Grid</button>`
      + `<button class="ms-seg-btn" type="button" data-ss-bg="dark" aria-pressed="false">Dark</button>`
      + `</div>`
      + `<button class="ms-btn" type="button" data-ss-wire aria-pressed="false">Wireframe</button>`
      + `</div></div></div>`
      + `<aside class="ms-panel" aria-label="SVG vector inspector">`
      + `<div class="ms-panel-head"><b>Vector Stats</b></div>`
      + `<dl class="ms-stats">`
      + `<div><dt>Elements</dt><dd data-ss-stat="elements">0</dd></div>`
      + `<div><dt>Paths &amp; Shapes</dt><dd data-ss-stat="paths">0</dd></div>`
      + `<div><dt>ViewBox</dt><dd data-ss-stat="viewbox">—</dd></div>`
      + `</dl>`
      + `<p class="ms-note">Drag to pan, scroll to zoom, toggle Wireframe to inspect vector geometry, or drop any <code>.svg</code> file.</p>`
      + `</aside></div>`
      + `</section>`;
  },
};

register(pack);

/* ── 1. Audio Studio wirer ──────────────────────────────────────────── */

function wireAudioStudio(box) {
  if (box.__msAudio) return;
  box.__msAudio = true;

  const canvas = box.querySelector("[data-as-canvas]");
  const ctx2d = canvas.getContext("2d");
  const audioEl = box.querySelector("[data-as-el]");
  const playBtn = box.querySelector("[data-as-play]");
  const scrub = box.querySelector("[data-as-scrub]");
  const curLbl = box.querySelector("[data-as-cur]");
  const durLbl = box.querySelector("[data-as-dur]");
  const speedSel = box.querySelector("[data-as-speed]");
  const muteBtn = box.querySelector("[data-as-mute]");
  const volRange = box.querySelector("[data-as-vol]");
  const abBtn = box.querySelector("[data-as-ab]");
  const abLbl = box.querySelector("[data-as-ab-label]");
  const abBar = box.querySelector("[data-as-ab-bar]");
  const fileIn = box.querySelector("[data-as-file]");
  const titleEl = box.querySelector("[data-ms-title]");
  const badgeEl = box.querySelector("[data-ms-badge]");

  let mode = box.dataset.src ? "file" : "synth";
  let vizMode = "both";
  let playing = false;
  let rate = 1;
  let volume = 0.8;
  let muted = false;
  let loopA = null;
  let loopB = null;
  let rafId = 0;

  /* Web Audio graph */
  let ac = null;
  let master = null;
  let analyser = null;
  let mediaSrc = null;
  let freqData = null;
  let waveData = null;

  /* Synth timeline state */
  const SYNTH_DUR = 64;
  let synthTime = 0;
  let lastTick = 0;
  let nextChordAt = 0;
  let chordIdx = 0;
  let activeOscs = [];
  const CHORDS = [
    [261.63, 329.63, 392.0, 493.88, 587.33], // Cmaj9
    [220.0, 261.63, 329.63, 392.0, 493.88],  // Am9
    [174.61, 220.0, 261.63, 329.63, 392.0],  // Fmaj7
    [196.0, 246.94, 293.66, 329.63, 440.0],  // G6
  ];

  const ensureAudio = () => {
    if (ac) {
      if (ac.state === "suspended") ac.resume().catch(() => {});
      return true;
    }
    const Ctx = window.AudioContext || window.webkitAudioContext;
    if (!Ctx) return false;
    ac = new Ctx();
    master = ac.createGain();
    master.gain.value = muted ? 0 : volume;
    analyser = ac.createAnalyser();
    analyser.fftSize = 256;
    analyser.smoothingTimeConstant = 0.82;
    master.connect(analyser);
    analyser.connect(ac.destination);
    freqData = new Uint8Array(analyser.frequencyBinCount);
    waveData = new Uint8Array(analyser.fftSize);
    return true;
  };

  const connectMediaEl = () => {
    if (!ac || mediaSrc) return;
    try {
      mediaSrc = ac.createMediaElementSource(audioEl);
      mediaSrc.connect(master);
    } catch { /* fallback to native element output */ }
  };

  const stopSynthVoices = () => {
    activeOscs.forEach((o) => {
      try { o.stop(); o.disconnect(); } catch { /* ignore */ }
    });
    activeOscs = [];
  };

  const triggerChord = (idx) => {
    if (!ac || !master) return;
    const now = ac.currentTime;
    const chord = CHORDS[idx % CHORDS.length];
    const stepDur = Math.max(0.8, 3.6 / rate);

    const filter = ac.createBiquadFilter();
    filter.type = "lowpass";
    filter.frequency.setValueAtTime(900, now);
    filter.frequency.exponentialRampToValueAtTime(1900, now + stepDur * 0.4);
    filter.frequency.exponentialRampToValueAtTime(750, now + stepDur);
    filter.connect(master);

    chord.forEach((hz, i) => {
      const osc = ac.createOscillator();
      const g = ac.createGain();
      osc.type = i === 0 ? "triangle" : "sine";
      osc.frequency.setValueAtTime(hz, now);
      osc.detune.setValueAtTime((i - 2) * 4, now);
      const peak = (i === 0 ? 0.14 : 0.085);
      g.gain.setValueAtTime(0.0001, now);
      g.gain.exponentialRampToValueAtTime(peak, now + 0.35);
      g.gain.exponentialRampToValueAtTime(peak * 0.65, now + stepDur * 0.72);
      g.gain.exponentialRampToValueAtTime(0.0001, now + stepDur + 0.25);
      osc.connect(g);
      g.connect(filter);
      osc.start(now + i * 0.04);
      osc.stop(now + stepDur + 0.3);
      activeOscs.push(osc);
      osc.onended = () => {
        activeOscs = activeOscs.filter((x) => x !== osc);
        try { osc.disconnect(); g.disconnect(); } catch { /* ignore */ }
      };
    });
  };

  const getDuration = () => (mode === "synth" ? SYNTH_DUR : (Number.isFinite(audioEl.duration) && audioEl.duration > 0 ? audioEl.duration : 0));
  const getCurrent = () => (mode === "synth" ? synthTime : audioEl.currentTime || 0);
  const setCurrent = (t) => {
    const dur = getDuration() || 1;
    const clamped = Math.max(0, Math.min(dur, t));
    if (mode === "synth") {
      synthTime = clamped;
      chordIdx = Math.floor(synthTime / 4) % CHORDS.length;
    } else {
      audioEl.currentTime = clamped;
    }
    syncTimeUI();
  };

  const syncAB = () => {
    const dur = getDuration() || 1;
    if (loopA !== null && loopB !== null) {
      abBtn.setAttribute("aria-pressed", "true");
      abBtn.textContent = "Clear A–B";
      abLbl.hidden = false;
      abLbl.textContent = `A ${fmtTime(loopA)} – B ${fmtTime(loopB)}`;
      abBar.hidden = false;
      abBar.style.left = `${(loopA / dur) * 100}%`;
      abBar.style.width = `${Math.max(1, ((loopB - loopA) / dur) * 100)}%`;
    } else if (loopA !== null) {
      abBtn.setAttribute("aria-pressed", "true");
      abBtn.textContent = "Set B";
      abLbl.hidden = false;
      abLbl.textContent = `A ${fmtTime(loopA)} – …`;
      abBar.hidden = true;
    } else {
      abBtn.setAttribute("aria-pressed", "false");
      abBtn.textContent = "A–B Loop";
      abLbl.hidden = true;
      abBar.hidden = true;
    }
  };

  const syncTimeUI = () => {
    const cur = getCurrent();
    const dur = getDuration();
    curLbl.textContent = fmtTime(cur);
    durLbl.textContent = fmtTime(dur);
    scrub.value = dur > 0 ? String(Math.round((cur / dur) * 1000)) : "0";
  };

  const syncGain = () => {
    const v = muted ? 0 : volume;
    if (master && ac) master.gain.setTargetAtTime(v, ac.currentTime, 0.02);
    audioEl.muted = muted;
    audioEl.volume = volume;
    muteBtn.setAttribute("aria-pressed", String(muted));
    muteBtn.textContent = muted || volume === 0 ? "🔇" : volume < 0.45 ? "🔉" : "🔊";
  };

  const drawViz = () => {
    const w = canvas.width;
    const h = canvas.height;
    const th = readTheme(box);
    ctx2d.clearRect(0, 0, w, h);

    /* subtle baseline */
    ctx2d.strokeStyle = th.hairline;
    ctx2d.lineWidth = 1.5;
    ctx2d.beginPath();
    ctx2d.moveTo(0, h / 2);
    ctx2d.lineTo(w, h / 2);
    ctx2d.stroke();

    if (analyser && freqData && waveData && playing) {
      analyser.getByteFrequencyData(freqData);
      analyser.getByteTimeDomainData(waveData);
    }

    const bars = 44;
    if (vizMode === "bars" || vizMode === "both") {
      const gap = 4;
      const bw = (w - gap * (bars + 1)) / bars;
      for (let i = 0; i < bars; i++) {
        const val = playing && freqData ? freqData[i] / 255 : 0.08 + 0.05 * Math.sin(i * 0.45);
        const bh = Math.max(5, val * (h - 24));
        const x = gap + i * (bw + gap);
        const y = h - bh - 8;
        ctx2d.fillStyle = i % 3 === 0 ? th.rust : i % 3 === 1 ? th.sun : th.sky;
        ctx2d.beginPath();
        ctx2d.roundRect?.(x, y, bw, bh, 4) ?? ctx2d.rect(x, y, bw, bh);
        ctx2d.fill();
      }
    }

    if (vizMode === "wave" || vizMode === "both") {
      ctx2d.strokeStyle = th.ink;
      ctx2d.lineWidth = 2.5;
      ctx2d.beginPath();
      const n = waveData ? waveData.length : 128;
      for (let i = 0; i < n; i++) {
        const v = playing && waveData ? (waveData[i] - 128) / 128 : Math.sin(i * 0.16) * 0.06;
        const x = (i / (n - 1)) * w;
        const y = h * 0.5 + v * (h * 0.38);
        if (i === 0) ctx2d.moveTo(x, y);
        else ctx2d.lineTo(x, y);
      }
      ctx2d.stroke();
    }
  };

  const loop = (ts) => {
    if (!playing) {
      drawViz();
      return;
    }
    if (mode === "synth") {
      if (!lastTick) lastTick = ts;
      const dt = Math.min(0.15, (ts - lastTick) / 1000) * rate;
      lastTick = ts;
      synthTime += dt;
      if (loopA !== null && loopB !== null && synthTime >= loopB) {
        synthTime = loopA;
      } else if (synthTime >= SYNTH_DUR) {
        synthTime = 0;
      }
      if (ac && ac.currentTime >= nextChordAt) {
        triggerChord(chordIdx++);
        nextChordAt = ac.currentTime + Math.max(0.8, 3.6 / rate);
      }
    } else if (loopA !== null && loopB !== null && audioEl.currentTime >= loopB) {
      audioEl.currentTime = loopA;
    }
    syncTimeUI();
    drawViz();
    rafId = requestAnimationFrame(loop);
  };

  const setPlaying = (want) => {
    playing = want;
    playBtn.setAttribute("aria-pressed", String(playing));
    playBtn.textContent = playing ? "❚❚ Pause" : "▶ Play";
    box.classList.toggle("is-playing", playing);
    if (playing) {
      ensureAudio();
      lastTick = 0;
      if (mode === "file") {
        connectMediaEl();
        audioEl.playbackRate = rate;
        audioEl.play().catch(() => {
          playing = false;
          playBtn.setAttribute("aria-pressed", "false");
          playBtn.textContent = "▶ Play";
        });
      } else if (ac) {
        nextChordAt = ac.currentTime;
      }
      cancelAnimationFrame(rafId);
      rafId = requestAnimationFrame(loop);
    } else {
      cancelAnimationFrame(rafId);
      if (mode === "file") audioEl.pause();
      else stopSynthVoices();
      drawViz();
    }
  };

  playBtn.addEventListener("click", () => setPlaying(!playing));
  scrub.addEventListener("input", () => {
    const dur = getDuration();
    if (dur > 0) setCurrent((Number(scrub.value) / 1000) * dur);
  });
  speedSel.addEventListener("change", () => {
    rate = num(speedSel.value, 1, 0.25, 4);
    audioEl.playbackRate = rate;
  });
  muteBtn.addEventListener("click", () => { muted = !muted; syncGain(); });
  volRange.addEventListener("input", () => {
    volume = num(volRange.value, 0.8, 0, 1);
    if (volume > 0 && muted) muted = false;
    syncGain();
  });
  abBtn.addEventListener("click", () => {
    const cur = getCurrent();
    if (loopA === null) {
      loopA = cur;
    } else if (loopB === null) {
      if (cur > loopA + 0.25) loopB = cur;
      else { loopB = loopA; loopA = cur; }
    } else {
      loopA = null;
      loopB = null;
    }
    syncAB();
  });

  box.querySelectorAll("[data-as-viz]").forEach((btn) => {
    btn.addEventListener("click", () => {
      vizMode = btn.dataset.asViz;
      box.querySelectorAll("[data-as-viz]").forEach((b) => b.setAttribute("aria-pressed", String(b === btn)));
      drawViz();
    });
  });

  const loadLocalAudio = (file) => {
    setPlaying(false);
    stopSynthVoices();
    const url = URL.createObjectURL(file);
    mode = "file";
    audioEl.src = url;
    audioEl.load();
    loopA = null;
    loopB = null;
    syncAB();
    if (titleEl) titleEl.textContent = file.name.replace(/\.[^.]+$/, "");
    if (badgeEl) badgeEl.textContent = "Local Audio";
    DS.toast({ text: `Loaded ${file.name}`, tone: "ok" });
  };

  fileIn.addEventListener("change", () => {
    const f = fileIn.files?.[0];
    if (f) loadLocalAudio(f);
  });
  wireDropzone(box, (f) => /^audio\//.test(f.type) || /\.(mp3|wav|ogg|m4a)$/i.test(f.name), loadLocalAudio);

  audioEl.addEventListener("loadedmetadata", () => { syncTimeUI(); syncAB(); });
  audioEl.addEventListener("ended", () => setPlaying(false));

  syncGain();
  syncTimeUI();
  syncAB();
  drawViz();
}

/* ── 2. Video Studio wirer ──────────────────────────────────────────── */

function wireVideoStudio(box) {
  if (box.__msVideo) return;
  box.__msVideo = true;

  const video = box.querySelector("[data-vs-video]");
  const canvas = box.querySelector("[data-vs-canvas]");
  const ctx2d = canvas.getContext("2d");
  const playBtn = box.querySelector("[data-vs-play]");
  const scrub = box.querySelector("[data-vs-scrub]");
  const curLbl = box.querySelector("[data-vs-cur]");
  const durLbl = box.querySelector("[data-vs-dur]");
  const speedSel = box.querySelector("[data-vs-speed]");
  const muteBtn = box.querySelector("[data-vs-mute]");
  const volRange = box.querySelector("[data-vs-vol]");
  const pipBtn = box.querySelector("[data-vs-pip]");
  const fsBtn = box.querySelector("[data-vs-fs]");
  const ticksEl = box.querySelector("[data-vs-ticks]");
  const chapsWrap = box.querySelector("[data-vs-chaps]");
  const fileIn = box.querySelector("[data-vs-file]");
  const titleEl = box.querySelector("[data-ms-title]");
  const badgeEl = box.querySelector("[data-ms-badge]");

  let chapters = [];
  try { chapters = JSON.parse(box.dataset.chapters || "[]"); } catch { chapters = []; }

  let mode = box.dataset.src ? "video" : "demo";
  const DEMO_DUR = 60;
  let demoTime = 0;
  let playing = false;
  let rate = 1;
  let muted = false;
  let volume = 0.85;
  let lastTick = 0;
  let rafId = 0;

  const getDur = () => (mode === "demo" ? DEMO_DUR : (Number.isFinite(video.duration) && video.duration > 0 ? video.duration : 0));
  const getCur = () => (mode === "demo" ? demoTime : video.currentTime || 0);
  const setCur = (t) => {
    const dur = getDur() || 1;
    const clamped = Math.max(0, Math.min(dur, t));
    if (mode === "demo") {
      demoTime = clamped;
      drawDemoFrame(demoTime);
    } else {
      video.currentTime = clamped;
    }
    syncUI();
  };

  const renderTicks = () => {
    const dur = getDur() || 1;
    ticksEl.innerHTML = chapters
      .filter((c) => c.time > 0 && c.time < dur)
      .map((c) => `<span class="ms-tick" style="left:${((c.time / dur) * 100).toFixed(2)}%" title="${esc(c.label)}"></span>`)
      .join("");
  };

  const drawDemoFrame = (t) => {
    const w = canvas.width;
    const h = canvas.height;
    const th = readTheme(box);
    ctx2d.fillStyle = th.paper;
    ctx2d.fillRect(0, 0, w, h);

    /* grid */
    ctx2d.strokeStyle = th.hairline;
    ctx2d.lineWidth = 1;
    for (let x = 48; x < w; x += 48) {
      ctx2d.beginPath(); ctx2d.moveTo(x, 0); ctx2d.lineTo(x, h); ctx2d.stroke();
    }
    for (let y = 48; y < h; y += 48) {
      ctx2d.beginPath(); ctx2d.moveTo(0, y); ctx2d.lineTo(w, y); ctx2d.stroke();
    }

    const activeChap = [...chapters].reverse().find((c) => t >= c.time) || { label: "Demo Stream" };
    const phase = t * 1.1;

    /* animated editorial orbs & wave */
    ctx2d.save();
    ctx2d.fillStyle = th.sky;
    ctx2d.strokeStyle = th.ink;
    ctx2d.lineWidth = 4;
    ctx2d.beginPath();
    ctx2d.arc(w * 0.32 + Math.cos(phase * 0.7) * 58, h * 0.5 + Math.sin(phase * 0.9) * 44, 78, 0, Math.PI * 2);
    ctx2d.fill(); ctx2d.stroke();

    ctx2d.fillStyle = th.rust;
    ctx2d.beginPath();
    ctx2d.arc(w * 0.64 + Math.sin(phase * 0.8) * 64, h * 0.46 + Math.cos(phase * 0.6) * 48, 62, 0, Math.PI * 2);
    ctx2d.fill(); ctx2d.stroke();

    ctx2d.translate(w * 0.5, h * 0.54);
    ctx2d.rotate(phase * 0.45);
    ctx2d.fillStyle = th.sun;
    ctx2d.fillRect(-52, -52, 104, 104);
    ctx2d.strokeRect(-52, -52, 104, 104);
    ctx2d.restore();

    /* ribbon wave */
    ctx2d.strokeStyle = th.ink;
    ctx2d.lineWidth = 3.5;
    ctx2d.beginPath();
    for (let x = 36; x <= w - 36; x += 12) {
      const y = h * 0.78 + Math.sin(x * 0.018 + phase * 2) * 18;
      if (x === 36) ctx2d.moveTo(x, y);
      else ctx2d.lineTo(x, y);
    }
    ctx2d.stroke();

    /* HUD */
    ctx2d.fillStyle = th.ink;
    ctx2d.font = "700 22px system-ui, sans-serif";
    ctx2d.fillText(`${activeChap.label}`, 34, 48);
    ctx2d.font = "600 16px ui-monospace, monospace";
    const frame = Math.floor(t * 30);
    ctx2d.fillText(`TC ${fmtTime(t)} · F${String(frame).padStart(4, "0")}`, 34, 76);
  };

  const syncUI = () => {
    const cur = getCur();
    const dur = getDur();
    curLbl.textContent = fmtTime(cur);
    durLbl.textContent = fmtTime(dur);
    scrub.value = dur > 0 ? String(Math.round((cur / dur) * 1000)) : "0";
    if (chapters.length) {
      let activeIdx = 0;
      chapters.forEach((c, i) => { if (cur >= c.time - 0.1) activeIdx = i; });
      chapsWrap.querySelectorAll("[data-vs-chap-idx]").forEach((p) => {
        p.setAttribute("aria-current", String(Number(p.dataset.vsChapIdx) === activeIdx));
      });
    }
  };

  const syncVol = () => {
    video.muted = muted;
    video.volume = volume;
    muteBtn.setAttribute("aria-pressed", String(muted));
    muteBtn.textContent = muted || volume === 0 ? "🔇" : volume < 0.45 ? "🔉" : "🔊";
  };

  const tick = (ts) => {
    if (!playing) return;
    if (mode === "demo") {
      if (!lastTick) lastTick = ts;
      const dt = Math.min(0.15, (ts - lastTick) / 1000) * rate;
      lastTick = ts;
      demoTime += dt;
      if (demoTime >= DEMO_DUR) {
        demoTime = 0;
      }
      drawDemoFrame(demoTime);
      syncUI();
      rafId = requestAnimationFrame(tick);
    } else {
      syncUI();
      rafId = requestAnimationFrame(tick);
    }
  };

  const setPlaying = (want) => {
    playing = want;
    playBtn.setAttribute("aria-pressed", String(playing));
    playBtn.textContent = playing ? "❚❚ Pause" : "▶ Play";
    box.classList.toggle("is-playing", playing);
    if (playing) {
      lastTick = 0;
      if (mode === "video") {
        video.playbackRate = rate;
        video.play().catch(() => setPlaying(false));
      }
      cancelAnimationFrame(rafId);
      rafId = requestAnimationFrame(tick);
    } else {
      cancelAnimationFrame(rafId);
      if (mode === "video") video.pause();
    }
  };

  playBtn.addEventListener("click", () => setPlaying(!playing));
  scrub.addEventListener("input", () => {
    const dur = getDur();
    if (dur > 0) setCur((Number(scrub.value) / 1000) * dur);
  });
  speedSel.addEventListener("change", () => {
    rate = num(speedSel.value, 1, 0.25, 4);
    video.playbackRate = rate;
  });
  muteBtn.addEventListener("click", () => { muted = !muted; syncVol(); });
  volRange.addEventListener("input", () => {
    volume = num(volRange.value, 0.85, 0, 1);
    if (volume > 0 && muted) muted = false;
    syncVol();
  });

  box.querySelectorAll("[data-vs-step]").forEach((btn) => {
    btn.addEventListener("click", () => {
      setPlaying(false);
      const dir = Number(btn.dataset.vsStep) || 1;
      setCur(getCur() + dir / 30);
    });
  });

  chapsWrap.addEventListener("click", (e) => {
    const pill = e.target.closest("[data-vs-chap]");
    if (!pill) return;
    setCur(num(pill.dataset.vsChap, 0, 0));
  });

  if (!document.pictureInPictureEnabled) pipBtn.hidden = true;
  pipBtn.addEventListener("click", async () => {
    if (mode !== "video") {
      DS.toast({ text: "Load an .mp4 or .webm video for Picture-in-Picture", tone: "info" });
      return;
    }
    try {
      if (document.pictureInPictureElement) await document.exitPictureInPicture();
      else await video.requestPictureInPicture();
    } catch {
      DS.toast({ text: "Picture-in-Picture unavailable", tone: "warn" });
    }
  });

  const toggleFs = () => {
    if (document.fullscreenElement === box) document.exitFullscreen?.().catch(() => {});
    else box.requestFullscreen?.().catch(() => {});
  };
  fsBtn.addEventListener("click", toggleFs);

  /* Keyboard shortcuts */
  box.addEventListener("keydown", (e) => {
    const tag = e.target.tagName;
    if (tag === "SELECT" || tag === "TEXTAREA") return;
    if (tag === "INPUT" && e.key !== "m" && e.key !== "M" && e.key !== "f" && e.key !== "F") return;
    if (e.key === " " || e.code === "Space") {
      if (tag !== "BUTTON") { e.preventDefault(); setPlaying(!playing); }
    } else if (e.key === "ArrowLeft") {
      e.preventDefault(); setCur(getCur() - (e.shiftKey ? 1 / 30 : 5));
    } else if (e.key === "ArrowRight") {
      e.preventDefault(); setCur(getCur() + (e.shiftKey ? 1 / 30 : 5));
    } else if (e.key === "m" || e.key === "M") {
      e.preventDefault(); muted = !muted; syncVol();
    } else if (e.key === "f" || e.key === "F") {
      e.preventDefault(); toggleFs();
    }
  });

  const loadLocalVideo = (file) => {
    setPlaying(false);
    const url = URL.createObjectURL(file);
    mode = "video";
    video.src = url;
    video.hidden = false;
    canvas.hidden = true;
    video.load();
    if (titleEl) titleEl.textContent = file.name.replace(/\.[^.]+$/, "");
    if (badgeEl) badgeEl.textContent = "Local Video";
    DS.toast({ text: `Loaded ${file.name}`, tone: "ok" });
  };

  fileIn.addEventListener("change", () => {
    const f = fileIn.files?.[0];
    if (f) loadLocalVideo(f);
  });
  wireDropzone(box, (f) => /^video\//.test(f.type) || /\.(mp4|webm)$/i.test(f.name), loadLocalVideo);

  video.addEventListener("loadedmetadata", () => { renderTicks(); syncUI(); });
  video.addEventListener("ended", () => setPlaying(false));

  renderTicks();
  syncVol();
  if (mode === "demo") drawDemoFrame(0);
  syncUI();
}

/* ── 3. Image Studio wirer ──────────────────────────────────────────── */

function wireImageStudio(box) {
  if (box.__msImage) return;
  box.__msImage = true;

  const stage = box.querySelector("[data-is-stage]");
  const canvas = box.querySelector("[data-is-canvas]");
  const ctx = canvas.getContext("2d", { willReadFrequently: true });
  const histCanvas = box.querySelector("[data-is-hist]");
  const hctx = histCanvas.getContext("2d");
  const zoomLbl = box.querySelector("[data-is-zoom-lbl]");
  const dimsLbl = box.querySelector("[data-is-dims]");
  const fileIn = box.querySelector("[data-is-file]");
  const titleEl = box.querySelector("[data-ms-title]");
  const badgeEl = box.querySelector("[data-ms-badge]");

  const state = {
    zoom: 1,
    fit: true,
    tx: 0,
    ty: 0,
    rot: 0,
    flipH: false,
    flipV: false,
    brightness: 100,
    contrast: 100,
    saturate: 100,
    grayscale: 0,
  };

  let sourceCanvas = document.createElement("canvas");
  sourceCanvas.width = 720;
  sourceCanvas.height = 480;

  const buildProceduralArt = () => {
    const w = 720;
    const h = 480;
    sourceCanvas.width = w;
    sourceCanvas.height = h;
    const sc = sourceCanvas.getContext("2d");
    const th = readTheme(box);

    sc.fillStyle = th.paper;
    sc.fillRect(0, 0, w, h);

    /* warm editorial wash */
    const grad = sc.createLinearGradient(0, 0, w, h);
    grad.addColorStop(0, th.sun);
    grad.addColorStop(0.55, th.rust);
    grad.addColorStop(1, th.plum);
    sc.fillStyle = grad;
    sc.fillRect(36, 36, w - 72, h - 72);

    /* bold arch + sky horizon */
    sc.fillStyle = th.sky;
    sc.beginPath();
    sc.arc(w * 0.42, h * 0.85, 220, Math.PI, 0);
    sc.closePath();
    sc.fill();
    sc.lineWidth = 4;
    sc.strokeStyle = th.ink;
    sc.stroke();

    /* mint hill */
    sc.fillStyle = th.mint;
    sc.beginPath();
    sc.arc(w * 0.7, h * 0.92, 180, Math.PI, 0);
    sc.closePath();
    sc.fill();
    sc.stroke();

    /* sun disc */
    sc.fillStyle = th.sun;
    sc.beginPath();
    sc.arc(w * 0.68, h * 0.3, 66, 0, Math.PI * 2);
    sc.fill();
    sc.stroke();

    /* editorial framing lines */
    sc.strokeStyle = th.ink;
    sc.lineWidth = 4;
    sc.strokeRect(36, 36, w - 72, h - 72);

    /* subtle dot accents */
    sc.fillStyle = th.paper;
    for (let i = 0; i < 6; i++) {
      sc.beginPath();
      sc.arc(92 + i * 24, 92, 5, 0, Math.PI * 2);
      sc.fill();
    }
    dimsLbl.textContent = `${w}×${h}`;
  };

  const filterStr = () => `brightness(${state.brightness}%) contrast(${state.contrast}%) saturate(${state.saturate}%) grayscale(${state.grayscale}%)`;

  const applyTransform = () => {
    canvas.style.transform = `translate(${state.tx}px, ${state.ty}px) scale(${state.zoom})`;
    zoomLbl.textContent = state.fit ? "Fit" : `${Math.round(state.zoom * 100)}%`;
  };

  let histRaf = 0;
  const drawHistogram = () => {
    cancelAnimationFrame(histRaf);
    histRaf = requestAnimationFrame(() => {
      const bins = 48;
      const r = new Uint32Array(bins);
      const g = new Uint32Array(bins);
      const b = new Uint32Array(bins);
      const w = canvas.width;
      const h = canvas.height;
      let data;
      try {
        data = ctx.getImageData(0, 0, w, h).data;
      } catch {
        return;
      }
      /* sample stride for fast live updates */
      const stride = Math.max(1, Math.floor((w * h) / 24000)) * 4;
      let maxV = 1;
      for (let i = 0; i < data.length; i += stride) {
        const ri = (data[i] * bins) >> 8;
        const gi = (data[i + 1] * bins) >> 8;
        const bi = (data[i + 2] * bins) >> 8;
        if (++r[ri] > maxV) maxV = r[ri];
        if (++g[gi] > maxV) maxV = g[gi];
        if (++b[bi] > maxV) maxV = b[bi];
      }
      const hw = histCanvas.width;
      const hh = histCanvas.height;
      const th = readTheme(box);
      hctx.clearRect(0, 0, hw, hh);
      const bw = hw / bins;
      const drawCh = (arr, color) => {
        hctx.fillStyle = color;
        hctx.globalAlpha = 0.55;
        for (let i = 0; i < bins; i++) {
          const bh = (arr[i] / maxV) * (hh - 8);
          hctx.fillRect(i * bw, hh - bh, Math.max(1, bw - 0.5), bh);
        }
      };
      drawCh(r, th.rust);
      drawCh(g, th.mint);
      drawCh(b, th.sky);
      hctx.globalAlpha = 1;
    });
  };

  const renderImage = () => {
    const swap = state.rot % 180 !== 0;
    const sw = sourceCanvas.width;
    const sh = sourceCanvas.height;
    canvas.width = swap ? sh : sw;
    canvas.height = swap ? sw : sh;
    dimsLbl.textContent = `${canvas.width}×${canvas.height}`;

    ctx.save();
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.filter = filterStr();
    ctx.translate(canvas.width / 2, canvas.height / 2);
    ctx.rotate((state.rot * Math.PI) / 180);
    ctx.scale(state.flipH ? -1 : 1, state.flipV ? -1 : 1);
    ctx.drawImage(sourceCanvas, -sw / 2, -sh / 2);
    ctx.restore();
    applyTransform();
    drawHistogram();
  };

  const loadImgUrl = (url, label) => {
    const img = new Image();
    img.crossOrigin = "anonymous";
    img.onload = () => {
      sourceCanvas.width = img.naturalWidth || 720;
      sourceCanvas.height = img.naturalHeight || 480;
      sourceCanvas.getContext("2d").drawImage(img, 0, 0);
      if (label && titleEl) titleEl.textContent = label;
      renderImage();
    };
    img.onerror = () => {
      buildProceduralArt();
      renderImage();
    };
    img.src = url;
  };

  /* Pan & Zoom */
  let drag = null;
  stage.addEventListener("pointerdown", (e) => {
    drag = { x: e.clientX - state.tx, y: e.clientY - state.ty };
    stage.setPointerCapture?.(e.pointerId);
    stage.classList.add("is-dragging");
  });
  stage.addEventListener("pointermove", (e) => {
    if (!drag) return;
    state.tx = e.clientX - drag.x;
    state.ty = e.clientY - drag.y;
    applyTransform();
  });
  const endDrag = () => { drag = null; stage.classList.remove("is-dragging"); };
  stage.addEventListener("pointerup", endDrag);
  stage.addEventListener("pointercancel", endDrag);

  stage.addEventListener("wheel", (e) => {
    e.preventDefault();
    state.fit = false;
    const factor = e.deltaY < 0 ? 1.12 : 0.9;
    state.zoom = Math.max(0.25, Math.min(5, state.zoom * factor));
    applyTransform();
  }, { passive: false });

  box.querySelectorAll("[data-is-zoom]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const act = btn.dataset.isZoom;
      if (act === "fit") { state.zoom = 1; state.tx = 0; state.ty = 0; state.fit = true; }
      else if (act === "in") { state.fit = false; state.zoom = Math.min(5, state.zoom * 1.25); }
      else if (act === "out") { state.fit = false; state.zoom = Math.max(0.25, state.zoom * 0.8); }
      else { state.fit = false; state.zoom = num(act, 1, 0.25, 5); state.tx = 0; state.ty = 0; }
      applyTransform();
    });
  });

  box.querySelector("[data-is-rot]").addEventListener("click", () => {
    state.rot = (state.rot + 90) % 360;
    renderImage();
  });
  box.querySelectorAll("[data-is-flip]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const axis = btn.dataset.isFlip;
      if (axis === "h") state.flipH = !state.flipH;
      else state.flipV = !state.flipV;
      btn.setAttribute("aria-pressed", String(axis === "h" ? state.flipH : state.flipV));
      renderImage();
    });
  });

  box.querySelectorAll("[data-is-flt]").forEach((inp) => {
    inp.addEventListener("input", () => {
      const k = inp.dataset.isFlt;
      state[k] = num(inp.value, 100, 0, 200);
      const out = box.querySelector(`[data-is-out="${k}"]`);
      if (out) out.textContent = `${state[k]}%`;
      renderImage();
    });
  });

  box.querySelector("[data-is-reset]").addEventListener("click", () => {
    Object.assign(state, { zoom: 1, fit: true, tx: 0, ty: 0, rot: 0, flipH: false, flipV: false, brightness: 100, contrast: 100, saturate: 100, grayscale: 0 });
    box.querySelectorAll("[data-is-flt]").forEach((inp) => {
      const k = inp.dataset.isFlt;
      inp.value = String(state[k]);
      const out = box.querySelector(`[data-is-out="${k}"]`);
      if (out) out.textContent = `${state[k]}%`;
    });
    box.querySelectorAll("[data-is-flip]").forEach((b) => b.setAttribute("aria-pressed", "false"));
    renderImage();
  });

  box.querySelector("[data-is-download]").addEventListener("click", () => {
    try {
      const a = document.createElement("a");
      const name = (titleEl?.textContent || "specimen").toLowerCase().replace(/[^a-z0-9]+/g, "-");
      a.download = `${name}-studio.png`;
      a.href = canvas.toDataURL("image/png");
      a.click();
      DS.toast({ text: "Downloaded filtered PNG", tone: "ok" });
    } catch {
      DS.toast({ text: "Could not export cross-origin image", tone: "warn" });
    }
  });

  const loadLocalImage = (file) => {
    const url = URL.createObjectURL(file);
    if (badgeEl) badgeEl.textContent = "Local Image";
    loadImgUrl(url, file.name.replace(/\.[^.]+$/, ""));
    DS.toast({ text: `Loaded ${file.name}`, tone: "ok" });
  };
  fileIn.addEventListener("change", () => {
    const f = fileIn.files?.[0];
    if (f) loadLocalImage(f);
  });
  wireDropzone(box, (f) => /^image\//.test(f.type), loadLocalImage);

  if (box.dataset.src) loadImgUrl(box.dataset.src);
  else { buildProceduralArt(); renderImage(); }
}

/* ── 4. SVG Studio wirer ────────────────────────────────────────────── */

function wireSvgStudio(box) {
  if (box.__msSvg) return;
  box.__msSvg = true;

  const stage = box.querySelector("[data-ss-stage]");
  const viewport = box.querySelector("[data-ss-viewport]");
  const zoomLbl = box.querySelector("[data-ss-zoom-lbl]");
  const fileIn = box.querySelector("[data-ss-file]");
  const titleEl = box.querySelector("[data-ms-title]");
  const badgeEl = box.querySelector("[data-ms-badge]");
  const statEls = box.querySelector('[data-ss-stat="elements"]');
  const statPaths = box.querySelector('[data-ss-stat="paths"]');
  const statVb = box.querySelector('[data-ss-stat="viewbox"]');

  const state = { zoom: 1, tx: 0, ty: 0 };
  let currentSource = DEMO_SVG;

  const applyTransform = () => {
    viewport.style.transform = `translate(${state.tx}px, ${state.ty}px) scale(${state.zoom})`;
    zoomLbl.textContent = `${Math.round(state.zoom * 100)}%`;
  };

  const setSvgText = (raw, label) => {
    const svg = sanitizeSvg(raw);
    if (!svg) {
      DS.toast({ text: "Invalid SVG file", tone: "warn" });
      return;
    }
    viewport.innerHTML = "";
    viewport.appendChild(svg);
    currentSource = new XMLSerializer().serializeToString(svg);
    if (label && titleEl) titleEl.textContent = label;

    const all = svg.querySelectorAll("*").length;
    const shapes = svg.querySelectorAll("path, circle, rect, ellipse, line, polyline, polygon").length;
    const vb = svg.getAttribute("viewBox")
      || `${svg.getAttribute("width") || "auto"} × ${svg.getAttribute("height") || "auto"}`;
    if (statEls) statEls.textContent = String(all);
    if (statPaths) statPaths.textContent = String(shapes);
    if (statVb) statVb.textContent = vb;
    state.zoom = 1; state.tx = 0; state.ty = 0;
    applyTransform();
  };

  /* Pan & Zoom */
  let drag = null;
  stage.addEventListener("pointerdown", (e) => {
    drag = { x: e.clientX - state.tx, y: e.clientY - state.ty };
    stage.setPointerCapture?.(e.pointerId);
    stage.classList.add("is-dragging");
  });
  stage.addEventListener("pointermove", (e) => {
    if (!drag) return;
    state.tx = e.clientX - drag.x;
    state.ty = e.clientY - drag.y;
    applyTransform();
  });
  const endDrag = () => { drag = null; stage.classList.remove("is-dragging"); };
  stage.addEventListener("pointerup", endDrag);
  stage.addEventListener("pointercancel", endDrag);

  stage.addEventListener("wheel", (e) => {
    e.preventDefault();
    const factor = e.deltaY < 0 ? 1.12 : 0.9;
    state.zoom = Math.max(0.25, Math.min(6, state.zoom * factor));
    applyTransform();
  }, { passive: false });

  box.querySelectorAll("[data-ss-zoom]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const act = btn.dataset.ssZoom;
      if (act === "fit") { state.zoom = 1; state.tx = 0; state.ty = 0; }
      else if (act === "in") state.zoom = Math.min(6, state.zoom * 1.25);
      else if (act === "out") state.zoom = Math.max(0.25, state.zoom * 0.8);
      else { state.zoom = num(act, 1, 0.25, 6); state.tx = 0; state.ty = 0; }
      applyTransform();
    });
  });

  box.querySelectorAll("[data-ss-bg]").forEach((btn) => {
    btn.addEventListener("click", () => {
      stage.dataset.backdrop = btn.dataset.ssBg;
      box.querySelectorAll("[data-ss-bg]").forEach((b) => b.setAttribute("aria-pressed", String(b === btn)));
    });
  });

  const wireBtn = box.querySelector("[data-ss-wire]");
  wireBtn.addEventListener("click", () => {
    const on = wireBtn.getAttribute("aria-pressed") !== "true";
    wireBtn.setAttribute("aria-pressed", String(on));
    stage.classList.toggle("is-wireframe", on);
  });

  box.querySelector("[data-ss-copy]").addEventListener("click", () => {
    DS.copy(currentSource);
  });

  box.querySelector("[data-ss-export]").addEventListener("click", () => {
    const svg = viewport.querySelector("svg");
    if (!svg) return;
    const th = readTheme(box);
    const resolved = currentSource
      .replace(/var\(--paper[^)]*\)/g, th.paper)
      .replace(/var\(--white[^)]*\)/g, th.white)
      .replace(/var\(--ink[^)]*\)/g, th.ink)
      .replace(/var\(--rust[^)]*\)/g, th.rust)
      .replace(/var\(--sun[^)]*\)/g, th.sun)
      .replace(/var\(--sky[^)]*\)/g, th.sky)
      .replace(/var\(--mint[^)]*\)/g, th.mint);
    const vb = svg.viewBox?.baseVal;
    const w = Math.max(240, Math.round((vb && vb.width) || svg.clientWidth || 360));
    const h = Math.max(160, Math.round((vb && vb.height) || svg.clientHeight || 240));
    const blob = new Blob([resolved], { type: "image/svg+xml;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const img = new Image();
    img.onload = () => {
      const c = document.createElement("canvas");
      c.width = w * 2;
      c.height = h * 2;
      const c2 = c.getContext("2d");
      c2.scale(2, 2);
      c2.drawImage(img, 0, 0, w, h);
      URL.revokeObjectURL(url);
      const a = document.createElement("a");
      const name = (titleEl?.textContent || "vector").toLowerCase().replace(/[^a-z0-9]+/g, "-");
      a.download = `${name}.png`;
      a.href = c.toDataURL("image/png");
      a.click();
      DS.toast({ text: "Exported 2x PNG", tone: "ok" });
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      DS.toast({ text: "Could not rasterize SVG", tone: "warn" });
    };
    img.src = url;
  });

  const loadLocalSvg = (file) => {
    const reader = new FileReader();
    reader.onload = () => {
      if (badgeEl) badgeEl.textContent = "Local SVG";
      setSvgText(String(reader.result || ""), file.name.replace(/\.[^.]+$/, ""));
      DS.toast({ text: `Loaded ${file.name}`, tone: "ok" });
    };
    reader.readAsText(file);
  };
  fileIn.addEventListener("change", () => {
    const f = fileIn.files?.[0];
    if (f) loadLocalSvg(f);
  });
  wireDropzone(box, (f) => f.type === "image/svg+xml" || /\.svg$/i.test(f.name), loadLocalSvg);

  if (box.dataset.src) {
    fetch(box.dataset.src)
      .then((r) => (r.ok ? r.text() : Promise.reject()))
      .then((txt) => setSvgText(txt))
      .catch(() => setSvgText(DEMO_SVG));
  } else {
    setSvgText(DEMO_SVG);
  }
}

/* ── register wirer ─────────────────────────────────────────────────── */

DS.addWirer((root) => {
  root.querySelectorAll("[data-audio-studio]").forEach(wireAudioStudio);
  root.querySelectorAll("[data-video-studio]").forEach(wireVideoStudio);
  root.querySelectorAll("[data-image-studio]").forEach(wireImageStudio);
  root.querySelectorAll("[data-svg-studio]").forEach(wireSvgStudio);
});


/* ── unified adaptive multi-page media component ─────────────────────── */
const NEXTGEN_MIME = Object.freeze({
  jxl: "image/jxl",
  avif: "image/avif",
  webp: "image/webp",
  heic: "image/heic",
  heif: "image/heif",
  apng: "image/apng",
  jp2: "image/jp2",
  j2k: "image/jp2",
  qoi: "image/qoi",
  tif: "image/tiff",
  tiff: "image/tiff",
  bmp: "image/bmp",
  ico: "image/x-icon",
  gif: "image/gif",
});

function getExt(src) {
  const clean = String(src || "").split(/[?#]/)[0].toLowerCase();
  const dot = clean.lastIndexOf(".");
  return dot > -1 ? clean.slice(dot + 1) : "";
}

function detectMediaKind(src) {
  const v = String(src || "").trim().toLowerCase();
  if (v === "demo:compare" || v.startsWith("compare:")) return "compare";
  if (v === "demo:3d" || v === "demo:model" || v.startsWith("demo:3d:") || v.startsWith("model:") || /\.(stl|obj|ply|gltf|glb|3mf|dae|fbx)(\?|$)/.test(v)) return "3d";
  if (v === "demo:gif" || /\.gif(\?|$)/.test(v)) return "gif";
  if (v === "demo:audio" || /\.(mp3|wav|ogg|m4a|flac|opus|aac)(\?|$)/.test(v)) return "audio";
  if (v === "demo:video" || /\.(mp4|webm|mov|mkv|ogv|m4v)(\?|$)/.test(v)) return "video";
  if (v === "demo:svg" || /\.svg(\?|$)/.test(v)) return "svg";
  const ext = getExt(v);
  if (ext && NEXTGEN_MIME[ext]) return "picture";
  return "image";
}

function renderComparePair(beforeSrc, afterSrc, opts = {}) {
  const mkSvg = (label, bg, fg) => `data:image/svg+xml;utf8,${encodeURIComponent(
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 800 450"><rect width="800" height="450" fill="${bg}"/><circle cx="400" cy="225" r="115" fill="${fg}" opacity="0.9"/><text x="400" y="236" text-anchor="middle" font-family="sans-serif" font-size="38" font-weight="800" fill="${bg}">${label}</text></svg>`
  )}`;
  const b = beforeSrc ? safeHref(beforeSrc, "") : mkSvg("BEFORE", "#15130f", "#ffc83d");
  const a = afterSrc ? safeHref(afterSrc, "") : mkSvg("AFTER", "#fbf6ec", "#e2552b");
  const bLabel = opts.beforeLabel || "Before";
  const aLabel = opts.afterLabel || "After";
  const ratio = opts.ratio || "16 / 9";
  return `<div class="compare um-compare" data-compare style="--ar:${esc(ratio)}">`
    + `<img class="cmp-before" src="${esc(b)}" alt="${esc(bLabel)}" loading="lazy">`
    + `<img class="cmp-after" src="${esc(a)}" alt="${esc(aLabel)}" loading="lazy">`
    + `<span class="um-cmp-label um-cmp-before-lbl" aria-hidden="true">${esc(bLabel)}</span>`
    + `<span class="um-cmp-label um-cmp-after-lbl" aria-hidden="true">${esc(aLabel)}</span>`
    + `<span class="cmp-handle" aria-hidden="true"></span>`
    + `<input class="cmp-range" type="range" min="0" max="100" value="50" aria-label="${esc(opts.label || "Compare before and after")}">`
    + `</div>`;
}

function renderPictureFigure(src, ext, altText, label) {
  const mime = NEXTGEN_MIME[ext] || "";
  const badge = ext ? `<span class="um-fmt-badge" aria-hidden="true">${esc(ext.toUpperCase())}</span>` : "";
  const source = mime ? `<source srcset="${esc(src)}" type="${esc(mime)}">` : "";
  return `<figure class="um-plain-fig" data-um-fmt="${esc(ext)}">${badge}<picture>${source}<img src="${esc(src)}" alt="${esc(altText || label)}" loading="lazy" data-um-img></picture><div class="um-fallback" data-um-fallback hidden>Browser cannot decode <b>${esc(ext.toUpperCase())}</b> natively. Try converting to WebP/AVIF or opening in a browser with ${esc(ext.toUpperCase())} support.</div></figure>`;
}

function renderMediaBlock(o = {}) {
  const title = o.title || "Media";
  const versionFlag = String(o.version || o.variant || o._defaultKind || "").toLowerCase();
  const solo = Object.hasOwn(o, "solo");
  let rawItems;
  if (versionFlag === "compare" || versionFlag === "side-by-side" || (o.before && o.after) || o.compare) {
    let b = o.before || "";
    let a = o.after || "";
    if (o.compare && !b && !a) {
      const pair = String(o.compare).split(/[|~]/).map((s) => s.trim());
      b = pair[0] || "";
      a = pair[1] || "";
    }
    rawItems = [{
      src: `compare:${b}~${a}`,
      alt: o.alt || o.caption || "Side-by-side comparison",
      caption: o.caption || "",
      before: b,
      after: a,
      beforeLabel: o["before-label"] || o.beforeLabel || "Before",
      afterLabel: o["after-label"] || o.afterLabel || "After",
      ratio: o.ratio || "16 / 9",
    }];
  } else if (o.items) {
    rawItems = String(o.items).split(/[;,]/).map((entry) => {
      const parts = entry.split("|").map((s) => s.trim());
      const src = parts[0] || "";
      const alt = parts.length >= 3 ? parts[1] : (parts[1] || "");
      const caption = parts.length >= 3 ? parts[2] : (parts[1] || "");
      return { src, alt, caption };
    }).filter((x) => x.src);
  } else if (versionFlag && !o.src) {
    rawItems = [{ src: `demo:${versionFlag}`, alt: o.alt || o.caption || "", caption: o.caption || "" }];
  } else {
    rawItems = [{ src: o.src || o.demo || "demo:image", alt: o.alt || o.caption || "", caption: o.caption || "" }];
  }
  const items = rawItems.length ? rawItems : [{ src: "demo:image", alt: "", caption: "" }];
  const multi = items.length > 1;
  const pages = items.map((it, i) => {
    const kind = detectMediaKind(it.src);
    const isDemo = it.src.startsWith("demo:");
    const src = isDemo ? "" : safeHref(it.src);
    const label = it.caption || it.alt || title;
    const altText = it.alt || it.caption || "";
    let inner;
    if (kind === "compare") {
      let b = it.before || "";
      let a = it.after || "";
      if (!b && !a && it.src.startsWith("compare:")) {
        const pair = it.src.slice(8).split("~");
        b = pair[0] || "";
        a = pair[1] || "";
      }
      inner = renderComparePair(b, a, it);
    } else if (kind === "3d") {
      inner = pack3d.model3d({ src: isDemo ? "" : it.src, demo: isDemo ? (it.src.split(":")[2] || "torus") : "", title: label, caption: "" });
    } else if (kind === "gif" || kind === "picture") {
      const ext = kind === "gif" ? "gif" : getExt(it.src);
      inner = isDemo ? pack["image-studio"]({ src: "", title: label }) : renderPictureFigure(src, ext, altText, label);
    } else if (kind === "audio") {
      inner = pack["audio-studio"]({ src, title: label, demo: isDemo ? "ambient" : "" });
    } else if (kind === "video") {
      inner = pack["video-studio"]({ src, title: label });
    } else if (kind === "svg") {
      inner = pack["svg-studio"]({ src, title: label });
    } else {
      inner = pack["image-studio"]({ src, title: label });
    }
    const altOverlay = altText ? `<figcaption class="um-alt" data-um-alt aria-hidden="true">${esc(altText)}</figcaption>` : "";
    return `<div class="um-slide${i === 0 ? " is-active" : ""}" data-um-slide="${i}" role="tabpanel" aria-label="${esc(altText || `Item ${i + 1} of ${items.length}`)}"${i === 0 ? "" : " hidden"}>${inner}${altOverlay}</div>`;
  }).join("");
  const edgeArrows = multi
    ? `<button class="um-edge-btn um-edge-prev" type="button" data-um-prev aria-label="Previous media">‹</button>`
      + `<button class="um-edge-btn um-edge-next" type="button" data-um-next aria-label="Next media">›</button>`
    : "";
  const dots = multi
    ? items.map((it, i) => `<button class="um-dot${i === 0 ? " is-active" : ""}" type="button" data-um-dot="${i}" role="tab" aria-selected="${i === 0}" aria-label="${esc(it.caption || it.alt || `Slide ${i + 1}`)}"></button>`).join("")
    : "";
  const controls = multi
    ? `<div class="um-nav">`
      + `<button class="um-btn" type="button" data-um-prev aria-label="Previous media">‹</button>`
      + `<div class="um-dots" role="tablist" aria-label="Media pages">${dots}</div>`
      + `<span class="um-count" data-um-count aria-live="polite">1 / ${items.length}</span>`
      + `<button class="um-btn" type="button" data-um-next aria-label="Next media">›</button>`
      + `</div>`
    : "";
  const showControls = Object.hasOwn(o, "controls") && String(o.controls).toLowerCase() !== "false";
  return `<section class="${clsx(o, "um-media")}" data-um-media data-um-total="${items.length}"${solo ? " data-um-solo" : ""}${showControls ? " data-um-controls" : ""} aria-label="${esc(title)}" tabindex="0">`
    + `<div class="um-stage">${pages}${edgeArrows}</div>`
    + controls
    + `</section>`;
}

function wireUnifiedMedia(el) {
  if (el.__um) return;
  el.__um = true;
  // Graceful decode-error fallback for upcoming/niche formats (e.g. JXL, HEIC, QOI)
  el.querySelectorAll("[data-um-img]").forEach((img) => {
    img.addEventListener("error", () => {
      const fb = img.closest("[data-um-fmt]")?.querySelector("[data-um-fallback]");
      if (fb) { fb.hidden = false; img.hidden = true; }
    }, { once: true });
  });
  const slides = [...el.querySelectorAll("[data-um-slide]")];
  // Mobile tap-toggle for alt text overlay on plain image/GIF slides
  slides.forEach((sl) => {
    sl.addEventListener("click", (e) => {
      if (matchMedia("(hover: hover) and (pointer: fine)").matches) return;
      if (e.target.closest("button, input, select, textarea, .m3d-stage, .ms-pan-stage, .um-compare, video, audio")) return;
      if (sl.querySelector("[data-um-alt]")) sl.classList.toggle("is-alt-open");
    });
  });
  if (slides.length <= 1) return;
  const dots = [...el.querySelectorAll("[data-um-dot]")];
  const count = el.querySelector("[data-um-count]");
  let idx = 0;
  const go = (next) => {
    const n = (next + slides.length) % slides.length;
    if (n === idx) return;
    const dir = next > idx ? "next" : "prev";
    idx = n;
    slides.forEach((sl, i) => {
      if (i !== idx && !sl.hidden) {
        sl.querySelectorAll("audio, video").forEach((m) => { try { m.pause(); } catch {} });
        sl.classList.remove("is-alt-open");
      }
      sl.hidden = i !== idx;
      if (i === idx) sl.dataset.umDir = dir;
      sl.classList.toggle("is-active", i === idx);
    });
    dots.forEach((d, i) => {
      d.classList.toggle("is-active", i === idx);
      d.setAttribute("aria-selected", String(i === idx));
    });
    if (count) count.textContent = `${idx + 1} / ${slides.length}`;
    DS.haptic?.("select");
    if (slides[idx]?.querySelector("[data-model3d]")) {
      requestAnimationFrame(() => dispatchEvent(new Event("resize")));
    }
  };
  el.querySelectorAll("[data-um-prev]").forEach((b) => b.addEventListener("click", () => go(idx - 1)));
  el.querySelectorAll("[data-um-next]").forEach((b) => b.addEventListener("click", () => go(idx + 1)));
  dots.forEach((d) => d.addEventListener("click", () => go(Number(d.dataset.umDot))));
  const stage = el.querySelector(".um-stage");
  if (stage) {
    let sx = 0, sy = 0, tracking = false;
    stage.addEventListener("pointerdown", (e) => {
      if (e.button !== 0 || e.target.closest(".ms-pan-stage, .m3d-stage, .m3d-canvas, .um-compare, input, select, textarea, button, label, [contenteditable]")) return;
      sx = e.clientX; sy = e.clientY; tracking = true;
    });
    stage.addEventListener("pointerup", (e) => {
      if (!tracking) return;
      tracking = false;
      const dx = e.clientX - sx, dy = e.clientY - sy;
      if (Math.abs(dx) > 48 && Math.abs(dx) > Math.abs(dy) * 1.4) go(idx + (dx < 0 ? 1 : -1));
    });
    stage.addEventListener("pointercancel", () => { tracking = false; });
  }
  el.addEventListener("keydown", (e) => {
    if (e.target.closest("input, textarea, select, [contenteditable], .m3d-canvas, [data-video-studio], .um-compare")) return;
    if (e.key === "ArrowLeft") { e.preventDefault(); go(idx - 1); }
    else if (e.key === "ArrowRight") { e.preventDefault(); go(idx + 1); }
  });
}

/* Auto-group consecutive single-item media siblings into one paged bouncy deck */
function mergeAdjacentMedia(root) {
  const singles = [...root.querySelectorAll('[data-um-media][data-um-total="1"]:not([data-um-solo]):not([data-um-merged])')];
  for (let i = 0; i < singles.length; i++) {
    const first = singles[i];
    if (!first.parentNode || first.closest(".vdemo")) continue;
    const group = [first];
    let cur = first.nextElementSibling;
    while (cur && cur.matches('[data-um-media][data-um-total="1"]:not([data-um-solo]):not([data-um-merged])') && !cur.closest(".vdemo")) {
      group.push(cur);
      cur = cur.nextElementSibling;
    }
    if (group.length < 2) continue;
    const stage = first.querySelector(".um-stage");
    if (!stage) continue;
    first.dataset.umTotal = String(group.length);
    first.dataset.umMerged = "1";
    const dots = [];
    group.forEach((node, idx) => {
      const slide = node.querySelector("[data-um-slide]");
      if (!slide) return;
      if (idx > 0) {
        slide.dataset.umSlide = String(idx);
        slide.hidden = true;
        slide.classList.remove("is-active");
        stage.appendChild(slide);
        node.remove();
      }
      dots.push(`<button class="um-dot${idx === 0 ? " is-active" : ""}" type="button" data-um-dot="${idx}" role="tab" aria-selected="${idx === 0}" aria-label="Slide ${idx + 1}"></button>`);
    });
    stage.insertAdjacentHTML("beforeend",
      `<button class="um-edge-btn um-edge-prev" type="button" data-um-prev aria-label="Previous media">‹</button>`
      + `<button class="um-edge-btn um-edge-next" type="button" data-um-next aria-label="Next media">›</button>`
    );
    first.insertAdjacentHTML("beforeend",
      `<div class="um-nav"><button class="um-btn" type="button" data-um-prev aria-label="Previous media">‹</button>`
      + `<div class="um-dots" role="tablist" aria-label="Media pages">${dots.join("")}</div>`
      + `<span class="um-count" data-um-count aria-live="polite">1 / ${group.length}</span>`
      + `<button class="um-btn" type="button" data-um-next aria-label="Next media">›</button></div>`
    );
  }
}

const withKind = (kind) => (o = {}) => renderMediaBlock({ _defaultKind: kind, ...o });
register({
  media: renderMediaBlock,
  "media-viewer": renderMediaBlock,
  "gallery-viewer": renderMediaBlock,
  image: withKind("image"),
  img: withKind("image"),
  picture: withKind("image"),
  figure: withKind("image"),
  photo: withKind("image"),
  "image-studio": withKind("image"),
  gif: withKind("gif"),
  video: withKind("video"),
  "video-studio": withKind("video"),
  audio: withKind("audio"),
  player: withKind("audio"),
  "audio-studio": withKind("audio"),
  "svg-studio": withKind("svg"),
  carousel: renderMediaBlock,
  gallery: renderMediaBlock,
  slideshow: renderMediaBlock,
  compare: withKind("compare"),
  beforeafter: withKind("compare"),
  "side-by-side": withKind("compare"),
}, { override: true });
DS.addWirer((root) => {
  mergeAdjacentMedia(root);
  root.querySelectorAll("[data-um-media]").forEach(wireUnifiedMedia);
});

export { pack };
