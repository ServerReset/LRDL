/* LRDL v9 — Unified Animation Backend (DS.anim).
   Provides preset WAAPI playback, staggered choreography, FLIP morphing,
   damped-spring physics, and pooled scroll-linked parallax with full
   reduced-motion & html[data-motion="off"] parity. */

import { DS } from "./runtime.js";

const EASE_SPRING = "cubic-bezier(0.34, 1.56, 0.64, 1)";
const EASE_EXPO = "cubic-bezier(0.16, 1, 0.3, 1)";

const isReduced = () =>
  (typeof window !== "undefined" && window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) ||
  (typeof document !== "undefined" && document.documentElement?.dataset?.motion === "off");

const _active = new WeakMap();

const PRESETS = {
  pop: { frames: [{ scale: "0.86", opacity: 0.4 }, { scale: "1.05", opacity: 1 }, { scale: "1", opacity: 1 }], dur: 280, easing: EASE_SPRING },
  bounce: { frames: [{ transform: "translateY(0)" }, { transform: "translateY(-12px)" }, { transform: "translateY(0)" }, { transform: "translateY(-5px)" }, { transform: "translateY(0)" }], dur: 460, easing: EASE_EXPO },
  shake: { frames: [{ transform: "translateX(0)" }, { transform: "translateX(-7px)" }, { transform: "translateX(7px)" }, { transform: "translateX(-5px)" }, { transform: "translateX(4px)" }, { transform: "translateX(0)" }], dur: 340, easing: "ease-in-out" },
  pulse: { frames: [{ scale: "1" }, { scale: "1.08" }, { scale: "1" }], dur: 360, easing: EASE_SPRING },
  wiggle: { frames: [{ transform: "rotate(0deg)" }, { transform: "rotate(-5deg)" }, { transform: "rotate(5deg)" }, { transform: "rotate(-3deg)" }, { transform: "rotate(2deg)" }, { transform: "rotate(0deg)" }], dur: 420, easing: "ease-in-out" },
  rubber: { frames: [{ scale: "1 1" }, { scale: "1.16 0.84" }, { scale: "0.92 1.1" }, { scale: "1.04 0.96" }, { scale: "1 1" }], dur: 460, easing: "ease-out" },
  swing: { frames: [{ transform: "rotate(0deg)" }, { transform: "rotate(9deg)" }, { transform: "rotate(-7deg)" }, { transform: "rotate(4deg)" }, { transform: "rotate(-2deg)" }, { transform: "rotate(0deg)" }], dur: 540, easing: "ease-in-out" },
  flip: { frames: [{ transform: "perspective(600px) rotateY(90deg)", opacity: 0.4 }, { transform: "perspective(600px) rotateY(-12deg)", opacity: 1 }, { transform: "perspective(600px) rotateY(0deg)", opacity: 1 }], dur: 460, easing: EASE_EXPO },
  "slide-up": { frames: [{ transform: "translateY(18px)", opacity: 0 }, { transform: "translateY(0)", opacity: 1 }], dur: 340, easing: EASE_EXPO },
  "slide-left": { frames: [{ transform: "translateX(20px)", opacity: 0 }, { transform: "translateX(0)", opacity: 1 }], dur: 340, easing: EASE_EXPO },
  "slide-right": { frames: [{ transform: "translateX(-20px)", opacity: 0 }, { transform: "translateX(0)", opacity: 1 }], dur: 340, easing: EASE_EXPO },
  zoom: { frames: [{ transform: "scale(0.75)", opacity: 0 }, { transform: "scale(1)", opacity: 1 }], dur: 300, easing: EASE_SPRING },
};

/* Cancel any in-flight preset animation on el */
const cancel = (el) => {
  const prev = _active.get(el);
  if (prev) {
    try { prev.cancel(); } catch { /* noop */ }
    _active.delete(el);
  }
};

/* Play a named preset or custom keyframes */
const play = async (el, preset = "pop", opts = {}) => {
  if (!el) return;
  cancel(el);
  if (isReduced() || typeof el.animate !== "function") return;
  const spec = typeof preset === "string" ? (PRESETS[preset] || PRESETS.pop) : preset;
  const duration = Number(opts.duration ?? spec.dur ?? 300);
  const easing = opts.easing || spec.easing || EASE_EXPO;
  const delay = Number(opts.delay ?? 0);
  const anim = el.animate(spec.frames || spec, { duration, easing, delay, fill: opts.fill || "none" });
  _active.set(el, anim);
  try {
    await anim.finished;
  } catch { /* cancelled */ } finally {
    if (_active.get(el) === anim) _active.delete(el);
  }
};

