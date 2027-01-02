/* LRDL v9 — Shared Component Backend Engine.
   Provides every future component with:
   - DS.resize     : Natural size transitions, auto-resize observer, layout FLIP, smooth expand/details, pooled ResizeObserver
   - DS.text       : Word-safe text splitting, reveal animations (rise/wave/pop/blur/type/scramble), morphing text swap, number counters, container-fit display text
   - DS.fx         : Palette-token confetti, sparkles, press ripples, jello squish, magnetic pull, 3D tilt, staggered choreography
   - DS.interact   : Unified press, pointer-capture drag with velocity, directional swipe, WAI-ARIA roving tabindex, long-press
   - DS.component  : One-call component registration (blocks + ownAttrs + wirer), pooled IntersectionObserver, surfaceAttrs, cleanup registry */

import { esc, has } from "./helpers.js";
import { DS } from "./runtime.js";
import { register } from "./blocks.js";
import { registerOwnAttrs } from "./modifiers.js";

const EASE_EXPO = "cubic-bezier(0.16, 1, 0.3, 1)";
const EASE_SPRING = "cubic-bezier(0.22, 1, 0.36, 1)";
const SCRAMBLE_CHARS = "ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789✦◆●▲";

const isReduced = () => Boolean(DS.reduced?.());
const isTouch = () => {
  try { return matchMedia("(pointer: coarse)").matches; } catch { return false; }
};
const isRTL = (el) => {
  try { return getComputedStyle(el || document.documentElement).direction === "rtl"; } catch { return false; }
};
const MAX_PARTICLES = 64;
let _activeParticles = 0;

/* ── Cleanup registry ───────────────────────────────────────────────── */
const _cleanups = new WeakMap();
const registerCleanup = (el, fn) => {
  if (!el || typeof fn !== "function") return () => {};
  let set = _cleanups.get(el);
  if (!set) { set = new Set(); _cleanups.set(el, set); }
  set.add(fn);
  return () => { set.delete(fn); };
};
const disposeElement = (el) => {
  if (!el) return;
  const set = _cleanups.get(el);
  if (set) {
    set.forEach((fn) => { try { fn(); } catch { /* ignore */ } });
    set.clear();
  }
};

/* ── Pooled ResizeObserver & Viewport-Resize Guard ──────────────────── */
const _roCallbacks = new WeakMap();
let _sharedRO = null;
let _vpResizing = false;
let _vpTimer = 0;

if (typeof window !== "undefined") {
  window.addEventListener("resize", () => {
    _vpResizing = true;
    clearTimeout(_vpTimer);
    _vpTimer = setTimeout(() => { _vpResizing = false; }, 180);
  }, { passive: true });
}

const getSharedRO = () => {
  if (_sharedRO || typeof ResizeObserver !== "function") return _sharedRO;
  _sharedRO = new ResizeObserver((entries) => {
    for (const entry of entries) {
      const set = _roCallbacks.get(entry.target);
      if (!set) continue;
      const box = entry.borderBoxSize?.[0];
      const rect = {
        width: box ? box.inlineSize : entry.contentRect.width,
        height: box ? box.blockSize : entry.contentRect.height,
        contentWidth: entry.contentRect.width,
        contentHeight: entry.contentRect.height,
        entry,
      };
      set.forEach((cb) => { try { cb(rect); } catch { /* ignore */ } });
    }
  });
  return _sharedRO;
};

/* ── Pooled IntersectionObserver ────────────────────────────────────── */
const _ioCallbacks = new WeakMap();
let _sharedIO = null;
const getSharedIO = () => {
  if (_sharedIO || typeof IntersectionObserver !== "function") return _sharedIO;
  _sharedIO = new IntersectionObserver((entries) => {
    for (const entry of entries) {
      if (!entry.isIntersecting) continue;
      const list = _ioCallbacks.get(entry.target);
      if (!list) continue;
      for (const item of [...list]) {
        try { item.cb(entry); } catch { /* ignore */ }
        if (item.once) list.delete(item);
      }
      if (!list.size) _sharedIO.unobserve(entry.target);
    }
  }, { threshold: 0.12, rootMargin: "0px 0px -24px 0px" });
  return _sharedIO;
};

/* ═══════════════════════════════════════════════════════════════════════
   1. DS.resize — Natural Resizing & Layout FLIP Engine
   ═══════════════════════════════════════════════════════════════════════ */
const _resizeState = new WeakMap();

const cancelResizeAnim = (el) => {
  const st = _resizeState.get(el);
  if (!st) return;
  try { st.anim?.cancel(); } catch { /* ignore */ }
  if (st.restore) { try { st.restore(); } catch { /* ignore */ } }
  _resizeState.delete(el);
};

const snapshotSiblings = (el) => {
  const parent = el?.parentElement;
  if (!parent) return [];
  return [...parent.children]
    .filter((sib) => sib !== el && sib.offsetParent !== null)
    .map((sib) => ({ el: sib, rect: sib.getBoundingClientRect() }));
};

const animateSiblings = (snaps, duration, easing) => {
  if (isReduced() || !snaps.length) return;
  for (const { el, rect: from } of snaps) {
    if (typeof el.animate !== "function") continue;
    const to = el.getBoundingClientRect();
    const dx = from.left - to.left;
    const dy = from.top - to.top;
    if (Math.abs(dx) < 1 && Math.abs(dy) < 1) continue;
    try { el.__flipAnim?.cancel(); } catch { /* ignore */ }
    el.__flipAnim = el.animate(
      [
        { transform: `translate3d(${dx.toFixed(1)}px, ${dy.toFixed(1)}px, 0)` },
        { transform: "translate3d(0, 0, 0)" },
      ],
      { duration, easing }
    );
    el.__flipAnim.onfinish = () => { el.__flipAnim = null; };
    el.__flipAnim.oncancel = () => { el.__flipAnim = null; };
  }
};

