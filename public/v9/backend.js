/* LRDL v9 — Unified Component Backend Systems.
   Handles reactive state, form/control math & ARIA, edge-case guards,
   live theme/palette subscriptions, and dynamic component mounting so
   every future component stays tiny and automatically handles every edge case.
   Attaches: DS.store, DS.control, DS.guard, DS.theme, DS.component.mount */

import { esc } from "./helpers.js";
import { DS } from "./runtime.js";
import { assemble } from "./blocks.js";
import { resize, text, interact, component } from "./engine.js";

const isReduced = () => Boolean(DS.reduced?.());

/* ═══════════════════════════════════════════════════════════════════════
   1. DS.store — Reactive State, Safe Persistence & Cross-Tab Sync
   ═══════════════════════════════════════════════════════════════════════ */
const _stores = new Map();

const safeReadStorage = (key) => {
  try {
    const raw = localStorage.getItem(key);
    return raw === null ? undefined : JSON.parse(raw);
  } catch {
    return undefined;
  }
};
const safeWriteStorage = (key, val) => {
  try {
    if (val === undefined) localStorage.removeItem(key);
    else localStorage.setItem(key, JSON.stringify(val));
  } catch { /* private mode / quota exceeded */ }
};

const storeEngine = {
  create(key, initial, opts = {}) {
    const { persist = false, syncTabs = false } = opts;
    const storageKey = `lrdl:store:${key}`;
    if (_stores.has(key)) return _stores.get(key);

    let value = persist ? (safeReadStorage(storageKey) ?? initial) : initial;
    const subs = new Set();

    const notify = (next, prev) => {
      subs.forEach((fn) => { try { fn(next, prev); } catch { /* ignore */ } });
    };

    const api = {
      key,
      get: () => value,
      set(next) {
        if (Object.is(next, value)) return value;
        const prev = value;
        value = next;
        if (persist) safeWriteStorage(storageKey, value);
        notify(value, prev);
        return value;
      },
      update(fn) {
        return api.set(fn(value));
      },
      reset() {
        return api.set(initial);
      },
      subscribe(fn, { immediate = false } = {}) {
        if (typeof fn !== "function") return () => {};
        subs.add(fn);
        if (immediate) { try { fn(value, value); } catch { /* ignore */ } }
        return () => subs.delete(fn);
      },
    };

    if (persist && syncTabs && typeof window !== "undefined") {
      window.addEventListener("storage", (e) => {
        if (e.key !== storageKey) return;
        const parsed = safeReadStorage(storageKey);
        const next = parsed === undefined ? initial : parsed;
        if (!Object.is(next, value)) {
          const prev = value;
          value = next;
          notify(value, prev);
        }
      });
    }

    _stores.set(key, api);
    return api;
  },

  bindAttr(el, attr, store, map = (v) => v) {
    if (!el || !store) return () => {};
    const unsub = store.subscribe((v) => {
      const mapped = map(v);
      if (mapped === null || mapped === undefined || mapped === false) el.removeAttribute(attr);
      else el.setAttribute(attr, mapped === true ? "" : String(mapped));
    }, { immediate: true });
    component.cleanup(el, unsub);
    return unsub;
  },

  bindText(el, store, opts = {}) {
    if (!el || !store) return () => {};
    const { swap = true, effect = "slide", resize: doResize = true, format = (v) => String(v ?? "") } = opts;
    let first = true;
    const unsub = store.subscribe((v) => {
      const next = format(v);
      if (first || !swap) {
        first = false;
        el.textContent = next;
      } else {
        text.swap(el, next, { effect, resize: doResize });
      }
    }, { immediate: true });
    component.cleanup(el, unsub);
    return unsub;
  },
};

/* ═══════════════════════════════════════════════════════════════════════
   2. DS.control — Exact Math, Animated Sliders, Steppers, Groups & Pills
   ═══════════════════════════════════════════════════════════════════════ */
