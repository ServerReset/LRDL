/* LRDL v9 - runtime. One delegated wiring pass; every interactive component
   is inert markup until wire() runs, and wire() is idempotent. */

import * as kit from "./kit.js";

const $ = (sel, root = document) => root.querySelector(sel);
const $$ = (sel, root = document) => [...root.querySelectorAll(sel)];

const reduced = () => matchMedia("(prefers-reduced-motion: reduce)").matches
  || document.documentElement.dataset.motion === "off";

/* ── preferences ───────────────────────────────────────────────────── */
const PREF_KEY = "lrdl-v9-prefs";
/* every preference is one data-* attribute on <html>; value -> attribute value
   (null removes it). One table drives apply(), reset() and the bar. */
const PREF_ATTRS = {
  theme: (v) => (v === "light" || v === "dark" ? v : null),
  motion: (v) => (v === "off" || v === "gentle" ? v : null),
  contrast: (v) => (v === "more" ? "more" : null),
  invert: (v) => (v === "on" ? "on" : null),
  links: (v) => (v === "underline" ? "underline" : null),
  font: (v) => (v === "plain" ? "plain" : null),
  palette: (v) => (v && v !== "default" ? String(v) : null),
  textSize: (v) => (["sm", "lg", "xl"].includes(v) ? v : null),
  leading: (v) => (["tight", "relaxed", "loose"].includes(v) ? v : null),
  measure: (v) => (["narrow", "wide"].includes(v) ? v : null),
  focus: (v) => (v === "more" ? "more" : null),
  grain: (v) => (v === "on" ? "on" : null),
};
let memPrefs = null; /* fallback when storage is unavailable */
const prefListeners = new Set();
const prefs = {
  _all() {
    try { return JSON.parse(localStorage.getItem(PREF_KEY) || "{}"); } catch { return memPrefs || {}; }
  },
  get(key) { return this._all()[key]; },
  set(key, value) {
    const all = this._all();
    all[key] = value ?? null; /* null is kept so apply() clears the attribute */
    memPrefs = all;
    try { localStorage.setItem(PREF_KEY, JSON.stringify(all)); } catch { /* private mode: memory only */ }
    this.apply();
    return value;
  },
  all() { return this._all(); },
  reset() {
    memPrefs = {};
    try { localStorage.removeItem(PREF_KEY); } catch { /* ignore */ }
    const html = document.documentElement;
    for (const k of Object.keys(PREF_ATTRS)) delete html.dataset[k];
    this.apply();
  },
  onChange(fn) { prefListeners.add(fn); return () => prefListeners.delete(fn); },
  apply() {
    const html = document.documentElement;
    const p = this._all();
    /* only touch what was actually chosen - never wipe a theme a page set */
    for (const [k, map] of Object.entries(PREF_ATTRS)) {
      if (!(k in p)) continue;
      const v = map(p[k]);
      if (v == null) delete html.dataset[k]; else html.dataset[k] = v;
    }
    prefListeners.forEach((fn) => { try { fn(p); } catch { /* listener errors never break prefs */ } });
  },
};

/* ── toasts ─────────────────────────────────────────────────────────── */
const toastHost = () => {
  let host = $("#v9-toasts");
  if (!host) {
    host = document.createElement("div");
    host.id = "v9-toasts";
    host.className = "toast-region";
    host.setAttribute("aria-live", "polite");
    host.style.cssText = "position:fixed;left:50%;bottom:calc(var(--bar-bottom, 76px) + 12px);transform:translate3d(-50%,calc(var(--vv-bottom, 0px) * -1),0);z-index:var(--z-toast);width:max-content;max-width:calc(100vw - 24px);align-items:center;pointer-events:none;";
    document.body.appendChild(host);
  }
  return host;
};
function toast(input, ms = 3600) {
  const bar = document.querySelector("lrdl-bar");
  if (bar && typeof bar.showToast === "function") return bar.showToast(input, ms);
  const o = typeof input === "string" ? { text: input } : (input || {});
  const host = toastHost();
  const live = [...host.querySelectorAll(".toast")];
  if (live.length >= 4) live[0].remove();
  const el = document.createElement("div");
  el.style.pointerEvents = "auto";
  el.className = "toast";
  if (o.tone) el.dataset.tone = o.tone;
  el.setAttribute("role", "status");
  el.tabIndex = 0;
  el.textContent = o.text || "";
  toastHost().appendChild(el);
  const life = o.ms ?? ms;
  const close = () => { el.style.opacity = "0"; el.style.transition = "opacity .2s"; setTimeout(() => el.remove(), 220); };
  const x = document.createElement("button");
  x.type = "button"; x.className = "toast-x"; x.setAttribute("aria-label", "Dismiss"); x.textContent = "×";
  x.addEventListener("click", (e) => { e.stopPropagation(); close(); });
  el.appendChild(x);
  el.addEventListener("click", close);
  el.addEventListener("keydown", (e) => {
    if (e.key === "Escape" || e.key === "Enter" || e.key === " ") { e.preventDefault(); close(); }
  });
  let timer = life > 0 ? setTimeout(close, life) : null;
  el.addEventListener("focusin", () => { if (timer) { clearTimeout(timer); timer = null; } });
  el.addEventListener("focusout", () => { if (life > 0 && !timer) timer = setTimeout(close, 2200); });
  return el;
}

function confetti(x, y, count = 18) {
  if (reduced()) return;
  const host = document.createElement("div");
  host.className = "confetti";
  host.style.cssText = `position:fixed;left:${x}px;top:${y}px;width:0;height:0;z-index:120;pointer-events:none`;
  const colours = ["var(--rust)", "var(--sun)", "var(--sky)", "var(--mint)"];
  for (let i = 0; i < count; i++) {
    const bit = document.createElement("i");
    bit.style.cssText = `--x:${(Math.random() * 160 - 80).toFixed(0)}px;--c:${colours[i % 4]};--d:${(Math.random() * 160).toFixed(0)}ms;--r:${(Math.random() * 360).toFixed(0)}deg;`;
    host.appendChild(bit);
  }
  document.body.appendChild(host);
  setTimeout(() => host.remove(), 1600);
}

/* ── small helpers ─────────────────────────────────────────────────── */
function copyText(text) {
  const done = () => { kit.haptic("success"); toast({ text: "Copied", tone: "ok", ms: 1600 }); };
  if (navigator.clipboard?.writeText) {
    navigator.clipboard.writeText(text).then(done).catch(() => fallback());
  } else fallback();
  function fallback() {
    const ta = document.createElement("textarea");
    ta.value = text; ta.style.position = "fixed"; ta.style.opacity = "0";
    document.body.appendChild(ta); ta.select();
    try { document.execCommand("copy"); done(); } catch { /* nothing to do */ }
    ta.remove();
  }
}

function trapFocus(root, onClose) {
  const prev = document.activeElement;
  const sel = 'a[href],button:not([disabled]),input:not([disabled]),select,textarea,[tabindex]:not([tabindex="-1"])';
  const first = root.querySelector(sel);
  (first || root).focus();
  const onKey = (e) => {
    if (e.key === "Escape") { e.preventDefault(); onClose(); }
    if (e.key !== "Tab") return;
    const items = [...root.querySelectorAll(sel)].filter((el) => el.offsetParent !== null);
    if (!items.length) return;
    const f = items[0], l = items[items.length - 1];
    if (e.shiftKey && document.activeElement === f) { e.preventDefault(); l.focus(); }
    else if (!e.shiftKey && document.activeElement === l) { e.preventDefault(); f.focus(); }
  };
  root.addEventListener("keydown", onKey);
  return (restore = true) => {
    root.removeEventListener("keydown", onKey);
    if (restore && prev && prev.focus) prev.focus();
  };
}

/* ── the wiring ────────────────────────────────────────────────────── */
function wireChipsets(root) {
  $$("[data-chipset]", root).forEach((box) => {
    if (box.__chipset) return; box.__chipset = true;
    box.addEventListener("click", (e) => {
      const btn = e.target.closest(".chip");
      if (!btn || !box.contains(btn)) return;
      $$(".chip", box).forEach((b) => b.setAttribute("aria-pressed", String(b === btn)));
    });
  });
}

function wire(root = document) {
  wireReveals(root);
  wireTabs(root);
  wireSelects(root);
  wireDialogs(root);
  wireCarousels(root);
  wirePlayers(root);
  wireCounters(root);
  wireTimers(root);
  wirePolls(root);
  wireToggles(root);
  wireCopy(root);
  wireTagsInputs(root);
  wireInlineEdits(root);
  wireFilterbars(root);
  wireCommands(root);
  wireAutocompletes(root);
  wireSignature(root);
  wirePlayful(root);
  wireSteppers(root);
  wireOtp(root);
  wireDraglists(root);
  wireContextMenus(root);
  wireChipsets(root);
  wireDatagrids(root);
  wireSliders(root);
  wireAlerts(root);
  wireCookies(root);
  wireTransfers(root);
  wireClocks(root);
  wireTimeagos(root);
  wireReadingTimes(root);
  wireScrollProgress(root);
  wireSpies(root);
  wireParallax(root);
  wireResizers(root);
  wireCompares(root);
  wireEditors(root);
  wireColorpicks(root);
  wireLikes(root);
  wireMediaPlayers(root);
  wirePdf(root);
  wireModels(root);
  wireLotties(root);
  wireActions(root);
  if (!root.__lrdlPulse) {
    root.__lrdlPulse = true;
    root.addEventListener("change", (e) => {
      const t = e.target;
      if (t.closest?.(".switch")) motion.pulse(t.closest(".switch").querySelector(".track") || t, 1.05);
      else if (t.closest?.(".segmented")) motion.pulse(t.closest("label")?.querySelector("span") || t, 1.04);
    });
  }
  if (!root.__lrdlHaptics) {
    root.__lrdlHaptics = true;
    const isOff = (el) => Boolean(el?.closest?.("[data-haptic='off']"));
    let lastTick = 0;
    let lastInvalid = 0;

    root.addEventListener("click", (e) => {
      const explicit = e.target.closest?.("[data-haptic]");
      if (explicit) {
        const kind = explicit.dataset.haptic;
        if (kind !== "off") kit.haptic(kind || "tap", explicit);
        return;
      }
      const el = e.target.closest?.(
        "button, [role='button'], [role='tab'], [role='menuitem'], [role='option'], [role='switch'], [role='checkbox'], [role='radio'], summary, .chip, .bar-link, [data-dlg-open], [data-lb-open], a[download]"
      );
      if (!el || el.disabled || el.getAttribute("aria-disabled") === "true") return;
      if (el.matches("a[download]")) kit.haptic("success", el);
      else if (el.matches("[data-dlg-open], [data-lb-open]")) kit.haptic("open", el);
      else if (el.matches("[role='tab'], [role='option'], [role='menuitem']")) kit.haptic("select", el);
      else if (el.matches("[role='switch'], [role='checkbox'], [role='radio'], [aria-pressed]")) kit.haptic("toggle", el);
      else if (el.matches("summary")) return; /* handled by details toggle event */
      else kit.haptic("tap", el);
    }, { passive: true });

    root.addEventListener("change", (e) => {
      const t = e.target;
      if (isOff(t)) return;
      if (t.matches?.("input[type='checkbox'], input[type='radio']")) kit.haptic("toggle", t);
      else if (t.matches?.("select")) kit.haptic("select", t);
      else if (t.matches?.("input[type='range']")) kit.haptic("snap", t);
    }, { passive: true });

    root.addEventListener("input", (e) => {
      const t = e.target;
      if (isOff(t) || !t.matches?.("input[type='range']")) return;
      const now = performance.now();
      const v = Number(t.value), min = Number(t.min || 0), max = Number(t.max || 100);
      if (v === min || v === max) {
        if (now - lastTick > 120) { lastTick = now; kit.haptic("snap", t); }
      } else if (now - lastTick > 55) {
        lastTick = now; kit.haptic("tick", t);
      }
    }, { passive: true });

    root.addEventListener("toggle", (e) => {
      const t = e.target;
      if (isOff(t)) return;
      if (t.matches?.("details")) kit.haptic(t.open ? "open" : "close", t.querySelector("summary") || t);
      else if (t.matches?.("[popover]")) kit.haptic(e.newState === "open" ? "open" : "close", t);
    }, { capture: true, passive: true });

    root.addEventListener("close", (e) => {
      const t = e.target;
      if (isOff(t) || !t.matches?.("dialog")) return;
      kit.haptic("close", t);
    }, { capture: true, passive: true });

    root.addEventListener("dragstart", (e) => {
      const t = e.target?.closest?.("[draggable='true'], .dl-item");
      if (t && !isOff(t)) kit.haptic("drag", t);
    }, { passive: true });

    root.addEventListener("drop", (e) => {
      const t = e.target?.closest?.("[data-draglist], [data-wb-drop], [data-model3d], [data-pdf-stage], [data-dv-sheet], [data-dv-json], [data-dv-hex], [data-dv-arc], [data-gm-stage], [data-fs-stage]");
      if (t && !isOff(t)) kit.haptic("select", t);
    }, { passive: true });

    root.addEventListener("invalid", (e) => {
      const t = e.target;
      if (isOff(t)) return;
      const now = performance.now();
      if (now - lastInvalid > 250) { lastInvalid = now; kit.haptic("error", t); }
    }, { capture: true, passive: true });

    root.addEventListener("keydown", (e) => {
      const t = e.target;
      if (isOff(t)) return;
      if (t.matches?.("[role='tab']") && ["ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown", "Home", "End"].includes(e.key)) {
        kit.haptic("select", t);
      }
    }, { passive: true });
  }
  _wirers.forEach((fn) => { try { fn(root, DS); } catch (e) { console.error(e); } });
  wireAutoAlt(root);
  wireDynamicSpacing(root);

  $$("[data-theme-set]", root).forEach((b) => {
    const box = b.closest(".themeswitch");
    if (!box || box.__ts) return;
    box.__ts = true;
    const sync = () => {
      const cur = document.documentElement.dataset.theme || "auto";
      $$("[data-theme-set]", box).forEach((x) => x.setAttribute("aria-pressed", String(x.dataset.themeSet === cur)));
    };
    box.addEventListener("click", (e) => {
      const x = e.target.closest("[data-theme-set]");
      if (!x) return;
      prefs.set("theme", x.dataset.themeSet === "auto" ? null : x.dataset.themeSet);
      if (x.dataset.themeSet === "auto") delete document.documentElement.dataset.theme;
      sync();
    });
    sync();
  });
}