const resizeEngine = {
  observe(el, cb) {
    const ro = getSharedRO();
    if (!el || typeof cb !== "function" || !ro) return () => {};
    let set = _roCallbacks.get(el);
    if (!set) { set = new Set(); _roCallbacks.set(el, set); }
    const first = set.size === 0;
    set.add(cb);
    if (first) ro.observe(el);
    const unsub = () => {
      set.delete(cb);
      if (!set.size) ro.unobserve(el);
    };
    registerCleanup(el, unsub);
    return unsub;
  },

  async transition(el, mutateFn, opts = {}) {
    if (!el) return;
    const {
      axis = "both",
      duration = DS.motion?.dur?.("--dur", 300) || 300,
      easing = EASE_SPRING,
      clip = true,
      flipSiblings = false,
      onDone,
    } = opts;

    const from = el.getBoundingClientRect();
    const sibs = flipSiblings ? snapshotSiblings(el) : [];
    cancelResizeAnim(el);

    if (typeof mutateFn === "function") {
      await mutateFn(el);
    }

    if (isReduced() || typeof el.animate !== "function" || (!from.width && !from.height)) {
      onDone?.();
      DS.spacing?.refresh?.(el.parentElement || document);
      return;
    }

    const to = el.getBoundingClientRect();
    const dw = Math.abs(to.width - from.width);
    const dh = Math.abs(to.height - from.height);
    const animW = (axis === "both" || axis === "width") && dw >= 1.5;
    const animH = (axis === "both" || axis === "height") && dh >= 1.5;

    if (flipSiblings) animateSiblings(sibs, duration, easing);

    if (!animW && !animH) {
      onDone?.();
      return;
    }

    const prevOverflow = el.style.overflow;
    const prevWillChange = el.style.willChange;
    if (clip) el.style.overflow = "hidden";
    el.style.willChange = animW && animH ? "width, height" : animW ? "width" : "height";
    el.classList.add("is-resizing");

    const f0 = {};
    const f1 = {};
    if (animW) { f0.width = `${from.width.toFixed(1)}px`; f1.width = `${to.width.toFixed(1)}px`; }
    if (animH) { f0.height = `${from.height.toFixed(1)}px`; f1.height = `${to.height.toFixed(1)}px`; }

    const restore = () => {
      el.style.overflow = prevOverflow;
      el.style.willChange = prevWillChange;
      el.classList.remove("is-resizing");
    };

    const anim = el.animate([f0, f1], { duration, easing });
    _resizeState.set(el, { anim, restore });

    const cleanup = () => {
      if (_resizeState.get(el)?.anim === anim) {
        restore();
        _resizeState.delete(el);
      }
    };
    anim.oncancel = cleanup;
    try {
      await anim.finished;
      cleanup();
      DS.spacing?.refresh?.(el.parentElement || document);
      onDone?.();
    } catch {
      cleanup();
    }
  },

  auto(el, opts = {}) {
    if (!el || el.__lrdlAutoResize) return () => {};
    el.__lrdlAutoResize = true;
    const axis = opts.axis || el.dataset.autoResize || "both";
    const duration = opts.duration || Number(el.dataset.resizeDur) || 300;
    const easing = opts.easing || EASE_SPRING;
    const flipSiblings = Boolean(opts.flipSiblings || el.hasAttribute("data-resize-siblings"));

    let last = el.getBoundingClientRect();
    let pending = false;

    const checkAndAnimate = () => {
      pending = false;
      if (!el.isConnected || _vpResizing || isReduced() || typeof el.animate !== "function") {
        last = el.getBoundingClientRect();
        return;
      }
      const curState = _resizeState.get(el);
      const from = curState ? el.getBoundingClientRect() : last;
      if (curState) cancelResizeAnim(el);
      const to = el.getBoundingClientRect();
      last = to;

      const dw = Math.abs(to.width - from.width);
      const dh = Math.abs(to.height - from.height);
      const animW = (axis === "both" || axis === "width" || axis === "") && dw >= 2;
      const animH = (axis === "both" || axis === "height" || axis === "") && dh >= 2;
      if (!animW && !animH) return;

      const f0 = {};
      const f1 = {};
      if (animW) { f0.width = `${from.width.toFixed(1)}px`; f1.width = `${to.width.toFixed(1)}px`; }
      if (animH) { f0.height = `${from.height.toFixed(1)}px`; f1.height = `${to.height.toFixed(1)}px`; }

      const prevOverflow = el.style.overflow;
      el.style.overflow = "hidden";
      el.classList.add("is-resizing");
      const restore = () => {
        el.style.overflow = prevOverflow;
        el.classList.remove("is-resizing");
        last = el.getBoundingClientRect();
      };
      const anim = el.animate([f0, f1], { duration, easing });
      _resizeState.set(el, { anim, restore });
      anim.onfinish = () => {
        if (_resizeState.get(el)?.anim === anim) {
          restore();
          _resizeState.delete(el);
        }
        if (flipSiblings) DS.spacing?.refresh?.(el.parentElement || document);
      };
      anim.oncancel = () => {
        if (_resizeState.get(el)?.anim === anim) {
          restore();
          _resizeState.delete(el);
        }
      };
    };

    const schedule = () => {
      if (pending || _vpResizing) return;
      pending = true;
      queueMicrotask(checkAndAnimate);
    };

    const mo = new MutationObserver((records) => {
      for (const r of records) {
        if (r.type === "attributes" && r.target === el && (r.attributeName === "style" || r.attributeName === "class")) {
          if (el.classList.contains("is-resizing")) return;
        }
      }
      schedule();
    });
    mo.observe(el, { childList: true, subtree: true, characterData: true, attributes: true, attributeFilter: ["class", "hidden", "open", "data-state", "data-size", "aria-expanded"] });

    const unsubRO = resizeEngine.observe(el, (rect) => {
      if (_vpResizing) { last = el.getBoundingClientRect(); return; }
      if (!_resizeState.get(el)) {
        const cur = el.getBoundingClientRect();
        if (Math.abs(cur.width - last.width) < 1.5 && Math.abs(cur.height - last.height) < 1.5) return;
        last = cur;
      }
    });

    const stop = () => {
      mo.disconnect();
      unsubRO();
      cancelResizeAnim(el);
      el.__lrdlAutoResize = false;
    };
    registerCleanup(el, stop);
    return stop;
  },

  async flipGroup(container, mutateFn, opts = {}) {
    if (!container) return;
    const {
      selector = ":scope > *",
      duration = 320,
      easing = EASE_SPRING,
      stagger = 0,
    } = opts;

    const beforeMap = new Map();
    container.querySelectorAll(selector).forEach((child) => {
      if (child.offsetParent !== null) beforeMap.set(child, child.getBoundingClientRect());
    });

    if (typeof mutateFn === "function") await mutateFn(container);
    if (isReduced()) return;

    const children = [...container.querySelectorAll(selector)];
    children.forEach((child, idx) => {
      if (typeof child.animate !== "function") return;
      const to = child.getBoundingClientRect();
      const from = beforeMap.get(child);
      if (from) {
        const dx = from.left - to.left;
        const dy = from.top - to.top;
        const sx = to.width > 0 ? from.width / to.width : 1;
        const sy = to.height > 0 ? from.height / to.height : 1;
        if (Math.abs(dx) < 1 && Math.abs(dy) < 1 && Math.abs(sx - 1) < 0.01 && Math.abs(sy - 1) < 0.01) return;
        try { child.__flipAnim?.cancel(); } catch { /* ignore */ }
        child.style.transformOrigin = "top left";
        child.__flipAnim = child.animate(
          [
            { transform: `translate3d(${dx.toFixed(1)}px, ${dy.toFixed(1)}px, 0) scale(${sx.toFixed(3)}, ${sy.toFixed(3)})` },
            { transform: "translate3d(0, 0, 0) scale(1, 1)" },
          ],
          { duration, delay: stagger ? Math.min(idx * stagger, 180) : 0, easing }
        );
        child.__flipAnim.onfinish = () => { child.style.transformOrigin = ""; child.__flipAnim = null; };
        child.__flipAnim.oncancel = () => { child.style.transformOrigin = ""; child.__flipAnim = null; };
      } else {
        child.animate(
          [
            { opacity: 0, transform: "translate3d(0, 10px, 0) scale(0.95)" },
            { opacity: 1, transform: "translate3d(0, 0, 0) scale(1)" },
          ],
          { duration: Math.round(duration * 0.85), delay: stagger ? Math.min(idx * stagger, 160) : 0, easing, fill: "backwards" }
        );
      }
    });
    DS.spacing?.refresh?.(container);
  },

  async expand(el, open, opts = {}) {
    if (!el) return;
    const { duration = 280, easing = EASE_SPRING } = opts;
    cancelResizeAnim(el);

    if (isReduced() || typeof el.animate !== "function") {
      el.hidden = !open;
      return;
    }

    if (open) {
      el.hidden = false;
      const targetH = el.scrollHeight;
      const prevOverflow = el.style.overflow;
      el.style.overflow = "hidden";
      const restore = () => { el.style.overflow = prevOverflow; };
      const anim = el.animate(
        [
          { height: "0px", opacity: 0 },
          { height: `${targetH}px`, opacity: 1 },
        ],
        { duration, easing }
      );
      _resizeState.set(el, { anim, restore });
      const cleanupOpen = () => { if (_resizeState.get(el)?.anim === anim) { restore(); _resizeState.delete(el); } };
      anim.oncancel = cleanupOpen;
      try { await anim.finished; cleanupOpen(); } catch { cleanupOpen(); }
    } else {
      const startH = el.getBoundingClientRect().height;
      const prevOverflow = el.style.overflow;
      el.style.overflow = "hidden";
      const restore = () => { el.style.overflow = prevOverflow; };
      const anim = el.animate(
        [
          { height: `${startH.toFixed(1)}px`, opacity: 1 },
          { height: "0px", opacity: 0 },
        ],
        { duration: Math.round(duration * 0.85), easing: EASE_EXPO }
      );
      _resizeState.set(el, { anim, restore });
      const cleanupClose = (hide) => {
        if (_resizeState.get(el)?.anim === anim) {
          if (hide) el.hidden = true;
          restore();
          _resizeState.delete(el);
        }
      };
      anim.oncancel = () => cleanupClose(false);
      try { await anim.finished; cleanupClose(true); } catch { cleanupClose(false); }
    }
  },

  setDetailsOpen(detailsEl, wantOpen) {
    if (!detailsEl) return;
    const summary = detailsEl.querySelector(":scope > summary");
    const body = detailsEl.querySelector(":scope > .fold-body") || detailsEl.querySelector(":scope > *:not(summary)");
    if (!summary) { detailsEl.open = Boolean(wantOpen); return; }
    const targetOpen = Boolean(wantOpen);
    if (isReduced() || typeof detailsEl.animate !== "function") {
      detailsEl.classList.remove("is-closing");
      detailsEl.open = targetOpen;
      return;
    }
    const startH = detailsEl.getBoundingClientRect().height;
    cancelResizeAnim(detailsEl);
    try { detailsEl.__lrdlBodyAnim?.cancel(); } catch { /* ignore */ }
    detailsEl.__lrdlBodyAnim = null;
    const cs = getComputedStyle(detailsEl);
    const closedH = summary.getBoundingClientRect().height +
      parseFloat(cs.paddingTop || 0) +
      parseFloat(cs.paddingBottom || 0) +
      parseFloat(cs.borderTopWidth || 0) +
      parseFloat(cs.borderBottomWidth || 0);
    const prevOv = detailsEl.style.overflow;
    detailsEl.style.overflow = "hidden";
    const restore = () => {
      detailsEl.style.overflow = prevOv;
      detailsEl.classList.remove("is-closing");
    };
    if (targetOpen) {
      detailsEl.classList.remove("is-closing");
      detailsEl.open = true;
      const endH = detailsEl.getBoundingClientRect().height;
      const anim = detailsEl.animate(
        [{ height: `${startH.toFixed(1)}px` }, { height: `${endH.toFixed(1)}px` }],
        { duration: 280, easing: EASE_EXPO }
      );
      if (body && typeof body.animate === "function") {
        detailsEl.__lrdlBodyAnim = body.animate(
          [
            { opacity: 0, transform: "translate3d(0, -6px, 0)" },
            { opacity: 1, transform: "translate3d(0, 0, 0)" },
          ],
          { duration: 240, easing: EASE_EXPO }
        );
      }
      _resizeState.set(detailsEl, { anim, restore });
      const done = () => { if (_resizeState.get(detailsEl)?.anim === anim) { restore(); _resizeState.delete(detailsEl); } };
      anim.onfinish = done;
      anim.oncancel = done;
    } else {
      detailsEl.classList.add("is-closing");
      const anim = detailsEl.animate(
        [{ height: `${startH.toFixed(1)}px` }, { height: `${closedH.toFixed(1)}px` }],
        { duration: 220, easing: EASE_EXPO }
      );
      if (body && typeof body.animate === "function") {
        detailsEl.__lrdlBodyAnim = body.animate(
          [
            { opacity: 1, transform: "translate3d(0, 0, 0)" },
            { opacity: 0, transform: "translate3d(0, -4px, 0)" },
          ],
          { duration: 160, easing: "ease-out" }
        );
      }
      _resizeState.set(detailsEl, { anim, restore });
      anim.onfinish = () => {
        if (_resizeState.get(detailsEl)?.anim === anim) {
          detailsEl.open = false;
          restore();
          _resizeState.delete(detailsEl);
        }
      };
      anim.oncancel = () => {
        if (_resizeState.get(detailsEl)?.anim === anim) {
          restore();
          _resizeState.delete(detailsEl);
        }
      };
    }
  },
  smoothDetails(detailsEl) {
    if (!detailsEl || detailsEl.__lrdlSmoothDet) return;
    detailsEl.__lrdlSmoothDet = true;
    const summary = detailsEl.querySelector(":scope > summary");
    if (!summary) return;
    summary.addEventListener("click", (e) => {
      if (isReduced() || typeof detailsEl.animate !== "function") return;
      e.preventDefault();
      DS.haptic?.("tick", summary);
      const isClosing = detailsEl.classList.contains("is-closing");
      const wantOpen = isClosing ? true : !detailsEl.open;
      resizeEngine.setDetailsOpen(detailsEl, wantOpen);
    });
  },
};