const controlEngine = {
  quantize(val, { min = 0, max = 100, step = 1 } = {}) {
    const lo = Number.isFinite(Number(min)) ? Number(min) : 0;
    const hi = Number.isFinite(Number(max)) ? Number(max) : 100;
    const st = Number(step) > 0 ? Number(step) : 1;
    const n = Number(val);
    const safe = Number.isFinite(n) ? n : lo;
    const clamped = Math.max(lo, Math.min(hi, safe));
    const snapped = Math.round((clamped - lo) / st) * st + lo;
    const bounded = Math.max(lo, Math.min(hi, snapped));
    const dec = (String(st).split(".")[1] || "").length;
    return dec > 0 ? Number(bounded.toFixed(dec)) : Math.round(bounded);
  },

  slider(inp, opts = {}) {
    if (!inp || inp.__lrdlCtrlSlider) return () => {};
    inp.__lrdlCtrlSlider = true;
    const min = Number(opts.min ?? inp.min ?? 0);
    const max = Number(opts.max ?? inp.max ?? 100);
    const step = Number(opts.step ?? inp.step ?? 1) || 1;
    const span = Math.max(0.0001, max - min);
    const host = opts.host || inp.closest(".slider-field") || inp.parentElement;
    const out = opts.output || host?.querySelector("output");
    const milestones = opts.milestones ?? (span <= 12 ? span : 4);
    const pctOf = (v) => Math.max(0, Math.min(100, ((v - min) / span) * 100));

    let targetPct = pctOf(Number(inp.value));
    let visPct = targetPct;
    let raf = 0, tapRaf = 0, dragging = false, downX = 0, moved = false;
    let lastVal = Number(inp.value);
    let lastBucket = Math.round((targetPct / 100) * milestones);
    let lastHapticAt = 0;

    const applyVis = (p) => {
      const clamped = Math.max(0, Math.min(100, p));
      inp.__visPct = clamped;
      inp.style.setProperty("--sl-vis", `${clamped.toFixed(2)}%`);
      host?.style.setProperty("--sl-vis", `${clamped.toFixed(2)}%`);
      opts.onVisual?.(clamped, Number(inp.value));
    };

    const rawStep = inp.getAttribute("step");
    let animStepUnlocked = false;
    const lockStep = () => {
      if (!animStepUnlocked) return;
      animStepUnlocked = false;
      if (rawStep === null) inp.removeAttribute("step");
      else inp.setAttribute("step", rawStep);
    };
    const unlockStep = () => {
      if (animStepUnlocked) return;
      animStepUnlocked = true;
      inp.setAttribute("step", "any");
    };

    const stopTapAnim = () => {
      if (tapRaf) { cancelAnimationFrame(tapRaf); tapRaf = 0; }
      lockStep();
      inp.style.setProperty("--sl-tilt", "0deg");
      inp.style.setProperty("--sl-stretch", "1");
    };

    /* Smooth spring tap animation that moves the actual thumb (inp.value) AND track fill at sub-pixel 60fps */
    const animateTo = (goalVal, baseDuration) => {
      stopTapAnim();
      const startVal = Number(inp.value);
      const goalQ = controlEngine.quantize(goalVal, { min, max, step });
      const distPct = Math.abs(pctOf(goalQ) - pctOf(startVal));
      if (isReduced() || Math.abs(goalQ - startVal) < 0.001) {
        inp.value = String(goalQ);
        visPct = targetPct = pctOf(goalQ);
        inp.style.setProperty("--sl-pct", `${targetPct.toFixed(2)}%`);
        host?.style.setProperty("--sl-pct", `${targetPct.toFixed(2)}%`);
        inp.style.setProperty("--sl-tilt", "0deg");
        inp.style.setProperty("--sl-stretch", "1");
        applyVis(visPct);
        sync(true);
        return;
      }
      const duration = baseDuration ?? Math.max(200, Math.min(380, 180 + distPct * 2.2));
      const dVal = goalQ - startVal;
      const dir = Math.sign(dVal);
      const spanVal = Math.abs(dVal);
      unlockStep();
      let lastDisp = null;
      const t0 = performance.now();
      const stepFrame = (now) => {
        const u = Math.min(1, (now - t0) / duration);
        // Smooth easeOutQuart glide with elastic spring pulse & tilt during travel
        const eased = 1 - Math.pow(1 - u, 3.2);
        const curVal = startVal + dVal * eased;
        const curPct = pctOf(curVal);
        const arc = Math.sin(Math.min(1, u) * Math.PI);
        const stretch = 1 + arc * Math.min(0.24, 0.08 + (spanVal / span) * 0.2);
        const tilt = dir * arc * Math.min(12, 4 + (spanVal / span) * 10);
        inp.style.setProperty("--sl-stretch", stretch.toFixed(3));
        inp.style.setProperty("--sl-tilt", `${tilt.toFixed(1)}deg`);
        inp.value = String(curVal);
        inp.style.setProperty("--sl-pct", `${curPct.toFixed(2)}%`);
        host?.style.setProperty("--sl-pct", `${curPct.toFixed(2)}%`);
        visPct = curPct;
        applyVis(curPct);
        if (out && !opts.customOutput) {
          const disp = controlEngine.quantize(curVal, { min, max, step });
          if (disp !== lastDisp) {
            lastDisp = disp;
            out.textContent = opts.format ? opts.format(disp) : String(disp);
          }
        }
        const bucket = Math.round((curPct / 100) * milestones);
        if (bucket !== lastBucket && (now - lastHapticAt > 32)) {
          lastBucket = bucket;
          lastHapticAt = now;
          DS.haptic?.("tick", inp);
        }
        if (u < 1) {
          tapRaf = requestAnimationFrame(stepFrame);
        } else {
          tapRaf = 0;
          lockStep();
          inp.value = String(goalQ);
          inp.style.setProperty("--sl-tilt", "0deg");
          inp.style.setProperty("--sl-stretch", "1");
          if (out) {
            out.classList.remove("is-pop");
            void out.offsetWidth;
            out.classList.add("is-pop");
          }
          sync(true);
        }
      };
      tapRaf = requestAnimationFrame(stepFrame);
    };

    const tick = () => {
      if (isReduced()) {
        visPct = targetPct; raf = 0;
        applyVis(visPct);
        return;
      }
      // Smooth exponential approach with zero overshoot
      const delta = targetPct - visPct;
      if (Math.abs(delta) < 0.08) {
        visPct = targetPct; raf = 0;
        applyVis(visPct);
        return;
      }
      visPct += delta * 0.28;
      applyVis(visPct);
      raf = requestAnimationFrame(tick);
    };

    const sync = (fromUser = false, preserveMotion = false) => {
      const q = controlEngine.quantize(inp.value, { min, max, step });
      if (String(q) !== inp.value && !fromUser) inp.value = String(q);
      targetPct = pctOf(q);
      inp.style.setProperty("--sl-pct", `${targetPct.toFixed(2)}%`);
      host?.style.setProperty("--sl-pct", `${targetPct.toFixed(2)}%`);
      if (!preserveMotion && !dragging && !tapRaf) {
        inp.style.setProperty("--sl-tilt", "0deg");
        inp.style.setProperty("--sl-stretch", "1");
      }
      inp.setAttribute("aria-valuenow", String(q));
      if (out && !opts.customOutput) {
        out.textContent = opts.format ? opts.format(q) : String(q);
      }
      if (fromUser) {
        const bucket = Math.round((targetPct / 100) * milestones);
        const now = performance.now();
        if (bucket !== lastBucket && now - lastHapticAt > 36) {
          lastBucket = bucket;
          lastHapticAt = now;
          DS.haptic?.("tick", inp);
        }
        lastVal = q;
        opts.onChange?.(q, targetPct);
        component.dispatch(inp, "change", { value: q, pct: targetPct });
      }
      if (isReduced() || dragging) { visPct = targetPct; applyVis(visPct); }
      else if (!raf) { raf = requestAnimationFrame(tick); }
    };

    const valFromEvent = (e) => {
      const r = inp.getBoundingClientRect();
      const thumbHalf = 12;
      const usable = Math.max(1, r.width - thumbHalf * 2);
      const frac = Math.max(0, Math.min(1, (e.clientX - r.left - thumbHalf) / usable));
      return min + frac * span;
    };

    const onDown = (e) => {
      if (inp.disabled) return;
      if (e.pointerType === "mouse" && e.button !== 0) return;
      // Prevent browser instant-jump on track tap so we can animate both nub & fill smoothly
      if (typeof e.clientX === "number") {
        e.preventDefault();
        inp.focus?.({ preventScroll: true });
        dragging = true;
        moved = false;
        downX = e.clientX;
        inp.classList.add("is-dragging");
        host?.classList.add("is-dragging");
        if (out) {
          out.classList.remove("is-pop");
          void out.offsetWidth;
          out.classList.add("is-pop");
        }
        DS.haptic?.("tap", inp);
        animateTo(valFromEvent(e), 240);
        try { inp.setPointerCapture?.(e.pointerId); } catch { /* noop */ }
      }
    };
    const onMove = (e) => {
      if (!dragging) return;
      if (!moved && Math.abs(e.clientX - downX) > 4) {
        moved = true;
        stopTapAnim();
      }
      if (moved) {
        const prevQ = Number(inp.value);
        const q = controlEngine.quantize(valFromEvent(e), { min, max, step });
        if (String(q) !== inp.value) {
          const dv = q - prevQ;
          const tilt = Math.max(-14, Math.min(14, (dv / span) * 160));
          const stretch = 1 + Math.min(0.22, Math.abs(dv / span) * 2.2);
          inp.style.setProperty("--sl-tilt", `${tilt.toFixed(1)}deg`);
          inp.style.setProperty("--sl-stretch", stretch.toFixed(3));
          inp.value = String(q);
          sync(true, true);
        }
      }
    };
    const onUp = (e) => {
      if (!dragging) return;
      dragging = false;
      moved = false;
      inp.classList.remove("is-dragging");
      host?.classList.remove("is-dragging");
      inp.style.setProperty("--sl-tilt", "0deg");
      inp.style.setProperty("--sl-stretch", "1");
      try { inp.releasePointerCapture?.(e.pointerId); } catch { /* noop */ }
    };
    const onInput = () => { stopTapAnim(); sync(true); };
    const onChange = () => { stopTapAnim(); sync(false); };

    inp.addEventListener("pointerdown", onDown);
    inp.addEventListener("pointermove", onMove);
    inp.addEventListener("pointerup", onUp);
    inp.addEventListener("pointercancel", onUp);
    inp.addEventListener("blur", onUp);
    inp.addEventListener("input", onInput);
    inp.addEventListener("change", onChange);
    sync(false);
    applyVis(targetPct);

    const stop = () => {
      cancelAnimationFrame(raf);
      clearTimeout(inp.__slSettleT);
      inp.removeEventListener("pointerdown", onDown);
      inp.removeEventListener("pointerup", onUp);
      inp.removeEventListener("pointercancel", onUp);
      inp.removeEventListener("blur", onUp);
      inp.removeEventListener("input", onInput);
      inp.removeEventListener("change", onChange);
      inp.__lrdlCtrlSlider = false;
    };
    component.cleanup(inp, stop);
    return stop;
  },

  stepper(host, opts = {}) {
    if (!host || host.__lrdlCtrlStepper) return () => {};
    host.__lrdlCtrlStepper = true;
    const min = Number(opts.min ?? host.dataset.min ?? 0);
    const max = Number(opts.max ?? host.dataset.max ?? 100);
    const step = Number(opts.step ?? host.dataset.step ?? 1) || 1;
    const out = opts.output || host.querySelector("[data-value], output");
    const dec = opts.dec || host.querySelector('[data-step="-1"]');
    const inc = opts.inc || host.querySelector('[data-step="1"]');
    let val = controlEngine.quantize(opts.value ?? out?.textContent ?? min, { min, max, step });
    let holdTimer = 0;

    const render = (next, user = false) => {
      const clamped = controlEngine.quantize(next, { min, max, step });
      const hitBound = clamped !== next;
      val = clamped;
      if (out) out.textContent = opts.format ? opts.format(val) : String(val);
      if (dec) dec.disabled = val <= min;
      if (inc) inc.disabled = val >= max;
      host.dataset.value = String(val);
      if (user) {
        DS.haptic?.(hitBound ? "warn" : "tick", host);
        if (!hitBound && out) DS.motion?.pop?.(out);
        opts.onChange?.(val);
        component.dispatch(host, "change", { value: val });
      }
    };

    const stopHold = () => { clearTimeout(holdTimer); holdTimer = 0; };
    const startHold = (dir) => {
      stopHold();
      render(val + dir * step, true);
      let delay = 360;
      const loop = () => {
        if ((dir < 0 && val <= min) || (dir > 0 && val >= max)) { stopHold(); return; }
        render(val + dir * step, true);
        delay = Math.max(65, Math.round(delay * 0.82));
        holdTimer = setTimeout(loop, delay);
      };
      holdTimer = setTimeout(loop, delay);
    };

    const onDown = (e) => {
      const btn = e.target.closest("[data-step]");
      if (!btn || btn.disabled) return;
      if (e.pointerType === "mouse" && e.button !== 0) return;
      e.preventDefault();
      startHold(Number(btn.dataset.step) > 0 ? 1 : -1);
    };
    const onKey = (e) => {
      if (e.key === "ArrowUp" || e.key === "ArrowRight") { e.preventDefault(); render(val + step, true); }
      else if (e.key === "ArrowDown" || e.key === "ArrowLeft") { e.preventDefault(); render(val - step, true); }
      else if (e.key === "Home") { e.preventDefault(); render(min, true); }
      else if (e.key === "End") { e.preventDefault(); render(max, true); }
    };

    host.addEventListener("pointerdown", onDown);
    window.addEventListener("pointerup", stopHold);
    window.addEventListener("pointercancel", stopHold);
    host.addEventListener("keydown", onKey);
    render(val, false);

    const stop = () => {
      stopHold();
      host.removeEventListener("pointerdown", onDown);
      window.removeEventListener("pointerup", stopHold);
      window.removeEventListener("pointercancel", stopHold);
      host.removeEventListener("keydown", onKey);
      host.__lrdlCtrlStepper = false;
    };
    component.cleanup(host, stop);
    return stop;
  },

  indicator(container, activeEl, indicatorEl) {
    if (!container || !indicatorEl) return;
    if (!activeEl || activeEl.hidden || !activeEl.offsetWidth || !activeEl.offsetHeight) {
      indicatorEl.style.opacity = "0";
      return;
    }
    indicatorEl.style.opacity = "1";
    indicatorEl.style.width = `${activeEl.offsetWidth.toFixed(1)}px`;
    indicatorEl.style.height = `${activeEl.offsetHeight.toFixed(1)}px`;
    indicatorEl.style.transform = `translate3d(${activeEl.offsetLeft.toFixed(1)}px, ${activeEl.offsetTop.toFixed(1)}px, 0)`;
  },

  group(container, opts = {}) {
    if (!container || container.__lrdlCtrlGroup) return () => {};
    container.__lrdlCtrlGroup = true;
    const {
      mode = "single",
      itemSel = "[data-item], [role='tab'], [role='radio'], button",
      ariaAttr = "aria-pressed",
      indicatorSel = ".lrdl-indicator",
      orientation = "horizontal",
      onChange,
    } = opts;

    const getItems = () => [...container.querySelectorAll(itemSel)].filter((n) => !n.disabled && !n.hidden);
    const ind = container.querySelector(indicatorSel);

    const syncIndicator = () => {
      if (!ind) return;
      const active = getItems().find((n) => n.getAttribute(ariaAttr) === "true" || n.classList.contains("is-active"));
      controlEngine.indicator(container, active, ind);
    };

    const select = (target, user = true) => {
      const items = getItems();
      if (!target || !items.includes(target)) return;
      if (mode === "multi") {
        const next = target.getAttribute(ariaAttr) !== "true";
        target.setAttribute(ariaAttr, String(next));
        target.classList.toggle("is-active", next);
      } else {
        items.forEach((it) => {
          const on = it === target;
          it.setAttribute(ariaAttr, String(on));
          it.classList.toggle("is-active", on);
          it.tabIndex = on ? 0 : -1;
        });
      }
      syncIndicator();
      if (user) {
        DS.haptic?.("select", target);
        const activeList = items.filter((it) => it.getAttribute(ariaAttr) === "true");
        const val = mode === "multi"
          ? activeList.map((n) => n.dataset.value ?? n.textContent.trim())
          : (target.dataset.value ?? target.textContent.trim());
        onChange?.(val, target, activeList);
        component.dispatch(container, "change", { value: val, target });
      }
    };

    const onClick = (e) => {
      const item = e.target.closest(itemSel);
      if (item && container.contains(item) && !item.disabled) select(item, true);
    };
    container.addEventListener("click", onClick);

    const stopRoving = interact.roving(container, itemSel, {
      orientation,
      onFocus: (el) => { if (mode === "single" && opts.followFocus !== false) select(el, true); },
    });
    const stopRO = ind ? resize.observe(container, syncIndicator) : () => {};
    if (ind) {
      syncIndicator();
      document.fonts?.ready?.then(() => { if (container.isConnected) syncIndicator(); }).catch(() => {});
    }

    const stop = () => {
      container.removeEventListener("click", onClick);
      stopRoving();
      stopRO();
      container.__lrdlCtrlGroup = false;
    };
    component.cleanup(container, stop);
    return stop;
  },
};