function wireReveals(root) {
  const els = $$(".rise", root).filter((el) => !el.__rise);
  if (!els.length) return;
  els.forEach((el) => { el.__rise = true; });
  if (!("IntersectionObserver" in window) || reduced()) {
    els.forEach((el) => el.classList.add("in"));
    return;
  }
  const io = new IntersectionObserver((entries) => entries.forEach((e) => {
    if (!e.isIntersecting) return;
    e.target.classList.add("in");
    io.unobserve(e.target);
  }), { threshold: 0, rootMargin: "0px 0px -4% 0px" });
  els.forEach((el) => io.observe(el));
}

function wireTabs(root) {
  $$("[data-tabs]", root).forEach((box) => {
    if (box.__tabs) return;
    box.__tabs = true;
    const tabs = $$(':scope > .tablist > [role="tab"]', box);
    const panels = $$(':scope > [role="tabpanel"]', box);
    const pick = (i, focus) => {
      tabs.forEach((t, j) => {
        const on = i === j;
        t.setAttribute("aria-selected", String(on));
        t.tabIndex = on ? 0 : -1;
        if (panels[j]) panels[j].hidden = !on;
      });
      if (focus && tabs[i]) tabs[i].focus();
    };
    tabs.forEach((t, i) => {
      t.addEventListener("click", () => pick(i));
      t.addEventListener("keydown", (e) => {
        const vertical = t.closest('[role="tablist"]')?.getAttribute("aria-orientation") === "vertical";
        let n = null;
        if (e.key === "ArrowRight" || (vertical && e.key === "ArrowDown")) n = (i + 1) % tabs.length;
        else if (e.key === "ArrowLeft" || (vertical && e.key === "ArrowUp")) n = (i - 1 + tabs.length) % tabs.length;
        else if (e.key === "Home") n = 0;
        else if (e.key === "End") n = tabs.length - 1;
        if (n === null) return;
        e.preventDefault();
        pick(n, true);
      });
    });
    if (tabs.length) pick(Math.max(0, tabs.findIndex((t) => t.getAttribute("aria-selected") === "true")));
  });
}

function wireSelects(root) {
  $$("[data-select]", root).forEach((box) => {
    if (box.__sel) return;
    box.__sel = true;
    const btn = $(".select-btn", box);
    const menu = $(".select-menu", box);
    const out = $("output[data-select-out]", box);
    const input = $("input[data-select-input]", box);
    if (!btn || !menu) return;
    const opts = $$('[role="option"]', menu);
    let cursor = Math.max(0, opts.findIndex((o) => o.getAttribute("aria-selected") === "true"));
    const open = (on, focus) => {
      btn.setAttribute("aria-expanded", String(on));
      menu.hidden = !on;
      if (!on) return;
      opts.forEach((o) => (o.tabIndex = -1));
      const o = opts[cursor];
      if (o) { o.tabIndex = 0; if (focus) o.focus(); }
    };
    const choose = (o) => {
      opts.forEach((x) => x.setAttribute("aria-selected", String(x === o)));
      const label = o.dataset.label || o.textContent.trim();
      if (out) out.textContent = label;
      if (input) { input.value = o.dataset.value ?? label; input.dispatchEvent(new Event("change", { bubbles: true })); }
      btn.firstChild.textContent = label;
      open(false);
      btn.focus();
    };
    btn.addEventListener("click", () => open(menu.hidden, true));
    btn.addEventListener("keydown", (e) => {
      if (e.key === "Tab") { open(false); return; }
      if (e.key === "Escape") { e.preventDefault(); e.stopPropagation(); open(false); btn.focus(); return; }
      if (!["ArrowDown", "ArrowUp", "Home", "End"].includes(e.key)) return;
      e.preventDefault();
      if (menu.hidden) open(true, false);
      if (e.key === "Home") cursor = 0;
      else if (e.key === "End") cursor = opts.length - 1;
      else cursor = (cursor + (e.key === "ArrowDown" ? 1 : -1) + opts.length) % opts.length;
      opts.forEach((o) => (o.tabIndex = -1));
      const o = opts[cursor];
      if (o) { o.tabIndex = 0; o.focus(); }
    });
    opts.forEach((o, i) => {
      o.addEventListener("click", () => choose(o));
      o.addEventListener("keydown", (e) => {
        if (e.key === "Tab") { open(false); return; }
        if (e.key === "ArrowDown" || e.key === "ArrowUp") {
          e.preventDefault();
          cursor = (i + (e.key === "ArrowDown" ? 1 : -1) + opts.length) % opts.length;
          opts[cursor].focus();
        } else if (e.key === "Enter" || e.key === " ") { e.preventDefault(); choose(o); }
        else if (e.key === "Escape") { e.preventDefault(); e.stopPropagation(); open(false); btn.focus(); }
      });
    });
    document.addEventListener("click", (e) => { if (!box.contains(e.target) && !menu.hidden) open(false); });
  });
}

/* ── automatic alt text & desktop-only hover tooltips ──────────────── */
const CAN_HOVER = () => matchMedia("(hover: hover) and (pointer: fine)").matches;
const cleanLabel = (s, max = 96) => {
  const t = String(s || "").replace(/\s+/g, " ").trim();
  return t.length > max ? `${t.slice(0, max - 1).trimEnd()}…` : t;
};
const humanizeSrcName = (el) => {
  const raw = el.getAttribute("src") || el.dataset?.src || el.querySelector?.("source[src]")?.getAttribute("src") || "";
  if (!raw || raw.startsWith("data:") || raw.startsWith("blob:")) return "";
  try {
    const seg = raw.split(/[?#]/)[0].split("/").filter(Boolean).pop() || "";
    const base = decodeURIComponent(seg).replace(/\.[a-z0-9]{1,6}$/i, "");
    return cleanLabel(base.replace(/[-_]+/g, " "));
  } catch { return ""; }
};
const nearestHeadingText = (el) => {
  const scope = el.closest("figure, article, section, .card, .panel, .m3d, .pdf-studio, .dv-card, .dev-card, .wb-card, dialog") || el.parentElement;
  if (!scope) return "";
  const h = scope.querySelector("figcaption, .m3d-title, .pdf-title, .dv-title, .h3, .h2, h1, h2, h3, h4, strong, b");
  return cleanLabel(h?.textContent);
};
const ALT_DEFAULTS = { IMG: "Image", SVG: "Vector graphic", CANVAS: "Interactive canvas", VIDEO: "Video player", AUDIO: "Audio player", FIGURE: "Media figure", BUTTON: "Control button" };
const isDecorative = (el) => {
  if (el.getAttribute("aria-hidden") === "true") return true;
  if (el.getAttribute("role") === "presentation" || el.getAttribute("role") === "none") return true;
  if (el.tagName?.toUpperCase() === "SVG" && el.closest('[role="img"][aria-label], button[aria-label], a[aria-label]')) return true;
  return false;
};
const isIconOnlyButton = (el) => {
  if (el.tagName?.toUpperCase() !== "BUTTON" || el.getAttribute("aria-label")?.trim()) return false;
  const text = (el.textContent || "").replace(/[\s×✕✖‹›←→↑↓▲▼◀▶❚+−–—·•…⋯☰⚙★☆♥♡♪⏮⏭↓↗↖]/gu, "").trim();
  return text.length === 0;
};
function computeAutoAlt(el) {
  const tag = el.tagName?.toUpperCase() || "";
  return (
    cleanLabel(el.getAttribute("data-alt")) ||
    cleanLabel(el.getAttribute("data-label")) ||
    cleanLabel(el.getAttribute("data-title")) ||
    cleanLabel(el.getAttribute("title")) ||
    cleanLabel(el.getAttribute("alt")) ||
    cleanLabel(el.getAttribute("aria-label")) ||
    cleanLabel(el.closest("figure")?.querySelector("figcaption")?.textContent) ||
    humanizeSrcName(el) ||
    nearestHeadingText(el) ||
    ALT_DEFAULTS[tag] ||
    ""
  );
}
function ensureHoverTipHost() {
  if (!CAN_HOVER()) return null;
  let tip = document.getElementById("v9-hover-tip");
  if (!tip) {
    tip = document.createElement("div");
    tip.id = "v9-hover-tip";
    tip.className = "v9-hover-tip";
    tip.setAttribute("role", "tooltip");
    tip.setAttribute("aria-hidden", "true");
    document.body.appendChild(tip);
  }
  return tip;
}
function wireHoverTipDelegation() {
  if (document.__v9HoverTipWired || !CAN_HOVER()) return;
  document.__v9HoverTipWired = true;
  let active = null, timer = 0;
  const hide = () => {
    clearTimeout(timer); active = null;
    const tip = document.getElementById("v9-hover-tip");
    if (tip) { tip.classList.remove("is-open"); tip.setAttribute("aria-hidden", "true"); }
  };
  const show = (target) => {
    const text = target.getAttribute("data-hover-tip");
    if (!text) return;
    const tip = ensureHoverTipHost();
    if (!tip) return;
    tip.textContent = text;
    tip.setAttribute("aria-hidden", "false");
    const r = target.getBoundingClientRect();
    const tw = tip.offsetWidth || 160, th = tip.offsetHeight || 32, pad = 8;
    const top = r.top - th - 10 > pad ? r.top - th - 10 : Math.min(innerHeight - th - pad, r.bottom + 10);
    const left = Math.max(pad, Math.min(innerWidth - tw - pad, r.left + r.width / 2 - tw / 2));
    tip.style.transform = `translate3d(${Math.round(left)}px, ${Math.round(top)}px, 0)`;
    tip.classList.add("is-open");
  };
  document.addEventListener("pointerover", (e) => {
    if (e.pointerType !== "mouse" || !CAN_HOVER()) return;
    const target = e.target.closest?.("[data-hover-tip]");
    if (!target || target === active || target.closest("[aria-hidden='true']")) return;
    active = target; clearTimeout(timer);
    timer = setTimeout(() => { if (active === target) show(target); }, reduced() ? 0 : 120);
  }, { passive: true });
  document.addEventListener("pointerout", (e) => {
    if (active && (!e.relatedTarget || !active.contains(e.relatedTarget))) hide();
  }, { passive: true });
  document.addEventListener("scroll", hide, { passive: true, capture: true });
  document.addEventListener("pointerdown", hide, { passive: true });
  addEventListener("blur", hide, { passive: true });
}
/* ── Universal dynamic shadow + motion spacing engine ───────────────── */
function parseShadowBleed(shadowStr) {
  let top = 0, right = 0, bottom = 0, left = 0;
  if (!shadowStr || shadowStr === "none") return { top, right, bottom, left, max: 0 };
  /* Split comma-separated shadow layers outside parentheses (e.g. rgba(...)) */
  const layers = [];
  let depth = 0, buf = "";
  for (const ch of shadowStr) {
    if (ch === "(") depth++;
    else if (ch === ")") depth = Math.max(0, depth - 1);
    if (ch === "," && depth === 0) { layers.push(buf); buf = ""; }
    else buf += ch;
  }
  if (buf.trim()) layers.push(buf);
  for (const layer of layers) {
    if (/\binset\b/i.test(layer)) continue;
    const nums = layer.replace(/rgba?\([^)]*\)|hsla?\([^)]*\)|color-mix\([^)]*\)|#[0-9a-f]+/gi, "")
      .match(/-?\d*\.?\d+px/g);
    if (!nums || nums.length < 2) continue;
    const ox = parseFloat(nums[0]) || 0;
    const oy = parseFloat(nums[1]) || 0;
    const blur = parseFloat(nums[2]) || 0;
    const spread = parseFloat(nums[3]) || 0;
    const pad = blur + spread;
    top = Math.max(top, Math.max(0, pad - oy));
    right = Math.max(right, Math.max(0, pad + ox));
    bottom = Math.max(bottom, Math.max(0, pad + oy));
    left = Math.max(left, Math.max(0, pad - ox));
  }
  return {
    top: Math.ceil(top),
    right: Math.ceil(right),
    bottom: Math.ceil(bottom),
    left: Math.ceil(left),
    max: Math.ceil(Math.max(top, right, bottom, left)),
  };
}

let _dynSpaceObs = false;
let _dynMeasure = null;
function wireDynamicSpacing(root = document) {
  const readPx = (cs, name, fb) => {
    const v = parseFloat(cs.getPropertyValue(name));
    return Number.isFinite(v) ? v : fb;
  };
  const measure = (targetRoot = document) => {
    const rcs = getComputedStyle(document.documentElement);
    const baseCard = readPx(rcs, "--s4", 16);
    const baseTight = readPx(rcs, "--s2", 8);
    const isMotionOff = reduced();
    const baseMotion = isMotionOff ? 0 : readPx(rcs, "--motion-pad", 6);
    const scope = targetRoot.querySelectorAll
      ? targetRoot.querySelectorAll("main .section, .grid, .grid-2, .grid-3, .grid-4, .stack, .cluster, .split, .sidebar-lay, .bento, .hub, .pal-grid, .cards, .play-grid")
      : [];
    const updates = [];
    scope.forEach((box) => {
      const cs = getComputedStyle(box);
      if (cs.display !== "flex" && cs.display !== "inline-flex" && cs.display !== "grid" && cs.display !== "inline-grid") return;
      const isTight = box.matches(".cluster, .pal-grid");
      const baseGap = isTight ? baseTight : baseCard;
      let maxBleed = 0;
      let extraLift = 0;
      for (const child of box.children) {
        if (child.nodeType !== 1 || child.hidden) continue;
        const prevCTr = child.style.transition;
        child.style.transition = "none";
        const bleed = parseShadowBleed(getComputedStyle(child).boxShadow);
        child.style.transition = prevCTr;
        if (bleed.max > maxBleed) maxBleed = bleed.max;
        if (!isMotionOff && child.matches(".lrdl-box, [data-box], .card, .pricing, .post-card, .testimonial, .feature, .vdemo, .play-card, .wb-card, .dv-card, .m3d, .pdf-studio, .um-media, .pal-btn, .btn")) {
          extraLift = Math.max(extraLift, isTight ? 2 : 4);
        }
      }
      if (maxBleed === 0 && extraLift === 0) {
        if (box.hasAttribute("data-dyn-gap")) {
          updates.push([box, null, 0, 0, baseGap]);
        }
        return;
      }
      const motionTotal = isMotionOff ? 0 : (isTight ? Math.round(baseMotion * 0.5) : baseMotion) + extraLift;
      const target = Math.round(baseGap + Math.min(maxBleed, 20) + motionTotal);
      if (
        Number(box.dataset.dynGapPx || 0) !== target ||
        Number(box.dataset.dynBleed || -1) !== Math.min(maxBleed, 20) ||
        Number(box.dataset.dynMotion || -1) !== motionTotal
      ) {
        updates.push([box, target, Math.min(maxBleed, 20), motionTotal, Math.round(baseGap)]);
      }
    });
    for (const [box, target, bleed, motionTotal, baseGap] of updates) {
      if (target === null) {
        delete box.dataset.dynGap;
        delete box.dataset.dynGapPx;
        delete box.dataset.dynBleed;
        delete box.dataset.dynMotion;
        delete box.dataset.dynBase;
        box.style.removeProperty("--dyn-computed-gap");
        continue;
      }
      box.dataset.dynGap = "";
      box.dataset.dynBase = String(baseGap);
      box.dataset.dynBleed = String(bleed);
      box.dataset.dynMotion = String(motionTotal);
      box.dataset.dynGapPx = String(target);
      box.dataset.dynLabel = `gap ${target}px (${baseGap} + ${bleed}s + ${motionTotal}m)`;
      box.style.setProperty("--dyn-computed-gap", `${target}px`);
    }
    return updates.length;
  };
  _dynMeasure = measure;
  measure(root);
  if (!_dynSpaceObs && typeof document !== "undefined") {
    _dynSpaceObs = true;
    let t = 0;
    const sched = () => {
      clearTimeout(t);
      t = setTimeout(() => measure(document), 120);
    };
    addEventListener("resize", sched, { passive: true });
    document.fonts?.ready?.then(sched);
    new MutationObserver(sched).observe(document.documentElement, {
      attributes: true,
      attributeFilter: ["data-motion", "data-contrast", "data-palette"],
    });
  }
}

