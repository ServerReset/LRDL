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
  pop: { frames: [{ transform: "scale(0.86)", opacity: 0.4 }, { transform: "scale(1.05)", opacity: 1 }, { transform: "scale(1)", opacity: 1 }], dur: 280, easing: EASE_SPRING },
  bounce: { frames: [{ transform: "translateY(0)" }, { transform: "translateY(-12px)" }, { transform: "translateY(0)" }, { transform: "translateY(-5px)" }, { transform: "translateY(0)" }], dur: 460, easing: EASE_EXPO },
  shake: { frames: [{ transform: "translateX(0)" }, { transform: "translateX(-7px)" }, { transform: "translateX(7px)" }, { transform: "translateX(-5px)" }, { transform: "translateX(4px)" }, { transform: "translateX(0)" }], dur: 340, easing: "ease-in-out" },
  pulse: { frames: [{ transform: "scale(1)" }, { transform: "scale(1.08)" }, { transform: "scale(1)" }], dur: 360, easing: EASE_SPRING },
  wiggle: { frames: [{ transform: "rotate(0deg)" }, { transform: "rotate(-5deg)" }, { transform: "rotate(5deg)" }, { transform: "rotate(-3deg)" }, { transform: "rotate(2deg)" }, { transform: "rotate(0deg)" }], dur: 420, easing: "ease-in-out" },
  rubber: { frames: [{ transform: "scale(1, 1)" }, { transform: "scale(1.16, 0.84)" }, { transform: "scale(0.92, 1.1)" }, { transform: "scale(1.04, 0.96)" }, { transform: "scale(1, 1)" }], dur: 460, easing: "ease-out" },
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

const animEngine = {
  presets: PRESETS,
  play,
  cancel,
  choreograph,
  morph,
  spring,
  scrollParallax,
  sequence,
  number,
  progressBar,
  isReduced,
};

DS.anim = animEngine;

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

  /* Universal scroll-in entrance animation across EVERY component */
  const UNIV_SEL = [
    ".lrdl-box", ".lrdl-kh", ".lrdl-starburst", ".icon-tile", ".ppl-card",
    ".sw-tile", ".st-pill", ".fb-chip", ".rx-btn", ".lrdl-filterbar",
    ".lrdl-reactions", ".lrdl-people", ".lrdl-icon-set", ".lrdl-img-grid > *",
    ".lrdl-activity > *", ".lrdl-statgrid > *", ".um", ".fold"
  ].join(",");

  if (!isReduced() && typeof IntersectionObserver === "function") {
    const io = new IntersectionObserver((entries) => {
      let i = 0;
      for (const entry of entries) {
        if (!entry.isIntersecting) continue;
        const el = entry.target;
        io.unobserve(el);
        const delay = Math.min(i * 28, 220);
        i++;
        play(el, "slide-up", { duration: 300, delay });
      }
    }, { threshold: 0.05, rootMargin: "0px 0px -12px 0px" });
    root.querySelectorAll(UNIV_SEL).forEach((el) => {
      if (el.__lrdlUnivIn) return;
      el.__lrdlUnivIn = true;
      io.observe(el);
    });
  }
});

/* Universal delegated tap/click pop animation for interactive controls */
if (typeof document !== "undefined" && !window.__lrdlUnivTap) {
  window.__lrdlUnivTap = true;
  document.addEventListener("click", (e) => {
    if (isReduced()) return;
    const hit = e.target.closest?.(".btn, .fb-chip, .rx-btn, .sw-tile, .st-pill, .cm-act, .pg-btn, .star-btn, .icon-tile, .ig-tile, .lrdl-notif, .lrdl-cb, .lrdl-radio");
    if (!hit || hit.closest(".bar, lrdl-bar") || hit.disabled) return;
    play(hit, "pop", { duration: 200 });
  }, { passive: true });
}

export { animEngine as anim };