/* ═══════════════════════════════════════════════════════════════════════
   3. DS.guard — Escape Stack, Outside Click, Focus Restore, Breakpoints & Media
   ═══════════════════════════════════════════════════════════════════════ */
const _escapeStack = [];
if (typeof document !== "undefined") {
  document.addEventListener("keydown", (e) => {
    if (e.key !== "Escape" || !_escapeStack.length) return;
    const top = _escapeStack[_escapeStack.length - 1];
    if (!top) return;
    try {
      const consumed = top.cb(e);
      if (consumed !== false) {
        e.stopPropagation();
        _escapeStack.pop();
      }
    } catch {
      _escapeStack.pop();
    }
  });
}

const guardEngine = {
  escape(cb) {
    if (typeof cb !== "function") return () => {};
    const entry = { cb };
    _escapeStack.push(entry);
    return () => {
      const idx = _escapeStack.indexOf(entry);
      if (idx >= 0) _escapeStack.splice(idx, 1);
    };
  },

  outsideClick(el, cb, opts = {}) {
    if (!el || typeof cb !== "function") return () => {};
    const ignore = opts.ignore ? (Array.isArray(opts.ignore) ? opts.ignore : [opts.ignore]) : [];
    const onDown = (e) => {
      const t = e.target;
      if (!t || el.contains(t)) return;
      if (ignore.some((ig) => (typeof ig === "string" ? t.closest?.(ig) : ig?.contains?.(t)))) return;
      cb(e);
    };
    setTimeout(() => document.addEventListener("pointerdown", onDown, true), 0);
    const stop = () => document.removeEventListener("pointerdown", onDown, true);
    component.cleanup(el, stop);
    return stop;
  },

  focusRestore(triggerEl) {
    const prev = triggerEl || document.activeElement;
    return () => {
      if (prev && prev.isConnected && typeof prev.focus === "function") {
        try { prev.focus({ preventScroll: true }); } catch { prev.focus(); }
      }
    };
  },

  breakpoints(el, tiers = { xs: 0, sm: 360, md: 640, lg: 960 }) {
    if (!el || el.__lrdlBp) return () => {};
    el.__lrdlBp = true;
    const sorted = Object.entries(tiers).sort((a, b) => b[1] - a[1]);
    const update = ({ width }) => {
      const hit = sorted.find(([, minW]) => width >= minW)?.[0] || "xs";
      if (el.dataset.widthTier !== hit) el.dataset.widthTier = hit;
    };
    const unsub = resize.observe(el, update);
    update({ width: el.getBoundingClientRect().width || el.clientWidth || 0 });
    return () => { unsub(); el.__lrdlBp = false; };
  },

  media(el) {
    if (!el || el.__lrdlGuardMedia) return () => {};
    el.__lrdlGuardMedia = true;
    const onErr = () => {
      if (el.dataset.mediaFailed) return;
      el.dataset.mediaFailed = "true";
      const label = el.getAttribute("alt") || el.getAttribute("aria-label") || "Media unavailable";
      const ph = document.createElement("div");
      ph.className = "lrdl-media-fallback";
      ph.setAttribute("role", "img");
      ph.setAttribute("aria-label", label);
      ph.innerHTML = `<span aria-hidden="true">◻</span><span>${esc(label)}</span>`;
      el.replaceWith(ph);
    };
    el.addEventListener("error", onErr, { once: true });
    if (el.tagName === "IMG" && el.complete && el.naturalWidth === 0 && el.getAttribute("src")) onErr();
    const stop = () => el.removeEventListener("error", onErr);
    component.cleanup(el, stop);
    return stop;
  },

  noOverflow(el) {
    if (!el) return;
    el.setAttribute("data-no-hscroll", "");
  },
};