const spacing = {
  refresh: (root = document) => (_dynMeasure ? _dynMeasure(root) : wireDynamicSpacing(root)),
  isGuidesOn: () => document.documentElement.hasAttribute("data-space-debug"),
  toggleGuides(force) {
    const next = typeof force === "boolean" ? force : !document.documentElement.hasAttribute("data-space-debug");
    if (next) {
      if (_dynMeasure) _dynMeasure(document);
      document.documentElement.setAttribute("data-space-debug", "");
    } else {
      document.documentElement.removeAttribute("data-space-debug");
    }
    return next;
  },
  measureElement(el) {
    if (!el) return { base: 16, bleed: 0, motion: 0, total: 16 };
    const rcs = getComputedStyle(document.documentElement);
    const base = parseFloat(rcs.getPropertyValue("--s4")) || 16;
    const isMotionOff = reduced();
    const motion = isMotionOff ? 0 : (parseFloat(rcs.getPropertyValue("--motion-pad")) || 6) + 4;
    const prevTr = el.style.transition;
    el.style.transition = "none";
    void el.offsetWidth;
    const rawShadow = getComputedStyle(el).boxShadow;
    el.style.transition = prevTr;
    const bleed = Math.min(parseShadowBleed(rawShadow).max, 20);
    return { base: Math.round(base), bleed, motion: Math.round(motion), total: Math.round(base + bleed + motion) };
  },
};

function wireAutoAlt(root = document) {
  $$("img, svg, canvas, video, audio, figure, button, [data-hover-tip]", root).forEach((el) => {
    if (el.__autoAlt) return;
    el.__autoAlt = true;
    if (isDecorative(el)) return;
    const tag = el.tagName.toUpperCase();
    const isMedia = tag === "IMG" || tag === "SVG" || tag === "CANVAS" || tag === "VIDEO" || tag === "AUDIO" || tag === "FIGURE";
    const isBtn = isIconOnlyButton(el);
    if (!isMedia && !isBtn && !el.hasAttribute("data-hover-tip")) return;
    const label = computeAutoAlt(el);
    if (!label) return;
    if (tag === "IMG") { if (!el.getAttribute("alt")?.trim()) el.setAttribute("alt", label); }
    else if (tag === "SVG" || tag === "CANVAS") {
      if (!el.getAttribute("role")) el.setAttribute("role", "img");
      if (!el.getAttribute("aria-label")?.trim()) el.setAttribute("aria-label", label);
    } else if (!el.getAttribute("aria-label")?.trim()) el.setAttribute("aria-label", label);
    if (!el.hasAttribute("data-alt")) el.setAttribute("data-alt", label);
    if (!el.hasAttribute("data-hover-tip") && CAN_HOVER()) el.setAttribute("data-hover-tip", label);
  });
  wireHoverTipDelegation();
}

const notifySide = () => document.dispatchEvent(new CustomEvent("lrdl:side-change"));
function closeDialogSide(d) {
  if (!d || (!d.open && !d.hasAttribute("open")) || d.classList.contains("is-closing")) return;
  const finish = () => {
    d.classList.remove("is-closing");
    if (typeof d.close === "function" && d.open) d.close();
    else d.removeAttribute("open");
    notifySide();
  };
  if (innerWidth >= 720 && !reduced()) {
    const tok = (d.__closeTok = (d.__closeTok || 0) + 1);
    d.classList.add("is-closing");
    notifySide();
    setTimeout(() => { if (d.__closeTok === tok) finish(); }, 340);
  } else {
    finish();
  }
}
function wireDialogs(root) {
  $$(".drawer[popover], .v9-pop[popover]", root).forEach((dr) => {
    if (dr.__drSide) return; dr.__drSide = true;
    dr.addEventListener("toggle", notifySide);
  });
  if (!document.__lrdlDlgEsc) {
    document.__lrdlDlgEsc = true;
    document.addEventListener("keydown", (e) => {
      if (e.key !== "Escape") return;
      const open = [...document.querySelectorAll("dialog.v9-dialog[open], dialog.lb-dialog[open]")].pop();
      if (open && !open.classList.contains("is-closing")) {
        e.preventDefault();
        closeDialogSide(open);
      }
    });
  }
  const openInBar = (b, d, id, fallbackTitle) => {
    const bar = document.querySelector("lrdl-bar");
    if (!bar || typeof bar.openCustomPanel !== "function") return false;
    if (bar.isCustomOpen?.(id)) { bar.close(); return true; }
    const title = d.getAttribute("aria-label")
      || d.querySelector("h1,h2,h3,h4,.lb-bar span")?.textContent.trim()
      || b.textContent.trim()
      || fallbackTitle;
    DS.flyToBar(b, () => {
      if (bar.isCustomOpen?.(id)) return;
      const wrap = document.createElement("div");
      wrap.className = "bar-custom-body";
      while (d.firstChild) wrap.appendChild(d.firstChild);
      const opened = DS.openBarPanel({
        id,
        title,
        content: wrap,
        opener: b,
        onClose: () => { while (wrap.firstChild) d.appendChild(wrap.firstChild); },
      });
      if (!opened) { while (wrap.firstChild) d.appendChild(wrap.firstChild); }
    });
    return true;
  };
  $$("[data-dlg-open]", root).forEach((b) => {
    if (b.__dlg) return;
    b.__dlg = true;
    b.addEventListener("click", () => {
      const id = b.dataset.dlgOpen;
      const d = document.getElementById(id);
      if (!d) return;
      if (openInBar(b, d, id, "Dialog")) return;
      d.__closeTok = (d.__closeTok || 0) + 1;
      d.classList.remove("is-closing");
      const opener = b;
      const desktopSide = innerWidth >= 720;
      if (desktopSide && d.show) d.show();
      else if (d.showModal) d.showModal();
      else d.setAttribute("open", "");
      notifySide();
      const release = desktopSide ? () => {} : trapFocus(d, () => closeDialogSide(d));
      d.addEventListener("close", () => { release(); notifySide(); opener.focus(); }, { once: true });
      if (!d.__backdrop) {
        d.__backdrop = true;
        d.addEventListener("click", (e) => {
          if (e.target !== d || innerWidth >= 720) return;
          const r = d.getBoundingClientRect();
          if (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom) closeDialogSide(d);
        });
      }
    });
  });
  $$("[data-dlg-close]", root).forEach((b) => {
    if (b.__dc) return;
    b.__dc = true;
    b.addEventListener("click", () => {
      const dlg = b.closest("dialog");
      if (dlg) closeDialogSide(dlg);
      else document.querySelector("lrdl-bar")?.close?.();
    });
  });
  $$("[data-lb-open]", root).forEach((b) => {
    if (b.__lb) return;
    b.__lb = true;
    b.addEventListener("click", () => {
      const id = b.dataset.lbOpen;
      const d = document.getElementById(id);
      if (!d) return;
      if (openInBar(b, d, id, "Preview")) return;
      d.__closeTok = (d.__closeTok || 0) + 1;
      d.classList.remove("is-closing");
      const opener = b;
      if (innerWidth >= 720 && d.show) d.show();
      else if (d.showModal) d.showModal();
      else d.setAttribute("open", "");
      notifySide();
      d.addEventListener("close", () => { notifySide(); opener.focus(); }, { once: true });
    });
  });
  $$("[data-lb-close]", root).forEach((b) => {
    if (b.__lc) return;
    b.__lc = true;
    b.addEventListener("click", () => {
      const dlg = b.closest("dialog");
      if (dlg) closeDialogSide(dlg);
      else document.querySelector("lrdl-bar")?.close?.();
    });
  });

  /* Route all [popovertarget] drawers/menus/tours/popconfirms/splitbtns into lrdl-bar */
  if (!root.__lrdlPopRoute) {
    root.__lrdlPopRoute = true;
    root.addEventListener("click", (e) => {
      const btn = e.target.closest?.("[popovertarget]");
      if (!btn) return;
      const bar = document.querySelector("lrdl-bar");
      if (!bar || typeof bar.openCustomPanel !== "function") return;
      if (btn.getAttribute("popovertargetaction") === "hide") {
        if (btn.closest(".bar-panel")) {
          e.preventDefault();
          bar.close();
        }
        return;
      }
      const id = btn.getAttribute("popovertarget");
      const pop = id ? document.getElementById(id) : null;
      if (!pop || !pop.matches(".drawer, .v9-pop")) return;
      e.preventDefault();
      if (bar.isCustomOpen?.(id)) { bar.close(); return; }
      const title = pop.getAttribute("aria-label")
        || pop.querySelector("b, .drawer-head b, .tour-head b")?.textContent.trim()
        || btn.getAttribute("aria-label")
        || btn.textContent.trim()
        || "Menu";
      DS.flyToBar(btn, () => {
        if (bar.isCustomOpen?.(id)) return;
        const wrap = document.createElement("div");
        wrap.className = "bar-custom-body";
        const actRow = pop.querySelector(".tour-actions, .dialog-actions, .cluster");
        const restoreList = [];
        let actionsNode = null;
        if (actRow && actRow.querySelector("button")) {
          actionsNode = actRow;
          restoreList.push({ node: actRow, parent: actRow.parentNode, next: actRow.nextSibling });
        }
        while (pop.firstChild) wrap.appendChild(pop.firstChild);
        const opened = DS.openBarPanel({
          id,
          title,
          content: wrap,
          actions: actionsNode,
          opener: btn,
          onClose: () => {
            while (wrap.firstChild) pop.appendChild(wrap.firstChild);
            restoreList.forEach(({ node, parent, next }) => {
              if (!parent) return;
              if (next && next.parentNode === parent) parent.insertBefore(node, next);
              else parent.appendChild(node);
            });
          },
        });
        if (!opened) {
          while (wrap.firstChild) pop.appendChild(wrap.firstChild);
        }
      });
    }, { capture: true });
  }
}

function wireCarousels(root) {
  $$("[data-carousel]", root).forEach((box) => {
    if (box.__car) return;
    box.__car = true;
    const track = $(".car-track", box);
    const prev = $("[data-prev]", box);
    const next = $("[data-next]", box);
    if (!track) return;
    const gap = () => parseFloat(getComputedStyle(track).columnGap) || 16;
    const step = () => {
      const first = track.firstElementChild;
      return first ? first.getBoundingClientRect().width + gap() : track.clientWidth * 0.9;
    };
    let raf = 0;
    const syncBounds = () => {
      const max = Math.max(0, track.scrollWidth - track.clientWidth);
      const atStart = track.scrollLeft <= 2;
      const atEnd = track.scrollLeft >= max - 2;
      if (prev) { prev.disabled = atStart; prev.setAttribute("aria-disabled", String(atStart)); }
      if (next) { next.disabled = atEnd; next.setAttribute("aria-disabled", String(atEnd)); }
    };
    const scrollByStep = (dir, btn) => {
      const behavior = reduced() ? "auto" : "smooth";
      track.scrollBy({ left: dir * step(), behavior });
      if (btn) kit.haptic("tick", btn);
    };
    if (prev) prev.addEventListener("click", () => scrollByStep(-1, prev));
    if (next) next.addEventListener("click", () => scrollByStep(1, next));
    track.addEventListener("scroll", () => {
      if (raf) return;
      raf = requestAnimationFrame(() => { raf = 0; syncBounds(); });
    }, { passive: true });
    box.addEventListener("keydown", (e) => {
      if (e.key === "ArrowLeft") { e.preventDefault(); scrollByStep(-1, prev); }
      else if (e.key === "ArrowRight") { e.preventDefault(); scrollByStep(1, next); }
    });
    if ("ResizeObserver" in window) {
      const ro = new ResizeObserver(syncBounds);
      ro.observe(track);
      addEventListener("pagehide", () => ro.disconnect(), { once: true });
    }
    syncBounds();
  });
}

function wirePlayers(root) {
  $$("[data-audio-player]", root).forEach((box) => {
    if (box.__ap) return;
    box.__ap = true;
    const audio = $("[data-ap-audio]", box);
    const btn = $("[data-ap-toggle]", box);
    const seek = $("[data-ap-seek]", box);
    const time = $("[data-ap-time]", box);
    if (!audio || !btn) return;
    const fmt = (t) => (isFinite(t) ? `${Math.floor(t / 60)}:${String(Math.floor(t % 60)).padStart(2, "0")}` : "0:00");
    btn.setAttribute("aria-pressed", "false");
    btn.addEventListener("click", () => {
      kit.haptic("tap", btn);
      if (audio.paused) audio.play?.().catch(() => {});
      else audio.pause();
    });
    audio.addEventListener("play", () => {
      btn.textContent = "❚❚";
      btn.setAttribute("aria-label", "Pause");
      btn.setAttribute("aria-pressed", "true");
    });
    audio.addEventListener("pause", () => {
      btn.textContent = "▶";
      btn.setAttribute("aria-label", "Play");
      btn.setAttribute("aria-pressed", "false");
    });
    audio.addEventListener("ended", () => {
      btn.textContent = "▶";
      btn.setAttribute("aria-label", "Play");
      btn.setAttribute("aria-pressed", "false");
      if (seek) { seek.value = "0"; seek.setAttribute("aria-valuetext", `0:00 of ${fmt(audio.duration)}`); }
    });
    audio.addEventListener("timeupdate", () => {
      if (time) time.textContent = fmt(audio.currentTime);
      if (seek && audio.duration) {
        seek.value = String((audio.currentTime / audio.duration) * 100);
        seek.setAttribute("aria-valuetext", `${fmt(audio.currentTime)} of ${fmt(audio.duration)}`);
      }
    });
    seek?.addEventListener("input", () => {
      if (audio.duration) {
        audio.currentTime = (seek.value / 100) * audio.duration;
        seek.setAttribute("aria-valuetext", `${fmt(audio.currentTime)} of ${fmt(audio.duration)}`);
      }
    });
    addEventListener("pagehide", () => { if (!audio.paused) audio.pause(); }, { once: true });
  });
}