/* Staggered choreography across child elements */
const choreograph = (container, selector = ":scope > *", opts = {}) => {
  if (!container) return [];
  const items = [...container.querySelectorAll(selector)];
  if (!items.length || isReduced()) return [];
  const preset = opts.preset || "slide-up";
  const step = Number(opts.step ?? 55);
  const pattern = opts.pattern || "cascade"; // cascade | reverse | center | random
  const mid = (items.length - 1) / 2;
  const order = items.map((el, i) => {
    let rank = i;
    if (pattern === "reverse") rank = items.length - 1 - i;
    else if (pattern === "center") rank = Math.abs(i - mid);
    else if (pattern === "random") rank = Math.random() * items.length;
    return { el, delay: Math.round(rank * step) };
  });
  return order.map(({ el, delay }) => play(el, preset, { ...opts, delay }));
};

/* Smooth height + opacity morph around a synchronous DOM/state mutation */
const morph = async (el, updateFn, opts = {}) => {
  if (!el) return;
  if (isReduced() || typeof el.animate !== "function") {
    updateFn?.(el);
    return;
  }
  const h0 = el.getBoundingClientRect().height;
  updateFn?.(el);
  const h1 = el.getBoundingClientRect().height;
  const prevOv = el.style.overflow;
  el.style.overflow = "hidden";
  try {
    const anim = el.animate(
      [
        { height: `${h0.toFixed(1)}px`, opacity: 0.72 },
        { height: `${h1.toFixed(1)}px`, opacity: 1 },
      ],
      { duration: Number(opts.duration ?? 280), easing: opts.easing || EASE_EXPO }
    );
    await anim.finished;
  } catch { /* cancelled */ } finally {
    el.style.overflow = prevOv;
  }
};

/* Velocity-preserving damped harmonic oscillator spring stepper */
const spring = (from, to, opts = {}) => {
  const stiffness = Number(opts.stiffness ?? 260);
  const damping = Number(opts.damping ?? 24);
  const mass = Number(opts.mass ?? 1);
  const onUpdate = opts.onUpdate || (() => {});
  const onDone = opts.onDone || (() => {});
  if (isReduced()) {
    onUpdate(to, 0);
    onDone(to);
    return { stop: () => {} };
  }
  let x = from;
  let v = Number(opts.velocity ?? 0);
  let last = performance.now();
  let raf = 0;
  let stopped = false;
  const tick = (now) => {
    if (stopped) return;
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    const f = -stiffness * (x - to) - damping * v;
    v += (f / mass) * dt;
    x += v * dt;
    onUpdate(x, v);
    if (Math.abs(x - to) < 0.01 && Math.abs(v) < 0.01) {
      onUpdate(to, 0);
      onDone(to);
      return;
    }
    raf = requestAnimationFrame(tick);
  };
  raf = requestAnimationFrame(tick);
  return { stop: () => { stopped = true; cancelAnimationFrame(raf); } };
};

/* Pooled scroll-linked parallax (one passive listener + rAF batching) */
const _parallaxItems = new Set();
let _pRaf = 0;
let _pBound = false;

const _updateParallax = () => {
  _pRaf = 0;
  if (isReduced()) return;
  const vh = window.innerHeight || 1;
  for (const item of _parallaxItems) {
    if (!item.el.isConnected) { _parallaxItems.delete(item); continue; }
    const r = item.el.getBoundingClientRect();
    const prog = Math.max(-1, Math.min(1, ((r.top + r.height / 2) - vh / 2) / vh));
    const y = (prog * item.speed).toFixed(1);
    item.el.style.transform = `translate3d(0, ${y}px, 0)`;
  }
};

const _onScrollParallax = () => {
  if (!_pRaf) _pRaf = requestAnimationFrame(_updateParallax);
};

const scrollParallax = (el, opts = {}) => {
  if (!el) return () => {};
  const item = { el, speed: Number(opts.speed ?? -24) };
  _parallaxItems.add(item);
  if (!_pBound && typeof window !== "undefined") {
    _pBound = true;
    window.addEventListener("scroll", _onScrollParallax, { passive: true });
    window.addEventListener("resize", _onScrollParallax, { passive: true });
  }
  _onScrollParallax();
  return () => _parallaxItems.delete(item);
};

/* Chain multi-step animation sequences sequentially */
const sequence = async (steps = []) => {
  for (const step of steps) {
    if (typeof step === "function") await step();
    else if (step && step.el) await play(step.el, step.preset || "pop", step.opts || {});
  }
};