/* ═══════════════════════════════════════════════════════════════════════
   2. DS.text — Accessible Text Animation, Morph & Auto-Fit Engine
   ═══════════════════════════════════════════════════════════════════════ */
const textEngine = {
  split(el, mode = "words") {
    if (!el) return [];
    const raw = el.__lrdlRawText ?? el.textContent ?? "";
    el.__lrdlRawText = raw;
    if (!el.getAttribute("aria-label")) el.setAttribute("aria-label", raw.trim());
    el.dataset.textSplit = mode;

    const tokens = raw.split(/(\s+)/);
    let idx = 0;
    const html = tokens.map((tok) => {
      if (!tok) return "";
      if (/^\s+$/.test(tok)) return tok;
      if (mode === "chars") {
        const chars = [...tok].map((ch) => `<span class="lrdl-ch" aria-hidden="true" style="--i:${idx++}">${esc(ch)}</span>`).join("");
        return `<span class="lrdl-word" aria-hidden="true">${chars}</span>`;
      }
      return `<span class="lrdl-word" aria-hidden="true"><span class="lrdl-tok" style="--i:${idx++}">${esc(tok)}</span></span>`;
    }).join("");

    el.innerHTML = html;
    el.style.setProperty("--n", String(idx));
    return [...el.querySelectorAll(mode === "chars" ? ".lrdl-ch" : ".lrdl-tok")];
  },

  revert(el) {
    if (!el || typeof el.__lrdlRawText !== "string") return;
    el.textContent = el.__lrdlRawText;
    delete el.dataset.textSplit;
  },

  reveal(el, opts = {}) {
    if (!el) return () => {};
    if (typeof el.__textCancel === "function") { el.__textCancel(); el.__textCancel = null; }
    const mode = String(opts.mode || el.dataset.textAnim || "rise").toLowerCase();
    const duration = opts.duration || 380;
    const stagger = opts.stagger ?? (mode === "wave" || mode === "pop" ? 24 : 32);
    const raw = el.__lrdlRawText ?? el.textContent ?? "";
    el.__lrdlRawText = raw;

    if (isReduced()) {
      el.textContent = raw;
      return () => {};
    }

    if (mode === "type") {
      el.setAttribute("aria-label", raw.trim());
      let i = 0;
      let timer = 0;
      const stepMs = Math.max(14, Math.min(48, Math.round((opts.duration || 650) / Math.max(1, raw.length))));
      const run = () => {
        i++;
        el.textContent = raw.slice(0, i);
        if (i < raw.length) timer = setTimeout(run, stepMs);
        else if (opts.haptic) DS.haptic?.("tick", el);
      };
      el.textContent = "";
      run();
      const cancel = () => { clearTimeout(timer); el.textContent = raw; };
      el.__textCancel = cancel;
      return cancel;
    }

    if (mode === "scramble") {
      el.setAttribute("aria-label", raw.trim());
      const len = raw.length;
      const start = performance.now();
      const totalMs = opts.duration || 520;
      let raf = 0;
      const frame = (now) => {
        const p = Math.min(1, (now - start) / totalMs);
        const locked = Math.floor(p * len);
        let out = "";
        for (let i = 0; i < len; i++) {
          const ch = raw[i];
          if (i < locked || /\s/.test(ch)) out += ch;
          else out += SCRAMBLE_CHARS[(i * 7 + Math.floor(now / 36)) % SCRAMBLE_CHARS.length];
        }
        el.textContent = out;
        if (p < 1) raf = requestAnimationFrame(frame);
        else { el.textContent = raw; if (opts.haptic) DS.haptic?.("tick", el); }
      };
      raf = requestAnimationFrame(frame);
      const cancel = () => { cancelAnimationFrame(raf); el.textContent = raw; };
      el.__textCancel = cancel;
      return cancel;
    }

    const splitMode = opts.split || (mode === "wave" || mode === "pop" ? "chars" : "words");
    const units = textEngine.split(el, splitMode);
    const anims = [];

    const framesFor = {
      rise: [
        { opacity: 0, transform: "translate3d(0, 0.55em, 0)" },
        { opacity: 1, transform: "translate3d(0, 0, 0)" },
      ],
      wave: [
        { transform: "translate3d(0, 0, 0) rotate(0deg)" },
        { transform: "translate3d(0, -0.34em, 0) rotate(-5deg)", offset: 0.38 },
        { transform: "translate3d(0, 0.08em, 0) rotate(3deg)", offset: 0.72 },
        { transform: "translate3d(0, 0, 0) rotate(0deg)" },
      ],
      pop: [
        { opacity: 0, transform: "scale(0.65) translate3d(0, 0.2em, 0)" },
        { opacity: 1, transform: "scale(1.08) translate3d(0, -0.05em, 0)", offset: 0.65 },
        { opacity: 1, transform: "scale(1) translate3d(0, 0, 0)" },
      ],
      blur: [
        { opacity: 0, filter: "blur(6px)", transform: "translate3d(0, 4px, 0)" },
        { opacity: 1, filter: "blur(0px)", transform: "translate3d(0, 0, 0)" },
      ],
    }[mode] || [
      { opacity: 0, transform: "translate3d(0, 0.4em, 0)" },
      { opacity: 1, transform: "translate3d(0, 0, 0)" },
    ];

    units.forEach((u, i) => {
      if (typeof u.animate !== "function") return;
      const a = u.animate(framesFor, {
        duration,
        delay: Math.min(i * stagger, 420),
        easing: mode === "wave" || mode === "pop" ? EASE_SPRING : EASE_EXPO,
        fill: "backwards",
      });
      anims.push(a);
    });
    if (opts.haptic) DS.haptic?.("tick", el);

    const cancel = () => { anims.forEach((a) => { try { a.cancel(); } catch { /* ignore */ } }); };
    el.__textCancel = cancel;
    return cancel;
  },

  async swap(el, nextText, opts = {}) {
    if (!el) return;
    const {
      effect = "slide",
      resize = true,
      duration = 220,
      haptic = false,
      resizeTarget = el,
    } = opts;
    const str = String(nextText ?? "");
    const applyText = () => {
      el.__lrdlRawText = str;
      el.textContent = str;
      if (el.hasAttribute("aria-label")) el.setAttribute("aria-label", str.trim());
    };

    if (isReduced() || typeof el.animate !== "function") {
      applyText();
      return;
    }

    if (effect === "scramble" || effect === "type") {
      if (resize) {
        await resizeEngine.transition(resizeTarget, applyText, { duration: duration + 60 });
      } else {
        applyText();
      }
      textEngine.reveal(el, { mode: effect, duration: Math.max(260, duration * 1.6), haptic });
      return;
    }

    const outFrames = effect === "flip"
      ? [{ opacity: 1, transform: "rotateX(0deg)" }, { opacity: 0, transform: "rotateX(-70deg)" }]
      : effect === "fade"
        ? [{ opacity: 1 }, { opacity: 0 }]
        : [{ opacity: 1, transform: "translate3d(0, 0, 0)" }, { opacity: 0, transform: "translate3d(0, -6px, 0)" }];
    const inFrames = effect === "flip"
      ? [{ opacity: 0, transform: "rotateX(70deg)" }, { opacity: 1, transform: "rotateX(0deg)" }]
      : effect === "fade"
        ? [{ opacity: 0 }, { opacity: 1 }]
        : [{ opacity: 0, transform: "translate3d(0, 7px, 0)" }, { opacity: 1, transform: "translate3d(0, 0, 0)" }];

    try { await el.animate(outFrames, { duration: Math.round(duration * 0.45), easing: EASE_EXPO }).finished; } catch { /* ignore */ }

    if (resize) {
      await resizeEngine.transition(resizeTarget, applyText, { duration });
    } else {
      applyText();
    }

    el.animate(inFrames, { duration: Math.round(duration * 0.75), easing: EASE_SPRING, fill: "backwards" });
    if (haptic) DS.haptic?.("tick", el);
  },

  count(el, to, opts = {}) {
    if (!el) return () => {};
    const target = Number(to ?? el.dataset.countTo ?? 0);
    const startVal = opts.from ?? Number(el.dataset.countFrom ?? 0);
    const decimals = opts.decimals ?? Number(el.dataset.countDecimals ?? 0);
    const prefix = opts.prefix ?? (el.dataset.countPrefix || "");
    const suffix = opts.suffix ?? (el.dataset.countSuffix || "");
    const duration = opts.duration ?? 720;
    const fmt = (n) => {
      const fixed = decimals > 0 ? n.toFixed(decimals) : String(Math.round(n));
      return prefix + (opts.format === false ? fixed : Number(fixed).toLocaleString(undefined, { minimumFractionDigits: decimals, maximumFractionDigits: decimals })) + suffix;
    };

    if (isReduced()) {
      el.textContent = fmt(target);
      return () => {};
    }

    const t0 = performance.now();
    let raf = 0;
    const tick = (now) => {
      const p = Math.min(1, (now - t0) / duration);
      const eased = 1 - Math.pow(1 - p, 4);
      el.textContent = fmt(startVal + (target - startVal) * eased);
      if (p < 1) raf = requestAnimationFrame(tick);
      else {
        el.textContent = fmt(target);
        if (opts.haptic) DS.haptic?.("tick", el);
      }
    };
    raf = requestAnimationFrame(tick);
    const cancel = () => cancelAnimationFrame(raf);
    registerCleanup(el, cancel);
    return cancel;
  },

  fit(el, opts = {}) {
    if (!el || el.__lrdlTextFit) return () => {};
    el.__lrdlTextFit = true;
    const spec = (el.dataset.textFit || "").split(",").map((x) => parseFloat(x.trim())).filter(Number.isFinite);
    const min = opts.min ?? spec[0] ?? 18;
    const max = opts.max ?? spec[1] ?? 92;
    const ratio = opts.ratio ?? spec[2] ?? 0.11;

    const recalc = () => {
      const host = el.parentElement || el;
      const w = host.clientWidth;
      if (!w) return;
      let size = Math.max(min, Math.min(max, w * ratio));
      el.style.fontSize = `${size.toFixed(1)}px`;
      let guard = 0;
      while (el.scrollWidth > w + 1 && size > min && guard++ < 14) {
        size = Math.max(min, size * (w / Math.max(w + 1, el.scrollWidth)) * 0.98);
        el.style.fontSize = `${size.toFixed(1)}px`;
      }
    };
    const unsub = resizeEngine.observe(el.parentElement || el, recalc);
    recalc();
    document.fonts?.ready?.then(() => { if (el.isConnected) recalc(); }).catch(() => {});
    return unsub;
  },
};