function wireCounters(root) {
  $$("[data-count]", root).forEach((el) => {
    if (el.__cu) return;
    el.__cu = true;
    const to = Number(el.dataset.count);
    if (!isFinite(to)) return;
    if (el.closest("[data-filterbar]")) return;
    const dec = (String(el.dataset.count).split(".")[1] || "").length;
    const fmt = (n) => n.toFixed(dec);
    if (reduced()) { el.textContent = fmt(to); return; }
    let raf = 0;
    const io = new IntersectionObserver(([e]) => {
      if (!e.isIntersecting) return;
      io.disconnect();
      const t0 = performance.now();
      const step = (t) => {
        const p = Math.min(1, (t - t0) / 900);
        el.textContent = fmt(to * (1 - Math.pow(1 - p, 3)));
        if (p < 1) raf = requestAnimationFrame(step);
        else raf = 0;
      };
      raf = requestAnimationFrame(step);
    }, { threshold: 0.5 });
    io.observe(el);
    addEventListener("pagehide", () => { io.disconnect(); if (raf) { cancelAnimationFrame(raf); raf = 0; } }, { once: true });
  });
}

function wireTimers(root) {
  $$("[data-timer]", root).forEach((box) => {
    if (box.__tm) return;
    box.__tm = true;
    const disp = $(".timer-display", box);
    const laps = $(".timer-laps", box);
    const go = $("[data-timer-go]", box);
    if (go && !go.hasAttribute("aria-pressed")) go.setAttribute("aria-pressed", "false");
    let t = 0, started = 0, tick = null;
    const fmt = (ms) => `${String(Math.floor(ms / 60000)).padStart(2, "0")}:${String(Math.floor((ms % 60000) / 1000)).padStart(2, "0")}.${Math.floor((ms % 1000) / 100)}`;
    const stop = () => { if (tick) { clearInterval(tick); tick = null; } };
    box.addEventListener("click", (e) => {
      const goBtn = e.target.closest("[data-timer-go]");
      if (goBtn) {
        if (tick) {
          stop();
          t = Date.now() - started;
          if (go) { go.textContent = "Start"; go.setAttribute("aria-pressed", "false"); }
          kit.haptic("tap", goBtn);
        } else {
          started = Date.now() - t;
          tick = setInterval(() => { t = Date.now() - started; if (disp) disp.textContent = fmt(t); }, 100);
          if (go) { go.textContent = "Pause"; go.setAttribute("aria-pressed", "true"); }
          kit.haptic("tick", goBtn);
        }
      }
      const lapBtn = e.target.closest("[data-timer-lap]");
      if (lapBtn && laps && disp) {
        const li = document.createElement("li"); li.textContent = disp.textContent; laps.prepend(li);
        motion.pulse(li, 1.04);
        kit.haptic("tick", lapBtn);
      }
      const resetBtn = e.target.closest("[data-timer-reset]");
      if (resetBtn) {
        stop(); t = 0;
        if (disp) disp.textContent = fmt(0);
        if (laps) laps.innerHTML = "";
        if (go) { go.textContent = "Start"; go.setAttribute("aria-pressed", "false"); }
        kit.haptic("tap", resetBtn);
      }
    });
    addEventListener("pagehide", stop, { once: true });
  });
  $$("[data-countdown]", root).forEach((el) => {
    if (el.__cd) return;
    el.__cd = true;
    const parsed = new Date(el.dataset.to || Date.now() + 3600e3).getTime();
    const to = Number.isFinite(parsed) ? parsed : Date.now() + 3600e3;
    let cdTimer = null;
    const draw = () => {
      const d = Math.max(0, to - Date.now());
      const h = Math.floor(d / 3600e3), m = Math.floor((d % 3600e3) / 60e3), s = Math.floor((d % 60e3) / 1000);
      el.textContent = `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
      if (d <= 0 && cdTimer) { clearInterval(cdTimer); cdTimer = null; }
    };
    draw();
    if (to > Date.now()) {
      cdTimer = setInterval(draw, 1000);
      addEventListener("pagehide", () => { if (cdTimer) { clearInterval(cdTimer); cdTimer = null; } }, { once: true });
    }
  });
}

function wirePolls(root) {
  $$("[data-poll]", root).forEach((box) => {
    if (box.__poll) return;
    box.__poll = true;
    const btn = $("[data-poll-vote]", box);
    btn?.addEventListener("click", () => {
      if (!box.querySelector("input:checked")) {
        motion.shake(box);
        kit.haptic("warn", btn);
        toast({ text: "Pick an option first.", tone: "warn" });
        return;
      }
      btn.textContent = "Counted";
      btn.disabled = true;
      btn.setAttribute("aria-disabled", "true");
      $$("input", box).forEach((inp) => { inp.disabled = true; });
      motion.pulse(btn, 1.06);
      kit.haptic("success", btn);
      toast({ text: "Vote counted.", tone: "ok" });
    });
  });
}

function wireToggles(root) {
  $$("[data-flip]", root).forEach((b) => {
    if (b.__fl) return;
    b.__fl = true;
    b.setAttribute("aria-pressed", String(b.classList.contains("is-flipped")));
    b.addEventListener("click", () => {
      b.classList.toggle("is-flipped");
      b.setAttribute("aria-pressed", String(b.classList.contains("is-flipped")));
      kit.haptic("tick", b);
    });
  });
  $$("[data-sig-clear]", root).forEach((b) => {
    if (b.__sc) return;
    b.__sc = true;
    b.addEventListener("click", () => {
      const cv = b.closest(".sig")?.querySelector(".sig-canvas");
      const ctx = cv?.getContext("2d");
      if (cv && ctx) {
        ctx.clearRect(0, 0, cv.width, cv.height);
        kit.haptic("tap", b);
      }
    });
  });
}

function wireCopy(root) {
  $$("[data-copy]", root).forEach((b) => {
    if (b.__cp) return;
    b.__cp = true;
    b.addEventListener("click", () => {
      copyText(b.dataset.copy || "");
      if (b.__cpOld === undefined) b.__cpOld = b.textContent;
      b.textContent = "Copied";
      motion.pulse(b, 1.06);
      kit.haptic("tick", b);
      clearTimeout(b.__cpTimer);
      b.__cpTimer = setTimeout(() => { b.textContent = b.__cpOld; b.__cpOld = undefined; }, 1400);
    });
    addEventListener("pagehide", () => clearTimeout(b.__cpTimer), { once: true });
  });
}

function wireTagsInputs(root) {
  $$("[data-tagsinput]", root).forEach((box) => {
    if (box.__ti) return;
    box.__ti = true;
    const tags = $(".ti-tags", box);
    const input = $(".ti-input", box);
    if (!tags || !input) return;
    const add = (v) => {
      const text = String(v || "").trim();
      if (!text) return;
      if ([...tags.querySelectorAll(".ti-tag")].some((t) => (t.firstChild?.textContent || "").trim() === text)) {
        motion.shake(input);
        kit.haptic("warn", input);
        return;
      }
      const tag = document.createElement("span");
      tag.className = "ti-tag";
      tag.textContent = text;
      const x = document.createElement("button");
      x.type = "button"; x.className = "ti-x"; x.dataset.tiX = "";
      x.setAttribute("aria-label", `Remove ${text}`); x.textContent = "×";
      tag.appendChild(x); tags.appendChild(tag);
      motion.pulse(tag, 1.08);
      kit.haptic("tick", input);
    };
    input.addEventListener("keydown", (e) => {
      if (e.key === "Enter" && input.value.trim()) { e.preventDefault(); add(input.value); input.value = ""; }
      else if (e.key === "Backspace" && !input.value && tags.lastElementChild) {
        tags.lastElementChild.remove();
        kit.haptic("tap", input);
      }
    });
    tags.addEventListener("click", (e) => {
      const x = e.target.closest("[data-ti-x]");
      if (!x) return;
      x.closest(".ti-tag")?.remove();
      kit.haptic("tap", input);
      input.focus();
    });
  });
}

function wireInlineEdits(root) {
  $$("[data-inline-edit]", root).forEach((box) => {
    if (box.__ie) return;
    box.__ie = true;
    const t = $(".ie-text", box);
    if (!t) return;
    let before = t.textContent;
    const start = () => { if (t.isContentEditable) return; before = t.textContent; t.contentEditable = "true"; t.focus(); };
    const stop = () => { if (!t.isContentEditable) return; t.contentEditable = "false"; };
    t.addEventListener("click", start);
    t.addEventListener("focus", start);
    t.addEventListener("blur", stop);
    t.addEventListener("keydown", (e) => {
      if (e.key === "Escape") { e.preventDefault(); t.textContent = before; t.blur(); }
      else if (e.key === "Enter") { e.preventDefault(); t.blur(); }
    });
  });
}

function wireFilterbars(root) {
  $$("[data-filterbar]", root).forEach((box) => {
    if (box.__fb) return;
    box.__fb = true;
    const input = $(".filterbar-input", box);
    const count = $("[data-count]", box);
    const clear = $("[data-clear]", box);
    const list = box.nextElementSibling;
    if (!input || !list) return;
    if (count && !count.hasAttribute("aria-live")) count.setAttribute("aria-live", "polite");
    const items = $$(".filter-item", list).filter((it) => !it.classList.contains("filter-empty"));
    const emptyRow = $(".filter-empty", list);
    const run = () => {
      const q = input.value.trim().toLowerCase();
      let n = 0;
      items.forEach((it) => { const hit = !q || it.textContent.toLowerCase().includes(q); it.hidden = !hit; if (hit) n++; });
      if (emptyRow) emptyRow.hidden = n > 0;
      if (count) count.textContent = String(n);
      if (clear) clear.hidden = !q;
    };
    input.addEventListener("input", run);
    input.addEventListener("keydown", (e) => {
      if (e.key === "Escape" && input.value) { e.preventDefault(); input.value = ""; run(); kit.haptic("tap", input); }
    });
    clear?.addEventListener("click", () => { input.value = ""; run(); kit.haptic("tap", clear); input.focus(); });
  });
}

function wireCommands(root) {
  $$("[data-command]", root).forEach((box) => {
    if (box.__cmd) return;
    box.__cmd = true;
    const input = $("input", box);
    const items = $$(".cmd-item", box);
    const empty = $(".cmd-empty", box);
    if (!input) return;
    let idx = -1;
    const vis = () => items.filter((it) => !it.hidden);
    const mark = (v) => v.forEach((it, i) => it.classList.toggle("is-active", i === idx));
    const run = () => {
      const q = input.value.trim().toLowerCase();
      let n = 0;
      items.forEach((it) => { const hit = !q || it.textContent.toLowerCase().includes(q); it.hidden = !hit; if (hit) n++; });
      if (empty) empty.hidden = n > 0;
      idx = -1;
      mark(vis());
    };
    input.addEventListener("input", run);
    input.addEventListener("keydown", (e) => {
      const v = vis();
      if (e.key === "ArrowDown" && v.length) { e.preventDefault(); idx = (idx + 1) % v.length; mark(v); v[idx]?.scrollIntoView?.({ block: "nearest" }); }
      else if (e.key === "ArrowUp" && v.length) { e.preventDefault(); idx = (idx - 1 + v.length) % v.length; mark(v); v[idx]?.scrollIntoView?.({ block: "nearest" }); }
      else if (e.key === "Escape" && input.value) { e.preventDefault(); input.value = ""; run(); kit.haptic("tap", input); }
      else if (e.key === "Enter") {
        const target = (idx >= 0 && v[idx]) || v[0];
        if (target) { e.preventDefault(); kit.haptic("tick", target); target.click(); }
      }
    });
  });
}

function wireAutocompletes(root) {
  $$("[data-autocomplete]", root).forEach((box, boxIdx) => {
    if (box.__ac) return;
    box.__ac = true;
    const input = $("input", box);
    const list = $(".ac-list", box);
    const empty = $(".ac-empty", box);
    const items = $$(".ac-item", box);
    if (!input || !list) return;
    items.forEach((it, i) => { if (!it.id) it.id = `ac-opt-${boxIdx}-${i}`; });
    let idx = -1;
    const vis = () => items.filter((it) => !it.hidden);
    const mark = (v) => {
      v.forEach((it, i) => it.classList.toggle("is-active", i === idx));
      const act = v[idx];
      if (act?.id) input.setAttribute("aria-activedescendant", act.id);
      else input.removeAttribute("aria-activedescendant");
    };
    const run = () => {
      const q = input.value.trim().toLowerCase();
      let n = 0;
      items.forEach((it) => { const hit = !q || it.textContent.toLowerCase().includes(q); it.hidden = !hit; if (hit) n++; });
      list.hidden = !q;
      input.setAttribute("aria-expanded", String(!!q));
      if (empty) empty.hidden = n > 0;
      idx = -1;
      mark(vis());
    };
    input.addEventListener("input", run);
    input.addEventListener("keydown", (e) => {
      const v = vis();
      if (e.key === "Escape") { list.hidden = true; idx = -1; mark(v); input.setAttribute("aria-expanded", "false"); }
      else if (e.key === "ArrowDown" && v.length) { e.preventDefault(); list.hidden = false; input.setAttribute("aria-expanded", "true"); idx = (idx + 1) % v.length; mark(v); }
      else if (e.key === "ArrowUp" && v.length) { e.preventDefault(); list.hidden = false; input.setAttribute("aria-expanded", "true"); idx = (idx - 1 + v.length) % v.length; mark(v); }
      else if (e.key === "Enter" && !list.hidden && v[idx]) { e.preventDefault(); v[idx].click(); idx = -1; mark(v); }
    });
    items.forEach((it) => it.addEventListener("click", () => {
      input.value = it.textContent.trim();
      list.hidden = true;
      idx = -1;
      mark(vis());
      input.setAttribute("aria-expanded", "false");
      kit.haptic("tick", input);
    }));
    document.addEventListener("click", (e) => { if (!box.contains(e.target)) { list.hidden = true; idx = -1; mark(vis()); input.setAttribute("aria-expanded", "false"); } });
  });
}

function wireSignature(root) {
  $$(".sig-canvas", root).forEach((cv) => {
    if (cv.__sg) return;
    cv.__sg = true;
    const ctx = cv.getContext("2d");
    if (!ctx) return;
    ctx.lineWidth = 2.5; ctx.lineCap = "round"; ctx.lineJoin = "round";
    ctx.strokeStyle = getComputedStyle(cv).color || "#111";
    let on = false;
    const pt = (e) => {
      const r = cv.getBoundingClientRect();
      return [(e.clientX - r.left) * cv.width / r.width, (e.clientY - r.top) * cv.height / r.height];
    };
    cv.addEventListener("pointerdown", (e) => { on = true; ctx.strokeStyle = getComputedStyle(cv).color || "#111"; try { cv.setPointerCapture(e.pointerId); } catch { /* ignore */ } const p = pt(e); ctx.beginPath(); ctx.moveTo(p[0], p[1]); });
    cv.addEventListener("pointermove", (e) => { if (!on) return; const p = pt(e); ctx.lineTo(p[0], p[1]); ctx.stroke(); });
    const stop = () => { on = false; };
    cv.addEventListener("pointerup", stop);
    cv.addEventListener("pointercancel", stop);
  });
}

function wirePlayful(root) {
  $$("[data-magnetic]", root).forEach((b) => {
    if (b.__mg) return;
    b.__mg = true;
    let rect = null, raf = 0, lx = 0, ly = 0;
    b.addEventListener("pointerenter", () => { rect = b.getBoundingClientRect(); }, { passive: true });
    b.addEventListener("pointermove", (e) => {
      if (reduced()) return;
      lx = e.clientX; ly = e.clientY;
      if (raf) return;
      raf = requestAnimationFrame(() => {
        raf = 0;
        const r = rect || b.getBoundingClientRect();
        if (!r.width || !r.height) return;
        const dx = (lx - (r.left + r.width / 2)) / r.width * 12;
        const dy = (ly - (r.top + r.height / 2)) / r.height * 12;
        b.style.transform = `translate3d(${dx.toFixed(1)}px, ${dy.toFixed(1)}px, 0)`;
      });
    }, { passive: true });
    b.addEventListener("pointerleave", () => { rect = null; if (raf) { cancelAnimationFrame(raf); raf = 0; } b.style.transform = ""; }, { passive: true });
  });
  $$("[data-scramble]", root).forEach((el) => {
    if (el.__sc) return;
    el.__sc = true;
    const final = el.dataset.scramble || el.textContent;
    if (reduced()) return;
    const chars = "!<>-_/[]{}-=+*^?#";
    let frame = 0;
    const total = Math.max(8, final.length * 2);
    const iv = setInterval(() => {
      frame++;
      el.textContent = final.split("").map((ch, i) => ch === " " ? " " : i < frame / 2 ? ch : chars[Math.floor(Math.random() * chars.length)]).join("");
      if (frame >= total) { clearInterval(iv); el.textContent = final; }
    }, 40);
  });
  $$("[data-tilt]", root).forEach((box) => {
    if (box.__tl) return;
    box.__tl = true;
    let rect = null, raf = 0, lx = 0, ly = 0;
    box.addEventListener("pointerenter", () => { rect = box.getBoundingClientRect(); }, { passive: true });
    box.addEventListener("pointermove", (e) => {
      if (reduced()) return;
      lx = e.clientX; ly = e.clientY;
      if (raf) return;
      raf = requestAnimationFrame(() => {
        raf = 0;
        const r = rect || box.getBoundingClientRect();
        if (!r.width || !r.height) return;
        const px = (lx - r.left) / r.width - 0.5;
        const py = (ly - r.top) / r.height - 0.5;
        box.style.transform = `perspective(600px) rotateX(${(-py * 10).toFixed(2)}deg) rotateY(${(px * 10).toFixed(2)}deg)`;
      });
    }, { passive: true });
    box.addEventListener("pointerleave", () => { rect = null; if (raf) { cancelAnimationFrame(raf); raf = 0; } box.style.transform = ""; }, { passive: true });
  });
  $$("[data-spotlight]", root).forEach((box) => {
    if (box.__sp) return;
    box.__sp = true;
    let rect = null, raf = 0, lx = 0, ly = 0;
    box.addEventListener("pointerenter", () => { rect = box.getBoundingClientRect(); }, { passive: true });
    box.addEventListener("pointermove", (e) => {
      if (reduced()) return;
      lx = e.clientX; ly = e.clientY;
      if (raf) return;
      raf = requestAnimationFrame(() => {
        raf = 0;
        const r = rect || box.getBoundingClientRect();
        box.style.setProperty("--mx", `${lx - r.left}px`);
        box.style.setProperty("--my", `${ly - r.top}px`);
        box.classList.add("is-lit");
      });
    }, { passive: true });
    box.addEventListener("pointerleave", () => { rect = null; if (raf) { cancelAnimationFrame(raf); raf = 0; } box.classList.remove("is-lit"); }, { passive: true });
  });
  $$("[data-zoom]", root).forEach((st) => {
    if (st.__zm) return;
    st.__zm = true;
    const img = $("img", st);
    const lens = $(".zoom-lens", st);
    if (!img || !lens) return;
    lens.style.backgroundImage = `url("${st.dataset.src || img.src}")`;
    let rect = null, lw = 130, lh = 130, raf = 0, lx = 0, ly = 0;
    st.addEventListener("pointerenter", () => {
      rect = st.getBoundingClientRect();
      lw = lens.offsetWidth || 130;
      lh = lens.offsetHeight || 130;
      lens.style.backgroundSize = `${rect.width * 2}px ${rect.height * 2}px`;
    }, { passive: true });
    st.addEventListener("pointermove", (e) => {
      lx = e.clientX; ly = e.clientY;
      if (raf) return;
      raf = requestAnimationFrame(() => {
        raf = 0;
        const r = rect || st.getBoundingClientRect();
        const x = lx - r.left, y = ly - r.top;
        lens.style.left = `${x}px`; lens.style.top = `${y}px`;
        lens.style.backgroundPosition = `${lw / 2 - x * 2}px ${lh / 2 - y * 2}px`;
        lens.style.opacity = "1";
      });
    }, { passive: true });
    st.addEventListener("pointerleave", () => { rect = null; if (raf) { cancelAnimationFrame(raf); raf = 0; } lens.style.opacity = "0"; }, { passive: true });
  });
}

function wireSteppers(root) {
  $$("[data-stepper]", root).forEach((box) => {
    if (box.__st) return;
    box.__st = true;
    const out = $("[data-value]", box);
    const min = Number(box.dataset.min ?? 0);
    const max = Number(box.dataset.max ?? 99);
    const input = $("[data-stepper-input]", box);
    const btns = $$("[data-step]", box);
    if (out && !out.hasAttribute("aria-live")) out.setAttribute("aria-live", "polite");
    const syncBounds = (v) => {
      btns.forEach((b) => {
        const d = Number(b.dataset.step) || 0;
        const atBound = (d < 0 && v <= min) || (d > 0 && v >= max);
        b.disabled = atBound;
        b.setAttribute("aria-disabled", String(atBound));
      });
    };
    if (out) syncBounds(Number(out.textContent) || 0);
    box.addEventListener("click", (e) => {
      const b = e.target.closest("[data-step]");
      if (!b || !out) return;
      const cur = Number(out.textContent) || 0;
      const v = Math.max(min, Math.min(max, cur + Number(b.dataset.step)));
      if (v === cur) {
        motion.shake(out);
        kit.haptic("warn", b);
        return;
      }
      out.textContent = String(v);
      if (input) input.value = String(v);
      syncBounds(v);
      motion.pulse(out, 1.12);
      kit.haptic("tick", b);
    });
  });
}

function wireOtp(root) {
  $$(".otp", root).forEach((box) => {
    if (box.__otp) return;
    box.__otp = true;
    const inputs = $$("input", box);
    const checkDone = () => {
      if (inputs.length && inputs.every((x) => x.value.length === 1)) {
        kit.haptic("success", box);
      }
    };
    inputs.forEach((inp, i) => {
      inp.addEventListener("input", () => {
        const digits = inp.value.replace(/\D/g, "");
        if (digits.length > 1) {
          let j = i;
          for (const ch of digits) { if (inputs[j]) { inputs[j].value = ch; j += 1; } }
          inputs[Math.min(inputs.length - 1, j)].focus();
          checkDone();
          return;
        }
        inp.value = digits.slice(0, 1);
        if (inp.value) {
          kit.haptic("tick", inp);
          if (inputs[i + 1]) inputs[i + 1].focus();
          checkDone();
        }
      });
      inp.addEventListener("keydown", (e) => {
        if (e.key === "Backspace" && !inp.value && inputs[i - 1]) inputs[i - 1].focus();
        else if (e.key === "ArrowLeft" && inputs[i - 1]) { e.preventDefault(); inputs[i - 1].focus(); }
        else if (e.key === "ArrowRight" && inputs[i + 1]) { e.preventDefault(); inputs[i + 1].focus(); }
      });
      inp.addEventListener("paste", (e) => {
        const text = (e.clipboardData?.getData("text") || "").replace(/\D/g, "");
        if (!text) return;
        e.preventDefault();
        inputs.forEach((x, j) => { if (text[j]) x.value = text[j]; });
        inputs[Math.min(inputs.length - 1, text.length)].focus();
        checkDone();
      });
    });
  });
}

function wireDraglists(root) {
  $$("[data-draglist]", root).forEach((list) => {
    if (list.__dl) return;
    list.__dl = true;
    let from = null;
    let live = list.parentElement?.querySelector(".dl-live");
    const announce = (msg) => {
      if (!live) {
        live = document.createElement("span");
        live.className = "dl-live sr-only";
        live.setAttribute("aria-live", "polite");
        list.parentElement?.appendChild(live);
      }
      live.textContent = msg;
    };
    $$(".dl-item", list).forEach((li) => {
      if (!li.hasAttribute("tabindex")) li.tabIndex = 0;
    });
    list.addEventListener("dragstart", (e) => {
      const li = e.target.closest(".dl-item");
      if (!li) return;
      from = li;
      li.classList.add("is-dragging");
      kit.haptic("tap", li);
      e.dataTransfer?.setData("text/plain", "");
      if (e.dataTransfer) e.dataTransfer.effectAllowed = "move";
    });
    list.addEventListener("dragend", () => {
      if (from) {
        from.classList.remove("is-dragging");
        motion.pulse(from, 1.03);
        kit.haptic("tick", from);
        const items = $$(".dl-item", list);
        announce(`Moved to position ${items.indexOf(from) + 1} of ${items.length}`);
      }
      from = null;
    });
    list.addEventListener("dragover", (e) => {
      e.preventDefault();
      const to = e.target.closest(".dl-item");
      if (!to || !from || to === from) return;
      const r = to.getBoundingClientRect();
      list.insertBefore(from, e.clientY > r.top + r.height / 2 ? to.nextSibling : to);
    });
    list.addEventListener("keydown", (e) => {
      if (!e.altKey || (e.key !== "ArrowUp" && e.key !== "ArrowDown")) return;
      const li = e.target.closest(".dl-item");
      if (!li) return;
      const items = $$(".dl-item", list);
      const idx = items.indexOf(li);
      const nextIdx = e.key === "ArrowUp" ? idx - 1 : idx + 1;
      if (nextIdx < 0 || nextIdx >= items.length) {
        e.preventDefault();
        motion.shake(li);
        kit.haptic("warn", li);
        return;
      }
      e.preventDefault();
      const ref = e.key === "ArrowUp" ? items[nextIdx] : items[nextIdx].nextSibling;
      list.insertBefore(li, ref);
      li.focus();
      motion.pulse(li, 1.03);
      kit.haptic("tick", li);
      announce(`Moved to position ${nextIdx + 1} of ${items.length}`);
    });
  });
}

function wireContextMenus(root) {
  $$("[data-ctx-zone]", root).forEach((zone) => {
    if (zone.__ctx) return;
    zone.__ctx = true;
    zone.addEventListener("contextmenu", (e) => {
      e.preventDefault();
      const menu = document.getElementById(zone.dataset.ctxZone);
      if (!menu) return;
      const pad = 8;
      menu.style.left = `${e.clientX}px`;
      menu.style.top = `${e.clientY}px`;
      kit.haptic("tap", zone);
      try { menu.showPopover(); } catch { /* ignore */ }
      const r = menu.getBoundingClientRect();
      if (r.width && r.height) {
        const x = Math.max(pad, Math.min(e.clientX, window.innerWidth - r.width - pad));
        const y = Math.max(pad, Math.min(e.clientY, window.innerHeight - r.height - pad));
        menu.style.left = `${x}px`;
        menu.style.top = `${y}px`;
      }
    });
  });
}

function wireCookies(root) {
  $$("[data-cookie]", root).forEach((box) => {
    if (box.__ck) return; box.__ck = true;
    const hostBar = document.querySelector("lrdl-bar");
    if (hostBar && typeof hostBar.showNotice === "function" && !box.classList.contains("inline")) {
      const title = box.querySelector(".h3")?.textContent || "Cookies";
      const text = box.querySelector("p")?.textContent || "";
      const accept = box.querySelector("[data-cookie-ok]")?.textContent || "Fine";
      const reject = box.querySelector("[data-cookie-no]")?.textContent || "No thanks";
      box.hidden = true;
      hostBar.showNotice({
        id: "cookie",
        title,
        text,
        accept,
        reject,
        onAccept: () => { try { localStorage.setItem("lrdl-cookie", "ok"); } catch { /* ignore */ } toast({ text: "Cookies on.", tone: "ok" }); },
        onReject: () => { try { localStorage.setItem("lrdl-cookie", "no"); } catch { /* ignore */ } toast({ text: "Cookies off.", tone: "info" }); },
      });
      return;
    }
    $$("[data-cookie-ok],[data-cookie-no]", box).forEach((b) => b.addEventListener("click", () => {
      const ok = b.hasAttribute("data-cookie-ok");
      try { localStorage.setItem("lrdl-cookie", ok ? "ok" : "no"); } catch { /* ignore */ }
      box.hidden = true;
      toast({ text: ok ? "Cookies on." : "Cookies off.", tone: ok ? "ok" : "info" });
    }));
  });
}

function wireTransfers(root) {
  $$("[data-transfer]", root).forEach((box) => {
    if (box.__tr) return; box.__tr = true;
    const [left, right] = $$(".transfer-list", box);
    const addBtn = $("[data-transfer-add]", box);
    const remBtn = $("[data-transfer-remove]", box);
    if (!left || !right) return;
    const sync = () => {
      const noLeft = !left.querySelector("input:checked");
      const noRight = !right.querySelector("input:checked");
      if (addBtn) {
        addBtn.disabled = noLeft;
        addBtn.setAttribute("aria-disabled", String(noLeft));
      }
      if (remBtn) {
        remBtn.disabled = noRight;
        remBtn.setAttribute("aria-disabled", String(noRight));
      }
    };
    const move = (from, to, triggerBtn) => {
      const moved = [...from.querySelectorAll("input:checked")].map((inp) => {
        const label = inp.closest("label");
        inp.checked = false;
        to.appendChild(label);
        if (label) motion.pulse(label, 1.04);
        return label?.querySelector("input");
      }).filter(Boolean);
      sync();
      if (moved.length) kit.haptic("tick", triggerBtn || moved[0]);
      moved[0]?.focus();
      const status = $("[data-transfer-status]", box);
      if (status && moved.length) status.textContent = `${moved.length} item${moved.length === 1 ? "" : "s"} moved to ${to.getAttribute("aria-label")}`;
    };
    addBtn?.addEventListener("click", () => move(left, right, addBtn));
    remBtn?.addEventListener("click", () => move(right, left, remBtn));
    box.addEventListener("change", sync);
    sync();
  });
}

function wireSliders(root) {
  $$("input[type='range'], .slider", root).forEach((inp) => {
    if (inp.__sl) return; inp.__sl = true;
    const box = inp.closest(".slider-field");
    const out = box?.querySelector("output");
    const min = Number(inp.min || 0);
    const max = Number(inp.max || 100);
    const step = Number(inp.step || 1) || 1;
    const dec = (String(step).split(".")[1] || "").length;
    let cancelSpring = null;
    let dragging = false;
    let isSpringEvent = false;
    let lastVal = Number(inp.value);
    let lastTime = 0;
    let vel = 0;
    const sync = () => {
      if (out) out.textContent = inp.value;
      const pct = max > min ? ((Number(inp.value) - min) / (max - min)) * 100 : 0;
      inp.style.setProperty("--sl-pct", `${pct.toFixed(2)}%`);
    };
    const quantize = (v) => {
      const clamped = Math.max(min, Math.min(max, v));
      const q = Math.round((clamped - min) / step) * step + min;
      return dec > 0 ? Number(q.toFixed(dec)) : Math.round(q);
    };
    const cleanupDrag = () => {
      dragging = false;
      inp.classList.remove("is-springing");
      inp.style.removeProperty("--sl-kick");
      inp.style.removeProperty("--sl-vel");
    };
    const springTo = (from, to, initVel = 0) => {
      if (cancelSpring) cancelSpring();
      cancelSpring = spring({
        from,
        to,
        velocity: initVel,
        stiffness: 260,
        damping: 20,
        precision: Math.max(0.002, step * 0.25),
        onUpdate: (v) => {
          const q = quantize(v);
          if (String(q) !== inp.value) {
            inp.value = String(q);
            sync();
            isSpringEvent = true;
            try { inp.dispatchEvent(new Event("input", { bubbles: true })); } finally { isSpringEvent = false; }
          }
        },
        onComplete: () => {
          inp.value = String(quantize(to));
          sync();
          inp.dispatchEvent(new Event("change", { bubbles: true }));
          cancelSpring = null;
        },
      });
    };
    inp.addEventListener("pointerdown", (e) => {
      dragging = true;
      vel = 0;
      lastVal = Number(inp.value);
      lastTime = performance.now();
      if (cancelSpring) { cancelSpring(); cancelSpring = null; }
      const rect = inp.getBoundingClientRect();
      if (!rect.width) return;
      const ratio = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
      const target = min + ratio * (max - min);
      const from = Number(inp.value);
      inp.classList.add("is-springing");
      if (Math.abs(target - from) > (max - min) * 0.06 && !reduced()) {
        springTo(from, target, 0);
      }
      const onEnd = () => {
        removeEventListener("pointerup", onEnd);
        removeEventListener("pointercancel", onCancel);
        if (!dragging) return;
        const cur = Number(inp.value);
        if (!reduced() && Math.abs(vel) > (max - min) * 0.15) {
          inp.style.setProperty("--sl-kick", vel > 0 ? "1" : "-1");
          springTo(cur, quantize(cur + vel * 0.06), vel);
          clearTimeout(inp.__slTimer);
          inp.__slTimer = setTimeout(cleanupDrag, 280);
        } else {
          cleanupDrag();
        }
        dragging = false;
      };
      const onCancel = () => {
        removeEventListener("pointerup", onEnd);
        removeEventListener("pointercancel", onCancel);
        if (cancelSpring) { cancelSpring(); cancelSpring = null; }
        clearTimeout(inp.__slTimer);
        cleanupDrag();
      };
      addEventListener("pointerup", onEnd);
      addEventListener("pointercancel", onCancel);
    });
    inp.addEventListener("input", () => {
      if (dragging && !isSpringEvent && !reduced()) {
        const now = performance.now();
        const dt = Math.max(0.008, (now - lastTime) / 1000);
        const cur = Number(inp.value);
        const inst = (cur - lastVal) / dt;
        vel = vel * 0.6 + inst * 0.4;
        inp.style.setProperty("--sl-vel", String(Math.max(-1, Math.min(1, (cur - lastVal) / Math.max(0.001, (max - min) * 0.08)))));
        lastVal = cur;
        lastTime = now;
      }
      sync();
    });
    sync();
    addEventListener("pagehide", () => {
      clearTimeout(inp.__slTimer);
      if (cancelSpring) { cancelSpring(); cancelSpring = null; }
    }, { once: true });
  });
  $$("[data-range]", root).forEach((box) => {
    if (box.__rg) return; box.__rg = true;
    const lo = $("[data-range-lo]", box), hi = $("[data-range-hi]", box);
    const fill = $("[data-range-fill]", box);
    const out = box.closest(".slider-field")?.querySelector("[data-range-out]");
    if (out && !out.hasAttribute("aria-live")) out.setAttribute("aria-live", "polite");
    const min = Number(box.dataset.min), max = Number(box.dataset.max);
    if (!lo || !hi) return;
    const sync = (clamped) => {
      let a = Number(lo.value), b = Number(hi.value);
      let didClamp = false;
      if (a > b) {
        if (document.activeElement === lo) b = a; else a = b;
        lo.value = a; hi.value = b;
        didClamp = true;
      }
      const p = (x) => ((x - min) / Math.max(1, max - min) * 100).toFixed(1);
      if (fill) { fill.style.marginLeft = `${p(a)}%`; fill.style.width = `${(Number(p(b)) - Number(p(a))).toFixed(1)}%`; }
      if (out) out.textContent = `${a} - ${b}`;
      if (clamped && didClamp) kit.haptic("warn", document.activeElement || box);
    };
    lo.addEventListener("input", () => sync(true));
    hi.addEventListener("input", () => sync(true));
    sync(false);
  });
}

function wireAlerts(root) {
  $$("[data-alert-x]", root).forEach((b) => {
    if (b.__ax) return; b.__ax = true;
    b.addEventListener("click", () => {
      const alert = b.closest(".alert");
      if (!alert || alert.__closing) return;
      alert.__closing = true;
      kit.haptic("tap", b);
      if (reduced()) { alert.remove(); return; }
      alert.style.transition = "opacity 160ms ease, transform 160ms ease";
      alert.style.opacity = "0";
      alert.style.transform = "scale(0.97) translateY(-4px)";
      setTimeout(() => alert.remove(), 170);
    });
  });
}

function wireDatagrids(root) {
  $$("[data-datagrid]", root).forEach((box) => {
    if (box.__dg) return; box.__dg = true;
    const tbody = $("table tbody", box);
    if (!tbody) return;
    const buttons = $$(".dg-sort", box);
    let sort = { col: -1, dir: "asc" };
    let live = box.querySelector(".dg-live");
    const announce = (msg) => {
      if (!live) {
        live = document.createElement("span");
        live.className = "dg-live sr-only";
        live.setAttribute("aria-live", "polite");
        box.appendChild(live);
      }
      live.textContent = msg;
    };
    buttons.forEach((b) => b.closest("th")?.setAttribute("aria-sort", "none"));
    const numeric = (s) => /^-?[$€£]?\d[\d,.\s]*%?$/.test(s.trim());
    buttons.forEach((btn) => btn.addEventListener("click", () => {
      const col = Number(btn.dataset.col) || 0;
      sort = { col, dir: sort.col === col && sort.dir === "asc" ? "desc" : "asc" };
      const rows = [...tbody.rows];
      rows.sort((a, b) => {
        const av = a.cells[col]?.textContent.trim() || "";
        const bv = b.cells[col]?.textContent.trim() || "";
        const cmp = numeric(av) && numeric(bv)
          ? parseFloat(av.replace(/[^0-9.-]/g, "")) - parseFloat(bv.replace(/[^0-9.-]/g, ""))
          : av.localeCompare(bv, undefined, { numeric: true });
        return sort.dir === "asc" ? cmp : -cmp;
      });
      rows.forEach((r) => tbody.appendChild(r));
      buttons.forEach((x) => {
        const th = x.closest("th");
        if (th) th.setAttribute("aria-sort", x === btn ? (sort.dir === "asc" ? "ascending" : "descending") : "none");
        const glyph = x.querySelector("span[aria-hidden]");
        if (glyph) glyph.textContent = x === btn ? (sort.dir === "asc" ? "↑" : "↓") : "↕";
      });
      motion.pulse(btn, 1.06);
      kit.haptic("tick", btn);
      const label = btn.textContent.replace(/[↑↓↕]/g, "").trim() || `Column ${col + 1}`;
      announce(`Sorted by ${label}, ${sort.dir === "asc" ? "ascending" : "descending"}`);
    }));
  });
}

/* ── the rest of the runtime ────────────────────────────────────────── */
const whenNear = (el, fn) => {
  if (!("IntersectionObserver" in window)) { fn(); return; }
  const io = new IntersectionObserver((es) => es.forEach((e) => {
    if (!e.isIntersecting) return;
    io.disconnect(); fn();
  }), { rootMargin: "240px" });
  io.observe(el);
};

function wireClocks(root) {
  $$("[data-clock]", root).forEach((el) => {
    if (el.__clk) return; el.__clk = true;
    const draw = () => {
      const d = new Date();
      const f = el.dataset.format || "time";
      const tz = el.dataset.tz ? { timeZone: el.dataset.tz } : {};
      try {
        el.textContent = f === "date" ? d.toLocaleDateString(undefined, tz) : f === "both" ? d.toLocaleString(undefined, tz) : d.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit", ...tz });
      } catch {
        el.textContent = d.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
      }
      el.setAttribute("datetime", d.toISOString());
    };
    draw(); setInterval(draw, 20000);
  });
}

function wireTimeagos(root) {
  const ago = (t) => {
    const s = Math.max(0, (Date.now() - t) / 1000);
    if (s < 45) return "just now";
    if (s < 90) return "a minute ago";
    if (s < 3600) return `${Math.round(s / 60)} minutes ago`;
    if (s < 7200) return "an hour ago";
    if (s < 86400) return `${Math.round(s / 3600)} hours ago`;
    if (s < 172800) return "yesterday";
    if (s < 2592000) return `${Math.round(s / 86400)} days ago`;
    if (s < 31536000) return `${Math.round(s / 2592000)} months ago`;
    return `${Math.round(s / 31536000)} years ago`;
  };
  $$("[data-timeago]", root).forEach((el) => {
    if (el.__tag) return; el.__tag = true;
    const at = el.dataset.epoch ? Number(el.dataset.epoch) * 1000 : Date.parse(el.dataset.at || "");
    if (!isFinite(at)) return;
    el.setAttribute("datetime", new Date(at).toISOString());
    const draw = () => { el.textContent = ago(at); };
    draw(); setInterval(draw, 60000);
  });
}

function wireReadingTimes(root) {
  $$("[data-readingtime]", root).forEach((el) => {
    if (el.__rt) return; el.__rt = true;
    const target = el.dataset.target ? $(el.dataset.target) : null;
    const text = (target ? target.textContent : el.dataset.text) || "";
    const words = text.trim().split(/\s+/).filter(Boolean).length;
    if (!words) return;
    const mins = Math.max(1, Math.round(words / Number(el.dataset.wpm || 220)));
    el.textContent = `${mins} min read`;
  });
}

function wireScrollProgress(root) {
  $$("[data-scrollprogress]", root).forEach((el) => {
    if (el.__spg) return; el.__spg = true;
    let raf = 0, lastPct = -1;
    const run = () => {
      if (document.body.classList.contains("has-bar")) return;
      const h = document.documentElement.scrollHeight - innerHeight;
      const p = h > 0 ? Math.min(100, Math.max(0, (scrollY / h) * 100)) : 0;
      const rounded = Math.round(p);
      if (rounded === lastPct) return;
      lastPct = rounded;
      el.style.setProperty("--p", `${p.toFixed(1)}%`);
      el.setAttribute("aria-valuenow", String(rounded));
    };
    const sched = () => {
      if (raf) return;
      raf = requestAnimationFrame(() => { raf = 0; run(); });
    };
    addEventListener("scroll", sched, { passive: true });
    addEventListener("resize", sched, { passive: true });
    run();
  });
}

function wireSpies(root) {
  $$("[data-spy]", root).forEach((nav) => {
    if (nav.__spy) return; nav.__spy = true;
    const links = $$("[data-spy-target]", nav);
    let raf = 0;
    const run = () => {
      let active = null;
      links.forEach((a) => {
        const t = document.getElementById(a.dataset.spyTarget);
        if (t && t.getBoundingClientRect().top <= 140) active = a;
      });
      links.forEach((a) => {
        const val = String(a === active);
        if (a.getAttribute("aria-current") !== val) a.setAttribute("aria-current", val);
      });
    };
    const sched = () => {
      if (raf) return;
      raf = requestAnimationFrame(() => { raf = 0; run(); });
    };
    addEventListener("scroll", sched, { passive: true });
    run();
  });
}

function wireParallax(root) {
  $$("[data-parallax]", root).forEach((box) => {
    if (box.__plx) return; box.__plx = true;
    const layers = $$("[data-speed]", box);
    let raf = 0;
    const run = () => {
      if (reduced()) return;
      const r = box.getBoundingClientRect();
      if (r.bottom < -120 || r.top > innerHeight + 120) return;
      const off = (r.top + r.height / 2 - innerHeight / 2);
      layers.forEach((l) => { l.style.transform = `translate3d(0, ${(off * Number(l.dataset.speed || 0.2)).toFixed(1)}px, 0)`; });
    };
    const sched = () => {
      if (raf) return;
      raf = requestAnimationFrame(() => { raf = 0; run(); });
    };
    addEventListener("scroll", sched, { passive: true });
    run();
  });
}

function wireResizers(root) {
  $$("[data-resizer]", root).forEach((box) => {
    if (box.__rs) return; box.__rs = true;
    const handle = $(".rs-handle", box);
    if (!handle) return;
    let dragging = false, rect = null, raf = 0, lx = 0;
    const applyPct = (pct) => {
      const p = Math.max(15, Math.min(85, pct));
      box.style.gridTemplateColumns = `${p}fr 12px ${100 - p}fr`;
      handle.setAttribute("aria-valuenow", String(Math.round(p)));
    };
    const set = (x) => {
      const r = rect || box.getBoundingClientRect();
      if (!r.width) return;
      applyPct(((x - r.left) / r.width) * 100);
    };
    handle.addEventListener("pointerdown", (e) => {
      dragging = true;
      rect = box.getBoundingClientRect();
      handle.classList.add("is-dragging");
      try { handle.setPointerCapture(e.pointerId); } catch { /* ignore */ }
    });
    handle.addEventListener("pointermove", (e) => {
      if (!dragging) return;
      lx = e.clientX;
      if (raf) return;
      raf = requestAnimationFrame(() => { raf = 0; set(lx); });
    }, { passive: true });
    const stop = () => {
      dragging = false;
      rect = null;
      if (raf) { cancelAnimationFrame(raf); raf = 0; }
      handle.classList.remove("is-dragging");
    };
    handle.addEventListener("pointerup", stop);
    handle.addEventListener("pointercancel", stop);
    handle.addEventListener("dblclick", () => { applyPct(50); kit.haptic("snap", handle); });
    handle.addEventListener("keydown", (e) => {
      if (e.key === "Home") { e.preventDefault(); applyPct(15); kit.haptic("tick", handle); return; }
      if (e.key === "End") { e.preventDefault(); applyPct(85); kit.haptic("tick", handle); return; }
      if (e.key === "Enter") { e.preventDefault(); applyPct(50); kit.haptic("snap", handle); return; }
      if (e.key !== "ArrowLeft" && e.key !== "ArrowRight") return;
      e.preventDefault();
      const cols = getComputedStyle(box).gridTemplateColumns.split(" ").map(parseFloat);
      const total = cols[0] + cols[2];
      if (!total) return;
      applyPct(((cols[0] + (e.key === "ArrowRight" ? 10 : -10)) / total) * 100);
      kit.haptic("tick", handle);
    });
  });
}

function wireCompares(root) {
  $$("[data-compare]", root).forEach((box) => {
    if (box.__cmp) return; box.__cmp = true;
    const input = $(".cmp-range", box);
    if (!input) return;
    const run = () => {
      const v = Math.max(0, Math.min(100, Number(input.value) || 0));
      box.style.setProperty("--cut", `${v}%`);
      input.setAttribute("aria-valuenow", String(Math.round(v)));
      input.setAttribute("aria-valuetext", `${Math.round(v)}%`);
    };
    input.addEventListener("input", run);
    box.addEventListener("dblclick", () => { input.value = "50"; run(); kit.haptic("snap", input); });
    input.addEventListener("keydown", (e) => {
      if (e.key === "Enter") { e.preventDefault(); input.value = "50"; run(); kit.haptic("snap", input); }
      else if (e.key === "Home") { e.preventDefault(); input.value = "0"; run(); kit.haptic("tick", input); }
      else if (e.key === "End") { e.preventDefault(); input.value = "100"; run(); kit.haptic("tick", input); }
    });
    run();
  });
}

function wireEditors(root) {
  $$(".editor", root).forEach((box) => {
    if (box.__ed) return; box.__ed = true;
    const body = $(".ed-body", box);
    $$("[data-cmd]", box).forEach((b) => b.addEventListener("click", () => {
      if (!body) return;
      body.focus();
      if (document.execCommand) {
        try { document.execCommand(b.dataset.cmd, false, b.dataset.arg || null); } catch { /* ignore */ }
      }
    }));
  });
}

function wireColorpicks(root) {
  $$("[data-colorpick]", root).forEach((box) => {
    if (box.__cpk) return; box.__cpk = true;
    const swatch = $(".cp-swatch", box);
    const text = $(".cp-text", box);
    if (!swatch || !text) return;
    const normHex = (raw) => {
      const v = String(raw || "").trim();
      if (/^#[0-9a-f]{6}$/i.test(v)) return v.toLowerCase();
      if (/^#[0-9a-f]{3}$/i.test(v)) return `#${v[1]}${v[1]}${v[2]}${v[2]}${v[3]}${v[3]}`.toLowerCase();
      return null;
    };
    swatch.addEventListener("input", () => { text.value = swatch.value; });
    text.addEventListener("input", () => {
      const hex = normHex(text.value);
      if (hex) swatch.value = hex;
    });
    text.addEventListener("change", () => {
      const hex = normHex(text.value);
      if (hex) { swatch.value = hex; text.value = hex; }
      else { motion.shake(text); kit.haptic("warn", text); }
    });
  });
}

