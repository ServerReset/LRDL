/* Lord Reset design language — UI toolkit + runtime.
   One factory, four controls, two atoms, and the shared feedback runtime.
   Exposes window.DS (runtime) and window.UI (factory + control runtime).
   No build step, no dependencies, strict-CSP safe. */
(() => {
  "use strict";

  const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const esc = (v) => String(v ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const clamp = (n, a, b) => Math.max(a, Math.min(b, n));
  const $ = (s, r = document) => r.querySelector(s);
  const actAttr = (act, name) =>
    `${act ? ` data-act="${esc(act)}"` : ""}${name ? ` data-name="${esc(name)}"` : ""}`;

  const UI = { esc, clamp };

  /* ── 1. button: every clickable that is not a line ──────────────────── */
  UI.button = ({ label, act, name = "", tone = "ink", size = "md", type = "button", cls = "", id = "" }) =>
    `<button class="btn btn-${tone} btn-${size} ${cls}" type="${type}"${id ? ` id="${id}"` : ""}${actAttr(act, name)}>${label}</button>`;

  /* ── 2. row: the only stacked line ──────────────────────────────────── */
  UI.row = ({ lead = "", label = "", sub = "", body = "", trail = "", icon = "", act, name = "", cls = "", glyph = false, glyphKey = "theme" }) => {
    const text = body || `<b class="row-label">${label}</b>${sub ? `<small class="row-sub">${sub}</small>` : ""}`;
    const inner = `${lead ? `<span class="row-lead">${lead}</span>` : ""}<span class="row-text">${text}</span>${trail ? `<span class="row-trail">${trail}</span>` : ""}${icon ? `<i class="row-glyph"${glyph ? ` data-${glyphKey}-glyph` : ""}>${esc(icon)}</i>` : ""}`;
    const attrs = `class="row ${cls}"${actAttr(act, name)}`;
    return act
      ? `<button type="button" ${attrs}>${inner}</button>`
      : `<div ${attrs}>${inner}</div>`;
  };

  /* ── 3. panel: the only card ────────────────────────────────────────── */
  UI.panel = ({ title = "", kicker = "", actions = "", body = "", cls = "", id = "" }) => {
    const head = (title || kicker || actions)
      ? `<div class="panel-head">${kicker ? `<span class="kicker">${kicker}</span>` : ""}${title ? `<h2 class="panel-title">${title}</h2>` : ""}${actions ? `<span class="panel-actions">${actions}</span>` : ""}</div>`
      : "";
    return `<section class="panel ${cls}"${id ? ` id="${id}"` : ""}>${head}${body}</section>`;
  };

  /* ── stat: a big number over a label ────────────────────────────────── */
  UI.stat = ({ label, value = 0, id, tone = "mint" }) =>
    `<div class="stat stat-${tone}"><b id="${id}">${value}</b><span>${esc(label)}</span></div>`;

  /* ── controls ───────────────────────────────────────────────────────── */
  UI.select = ({ id, inputId, name, options, value }) => {
    const cur = options.find((o) => o.id === value) || options[0];
    return `<div class="select" data-select id="${id}">
      <button type="button" class="select-btn" data-select-btn aria-expanded="false"><span data-select-label>${esc(cur.label)}</span><i>▾</i></button>
      <div class="select-menu" data-select-menu role="listbox">
        ${options.map((o) => {
          const on = o.id === cur.id;
          return `<button type="button" class="row select-opt ${on ? "on" : ""}" data-select-opt data-value="${esc(o.id)}" role="option" aria-selected="${on}"><span class="row-text"><b class="row-label">${esc(o.label)}</b></span><i class="row-glyph">${on ? "✓" : ""}</i></button>`;
        }).join("")}
      </div>
      <input type="hidden" id="${inputId}" name="${name}" value="${esc(cur.id)}">
    </div>`;
  };

  UI.slider = ({ id, inputId, name, min = 1, max = 5, value = 1, label = "difficulty", steps = [], cls = "" }) => {
    const cur = steps.find((s) => s.value === value) || steps[0];
    const p = (value - min) / (max - min);
    return `<div class="slider-field ${cls}" data-slider id="${id}" data-min="${min}" data-max="${max}">
      <div class="field-head"><span class="field-label">${esc(label)}</span><b class="diff-value" data-slider-label>${esc(cur.label)}</b></div>
      <div class="slider-track" data-slider-track style="--pn:${p}" tabindex="0" role="slider" aria-valuemin="${min}" aria-valuemax="${max}" aria-valuenow="${value}" aria-label="${esc(label)}">
        <span class="slider-fill" data-slider-fill></span>
        <span class="slider-thumb" data-slider-thumb><span class="slider-bubble" data-slider-bubble>${esc(cur.label)}</span></span>
      </div>
      <div class="slider-ticks">
        ${steps.map((s) => `<button type="button" class="${s.value === value ? "on" : ""}" data-slider-step="${s.value}" data-label="${esc(s.label)}" data-hint="${esc(s.hint || "")}">${esc(s.label)}</button>`).join("")}
      </div>
      <p class="slider-hint" data-slider-hint>${esc(cur.hint || "")}</p>
      <input type="hidden" id="${inputId}" name="${name}" value="${value}">
    </div>`;
  };

  UI.disclosure = ({ id, title, body, cls = "", open = false }) => `
    <div class="disc ${cls} ${open ? "open" : ""}" data-disc id="${id}">
      <button type="button" class="row disc-head" data-disc-head aria-expanded="${open}"><span class="row-text"><b class="row-label">${title}</b></span><i class="row-glyph">+</i></button>
      <div class="disc-body"><div class="disc-inner">${body}</div></div>
    </div>`;

  UI.segmented = ({ kind, options, value }) => `
    <div class="seg seg-${esc(kind)}" role="radiogroup" aria-label="${esc(kind)}">
      ${options.map((o) => `<button class="seg-btn ${o.id === value ? "on" : ""}" type="button" data-${esc(kind)}="${esc(o.id)}" role="radio" aria-checked="${o.id === value}"><b>${esc(o.label)}</b>${o.sub ? `<i>${esc(o.sub)}</i>` : ""}</button>`).join("")}
    </div>`;

  /* ── atoms ──────────────────────────────────────────────────────────── */
  UI.tag = (text, cls = "") => `<span class="tag ${cls}">${esc(text)}</span>`;

  UI.avatar = (name, size = "") => {
    let hue = 0;
    for (const ch of name || "?") hue = (hue * 31 + ch.charCodeAt(0)) || 0;
    return `<span class="avatar c${Math.abs(hue) % 4} ${size}">${esc((name || "?").slice(0, 1).toUpperCase())}</span>`;
  };

  /* ── layout + page sections (place these on a page) ─────────────────── */
  UI.section = ({ id = "", kicker = "", title = "", note = "", action = "", body = "", cls = "", head = true }) => {
    const headHTML = head && (kicker || title || note || action)
      ? `<div class="section-head"><div>${kicker ? `<span class="kicker rise">${kicker}</span>` : ""}${title ? `<h2 class="h2 rise">${title}</h2>` : ""}</div>${note ? `<p class="section-note rise">${note}</p>` : ""}${action || ""}</div>`
      : "";
    return `<section class="section ${cls}"${id ? ` id="${id}"` : ""}><div class="wrap">${headHTML}${body}</div></section>`;
  };

  UI.marquee = (words = [], cls = "") => {
    const one = words.map((w) => `<span>${esc(w)}</span>`).join("");
    return `<div class="marquee ${cls}" aria-hidden="true"><div class="marquee-track">${one}${one}</div></div>`;
  };

  UI.workCard = ({ num = "", title = "", body = "", links = [], cls = "" }) => `
    <article class="sticker rise ${cls}">
      ${num ? `<span class="num">${esc(num)}</span>` : ""}
      ${title ? `<h3 class="h3">${title}</h3>` : ""}
      ${body ? `<p>${body}</p>` : ""}
      ${links.length ? `<div class="links">${links.map((l) => `<a class="pill" href="${esc(l.href)}"${l.external ? ' target="_blank" rel="noopener"' : ""}>${esc(l.label)} <span aria-hidden="true">↗</span></a>`).join("")}</div>` : ""}
    </article>`;

  UI.faqItem = ({ q = "", a = "", open = false }) => `
    <details class="rise"${open ? " open" : ""}><summary>${q}</summary><div class="answer"><p>${a}</p></div></details>`;

  UI.callout = ({ body = "", cls = "" }) => `<div class="callout ${cls}">${body}</div>`;

  UI.checkbox = ({ id = "", name = "", label = "", hint = "", checked = false, cls = "" }) => `
    <label class="check ${cls}">
      <input type="checkbox"${id ? ` id="${id}"` : ""}${name ? ` name="${name}"` : ""}${checked ? " checked" : ""}>
      <span class="check-box" aria-hidden="true"></span>
      <span class="check-text"><b>${esc(label)}</b>${hint ? `<small>${esc(hint)}</small>` : ""}</span>
    </label>`;

  UI.switch = ({ id = "", name = "", label = "", hint = "", checked = false, cls = "" }) => `
    <label class="switch ${cls}">
      <span class="switch-text"><b>${esc(label)}</b>${hint ? `<small>${esc(hint)}</small>` : ""}</span>
      <input type="checkbox" role="switch"${id ? ` id="${id}"` : ""}${name ? ` name="${name}"` : ""}${checked ? " checked" : ""}>
      <span class="switch-track" aria-hidden="true"></span>
    </label>`;

  UI.hero = ({ masthead = "", title = "", lede = "", actions = "", foot = "" }) => `
    <section class="hero"><div class="wrap">
      ${masthead ? `<p class="masthead rise"><span class="masthead-dot" aria-hidden="true"></span>${masthead}</p>` : ""}
      ${title ? `<h1 class="display hero-title rise">${title}</h1>` : ""}
      <div class="hero-foot"><div class="rise">${lede ? `<p class="lede">${lede}</p>` : ""}${actions ? `<div class="btns">${actions}</div>` : ""}</div>${foot}</div>
    </div></section>`;

  /* ── slider runtime ─────────────────────────────────────────────────── */
  function sliderState(el) {
    const min = Number(el.dataset.min);
    const max = Number(el.dataset.max);
    const input = el.querySelector("input[type=hidden]");
    return { min, max, input, value: Number(input.value) };
  }

  function setSlider(el, value, fire = true) {
    if (!el) return;
    const { min, max, input } = sliderState(el);
    const v = clamp(Math.round(value), min, max);
    const p = (v - min) / (max - min);
    el.querySelector("[data-slider-track]").style.setProperty("--pn", p);
    el.querySelector("[data-slider-track]").setAttribute("aria-valuenow", v);
    const step = el.querySelector(`[data-slider-step="${v}"]`);
    const label = step ? step.dataset.label : String(v);
    const hint = step ? step.dataset.hint : "";
    const lab = el.querySelector("[data-slider-label]");
    const bub = el.querySelector("[data-slider-bubble]");
    const h = el.querySelector("[data-slider-hint]");
    if (lab) lab.textContent = label;
    if (bub) {
      bub.textContent = label;
      bub.classList.remove("pop");
      void bub.offsetWidth;
      bub.classList.add("pop");
    }
    if (h && h.textContent !== hint) {
      h.textContent = hint;
      h.classList.remove("swap");
      void h.offsetWidth;
      h.classList.add("swap");
    }
    el.querySelectorAll("[data-slider-step]").forEach((b) => b.classList.toggle("on", Number(b.dataset.sliderStep) === v));
    input.value = v;
    if (fire) {
      input.dispatchEvent(new Event("input", { bubbles: true }));
      input.dispatchEvent(new Event("change", { bubbles: true }));
    }
  }

  function sliderFromPointer(track, clientX) {
    const el = track.closest("[data-slider]");
    const { min, max } = sliderState(el);
    const r = track.getBoundingClientRect();
    const p = clamp((clientX - r.left) / r.width, 0, 1);
    setSlider(el, min + p * (max - min));
  }

  let dragging = null;
  document.addEventListener("pointerdown", (ev) => {
    const track = ev.target.closest("[data-slider-track]");
    if (!track) return;
    dragging = track;
    try { track.setPointerCapture(ev.pointerId); } catch (e) { /* noop */ }
    sliderFromPointer(track, ev.clientX);
    ev.preventDefault();
  });
  document.addEventListener("pointermove", (ev) => { if (dragging) sliderFromPointer(dragging, ev.clientX); });
  document.addEventListener("pointerup", () => { dragging = null; });
  document.addEventListener("pointercancel", () => { dragging = null; });

  document.addEventListener("keydown", (ev) => {
    const track = ev.target.closest("[data-slider-track]");
    if (!track) return;
    const el = track.closest("[data-slider]");
    const { min, max, value } = sliderState(el);
    let next = value;
    if (ev.key === "ArrowRight" || ev.key === "ArrowUp") next = value + 1;
    else if (ev.key === "ArrowLeft" || ev.key === "ArrowDown") next = value - 1;
    else if (ev.key === "Home") next = min;
    else if (ev.key === "End") next = max;
    else return;
    ev.preventDefault();
    setSlider(el, next);
  });

  // Escape closes any open select (standardised keyboard behaviour)
  document.addEventListener("keydown", (ev) => {
    if (ev.key === "Escape") document.querySelectorAll("[data-select].open").forEach(closeSelect);
  });

  /* ── select runtime ─────────────────────────────────────────────────── */
  function closeSelect(el) {
    el.classList.remove("open");
    const btn = el.querySelector("[data-select-btn]");
    if (btn) btn.setAttribute("aria-expanded", "false");
  }

  function chooseSelect(el, value, fire = true) {
    const opt = el.querySelector(`[data-select-opt][data-value="${CSS.escape(value)}"]`);
    if (!opt) return;
    el.querySelectorAll("[data-select-opt]").forEach((o) => {
      const on = o === opt;
      o.classList.toggle("on", on);
      o.setAttribute("aria-selected", on);
      const icon = o.querySelector(".row-glyph");
      if (icon) icon.textContent = on ? "✓" : "";
    });
    const lab = el.querySelector("[data-select-label]");
    if (lab) lab.textContent = (opt.querySelector(".row-label") || opt).textContent;
    const input = el.querySelector("input[type=hidden]");
    input.value = value;
    if (fire) input.dispatchEvent(new Event("change", { bubbles: true }));
    closeSelect(el);
  }

  document.addEventListener("click", (ev) => {
    const btn = ev.target.closest("[data-select-btn]");
    if (btn) {
      const el = btn.closest("[data-select]");
      const open = !el.classList.contains("open");
      document.querySelectorAll("[data-select].open").forEach(closeSelect);
      el.classList.toggle("open", open);
      btn.setAttribute("aria-expanded", open);
      return;
    }
    const opt = ev.target.closest("[data-select-opt]");
    if (opt) {
      chooseSelect(opt.closest("[data-select]"), opt.dataset.value);
      return;
    }
    const step = ev.target.closest("[data-slider-step]");
    if (step) {
      setSlider(step.closest("[data-slider]"), Number(step.dataset.sliderStep));
      return;
    }
    const head = ev.target.closest("[data-disc-head]");
    if (head) {
      toggleDisc(head.closest("[data-disc]"));
      return;
    }
    if (!ev.target.closest("[data-select]")) document.querySelectorAll("[data-select].open").forEach(closeSelect);
  });

  /* ── disclosure runtime ─────────────────────────────────────────────── */
  function toggleDisc(el, open) {
    if (!el) return;
    const body = el.querySelector(".disc-body");
    const head = el.querySelector("[data-disc-head]");
    const next = open === undefined ? !el.classList.contains("open") : open;
    const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (reduced || document.hidden) {
      el.classList.toggle("open", next);
      body.style.height = next ? "auto" : "0px";
      body.style.opacity = next ? "1" : "0";
      head.setAttribute("aria-expanded", next);
      return;
    }
    clearTimeout(el._anim);
    const h = body.scrollHeight;
    if (next) {
      el.classList.add("open");
      body.style.height = "0px";
      body.style.opacity = "0";
      void body.offsetHeight;
      body.style.height = h + "px";
      body.style.opacity = "1";
      el._anim = setTimeout(() => { body.style.height = "auto"; body.style.opacity = "1"; }, 380);
    } else {
      body.style.height = h + "px";
      body.style.opacity = "1";
      void body.offsetHeight;
      el.classList.remove("open");
      body.style.height = "0px";
      body.style.opacity = "0";
      el._anim = setTimeout(() => { body.style.height = "0px"; body.style.opacity = "0"; }, 380);
    }
    head.setAttribute("aria-expanded", next);
  }

  UI.setSlider = (id, value) => setSlider(document.getElementById(id), value);
  UI.setSelect = (id, value) => chooseSelect(document.getElementById(id), value);
  UI.toggleDisc = (idOrEl, open) => toggleDisc(typeof idOrEl === "string" ? document.getElementById(idOrEl) : idOrEl, open);

  /* ── shared runtime ─────────────────────────────────────────────────── */
  const DS = { esc, clamp, UI, reduce };

  DS.motionOff = () => reduce || document.documentElement.classList.contains("no-motion");

  let hapticsOn = !!navigator.vibrate;
  DS.haptic = (pattern) => {
    if (!hapticsOn || !("vibrate" in navigator)) return;
    const p = Array.isArray(pattern) ? pattern : [pattern || 10];
    try { navigator.vibrate(p); } catch (_) {}
  };
  DS.setHaptics = (on) => { hapticsOn = on; };

  DS.toast = (msg, ms = 2600) => {
    const el = document.getElementById("toast");
    if (!el) return;
    // Standardised: every toast is a polite live region, whether the page set
    // the attributes or not.
    if (!el.getAttribute("role")) el.setAttribute("role", "status");
    if (!el.getAttribute("aria-live")) el.setAttribute("aria-live", "polite");
    el.textContent = msg;
    el.hidden = false;
    el.classList.add("show");
    clearTimeout(el._t);
    el._t = setTimeout(() => { el.hidden = true; el.classList.remove("show"); }, ms);
  };

  DS.confetti = (count = 32) => {
    if (DS.motionOff()) return;
    const colours = ["#ffc83d", "#6fc3ff", "#8fe3b1", "#e2552b", "#fbf6ec"];
    for (let i = 0; i < count; i += 1) {
      const bit = document.createElement("i");
      bit.className = "confetti";
      bit.style.left = Math.random() * 100 + "vw";
      bit.style.background = colours[i % colours.length];
      bit.style.animationDelay = (Math.random() * 0.5).toFixed(2) + "s";
      bit.style.animationDuration = (1.6 + Math.random() * 1.2).toFixed(2) + "s";
      bit.style.rotate = Math.round(Math.random() * 360) + "deg";
      document.body.append(bit);
      setTimeout(() => bit.remove(), 4200);
    }
  };

  DS.burst = (x, y, n = 6, d = 22) => {
    const box = document.createElement("div");
    box.className = "copy-burst";
    box.style.left = `${x}px`;
    box.style.top = `${y}px`;
    const colours = ["var(--sun)", "var(--mint)", "var(--sky)", "var(--rust)"];
    for (let i = 0; i < n; i++) {
      const bit = document.createElement("i");
      const a = Math.random() * Math.PI * 2;
      const dist = d * (0.7 + Math.random() * 1.1);
      bit.style.setProperty("--dx", `${Math.cos(a) * dist}px`);
      bit.style.setProperty("--dy", `${Math.sin(a) * dist}px`);
      bit.style.background = colours[i % colours.length];
      bit.style.transform = `rotate(${Math.random() * 360}deg)`;
      box.appendChild(bit);
    }
    document.body.appendChild(box);
    setTimeout(() => box.remove(), 900);
  };

  DS.revealRise = (root = document) => {
    const rises = root.querySelectorAll(".rise");
    if ("IntersectionObserver" in window && !DS.motionOff()) {
      const io = new IntersectionObserver((entries) => entries.forEach((e) => {
        if (e.isIntersecting) { e.target.classList.add("in"); io.unobserve(e.target); }
      }), { threshold: 0.15 });
      rises.forEach((el) => io.observe(el));
      const revealPast = () => {
        root.querySelectorAll(".rise:not(.in)").forEach((el) => {
          if (el.getBoundingClientRect().top < innerHeight * 0.95) el.classList.add("in");
        });
      };
      addEventListener("scroll", revealPast, { passive: true });
      addEventListener("resize", revealPast, { passive: true });
    } else {
      rises.forEach((el) => el.classList.add("in"));
    }
  };

  DS.countUp = (el, to, dur = 700) => {
    if (DS.motionOff() || !Number.isFinite(to) || to <= 0) { if (el) el.textContent = to; return; }
    const t0 = performance.now();
    const step = (t) => {
      const p = Math.min(1, (t - t0) / dur);
      el.textContent = String(Math.round(to * (1 - Math.pow(1 - p, 3))));
      if (p < 1) requestAnimationFrame(step);
    };
    requestAnimationFrame(step);
  };

  DS.countTo = (el, from, to, dur = 480) => {
    if (!el) return;
    if (from === to || DS.motionOff()) { el.textContent = to; return; }
    const t0 = performance.now();
    const step = (t) => {
      const p = Math.min(1, (t - t0) / dur);
      el.textContent = Math.round(from + (to - from) * (1 - Math.pow(1 - p, 3)));
      if (p < 1) requestAnimationFrame(step);
    };
    requestAnimationFrame(step);
    setTimeout(() => { el.textContent = to; }, dur + 140);
  };

  DS.glow = (root = document) => {
    if (DS.motionOff()) return;
    addEventListener("pointermove", (e) => {
      root.documentElement.style.setProperty("--mx", e.clientX + "px");
      root.documentElement.style.setProperty("--my", e.clientY + "px");
    }, { passive: true });
  };

  DS.theme = (key = "lr-theme") => ({
    get: () => { try { return localStorage.getItem(key) || "auto"; } catch (_) { return "auto"; } },
    set: (v) => { try { localStorage.setItem(key, v); } catch (_) {} },
    apply: (v) => {
      const root = document.documentElement;
      if (v === "auto") root.removeAttribute("data-theme");
      else root.dataset.theme = v;
    },
  });

  /* ── accessibility runtime (shared by every site) ───────────────────── */
  const a11y = {
    // announce to assistive tech via one shared polite/assertive live region
    announce(msg, assertive = false) {
      let live = document.getElementById("ds-live");
      if (!live) {
        live = document.createElement("div");
        live.id = "ds-live";
        live.setAttribute("aria-live", "polite");
        live.setAttribute("aria-atomic", "true");
        live.className = "sr-only";
        document.body.appendChild(live);
      }
      live.setAttribute("aria-live", assertive ? "assertive" : "polite");
      live.textContent = "";
      requestAnimationFrame(() => { live.textContent = msg; });
    },

    // keep Tab/Shift+Tab inside a container; restore focus on close.
    focusTrap(container, { onEscape, returnTo, initialFocus } = {}) {
      const getItems = () => [...container.querySelectorAll(
        'button, [href], input, select, textarea, [tabindex]:not([tabindex="-1"])'
      )].filter((el) => !el.disabled && el.offsetParent !== null);
      let previous = returnTo || document.activeElement;
      const onKey = (e) => {
        if (e.key === "Escape") { if (onEscape) onEscape(); return; }
        if (e.key !== "Tab") return;
        const items = getItems();
        if (!items.length) return;
        const first = items[0];
        const last = items[items.length - 1];
        if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
        else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
      };
      return {
        activate() {
          previous = returnTo || document.activeElement;
          container.addEventListener("keydown", onKey);
          const target = initialFocus || getItems()[0];
          if (target && target.focus) target.focus();
        },
        deactivate() {
          container.removeEventListener("keydown", onKey);
          if (previous && previous.focus) previous.focus();
        },
      };
    },

    // close a popover/panel on Escape; returns a cleanup function
    closeOnEscape(el, close) {
      const onKey = (e) => { if (e.key === "Escape") close(); };
      el.addEventListener("keydown", onKey);
      return () => el.removeEventListener("keydown", onKey);
    },

    motionOff: () => DS.motionOff(),
  };
  DS.a11y = a11y;

  /* ── shared preferences: theme + accessibility + bar edge ───────────── */
  DS.prefs = (() => {
    const KEY = "lrdl";
    const DEFAULTS = { theme: "auto", motion: "0", contrast: "0", invert: "0", haptics: "1", edge: "bottom" };
    const read = () => { try { return JSON.parse(localStorage.getItem(KEY)) || {}; } catch (_) { return {}; } };
    const all = () => ({ ...DEFAULTS, ...read() });
    const apply = () => {
      const p = all();
      const root = document.documentElement;
      if (p.theme === "auto") root.removeAttribute("data-theme"); else root.dataset.theme = p.theme;
      root.classList.toggle("no-motion", p.motion === "1");
      root.classList.toggle("high-contrast", p.contrast === "1");
      root.classList.toggle("invert-colors", p.invert === "1");
      DS.setHaptics(p.haptics !== "0");
      return p;
    };
    const set = (k, v) => { const o = all(); o[k] = v; try { localStorage.setItem(KEY, JSON.stringify(o)); } catch (_) {} apply(); };
    const reset = () => { try { localStorage.removeItem(KEY); } catch (_) {} apply(); };
    apply();
    return { get: (k) => all()[k], all, set, apply, reset, KEY, DEFAULTS };
  })();

  /* ── UI.dock — modular bottom bar + settings pop-out ────────────────── */
  const GEAR = '<circle cx="12" cy="12" r="3.2"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.9l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.9-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.9.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.9 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.9l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.9.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.9-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.9V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z"/>';

  UI.dock = (config = {}) => {
    const P = DS.prefs;
    const {
      items = [], label = "Site", settingsTitle = "Settings",
      appSettings = [], appSettingsTitle = "This app",
      defaultEdge = "bottom", onSettingsChange = () => {},
    } = config;
    const clamp = (n, a, b) => Math.max(a, Math.min(b, n));
    let edge = P.get("edge") || defaultEdge || "bottom";

    const nav = document.createElement("nav");
    nav.className = "dock";
    nav.dataset.edge = edge;
    nav.setAttribute("aria-label", label);
    nav.style.setProperty("--dx", "0px");
    nav.style.setProperty("--dy", "0px");

    const appHTML = appSettings.length
      ? `<fieldset class="set-group"><legend>${esc(appSettingsTitle)}</legend>${appSettings.map((s) => UI.switch({ id: `lrdl-app-${esc(s.id)}`, label: s.label, hint: s.hint || "", checked: !!s.checked })).join("")}</fieldset>`
      : "";

    nav.innerHTML = `
      <div class="dock-bar">
        <span class="dock-highlight" aria-hidden="true"></span>
        ${items.map((it) => `<a class="dock-link" href="${esc(it.href)}"${it.current ? ' aria-current="page"' : ""}>${it.icon ? `<svg class="dock-icon" viewBox="0 0 24 24" aria-hidden="true">${it.icon}</svg>` : ""}<span class="dock-text">${esc(it.label)}</span></a>`).join("")}
        <button class="dock-gear" type="button" aria-label="${esc(settingsTitle)}" aria-expanded="false" aria-controls="lrdl-settings"><svg class="dock-icon" viewBox="0 0 24 24" aria-hidden="true">${GEAR}</svg></button>
      </div>
      <section class="dock-settings" id="lrdl-settings" aria-label="${esc(settingsTitle)}" hidden>
        <div class="settings-head"><h2>${esc(settingsTitle)}</h2><button class="sheet-close" type="button" aria-label="Close settings">×</button></div>
        <fieldset class="set-group"><legend>Theme</legend>
          <div class="segset" data-pref="theme">
            <button type="button" data-theme-choice="auto">Auto</button>
            <button type="button" data-theme-choice="light">Light</button>
            <button type="button" data-theme-choice="dark">Dark</button>
          </div>
        </fieldset>
        <fieldset class="set-group"><legend>Accessibility</legend>
          ${UI.switch({ id: "lrdl-motion", label: "Reduce motion", hint: "No confetti, floats or springs" })}
          ${UI.switch({ id: "lrdl-contrast", label: "High contrast", hint: "Stronger borders, black on white" })}
          ${UI.switch({ id: "lrdl-invert", label: "Invert colours", hint: "Full-page colour inversion" })}
          ${UI.switch({ id: "lrdl-haptics", label: "Haptics", hint: "Vibration on taps and snaps" })}
        </fieldset>
        <fieldset class="set-group"><legend>Bar edge</legend>
          <div class="segset" data-pref="edge">
            <button type="button" data-edge-choice="bottom">Bottom</button>
            <button type="button" data-edge-choice="top">Top</button>
            <button type="button" data-edge-choice="left">Left</button>
            <button type="button" data-edge-choice="right">Right</button>
          </div>
        </fieldset>
        ${appHTML}
        <p class="fine">Stays in this browser. No account, no cookies from this panel.</p>
      </section>`;
    document.body.appendChild(nav);
    document.body.classList.add("has-dock");
    document.documentElement.classList.add("has-dock");
    document.body.dataset.edge = edge;
    document.documentElement.dataset.edge = edge;

    const gear = nav.querySelector(".dock-gear");
    const panel = nav.querySelector(".dock-settings");
    const closeBtn = panel.querySelector(".sheet-close");
    const trap = DS.a11y.focusTrap(panel, { onEscape: close, returnTo: gear });

    /* ── moving circle highlight + scroll-spy ─────────────────────────── */
    const highlight = nav.querySelector(".dock-highlight");
    function moveHighlight(link, instant) {
      if (!link || !highlight) return;
      if (instant) highlight.style.transition = "none";
      highlight.style.width = link.offsetWidth + "px";
      highlight.style.height = link.offsetHeight + "px";
      highlight.style.transform = `translate(${link.offsetLeft}px, ${link.offsetTop}px)`;
      if (instant) { void highlight.offsetWidth; highlight.style.transition = ""; }
    }
    function setActive(link, animate) {
      if (!link) return;
      nav.querySelectorAll(".dock-link").forEach((a) => {
        if (a === link) a.setAttribute("aria-current", "page");
        else a.removeAttribute("aria-current");
      });
      moveHighlight(link, !animate);
    }
    const spyEls = (config.sections || [])
      .map((s) => document.querySelector(s.startsWith("#") ? s : "#" + s))
      .filter(Boolean);
    let spyRaf = 0;
    function spy() {
      spyRaf = 0;
      const marker = innerHeight * 0.4;
      let cur = spyEls[0];
      spyEls.forEach((el) => { if (el.getBoundingClientRect().top <= marker) cur = el; });
      const link = [...nav.querySelectorAll(".dock-link")].find((a) => a.getAttribute("href") === "#" + cur.id);
      if (link && link.getAttribute("aria-current") !== "page") setActive(link, true);
    }
    function queueSpy() { if (!spyRaf) spyRaf = requestAnimationFrame(spy); }
    if (spyEls.length) {
      addEventListener("scroll", queueSpy, { passive: true });
      addEventListener("resize", queueSpy, { passive: true });
      requestAnimationFrame(spy);
    }
    nav.querySelectorAll(".dock-link").forEach((a) => a.addEventListener("click", () => setActive(a, true)));
    addEventListener("resize", () => { const a = nav.querySelector('.dock-link[aria-current]'); if (a) moveHighlight(a, true); });

    let expanded = false;
    let anim = null;

    function barTarget(w, h) {
      const gap = 14, vw = innerWidth, vh = innerHeight;
      let x, y;
      if (edge === "bottom") { x = (vw - w) / 2; y = vh - h - gap; }
      else if (edge === "top") { x = (vw - w) / 2; y = gap; }
      else if (edge === "left") { x = gap; y = (vh - h) / 2; }
      else { x = vw - w - gap; y = (vh - h) / 2; }
      return { x: clamp(x, 8, Math.max(8, vw - w - 8)), y: clamp(y, 8, Math.max(8, vh - h - 8)), w, h };
    }

    function placeBar(instant) {
      if (expanded) return;
      const w = nav.offsetWidth, h = nav.offsetHeight;
      const t = barTarget(w, h);
      if (!instant) nav.classList.add("no-anim");
      nav.style.setProperty("--dx", t.x + "px");
      nav.style.setProperty("--dy", t.y + "px");
      void nav.offsetWidth;
      nav.classList.remove("no-anim");
      const a = nav.querySelector('.dock-link[aria-current]');
      if (a) moveHighlight(a, true);
    }

    function cardTarget() {
      const m = 12, vw = innerWidth, vh = innerHeight;
      const narrow = vw <= 640;
      const w = narrow ? Math.round(vw - 2 * m) : Math.round(Math.min(420, Math.max(212, vw * 0.44)));
      const wasHidden = panel.hidden;
      nav.style.width = w + "px";
      panel.hidden = false;
      const natural = panel.scrollHeight + 4;
      panel.hidden = wasHidden;
      nav.style.width = "";
      const h = narrow
        ? Math.round(Math.min(vh - 2 * m, Math.max(natural, vh * 0.82)))
        : Math.min(natural, vh - 2 * m - 8);
      let x, y;
      if (edge === "bottom") { x = narrow ? m : (vw - w) / 2; y = vh - h - m; }
      else if (edge === "top") { x = narrow ? m : (vw - w) / 2; y = m; }
      else if (edge === "left") { x = m; y = (vh - h) / 2; }
      else { x = vw - w - m; y = (vh - h) / 2; }
      return { x: clamp(x, 6, Math.max(6, vw - w - 6)), y: clamp(y, 6, Math.max(6, vh - h - 6)), w, h };
    }

    function settle(t) {
      nav.style.width = t.w + "px";
      nav.style.height = t.h + "px";
      nav.style.setProperty("--dx", t.x + "px");
      nav.style.setProperty("--dy", t.y + "px");
    }
    function cancelAnim() { if (anim) { try { anim.cancel(); } catch (_) {} anim = null; } }

    // On wide screens the expanded card docks beside the content (side by side);
    // the page gets a gutter on that edge. On phones it overlays instead.
    function dockLane(e, w) {
      if (innerWidth > 900 && (e === "left" || e === "right")) {
        document.body.style.setProperty("--lrdl-lane", w + "px");
        document.body.dataset.lrdlLane = e;
      } else {
        clearLane();
      }
    }
    function clearLane() {
      document.body.style.removeProperty("--lrdl-lane");
      delete document.body.dataset.lrdlLane;
    }

    function open() {
      if (expanded) return;
      expanded = true;
      const from = nav.getBoundingClientRect();
      const fromBG = getComputedStyle(nav).backgroundColor;
      nav.classList.add("is-expanded");
      panel.hidden = false;
      const to = cardTarget();
      dockLane(edge, to.w);
      const toBG = getComputedStyle(nav).backgroundColor;
      gear.setAttribute("aria-expanded", "true");
      cancelAnim();
      if (DS.motionOff()) {
        settle(to); nav.classList.add("is-settled");
      } else {
        nav.classList.add("is-animating");
        anim = nav.animate([
          { width: from.width + "px", height: from.height + "px", transform: `translate3d(${from.left}px, ${from.top}px, 0)`, borderRadius: "34px", backgroundColor: fromBG },
          { width: to.w + "px", height: to.h + "px", transform: `translate3d(${to.x}px, ${to.y}px, 0)`, borderRadius: "22px", backgroundColor: toBG },
        ], { duration: 460, easing: "cubic-bezier(0.22, 1.04, 0.3, 1)", fill: "both" });
        anim.onfinish = () => { cancelAnim(); settle(to); nav.classList.add("is-settled"); };
      }
      trap.activate();
      DS.haptic(6);
    }

    function close() {
      if (!expanded) return;
      gear.setAttribute("aria-expanded", "false");
      const from = nav.getBoundingClientRect();
      nav.classList.add("no-anim");
      nav.classList.remove("is-expanded", "is-settled", "is-animating");
      nav.style.width = ""; nav.style.height = "";
      const bw = nav.offsetWidth, bh = nav.offsetHeight;
      const to = barTarget(bw, bh);
      nav.classList.add("is-expanded");
      nav.style.width = from.width + "px"; nav.style.height = from.height + "px";
      panel.hidden = false;
      nav.classList.remove("no-anim");
      cancelAnim();
      const finish = () => {
        cancelAnim();
        nav.classList.remove("is-expanded", "is-settled", "is-animating");
        panel.hidden = true;
        nav.style.width = ""; nav.style.height = "";
        nav.style.setProperty("--dx", to.x + "px");
        nav.style.setProperty("--dy", to.y + "px");
        expanded = false;
        clearLane();
        trap.deactivate();
      };
      if (DS.motionOff()) { finish(); return; }
      anim = nav.animate([
        { width: from.width + "px", height: from.height + "px", transform: `translate3d(${from.left}px, ${from.top}px, 0)`, borderRadius: "22px" },
        { width: to.w + "px", height: to.h + "px", transform: `translate3d(${to.x}px, ${to.y}px, 0)`, borderRadius: "34px" },
      ], { duration: 400, easing: "cubic-bezier(0.45, 0, 0.55, 1)", fill: "both" });
      anim.onfinish = finish;
    }

    const toggle = () => (expanded ? close() : open());

    function reflect() {
      const p = P.all();
      panel.querySelectorAll("[data-theme-choice]").forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.themeChoice === p.theme)));
      panel.querySelectorAll("[data-edge-choice]").forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.edgeChoice === edge)));
      const m = panel.querySelector("#lrdl-motion"); if (m) m.checked = p.motion === "1";
      const c = panel.querySelector("#lrdl-contrast"); if (c) c.checked = p.contrast === "1";
      const iv = panel.querySelector("#lrdl-invert"); if (iv) iv.checked = p.invert === "1";
      const h = panel.querySelector("#lrdl-haptics"); if (h) h.checked = p.haptics !== "0";
    }

    function setEdge(e) {
      edge = e;
      nav.dataset.edge = e;
      document.body.dataset.edge = e;
      document.documentElement.dataset.edge = e;
      P.set("edge", e);
      if (expanded) { const t = cardTarget(); settle(t); dockLane(e, t.w); } else { clearLane(); placeBar(false); }
      reflect();
      DS.haptic(8);
    }

    gear.addEventListener("click", (e) => { e.stopPropagation(); toggle(); });
    closeBtn.addEventListener("click", close);
    document.addEventListener("click", (e) => { if (expanded && !nav.contains(e.target)) close(); }, true);
    addEventListener("resize", () => { if (expanded) { const t = cardTarget(); settle(t); dockLane(edge, t.w); } else placeBar(false); });

    /* drag the collapsed bar to any edge (nearest edge on release) */
    let dragState = null;
    let suppressClick = false;
    nav.addEventListener("pointerdown", (e) => {
      if (expanded || e.button !== 0) return;
      const r = nav.getBoundingClientRect();
      dragState = { id: e.pointerId, sx: e.clientX, sy: e.clientY, ox: r.left, oy: r.top, w: r.width, h: r.height, moved: false };
    });
    document.addEventListener("pointermove", (e) => {
      if (!dragState || e.pointerId !== dragState.id || expanded) return;
      const dx = e.clientX - dragState.sx, dy = e.clientY - dragState.sy;
      if (!dragState.moved && Math.hypot(dx, dy) > 8) {
        dragState.moved = true;
        nav.classList.add("is-dragging");
        try { nav.setPointerCapture(e.pointerId); } catch (_) {}
        DS.haptic(8);
      }
      if (!dragState.moved) return;
      const x = clamp(dragState.ox + dx, 6, innerWidth - dragState.w - 6);
      const y = clamp(dragState.oy + dy, 6, innerHeight - dragState.h - 6);
      nav.style.setProperty("--dx", x + "px");
      nav.style.setProperty("--dy", y + "px");
    });
    const endDrag = (e) => {
      if (!dragState || (e && e.pointerId !== dragState.id)) return;
      const moved = dragState.moved;
      dragState = null;
      nav.classList.remove("is-dragging");
      if (!moved) return;
      suppressClick = true;
      setTimeout(() => { suppressClick = false; }, 220);
      const r = nav.getBoundingClientRect();
      const dist = { bottom: innerHeight - r.bottom, top: r.top, left: r.left, right: innerWidth - r.right };
      const nearest = Object.keys(dist).sort((a, b) => dist[a] - dist[b])[0];
      setEdge(nearest);
      DS.haptic(12);
    };
    document.addEventListener("pointerup", endDrag);
    document.addEventListener("pointercancel", () => { dragState = null; nav.classList.remove("is-dragging"); });
    nav.addEventListener("click", (e) => { if (suppressClick) { e.stopPropagation(); e.preventDefault(); suppressClick = false; } }, true);

    panel.addEventListener("click", (e) => {
      const t = e.target.closest("[data-theme-choice]");
      if (t) { P.set("theme", t.dataset.themeChoice); reflect(); DS.haptic(6); onSettingsChange("theme"); return; }
      const d = e.target.closest("[data-edge-choice]");
      if (d) { setEdge(d.dataset.edgeChoice); onSettingsChange("edge"); }
    });
    [["lrdl-motion", "motion"], ["lrdl-contrast", "contrast"], ["lrdl-invert", "invert"], ["lrdl-haptics", "haptics"]].forEach(([id, key]) => {
      const el = panel.querySelector("#" + id);
      if (el) el.addEventListener("change", (e) => { P.set(key, e.target.checked ? "1" : "0"); DS.haptic(8); onSettingsChange(key); });
    });
    appSettings.forEach((s) => {
      const el = panel.querySelector("#lrdl-app-" + CSS.escape(s.id));
      if (el) el.addEventListener("change", (e) => { if (s.onChange) s.onChange(e.target.checked); DS.haptic(8); });
    });

    requestAnimationFrame(() => { nav.classList.add("is-ready"); placeBar(true); reflect(); const a0 = nav.querySelector('.dock-link[aria-current]') || nav.querySelector('.dock-link'); if (a0) moveHighlight(a0, true); });

    return { el: nav, open, close, toggle, setEdge, refresh: reflect };
  };

  window.DS = DS;
  window.UI = UI;
})();