/* Smooth damped-spring numeric counter for KPIs, invoices, and checklists */
const number = (el, from, to, opts = {}) => {
  if (!el) return { stop: () => {} };
  const decimals = Number(opts.decimals ?? 0);
  const prefix = opts.prefix ?? "";
  const suffix = opts.suffix ?? "";
  return spring(Number(from || 0), Number(to || 0), {
    stiffness: opts.stiffness ?? 180,
    damping: opts.damping ?? 24,
    onUpdate: (v) => {
      el.textContent = `${prefix}${decimals > 0 ? v.toFixed(decimals) : Math.round(v).toLocaleString()}${suffix}`;
    },
    onDone: (v) => {
      el.textContent = `${prefix}${decimals > 0 ? v.toFixed(decimals) : Math.round(v).toLocaleString()}${suffix}`;
      opts.onDone?.(v);
    },
  });
};

/* Animate a progress bar fill smoothly to a percentage */
const progressBar = (el, pct, opts = {}) => {
  if (!el) return;
  const clamped = Math.max(0, Math.min(100, Number(pct || 0)));
  if (isReduced()) {
    el.style.width = `${clamped}%`;
    return;
  }
  el.style.transition = `width ${Number(opts.duration ?? 360)}ms ${opts.easing || EASE_SPRING}`;
  el.style.width = `${clamped}%`;
};

/* Universal slot-machine vertical reel for numbers AND words.
   Numbers roll up when increasing and down when decreasing, digit by digit.
   Words/labels roll vertically through a crisp overflow-hidden slot mask. */
const _reelPrev = new WeakMap();
const _reelLock = new WeakSet();
const _reelTimers = new WeakMap();

const _parseNum = (s) => {
  const m = String(s || "").replace(/,/g, "").match(/-?\d+(\.\d+)?/);
  return m ? parseFloat(m[0]) : NaN;
};