function wireLikes(root) {
  $$("[data-like]", root).forEach((b) => {
    if (b.__lk) return; b.__lk = true;
    const out = $("[data-like-count]", b);
    const initiallyOn = b.getAttribute("aria-pressed") === "true";
    const base = Number(out?.textContent || 0) - (initiallyOn ? 1 : 0);
    b.addEventListener("click", () => {
      const on = b.getAttribute("aria-pressed") !== "true";
      b.setAttribute("aria-pressed", String(on));
      if (out) out.textContent = String(base + (on ? 1 : 0));
      motion.pulse(b, on ? 1.12 : 0.96);
      kit.haptic(on ? "select" : "tap", b);
    });
  });
}

function wireMediaPlayers(root) {
  $$("[data-player]", root).forEach((box) => {
    if (box.__pl) return; box.__pl = true;
    const main = $("[data-player-main]", box);
    const audio = $("[data-player-audio]", box);
    if (!main) return;
    const setUi = (playing) => {
      main.textContent = playing ? "❚❚" : "▶";
      main.setAttribute("aria-label", playing ? "Pause" : "Play");
    };
    main.addEventListener("click", () => {
      if (audio) {
        if (audio.paused) audio.play?.().catch(() => {});
        else audio.pause();
      } else {
        setUi(main.textContent.trim() === "▶");
      }
      kit.haptic("toggle", main);
    });
    if (audio) {
      audio.addEventListener("play", () => setUi(true));
      audio.addEventListener("pause", () => setUi(false));
      audio.addEventListener("ended", () => setUi(false));
      addEventListener("pagehide", () => { try { audio.pause(); } catch { /* ignore */ } });
    }
  });
}