/* ═══════════════════════════════════════════════════════════════════════
   3. DS.fx — Shared Celebration, Tactile & Motion Choreography Engine
   ═══════════════════════════════════════════════════════════════════════ */
const fxEngine = {
  confetti(originEl, opts = {}) {
    DS.haptic?.(opts.haptic || "success", originEl);
    if (!originEl || isReduced()) return;
    const r = originEl.getBoundingClientRect();
    const cx = r.left + r.width / 2;
    const cy = r.top + r.height / 2;
    const budget = Math.max(0, MAX_PARTICLES - _activeParticles);
    const count = Math.min(opts.count ?? 24, budget);
    if (!count) return;
    const colors = opts.colors || ["var(--rust)", "var(--sun)", "var(--sky)", "var(--mint)", "var(--ink)"];
    for (let i = 0; i < count; i++) {
      _activeParticles++;
      const p = document.createElement("span");
      const ang = (Math.PI * 2 * i) / count + (Math.random() - 0.5) * 0.45;
      const dist = (opts.minDist ?? 54) + Math.random() * (opts.spread ?? 84);
      const shape = i % 3 === 0 ? " is-round" : i % 3 === 1 ? " is-strip" : "";
      p.className = `lrdl-fx-confetti${shape}`;
      p.style.left = `${cx}px`;
      p.style.top = `${cy}px`;
      p.style.background = colors[i % colors.length];
      p.style.setProperty("--dx", `${(Math.cos(ang) * dist).toFixed(1)}px`);
      p.style.setProperty("--dy", `${(Math.sin(ang) * dist - 38).toFixed(1)}px`);
      p.style.setProperty("--rot", `${(Math.random() * 640 - 320).toFixed(0)}deg`);
      document.body.appendChild(p);
      setTimeout(() => { p.remove(); _activeParticles = Math.max(0, _activeParticles - 1); }, 820);
    }
  },

  sparkle(originEl, opts = {}) {
    DS.haptic?.(opts.haptic || "select", originEl);
    if (!originEl || isReduced()) return;
    const r = originEl.getBoundingClientRect();
    const cx = r.left + r.width / 2;
    const cy = r.top + r.height / 2;
    const budget = Math.max(0, MAX_PARTICLES - _activeParticles);
    const count = Math.min(opts.count ?? 12, budget);
    if (!count) return;
    const colors = opts.colors || ["var(--rust)", "var(--sun)", "var(--sky)", "var(--mint)"];
    for (let i = 0; i < count; i++) {
      _activeParticles++;
      const p = document.createElement("span");
      const ang = (Math.PI * 2 * i) / count + (Math.random() - 0.5) * 0.4;
      const dist = 34 + Math.random() * 44;
      p.className = "lrdl-fx-sparkle";
      p.textContent = i % 2 === 0 ? "✦" : "★";
      p.style.left = `${cx}px`;
      p.style.top = `${cy}px`;
      p.style.color = colors[i % colors.length];
      p.style.setProperty("--dx", `${(Math.cos(ang) * dist).toFixed(1)}px`);
      p.style.setProperty("--dy", `${(Math.sin(ang) * dist - 10).toFixed(1)}px`);
      p.style.setProperty("--rot", `${(Math.random() * 360 - 180).toFixed(0)}deg`);
      document.body.appendChild(p);
      setTimeout(() => { p.remove(); _activeParticles = Math.max(0, _activeParticles - 1); }, 740);
    }
  },

  ripple(el, event) {
    if (!el || isReduced()) return;
    const r = el.getBoundingClientRect();
    const size = Math.max(r.width, r.height) * 1.4;
    const x = event ? event.clientX - r.left : r.width / 2;
    const y = event ? event.clientY - r.top : r.height / 2;
    const wave = document.createElement("span");
    wave.className = "lrdl-fx-ripple";
    wave.style.cssText = `width:${size}px;height:${size}px;left:${x}px;top:${y}px;`;
    el.classList.add("lrdl-ripple-host");
    el.appendChild(wave);
    setTimeout(() => wave.remove(), 520);
  },

  jello(el) {
    if (!el) return;
    DS.haptic?.("tap", el);
    if (isReduced()) return;
    el.classList.remove("lrdl-is-jello");
    void el.offsetWidth;
    el.classList.add("lrdl-is-jello");
    clearTimeout(el.__jelloT);
    el.__jelloT = setTimeout(() => el.classList.remove("lrdl-is-jello"), 650);
  },

  magnetField(host, els, opts = {}) {
    if (!host || !els?.length) return () => {};
    const maxX = opts.maxX ?? 10;
    const maxY = opts.maxY ?? 8;
    const gain = opts.gain ?? 0.08;
    let raf = 0, lastX = 0, lastY = 0;
    const flush = () => {
      raf = 0;
      if (isReduced()) return;
      const rects = els.map((el) => el.getBoundingClientRect());
      for (let i = 0; i < els.length; i++) {
        const r = rects[i];
        const dx = Math.max(-maxX, Math.min(maxX, (lastX - (r.left + r.width / 2)) * gain));
        const dy = Math.max(-maxY, Math.min(maxY, (lastY - (r.top + r.height / 2)) * gain));
        els[i].style.transform = `translate3d(${dx.toFixed(1)}px, ${dy.toFixed(1)}px, 0)`;
      }
    };
    const onMove = (e) => {
      if (isReduced()) return;
      lastX = e.clientX; lastY = e.clientY;
      if (opts.immediate) { flush(); return; }
      if (!raf) raf = requestAnimationFrame(flush);
    };
    const onLeave = () => {
      if (raf) { cancelAnimationFrame(raf); raf = 0; }
      for (const el of els) el.style.transform = "";
    };
    host.addEventListener("pointermove", onMove, { passive: true });
    host.addEventListener("pointerleave", onLeave, { passive: true });
    const stop = () => {
      onLeave();
      host.removeEventListener("pointermove", onMove);
      host.removeEventListener("pointerleave", onLeave);
    };
    DS.component?.cleanup?.(host, stop);
    return stop;
  },

  magnetic(el, opts = {}) {
    if (!el || el.__lrdlMag) return () => {};
    el.__lrdlMag = true;
    const strength = opts.strength ?? (Number(el.dataset.magnetic) || 7);
    const onMove = (e) => {
      if (isReduced() || isTouch() || e.pointerType === "touch") return;
      const r = el.getBoundingClientRect();
      if (!r.width || !r.height) return;
      const dx = ((e.clientX - (r.left + r.width / 2)) / (r.width / 2)) * strength;
      const dy = ((e.clientY - (r.top + r.height / 2)) / (r.height / 2)) * (strength * 0.72);
      el.style.transform = `translate3d(${dx.toFixed(1)}px, ${dy.toFixed(1)}px, 0)`;
    };
    const onLeave = () => { el.style.transform = ""; };
    el.addEventListener("pointermove", onMove);
    el.addEventListener("pointerleave", onLeave);
    const stop = () => {
      el.removeEventListener("pointermove", onMove);
      el.removeEventListener("pointerleave", onLeave);
      el.style.transform = "";
      el.__lrdlMag = false;
    };
    registerCleanup(el, stop);
    return stop;
  },

  tilt3d(el, opts = {}) {
    if (!el || el.__lrdlTilt) return () => {};
    el.__lrdlTilt = true;
    const max = opts.max ?? (Number(el.dataset.tilt3d) || 7);
    const onMove = (e) => {
      if (isReduced() || isTouch() || e.pointerType === "touch") return;
      const r = el.getBoundingClientRect();
      if (!r.width || !r.height) return;
      const px = (e.clientX - r.left) / r.width;
      const py = (e.clientY - r.top) / r.height;
      const ry = (px - 0.5) * max * 2;
      const rx = (0.5 - py) * max * 2;
      el.style.setProperty("--glare-x", `${(px * 100).toFixed(1)}%`);
      el.style.setProperty("--glare-y", `${(py * 100).toFixed(1)}%`);
      el.style.transform = `perspective(800px) rotateX(${rx.toFixed(2)}deg) rotateY(${ry.toFixed(2)}deg) translate3d(0, -2px, 0)`;
    };
    const onLeave = () => { el.style.transform = ""; };
    el.addEventListener("pointermove", onMove);
    el.addEventListener("pointerleave", onLeave);
    const stop = () => {
      el.removeEventListener("pointermove", onMove);
      el.removeEventListener("pointerleave", onLeave);
      el.style.transform = "";
      el.__lrdlTilt = false;
    };
    registerCleanup(el, stop);
    return stop;
  },

  stagger(elements, opts = {}) {
    const list = [...(elements || [])].filter(Boolean);
    if (!list.length || isReduced()) return [];
    const { dx = 0, dy = 8, stagger = 24, duration = 260, easing = EASE_SPRING } = opts;
    return list.map((el, i) => {
      if (typeof el.animate !== "function") return null;
      return el.animate(
        [
          { opacity: 0, transform: `translate3d(${dx}px, ${dy}px, 0)` },
          { opacity: 1, transform: "translate3d(0, 0, 0)" },
        ],
        { duration, delay: Math.min(i * stagger, 280), easing, fill: "backwards" }
      );
    }).filter(Boolean);
  },
};