/* ═══════════════════════════════════════════════════════════════════════
   4. DS.theme — Pooled Theme, Palette, Motion & RTL Subscription Service
   ═══════════════════════════════════════════════════════════════════════ */
const _themeSubs = new Set();
let _themeWired = false;

const snapshotTheme = () => {
  const ds = document.documentElement.dataset;
  const darkPref = typeof matchMedia === "function" && matchMedia("(prefers-color-scheme: dark)").matches;
  return {
    theme: ds.theme || (darkPref ? "dark" : "light"),
    palette: ds.palette || "default",
    motion: ds.motion || "on",
    haptics: ds.haptics || "on",
    contrast: ds.contrast || "normal",
    rtl: getComputedStyle(document.documentElement).direction === "rtl",
    reduced: isReduced(),
  };
};

const emitTheme = () => {
  const snap = snapshotTheme();
  _themeSubs.forEach((fn) => { try { fn(snap); } catch { /* ignore */ } });
};

const ensureThemeObserver = () => {
  if (_themeWired || typeof document === "undefined") return;
  _themeWired = true;
  if (typeof MutationObserver === "function") {
    new MutationObserver(emitTheme).observe(document.documentElement, {
      attributes: true,
      attributeFilter: ["data-theme", "data-palette", "data-motion", "data-haptics", "data-contrast", "dir"],
    });
  }
  if (typeof matchMedia === "function") {
    matchMedia("(prefers-color-scheme: dark)").addEventListener?.("change", emitTheme);
    matchMedia("(prefers-reduced-motion: reduce)").addEventListener?.("change", emitTheme);
  }
};