function wireActions(root) {
  $$("[data-backtotop]", root).forEach((b) => {
    if (b.__btt) return; b.__btt = true;
    b.addEventListener("click", () => scrollTo({ top: 0, behavior: reduced() ? "auto" : "smooth" }));
  });
  $$("[data-share]", root).forEach((b) => {
    if (b.__shr) return; b.__shr = true;
    b.addEventListener("click", async () => {
      const data = { title: b.dataset.title || document.title, url: b.dataset.url || location.href };
      try {
        if (navigator.share) { await navigator.share(data); return; }
        await navigator.clipboard.writeText(data.url);
        kit.haptic("success", b);
        toast({ text: "Link copied", tone: "ok" });
      } catch { /* cancelled */ }
    });
  });
  $$("[data-print]", root).forEach((b) => {
    if (b.__prt) return; b.__prt = true;
    b.addEventListener("click", () => window.print());
  });
  $$("[data-speak]", root).forEach((b) => {
    if (b.__spk) return; b.__spk = true;
    b.addEventListener("click", () => {
      if (!("speechSynthesis" in window)) { toast({ text: "No speech here", tone: "warn" }); return; }
      if (speechSynthesis.speaking) { speechSynthesis.cancel(); return; }
      speechSynthesis.speak(new SpeechSynthesisUtterance(b.dataset.text || document.body.innerText.slice(0, 400)));
    });
  });
  $$("[data-toast]", root).forEach((b) => {
    if (b.__tst) return; b.__tst = true;
    b.addEventListener("click", () => toast({ text: b.dataset.toast, tone: b.dataset.tone }));
  });
  $$("[data-palette-set]", root).forEach((b) => {
    if (b.__ps) return; b.__ps = true;
    b.addEventListener("click", () => {
      DS.prefs.set("palette", b.dataset.paletteSet === "default" ? null : b.dataset.paletteSet);
      root.querySelectorAll("[data-palette-set]").forEach((x) => x.setAttribute("aria-pressed", String(x === b)));
    });
  });
}