const reel = (el, nextRaw, opts = {}) => {
  if (!el) return;
  const next = String(nextRaw ?? "");
  const prev = String(opts.prev ?? _reelPrev.get(el) ?? el.textContent ?? "");
  _reelPrev.set(el, next);
  if (prev === next) return;
  if (isReduced() || typeof el.animate !== "function" || el.children.length > 0 && !el.dataset.reelActive) {
    _reelLock.add(el);
    el.textContent = next;
    _reelLock.delete(el);
    return;
  }

  const prevTimer = _reelTimers.get(el);
  if (prevTimer) clearTimeout(prevTimer);

  const n0 = _parseNum(prev);
  const n1 = _parseNum(next);
  const bothNum = Number.isFinite(n0) && Number.isFinite(n1) && (/\d/.test(prev) && /\d/.test(next));
  const dir = opts.dir ?? (bothNum ? (n1 >= n0 ? 1 : -1) : 1); // 1 = roll up, -1 = roll down
  const dur = Number(opts.duration ?? 300);

  // Build slot columns: unchanged chars stay static, changed chars/words spin vertically
  const wrap = document.createElement("span");
  wrap.className = "lrdl-reel";
  wrap.setAttribute("aria-hidden", "true");

  const splitMode = bothNum ? "char" : (prev.includes(" ") || next.includes(" ") ? "word" : "whole");

  let slots = [];
  if (splitMode === "char") {
    const a = [...prev];
    const b = [...next];
    const len = Math.max(a.length, b.length);
    const padA = Array(Math.max(0, len - a.length)).fill("");
    const padB = Array(Math.max(0, len - b.length)).fill("");
    const aa = [...padA, ...a];
    const bb = [...padB, ...b];
    for (let i = 0; i < len; i++) {
      slots.push({ oldTxt: aa[i], newTxt: bb[i], changed: aa[i] !== bb[i] });
    }
  } else if (splitMode === "word") {
    const a = prev.split(/(\s+)/);
    const b = next.split(/(\s+)/);
    const len = Math.max(a.length, b.length);
    for (let i = 0; i < len; i++) {
      slots.push({ oldTxt: a[i] || "", newTxt: b[i] || "", changed: (a[i] || "") !== (b[i] || "") });
    }
  } else {
    slots.push({ oldTxt: prev, newTxt: next, changed: true });
  }

  let delayIdx = 0;
  const colJobs = [];
  slots.forEach(({ oldTxt, newTxt, changed }) => {
    if (!changed) {
      const st = document.createElement("span");
      st.className = "lrdl-reel-static";
      st.textContent = newTxt;
      wrap.appendChild(st);
      return;
    }
    const col = document.createElement("span");
    col.className = "lrdl-reel-col";
    const oEl = document.createElement("span");
    oEl.className = "lrdl-reel-old";
    oEl.textContent = oldTxt || "";
    const nEl = document.createElement("span");
    nEl.className = "lrdl-reel-new";
    nEl.textContent = newTxt || "";
    col.append(oEl, nEl);
    wrap.appendChild(col);

    const delay = Math.min(140, delayIdx * 28);
    delayIdx++;
    const exitY = dir > 0 ? "-115%" : "115%";
    const enterY = dir > 0 ? "115%" : "-115%";
    oEl.animate(
      [
        { transform: "translate3d(0,0,0)", opacity: 1 },
        { transform: `translate3d(0,${exitY},0)`, opacity: 0 },
      ],
      { duration: dur, delay, easing: EASE_EXPO, fill: "forwards" }
    );
    nEl.animate(
      [
        { transform: `translate3d(0,${enterY},0)`, opacity: 0 },
        { transform: "translate3d(0,0,0)", opacity: 1 },
      ],
      { duration: dur, delay, easing: EASE_SPRING, fill: "both" }
    );
    colJobs.push({ col, oEl, nEl, hasOld: Boolean(oldTxt), hasNew: Boolean(newTxt), delay });
  });

  if (!("reelOrigAria" in el.dataset)) {
    el.dataset.reelOrigAria = el.hasAttribute("aria-label") ? el.getAttribute("aria-label") : "\0";
  }
  el.setAttribute("aria-label", next);
  el.dataset.reelVal = next;
  el.dataset.reelActive = "1";
  _reelLock.add(el);
  el.textContent = "";
  el.appendChild(wrap);
  _reelLock.delete(el);

  /* Measure intrinsic old/new widths once and smoothly glide each column to exact final width */
  const widths = colJobs.map(({ oEl, nEl, hasOld, hasNew }) => ({
    w0: hasOld ? oEl.getBoundingClientRect().width : 0,
    w1: hasNew ? nEl.getBoundingClientRect().width : 0,
  }));
  colJobs.forEach(({ col, delay }, idx) => {
    const { w0, w1 } = widths[idx];
    if (Math.abs(w1 - w0) < 0.5) return;
    col.style.width = `${w1.toFixed(2)}px`;
    try {
      col.animate(
        [{ width: `${w0.toFixed(2)}px` }, { width: `${w1.toFixed(2)}px` }],
        { duration: dur, delay, easing: EASE_EXPO, fill: "both" }
      );
    } catch { /* noop */ }
  });

  const settleMs = dur + Math.min(140, delayIdx * 28) + 40;
  const tid = setTimeout(() => {
    if (!el.isConnected || el.dataset.reelActive !== "1") return;
    _reelLock.add(el);
    el.textContent = next;
    delete el.dataset.reelActive;
    const orig = el.dataset.reelOrigAria;
    delete el.dataset.reelOrigAria;
    if (orig && orig !== "\0") el.setAttribute("aria-label", orig);
    else el.removeAttribute("aria-label");
    _reelLock.delete(el);
  }, settleMs);
  _reelTimers.set(el, tid);
};

/* Shared smooth height morph for any expanding/collapsing container */
const morphHeight = (el, mutateFn, opts = {}) => {
  if (!el) return typeof mutateFn === "function" ? mutateFn() : undefined;
  const reduced = isReduced() || !el.animate;
  const prevH = reduced ? 0 : el.getBoundingClientRect().height;
  const out = typeof mutateFn === "function" ? mutateFn() : undefined;
  if (reduced || prevH <= 0) return out;
  const nextH = el.getBoundingClientRect().height;
  if (Math.abs(nextH - prevH) < 1.5) return out;
  const prevOv = el.style.overflow;
  el.style.overflow = "hidden";
  try {
    const anim = el.animate(
      [{ height: `${prevH.toFixed(1)}px` }, { height: `${nextH.toFixed(1)}px` }],
      { duration: opts.duration ?? 260, easing: opts.easing || EASE_EXPO }
    );
    const done = () => { el.style.overflow = prevOv; };
    anim.onfinish = done;
    anim.oncancel = done;
  } catch {
    el.style.overflow = prevOv;
  }
  return out;
};

const animEngine = {
  presets: PRESETS,
  play,
  cancel,
  choreograph,
  morph,
  morphHeight,
  spring,
  scrollParallax,
  sequence,
  number,
  progressBar,
  reel,
  isReduced,
};

