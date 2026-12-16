/* Lord Reset design language — UI toolkit + runtime.
   One factory, four controls, two atoms, and the shared feedback runtime.
   Exposes window.DS (runtime) and window.UI (factory + control runtime).
   No build step, no dependencies, strict-CSP safe. */
(() => {
  "use strict";

  // `html.js` switches the no-JS fallback off: without it, `.rise` elements
  // would sit at `transform: none` forever — killing the reveal AND every
  // hover lift on cards (that rule outranks `.sticker:hover`).
  document.documentElement.classList.add("js");

  const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const esc = (v) => String(v ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const clamp = (n, a, b) => Math.max(a, Math.min(b, n));
  const $ = (s, r = document) => r.querySelector(s);
  // pages may load this before <body> exists (just1 does) — never assume it
  const bodyOrRoot = () => document.body || document.documentElement;
  const actAttr = (act, name) =>
    `${act ? ` data-act="${esc(act)}"` : ""}${name ? ` data-name="${esc(name)}"` : ""}`;

  const UI = { esc, clamp };

  /* ── 1. button: every clickable that is not a line ──────────────────── */
  UI.button = ({ label, act, name = "", tone = "ink", size = "md", type = "button", cls = "", id = "" }) =>
    `<button class="btn btn-${tone} btn-${size} ${cls}" data-lrdl type="${type}"${id ? ` id="${id}"` : ""}${actAttr(act, name)}>${label}</button>`;

  /* ── 2. row: the only stacked line ──────────────────────────────────── */
  UI.row = ({ lead = "", label = "", sub = "", body = "", trail = "", icon = "", act, name = "", cls = "", glyph = false, glyphKey = "theme" }) => {
    const text = body || `<b class="row-label">${label}</b>${sub ? `<small class="row-sub">${sub}</small>` : ""}`;
    const inner = `${lead ? `<span class="row-lead">${lead}</span>` : ""}<span class="row-text">${text}</span>${trail ? `<span class="row-trail">${trail}</span>` : ""}${icon ? `<i class="row-glyph"${glyph ? ` data-${glyphKey}-glyph` : ""}>${esc(icon)}</i>` : ""}`;
    const attrs = `class="row ${cls}" data-lrdl${actAttr(act, name)}`;
    return act
      ? `<button type="button" ${attrs}>${inner}</button>`
      : `<div ${attrs}>${inner}</div>`;
  };

  /* ── 3. panel: the only card ────────────────────────────────────────── */
  UI.panel = ({ title = "", kicker = "", actions = "", body = "", cls = "", id = "" }) => {
    const head = (title || kicker || actions)
      ? `<div class="panel-head">${kicker ? `<span class="kicker">${kicker}</span>` : ""}${title ? `<h2 class="panel-title">${title}</h2>` : ""}${actions ? `<span class="panel-actions">${actions}</span>` : ""}</div>`
      : "";
    return `<section class="panel ${cls}" data-lrdl${id ? ` id="${id}"` : ""}>${head}${body}</section>`;
  };

  /* ── stat: a big number over a label ────────────────────────────────── */
  UI.stat = ({ label, value = 0, id, tone = "mint" }) =>
    `<div class="stat stat-${tone}" data-lrdl><b id="${id}">${value}</b><span>${esc(label)}</span></div>`;

  /* ── controls ───────────────────────────────────────────────────────── */
  let fieldSeq = 0;
  UI.field = ({ id = "", label = "", name = "", type = "text", value = "", placeholder = "", hint = "", required = false, cls = "" } = {}) => {
    const fid = id || "lrdl-field-" + (++fieldSeq);
    return `<label class="field ${cls}" for="${esc(fid)}" data-lrdl>
      ${label ? `<span class="field-label">${esc(label)}</span>` : ""}
      <input id="${esc(fid)}" type="${esc(type)}"${name ? ` name="${esc(name)}"` : ""}${value ? ` value="${esc(value)}"` : ""}${placeholder ? ` placeholder="${esc(placeholder)}"` : ""}${required ? " required" : ""}>
      ${hint ? `<span class="field-hint">${esc(hint)}</span>` : ""}
    </label>`;
  };

  UI.select = ({ id, inputId, name, options, value }) => {
    const cur = options.find((o) => o.id === value) || options[0];
    return `<div class="select" data-select data-lrdl id="${id}">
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

  // Two variants, one component:
  //   fixed   — the value snaps to the labelled stops (and the ticks pick them)
  //   dynamic — continuous, the bubble is the live number
  UI.slider = ({ id, inputId, name, min = 1, max = 5, value = 1, label = "difficulty", steps = [], cls = "", variant = "" }) => {
    const mode = variant || (steps.length > 1 ? "fixed" : "dynamic");
    const cur = steps.find((s) => s.value === value) || { value, label: String(value), hint: "" };
    const p = (value - min) / (max - min);
    const ticks = mode === "fixed"
      ? steps.map((s) => `<button type="button" class="${s.value === value ? "on" : ""}" data-slider-step="${s.value}" data-label="${esc(s.label)}" data-hint="${esc(s.hint || "")}">${esc(s.label)}</button>`).join("")
      : `<span class="slider-end">${min}</span><span class="slider-end">${max}</span>`;
    return `<div class="slider-field ${cls} ${mode}" data-slider data-${mode} data-lrdl id="${id}" data-min="${min}" data-max="${max}">
      <div class="field-head"><span class="field-label">${esc(label)}</span></div>
      <div class="slider-track" data-slider-track style="--pn:${p}" tabindex="0" role="slider" aria-valuemin="${min}" aria-valuemax="${max}" aria-valuenow="${value}" aria-label="${esc(label)}">
        <span class="slider-fill" data-slider-fill></span>
        <span class="slider-thumb" data-slider-thumb><span class="slider-bubble" data-slider-bubble>${esc(cur.label)}</span></span>
      </div>
      <div class="slider-ticks">${ticks}</div>
      <p class="slider-hint" data-slider-hint>${esc(cur.hint || "")}</p>
      <input type="hidden" id="${inputId}" name="${name}" value="${value}">
    </div>`;
  };

  // the fold — an animated disclosure without <details>
  UI.fold = ({ id, title, body, cls = "", open = false }) => `
    <div class="disc ${cls} ${open ? "open" : ""}" data-disc data-lrdl id="${id}">
      <button type="button" class="row disc-head" data-disc-head aria-expanded="${open}"><span class="row-text"><b class="row-label">${title}</b></span><i class="row-glyph">+</i></button>
      <div class="disc-body"><div class="disc-inner">${body}</div></div>
    </div>`;
  UI.disclosure = UI.fold; // old name, same component

  UI.segmented = ({ kind, options, value }) => `
    <div class="seg seg-${esc(kind)}" data-lrdl role="radiogroup" aria-label="${esc(kind)}">
      ${options.map((o) => `<button class="seg-btn ${o.id === value ? "on" : ""}" type="button" data-${esc(kind)}="${esc(o.id)}" data-seg-id="${esc(o.id)}" role="radio" aria-checked="${o.id === value}" tabindex="${o.id === value ? "0" : "-1"}"><b>${esc(o.label)}</b>${o.sub ? `<i>${esc(o.sub)}</i>` : ""}</button>`).join("")}
    </div>`;

  /* ── atoms ──────────────────────────────────────────────────────────── */
  UI.tag = (text, cls = "") => `<span class="tag ${cls}" data-lrdl>${esc(text)}</span>`;

  UI.avatar = (name, size = "") => {
    let hue = 0;
    for (const ch of name || "?") hue = (hue * 31 + ch.charCodeAt(0)) || 0;
    return `<span class="avatar c${Math.abs(hue) % 4} ${size}" data-lrdl>${esc((name || "?").slice(0, 1).toUpperCase())}</span>`;
  };

  // Base for any new component. Emits a root carrying `data-lrdl`, so it
  // automatically dodges the dock, gets the shared focus/contrast/reduced-motion
  // styling, and — when it uses a standard interactive class — haptics. New
  // components are just `UI.component("div", { cls: "thing", html })`.
  UI.component = (tag, { cls = "", attrs = "", html = "" } = {}) =>
    `<${tag} class="${cls}" data-lrdl${attrs ? " " + attrs : ""}>${html}</${tag}>`;

  /* ── layout + page sections (place these on a page) ─────────────────── */
  // A group is one subheading inside a section; a demo is one component under
  // that subheading. Together with the section's h2 they form the page's
  // heading → subheading → sub-subheading tree that the dock navigates.
  UI.group = ({ id = "", title = "", lead = "", meta = "", body = "", cls = "" }) => `
    <section class="group ${cls}"${id ? ` aria-labelledby="${esc(id)}"` : ""}>
      ${title ? `<header class="group-head"><span class="group-no" aria-hidden="true"></span><h3 class="h3 group-title"${id ? ` id="${esc(id)}"` : ""}>${title}</h3><span class="group-rule" aria-hidden="true"></span>${meta ? `<span class="group-meta">${esc(meta)}</span>` : ""}</header>` : ""}
      ${lead ? `<p class="group-lead">${lead}</p>` : ""}
      ${body}
    </section>`;

  UI.demo = ({ id = "", title = "", body = "", cls = "" }) => `
    <div class="demo ${cls}">
      ${title ? `<div class="demo-head"><span class="demo-no" aria-hidden="true"></span><h4 class="h4 demo-title"${id ? ` id="${esc(id)}"` : ""}>${title}</h4></div>` : ""}
      ${body}
    </div>`;

  UI.section = ({ id = "", index = "", kicker = "", title = "", lead = "", note = "", action = "", body = "", cls = "", head = true, nav = "", icon = "", heading = "h2" }) => {
    const headHTML = head && (kicker || title || note || action)
      ? UI.sectionHead({ index, kicker, title, lead, note, action, heading })
      : "";
    const label = nav || (title ? String(title).replace(/<[^>]+>/g, "").trim() : "");
    const attrs = `${id ? ` id="${id}"` : ""}${label ? ` data-nav="${esc(label)}"` : ""}${icon ? ` data-icon="${esc(icon)}"` : ""}`;
    return `<section class="section ${cls}"${attrs}><div class="wrap">${headHTML}${body}</div></section>`;
  };

  UI.marquee = (words = [], cls = "") => {
    const set = words.map((w) => `<span>${esc(w)}</span>`).join("");
    // two identical sets: the -50% loop lands exactly on the seam, and the
    // word styling (odd/even) restarts with each set
    return `<div class="marquee ${cls}" aria-hidden="true"><div class="marquee-track">` +
      `<div class="mq-set">${set}</div><div class="mq-set">${set}</div></div></div>`;
  };

  // One card, three variants: a surface panel, a tilted work sticker, a sun callout.
  UI.card = ({ variant = "surface", kicker = "", title = "", body = "", actions = "", links = [], num = "", cls = "", id = "" }) => {
    if (variant === "work") {
      return `<article class="sticker rise ${cls}" data-lrdl${id ? ` id="${id}"` : ""}>${num ? `<span class="num">${esc(num)}</span>` : ""}${title ? `<h3 class="h3">${title}</h3>` : ""}${body ? `<p>${body}</p>` : ""}${links.length ? `<div class="links">${links.map((l) => `<a class="pill" href="${esc(l.href)}"${l.external ? ' target="_blank" rel="noopener"' : ""}>${esc(l.label)}</a>`).join("")}</div>` : ""}</article>`;
    }
    if (variant === "sun") return `<div class="callout ${cls}" data-lrdl${id ? ` id="${id}"` : ""}>${body}</div>`;
    return UI.panel({ title, kicker, actions, body, cls, id });
  };

  UI.checkbox = ({ id = "", name = "", label = "", hint = "", checked = false, cls = "" }) => `
    <label class="check ${cls}" data-lrdl>
      <input type="checkbox"${id ? ` id="${id}"` : ""}${name ? ` name="${name}"` : ""}${checked ? " checked" : ""}>
      <span class="check-box" aria-hidden="true"></span>
      <span class="check-text"><b>${esc(label)}</b>${hint ? `<small>${esc(hint)}</small>` : ""}</span>
    </label>`;

  UI.switch = ({ id = "", name = "", label = "", hint = "", checked = false, cls = "", setting = "" }) => `
    <label class="switch ${cls}" data-lrdl${setting ? ` data-setting="${esc(setting)}"` : ""}>
      <span class="switch-text"><b>${esc(label)}</b>${hint ? `<small>${esc(hint)}</small>` : ""}</span>
      <input type="checkbox" role="switch"${id ? ` id="${id}"` : ""}${name ? ` name="${name}"` : ""}${checked ? " checked" : ""}>
      <span class="switch-track" aria-hidden="true"></span>
    </label>`;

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
    let v = clamp(Math.round(value), min, max);
    if (el.hasAttribute("data-fixed")) {
      const stops = [...el.querySelectorAll("[data-slider-step]")].map((b) => Number(b.dataset.sliderStep));
      if (stops.length) v = stops.reduce((a, b) => (Math.abs(b - value) < Math.abs(a - value) ? b : a), stops[0]);
    }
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
    const inHand = el.classList.contains("is-dragging");
    if (bub) {
      bub.textContent = label;
      bub.classList.toggle("at-min", p < 0.08);
      bub.classList.toggle("at-max", p > 0.92);
      // restarting the pop forces a layout; while dragging it is off anyway
      if (!inHand) {
        bub.classList.remove("pop");
        void bub.offsetWidth;
        bub.classList.add("pop");
      }
    }
    if (h && h.textContent !== hint) {
      h.textContent = hint;
      if (!inHand) {
        h.classList.remove("swap");
        void h.offsetWidth;
        h.classList.add("swap");
      }
    }
    el.querySelectorAll("[data-slider-step]").forEach((b) => b.classList.toggle("on", Number(b.dataset.sliderStep) === v));
    const changed = Number(input.value) !== v;
    input.value = v;
    if (fire) {
      if (changed) DS.haptic(6);
      input.dispatchEvent(new Event("input", { bubbles: true }));
      input.dispatchEvent(new Event("change", { bubbles: true }));
    }
  }

  // one value update per animation frame: a pointer can fire 200+ moves a
  // second, and each update writes styles and dispatches input/change
  let sliderPoint = null, sliderRaf = 0;
  function flushSliderPoint() {
    sliderRaf = 0;
    if (!sliderPoint) return;
    const { track, clientX } = sliderPoint;
    sliderPoint = null;
    const el = track.closest("[data-slider]");
    const { min, max } = sliderState(el);
    const r = track.getBoundingClientRect();
    const p = clamp((clientX - r.left) / r.width, 0, 1);
    setSlider(el, min + p * (max - min));
  }
  function sliderFromPointer(track, clientX) {
    sliderPoint = { track, clientX };
    if (!sliderRaf) sliderRaf = requestAnimationFrame(flushSliderPoint);
  }

  // A tap and a drag are different gestures. A tap sets the value while the
  // thumb/fill still have their spring, so it glides to the point; once the
  // pointer actually travels, the field switches to dragging and the left edge
  // tracks the finger frame for frame (the thumb lifts instead of lagging).
  let sliderTouch = null;
  const endSliderDrag = () => {
    // land on the last pointer position even if its frame has not run
    if (sliderPoint) { cancelAnimationFrame(sliderRaf); sliderRaf = 0; flushSliderPoint(); }
    if (!sliderTouch) return;
    const field = sliderTouch.track.closest("[data-slider]");
    if (field) {
      const was = sliderTouch.moved;
      field.classList.remove("is-dragging", "is-pressing");
      if (was) {
        const b = field.querySelector("[data-slider-bubble]");
        if (b) { b.classList.remove("pop"); void b.offsetWidth; b.classList.add("pop"); }
      }
    }
    sliderTouch = null;
  };
  document.addEventListener("pointerdown", (ev) => {
    const track = ev.target.closest("[data-slider-track]");
    if (!track) return;
    const field = track.closest("[data-slider]");
    sliderTouch = { track, id: ev.pointerId, x0: ev.clientX, y0: ev.clientY, moved: false };
    if (field) field.classList.add("is-pressing");
    try { track.setPointerCapture(ev.pointerId); } catch (e) { /* noop */ }
    sliderFromPointer(track, ev.clientX);
    ev.preventDefault();
  });
  document.addEventListener("pointermove", (ev) => {
    if (!sliderTouch || ev.pointerId !== sliderTouch.id) return;
    const t = sliderTouch;
    if (!t.moved && Math.hypot(ev.clientX - t.x0, ev.clientY - t.y0) > 4) {
      t.moved = true;
      const field = t.track.closest("[data-slider]");
      if (field) { field.classList.remove("is-pressing"); field.classList.add("is-dragging"); }
    }
    if (t.moved) sliderFromPointer(t.track, ev.clientX);
  });
  document.addEventListener("pointerup", endSliderDrag);
  document.addEventListener("pointercancel", endSliderDrag);

  document.addEventListener("keydown", (ev) => {
    if (!ev.target || typeof ev.target.closest !== "function") return;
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
  // A card with a glass backdrop-filter is its own stacking context, so an
  // open menu would paint under the next card. Lift the owning card while open.
  function selectHost(el) { return el.closest(".panel, .card, .disc"); }

  function closeSelect(el) {
    el.classList.remove("open");
    const btn = el.querySelector("[data-select-btn]");
    if (btn) btn.setAttribute("aria-expanded", "false");
    const host = selectHost(el);
    if (host) host.classList.remove("is-front");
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

  /* ── segmented: click + arrow keys pick one option ──────────────────── */
  function chooseSeg(btn) {
    const root = btn.closest(".seg");
    if (!root) return;
    root.querySelectorAll(".seg-btn").forEach((b) => {
      const on = b === btn;
      b.classList.toggle("on", on);
      b.setAttribute("aria-checked", String(on));
      b.tabIndex = on ? 0 : -1;
    });
    btn.classList.remove("pop");
    void btn.offsetWidth;
    btn.classList.add("pop");
    root.dispatchEvent(new CustomEvent("segchange", { bubbles: true, detail: { id: btn.dataset.segId } }));
    root.dispatchEvent(new Event("change", { bubbles: true }));
  }
  document.addEventListener("click", (ev) => {
    const b = ev.target.closest(".seg .seg-btn");
    if (b) chooseSeg(b);
  });
  document.addEventListener("keydown", (ev) => {
    if (!ev.target || typeof ev.target.closest !== "function") return;
    const b = ev.target.closest(".seg .seg-btn");
    if (!b) return;
    const k = ev.key;
    if (!["ArrowRight", "ArrowDown", "ArrowLeft", "ArrowUp", "Home", "End"].includes(k)) return;
    ev.preventDefault();
    const list = [...b.closest(".seg").querySelectorAll(".seg-btn")];
    let i = list.indexOf(b);
    if (k === "Home") i = 0;
    else if (k === "End") i = list.length - 1;
    else if (k === "ArrowRight" || k === "ArrowDown") i = (i + 1) % list.length;
    else i = (i - 1 + list.length) % list.length;
    list[i].focus();
    chooseSeg(list[i]);
  });

  document.addEventListener("click", (ev) => {
    const btn = ev.target.closest("[data-select-btn]");
    if (btn) {
      const el = btn.closest("[data-select]");
      const open = !el.classList.contains("open");
      document.querySelectorAll("[data-select].open").forEach(closeSelect);
      el.classList.toggle("open", open);
      btn.setAttribute("aria-expanded", open);
      const host = selectHost(el);
      if (host) host.classList.toggle("is-front", open);
      if (open) {
        const menu = el.querySelector(".select-menu");
        if (menu) DS.overshoot(menu);
      }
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

  /* ── fold runtime ───────────────────────────────────────────────────── */
  function toggleDisc(el, open) {
    if (!el) return;
    const body = el.querySelector(".disc-body");
    const head = el.querySelector("[data-disc-head]");
    const next = open === undefined ? !el.classList.contains("open") : open;
    if (next) DS.overshoot(el);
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

  /* one motion source for CSS and JS: the dock's Web Animations read the same
     curve and durations the stylesheet uses, so nothing has a private spring */
  DS.motion = (() => {
    const cs = getComputedStyle(document.documentElement);
    const get = (n, f) => (cs.getPropertyValue(n) || "").trim() || f;
    const ms = (n, f) => Math.round((parseFloat(get(n, "")) || parseFloat(f)) * 1000);
    return {
      bounce: get("--bounce", "cubic-bezier(0.32,1.4,0.62,1)"),
      soft: get("--bounce-soft", "cubic-bezier(0.26,1.08,0.38,1)"),
      dur: ms("--bounce-dur", "0.32s"),
      durSlow: ms("--bounce-dur-slow", "0.4s"),
      dodge: ms("--dodge-dur", "0.42s"),
    };
  })();

  // the app's own Reduce motion switch is the control; an OS preference alone
  // must not silently kill the dock/card animations the user is asking for
  DS.motionOff = () => document.documentElement.classList.contains("no-motion");

  /* ── haptics: tiny taps, super-mild bounces, a fast-scroll ticker ─────
     Opt-out in Settings → Haptics. Desktop ignores vibrate() silently. */
  let hapticsOn = "vibrate" in navigator;
  let lastHaptic = 0;
  DS.haptic = (pattern, minGap = 0) => {
    if (!hapticsOn || !("vibrate" in navigator)) return false;
    const now = performance.now();
    if (minGap && now - lastHaptic < minGap) return false;
    lastHaptic = now;
    const p = (Array.isArray(pattern) ? pattern : [pattern == null ? 6 : pattern])
      .map((n) => Math.max(1, Math.min(14, Math.round(n))));
    try { navigator.vibrate(p); return true; } catch (_) { return false; }
  };
  DS.setHaptics = (on) => { hapticsOn = !!on; };
  DS.hapticsOn = () => hapticsOn;

  /* ── toasts ─────────────────────────────────────────────────────────
     One card per message: a tone icon, a title + line, an optional action, a
     close and a life bar. The stack lives in the content area, dodges the dock
     and the side lane, and closes the gap by unfolding a grid row. Tone names
     from the site's palette (mint, sun, rust, sky) are accepted alongside
     ok / warn / bad / info. */
  const MAX_TOASTS = 4;
  const TONE = { ok: "ok", good: "ok", success: "ok", mint: "ok",
    warn: "warn", warning: "warn", sun: "warn",
    bad: "bad", error: "bad", danger: "bad", rust: "bad",
    info: "info", sky: "info", neutral: "" };
  const ICON = {
    ok: '<path d="M5.5 12.6l4.1 4.1L18.8 7.4"/>',
    warn: '<path d="M12 6.2v7.2"/><circle cx="12" cy="17.6" r="1.35" fill="currentColor" stroke="none"/>',
    bad: '<path d="M7.2 7.2l9.6 9.6M16.8 7.2l-9.6 9.6"/>',
    info: '<circle cx="12" cy="12" r="8.4"/><path d="M12 11.2v5.1"/><circle cx="12" cy="8" r="1.2" fill="currentColor" stroke="none"/>',
    "": '<circle cx="12" cy="12" r="2.1" fill="currentColor" stroke="none"/>',
  };
  const toneOf = (t) => (t == null ? "" : TONE[String(t).toLowerCase()] ?? "");
  const iconSvg = (tone) => `<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round">${ICON[tone]}</svg>`;
  let toastSeq = 0;

  function toastHost() {
    let host = document.getElementById("lrdl-toasts");
    if (!host) {
      host = document.createElement("div");
      host.id = "lrdl-toasts";
      host.className = "lrdl-toasts";
      host.setAttribute("role", "region");
      host.setAttribute("aria-label", "Notifications");
      host.setAttribute("aria-live", "polite");
      host.setAttribute("aria-relevant", "additions");
      bodyOrRoot().appendChild(host);
    }
    // a page that still ships its own #toast keeps it, but we drive the stack
    const legacy = document.getElementById("toast");
    if (legacy) { legacy.hidden = true; legacy.classList.remove("show"); }
    return host;
  }

  function dismissToast(el, dir) {
    if (!el || el._gone) return;
    el._gone = true;
    clearTimeout(el._t);
    el._t = null;
    if (DS.motionOff()) { el.remove(); return; }
    const inner = el.firstElementChild;
    if (inner && dir) inner.style.setProperty("--toast-exit-x", (dir * 64) + "px");
    el.classList.add("is-out");
    setTimeout(() => el.classList.add("collapsing"), 110);
    setTimeout(() => el.remove(), 480);
  }
  DS.dismissToasts = () => document.querySelectorAll(".lrdl-toast").forEach((t) => dismissToast(t));

  function armToast(el, life) {
    el._life = life;
    el._left = life;
    el._start = Date.now();
    clearTimeout(el._t);
    el._t = setTimeout(() => dismissToast(el), life);
  }
  function pauseToast(el) {
    if (!el || el._gone) return;
    el.classList.add("paused");
    if (!el._t) return;
    clearTimeout(el._t);
    el._t = null;
    el._left = Math.max(0, el._left - (Date.now() - el._start));
  }
  function resumeToast(el) {
    if (!el || el._gone) return;
    el.classList.remove("paused");
    if (el._t || !el._life) return;
    el._start = Date.now();
    el._t = setTimeout(() => dismissToast(el), Math.max(500, el._left));
  }

  // DS.toast("Saved.") · DS.toast({ text, title, tone, ms, action })
  // tone: ok | warn | bad | info (or mint | sun | rust | sky)
  DS.toast = (msg, ms) => {
    const o = msg && typeof msg === "object" ? msg : { text: msg };
    const text = o.text != null ? String(o.text) : (o.msg != null ? String(o.msg) : "");
    const title = o.title ? String(o.title) : "";
    if (!text && !title) return null;          // never an empty card
    const tone = toneOf(o.tone ?? o.kind);
    const life = o.ms != null ? Number(o.ms) : (ms != null ? Number(ms) : (tone === "bad" ? 6000 : 3600));
    const host = toastHost();

    const live = [...host.querySelectorAll(".lrdl-toast")].filter((t) => !t._gone);
    if (live.length >= MAX_TOASTS) dismissToast(live[0]);

    const el = document.createElement("div");
    el.className = "lrdl-toast" + (tone ? " tone-" + tone : "");
    el.id = "lrdl-toast-" + (++toastSeq);
    el.setAttribute("role", "status");
    el.setAttribute("aria-live", "polite");

    const inner = document.createElement("div");
    inner.className = "toast-inner";
    inner.innerHTML =
      `<span class="toast-badge" aria-hidden="true">${iconSvg(tone)}</span>` +
      `<div class="toast-body">` +
        (title ? `<b class="toast-title">${esc(title)}</b>` : "") +
        (text ? `<span class="toast-text">${esc(text)}</span>` : "") +
      `</div>` +
      (o.action ? `<button class="toast-act" type="button">${esc(o.action.label || "Undo")}</button>` : "") +
      `<button class="toast-close" type="button" aria-label="Dismiss">` +
        `<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><path d="M7 7l10 10M17 7L7 17"/></svg>` +
      `</button>` +
      (life > 0 ? `<span class="toast-life" aria-hidden="true"></span>` : "");
    el.appendChild(inner);

    const act = inner.querySelector(".toast-act");
    if (act) act.addEventListener("click", (e) => {
      e.stopPropagation();
      try { o.action.onClick && o.action.onClick(el); } catch (_) {}
      dismissToast(el);
    });
    inner.querySelector(".toast-close").addEventListener("click", (e) => {
      e.stopPropagation();
      dismissToast(el);
    });

    // reading time shouldn't run out while it is being read or dragged
    el.addEventListener("pointerenter", () => pauseToast(el));
    el.addEventListener("pointerleave", () => { if (!el._drag) resumeToast(el); });
    el.addEventListener("focusin", () => pauseToast(el));
    el.addEventListener("focusout", (e) => { if (!el.contains(e.relatedTarget)) resumeToast(el); });

    // swipe sideways to throw it away
    let sx = 0, dx = 0;
    el.addEventListener("pointerdown", (e) => {
      if (e.button !== 0 || e.target.closest("button, a")) return;
      el._drag = true;
      sx = e.clientX;
      dx = 0;
      inner.classList.add("swiping");
      pauseToast(el);
      try { inner.setPointerCapture(e.pointerId); } catch (_) {}
    });
    const move = (e) => {
      if (!el._drag) return;
      dx = e.clientX - sx;
      inner.style.transform = `translateX(${dx}px)`;
      inner.style.opacity = String(Math.max(0.25, 1 - Math.abs(dx) / 240));
    };
    const release = () => {
      if (!el._drag) return;
      el._drag = false;
      inner.classList.remove("swiping");
      inner.style.removeProperty("transform");
      inner.style.removeProperty("opacity");
      if (Math.abs(dx) > 64) dismissToast(el, dx > 0 ? 1 : -1);
      else resumeToast(el);
    };
    el.addEventListener("pointermove", move);
    el.addEventListener("pointerup", release);
    el.addEventListener("pointercancel", release);

    if (life > 0) el.style.setProperty("--toast-life", life + "ms");

    host.appendChild(el);
    if (DS.motionOff()) {
      el.classList.add("no-anim");
    } else {
      // start folded, then unfold on the next frame (no height measurement)
      el.classList.add("collapsing", "is-out");
      void el.offsetHeight;
      requestAnimationFrame(() => el.classList.remove("collapsing", "is-out"));
    }
    if (life > 0) armToast(el, life);
    return el;
  };

  // Universal overshoot: every expand/collapse ends with the same tiny bounce.
  // A WAAPI animation on the independent `scale` property, so it composes with
  // any transform/animation the component already has.
  // ── overlay history ────────────────────────────────────────────────
  // Every floating window owns exactly one history entry: Back closes the
  // window instead of leaving the page, and closing by hand hands that entry
  // back. The stack keeps nested windows ordered, so one Back closes the
  // newest one only.
  const layers = [];
  let swallowPop = 0, keepHash = "";
  function flushHash() {
    if (!keepHash) return;
    try { history.replaceState(history.state, "", keepHash); } catch (_) {}
    keepHash = "";
  }
  const overlay = {
    push(id, close) {
      if (layers.some((l) => l.id === id)) return;
      layers.push({ id, close });
      try { history.pushState({ lrdlLayer: id }, ""); } catch (_) {}
    },
    drop(id) {
      const i = layers.findIndex((l) => l.id === id);
      if (i < 0 || i !== layers.length - 1) return false;
      layers.pop();
      swallowPop++;
      try { history.back(); } catch (_) { swallowPop--; flushHash(); }
      return true;
    },
    setHash(hash) {
      if (swallowPop > 0) { keepHash = hash || ""; return; }
      try { history.replaceState(history.state, "", hash || ""); } catch (_) {}
    },
    open(id) { return layers.some((l) => l.id === id); },
  };
  window.addEventListener("popstate", () => {
    if (swallowPop > 0) { swallowPop--; flushHash(); return; }
    const top = layers.pop();
    if (top) top.close();
  });
  // a reload restores our entry: drop the marker, never a layer we can't see
  window.addEventListener("load", () => {
    try {
      if (history.state && history.state.lrdlLayer) history.replaceState(null, "", location.href);
    } catch (_) {}
  });
  DS.overlay = overlay;
  UI.overlay = overlay;

  DS.overshoot = (el) => {
    if (!el || DS.motionOff() || typeof el.animate !== "function") return;
    if (el._ov) { try { el._ov.cancel(); } catch (_) {} }
    // the independent `scale` property scales the element's translate too (a
    // bar parked at the right edge would jump ~50px sideways); composing the
    // scale into the transform keeps it in place
    const cs = getComputedStyle(el).transform;
    const base = cs && cs !== "none" ? cs + " " : "";
    el._ov = el.animate(
      [
        { transform: `${base}scale(0.965)` },
        { transform: `${base}scale(1.012)`, offset: 0.55 },
        { transform: `${base}scale(1)` },
      ],
      { duration: 420, easing: "cubic-bezier(0.3, 1.25, 0.45, 1)" }
    );
    el._ov.onfinish = () => { el._ov = null; };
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
      bodyOrRoot().append(bit);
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
    bodyOrRoot().appendChild(box);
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
      document.addEventListener("scroll", revealPast, { passive: true, capture: true });
      addEventListener("resize", revealPast, { passive: true });
    } else {
      rises.forEach((el) => el.classList.add("in"));
    }
  };

  // ── scroll reveal ──────────────────────────────────────────────────
  // Components rise/fade in as they enter the viewport and ease back out when
  // they leave, in the direction they left. The motion is a Web Animation, not
  // a CSS transition: the same element can be a .lrdl-lane-target, and a
  // transition shorthand would overwrite the lane's own transition.
  DS.revealOnScroll = (root = document, opts = {}) => {
    const doc = root.documentElement || root;
    const reduce = DS.motionOff() ||
      (matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches);
    if (reduce || !("IntersectionObserver" in window) || !Element.prototype.animate) {
      doc.classList.remove("reveal-on");
      return;
    }
    const SEL = opts.selector || [
      "[data-lrdl]",
      ".section-head", ".section-lead", ".section-note", ".section-no",
      ".group-head", ".group-lead", ".demo-head",
      ".masthead", ".lede", ".actions",
    ].join(", ");
    const skip = ".dock, .modal-backdrop, .toast, .brandbar, .skip, [hidden]";
    const all = [...root.querySelectorAll(SEL)].filter((el) => {
      if (el.closest(skip)) return false;
      const cs = getComputedStyle(el);
      return cs.position !== "fixed" && cs.position !== "sticky" && cs.display !== "none";
    });
    // animate the outermost component only: a button inside a revealed card
    // must not start its own separate entrance
    const set = new Set(all);
    const list = all.filter((el) => {
      for (let p = el.parentElement; p; p = p.parentElement) if (set.has(p)) return false;
      return true;
    });
    if (!list.length) return;

    const hidden = (el, y) => {
      el.style.opacity = "0";
      el.style.translate = `0 ${y}px`;
    };
    const current = (el) => {
      const cs = getComputedStyle(el);
      const tr = cs.translate && cs.translate !== "none" ? cs.translate : "0px 0px";
      return { opacity: parseFloat(cs.opacity), translate: tr };
    };
    const last = new WeakMap();
    const show = (el, delay) => {
      const from = current(el);
      const prev = last.get(el);
      if (prev) { try { prev.cancel(); } catch (_) {} }
      const a = el.animate([
        from,
        { opacity: 1, translate: "0px 0px", easing: "cubic-bezier(0.25, 1.12, 0.35, 1)" },
      ], { duration: 480, delay: delay || 0, easing: "ease-out", fill: "both" });
      last.set(el, a);
      a.onfinish = () => {
        el.style.opacity = "1";
        el.style.translate = "none";
        try { a.cancel(); } catch (_) {}
        if (last.get(el) === a) last.delete(el);
      };
      el.classList.add("is-in");
      el.classList.remove("is-out");
    };
    const hide = (el, dir) => {
      const from = current(el);
      const prev = last.get(el);
      if (prev) { try { prev.cancel(); } catch (_) {} }
      const a = el.animate([
        from,
        { opacity: 0, translate: `0 ${dir}px` },
      ], { duration: 400, easing: "cubic-bezier(0.4, 0, 0.7, 0.4)", fill: "both" });
      last.set(el, a);
      a.onfinish = () => {
        hidden(el, dir);
        try { a.cancel(); } catch (_) {}
        if (last.get(el) === a) last.delete(el);
      };
      el.classList.remove("is-in");
      el.classList.add("is-out");
    };
    list.forEach((el) => { el.setAttribute("data-reveal", ""); hidden(el, 18); });

    const io = new IntersectionObserver((entries) => {
      let k = 0;
      entries.forEach((e) => {
        const el = e.target;
        if (e.isIntersecting) {
          if (!el.classList.contains("is-in")) show(el, Math.min(k++, 4) * 40);
        } else if (el.classList.contains("is-in")) {
          // leave the way it went: up through the top, down under the fold
          hide(el, el.getBoundingClientRect().bottom <= 0 ? -16 : 18);
        }
      });
    }, { threshold: 0, rootMargin: "0px 0px -8% 0px" });
    list.forEach((el) => io.observe(el));
    doc.classList.add("reveal-on");
    // safety net: anything above the fold the observer somehow missed (deep
    // hash landing, bfcache restore) is shown, never left invisible
    const sweep = () => {
      list.forEach((el) => {
        if (el.classList.contains("is-in")) return;
        const r = el.getBoundingClientRect();
        if (r.bottom > 0 && r.top < innerHeight * 0.94) show(el, 0);
      });
    };
    addEventListener("scroll", () => { clearTimeout(doc._revT); doc._revT = setTimeout(sweep, 260); }, { passive: true });
    addEventListener("resize", sweep, { passive: true });
    setTimeout(sweep, 900);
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
        bodyOrRoot().appendChild(live);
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

  /* the element that actually scrolls: normally the document, but a page with
     a top/bottom bar scrolls inside its own frame (#app) */
  DS.scroller = () => {
    const a = document.getElementById("app");
    if (a && getComputedStyle(a).overflowY === "auto" && a.scrollHeight > a.clientHeight + 4) return a;
    return document.scrollingElement || document.documentElement;
  };

  /* ── shared preferences: theme + accessibility + bar edge ───────────── */
  DS.prefs = (() => {
    const KEY = "lrdl";
    const DEFAULTS = { theme: "auto", palette: "default", motion: reduce ? "1" : "0", contrast: "0", invert: "0", haptics: "1", edge: "bottom", dodge: "1", fonts: "0" };
    const read = () => { try { return JSON.parse(localStorage.getItem(KEY)) || {}; } catch (_) { return {}; } };
    const all = () => ({ ...DEFAULTS, ...read() });
    const apply = () => {
      const p = all();
      const root = document.documentElement;
      if (p.theme === "auto") root.removeAttribute("data-theme"); else root.dataset.theme = p.theme;
      if (!p.palette || p.palette === "default") root.removeAttribute("data-palette"); else root.dataset.palette = p.palette;
      root.classList.toggle("no-motion", p.motion === "1");
      root.classList.toggle("high-contrast", p.contrast === "1");
      root.classList.toggle("invert-colors", p.invert === "1");
      root.classList.toggle("standard-fonts", p.fonts === "1");
      root.classList.toggle("no-dodge", p.dodge === "0");
      DS.setHaptics(p.haptics !== "0");
      return p;
    };
    const set = (k, v) => { const o = all(); o[k] = v; try { localStorage.setItem(KEY, JSON.stringify(o)); } catch (_) {} apply(); };
    const reset = () => { try { localStorage.removeItem(KEY); } catch (_) {} apply(); };
    apply();
    return { get: (k) => all()[k], stored: (k) => read()[k], all, set, apply, reset, KEY, DEFAULTS };
  })();

  /* ── haptics on every interactive component (guarded; no-op on desktop) ── */
  const HAPTIC_SEL = ".btn, .pill, .chip, .tag, .dock-link, .dock-gear, .seg-btn, .segset button, .select-btn, .select-opt, .disc-head, .slider-ticks button, .sheet-close, .tab, .code-copy, button.row, .carousel-nav, .toast-act, .toast-close, .swatch, .rating button, .pager button, .page-btn, [role=button], [data-act]";
  const interactive = (el) => !!(el && el.closest &&
    el.closest(HAPTIC_SEL + ", button, a, input, select, textarea, summary, label"));

  // a tap: mild, once per gesture
  document.addEventListener("pointerdown", (e) => {
    if ((e.pointerType === "mouse" && e.button > 0) || !interactive(e.target)) return;
    DS.haptic(5, 26);
  }, true);
  document.addEventListener("change", (e) => {
    const t = e.target;
    if (t && t.matches && t.matches("input[type=checkbox], input[type=radio]")) DS.haptic(6, 30);
  }, true);

  // a bounce: the extra-mild tick when a spring settles
  const BOUNCE = /(^|[-_])(spring|bounce|pop|settle|overshoot|snap|drop)/i;
  document.addEventListener("animationend", (e) => {
    if (e.pseudoElement) return;
    if (BOUNCE.test(e.animationName || "") || e.target.matches?.(".lrdl-toast, .sheet, .modal, .dock")) DS.haptic(3, 55);
  }, true);

  // fast scroll: a soft Rolodex tick for every notch of the page, plus a firmer
  // one when a section crosses the middle of the viewport
  (() => {
    let loop = 0, lastY = 0, lastT = 0, acc = 0, lastTick = 0, secAt = -1;
    const NOTCH = 96;
    const sectionTops = () => [...document.querySelectorAll("#app .section")].map((s) => s.offsetTop);
    function tick() {
      loop = 0;
      const y = scrollY, now = performance.now();
      const dt = Math.max(8, now - lastT);
      const dy = Math.abs(y - lastY);
      const fast = dy / dt > 0.85;
      if (fast) {
        acc += dy;
        if (acc >= NOTCH && now - lastTick > 70) {
          acc = 0; lastTick = now; DS.haptic(3, 70);
        }
        const mid = y + innerHeight * 0.5;
        const tops = sectionTops();
        let at = 0;
        for (let i = 0; i < tops.length; i++) if (tops[i] <= mid) at = i;
        if (secAt >= 0 && at !== secAt) { DS.haptic(5, 90); lastTick = now; }
        secAt = at;
      } else acc = 0;
      lastY = y; lastT = now;
      if (dy > 0.5) loop = requestAnimationFrame(tick);
    }
    lastY = scrollY;
    window.addEventListener("scroll", () => {
      if (loop) return;
      // keep the previous position: the first frame must see the distance the
      // scroll actually travelled, or a jump would read as zero movement
      lastT = performance.now(); acc = 0;
      loop = requestAnimationFrame(tick);
    }, { passive: true });
  })();

  /* ── common components (compose with the standard base) ─────────────── */
  UI.divider = ({ label = "", start = false, subtle = false, vertical = false, bare = false } = {}) => {
    const cls = ["divider", start && "start", subtle && "subtle", vertical && "vertical", bare && "bare"].filter(Boolean).join(" ");
    return `<div class="${cls}" role="separator"${vertical ? ' aria-orientation="vertical"' : ""} data-lrdl>${esc(label)}</div>`;
  };
  UI.badge = ({ text = "", tone = "neutral", dot = false } = {}) => `<span class="badge ${esc(tone)}" data-lrdl>${dot ? '<i class="dot" aria-hidden="true"></i>' : ""}${esc(text)}</span>`;
  UI.kbd = (text = "") => `<kbd class="kbd" data-lrdl>${esc(text)}</kbd>`;
  UI.alert = ({ tone = "info", title = "", body = "", icon = "" } = {}) =>
    `<div class="alert ${esc(tone)}" role="status" data-lrdl>${icon ? `<span aria-hidden="true">${icon}</span>` : ""}<div>${title ? `<b class="alert-title">${esc(title)}</b>` : ""}${body ? `<p>${body}</p>` : ""}</div></div>`;
  UI.progress = ({ id = "", name = "", value = 0, max = 100, label = "" } = {}) => {
    const pct = Math.max(0, Math.min(100, Math.round((value / max) * 100)));
    return `<div class="progress"${id ? ` id="${esc(id)}"` : ""} role="progressbar" aria-valuemin="0" aria-valuemax="${max}" aria-valuenow="${value}"${label ? ` aria-label="${esc(label)}"` : ""} data-progress${name ? ` data-name="${esc(name)}"` : ""} data-lrdl><span style="width:${pct}%"></span></div>`;
  };
  // DS.progress(id, value) animates the bar and keeps ARIA honest
  DS.progress = (id, value, max) => {
    const el = document.getElementById(id);
    if (!el) return;
    const top = max != null ? max : Number(el.getAttribute("aria-valuemax")) || 100;
    const pct = Math.max(0, Math.min(100, Math.round((value / top) * 100)));
    el.setAttribute("aria-valuenow", value);
    const fill = el.firstElementChild;
    if (fill) fill.style.width = pct + "%";
  };
  UI.avatarGroup = (names = [], max = 4) => {
    const shown = names.slice(0, max), extra = names.length - shown.length;
    const av = (n) => { let h = 0; for (const ch of n || "?") h = (h * 31 + ch.charCodeAt(0)) || 0; return `<span class="avatar c${Math.abs(h) % 4}">${esc((n || "?").slice(0, 1).toUpperCase())}</span>`; };
    return `<span class="avatar-group" data-lrdl>${shown.map(av).join("")}${extra > 0 ? `<span class="avatar more">+${extra}</span>` : ""}</span>`;
  };
  UI.table = ({ head = [], rows = [] } = {}) =>
    `<div class="table-wrap" data-lrdl><table class="table"><thead><tr>${head.map((h) => `<th>${esc(h)}</th>`).join("")}</tr></thead><tbody>${rows.map((r) => `<tr>${r.map((c) => `<td>${esc(c)}</td>`).join("")}</tr>`).join("")}</tbody></table></div>`;
  UI.empty = ({ icon = "", title = "", body = "", action = "" } = {}) =>
    `<div class="empty-state" data-lrdl>${icon ? `<div class="empty-icon" aria-hidden="true">${icon}</div>` : ""}${title ? `<b>${esc(title)}</b>` : ""}${body ? `<p>${esc(body)}</p>` : ""}${action || ""}</div>`;
  UI.tabs = ({ id = "tabs", tabs = [], active = "" } = {}) => {
    const act = active || (tabs[0] && tabs[0].id);
    return `<div class="tabs" id="${esc(id)}" data-tabs data-lrdl>
      <div class="tablist" role="tablist">${tabs.map((t) => `<button type="button" class="tab" role="tab" data-tab="${esc(t.id)}" aria-selected="${t.id === act}">${esc(t.label)}</button>`).join("")}</div>
      ${tabs.map((t) => `<div class="tabpanel ${t.id === act ? "on" : ""}" role="tabpanel" data-tabpanel="${esc(t.id)}">${t.body || ""}</div>`).join("")}
    </div>`;
  };
  UI.modal = ({ id = "modal", title = "", kicker = "", body = "", actions = "" } = {}) =>
    `<div class="modal-backdrop" id="${esc(id)}" data-modal hidden>
      <div class="modal sheet" role="dialog" aria-modal="true" aria-label="${esc(title)}">
        <header class="sheet-head">
          <div class="sheet-titles">${kicker ? `<span class="sheet-kicker">${esc(kicker)}</span>` : ""}<h2>${esc(title)}</h2></div>
        </header>
        <div class="sheet-body">${body}</div>${actions ? `<footer class="sheet-foot">${actions}</footer>` : ""}
        <button class="sheet-close" type="button" data-modal-close aria-label="Close">×</button>
      </div></div>`;

  /* ── data: a spreadsheet-ish grid, tiny charts, app furniture ───────── */
  UI.datagrid = ({ columns = [], rows = [], sum = "", search = "Filter rows…", label = "Table", cls = "" } = {}) => {
    const ths = columns.map((c, i) => `<th${c.num ? ' class="num"' : ""} scope="col" data-dg-sort="${i}">${esc(c.label || c)}</th>`).join("");
    const body = rows.map((r) => `<tr>${r.map((cell, i) => `<td${columns[i] && columns[i].num ? ' class="num"' : ""}>${esc(String(cell))}</td>`).join("")}</tr>`).join("");
    return `<div class="datagrid ${cls}" data-datagrid data-lrdl>
      <div class="dg-toolbar">
        <label class="dg-search"><input type="search" placeholder="${esc(search)}" aria-label="${esc(search)}" data-dg-search></label>
      </div>
      <div class="dg-wrap">
        <table class="dg" aria-label="${esc(label)}">
          <thead><tr>${ths}</tr></thead><tbody>${body || `<tr><td class="dg-empty" colspan="${columns.length}">No rows yet.</td></tr>`}</tbody>
        </table>
      </div>
      <div class="dg-foot"><span data-dg-count>${rows.length} rows</span>${sum ? `<span data-dg-sum>${esc(sum)}</span>` : "<span></span>"}</div>
    </div>`;
  };
  UI.spark = ({ values = [], label = "Trend", width = 0, height = 46 } = {}) => {
    const v = values.map(Number).filter((n) => Number.isFinite(n));
    if (v.length < 2) return "";
    const max = Math.max(...v), min = Math.min(...v), span = max - min || 1;
    // draw in the chart's own pixels: a fixed 100-unit viewBox stretched to a
    // 500px card makes the line thicker in one axis; measured width keeps the
    // stroke round and the shape honest at every size
    const W = width > 0 ? Math.round(width) : 100;
    const H = Math.round(height) || 46;
    const pad = 3;
    const y = (n) => H - pad - ((n - min) / span) * (H - pad * 2);
    const pts = v.map((n, i) => `${((i / (v.length - 1)) * W).toFixed(1)},${y(n).toFixed(1)}`).join(" ");
    const ly = y(v[v.length - 1]).toFixed(1);
    return `<svg class="spark" viewBox="0 0 ${W} ${H}" preserveAspectRatio="none" role="img" aria-label="${esc(label)}" data-lrdl>
      <polygon points="0,${H} ${pts} ${W},${H}" aria-hidden="true"></polygon>
      <polyline points="${pts}" vector-effect="non-scaling-stroke" aria-hidden="true"></polyline>
      <circle class="spark-dot" cx="${W}" cy="${ly}" r="2.6" aria-hidden="true"></circle>
    </svg>`;
  };
  UI.bars = ({ values = [], label = "Bars" } = {}) => {
    const v = values.map(Number).filter((n) => Number.isFinite(n));
    const max = Math.max(1, ...v);
    return `<div class="bars" role="img" aria-label="${esc(label)}" data-lrdl>` + v.map((n) => `<i style="--v:${(n / max).toFixed(3)}"></i>`).join("") + `</div>`;
  };
  UI.donut = ({ value = 0, max = 100, label = "", unit = "%" } = {}) => {
    const pct = Math.max(0, Math.min(100, (value / max) * 100));
    const c = 2 * Math.PI * 16;
    return `<div class="donut-wrap" data-lrdl><svg class="donut" viewBox="0 0 42 42" role="img" aria-label="${esc(label)} ${Math.round(pct)}${esc(unit)}">
      <circle class="track" cx="21" cy="21" r="16"></circle>
      <circle class="value" cx="21" cy="21" r="16" stroke-dasharray="${(c * pct / 100).toFixed(2)} ${c.toFixed(2)}"></circle>
      </svg><div class="donut-legend">${label ? `<span class="field-label">${esc(label)}</span>` : ""}<b>${Math.round(pct)}${esc(unit)}</b></div></div>`;
  };
  // one chart card, bound to a data key (live.js fills the body)
  UI.chart = ({ kind = "bars", key = "", label = "", unit = "", note = "Last 12 hours", cls = "" } = {}) =>
    `<figure class="chart ${cls}" data-lrdl data-chart="${esc(key)}" data-kind="${esc(kind)}" data-unit="${esc(unit)}" data-label="${esc(label)}">
      <figcaption class="chart-head"><span class="chart-label">${esc(label)}</span><b class="chart-value" data-chart-value>—</b></figcaption>
      <div class="chart-body" data-chart-body><div class="skel skel-chart" aria-hidden="true"><span class="skel-line w80"></span><span class="skel-line w60"></span><span class="skel-line w40"></span></div></div>
      <span class="chart-note">${esc(note)}</span>
    </figure>`;

  // an integration card: a service, its current value and a way in
  const INT_ICONS = {
    music: '<path d="M9 18V6l10-2v12"/><circle cx="6.5" cy="18" r="2.5"/><circle cx="16.5" cy="16" r="2.5"/>',
    car: '<path d="M4 16l1.6-5.2A2 2 0 0 1 7.5 9h9a2 2 0 0 1 1.9 1.4L20 16v3h-2v-1H6v1H4z"/><circle cx="7.5" cy="16" r="1.2"/><circle cx="16.5" cy="16" r="1.2"/>',
    power: '<path d="M13 2 5 14h6l-1 8 8-12h-6z"/>',
    battery: '<rect x="3" y="8" width="16" height="9" rx="2"/><path d="M21 11v4"/><path d="M6 12h7v3H6z" fill="currentColor" stroke="none"/>',
    wifi: '<path d="M3 9a14 14 0 0 1 18 0"/><path d="M6.5 12.5a9 9 0 0 1 11 0"/><path d="M10 16a4 4 0 0 1 4 0"/><circle cx="12" cy="19" r="1" fill="currentColor" stroke="none"/>',
  };
  UI.integration = ({ key = "", service = "", title = "", value = "", state = "", detail = "", href = "", icon = "", cls = "" } = {}) =>
    `<article class="integration ${cls}" data-lrdl data-int="${esc(key)}" data-service="${esc(service)}">
      <header class="int-head">
        <span class="int-icon" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">${INT_ICONS[icon] || INT_ICONS.wifi}</svg></span>
        <span class="int-service">${esc(service)}</span>
        <span class="int-state" data-int-state>${esc(state || "checking")}</span>
      </header>
      <b class="int-value" data-int-value>${esc(value || "—")}</b>
      <span class="int-title" data-int-title>${esc(title)}</span>
      <span class="int-detail" data-int-detail>${esc(detail)}</span>
      ${href ? `<a class="int-link" href="${esc(href)}" target="_blank" rel="noopener">Open <span aria-hidden="true">↗</span></a>` : ""}
    </article>`;

  UI.pager = ({ pages = 5, page = 1, label = "Pages" } = {}) => {
    const n = Math.max(1, pages), cur = Math.max(1, Math.min(n, page));
    const btn = (i) => `<button type="button" data-page="${i}" class="${i === cur ? "on" : ""}" aria-current="${i === cur}">${i}</button>`;
    return `<nav class="pager" aria-label="${esc(label)}" data-lrdl><button type="button" data-page="${cur - 1}" ${cur === 1 ? "disabled" : ""} aria-label="Previous">←</button>`
      + Array.from({ length: n }, (_, i) => btn(i + 1)).join("")
      + `<button type="button" data-page="${cur + 1}" ${cur === n ? "disabled" : ""} aria-label="Next">→</button></nav>`;
  };
  UI.crumbs = ({ items = [] } = {}) =>
    `<nav class="crumbs" aria-label="Breadcrumb" data-lrdl>` + items.map((it, i) => (i === items.length - 1 ? `<b>${esc(it)}</b>` : `<a href="#">${esc(it)}</a><span aria-hidden="true">/</span>`)).join("") + `</nav>`;
  UI.skeleton = ({ lines = 3, avatar = false } = {}) => {
    const w = ["w80", "w60", "w40"];
    return `<div class="skel" aria-hidden="true" data-lrdl>` + (avatar ? `<div class="skel-row"><span class="skel-avatar skel-line"></span><span class="skel-line w60"></span></div>` : "")
      + Array.from({ length: lines }, (_, i) => `<span class="skel-line ${w[i % 3]}"></span>`).join("") + `</div>`;
  };
  UI.activity = ({ items = [] } = {}) =>
    `<ul class="activity" data-lrdl>` + items.map((it) => `<li${it.now ? ' class="is-now"' : ""}><span>${it.text || ""}</span><time>${esc(it.time || "")}</time></li>`).join("") + `</ul>`;

  /* ── extras: rating, swatches, chat, timeline ───────────────────────── */
  const STAR = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m12 3.5 2.6 5.4 5.9.8-4.3 4.1 1 5.9L12 16.9l-5.2 2.8 1-5.9-4.3-4.1 5.9-.8z"/></svg>';
  UI.rating = ({ value = 0, max = 5, label = "Rating", id = "" } = {}) =>
    `<div class="rating" data-rating${id ? ` id="${esc(id)}"` : ""} role="radiogroup" aria-label="${esc(label)}" data-lrdl>` +
    Array.from({ length: max }, (_, i) => `<button type="button" class="${i < value ? "on" : ""}" data-rate="${i + 1}" role="radio" aria-checked="${i + 1 === value}" aria-label="${i + 1} of ${max}">${STAR}</button>`).join("") +
    `<span class="rating-value" data-rating-value>${value}/${max}</span></div>`;
  UI.swatches = ({ colors = [], note = "", id = "" } = {}) =>
    `<div class="swatches" data-swatches${id ? ` id="${esc(id)}"` : ""} data-lrdl>` +
    colors.map((c) => `<button type="button" class="swatch" style="--c:${esc(c)}" data-hex="${esc(c)}" title="Copy ${esc(c)}" aria-label="Copy ${esc(c)}"></button>`).join("") +
    `</div>${note ? `<p class="swatches-note">${esc(note)}</p>` : ""}`;
  UI.chat = ({ messages = [] } = {}) =>
    `<div class="chat" data-lrdl>` + messages.map((m) => `<div class="chat-msg ${m.me ? "me" : "them"}">${m.name ? `<b>${esc(m.name)}</b>` : ""}${m.typing ? `<span class="chat-typing" role="status"><span class="sr-only">typing</span><i aria-hidden="true"></i><i aria-hidden="true"></i><i aria-hidden="true"></i></span>` : esc(m.text || "")}</div>`).join("") + `</div>`;
  UI.timeline = ({ items = [] } = {}) =>
    `<ol class="timeline" data-lrdl>` + items.map((it) => `<li${it.now ? ' class="is-now"' : ""}><b>${esc(it.title || "")}</b><span>${esc(it.meta || "")}</span></li>`).join("") + `</ol>`;

  // ── brand / service bar (optional) ────────────────────────────────────
  // UI.bottombar({ name: "just", accent: "one!", actions }) → one floating
  // glass bar that just names the service, exactly like just1's bottombar.
  UI.bottombar = ({ id = "brandbar", name = "", accent = "", href = "", actions = "", label = "", hidden = false } = {}) => {
    const mark = `${esc(name)}${accent ? ` <em>${esc(accent)}</em>` : ""}`;
    const nameEl = href
      ? `<a class="brandbar-name" href="${esc(href)}">${mark}</a>`
      : `<span class="brandbar-name">${mark}</span>`;
    return `<div class="brandbar" id="${esc(id)}" data-brandbar data-lrdl role="contentinfo"`
      + `${label ? ` aria-label="${esc(label)}"` : ""}${hidden ? " hidden" : ""}>`
      + `${nameEl}${actions ? `<span class="brandbar-sep" aria-hidden="true"></span><div class="brandbar-actions">${actions}</div>` : ""}</div>`;
  };

  function measureBottombar() {
    const bars = [...document.querySelectorAll("[data-brandbar]")]
      .filter((b) => !b.hidden && b.getClientRects().length);
    const body = bodyOrRoot();
    body.classList.toggle("has-brandbar", bars.length > 0);
    const h = Math.round(bars.reduce((m, b) => Math.max(m, b.getBoundingClientRect().height), 0));
    const next = h + "px";
    if (body.style.getPropertyValue("--brandbar-h") !== next) body.style.setProperty("--brandbar-h", next);
  }
  UI.measureBottombar = measureBottombar;
  UI.showBottombar = (on = true, id = "brandbar") => {
    const bar = document.getElementById(id);
    if (!bar) return;
    bar.hidden = !on;
    measureBottombar();
  };
  if ("ResizeObserver" in window) {
    const ro = new ResizeObserver(() => measureBottombar());
    const seen = new WeakSet();
    const scan = () => {
      document.querySelectorAll("[data-brandbar]").forEach((b) => {
        if (!seen.has(b)) { seen.add(b); ro.observe(b); }
      });
      measureBottombar();
    };
    new MutationObserver(scan).observe(document.documentElement, {
      subtree: true, childList: true, attributes: true, attributeFilter: ["hidden"],
    });
    window.addEventListener("resize", () => measureBottombar());
    if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", scan, { once: true });
    else scan();
  } else {
    if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", measureBottombar, { once: true });
    else measureBottombar();
  }

  // ── hero, metrics, quote, cta, steps, code, skeleton ─────────────────
  /* ── header modules: the top of a page is a composition, not a monolith ── */
  // UI.masthead — the eyebrow line. "A / B / C" becomes separators.
  UI.masthead = ({ label = "", parts = [], cls = "" } = {}) => {
    const list = (parts && parts.length ? parts : String(label).split(" / ")).filter(Boolean);
    return `<p class="hero-eyebrow ${cls}" data-lrdl>${list
      .map((part, i) => `${i ? ' <span class="hero-sep" aria-hidden="true">/</span> ' : ""}${esc(part)}`)
      .join("")}</p>`;
  };

  // UI.display — stacked display lines. style: serif | wide | mid; em italicises one word.
  UI.display = ({ lines = [], title = "", as = "h1", id = "", cls = "" } = {}) => {
    const list = lines.length ? lines : (title ? [{ text: title }] : []);
    const html = list.map((l) => {
      const o = typeof l === "string" ? { text: l } : l;
      let out = esc(o.text || "");
      if (o.em) {
        const word = esc(o.em);
        if (out.includes(word)) out = out.replace(word, `<em>${word}</em>`);
      }
      return `<span class="${o.style || "serif"}">${out}</span>`;
    }).join("");
    return `<${as} class="hero-title txt-display ${cls}"${id ? ` id="${esc(id)}"` : ""} data-lrdl>${html}</${as}>`;
  };

  // UI.lede — the one lead paragraph.
  UI.lede = ({ text = "", cls = "" } = {}) => `<p class="hero-lead ${cls}" data-lrdl>${esc(text)}</p>`;

  // UI.actions — the button row. items: markup string or array of them.
  UI.actions = ({ items = "", cls = "" } = {}) =>
    `<div class="hero-actions ${cls}" data-lrdl>${Array.isArray(items) ? items.join("") : items}</div>`;

  // UI.sectionHead — kicker / title / lead / note / action, used by UI.section.
  UI.sectionHead = ({ index = "", kicker = "", title = "", lead = "", note = "", action = "", heading = "h2" } = {}) =>
    `<div class="section-head">${index ? `<span class="section-no rise" aria-hidden="true">${esc(index)}</span>` : ""}<div class="section-main">${kicker ? `<span class="kicker rise">${kicker}</span>` : ""}${title ? `<${heading} class="h2 rise">${title}</${heading}>` : ""}${lead ? `<p class="section-lead rise">${lead}</p>` : ""}</div>${note ? `<p class="section-note rise">${note}</p>` : ""}${action || ""}</div>`;

  // UI.text — one typographic component: display | title | lead | body | meta | eyebrow
  UI.text = ({ as = "", size = "body", text = "", lines = [], cls = "" } = {}) => {
    const tag = as || ({ display: "h1", title: "h2" }[size] || "p");
    if (size === "display") return UI.display({ lines: lines.length ? lines : [{ text }], as: tag, cls });
    const map = { title: "txt-title", lead: "txt-lead", body: "txt-body", meta: "txt-meta", eyebrow: "txt-eyebrow" };
    return `<${tag} class="txt ${map[size] || "txt-body"} ${cls}" data-lrdl>${esc(text)}</${tag}>`;
  };

  // UI.block — the plain surface: title / actions / body, composed anywhere.
  UI.block = ({ id = "", title = "", body = "", actions = "", tone = "", cls = "" } = {}) => {
    const head = title || actions
      ? `<div class="block-head">${title ? `<h3 class="block-title">${esc(title)}</h3>` : ""}${actions ? `<div class="block-actions">${actions}</div>` : ""}</div>`
      : "";
    return `<section class="block ${tone} ${cls}"${id ? ` id="${esc(id)}"` : ""} data-lrdl>${head}${body ? `<div class="block-body">${body}</div>` : ""}</section>`;
  };

  // layout modules
  const join = (v) => Array.isArray(v) ? v.join("") : (v || "");
  UI.stack = ({ items = "", gap = "", tight = false, cls = "" } = {}) =>
    `<div class="stack${tight ? " tight" : ""} ${cls}"${gap ? ` style="gap:${esc(gap)}"` : ""} data-lrdl>${join(items)}</div>`;
  UI.cluster = ({ items = "", gap = "", cls = "" } = {}) =>
    `<div class="cluster ${cls}"${gap ? ` style="gap:${esc(gap)}"` : ""} data-lrdl>${join(items)}</div>`;
  UI.grid = ({ items = "", min = "", cls = "" } = {}) =>
    `<div class="auto-grid ${cls}"${min ? ` style="--min:${esc(min)}"` : ""} data-lrdl>${join(items)}</div>`;

  // UI.media — framed image or an empty tinted frame for a skeleton
  UI.media = ({ src = "", alt = "", ratio = "16 / 9", caption = "", cls = "" } = {}) =>
    // the ratio belongs to the media itself, not to the figure: a caption
    // adds a row under it instead of squeezing the frame
    `<figure class="media ${cls}" data-lrdl>
      <div class="media-frame" style="aspect-ratio:${esc(ratio)}">${src ? `<img src="${esc(src)}" alt="${esc(alt)}" loading="lazy" decoding="async">` : ""}</div>
      ${caption ? `<figcaption class="media-cap">${esc(caption)}</figcaption>` : ""}
    </figure>`;

  // ── media: photos, carousel, players, inline file viewers ──────────
  // The shape language is Material-3-expressive (large radii, tonal fills,
  // soft elevation) wearing LRDL's palette and type.
  UI.photoTile = ({ src = "", alt = "", label = "", meta = "", cls = "" } = {}) =>
    `<figure class="photo-tile ${cls}" data-lrdl>
      <img src="${esc(src)}" alt="${esc(alt)}" loading="lazy" decoding="async">
      ${label || meta ? `<figcaption><b>${esc(label)}</b>${meta ? `<span>${esc(meta)}</span>` : ""}</figcaption>` : ""}
    </figure>`;

  // A slide can be a photo, a video, an audio track, or your own markup. The
  // kind is inferred from the file, so a plain list of paths just works.
  const MEDIA_KIND = (src = "") =>
    /\.(mp4|webm|mov|m4v)(\?|#|$)/i.test(src) ? "video"
    : /\.(mp3|wav|ogg|oga|m4a|aac|flac)(\?|#|$)/i.test(src) ? "audio"
    : "image";

  UI.photoCarousel = ({ id = "", items = [], label = "Media" } = {}) => {
    const slideFor = (it, i) => {
      const kind = it.type || (it.html ? "custom" : MEDIA_KIND(it.src));
      const ratio = it.ratio ? ` style="--ar:${Number(it.ratio).toFixed(4)}"` : "";
      const cap = it.label || it.meta
        ? `<figcaption><b>${esc(it.label || "")}</b>${it.meta ? `<span>${esc(it.meta)}</span>` : ""}</figcaption>`
        : "";
      let body;
      if (kind === "video") {
        body =
          `<video src="${esc(it.src)}"${it.poster ? ` poster="${esc(it.poster)}"` : ""}` +
          ` muted loop playsinline preload="metadata" tabindex="-1"></video>` +
          `<span class="slide-tag" aria-hidden="true">▶</span>` +
          `<button class="slide-toggle" type="button" data-video-toggle aria-label="Pause">` +
            `<svg viewBox="0 0 24 24" aria-hidden="true"><path class="i-pause" d="M7 5h4v14H7zM14 5h4v14h-4z"/>` +
            `<path class="i-play" d="M8 5v14l11-7z"/></svg></button>`;
      } else if (kind === "audio") {
        body =
          `<div class="slide-audio">` +
            `<span class="slide-audio-icon" aria-hidden="true">♪</span>` +
            `<b>${esc(it.label || "Audio")}</b>` +
            `<span>${esc(it.meta || "")}</span>` +
            `<div class="slide-transport">` +
              `<button class="slide-audio-toggle" type="button" data-audio-toggle aria-label="Play">` +
                `<svg viewBox="0 0 24 24" aria-hidden="true">` +
                  `<path class="i-play" d="M8 5v14l11-7z"/>` +
                  `<path class="i-pause" d="M7 5h4v14H7zM14 5h4v14h-4z"/>` +
                `</svg></button>` +
              `<input class="slide-seek" type="range" min="0" max="1000" value="0" step="1" aria-label="Seek">` +
              `<span class="slide-time">0:00</span>` +
            `</div>` +
            `<audio preload="metadata" hidden src="${esc(it.src)}"></audio>` +
          `</div>`;
      } else if (kind === "custom" || it.html) {
        body = it.html || "";
      } else {
        body = `<img src="${esc(it.src)}" alt="${esc(it.alt || it.label || "")}" width="1600" height="1000" loading="lazy" decoding="async">`;
      }
      const data = kind === "audio" ? ' style="--ar:1"' : ratio;
      const pano = kind !== "audio" && Number(it.ratio) > 1.9 ? " is-pano" : "";
      return `<figure class="carousel-slide is-${kind}${i === 0 ? " is-first" : ""}${pano}"${data}>${body}${kind === "audio" ? "" : cap}</figure>`;
    };
    // one item is just an image: no arrows, no track, no looping machinery
    if (items.length < 2) {
      return `<div class="carousel solo"${id ? ` id="${esc(id)}"` : ""} data-lrdl>${items.map(slideFor).join("")}</div>`;
    }
    const slides = items.map(slideFor).join("");
    return `<div class="carousel"${id ? ` id="${esc(id)}"` : ""} data-carousel data-lrdl>
      <div class="carousel-track" role="region" aria-label="${esc(label)}" tabindex="0">${slides}</div>
      <button class="carousel-nav prev" type="button" data-carousel-prev aria-label="Previous">
        <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M15 5 8 12l7 7"/></svg></button>
      <button class="carousel-nav next" type="button" data-carousel-next aria-label="Next">
        <svg viewBox="0 0 24 24" aria-hidden="true"><path d="m9 5 7 7-7 7"/></svg></button>
    </div>`;
  };

  const secondsOf = (v) => {
    const p = String(v).split(":").map(Number);
    if (p.some((n) => !Number.isFinite(n))) return 0;
    return p.length === 2 ? p[0] * 60 + p[1] : p.length === 3 ? p[0] * 3600 + p[1] * 60 + p[2] : p[0] || 0;
  };
  UI.mediaPlayer = ({ title = "", artist = "", art = "", time = "0:00", total = "3:00", cls = "" } = {}) => {
    const now = secondsOf(time), all = secondsOf(total) || 180;
    const pct = Math.max(0, Math.min(1, now / all));
    return `<div class="media-player ${cls}" data-media-player data-lrdl data-pct="${pct.toFixed(4)}" data-total="${all}" style="--mp-pct:${(pct * 100).toFixed(2)}">
      <div class="mp-in">
        <div class="mp-cover">
          ${art ? `<img class="mp-art" src="${esc(art)}" alt="" loading="lazy">` : `<span class="mp-art is-empty" aria-hidden="true"></span>`}
          <span class="mp-glow" aria-hidden="true"></span>
          <span class="mp-eq" aria-hidden="true"><i></i><i></i><i></i></span>
        </div>
        <div class="mp-body">
          <span class="mp-kicker">Now playing</span>
          <b class="mp-title">${esc(title)}</b>
          <span class="mp-artist">${esc(artist)}</span>
          <span class="mp-bar" aria-hidden="true"><i class="mp-fill" style="width:${(pct * 100).toFixed(1)}%"></i><b class="mp-thumb"></b></span>
          <span class="mp-times"><span class="mp-now">${esc(time)}</span><span>${esc(total)}</span></span>
        </div>
        <div class="mp-actions">
          <button class="mp-btn mp-prev" type="button" aria-label="Previous"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 5v14M18 5l-9 7 9 7z"/></svg></button>
          <button class="mp-btn is-play" type="button" data-mp-toggle aria-pressed="false" aria-label="Play">
            <svg viewBox="0 0 24 24" aria-hidden="true"><path class="i-play" d="M8 5v14l11-7z"/><path class="i-pause" d="M7 5h4v14H7zM14 5h4v14h-4z"/></svg></button>
          <button class="mp-btn mp-next" type="button" aria-label="Next"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M18 5v14M6 5l9 7-9 7z"/></svg></button>
        </div>
      </div>
    </div>`;
  };

  UI.audioPlayer = ({ src = "", title = "", artist = "", art = "", cls = "" } = {}) =>
    `<div class="audio-player ${cls}" data-lrdl>
      ${art ? `<img class="ap-art" src="${esc(art)}" alt="" loading="lazy">` : `<span class="ap-art is-empty" aria-hidden="true"><svg viewBox="0 0 24 24"><path d="M9 18V6l10-2v12"/><circle cx="6.5" cy="18" r="2.5"/><circle cx="16.5" cy="16" r="2.5"/></svg></span>`}
      <div class="ap-body">
        <b class="ap-title">${esc(title)}</b>
        <span class="ap-artist">${esc(artist)}</span>
        <audio controls preload="metadata" src="${esc(src)}"></audio>
      </div>
    </div>`;

  const FILE_KIND = { image: "Image", audio: "Audio", text: "Text", pdf: "PDF", other: "File" };
  UI.fileViewer = ({ src = "", name = "", kind = "other", size = "", note = "", thumb = "", cls = "" } = {}) => {
    const k = FILE_KIND[kind] ? kind : "other";
    let stage = "";
    if (k === "image") {
      stage = `<a class="fv-page is-image" href="${esc(src)}" target="_blank" rel="noopener"><img src="${esc(src)}" alt="${esc(name)}" loading="lazy" decoding="async"></a>`;
    } else if (k === "audio") {
      stage = `<div class="fv-page is-audio"><audio controls preload="metadata" src="${esc(src)}"></audio></div>`;
    } else if (k === "text" || k === "pdf") {
      if (thumb) {
        // a rendered first page on a desk: the card shows the document itself
        stage = `<a class="fv-page" href="${esc(src)}" target="_blank" rel="noopener">` +
          `<img class="fv-thumb" src="${esc(thumb)}" alt="${esc(name)} page 1" loading="lazy" decoding="async">` +
          `<span class="fv-page-chip">Page 1</span></a>`;
      } else {
        const link = k === "pdf" ? `${esc(src)}#toolbar=0&navpanes=0&scrollbar=0&statusbar=0&view=FitH` : esc(src);
        stage = `<div class="fv-page is-frame"><iframe src="${link}" title="${esc(name)}" loading="lazy"></iframe></div>`;
      }
    } else {
      stage = `<div class="fv-page is-blank"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 3h7l5 5v13H7z"/><path d="M14 3v5h5"/></svg><b>${esc(name)}</b></div>`;
    }
    return `<div class="file-viewer is-${k} ${cls}" data-lrdl>
      <div class="fv-top">
        <span class="fv-kind">${esc(FILE_KIND[k])}</span>
        <b class="fv-name">${esc(name)}</b>
        ${size ? `<span class="fv-size">${esc(size)}</span>` : ""}
        <a class="fv-open" href="${esc(src)}" target="_blank" rel="noopener">Open</a>
      </div>
      <div class="fv-stage">${stage}</div>
      ${note ? `<p class="fv-note">${esc(note)}</p>` : ""}
    </div>`;
  };

  // tiny delegation for the demo controls (carousel arrows, now-playing toggle)
  // Marquee: constant pixels-per-second regardless of the line's length, and
  // no animation while the band is off screen.
  function wireMarquee() {
    document.querySelectorAll(".marquee").forEach((m) => {
      const track = m.querySelector(".marquee-track");
      const set = m.querySelector(".mq-set");
      if (!track || !set) return;
      const speed = () => {
        const w = set.scrollWidth;
        if (!w) return;
        // ~62 px/s, clamped so a very short line still reads
        m.style.setProperty("--mq-dur", Math.max(14, Math.min(80, w / 62)).toFixed(1) + "s");
      };
      speed();
      if (document.fonts && document.fonts.ready) document.fonts.ready.then(speed);
      if (!m.__mqRO && window.ResizeObserver) {
        m.__mqRO = new ResizeObserver(speed);
        m.__mqRO.observe(set);
      }
      if (!m.__mqIO && "IntersectionObserver" in window) {
        m.__mqIO = new IntersectionObserver((es) => {
          es.forEach((e) => m.classList.toggle("is-off", !e.isIntersecting));
        }, { rootMargin: "140px" });
        m.__mqIO.observe(m);
      }
    });
  }

  function wireMedia() {
    document.querySelectorAll("[data-carousel]").forEach((car) => {
      if (car.__wired) return;
      car.__wired = true;
      const track = car.querySelector(".carousel-track");
      const prev = car.querySelector("[data-carousel-prev]");
      const next = car.querySelector("[data-carousel-next]");
      if (!track) return;

      // The strip reaches the visible viewport edges (and passes under a side
      // rail), but the photo in view and the arrows stay in the safe column.
      const wrap = car.closest(".wrap") || car.parentElement || document.body;
      const bleed = () => {
        const vw = document.documentElement.clientWidth || innerWidth;
        const wr = wrap.getBoundingClientRect();
        const bcs = getComputedStyle(document.body);
        const tl = parseFloat(bcs.getPropertyValue("--toast-l")) || 0;
        const tr = parseFloat(bcs.getPropertyValue("--toast-r")) || 0;
        // the strip runs to the viewport edges (and behind a side rail); the
        // safe column below keeps the *current* slide clear of the bar while
        // its neighbours pass behind it
        const bl = Math.max(0, Math.round(wr.left));
        const br = Math.max(0, Math.round(vw - wr.right));
        // a little air between the current slide and the bar
        const sl = Math.max(bl, tl, 16) + 6;
        const sr = Math.max(br, tr, 16) + 6;
        car.style.setProperty("--bl", bl + "px");
        car.style.setProperty("--br", br + "px");
        car.style.setProperty("--safe-l", sl + "px");
        car.style.setProperty("--safe-r", sr + "px");
        car.style.setProperty("--safe-w", Math.max(140, vw - sl - sr) + "px");
        car.classList.add("is-bleed");
      };
      car.setAttribute("data-bleed", "");
      // if the dock already dodged it before this ran, drop that stale shift
      car.classList.remove("beside-left", "beside-right", "lrdl-lane-target");
      car.style.removeProperty("--lane-x");
      // an inline or wrapping carousel stays in its column: a full-bleed
      // strip would break out of the float it lives in
      if (!car.closest("[data-inline]")) {
        bleed();
        try { window.dispatchEvent(new Event("scroll")); } catch (_) {}
      }

      // every photo gets its own width: read the file's real ratio and box the
      // slide to it (a portrait stays narrow, a panorama stays wide)
      const measureSlide = (slide) => {
        const img = slide.querySelector("img");
        if (!img) return;
        const set = () => {
          if (!img.naturalWidth || !img.naturalHeight) return;
          const ar = img.naturalWidth / img.naturalHeight;
          slide.style.setProperty("--ar", ar.toFixed(4));
          slide.classList.toggle("is-pano", ar > 1.9);
        };
        if (img.complete) set();
        else img.addEventListener("load", set, { once: true });
      };
      [...track.querySelectorAll(".carousel-slide")].forEach(measureSlide);

      // ── infinite: one clone set either side, hop by a set on overflow ────
      const originals = [...track.querySelectorAll(".carousel-slide")];
      const count = originals.length;
      const looping = count > 1;
      if (looping) {
          const clone = (s) => {
          const c = s.cloneNode(true);
          c.setAttribute("data-clone", "");
          c.setAttribute("aria-hidden", "true");
          // a clone is decoration: inert keeps every control out of the tab order
          c.setAttribute("inert", "");
          // a duplicate must not become a second player
          c.querySelectorAll("video, audio").forEach((m) => {
            m.setAttribute("tabindex", "-1");
            try { m.pause(); } catch (_) {}
            m.removeAttribute("autoplay");
          });
          c.querySelectorAll("[data-video-toggle]").forEach((b) => b.setAttribute("tabindex", "-1"));
          return c;
        };
        const pre = document.createDocumentFragment();
        originals.forEach((s) => pre.appendChild(clone(s)));
        track.insertBefore(pre, track.firstChild);
        const post = document.createDocumentFragment();
        originals.forEach((s) => post.appendChild(clone(s)));
        track.appendChild(post);
        car.setAttribute("data-loop", "on");
        [...track.querySelectorAll(".carousel-slide")].forEach(measureSlide);
      }
      const nodes = () => [...track.querySelectorAll(".carousel-slide")];
      const setWidth = () => {
        if (!looping) return 0;
        const all = nodes();
        if (all.length < count * 2 + 1) return 0;
        return all[count * 2].offsetLeft - all[count].offsetLeft;
      };
      const place = (smooth) => {
        if (!looping) return;
        const all = nodes();
        if (!all[count]) return;
        const safeL = parseFloat(car.style.getPropertyValue("--safe-l")) || 0;
        track.scrollTo({ left: Math.max(0, all[count].offsetLeft - safeL), behavior: smooth ? "smooth" : "auto" });
      };
      let arrowLock = 0;
      const hop = () => {
        if (!looping || performance.now() < arrowLock) return;
        const w = setWidth();
        if (!w) return;
        const all = nodes();
        // the set's snap positions sit one safe inset to the left of its offsets
        const safeL = parseFloat(car.style.getPropertyValue("--safe-l")) || 0;
        const start = all[count].offsetLeft - safeL;
        const end = all[count * 2].offsetLeft - safeL;
        const x = track.scrollLeft;
        if (x < start - 1) track.scrollLeft = x + w;
        else if (x >= end - 1) track.scrollLeft = x - w;
      };
      if (looping) requestAnimationFrame(() => place(false));

      // ── videos: box to the real frame, and only the one in view plays ──
      const primeVideo = (slide) => {
        const v = slide.querySelector("video");
        if (!v) return;
        const set = () => {
          if (!v.videoWidth || !v.videoHeight) return;
          if (!slide.style.getPropertyValue("--ar")) {
            const ar = v.videoWidth / v.videoHeight;
            slide.style.setProperty("--ar", ar.toFixed(4));
            slide.classList.toggle("is-pano", ar > 1.9);
          }
        };
        if (v.readyState >= 1) set();
        else v.addEventListener("loadedmetadata", set, { once: true });
      };
      [...track.querySelectorAll(".carousel-slide.is-video")].forEach(primeVideo);

      const syncVideo = () => {
        const all = nodes();
        const safeL = parseFloat(car.style.getPropertyValue("--safe-l")) || 0;
        let best = null, bestD = Infinity;
        all.forEach((s) => {
          if (!s.querySelector("video")) return;
          const d = Math.abs(s.offsetLeft - track.scrollLeft - safeL);
          if (d < bestD) { bestD = d; best = s; }
        });
        all.forEach((s) => {
          const v = s.querySelector("video");
          if (v) {
            if (s === best) {
              if (v.paused) v.play().catch(() => {});
              s.classList.add("is-playing");
            } else {
              if (!v.paused) v.pause();
              s.classList.remove("is-playing");
            }
          }
          // an audio sleeve left behind keeps nothing playing out of sight
          if (s !== best) {
            const a = s.querySelector("audio");
            if (a && !a.paused) a.pause();
          }
        });
      };

      // ── mouse drag: a mouse has no horizontal wheel, so the strip drags ──
      let dragScroll = null, suppressClick = false;
      const dragIgnore = "button, a, input, video, audio, .slide-toggle, .slide-audio-toggle, .slide-seek";
      track.addEventListener("pointerdown", (e) => {
        if (e.pointerType !== "mouse" || e.button !== 0) return;
        if (e.target.closest(dragIgnore)) return;
        dragScroll = { x: e.clientX, left: track.scrollLeft, moved: 0 };
        suppressClick = false;
        track.classList.add("is-dragging");
        if (looping) track.style.scrollSnapType = "none";
        try { track.setPointerCapture(e.pointerId); } catch (_) {}
      });
      track.addEventListener("pointermove", (e) => {
        if (!dragScroll) return;
        const dx = e.clientX - dragScroll.x;
        dragScroll.moved = Math.max(dragScroll.moved, Math.abs(dx));
        if (dragScroll.moved > 2) track.scrollLeft = dragScroll.left - dx;
      });
      const endDrag = () => {
        if (!dragScroll) return;
        const moved = dragScroll.moved;
        dragScroll = null;
        track.classList.remove("is-dragging");
        track.style.scrollSnapType = "";
        if (moved > 6) {
          suppressClick = true;
          const safeL = parseFloat(car.style.getPropertyValue("--safe-l")) || 0;
          const all = nodes();
          let best = null, bestD = Infinity;
          all.forEach((s) => {
            const d = Math.abs(s.offsetLeft - track.scrollLeft - safeL);
            if (d < bestD) { bestD = d; best = s; }
          });
          if (best) track.scrollTo({ left: Math.max(0, best.offsetLeft - safeL), behavior: "smooth" });
          setTimeout(() => { suppressClick = false; }, 60);
        }
        hop();
      };
      track.addEventListener("pointerup", endDrag);
      track.addEventListener("pointercancel", endDrag);
      track.addEventListener("click", (e) => {
        if (suppressClick) { e.preventDefault(); e.stopPropagation(); }
      }, true);

      track.addEventListener("click", (e) => {
        if (e.target.closest("audio")) return;
        const btn = e.target.closest("[data-video-toggle]");
        const slide = (btn ? btn.closest(".carousel-slide") : e.target.closest(".carousel-slide.is-video"));
        if (!slide) return;
        const v = slide.querySelector("video");
        if (!v) return;
        // a click on the button toggles; a click on the video itself also does
        if (!v.paused) { v.pause(); slide.classList.remove("is-playing"); }
        else { v.play().catch(() => {}); slide.classList.add("is-playing"); }
      });
      // ── audio slides: one custom transport per sleeve ──────────────────
      const fmt = (t) => {
        if (!Number.isFinite(t)) return "0:00";
        const m = Math.floor(t / 60), sec = Math.floor(t % 60);
        return m + ":" + String(sec).padStart(2, "0");
      };
      const paintAudio = (slide) => {
        const a = slide.querySelector("audio");
        if (!a) return;
        const range = slide.querySelector(".slide-seek");
        const time = slide.querySelector(".slide-time");
        const d = a.duration || 0;
        const p = d ? (a.currentTime / d) * 100 : 0;
        if (range && document.activeElement !== range) range.value = Math.round(p * 10);
        if (range) range.style.setProperty("--p", p.toFixed(2) + "%");
        if (time) time.textContent = fmt(a.currentTime) + " / " + fmt(d);
        slide.classList.toggle("is-playing", !a.paused);
        const b = slide.querySelector("[data-audio-toggle]");
        if (b) b.setAttribute("aria-label", a.paused ? "Play" : "Pause");
      };
      const audioSlides = () => [...track.querySelectorAll(".carousel-slide.is-audio")];
      audioSlides().forEach((slide) => {
        const a = slide.querySelector("audio");
        if (!a) return;
        a.addEventListener("timeupdate", () => paintAudio(slide));
        a.addEventListener("loadedmetadata", () => paintAudio(slide));
        a.addEventListener("play", () => {
          audioSlides().forEach((other) => {
            if (other === slide) return;
            const oa = other.querySelector("audio");
            if (oa && !oa.paused) oa.pause();
          });
          paintAudio(slide);
        });
        a.addEventListener("pause", () => paintAudio(slide));
        const range = slide.querySelector(".slide-seek");
        if (range) {
          range.addEventListener("input", () => {
            const d = a.duration || 0;
            if (d) a.currentTime = (Number(range.value) / 1000) * d;
            paintAudio(slide);
          });
        }
        paintAudio(slide);
      });
      track.addEventListener("click", (e) => {
        const b = e.target.closest("[data-audio-toggle]");
        if (!b) return;
        const slide = b.closest(".carousel-slide");
        const a = slide && slide.querySelector("audio");
        if (!a) return;
        if (a.paused) a.play().catch(() => {});
        else a.pause();
      });
      document.addEventListener("visibilitychange", () => {
        if (!document.hidden) return;
        track.querySelectorAll("video, audio").forEach((m) => { try { m.pause(); } catch (_) {} });
      });
      requestAnimationFrame(syncVideo);
      syncVideo();

      // the slide currently sitting at the safe edge
      const slideAt = () => {
        const all = nodes();
        const safeL = parseFloat(car.style.getPropertyValue("--safe-l")) || 0;
        const x = track.scrollLeft;
        let best = 0, bestD = Infinity;
        all.forEach((sl, i) => {
          const d = Math.abs(sl.offsetLeft - x - safeL);
          if (d < bestD) { bestD = d; best = i; }
        });
        return { all, best, safeL };
      };
      // arrows go to the next/previous slide's own snap position, so mixed
      // widths page exactly one slide instead of a guessed distance
      let arrowIndex = null;
      const go = (dir) => {
        const { all, best, safeL } = slideAt();
        // a click during the previous animation counts from where that one is
        // heading, so two quick taps move two slides, not one
        const base = arrowIndex != null && performance.now() < arrowLock ? arrowIndex : best;
        const i = Math.max(0, Math.min(all.length - 1, base + dir));
        if (i === base) return;
        arrowIndex = i;
        arrowLock = performance.now() + 1200;
        track.scrollTo({ left: Math.max(0, all[i].offsetLeft - safeL), behavior: "smooth" });
      };
      const settle = () => { arrowLock = 0; arrowIndex = null; hop(); sync(); };
      if ("onscrollend" in window) track.addEventListener("scrollend", settle);
      else track.addEventListener("scroll", () => {
        clearTimeout(track._settleT);
        track._settleT = setTimeout(settle, 240);
      }, { passive: true });
      const sync = () => {
        if (!prev || !next) return;
        if (looping) { prev.disabled = false; next.disabled = false; return; }
        const max = track.scrollWidth - track.clientWidth - 2;
        prev.disabled = track.scrollLeft <= 2;
        next.disabled = track.scrollLeft >= max;
      };
      if (prev) prev.addEventListener("click", () => go(-1));
      if (next) next.addEventListener("click", () => go(1));
      let hopRaf = 0;
      track.addEventListener("scroll", () => {
        sync();
        if (syncVideo._raf) return;
        syncVideo._raf = requestAnimationFrame(() => {
          syncVideo._raf = 0;
          syncVideo();
          if (!looping) return;
          hop();
        });
      }, { passive: true });
      // a resize (or a rail changing the card's width) moves the safe column:
      // carry the strip with it, so the photo in view stays in the safe area
      let lastSafeL = null;
      const relayout = () => {
        bleed();
        const nowL = parseFloat(car.style.getPropertyValue("--safe-l")) || 0;
        if (looping) {
          // keep the same photo in view, re-aligned to the (new) safe edge
          const all = nodes();
          const x = track.scrollLeft;
          const ref = lastSafeL == null ? nowL : lastSafeL;
          let best = null;
          all.forEach((sl) => {
            const d = Math.abs(sl.offsetLeft - x - ref);
            if (!best || d < best.d) best = { sl, d };
          });
          if (best) {
            const target = Math.max(0, best.sl.offsetLeft - nowL);
            if (Math.abs(target - x) > 0.5) track.scrollLeft = target;
          }
        }
        lastSafeL = nowL;
        sync();
        if (typeof syncVideo === "function") requestAnimationFrame(syncVideo);
      };
      relayout();
      if ("ResizeObserver" in window) {
        try { new ResizeObserver(relayout).observe(wrap); } catch (_) {}
      }
      addEventListener("resize", relayout, { passive: true });
      // the lane eases over ~0.4s after a pick-up/drop; one frame event is not
      // enough to keep the strip's bleed in step, so follow it for a beat
      let burstRaf = 0, burstUntil = 0, burstKey = "";
      const burst = () => {
        const key = (car.style.getPropertyValue("--bl") + car.style.getPropertyValue("--br") + car.style.getPropertyValue("--safe-l") + car.style.getPropertyValue("--safe-r"));
        if (key !== burstKey) { burstKey = key; burstUntil = performance.now() + 260; }
        if (burstRaf) return;
        const step = () => {
          burstRaf = 0;
          relayout();
          if (performance.now() < burstUntil) burstRaf = requestAnimationFrame(step);
        };
        burstRaf = requestAnimationFrame(step);
      };
      addEventListener("lrdl:frame", burst);
      track.querySelectorAll("img").forEach((img) => {
        if (!img.complete) img.addEventListener("load", () => { sync(); }, { once: true });
      });
      requestAnimationFrame(sync);
      sync();
    });
    document.querySelectorAll("[data-media-player] [data-mp-toggle]").forEach((btn) => {
      if (btn.__wired) return;
      btn.__wired = true;
      btn.addEventListener("click", () => {
        const card = btn.closest("[data-media-player]");
        const on = !card.classList.contains("is-playing");
        if (on) {
          const pct = Number(card.dataset.pct) || 0;
          const total = Number(card.dataset.total) || 180;
          card.style.setProperty("--mp-left", Math.max(1, Math.round((1 - pct) * total)) + "s");
        }
        card.classList.toggle("is-playing", on);
        btn.setAttribute("aria-pressed", String(on));
        btn.setAttribute("aria-label", on ? "Pause" : "Play");
      });
    });
  }
  // Counters: one rAF per number, only when it is on screen and once.
  function wireCounters() {
    const run = (el) => {
      if (el.__counted) return;
      el.__counted = true;
      const to = Number(el.dataset.count) || 0;
      const dec = Number(el.dataset.dec) || 0;
      const pre = el.dataset.prefix || "";
      const suf = el.dataset.suffix || "";
      const fmt = (v) => pre + v.toLocaleString(undefined, { minimumFractionDigits: dec, maximumFractionDigits: dec }) + suf;
      if (DS.motionOff() || !to) { el.textContent = fmt(to); return; }
      const t0 = performance.now(), dur = 900;
      const step = () => {
        const p = Math.min(1, (performance.now() - t0) / dur);
        const e = 1 - Math.pow(1 - p, 3);
        el.textContent = fmt(to * e);
        if (p < 1) requestAnimationFrame(step);
        else {
          // land on the exact number with a little pop and a 3ms tick
          el.textContent = fmt(to);
          el.classList.add("is-landed");
          try { DS.haptic(3); } catch (_) {}
        }
      };
      requestAnimationFrame(step);
    };
    document.querySelectorAll("[data-count]").forEach((el) => {
      if (el.__wiredCount) return;
      el.__wiredCount = true;
      if (!("IntersectionObserver" in window)) { run(el); return; }
      new IntersectionObserver((es) => es.forEach((e) => { if (e.isIntersecting) run(el); }), { threshold: 0.4 }).observe(el);
    });
  }

  // Likes: a pressed heart, a burst, a little haptic, kept per id.
  function wireLikes() {
    document.querySelectorAll("[data-like]").forEach((btn) => {
      if (btn.__wiredLike) return;
      btn.__wiredLike = true;
      const base = Number(btn.dataset.likeCount) || 0;
      const key = "lrdl-like:" + (btn.dataset.likeId || location.pathname);
      const set = (on, quiet) => {
        btn.classList.toggle("is-liked", on);
        btn.setAttribute("aria-pressed", String(on));
        const n = base + (on ? 1 : 0);
        const c = btn.querySelector(".like-count");
        if (c) c.textContent = n;
        // the visible number is part of the name, so a screen reader hears the
        // new count after a tap instead of just "pressed"
        btn.setAttribute("aria-label", (btn.dataset.likeLabel || "Like") + ", " + n);
        if (!quiet) { try { DS.haptic(on ? [8, 26, 10] : 6); } catch (_) {} }
      };
      let saved = false;
      try { saved = localStorage.getItem(key) === "1"; } catch (_) {}
      if (saved) set(true, true);
      btn.addEventListener("click", () => {
        const on = !btn.classList.contains("is-liked");
        set(on);
        try { if (on) localStorage.setItem(key, "1"); else localStorage.removeItem(key); } catch (_) {}
        if (on) { btn.classList.remove("is-bursting"); void btn.offsetWidth; btn.classList.add("is-bursting"); }
      });
    });
  }

  const wireAll = () => { wireMedia(); wireMarquee(); wireCounters(); wireLikes(); };
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", wireAll);
  else setTimeout(wireAll, 0);
  window.addEventListener("lrdl:media", wireAll);
  UI.wireMedia = wireMedia;
  UI.wireMarquee = wireMarquee;
  UI.wireCounter = wireCounters;
  UI.wireLike = wireLikes;

  // UI.meta — the small dot-separated line
  UI.meta = ({ items = [], cls = "" } = {}) =>
    `<p class="meta ${cls}" data-lrdl>${items.map((i) => `<span>${typeof i === "string" ? esc(i) : i}</span>`).join("")}</p>`;

  // UI.list — bullets or numbers
  UI.list = ({ items = [], ordered = false, cls = "" } = {}) => {
    const tag = ordered ? "ol" : "ul";
    return `<${tag} class="list${ordered ? " ordered" : ""} ${cls}" data-lrdl>${items.map((i) => {
      if (typeof i === "string") return `<li>${esc(i)}</li>`;
      return `<li><b>${esc(i.title || "")}</b>${i.body ? `<span>${esc(i.body)}</span>` : ""}</li>`;
    }).join("")}</${tag}>`;
  };

  // UI.icon — one inline svg, currentColor
  UI.icon = (path = "", { size = 22, cls = "", label = "" } = {}) =>
    `<svg class="icon ${cls}" width="${size}" height="${size}" viewBox="0 0 24 24"${label ? ` role="img" aria-label="${esc(label)}"` : ' aria-hidden="true"'} data-lrdl>${path}</svg>`;

  // UI.spacer — explicit breathing room
  /* ── playful parts: a counter, an equaliser, a heart ────────────────── */
  // UI.counter — a number that counts up when it scrolls into view.
  UI.counter = ({ value = "0", label = "", note = "", cls = "" } = {}) => {
    const raw = String(value);
    const num = parseFloat(raw.replace(/[^0-9.\-]/g, "")) || 0;
    const prefix = (raw.match(/^[^0-9.\-]+/) || [""])[0];
    const suffix = (raw.match(/[^0-9.\-.]+$/) || [""])[0];
    const decimals = (raw.split(".")[1] || "").replace(/[^0-9]/g, "").length;
    return `<div class="counter ${cls}" data-lrdl>
      <b class="counter-num" data-count="${num}" data-prefix="${esc(prefix)}" data-suffix="${esc(suffix)}" data-dec="${decimals}">${esc(prefix)}0${esc(suffix)}</b>
      ${label ? `<span class="counter-label">${esc(label)}</span>` : ""}
      ${note ? `<span class="counter-note">${esc(note)}</span>` : ""}
    </div>`;
  };

  // UI.eq — an animated level meter (pure CSS, still under Reduce motion).
  UI.eq = ({ bars = 5, label = "Level", tone = "" } = {}) => {
    const n = Math.max(3, Math.min(12, Number(bars) || 5));
    return `<span class="eq ${tone}" role="img" aria-label="${esc(label)}" data-lrdl>` +
      Array.from({ length: n }, (_, i) => `<i style="--i:${i};--h:${0.35 + ((i * 37) % 60) / 100}"></i>`).join("") +
      `</span>`;
  };

  // UI.like — a heart with a burst; the count persists per id.
  UI.like = ({ count = 0, label = "Like", id = "" } = {}) => {
    const n = Number(count) || 0;
    return `<button class="like" type="button" data-like data-like-id="${esc(id)}" data-like-count="${n}" data-like-label="${esc(label)}" aria-pressed="false" aria-label="${esc(label)}, ${n}" data-lrdl>
      <span class="like-burst" aria-hidden="true">${"<i></i>".repeat(6)}</span>
      <svg class="like-heart" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 20s-7-4.4-7-9.3A4 4 0 0 1 12 7a4 4 0 0 1 7 3.7C19 15.6 12 20 12 20z"/></svg>
      <span class="like-label">${esc(label)}</span>
      <span class="like-count">${n}</span>
    </button>`;
  };

  UI.spacer = ({ size = "var(--s4)", cls = "" } = {}) =>
    `<div class="spacer ${cls}" style="height:${esc(size)}" aria-hidden="true" data-lrdl></div>`;

  const markup = (v) => typeof v === "string" && v.trim().startsWith("<");

  UI.metrics = ({ items = [] } = {}) =>
    `<div class="metrics" data-lrdl>${items.map((m) =>
      `<div class="metric${m.note ? " note" : ""}"><b>${esc(m.value)}</b><span>${esc(m.label)}</span></div>`).join("")}</div>`;

  UI.quote = ({ text = "", cite = "", role = "" } = {}) =>
    `<figure class="quote" data-lrdl>
      <blockquote><p>${esc(text)}</p></blockquote>
      ${cite ? `<figcaption><cite>${esc(cite)}</cite>${role ? `<span class="quote-role">${esc(role)}</span>` : ""}</figcaption>` : ""}
    </figure>`;

  UI.cta = ({ title = "", body = "", actions = "" } = {}) =>
    `<div class="cta" data-lrdl>
      <div class="cta-copy"><b>${esc(title)}</b>${body ? `<p>${esc(body)}</p>` : ""}</div>
      ${actions ? `<div class="cta-actions">${actions}</div>` : ""}
    </div>`;

  UI.steps = ({ items = [] } = {}) =>
    `<ol class="steps" data-lrdl>${items.map((s, i) =>
      `<li class="step"><span class="step-num" aria-hidden="true">${i + 1}</span><div><b>${esc(s.title)}</b>${s.body ? `<p>${esc(s.body)}</p>` : ""}</div></li>`).join("")}</ol>`;

  UI.code = ({ code = "", lang = "", copy = true } = {}) =>
    `<div class="code" data-code data-lrdl>
      <div class="code-head"><span>${esc(lang || "code")}</span>${copy ? `<button class="code-copy" type="button" data-copy aria-label="Copy code">Copy</button>` : ""}</div>
      <pre tabindex="0" aria-label="${esc(lang || "code")} sample"><code>${esc(code)}</code></pre>
    </div>`;

  UI.skeleton = ({ media = false, lines = 3, label = "Loading" } = {}) => {
    const widths = ["w90", "w75", "w60", "w40"];
    return `<div class="skeleton" data-lrdl role="status" aria-busy="true" aria-label="${esc(label)}">
      ${media ? '<div class="skeleton-media"></div>' : ""}
      ${Array.from({ length: Math.max(1, lines) }, (_, i) => `<div class="skeleton-line ${widths[i % 4]}"></div>`).join("")}
    </div>`;
  };

  // code copy
  document.addEventListener("click", async (e) => {
    const btn = e.target.closest("[data-copy]");
    if (!btn) return;
    const box = btn.closest(".code");
    const codeEl = box && box.querySelector("code");
    if (!codeEl) return;
    const text = codeEl.textContent;
    const done = () => {
      const was = btn.textContent;
      btn.textContent = "Copied";
      DS.haptic(8);
      setTimeout(() => { btn.textContent = was; }, 1400);
    };
    try {
      await navigator.clipboard.writeText(text);
      done();
    } catch (_) {
      // no clipboard permission — select the code and copy the old way
      const r = document.createRange();
      r.selectNodeContents(codeEl);
      const sel = getSelection();
      sel.removeAllRanges();
      sel.addRange(r);
      try { if (document.execCommand("copy")) done(); } catch (_) {}
    }
  });

  // the control a pop-up grows out of (and shrinks back into)
  let lastPress = null;
  document.addEventListener("pointerdown", (e) => {
    lastPress = (e.target.closest && e.target.closest("button, [data-open-modal], .btn, .chip, .pill")) || null;
  }, true);

  function sheetMorph(dlg, fromRect, reverse, done) {
    if (!dlg || !dlg.animate || !fromRect || DS.motionOff()) { if (done) done(); return null; }
    const to = dlg.getBoundingClientRect();
    if (!to.width || !to.height) { if (done) done(); return null; }
    const dx = fromRect.left + fromRect.width / 2 - (to.left + to.width / 2);
    const dy = fromRect.top + fromRect.height / 2 - (to.top + to.height / 2);
    const sx = Math.max(0.04, fromRect.width / to.width);
    const sy = Math.max(0.04, fromRect.height / to.height);
    const big = { transform: `translate(${dx}px, ${dy}px) scale(${sx}, ${sy})`, opacity: 0.35, borderRadius: "999px" };
    const flat = { transform: "none", opacity: 1, borderRadius: getComputedStyle(dlg).borderRadius };
    const frames = reverse ? [flat, big] : [big, flat];
    const anim = dlg.animate(frames, { duration: reverse ? 260 : 340, easing: DS.motion.soft, fill: "both" });
    anim.onfinish = () => { try { anim.cancel(); } catch (_) {} if (done) done(); };
    return anim;
  }

  function openModal(id) {
    const m = document.getElementById(id); if (!m || !m.hidden) return;
    clearTimeout(m._closeT);
    m.classList.remove("closing");
    m.hidden = false;
    const dlg = m.querySelector(".modal");
    const opener = (lastPress && lastPress.isConnected) ? lastPress
      : (document.activeElement && document.activeElement.closest && document.activeElement.closest("button, [data-open-modal], .btn"));
    m._from = opener ? opener.getBoundingClientRect() : null;
    m.classList.toggle("morph", !!m._from);
    sheetMorph(dlg, m._from, false);
    m._trap = DS.a11y.focusTrap(dlg, { onEscape: () => closeModal(id), returnTo: document.activeElement });
    m._trap.activate(); DS.haptic(6); DS.overshoot(dlg);
    overlay.push("modal:" + id, () => closeModal(id, true));
  }
  function closeModal(id, fromHistory) {
    const m = document.getElementById(id); if (!m || m.hidden) return;
    if (!fromHistory) overlay.drop("modal:" + id);
    if (m._trap) { m._trap.deactivate(); m._trap = null; }
    if (DS.motionOff()) { m.hidden = true; m.classList.remove("closing"); return; }
    const dlg = m.querySelector(".modal");
    const done = () => { m.hidden = true; m.classList.remove("closing"); m.classList.remove("morph"); };
    if (sheetMorph(dlg, m._from, true, done)) return;
    m.classList.add("closing");
    clearTimeout(m._closeT);
    m._closeT = setTimeout(done, 300);
  }
  UI.openModal = openModal;
  UI.closeModal = closeModal;

  // data grid: filter, sort, select
  document.addEventListener("input", (e) => {
    const q = e.target.closest("[data-dg-search]");
    if (!q) return;
    const dg = q.closest("[data-datagrid]");
    const term = q.value.trim().toLowerCase();
    let shown = 0;
    dg.querySelectorAll("tbody tr").forEach((tr) => {
      const hit = !term || tr.textContent.toLowerCase().includes(term);
      tr.hidden = !hit;
      if (hit) shown++;
    });
    const c = dg.querySelector("[data-dg-count]");
    if (c) c.textContent = shown + " rows";
  });
  document.addEventListener("click", (e) => {
    const th = e.target.closest("table.dg th[data-dg-sort]");
    if (th) {
      const table = th.closest("table");
      const bodyEl = table.tBodies[0];
      const idx = Number(th.dataset.dgSort);
      const dir = th.classList.contains("asc") ? -1 : 1;
      table.querySelectorAll("th").forEach((h) => h.classList.remove("asc", "desc"));
      th.classList.add(dir === 1 ? "asc" : "desc");
      [...bodyEl.rows]
        .sort((a, b) => {
          const x = a.cells[idx] ? a.cells[idx].textContent.trim() : "";
          const y = b.cells[idx] ? b.cells[idx].textContent.trim() : "";
          const nx = parseFloat(x), ny = parseFloat(y);
          const numeric = Number.isFinite(nx) && Number.isFinite(ny);
          return (numeric ? nx - ny : x.localeCompare(y)) * dir;
        })
        .forEach((r) => bodyEl.appendChild(r));
      return;
    }
    const p = e.target.closest("[data-page]");
    if (p && !p.disabled) {
      const nav = p.closest(".pager");
      nav.querySelectorAll("[data-page]").forEach((b) => {
        b.classList.toggle("on", b === p);
        b.setAttribute("aria-current", String(b === p));
      });
      return;
    }
    const row = e.target.closest("table.dg tbody tr");
    if (row && !e.target.closest("a, button")) row.classList.toggle("is-selected");
    const cf = e.target.closest("[data-confetti]");
    if (cf && !DS.motionOff()) {
      const r = cf.getBoundingClientRect();
      const colors = ["#ffc83d", "#8fe3b1", "#6fc3ff", "#c0491f", "#15130f"];
      for (let i = 0; i < 16; i++) {
        const bit = document.createElement("span");
        bit.className = "confetti-piece";
        bit.style.background = colors[i % colors.length];
        bit.style.left = r.left + r.width / 2 + "px";
        bit.style.top = r.top + r.height / 2 + "px";
        document.body.appendChild(bit);
        const dx = (Math.random() - 0.5) * 220, dy = -60 - Math.random() * 140, rot = Math.random() * 540 - 270;
        const a = bit.animate([
          { transform: "translate(0,0) rotate(0)", opacity: 1 },
          { transform: `translate(${dx}px, ${dy}px) rotate(${rot}deg)`, opacity: 1, offset: 0.6 },
          { transform: `translate(${dx * 1.15}px, ${dy + 180}px) rotate(${rot * 1.2}deg)`, opacity: 0 },
        ], { duration: 800 + Math.random() * 400, easing: "cubic-bezier(.2,.7,.3,1)" });
        a.onfinish = () => bit.remove();
      }
    }
  });

  // rating: click a star and the row fills up to it
  document.addEventListener("click", (e) => {
    const star = e.target.closest("[data-rate]");
    if (!star) return;
    const row = star.closest("[data-rating]");
    const n = Number(star.dataset.rate);
    row.querySelectorAll("[data-rate]").forEach((b) => {
      const on = Number(b.dataset.rate) <= n;
      b.classList.toggle("on", on);
      b.setAttribute("aria-checked", String(Number(b.dataset.rate) === n));
    });
    const v = row.querySelector("[data-rating-value]");
    if (v) v.textContent = n + "/" + row.querySelectorAll("[data-rate]").length;
    DS.haptic(8);
  });
  // swatches: click to copy the hex
  document.addEventListener("click", (e) => {
    const sw = e.target.closest("[data-hex]");
    if (!sw || !sw.classList.contains("swatch")) return;
    const hex = sw.dataset.hex;
    const done = () => { if (DS.toast) DS.toast({ text: "Copied to clipboard", tone: "ok" }); };
    if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(hex).then(done).catch(done);
    else done();
  });

  // tabs + modal runtimes
  document.addEventListener("click", (e) => {
    const tab = e.target.closest("[data-tab]");
    if (tab) {
      const root = tab.closest("[data-tabs]");
      root.querySelectorAll("[data-tab]").forEach((x) => x.setAttribute("aria-selected", String(x === tab)));
      root.querySelectorAll("[data-tabpanel]").forEach((p) => {
        const on = p.dataset.tabpanel === tab.dataset.tab;
        p.classList.toggle("on", on);
        if (on) DS.overshoot(p);
      });
      return;
    }
    const c = e.target.closest("[data-modal-close]");
    if (c) { const bd = c.closest(".modal-backdrop"); if (bd) closeModal(bd.id); return; }
    if (e.target.classList && e.target.classList.contains("modal-backdrop")) closeModal(e.target.id);
  });

  window.DS = DS;
  window.UI = UI;
})();