/* ── the real media engines, loaded only when they come near ────────── */
let pdfLib = null;
const loadPdf = () => {
  if (!pdfLib) {
    const pdfBase = new URL("../vendor/pdfjs/", import.meta.url).href;
    pdfLib = import(`${pdfBase}pdf.min.js`).then((lib) => {
      lib.GlobalWorkerOptions.workerSrc = `${pdfBase}pdf.worker.min.js`;
      return lib;
    });
  }
  return pdfLib.catch((e) => { pdfLib = null; throw e; });
};

function wirePdf(root) {
  $$("[data-pdf]", root).forEach((box) => {
    if (box.__pdf) return;
    box.__pdf = true;
    const canvas = $("[data-pdf-canvas]", box);
    const stage = $("[data-pdf-stage]", box);
    const note = $("[data-pdf-note]", box);
    const count = $("[data-pdf-count]", box);
    const prev = $("[data-pdf-prev]", box), next = $("[data-pdf-next]", box);
    const zin = $("[data-pdf-in]", box), zout = $("[data-pdf-out]", box);
    const scaleOut = $("[data-pdf-scale]", box);
    if (!canvas || !stage || !box.dataset.src) { if (note) note.textContent = "No PDF file."; return; }
    let doc = null, page = 1, zoom = 1, task = null, want = 0;
    const fail = (msg) => { if (note) { note.hidden = false; note.textContent = msg; } };
    const syncControls = () => {
      if (prev) prev.disabled = !doc || page <= 1;
      if (next) next.disabled = !doc || page >= doc.numPages;
      if (zin) zin.disabled = !doc;
      if (zout) zout.disabled = !doc;
      if (scaleOut) scaleOut.textContent = `${Math.round(zoom * 100)}%`;
      /* a disabled button cannot hold focus: hand it to the stage */
      if (stage && document.activeElement instanceof HTMLElement && document.activeElement.disabled && box.contains(document.activeElement)) stage.focus();
    };
    const draw = async () => {
      if (!doc) return;
      const my = ++want;
      if (task) { try { task.cancel(); } catch { /* ignore */ } task = null; }
      try {
        const p = await doc.getPage(page);
        if (my !== want) return;
        const base = Math.max(120, stage.clientWidth - 24) / p.getViewport({ scale: 1 }).width;
        const dpr = Math.min(2, devicePixelRatio || 1);
        const vp = p.getViewport({ scale: base * zoom * dpr });
        canvas.width = Math.floor(vp.width);
        canvas.height = Math.floor(vp.height);
        canvas.style.width = `${Math.floor(vp.width / dpr)}px`;
        canvas.style.height = `${Math.floor(vp.height / dpr)}px`;
        canvas.setAttribute("aria-label", `${box.dataset.title} - page ${page} of ${doc.numPages}`);
        /* print intent: a static page preview, and it renders without rAF
           (headless tabs do not always produce frames) */
        task = p.render({ canvasContext: canvas.getContext("2d"), viewport: vp, intent: "print" });
        await task.promise;
        task = null;
        if (my !== want) return;
        if (count) count.textContent = `${page} / ${doc.numPages}`;
        if (note) note.hidden = true;
        syncControls();
      } catch (e) {
        if (my === want && e?.name !== "RenderingCancelledException") fail("This PDF could not be drawn.");
      }
    };
    prev?.addEventListener("click", () => { if (page > 1) { page -= 1; draw(); } });
    next?.addEventListener("click", () => { if (doc && page < doc.numPages) { page += 1; draw(); } });
    zin?.addEventListener("click", () => { zoom = Math.min(3, zoom + 0.25); draw(); });
    zout?.addEventListener("click", () => { zoom = Math.max(0.5, zoom - 0.25); draw(); });
    syncControls();
    if ("ResizeObserver" in window) new ResizeObserver(() => { if (doc) draw(); }).observe(stage);
    whenNear(stage, () => {
      const watchdog = setTimeout(() => { if (!doc) fail("The PDF is taking too long. Reload the page to try again."); }, 15000);
      loadPdf().then((lib) => lib.getDocument({ url: box.dataset.src, useSystemFonts: true }).promise)
        .then((d) => {
          doc = d;
          clearTimeout(watchdog);
          if (count) count.textContent = `– / ${d.numPages}`;
          syncControls();
          return draw();
        })
        .catch(() => { clearTimeout(watchdog); fail("This PDF could not be opened."); });
    });
  });
}

let threeLib = null;
const loadThree = () => (threeLib = threeLib || import(new URL("../vendor/three/three.module.js", import.meta.url).href));

function parseSTL(buf) {
  if (!buf || buf.byteLength < 84) return new Float32Array([]);
  const dv = new DataView(buf);
  const n = dv.getUint32(80, true);
  if (n > 0 && n < 2000000 && 84 + n * 50 === buf.byteLength) {
    const pos = new Float32Array(n * 9);
    let o = 84, p = 0;
    let finite = true;
    for (let i = 0; i < n && finite; i++) {
      o += 12;
      for (let v = 0; v < 3 && finite; v++) {
        const x = dv.getFloat32(o, true), y = dv.getFloat32(o + 4, true), z = dv.getFloat32(o + 8, true);
        if (!Number.isFinite(x) || !Number.isFinite(y) || !Number.isFinite(z)) { finite = false; break; }
        pos[p++] = x; pos[p++] = y; pos[p++] = z;
        o += 12;
      }
      o += 2;
    }
    if (finite && p === n * 9) return pos;
  }
  const text = new TextDecoder().decode(buf);
  const nums = [];
  const re = /vertex\s+(-?\d*\.?\d+(?:[eE][-+]?\d+)?)\s+(-?\d*\.?\d+(?:[eE][-+]?\d+)?)\s+(-?\d*\.?\d+(?:[eE][-+]?\d+)?)/g;
  let m;
  while ((m = re.exec(text))) {
    const x = +m[1], y = +m[2], z = +m[3];
    if (Number.isFinite(x) && Number.isFinite(y) && Number.isFinite(z)) nums.push(x, y, z);
  }
  return new Float32Array(nums);
}