DS.anim = animEngine;

/* Upgrade DS.text.swap to route through the universal vertical slot-machine reel + size morph */
const _patchTextSwap = () => {
  if (!DS.text || typeof DS.text.swap !== "function" || DS.text.__reelPatched) return;
  const origSwap = DS.text.swap.bind(DS.text);
  DS.text.__reelPatched = true;
  DS.text.swap = (el, next, opts = {}) => {
    if (!el) return origSwap(el, next, opts);
    if (opts.effect === "none" || isReduced()) return origSwap(el, next, opts);
    const str = String(next ?? "");
    if (str.length > 48) return origSwap(el, next, opts);
    reel(el, next, opts);
    return el;
  };
};
_patchTextSwap();

/* Universal MutationObserver: any dynamic number/word update inside outputs, timers,
   counters, prices, stats, or badges automatically rolls vertically like a slot machine */
const REEL_SEL = "output, .stat-v, .cd-tile b, .timer-out, .pg-compact, .bar-read-pct, [data-reel], [data-cart-total], [data-cp-out], .meter-val, .sl-val, .stepper output, [data-rate-out], [data-dt-count], [data-fb-meta]";

let _reelObs = null;
const _initReelObserver = () => {
  if (_reelObs || typeof MutationObserver !== "function" || !document.body) return;
  document.querySelectorAll(REEL_SEL).forEach((el) => {
    if (!_reelPrev.has(el)) _reelPrev.set(el, el.textContent || "");
  });
  _reelObs = new MutationObserver((muts) => {
    if (isReduced() || document.body.classList.contains("bar-is-dragging")) return;
    const seen = new Set();
    for (const m of muts) {
      const target = m.target?.nodeType === 3 ? m.target.parentElement : m.target;
      if (!target || target.closest?.(".lrdl-reel, .bar, .bar-panel, .bar-sidebar")) continue;
      const host = target.closest?.(REEL_SEL);
      if (!host || seen.has(host) || _reelLock.has(host) || host.dataset.reelActive === "1" || host.closest?.(".slider-field")) continue;
      seen.add(host);
      const next = host.textContent || "";
      const prev = _reelPrev.get(host);
      if (prev === undefined) { _reelPrev.set(host, next); continue; }
      if (prev !== next && next.length <= 48) {
        reel(host, next, { prev });
      }
    }
  });
  _reelObs.observe(document.body, { characterData: true, childList: true, subtree: true });
};
if (typeof document !== "undefined") {
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", () => { _patchTextSwap(); _initReelObserver(); }, { once: true });
  else { _patchTextSwap(); _initReelObserver(); }
}

/* Universal tactile button press squash (composite: "add" never overrides centering transforms) */
const press = (el, down = true) => {
  if (!el || isReduced() || typeof el.animate !== "function") return;
  try {
    el.animate(
      down
        ? [{ transform: "scale(1, 1)" }, { transform: "scale(0.94, 0.91)" }]
        : [{ transform: "scale(0.94, 0.91)" }, { transform: "scale(1.03, 1.04)", offset: 0.55 }, { transform: "scale(1, 1)" }],
      { duration: down ? 100 : 240, easing: down ? "cubic-bezier(0.2, 0.8, 0.2, 1)" : EASE_SPRING, composite: "add" }
    );
  } catch { /* noop */ }
};

/* Universal 3D card flip lift & spring settle */
const flipCard = (card, opts = {}) => {
  if (!card || isReduced() || typeof card.animate !== "function") return;
  try {
    const inner = card.querySelector?.(".flip-inner") || card;
    inner.animate(
      [
        { transform: "perspective(800px) scale(1) translateY(0)" },
        { transform: "perspective(800px) scale(1.04) translateY(-6px)", offset: 0.45 },
        { transform: "perspective(800px) scale(1) translateY(0)" },
      ],
      { duration: Number(opts.duration ?? 420), easing: EASE_SPRING, composite: "add" }
    );
  } catch { /* noop */ }
};