const themeEngine = {
  current: snapshotTheme,
  onChange(fn, { immediate = false } = {}) {
    ensureThemeObserver();
    if (typeof fn !== "function") return () => {};
    _themeSubs.add(fn);
    if (immediate) { try { fn(snapshotTheme()); } catch { /* ignore */ } }
    return () => _themeSubs.delete(fn);
  },
  colors(el = document.documentElement) {
    const cs = getComputedStyle(el);
    const get = (k) => cs.getPropertyValue(k).trim();
    return {
      paper: get("--paper"),
      white: get("--white"),
      ink: get("--ink"),
      inkSoft: get("--ink-soft"),
      rust: get("--rust"),
      sun: get("--sun"),
      sky: get("--sky"),
      mint: get("--mint"),
      plum: get("--plum"),
    };
  },
};

/* ═══════════════════════════════════════════════════════════════════════
   5. Dynamic Component Mount Helper on DS.component
   ═══════════════════════════════════════════════════════════════════════ */
component.mount = async (container, content, opts = {}) => {
  if (!container) return { unmount: () => {} };
  const { ldl = false, animate = true, append = false } = opts;
  const insert = () => {
    if (!append) {
      [...container.children].forEach((c) => component.dispose(c));
      container.innerHTML = "";
    }
    if (ldl) {
      const sc = document.createElement("script");
      sc.type = "text/ldl";
      sc.textContent = String(content ?? "");
      container.appendChild(sc);
      assemble(container);
    } else if (content instanceof Node) {
      container.appendChild(content);
      DS.wire(container);
    } else {
      const frag = document.createRange().createContextualFragment(String(content ?? ""));
      container.appendChild(frag);
      DS.wire(container);
    }
  };

  if (animate) await resize.transition(container, insert, { axis: opts.axis || "height" });
  else insert();

  return {
    unmount: async () => {
      const clear = () => {
        [...container.children].forEach((c) => component.dispose(c));
        container.innerHTML = "";
      };
      if (animate) await resize.transition(container, clear, { axis: opts.axis || "height" });
      else clear();
    },
  };
};

/* Declarative auto-wiring for guard & control attributes */
DS.addWirer((root = document) => {
  if (!root?.querySelectorAll) return;
  root.querySelectorAll("[data-bp]").forEach((el) => guardEngine.breakpoints(el));
  root.querySelectorAll("img[data-guard-media], video[data-guard-media]").forEach((el) => guardEngine.media(el));
  root.querySelectorAll("[data-control-group]").forEach((el) => {
    controlEngine.group(el, {
      mode: el.dataset.controlGroup === "multi" ? "multi" : "single",
      orientation: el.dataset.orientation || "horizontal",
    });
  });
});

Object.assign(DS, {
  store: storeEngine,
  control: controlEngine,
  guard: guardEngine,
  theme: themeEngine,
});

export { storeEngine as store, controlEngine as control, guardEngine as guard, themeEngine as theme };