function wireModels(root) {
  $$("[data-model]", root).forEach((fig) => {
    if (fig.__mdl) return; fig.__mdl = true;
    const stage = $("[data-model-stage]", fig);
    const canvas = $("[data-model-canvas]", fig);
    const note = $("[data-model-note]", fig);
    const src = fig.dataset.src;
    if (!stage || !canvas) return;
    if (!src) { if (note) note.textContent = "No model file."; return; }
    (() => {
      let done = false;
      const watchdog = setTimeout(() => { if (!done && note) { note.hidden = false; note.textContent = "The model is taking too long. Try again later."; } }, 15000);
      Promise.all([loadThree(), fetch(src).then((r) => { if (!r.ok) throw new Error(`HTTP ${r.status}`); return r.arrayBuffer(); })])
        .then(([THREE, buf]) => {
          const pos = parseSTL(buf);
          if (!pos.length) throw new Error("empty STL");
          const geo = new THREE.BufferGeometry();
          geo.setAttribute("position", new THREE.BufferAttribute(pos, 3));
          geo.computeVertexNormals(); geo.center(); geo.computeBoundingSphere();
          const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true });
          renderer.setPixelRatio(Math.min(2, devicePixelRatio || 1));
          const scene = new THREE.Scene();
          const cam = new THREE.PerspectiveCamera(36, 1, 0.01, 1000);
          const R = geo.boundingSphere.radius || 1;
          const home = new THREE.Vector3(0.55, 0.42, 0.72).normalize().multiplyScalar(R * 3.1);
          cam.position.copy(home);
          cam.near = R / 100; cam.far = R * 40; cam.updateProjectionMatrix(); cam.lookAt(0, 0, 0);
          scene.add(new THREE.AmbientLight(0xffffff, 1.5));
          const key = new THREE.DirectionalLight(0xffffff, 2.4); key.position.set(3, 5, 4); scene.add(key);
          const rim = new THREE.DirectionalLight(0xffffff, 0.9); rim.position.set(-4, -2, -3); scene.add(rim);
          const read = (v) => getComputedStyle(document.documentElement).getPropertyValue(v).trim() || "#8fe3b1";
          const mat = new THREE.MeshStandardMaterial({ color: new THREE.Color(read("--mint")), roughness: 0.5, metalness: 0.15, flatShading: true });
          const mesh = new THREE.Mesh(geo, mat);
          const group = new THREE.Group(); group.add(mesh); scene.add(group);
          let rx = 0.35, ry = 0.7, spin = false, raf = 0, on = true;
          const draw = () => {
            const w = stage.clientWidth, h = stage.clientHeight;
            if (!w || !h) return;
            renderer.setSize(w, h, false);
            cam.aspect = w / h; cam.updateProjectionMatrix();
            group.rotation.set(rx, ry, 0);
            renderer.render(scene, cam);
          };
          const loop = () => {
            if (!on || !spin) { raf = 0; return; }
            ry += 0.012; draw(); raf = requestAnimationFrame(loop);
          };
          const startSpin = () => { if (!raf && spin && on) raf = requestAnimationFrame(loop); };
          if ("ResizeObserver" in window) new ResizeObserver(draw).observe(stage);
          if ("IntersectionObserver" in window) new IntersectionObserver((es) => es.forEach((e) => { on = e.isIntersecting; if (on) startSpin(); })).observe(stage);
          let drag = null;
          const live = new Map();
          let pinch = 0;
          canvas.addEventListener("pointerdown", (e) => {
            live.set(e.pointerId, [e.clientX, e.clientY]);
            drag = [e.clientX, e.clientY];
            try { canvas.setPointerCapture(e.pointerId); } catch { /* ignore */ }
          });
          canvas.addEventListener("pointermove", (e) => {
            if (!live.has(e.pointerId)) return;
            live.set(e.pointerId, [e.clientX, e.clientY]);
            if (live.size === 2) {
              const [[x1, y1], [x2, y2]] = [...live.values()];
              const d = Math.hypot(x2 - x1, y2 - y1);
              if (pinch && d > 0) { cam.position.multiplyScalar(pinch / d); draw(); }
              pinch = d; return;
            }
            if (!drag) return;
            ry += (e.clientX - drag[0]) * 0.008;
            rx = Math.max(-1.5, Math.min(1.5, rx + (e.clientY - drag[1]) * 0.008));
            drag = [e.clientX, e.clientY];
            draw();
          });
          const up = (e) => { live.delete(e.pointerId); if (!live.size) { drag = null; pinch = 0; } };
          canvas.addEventListener("pointerup", up);
          canvas.addEventListener("pointercancel", up);
          canvas.addEventListener("wheel", (e) => {
            e.preventDefault();
            cam.position.multiplyScalar(e.deltaY > 0 ? 1.08 : 0.92);
            draw();
          }, { passive: false });
          canvas.addEventListener("keydown", (e) => {
            const k = e.key;
            if (!["ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown", "+", "=", "-"].includes(k)) return;
            e.preventDefault();
            if (k === "ArrowLeft") ry -= 0.1;
            if (k === "ArrowRight") ry += 0.1;
            if (k === "ArrowUp") rx = Math.max(-1.5, rx - 0.1);
            if (k === "ArrowDown") rx = Math.min(1.5, rx + 0.1);
            if (k === "+" || k === "=") cam.position.multiplyScalar(0.92);
            if (k === "-") cam.position.multiplyScalar(1.08);
            draw();
          });
          $("[data-model-spin]", fig)?.addEventListener("click", (e) => {
            spin = !spin; e.currentTarget.setAttribute("aria-pressed", String(spin)); startSpin();
          });
          $("[data-model-wire]", fig)?.addEventListener("click", (e) => {
            mat.wireframe = !mat.wireframe; e.currentTarget.setAttribute("aria-pressed", String(mat.wireframe)); draw();
          });
          $("[data-model-reset]", fig)?.addEventListener("click", () => {
            rx = 0.35; ry = 0.7; cam.position.copy(home); cam.lookAt(0, 0, 0); draw();
          });
          if (note) note.hidden = true;
          done = true;
          clearTimeout(watchdog);
          fig.__renderer = renderer;
          draw();
        })
        .catch(() => {
          done = true;
          clearTimeout(watchdog);
          if (note) {
            note.hidden = false;
            note.textContent = "This model could not be opened.";
            note.setAttribute("role", "status");
          }
          $$("[data-model-spin],[data-model-wire],[data-model-reset]", fig).forEach((b) => { b.disabled = true; });
        });
    })();
  });
}

let lottieLib = null;
const loadLottie = () => {
  if (!lottieLib) {
    lottieLib = new Promise((resolve, reject) => {
      if (window.lottie) { resolve(window.lottie); return; }
      const s = document.createElement("script");
      s.src = new URL("../vendor/lottie/lottie_light.min.js", import.meta.url).href;
      s.onload = () => (window.lottie ? resolve(window.lottie) : reject(new Error("lottie missing")));
      s.onerror = () => { s.remove(); reject(new Error("lottie failed")); };
      document.head.appendChild(s);
    });
  }
  return lottieLib.catch((e) => { lottieLib = null; throw e; });
};

function wireLotties(root) {
  $$("[data-lottie]", root).forEach((box) => {
    if (box.__lot) return;
    box.__lot = true;
    box.setAttribute("aria-busy", "true");
    whenNear(box, () => {
      let done = false;
      const watchdog = setTimeout(() => { if (!done) box.setAttribute("aria-label", `${box.getAttribute("aria-label") || "Animation"} (still loading)`); }, 15000);
      Promise.all([loadLottie(), fetch(box.dataset.src).then((r) => { if (!r.ok) throw new Error(`HTTP ${r.status}`); return r.json(); })])
        .then(([lottie, data]) => {
          const still = reduced();
          const anim = lottie.loadAnimation({ container: box, renderer: "svg", loop: !still, autoplay: !still, animationData: data });
          box.__anim = anim;
          if (still) anim.addEventListener("DOMLoaded", () => anim.goToAndStop(0, true));
          box.classList.add("is-ready");
          box.setAttribute("aria-busy", "false");
          done = true;
          clearTimeout(watchdog);
        })
        .catch(() => {
          done = true;
          clearTimeout(watchdog);
          box.classList.add("is-error");
          box.setAttribute("aria-busy", "false");
          box.setAttribute("aria-label", `${box.getAttribute("aria-label") || "Animation"} (could not load)`);
          box.__lot = false;
        });
    });
  });
}

addEventListener("pagehide", () => {
  $$("[data-lottie]").forEach((b) => b.__anim?.destroy?.());
  $$("[data-model]").forEach((f) => f.__renderer?.dispose?.());
});

/* ── shared spring & motion engine ─────────────────────────────────── */
function spring({ from = 0, to = 1, velocity = 0, stiffness = 280, damping = 16, mass = 1, precision = 0.002, onUpdate, onComplete } = {}) {
  if (reduced() || typeof requestAnimationFrame !== "function") {
    onUpdate?.(to);
    onComplete?.();
    return () => {};
  }
  let x = from;
  let v = velocity;
  let last = performance.now();
  let raf = 0;
  let stopped = false;
  const tick = (now) => {
    if (stopped) return;
    const dt = Math.min(0.05, Math.max(0.001, (now - last) / 1000));
    last = now;
    const force = -stiffness * (x - to);
    const damper = -damping * v;
    const acc = (force + damper) / mass;
    v += acc * dt;
    x += v * dt;
    onUpdate?.(x);
    const eps = Math.max(precision, Math.abs(to - from) * 0.002);
    if (Math.abs(x - to) <= eps && Math.abs(v) <= eps) {
      onUpdate?.(to);
      onComplete?.();
      return;
    }
    raf = requestAnimationFrame(tick);
  };
  raf = requestAnimationFrame(tick);
  return () => { stopped = true; cancelAnimationFrame(raf); };
}

const readToken = (name, fallback = "", el = document.documentElement) => {
  try {
    const v = getComputedStyle(el).getPropertyValue(name).trim();
    return v || fallback;
  } catch {
    return fallback;
  }
};

const readDur = (name, fallbackMs = 280) => {
  const raw = readToken(name, "");
  if (!raw) return fallbackMs;
  const n = parseFloat(raw);
  if (!Number.isFinite(n)) return fallbackMs;
  return raw.endsWith("ms") ? n : n * 1000;
};

const motion = {
  spring,
  token: readToken,
  dur: readDur,
  ease: (el, keyframes, opts = {}) => {
    if (!el || reduced() || typeof el.animate !== "function") return null;
    const easing = readToken("--ease-out-expo", "cubic-bezier(0.16, 1, 0.3, 1)");
    const duration = readDur("--dur", 280);
    return el.animate(keyframes, { duration, easing, fill: "both", ...opts });
  },
  pulse: (el, scale = 1.08) => {
    if (!el || reduced() || typeof el.animate !== "function") return null;
    const easing = readToken("--spring", "cubic-bezier(0.34, 1.72, 0.52, 1)");
    const duration = readDur("--dur", 280);
    return el.animate([{ transform: "scale(1)" }, { transform: `scale(${scale})` }, { transform: "scale(1)" }], { duration, easing });
  },
  pop: (el) => {
    if (!el || reduced() || typeof el.animate !== "function") return null;
    const easing = readToken("--spring-snappy", "cubic-bezier(0.3, 1.52, 0.46, 1)");
    const duration = readDur("--dur", 280);
    return el.animate(
      [{ transform: "scale(0.88)", opacity: 0.6 }, { transform: "scale(1.04)", opacity: 1, offset: 0.65 }, { transform: "scale(1)", opacity: 1 }],
      { duration, easing }
    );
  },
  shake: (el) => {
    if (!el || reduced() || typeof el.animate !== "function") return null;
    const easing = readToken("--ease", "cubic-bezier(0.2, 0.8, 0.2, 1)");
    const duration = readDur("--dur-fast", 180) * 1.6;
    return el.animate(
      [{ transform: "translateX(0)" }, { transform: "translateX(-5px)" }, { transform: "translateX(5px)" }, { transform: "translateX(-3px)" }, { transform: "translateX(0)" }],
      { duration, easing }
    );
  },
};

/* ── the public runtime ────────────────────────────────────────────── */
kit.setHapticsCheck(() => document.documentElement.dataset.haptics !== "off" && prefs.get("haptics") !== "off");

const _wirers = [];
const DS = {
  spacing,
  addWirer(fn) { if (typeof fn === "function") { _wirers.push(fn); } },
  notifyBar(opts) {
    const bar = document.querySelector("lrdl-bar");
    if (bar && typeof bar.showNotice === "function") return bar.showNotice(opts);
    return null;
  },
  flyToBar(sourceEl, onArrive) {
    const bar = document.querySelector("lrdl-bar .bar");
    const done = () => {
      if (bar && !reduced()) motion.pulse(bar, 1.05);
      if (sourceEl) kit.haptic("open", sourceEl);
      onArrive?.();
    };
    if (!sourceEl || !bar || reduced() || typeof document.body.animate !== "function") {
      done();
      return;
    }
    const from = sourceEl.getBoundingClientRect();
    const to = bar.getBoundingClientRect();
    if (!from.width || !to.width) { done(); return; }
    const ghost = document.createElement("span");
    ghost.className = "bar-fly-ghost";
    ghost.setAttribute("aria-hidden", "true");
    ghost.textContent = (sourceEl.textContent || "").trim().slice(0, 24);
    const cs = getComputedStyle(sourceEl);
    ghost.style.cssText =
      `position:fixed;left:${from.left}px;top:${from.top}px;width:${from.width}px;height:${from.height}px;` +
      `border-radius:${cs.borderRadius};background:${cs.backgroundColor};color:${cs.color};` +
      `display:inline-flex;align-items:center;justify-content:center;font:${cs.font};` +
      `white-space:nowrap;overflow:hidden;pointer-events:none;z-index:var(--z-toast, 200);` +
      `box-shadow:var(--drop-2);transform-origin:center;`;
    document.body.appendChild(ghost);
    const dx = (to.left + to.width / 2) - (from.left + from.width / 2);
    const dy = (to.top + to.height / 2) - (from.top + from.height / 2);
    const lift = Math.min(from.top, to.top) > 48 ? -28 : 0;
    const anim = ghost.animate([
      { transform: "translate3d(0,0,0) scale(1)", opacity: 1 },
      { transform: `translate3d(${dx * 0.5}px,${dy * 0.5 + lift}px,0) scale(0.85)`, opacity: 0.95, offset: 0.5 },
      { transform: `translate3d(${dx}px,${dy}px,0) scale(0.45)`, opacity: 0.2 },
    ], { duration: 240, easing: "cubic-bezier(0.32, 0.72, 0, 1)", fill: "forwards" });
    anim.finished.catch(() => {}).finally(() => { ghost.remove(); done(); });
  },
  openBarPanel(opts) {
    const bar = document.querySelector("lrdl-bar");
    if (bar && typeof bar.openCustomPanel === "function") return bar.openCustomPanel(opts);
    return false;
  },
  wire, toast, confetti, prefs, motion, token: readToken, kit, haptics: kit.haptics, haptic: kit.haptic, copy: copyText, reduced, trapFocus,
  motionOff: reduced,
  announce(msg) {
    let live = $("#v9-live");
    if (!live) {
      live = document.createElement("div");
      live.id = "v9-live"; live.className = "sr-only";
      live.setAttribute("aria-live", "polite");
      document.body.appendChild(live);
    }
    live.textContent = msg;
  },
  ready(fn) {
    if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", fn, { once: true });
    else fn();
  },
};

prefs.apply();
window.DS = DS;
export { DS, wire, toast, confetti, prefs, motion };