/* Universal smooth box expand/collapse for <details>, accordions & collapsible cards */
const toggleBox = (el, forceOpen) => {
  if (!el) return;
  const isDetails = el.tagName === "DETAILS";
  const willOpen = forceOpen !== undefined ? Boolean(forceOpen) : (isDetails ? !el.open : el.hidden);
  if (isReduced() || typeof el.animate !== "function") {
    if (isDetails) el.open = willOpen;
    else el.hidden = !willOpen;
    return;
  }
  if (el.__lrdlBoxAnim) { try { el.__lrdlBoxAnim.cancel(); } catch {} el.__lrdlBoxAnim = null; }
  const h0 = el.getBoundingClientRect().height;
  if (isDetails) {
    if (willOpen) el.open = true;
  } else {
    el.hidden = false;
  }
  const h1 = isDetails && !willOpen
    ? (el.querySelector("summary")?.getBoundingClientRect().height || 44)
    : el.getBoundingClientRect().height;
  if (Math.abs(h1 - h0) < 1) {
    if (isDetails) el.open = willOpen;
    else el.hidden = !willOpen;
    return;
  }
  const prevOv = el.style.overflow;
  el.style.overflow = "hidden";
  const anim = el.animate(
    [
      { height: `${h0.toFixed(1)}px`, opacity: willOpen ? 0.86 : 1 },
      { height: `${h1.toFixed(1)}px`, opacity: willOpen ? 1 : 0.72 },
    ],
    { duration: 280, easing: EASE_EXPO }
  );
  el.__lrdlBoxAnim = anim;
  const done = () => {
    el.__lrdlBoxAnim = null;
    el.style.overflow = prevOv;
    if (isDetails && !willOpen) el.open = false;
    else if (!isDetails && !willOpen) el.hidden = true;
  };
  anim.onfinish = done;
  anim.oncancel = done;
};

/* Universal page / tab-panel transition */
const switchPage = (panel, opts = {}) => {
  if (!panel || isReduced() || typeof panel.animate !== "function") return;
  play(panel, opts.preset || "slide-up", { duration: Number(opts.duration ?? 260) });
};

/* Universal ResizeObserver height morph for dynamically sized containers */
const _sizeMap = new WeakMap();
const watchSize = (el, opts = {}) => {
  if (!el || _sizeMap.has(el) || typeof ResizeObserver !== "function") return () => {};
  let lastH = el.getBoundingClientRect().height;
  const ro = new ResizeObserver((entries) => {
    if (isReduced() || el.__lrdlBoxAnim || el.closest(".bar.is-dragging, .bar.is-morphing")) return;
    const h = entries[0]?.contentRect?.height ?? el.getBoundingClientRect().height;
    if (lastH > 0 && Math.abs(h - lastH) > 4 && Math.abs(h - lastH) < 600) {
      const from = lastH;
      lastH = h;
      try {
        el.animate(
          [{ height: `${from.toFixed(1)}px` }, { height: `${h.toFixed(1)}px` }],
          { duration: Number(opts.duration ?? 240), easing: EASE_EXPO }
        );
      } catch { /* noop */ }
    } else {
      lastH = h;
    }
  });
  ro.observe(el);
  _sizeMap.set(el, ro);
  return () => { ro.disconnect(); _sizeMap.delete(el); };
};

/* Universal spring open/close transition for floating & inline surfaces (select, popover, menu, cards) */
const surface = (el, open, onDone, opts = {}) => {
  if (!el) { onDone?.(); return; }
  const dy = Number(opts.dy ?? 8);
  const scale = Number(opts.scale ?? 0.96);
  if (open) {
    el.hidden = false;
    if (isReduced() || typeof el.animate !== "function") { onDone?.(); return; }
    try {
      const a = el.animate(
        [
          { opacity: 0, transform: `translateY(-${dy}px) scale(${scale})` },
          { opacity: 1, transform: "translateY(0) scale(1)" },
        ],
        { duration: Number(opts.openMs ?? 220), easing: "cubic-bezier(.22,1.28,.36,1)" }
      );
      if (opts.stagger !== false && el.children.length > 1) {
        choreograph(el, ":scope > *", { preset: "slide-up", step: 28, duration: 240 });
      }
      if (onDone) { a.onfinish = onDone; a.oncancel = onDone; }
    } catch { onDone?.(); }
  } else {
    const finish = () => { el.hidden = true; onDone?.(); };
    if (isReduced() || typeof el.animate !== "function") { finish(); return; }
    try {
      const a = el.animate(
        [
          { opacity: 1, transform: "translateY(0) scale(1)" },
          { opacity: 0, transform: `translateY(-${Math.max(4, dy - 2)}px) scale(${Math.min(0.98, scale + 0.01)})` },
        ],
        { duration: Number(opts.closeMs ?? 140), easing: "cubic-bezier(.4,0,1,1)" }
      );
      a.onfinish = finish; a.oncancel = finish;
    } catch { finish(); }
  }
};