/* ═══════════════════════════════════════════════════════════════════════
   4. DS.interact — Unified Native-Feel Interaction Primitives
   ═══════════════════════════════════════════════════════════════════════ */
const interactEngine = {
  press(el, opts = {}) {
    if (!el || el.__lrdlPress) return () => {};
    el.__lrdlPress = true;
    const hapticKind = opts.haptic || el.dataset.haptic || "tap";
    const onClick = (e) => {
      DS.haptic?.(hapticKind, el);
      opts.onPress?.(e);
    };
    const onKey = (e) => {
      if (el.tagName === "BUTTON" || el.tagName === "A") return;
      if (e.key === "Enter" || e.key === " ") {
        e.preventDefault();
        onClick(e);
      }
    };
    el.addEventListener("click", onClick);
    el.addEventListener("keydown", onKey);
    const stop = () => {
      el.removeEventListener("click", onClick);
      el.removeEventListener("keydown", onKey);
      el.__lrdlPress = false;
    };
    registerCleanup(el, stop);
    return stop;
  },

  drag(el, opts = {}) {
    if (!el) return () => {};
    const { axis = "both", onStart, onMove, onEnd } = opts;
    let pid = null, sx = 0, sy = 0, lx = 0, ly = 0, lt = 0, vx = 0, vy = 0;

    const onDown = (e) => {
      if (e.pointerType === "mouse" && e.button !== 0) return;
      pid = e.pointerId;
      sx = lx = e.clientX;
      sy = ly = e.clientY;
      lt = performance.now();
      vx = vy = 0;
      try { el.setPointerCapture?.(pid); } catch { /* ignore */ }
      DS.haptic?.("drag", el);
      onStart?.({ x: sx, y: sy, event: e });
    };
    const onPMove = (e) => {
      if (e.pointerId !== pid) return;
      const now = performance.now();
      const dt = Math.max(0.008, (now - lt) / 1000);
      const nx = e.clientX, ny = e.clientY;
      vx = vx * 0.55 + ((nx - lx) / dt) * 0.45;
      vy = vy * 0.55 + ((ny - ly) / dt) * 0.45;
      lx = nx; ly = ny; lt = now;
      const dx = axis === "y" ? 0 : nx - sx;
      const dy = axis === "x" ? 0 : ny - sy;
      onMove?.({ dx, dy, vx, vy, x: nx, y: ny, event: e });
    };
    const finish = (e, cancelled = false) => {
      if (e.pointerId !== pid) return;
      try { el.releasePointerCapture?.(pid); } catch { /* ignore */ }
      const dx = axis === "y" ? 0 : e.clientX - sx;
      const dy = axis === "x" ? 0 : e.clientY - sy;
      pid = null;
      onEnd?.({ dx, dy, vx, vy, cancelled, event: e });
    };
    const onUp = (e) => finish(e, false);
    const onCancel = (e) => finish(e, true);
    el.addEventListener("pointerdown", onDown);
    el.addEventListener("pointermove", onPMove);
    el.addEventListener("pointerup", onUp);
    el.addEventListener("pointercancel", onCancel);
    const stop = () => {
      el.removeEventListener("pointerdown", onDown);
      el.removeEventListener("pointermove", onPMove);
      el.removeEventListener("pointerup", onUp);
      el.removeEventListener("pointercancel", onCancel);
    };
    registerCleanup(el, stop);
    return stop;
  },

  swipe(el, opts = {}) {
    if (!el) return () => {};
    const { threshold = 48, onSwipe } = opts;
    let sx = 0, sy = 0, active = false;
    const cancel = () => { active = false; };
    const onDown = (e) => {
      if (e.pointerType === "mouse" && e.button !== 0) return;
      if (e.target.closest("input, textarea, select, button")) return;
      sx = e.clientX; sy = e.clientY; active = true;
    };
    const onUp = (e) => {
      if (!active) return;
      active = false;
      const dx = e.clientX - sx;
      const dy = e.clientY - sy;
      if (Math.abs(dx) > threshold && Math.abs(dx) > Math.abs(dy) * 1.25) {
        onSwipe?.(dx < 0 ? "left" : "right", { dx, dy, event: e });
      } else if (Math.abs(dy) > threshold && Math.abs(dy) > Math.abs(dx) * 1.25) {
        onSwipe?.(dy < 0 ? "up" : "down", { dx, dy, event: e });
      }
    };
    el.addEventListener("pointerdown", onDown);
    el.addEventListener("pointerup", onUp);
    el.addEventListener("pointercancel", cancel);
    el.addEventListener("pointerleave", cancel);
    const stop = () => {
      el.removeEventListener("pointerdown", onDown);
      el.removeEventListener("pointerup", onUp);
      el.removeEventListener("pointercancel", cancel);
      el.removeEventListener("pointerleave", cancel);
    };
    registerCleanup(el, stop);
    return stop;
  },

  roving(container, itemSel = "button, [role='tab'], [role='radio'], [role='option']", opts = {}) {
    if (!container || container.__lrdlRoving) return () => {};
    container.__lrdlRoving = true;
    const { orientation = "horizontal", loop = true, onFocus } = opts;
    const onKey = (e) => {
      const rtl = orientation === "horizontal" && isRTL(container);
      const prevKey = orientation === "vertical" ? "ArrowUp" : (rtl ? "ArrowRight" : "ArrowLeft");
      const nextKey = orientation === "vertical" ? "ArrowDown" : (rtl ? "ArrowLeft" : "ArrowRight");
      if (![prevKey, nextKey, "Home", "End"].includes(e.key)) return;
      const items = [...container.querySelectorAll(itemSel)].filter((n) => !n.disabled && !n.hidden);
      const cur = e.target.closest(itemSel);
      const i = items.indexOf(cur);
      if (i < 0 || !items.length) return;
      e.preventDefault();
      let ni = i;
      if (e.key === "Home") ni = 0;
      else if (e.key === "End") ni = items.length - 1;
      else if (e.key === nextKey) ni = loop ? (i + 1) % items.length : Math.min(items.length - 1, i + 1);
      else if (e.key === prevKey) ni = loop ? (i - 1 + items.length) % items.length : Math.max(0, i - 1);
      items.forEach((n, idx) => { n.tabIndex = idx === ni ? 0 : -1; });
      items[ni]?.focus();
      onFocus?.(items[ni], ni);
    };
    container.addEventListener("keydown", onKey);
    const stop = () => { container.removeEventListener("keydown", onKey); container.__lrdlRoving = false; };
    registerCleanup(container, stop);
    return stop;
  },

  longPress(el, cb, opts = {}) {
    if (!el || typeof cb !== "function") return () => {};
    const ms = opts.ms ?? 420;
    let t = 0, sx = 0, sy = 0;
    const clear = () => { clearTimeout(t); t = 0; };
    const onDown = (e) => {
      if (e.pointerType === "mouse" && e.button !== 0) return;
      sx = e.clientX; sy = e.clientY;
      clear();
      t = setTimeout(() => {
        t = 0;
        DS.haptic?.("heavy", el);
        cb(e);
      }, ms);
    };
    const onMove = (e) => {
      if (t && Math.hypot(e.clientX - sx, e.clientY - sy) > 10) clear();
    };
    el.addEventListener("pointerdown", onDown);
    el.addEventListener("pointermove", onMove);
    el.addEventListener("pointerup", clear);
    el.addEventListener("pointercancel", clear);
    el.addEventListener("pointerleave", clear);
    const stop = () => {
      clear();
      el.removeEventListener("pointerdown", onDown);
      el.removeEventListener("pointermove", onMove);
      el.removeEventListener("pointerup", clear);
      el.removeEventListener("pointercancel", clear);
      el.removeEventListener("pointerleave", clear);
    };
    registerCleanup(el, stop);
    return stop;
  },
};

