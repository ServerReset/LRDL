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
    const minVal = Math.min(lo, hi);
    const maxVal = Math.max(lo, hi);
    const st = Number.isFinite(Number(step)) && Number(step) > 0 ? Number(step) : 1;
    const n = Number(val);
    const safe = Number.isFinite(n) ? n : minVal;
    const clamped = Math.max(minVal, Math.min(maxVal, safe));
    const snapped = Math.round((clamped - minVal) / st) * st + minVal;
    const bounded = Math.max(minVal, Math.min(maxVal, snapped));
    const precision = (num) => {
      const s = String(num);
      if (s.includes("e-")) {
        const parts = s.split("e-");
        return (parts[0].split(".")[1] || "").length + Number(parts[1]);
      }
      return (s.split(".")[1] || "").length;
    };
    const dec = Math.max(precision(st), precision(minVal));
    return dec > 0 ? Number(bounded.toFixed(dec)) : Math.round(bounded);
  },

  slider(inp, opts = {}) {
    if (!inp || inp.__lrdlCtrlSlider) return () => {};
    inp.__lrdlCtrlSlider = true;
    const min = Number.isFinite(Number(opts.min ?? inp.min)) ? Number(opts.min ?? inp.min) : 0;
    const max = Number.isFinite(Number(opts.max ?? inp.max)) ? Number(opts.max ?? inp.max) : 100;
    const minVal = Math.min(min, max);
    const maxVal = Math.max(min, max);
    const rawStep = inp.getAttribute("step");
    const step = Number.isFinite(Number(opts.step ?? inp.step)) && Number(opts.step ?? inp.step) > 0
      ? Number(opts.step ?? inp.step)
      : 1;
    const span = Math.max(0.0001, maxVal - minVal);
    const host = opts.host || inp.closest(".slider-field") || inp.parentElement;
    const out = opts.output || host?.querySelector("output");
    const milestones = opts.milestones ?? (span <= 12 ? span : 4);

    const precision = (num) => {
      const s = String(num);
      if (s.includes("e-")) {
        const parts = s.split("e-");
        return (parts[0].split(".")[1] || "").length + Number(parts[1]);
      }
      return (s.split(".")[1] || "").length;
    };
    const stepDecimals = Math.max(precision(step), precision(minVal));

    const pctOf = (v) => Math.max(0, Math.min(100, ((v - minVal) / span) * 100));
    const posOf = (v) => Math.max(0, Math.min(1, (v - minVal) / span));

    let tapRaf = 0;
    let dragging = false;
    let moved = false;
    let downX = 0;
    let downY = 0;
    let activePointerId = null;
    let lastMoveX = 0;
    let lastVal = controlEngine.quantize(inp.value, { min: minVal, max: maxVal, step });
    let lastBucket = Math.round(posOf(lastVal) * milestones);
    let lastHapticAt = 0;
    let animStepUnlocked = false;

    // Zero Separation: Fill right edge aligns exactly with thumb center across all widths
    const applyVisuals = (val, dispVal) => {
      const pos = posOf(val);
      const pct = pos * 100;
      const posStr = String(Number(pos.toFixed(5)));
      const pctStr = `${pct.toFixed(2)}%`;
      const fillCalc = `calc(var(--sl-thumb-size, 24px) / 2 + (100% - var(--sl-thumb-size, 24px)) * ${posStr})`;

      inp.__visPct = Number(pct.toFixed(2));
      inp.__slPos = pos;

      inp.style.setProperty("--sl-pos", posStr);
      inp.style.setProperty("--sl-pct", pctStr);
      inp.style.setProperty("--sl-thumb-x", fillCalc);
      inp.style.setProperty("--sl-fill-w", fillCalc);
      inp.style.setProperty("--sl-fill", fillCalc);
      inp.style.setProperty("--sl-vis", fillCalc);

      if (host && host !== inp) {
        host.style.setProperty("--sl-pos", posStr);
        host.style.setProperty("--sl-pct", pctStr);
        host.style.setProperty("--sl-thumb-x", fillCalc);
        host.style.setProperty("--sl-fill-w", fillCalc);
        host.style.setProperty("--sl-fill", fillCalc);
        host.style.setProperty("--sl-vis", fillCalc);
      }

      const q = dispVal !== undefined ? dispVal : controlEngine.quantize(val, { min: minVal, max: maxVal, step });
      opts.onVisual?.(Number(pct.toFixed(2)), q);
    };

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
      if (tapRaf) {
        cancelAnimationFrame(tapRaf);
        tapRaf = 0;
      }
      lockStep();
      inp.classList.remove("is-animating");
      host?.classList.remove("is-animating");
      inp.style.setProperty("--sl-tilt", "0deg");
      inp.style.setProperty("--sl-stretch", "1");
      if (host && host !== inp) {
        host.style.setProperty("--sl-tilt", "0deg");
        host.style.setProperty("--sl-stretch", "1");
      }
    };

    const sync = (fromUser = false) => {
      const q = controlEngine.quantize(inp.value, { min: minVal, max: maxVal, step });
      if (String(q) !== inp.value && !fromUser) inp.value = String(q);
      inp.setAttribute("aria-valuenow", String(q));
      inp.setAttribute("aria-valuemin", String(minVal));
      inp.setAttribute("aria-valuemax", String(maxVal));

      applyVisuals(q, q);

      if (out && !opts.customOutput) {
        delete out.dataset.reelActive;
        out.textContent = opts.format ? opts.format(q) : String(q);
      }

      if (fromUser) {
        const pos = posOf(q);
        const bucket = Math.round(pos * milestones);
        const now = performance.now();
        if (bucket !== lastBucket && now - lastHapticAt > 36) {
          lastBucket = bucket;
          lastHapticAt = now;
          DS.haptic?.("tick", inp);
        }
        lastVal = q;
        opts.onChange?.(q, Number((pos * 100).toFixed(2)));
        component.dispatch(inp, "change", { value: q, pct: Number((pos * 100).toFixed(2)) });
      }
    };

    /* Tap Physics: Smooth spring overshoot curve with overrun (~9% around 200ms) and pullback to settle at 450-480ms */
    const animateTo = (goalVal, startOverride) => {
      stopTapAnim();
      const startVal = startOverride !== undefined ? startOverride : controlEngine.quantize(inp.value, { min: minVal, max: maxVal, step });
      const goalQ = controlEngine.quantize(goalVal, { min: minVal, max: maxVal, step });
      const dist = goalQ - startVal;
      const distPct = Math.abs((dist / span) * 100);

      if (isReduced() || Math.abs(goalQ - startVal) < 0.0001) {
        inp.value = String(goalQ);
        sync(true);
        return;
      }

      inp.classList.add("is-animating");
      host?.classList.add("is-animating");

      const duration = 460;
      const moveDir = goalQ >= startVal ? 1 : -1;
      const springEase = (t) => {
        if (t >= 1) return 1;
        const a = 5.5, b = 7;
        return 1 - Math.exp(-a * t) * (Math.cos(b * t) - (a / b) * Math.sin(b * t));
      };

      unlockStep();
      let lastDisp = null;
      const t0 = performance.now();

      const stepFrame = (now) => {
        const u = Math.min(1, (now - t0) / duration);
        const progress = springEase(u);
        const curVal = startVal + dist * progress;
        const clampedVal = Math.max(minVal, Math.min(maxVal, curVal));

        const animVal = stepDecimals > 0 ? Number(clampedVal.toFixed(stepDecimals)) : Math.round(clampedVal);
        inp.value = String(animVal);

        // Lockstep fill and thumb update in the exact same frame
        const disp = controlEngine.quantize(curVal, { min: minVal, max: maxVal, step });
        applyVisuals(animVal, disp);

        // Velocity tilt and stretch
        const vel = Math.sin(Math.min(1, u) * Math.PI);
        const stretchStr = `${(1 + vel * Math.min(0.12, distPct * 0.0015)).toFixed(3)}`;
        const tiltStr = `${(moveDir * vel * Math.min(6, distPct * 0.08)).toFixed(1)}deg`;
        inp.style.setProperty("--sl-stretch", stretchStr);
        inp.style.setProperty("--sl-tilt", tiltStr);
        if (host && host !== inp) {
          host.style.setProperty("--sl-stretch", stretchStr);
          host.style.setProperty("--sl-tilt", tiltStr);
        }

        if (disp !== lastDisp) {
          lastDisp = disp;
          if (out && !opts.customOutput) {
            delete out.dataset.reelActive;
            out.textContent = opts.format ? opts.format(disp) : String(disp);
          }
          opts.onChange?.(disp, Number(pctOf(disp).toFixed(2)));
        }

        if (u < 1) {
          tapRaf = requestAnimationFrame(stepFrame);
        } else {
          tapRaf = 0;
          lockStep();
          inp.classList.remove("is-animating");
          host?.classList.remove("is-animating");
          inp.value = String(goalQ);
          inp.style.setProperty("--sl-tilt", "0deg");
          inp.style.setProperty("--sl-stretch", "1");
          if (host && host !== inp) {
            host.style.setProperty("--sl-tilt", "0deg");
            host.style.setProperty("--sl-stretch", "1");
          }
          sync(true);
        }
      };
      tapRaf = requestAnimationFrame(stepFrame);
    };

    const valFromEvent = (e) => {
      const r = inp.getBoundingClientRect();
      const thumbSize = parseFloat(getComputedStyle(inp).getPropertyValue("--sl-thumb-size")) || 24;
      const thumbHalf = thumbSize / 2;
      const usable = Math.max(1, r.width - thumbHalf * 2);
      const frac = Math.max(0, Math.min(1, (e.clientX - r.left - thumbHalf) / usable));
      return minVal + frac * span;
    };

    const onDown = (e) => {
      if (inp.disabled) return;
      if (e.pointerType === "mouse" && e.button !== 0) return;
      if (typeof e.clientX !== "number") return;
      e.preventDefault();
      inp.focus?.({ preventScroll: true });

      activePointerId = e.pointerId;
      try { inp.setPointerCapture?.(e.pointerId); } catch { /* noop */ }

      dragging = true;
      moved = false;
      downX = e.clientX;
      downY = e.clientY;
      lastMoveX = e.clientX;

      inp.classList.add("is-dragging");
      host?.classList.add("is-dragging");
      DS.haptic?.("tap", inp);

      const goalQ = controlEngine.quantize(valFromEvent(e), { min: minVal, max: maxVal, step });
      const currentVal = controlEngine.quantize(inp.value, { min: minVal, max: maxVal, step });

      if (Math.abs(goalQ - currentVal) > 0.0001) {
        animateTo(goalQ, currentVal);
      }
    };

    const onMove = (e) => {
      if (!dragging) return;
      if (!moved) {
        if (Math.hypot(e.clientX - downX, e.clientY - downY) > 3) {
          moved = true;
          stopTapAnim();
        }
      }
      if (moved) {
        const dx = e.clientX - lastMoveX;
        lastMoveX = e.clientX;
        const tilt = Math.max(-8, Math.min(8, dx * 0.6));
        const stretch = 1 + Math.min(0.12, Math.abs(dx) * 0.01);
        inp.style.setProperty("--sl-tilt", `${tilt.toFixed(1)}deg`);
        inp.style.setProperty("--sl-stretch", stretch.toFixed(3));

        const q = controlEngine.quantize(valFromEvent(e), { min: minVal, max: maxVal, step });
        if (String(q) !== inp.value) {
          inp.value = String(q);
          sync(true);
        }
      }
    };

    const onUp = (e) => {
      if (!dragging) return;
      dragging = false;
      inp.classList.remove("is-dragging");
      host?.classList.remove("is-dragging");
      inp.style.setProperty("--sl-tilt", "0deg");
      inp.style.setProperty("--sl-stretch", "1");

      if (activePointerId !== null) {
        try { inp.releasePointerCapture?.(activePointerId); } catch { /* noop */ }
        activePointerId = null;
      }

      if (!tapRaf) {
        const q = controlEngine.quantize(inp.value, { min: minVal, max: maxVal, step });
        if (String(q) !== inp.value) {
          inp.value = String(q);
          sync(true);
        }
      }
    };

    const onKeyDown = (e) => {
      if (inp.disabled) return;
      const cur = controlEngine.quantize(inp.value, { min: minVal, max: maxVal, step });
      const rawStepVal = step > 0 ? step : 1;
      const bigStep = Math.max(rawStepVal, controlEngine.quantize(span * 0.1, { min: 0, max: span, step: rawStepVal }) || rawStepVal * 10);
      let next = null;

      switch (e.key) {
        case "ArrowLeft":
        case "ArrowDown":
          next = cur - rawStepVal;
          break;
        case "ArrowRight":
        case "ArrowUp":
          next = cur + rawStepVal;
          break;
        case "PageDown":
          next = cur - bigStep;
          break;
        case "PageUp":
          next = cur + bigStep;
          break;
        case "Home":
          next = minVal;
          break;
        case "End":
          next = maxVal;
          break;
        default:
          return;
      }

      e.preventDefault();
      stopTapAnim();
      const q = controlEngine.quantize(next, { min: minVal, max: maxVal, step: rawStepVal });
      if (q !== cur || String(q) !== inp.value) {
        inp.value = String(q);
        sync(true);
      }
    };

    const onInput = () => {
      if (tapRaf) return;
      stopTapAnim();
      const q = controlEngine.quantize(inp.value, { min: minVal, max: maxVal, step });
      if (String(q) !== inp.value) inp.value = String(q);
      sync(true);
    };

    const onChange = () => {
      if (tapRaf) return;
      stopTapAnim();
      const q = controlEngine.quantize(inp.value, { min: minVal, max: maxVal, step });
      if (String(q) !== inp.value) inp.value = String(q);
      sync(false);
    };

    const onMouseDown = (e) => {
      // In WebKit/Blink, prevent native range input from jumping synchronously and canceling smooth spring
      e.preventDefault();
    };

    const stage = host?.querySelector(".sl-stage");
    const onStageDown = (e) => {
      if (inp.disabled || e.target === inp) return;
      if (e.pointerType === "mouse" && e.button !== 0) return;
      if (typeof e.clientX !== "number") return;
      e.preventDefault();
      inp.focus?.({ preventScroll: true });
      const goalQ = controlEngine.quantize(valFromEvent(e), { min: minVal, max: maxVal, step });
      const currentVal = controlEngine.quantize(inp.value, { min: minVal, max: maxVal, step });
      if (Math.abs(goalQ - currentVal) > 0.0001) {
        animateTo(goalQ, currentVal);
      }
    };

    inp.addEventListener("pointerdown", onDown);
    inp.addEventListener("pointermove", onMove);
    inp.addEventListener("pointerup", onUp);
    inp.addEventListener("pointercancel", onUp);
    inp.addEventListener("lostpointercapture", onUp);
    inp.addEventListener("blur", onUp);
    inp.addEventListener("keydown", onKeyDown);
    inp.addEventListener("input", onInput);
    inp.addEventListener("change", onChange);
    inp.addEventListener("mousedown", onMouseDown);
    if (stage) {
      stage.addEventListener("pointerdown", onStageDown);
    }

    sync(false);

    const stop = () => {
      stopTapAnim();
      clearTimeout(inp.__slSettleT);
      inp.removeEventListener("pointerdown", onDown);
      inp.removeEventListener("pointermove", onMove);
      inp.removeEventListener("pointerup", onUp);
      inp.removeEventListener("pointercancel", onUp);
      inp.removeEventListener("lostpointercapture", onUp);
      inp.removeEventListener("blur", onUp);
      inp.removeEventListener("keydown", onKeyDown);
      inp.removeEventListener("input", onInput);
      inp.removeEventListener("change", onChange);
      inp.removeEventListener("mousedown", onMouseDown);
      if (stage) {
        stage.removeEventListener("pointerdown", onStageDown);
      }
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
  setPalette(palette, { persist = true } = {}) {
    const p = String(palette || "default");
    document.documentElement.dataset.palette = p;
    if (persist) { try { localStorage.setItem("v9-palette", p); } catch { /* ignore */ } }
    emitTheme();
    return p;
  },
  setMode(mode, { persist = true } = {}) {
    const m = mode === "dark" ? "dark" : "light";
    document.documentElement.dataset.theme = m;
    if (persist) { try { localStorage.setItem("v9-theme", m); } catch { /* ignore */ } }
    emitTheme();
    return m;
  },
  toggleMode(opts) {
    const next = document.documentElement.dataset.theme === "dark" ? "light" : "dark";
    return themeEngine.setMode(next, opts);
  },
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