/* Universal smooth collapse & hide for dismissible banners, cards, and alerts */
const dismiss = async (el, opts = {}) => {
  if (!el) return;
  if (isReduced()) { el.hidden = true; opts.onDone?.(); return; }
  await DS.resize?.expand?.(el, false, { duration: Number(opts.duration ?? 220) });
  opts.onDone?.();
};

/* Universal slot-machine spin & lock-in for character cells / OTP codes / scrambled reveal */
const spinRoll = (cells, word, opts = {}) => {
  if (!cells || !cells.length) return Promise.resolve();
  const pool = opts.pool || "0123456789ABCDEFGHJKLMNPQRSTUVWXYZ";
  const len = cells.length;
  if (isReduced()) {
    cells.forEach((c, i) => {
      c.value = word[i] || "";
      opts.onLock?.(c, i, word[i] || "");
    });
    opts.onDone?.();
    return Promise.resolve();
  }
  return new Promise((resolve) => {
    cells.forEach((c) => {
      c.classList?.add?.("is-spin");
      opts.onStart?.(c);
    });
    cells.forEach((cell, i) => {
      const iv = setInterval(() => {
        cell.value = pool[Math.floor(Math.random() * pool.length)];
      }, Number(opts.interval ?? 48));
      const lockDelay = Number(opts.baseDelay ?? 260) + i * Number(opts.stepDelay ?? 115);
      setTimeout(() => {
        clearInterval(iv);
        cell.value = word[i] || "";
        cell.classList?.remove?.("is-spin");
        opts.onLock?.(cell, i, word[i] || "");
        play(cell, opts.preset || "pop", { duration: 240 });
        if (i === len - 1) {
          opts.onDone?.();
          resolve();
        }
      }, lockDelay);
    });
  });
};

/* Universal sliding indicator position tracker */
const trackIndicator = (indicator, target, opts = {}) => {
  if (!indicator || !target) return;
  const instant = Boolean(opts.instant || isReduced());
  if (instant) indicator.style.transition = "none";
  indicator.style.width = `${target.offsetWidth}px`;
  indicator.style.height = `${target.offsetHeight}px`;
  indicator.style.transform = `translate3d(${target.offsetLeft}px, ${target.offsetTop}px, 0)`;
  if (instant) { void indicator.offsetWidth; indicator.style.transition = ""; }
};

/* Universal tactile celebration helper (preset + sound/haptic + confetti/sparkle) */
const celebrate = (el, opts = {}) => {
  if (!el) return;
  const preset = opts.anim || opts.preset || "rubber";
  const duration = Number(opts.duration ?? 420);
  play(el, preset, { duration });
  const target = opts.target || opts.host || el;
  if (opts.fx !== false) {
    if (opts.fx === "sparkle") DS.fx?.sparkle?.(target);
    else DS.fx?.confetti?.(target, opts.count ?? 14);
  }
  DS.haptic?.(opts.haptic || "snap", target);
};

/* Expose comprehensive universal API on DS.anim */
Object.assign(animEngine, { press, flipCard, toggleBox, switchPage, watchSize, surface, dismiss, spinRoll, trackIndicator, celebrate });

/* Declarative auto-wiring on DS.wire */
DS.wirer?.((root) => {
  root.querySelectorAll("[data-anim]").forEach((el) => {
    if (el.__lrdlAnim) return;
    el.__lrdlAnim = true;
    const preset = el.dataset.anim || "pop";
    const on = el.dataset.animOn || "click";
    const trigger = () => play(el, preset);
    if (on === "view") {
      DS.component?.onVisible?.(el, trigger, { once: true });
    } else if (on === "hover") {
      el.addEventListener("pointerenter", trigger);
    } else {
      el.addEventListener("click", trigger);
    }
  });

  root.querySelectorAll("[data-choreograph]").forEach((el) => {
    if (el.__lrdlChor) return;
    el.__lrdlChor = true;
    const pattern = el.dataset.choreograph || "cascade";
    const preset = el.dataset.choreographPreset || "slide-up";
    DS.component?.onVisible?.(el, () => choreograph(el, ":scope > *", { pattern, preset }), { once: true });
  });

  root.querySelectorAll("[data-parallax]").forEach((el) => {
    if (el.__lrdlPar) return;
    el.__lrdlPar = true;
    scrollParallax(el, { speed: Number(el.dataset.parallax || -24) });
  });

  /* Universal smooth size watching for dynamic boxes/containers */
  root.querySelectorAll("[data-auto-resize], [data-resize-anim], .lrdl-box[data-smooth-size]").forEach((el) => {
    watchSize(el);
  });

  /* Universal scroll-in entrance animation across EVERY component */
  const UNIV_SEL = [
    ".lrdl-box", ".lrdl-kh", ".lrdl-starburst", ".icon-tile", ".ppl-card",
    ".sw-tile", ".st-pill", ".fb-chip", ".rx-btn", ".lrdl-filterbar",
    ".lrdl-reactions", ".lrdl-people", ".lrdl-icon-set", ".lrdl-img-grid > *",
    ".lrdl-activity > *", ".lrdl-statgrid > *", ".um", ".fold"
  ].join(",");

  if (!isReduced() && typeof IntersectionObserver === "function") {
    if (!window.__lrdlUnivIO) {
      window.__lrdlUnivIO = new IntersectionObserver((entries) => {
        let i = 0;
        for (const entry of entries) {
          if (!entry.isIntersecting) continue;
          const el = entry.target;
          window.__lrdlUnivIO.unobserve(el);
          const delay = Math.min(i * 28, 180);
          i++;
          play(el, "slide-up", { duration: 280, delay });
        }
      }, { threshold: 0.05, rootMargin: "0px 0px -12px 0px" });
    }
    const io = window.__lrdlUnivIO;
    root.querySelectorAll(UNIV_SEL).forEach((el) => {
      if (el.__lrdlUnivIn || el.hasAttribute("data-pin") || el.closest?.("[data-pin]")) return;
      el.__lrdlUnivIn = true;
      io.observe(el);
    });
  }
});