/* ═══════════════════════════════════════════════════════════════════════
   5. DS.component — Shared Component Registration & Lifecycle Factory
   ═══════════════════════════════════════════════════════════════════════ */
const BOX_MODES = new Set(["none", "flat", "xs", "sm", "md", "lg", "xl", "soft", "glass"]);

const componentEngine = {
  define(name, spec = {}) {
    const key = String(name || "").toLowerCase();
    if (!key) return;
    if (typeof spec.render === "function") {
      register({ [key]: spec.render }, { override: Boolean(spec.override) });
    }
    if (Array.isArray(spec.ownAttrs) && spec.ownAttrs.length) {
      registerOwnAttrs(key, spec.ownAttrs);
    }
    if (spec.aliases && typeof spec.aliases === "object") {
      const pack = {};
      for (const [alias, preset] of Object.entries(spec.aliases)) {
        const aKey = alias.toLowerCase();
        pack[aKey] = (o, body, kids) => spec.render({ ...preset, ...o }, body, kids);
        if (Array.isArray(spec.ownAttrs) && spec.ownAttrs.length) {
          registerOwnAttrs(aKey, spec.ownAttrs);
        }
      }
      register(pack, { override: Boolean(spec.override) });
    }
    if (typeof spec.wire === "function") {
      DS.addWirer(spec.wire);
    }
  },

  once(root, selector, fn, key = selector) {
    if (!root || typeof fn !== "function") return;
    const flag = `__lrdlOnce_${key}`;
    root.querySelectorAll(selector).forEach((el) => {
      if (el[flag]) return;
      el[flag] = true;
      fn(el);
    });
  },

  surfaceAttrs(o = {}, defaults = {}) {
    const defBox = defaults.box || "md";
    const rawBox = has(o, "flat") ? "flat" : has(o, "glass") ? "glass" : String(o.box || o.shadow || defBox).toLowerCase();
    const box = BOX_MODES.has(rawBox) ? rawBox : defBox;
    const parts = [`data-box="${esc(box)}"`];
    if (has(o, "lift") || defaults.lift) parts.push("data-box-lift");
    if (o.tone || defaults.tone) parts.push(`data-tone="${esc(o.tone || defaults.tone)}"`);
    if (o.fill || defaults.fill) parts.push(`data-fill="${esc(o.fill || defaults.fill)}"`);
    if (o.version || defaults.version) parts.push(`data-version="${esc(o.version || defaults.version)}"`);
    if (has(o, "auto-resize") || defaults.autoResize) {
      const axis = o["auto-resize"] || defaults.autoResize || "both";
      parts.push(`data-auto-resize="${esc(axis === true ? "both" : axis)}"`);
    }
    const stdAttrs = DS.std?.attrs?.(o, defaults);
    if (stdAttrs) parts.push(stdAttrs);
    return parts.join(" ");
  },

  onVisible(el, cb, opts = {}) {
    const io = getSharedIO();
    if (!el || typeof cb !== "function") return () => {};
    if (!io) { cb({ target: el, isIntersecting: true }); return () => {}; }
    let list = _ioCallbacks.get(el);
    if (!list) { list = new Set(); _ioCallbacks.set(el, list); }
    const item = { cb, once: opts.once !== false };
    const first = list.size === 0;
    list.add(item);
    if (first) io.observe(el);
    const unsub = () => {
      list.delete(item);
      if (!list.size) io.unobserve(el);
    };
    registerCleanup(el, unsub);
    return unsub;
  },

  cleanup: registerCleanup,
  dispose: disposeElement,

  dispatch(el, name, detail = {}) {
    if (!el) return false;
    return el.dispatchEvent(new CustomEvent(`lrdl:${name}`, { bubbles: true, composed: true, detail }));
  },
};