/* Universal delegated interactions: buttons, checkboxes, switches, flips, boxes, tabs */
if (typeof document !== "undefined" && !window.__lrdlUnivTap) {
  window.__lrdlUnivTap = true;
  const BTN_SEL = ".btn, .sel-trigger, .sel-opt, .lrdl-cmdk-btn, .fb-chip, .rx-btn, .sw-tile, .st-pill, .cm-act, .pg-btn, .star-btn, .icon-tile, .ig-tile, .lrdl-notif, .lrdl-cb, .lrdl-radio, .segmented button, .stepper button";

  /* 1. Button press squash & spring release */
  let activePressEl = null;
  document.addEventListener("pointerdown", (e) => {
    if (isReduced()) return;
    const hit = e.target.closest?.(BTN_SEL);
    if (!hit || hit.closest(".bar, lrdl-bar") || hit.disabled || hit.matches("[data-pin], [data-sb], [data-st-btn]")) return;
    activePressEl = hit;
    press(hit, true);
  }, { passive: true });
  const releasePress = () => {
    if (!activePressEl) return;
    const el = activePressEl;
    activePressEl = null;
    press(el, false);
  };
  document.addEventListener("pointerup", releasePress, { passive: true });
  document.addEventListener("pointercancel", releasePress, { passive: true });

  /* 2. Checkboxes, switches & radios spring pop */
  document.addEventListener("change", (e) => {
    if (isReduced()) return;
    const inp = e.target;
    if (!inp?.matches?.('input[type="checkbox"], input[type="radio"]')) return;
    const row = inp.closest?.(".lrdl-cb, .switch, .lrdl-radio, .check-row, .oc-item") || inp;
    play(row, inp.checked ? "pulse" : "pop", { duration: 240 });
    const glyph = row.querySelector?.(".cb-box, .track, .rd-dot");
    if (glyph) play(glyph, "rubber", { duration: 300 });
  }, { passive: true });

  /* 3. Card flipping 3D lift & settle */
  document.addEventListener("click", (e) => {
    if (isReduced()) return;
    const card = e.target.closest?.(".flip, .flip-card, [data-flip]");
    if (card) flipCard(card);
  }, { passive: true });

  /* 4. Boxes expanding & collapsing (<details> without an existing smooth handler) */
  document.addEventListener("click", (e) => {
    const sum = e.target.closest?.("details > summary");
    if (!sum || isReduced()) return;
    const det = sum.parentElement;
    if (!det || det.hasAttribute("data-smooth-details") || det.__lrdlSmooth) return;
    e.preventDefault();
    toggleBox(det);
  });

  /* 5. Pages / tab panels animated transition */
  document.addEventListener("click", (e) => {
    if (isReduced()) return;
    const tab = e.target.closest?.('[role="tab"]');
    if (!tab) return;
    const ctrl = tab.getAttribute("aria-controls");
    if (!ctrl) return;
    const panel = document.getElementById(ctrl);
    if (panel) requestAnimationFrame(() => switchPage(panel));
  }, { passive: true });
}

export { animEngine as anim };