/* ═══════════════════════════════════════════════════════════════════════
   6. Declarative Auto-Wiring (every element gets backend handlers via data-*)
   ═══════════════════════════════════════════════════════════════════════ */
DS.addWirer((root = document) => {
  if (!root?.querySelectorAll) return;

  root.querySelectorAll("[data-auto-resize]").forEach((el) => resizeEngine.auto(el));
  root.querySelectorAll("details[data-smooth-details]").forEach((el) => resizeEngine.smoothDetails(el));
  root.querySelectorAll("[data-text-fit]").forEach((el) => textEngine.fit(el));

  root.querySelectorAll("[data-text-anim]").forEach((el) => {
    if (el.__lrdlTextAnim) return;
    el.__lrdlTextAnim = true;
    const trigger = (el.dataset.textTrigger || "view").toLowerCase();
    const run = () => textEngine.reveal(el, { mode: el.dataset.textAnim });
    if (trigger === "mount") {
      run();
    } else if (trigger === "hover") {
      el.addEventListener("pointerenter", run);
      el.addEventListener("focus", run);
    } else if (trigger === "click") {
      el.addEventListener("click", run);
    } else {
      componentEngine.onVisible(el, run, { once: true });
    }
  });

  root.querySelectorAll("[data-count-to]").forEach((el) => {
    if (el.__lrdlCount) return;
    el.__lrdlCount = true;
    componentEngine.onVisible(el, () => textEngine.count(el), { once: true });
  });

  root.querySelectorAll("[data-magnetic]").forEach((el) => fxEngine.magnetic(el));
  root.querySelectorAll("[data-tilt-3d]").forEach((el) => fxEngine.tilt3d(el));

  root.querySelectorAll("[data-jello]").forEach((el) => {
    if (el.__lrdlJello) return;
    el.__lrdlJello = true;
    el.addEventListener("click", () => fxEngine.jello(el));
  });

  root.querySelectorAll("[data-ripple]").forEach((el) => {
    if (el.__lrdlRipple) return;
    el.__lrdlRipple = true;
    el.addEventListener("pointerdown", (e) => fxEngine.ripple(el, e));
  });

  root.querySelectorAll("[data-fx]").forEach((el) => {
    if (el.__lrdlFx) return;
    el.__lrdlFx = true;
    el.addEventListener("click", () => {
      const mode = el.dataset.fx;
      if (mode === "confetti") fxEngine.confetti(el);
      else if (mode === "sparkle") fxEngine.sparkle(el);
      else if (mode === "jello") fxEngine.jello(el);
    });
  });

  root.querySelectorAll("[data-haptic]").forEach((el) => {
    if (el.__lrdlHapticEl) return;
    el.__lrdlHapticEl = true;
    interactEngine.press(el, { haptic: el.dataset.haptic || "tap" });
  });
});

/* Attach all shared backend engines onto DS */
Object.assign(DS, {
  resize: resizeEngine,
  text: textEngine,
  fx: fxEngine,
  interact: interactEngine,
  component: componentEngine,
});

/* Automatic DOM-removal garbage collection for component cleanups */
if (typeof MutationObserver === "function" && typeof document !== "undefined") {
  const _gcNodes = (node) => {
    if (!node || node.nodeType !== 1) return;
    if (_cleanups.has(node)) disposeElement(node);
    if (node.children?.length) {
      for (const ch of node.children) _gcNodes(ch);
    }
  };
  const _gcObserver = new MutationObserver((records) => {
    for (const r of records) {
      for (const n of r.removedNodes) {
        if (n.nodeType === 1 && !n.isConnected) _gcNodes(n);
      }
    }
  });
  DS.ready(() => {
    if (document.body) _gcObserver.observe(document.body, { childList: true, subtree: true });
  });
}

export { resizeEngine as resize, textEngine as text, fxEngine as fx, interactEngine as interact, componentEngine as component };
