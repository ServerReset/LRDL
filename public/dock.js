/* LRDL dock — a movable floating bar.
   Modelled on the front door's dock: drag it to any edge; it snaps, reorients
   between a horizontal text bar (top/bottom) and a vertical icon rail
   (left/right), and reflows the page content out of its lane. The settings are
   the same element expanding into a card. Load after ui.js. */
(() => {
  "use strict";

  const DS = window.DS;
  if (!DS || !window.UI) return;
  const UI = window.UI;
  const esc = DS.esc;
  const clamp = (n, a, b) => Math.max(a, Math.min(b, n));
  const GEAR = '<circle cx="12" cy="12" r="3.2"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.9l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.9-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.9.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.9 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.9l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.9.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.9-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.9V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z"/>';

  UI.dock = (config = {}) => {
    const {
      items = [], label = "Site", settingsTitle = "Settings",
      appSettings = [], appSettingsTitle = "This app",
      sections = [], components = "", defaultEdge = "bottom",
      autoNav = false, navSelector = "section[id]",
      onSettingsChange = () => {},
    } = config;
    const P = DS.prefs;
    // Default edge by device shape: phones get the bottom, computers the top,
    // and a landscape tablet the side. A dragged/stored edge always wins.
    function defaultEdgeForViewport() {
      const w = innerWidth, h = innerHeight;
      if (w >= 1024) return "top";          // computer
      if (w <= 640) return "bottom";        // phone
      return w > h ? "right" : "bottom";    // landscape tablet → side
    }
    let edge = P.stored("edge") || defaultEdgeForViewport();
    if (!["top", "bottom", "left", "right"].includes(edge)) edge = "bottom";
    let vertical = edge === "left" || edge === "right";

    /* ── DOM ──────────────────────────────────────────────────────────── */
    const nav = document.createElement("nav");
    nav.className = "dock";
    nav.dataset.edge = edge;
    nav.setAttribute("aria-label", label);
    nav.style.setProperty("--dx", "0px");
    nav.style.setProperty("--dy", "0px");
    const links = "";
    const appHTML = appSettings.length
      ? `<fieldset class="set-group"><legend>${esc(appSettingsTitle)}</legend>${appSettings.map((s) => UI.switch({ id: `lrdl-app-${esc(s.id)}`, label: s.label, hint: s.hint || "", checked: !!s.checked })).join("")}</fieldset>`
      : "";
    nav.innerHTML = `
      <div class="dock-bar"><span class="dock-highlight" aria-hidden="true"></span>${links}
        <button class="dock-gear" type="button" aria-label="${esc(settingsTitle)}" aria-expanded="false" aria-controls="lrdl-settings"><svg class="dock-icon" viewBox="0 0 24 24" aria-hidden="true">${GEAR}</svg></button>
      </div>
      <section class="dock-settings" id="lrdl-settings" aria-label="${esc(settingsTitle)}" hidden>
        <div class="settings-head"><h2>${esc(settingsTitle)}</h2><button class="sheet-close" type="button" aria-label="Close settings">×</button></div>
        <fieldset class="set-group"><legend>Theme</legend>
          <div class="segset" data-pref="theme"><button type="button" data-theme-choice="auto">Auto</button><button type="button" data-theme-choice="light">Light</button><button type="button" data-theme-choice="dark">Dark</button></div>
        </fieldset>
        <fieldset class="set-group"><legend>Palette</legend>
          <div class="segset" data-pref="palette"><button type="button" data-palette-choice="default">Default</button><button type="button" data-palette-choice="blueprint">Blueprint</button><button type="button" data-palette-choice="newsprint">Newsprint</button></div>
        </fieldset>
        <fieldset class="set-group"><legend>Accessibility</legend>
          ${UI.switch({ id: "lrdl-motion", label: "Reduce motion", hint: "No confetti, floats or springs" })}
          ${UI.switch({ id: "lrdl-contrast", label: "High contrast", hint: "Stronger borders, black on white" })}
          ${UI.switch({ id: "lrdl-invert", label: "Invert colours", hint: "Full-page colour inversion" })}
          ${UI.switch({ id: "lrdl-haptics", label: "Haptics", hint: "Vibration on taps and snaps" })}
        </fieldset>
        <fieldset class="set-group"><legend>Bar edge</legend>
          <div class="segset" data-pref="edge"><button type="button" data-edge-choice="bottom">Bottom</button><button type="button" data-edge-choice="top">Top</button><button type="button" data-edge-choice="left">Left</button><button type="button" data-edge-choice="right">Right</button></div>
        </fieldset>
        ${appHTML}
        <p class="fine">Stays in this browser. No account, no cookies from this panel.</p>
      </section>`;
    document.body.appendChild(nav);
    const zone = document.createElement("div");
    zone.className = "dock-zone";
    zone.hidden = true;
    document.body.appendChild(zone);
    document.body.classList.add("has-dock");
    document.documentElement.classList.add("has-dock");
    document.body.dataset.edge = edge;
    document.documentElement.dataset.edge = edge;

    const bar = nav.querySelector(".dock-bar");
    const gear = nav.querySelector(".dock-gear");
    const panel = nav.querySelector(".dock-settings");
    const closeBtn = panel.querySelector(".sheet-close");
    const highlight = nav.querySelector(".dock-highlight");
    const trap = DS.a11y.focusTrap(panel, { onEscape: close, returnTo: gear });

    /* ── state ────────────────────────────────────────────────────────── */
    let expanded = false;
    let pos = { x: 0, y: 0, w: 0, h: 0 };
    let lastH = null;              // cached horizontal dims
    let snapAnim = null, morphAnim = null, morphAnims = null, morphEnd = null, morphTimer = 0;
    let drag = null, suppressClick = false, vx = 0, vy = 0, lastX = 0, lastY = 0, lastT = 0;
    let spyLocked = 0, alongRaf = 0, alongPasses = 0, settingsAnim = null;
    // Dodge is standard: every component carries data-lrdl. The dock shifts each
    // one out of its lane automatically; `components` can add more.
    const DODGE_DEFAULT = "[data-lrdl], .kicker, .h2, .section-lead, .section-note, .cluster, .btns, .tags, .field-row";
    let componentEls = [];
    function collectComponents() {
      const sel = components ? DODGE_DEFAULT + ", " + components : DODGE_DEFAULT;
      return [...new Set([...document.querySelectorAll(sel)])];
    }
    function refreshComponents() {
      componentEls = collectComponents();
      componentEls.forEach((el) => el.classList.add("lrdl-lane-target"));
    }
    refreshComponents();

    /* ── nav items: given, or auto-generated from the page sections ───── */
    let itemEls = [];
    let spyEls = [];
    function collectItems() {
      if (!autoNav) return items.slice();
      const sel = typeof autoNav === "string" ? autoNav : navSelector;
      return [...document.querySelectorAll(sel)].map((el) => {
        const h = el.querySelector(".h2, h2");
        return {
          href: "#" + el.id,
          label: el.getAttribute("data-nav") || (h ? h.textContent.trim() : el.id),
          icon: el.getAttribute("data-icon") || "",
        };
      });
    }
    // A page with a single section doesn't need a nav: hide the bar entirely
    // and give the page its space back.
    let singleHidden = false;
    function applySingleSection() {
      const hide = !!(autoNav && collectItems().length <= 1);
      if (hide === singleHidden) return;
      singleHidden = hide;
      nav.style.display = hide ? "none" : "";
      document.body.classList.toggle("has-dock", !hide);
      document.documentElement.classList.toggle("has-dock", !hide);
      if (hide) {
        ["top", "bottom", "x", "y"].forEach((k) => document.body.style.setProperty("--dock-clear-" + k, "0px"));
        document.body.style.removeProperty("--lrdl-lane");
        delete document.body.dataset.lrdlLane;
      } else {
        applyBodyEdge();
        fitDock();
      }
    }

    function renderLinks() {
      bar.querySelectorAll(".dock-link").forEach((a) => a.remove());
      const list = collectItems();
      list.forEach((it) => {
        const a = document.createElement("a");
        a.className = "dock-link";
        a.href = it.href;
        a.innerHTML = it.icon
          ? `<svg class="dock-icon" viewBox="0 0 24 24" aria-hidden="true">${it.icon}</svg><span class="dock-text">${esc(it.label)}</span>`
          : `<span class="dock-text">${esc(it.label)}</span>`;
        bar.insertBefore(a, gear);
        a.addEventListener("click", (ev) => {
          const id = (it.href || "").replace(/^#/, "");
          const target = id ? document.getElementById(id) : null;
          if (target) {
            ev.preventDefault();
            target.scrollIntoView({ behavior: DS.motionOff() ? "auto" : "smooth", block: "start" });
            try { history.replaceState(null, "", it.href); } catch (_) {}
          }
          spyLocked = performance.now() + 900;
          setActive(a, true);
        });
      });
      itemEls = [...bar.querySelectorAll(".dock-link")];
      spyEls = list.map((it) => document.querySelector(it.href)).filter(Boolean);
      if (!activeNow() && itemEls[0]) setActive(itemEls[0], true);
      applySingleSection();
    }

    /* ── geometry ─────────────────────────────────────────────────────── */
    // The visible area, not the layout viewport: a phone's URL bar changes
    // innerHeight while you scroll, and a bar that chases it looks jumpy.
    function viewportBox() {
      const vv = window.visualViewport;
      const zoomed = vv && Math.abs((vv.scale || 1) - 1) > 0.01;
      return {
        w: innerWidth,
        h: vv && !zoomed ? vv.height : innerHeight,
      };
    }
    function targetFor(e, w, h) {
      const m = 14;
      const { w: vw, h: vh } = viewportBox();
      let x, y;
      if (e === "top") { x = (vw - w) / 2; y = m; }
      else if (e === "bottom") { x = (vw - w) / 2; y = vh - h - m; }
      else if (e === "left") { x = m; y = (vh - h) / 2; }
      else { x = vw - w - m; y = (vh - h) / 2; }
      const pad = 8;
      return { x: clamp(x, pad, Math.max(pad, vw - w - pad)), y: clamp(y, pad, Math.max(pad, vh - h - pad)) };
    }

    function dockDims(v) {
      if (nav.classList.contains("is-overflow")) return { w: nav.offsetWidth, h: nav.offsetHeight };
      const its = [...nav.querySelectorAll(".dock-link, .dock-gear")];
      if (!its.length) return { w: nav.offsetWidth, h: nav.offsetHeight };
      const cs = getComputedStyle(nav);
      const gap = parseFloat(cs.columnGap || cs.gap) || 3;
      const pad = (parseFloat(cs.getPropertyValue("--dock-pad")) || 7) * 2;
      const border = (parseFloat(cs.borderLeftWidth) || 0) * 2;
      const n = its.length;
      if (v) {
        const size = parseFloat(cs.getPropertyValue("--dock-item")) || 50;
        return { w: Math.round(size + pad + border), h: Math.round(n * size + gap * (n - 1) + pad + border) };
      }
      if (vertical && lastH) return lastH;
      const widths = its.map((i) => i.offsetWidth);
      const heights = its.map((i) => i.offsetHeight);
      const d = { w: Math.round(widths.reduce((a, b) => a + b, 0) + gap * (n - 1) + pad + border), h: Math.round(Math.max(...heights) + pad + border) };
      lastH = d;
      return d;
    }

    function applyBodyEdge() {
      document.body.dataset.edge = edge;
      document.documentElement.dataset.edge = edge;
      document.body.style.setProperty("--dock-h", pos.h + "px");
      document.body.style.setProperty("--dock-w", pos.w + "px");
      // real clearance from the viewport edge to the bar (bar size + its 14px inset)
      const horizontal = edge === "left" || edge === "right";
      document.body.style.setProperty("--dock-clear-x", horizontal ? pos.w + 14 + "px" : "0px");
      document.body.style.setProperty("--dock-clear-y", horizontal ? "0px" : pos.h + 14 + "px");
      document.body.style.setProperty("--dock-clear-bottom", edge === "bottom" ? pos.h + 14 + "px" : "0px");
      document.body.style.setProperty("--dock-clear-top", edge === "top" ? pos.h + 14 + "px" : "0px");
      // HARD LANE: a docked side bar reserves its column, always. The page
      // reflows around it, so nothing can ever overlap it. The expanded card
      // overrides this with its own width via dockLane().
      if (!expanded) {
        if (horizontal) {
          document.body.style.setProperty("--lrdl-lane", pos.w + "px");
          document.body.dataset.lrdlLane = edge;
        } else {
          document.body.style.removeProperty("--lrdl-lane");
          delete document.body.dataset.lrdlLane;
        }
      }
      // a brand bar above the dock changes the toast lane
      if (window.UI && window.UI.measureBottombar) window.UI.measureBottombar();
    }

    function instantLane(fn) {
      document.body.classList.add("lane-instant");
      fn();
      void document.body.offsetWidth;
      requestAnimationFrame(() => document.body.classList.remove("lane-instant"));
    }

    // quick geometry audit for the console: overlap counts + lane state
    function shellAudit() {
      const d = nav.getBoundingClientRect();
      let visible = 0, boxes = 0;
      componentEls.forEach((el) => {
        if (el.closest(".dock")) return;
        const r = el.getBoundingClientRect();
        if (!r.width || !r.height) return;
        const hit = r.left < d.right - 1 && r.right > d.left + 1 && r.bottom > d.top + 1 && r.top < d.bottom - 1;
        if (!hit) return;
        boxes += 1;
        const l = Math.max(r.left, 0), rr = Math.min(r.right, innerWidth);
        const t = Math.max(r.top, 0), bb = Math.min(r.bottom, innerHeight);
        if (rr > l && bb > t && l < d.right - 1 && rr > d.left + 1 && bb > d.top + 1 && t < d.bottom - 1) visible += 1;
      });
      return {
        edge,
        lane: document.body.dataset.lrdlLane || null,
        bar: { top: Math.round(d.top), bottom: Math.round(d.bottom), left: Math.round(d.left), right: Math.round(d.right) },
        visible, boxes,
      };
    }

    function setBox(x, y) {
      nav.style.setProperty("--dx", x + "px");
      nav.style.setProperty("--dy", y + "px");
    }

    /* ── snap (move in the current shape) ─────────────────────────────── */
    function snap(x, y, done) {
      const move = startMove();
      if (snapAnim) { try { snapAnim.cancel(); } catch (_) {} }
      let sx = pos.x, sy = pos.y;
      try {
        const m = new DOMMatrixReadOnly(getComputedStyle(nav).transform === "none" ? "" : getComputedStyle(nav).transform);
        sx = m.m41 || sx; sy = m.m42 || sy;
      } catch (_) {}
      const finish = () => { nav.style.transition = "none"; setBox(x, y); void nav.offsetWidth; nav.style.transition = ""; endMove(move); };
      if (DS.motionOff()) { setBox(x, y); if (done) done(); endMove(move); return; }
      const dist = Math.hypot(x - sx, y - sy);
      const ms = dist < 10 ? 1 : (dist < 260 ? 560 : 640);
      const ez = dist < 260 ? "cubic-bezier(0.3, 1.18, 0.6, 1)" : "cubic-bezier(0.22, 1, 0.36, 1)";
      snapAnim = nav.animate([
        { transform: `translate3d(${sx}px, ${sy}px, 0) scale(1.03)` },
        { transform: `translate3d(${x}px, ${y}px, 0) scale(1)` },
      ], { duration: ms, easing: ez });
      snapAnim.onfinish = () => { snapAnim = null; finish(); if (done) done(); moveHighlight(activeNow(), true); };
    }

    function startMove() { nav.classList.add("is-moving"); const id = (startMove.id = (startMove.id || 0) + 1); setTimeout(() => { if (id === startMove.id) nav.classList.remove("is-moving"); }, 2400); return id; }
    function endMove() { /* no-op; visual only */ }

    /* ── morph (reorient horizontal <-> vertical) ─────────────────────── */
    function morph(targetVertical) {
      // Orientation change, cleanly: the container alone animates from its old
      // box to the final box (rounded rect, never a circle), while its items
      // fade out and back in at the end. No duplicated bar, no stretched icons,
      // and the final geometry is computed once — nothing snaps afterwards.
      const DUR = 280;
      const first = nav.getBoundingClientRect();
      const content = nav.querySelector(".dock-bar") || nav;
      const its = [...nav.querySelectorAll(".dock-link, .dock-gear")];

      vertical = targetVertical;
      nav.classList.toggle("is-vertical", targetVertical);
      nav.dataset.edge = edge;
      fitDock();
      const w = nav.offsetWidth;
      const h = nav.offsetHeight;
      const dest = targetFor(edge, w, h);

      nav.classList.add("no-anim", "is-morphing");
      nav.style.setProperty("--dx", dest.x + "px");
      nav.style.setProperty("--dy", dest.y + "px");
      void nav.offsetWidth;
      nav.classList.remove("no-anim");
      pos = { x: dest.x, y: dest.y, w, h };

      if (morphAnims) { morphAnims.forEach((a) => { try { a.cancel(); } catch (_) {} }); morphAnims = null; }
      if (morphAnim) { try { morphAnim.cancel(); } catch (_) {} }
      const active = activeNow();
      if (active) { active.style.transition = "none"; active.style.background = "var(--ink)"; }
      if (highlight) highlight.style.opacity = "0";

      const finish = () => {
        if (morphAnim) { try { morphAnim.cancel(); } catch (_) {} morphAnim = null; }
        nav.classList.remove("is-morphing");
        if (active) active.style.background = "";
        if (highlight) highlight.style.opacity = "";
        if (!targetVertical) lastH = { w, h };
        applyBodyEdge();
        resetDodge();
        layoutAlong();
        moveHighlight(activeNow(), true);
        if (!DS.motionOff()) {
          const reveal = content.animate([
            { opacity: 0, transform: "scale(0.985)" },
            { opacity: 1, transform: "scale(1)" },
          ], { duration: 200, easing: "cubic-bezier(0.3, 1.2, 0.4, 1)" });
          setTimeout(() => { try { reveal.cancel(); } catch (_) {} }, 260);
        }
        content.style.opacity = "";
      };

      if (DS.motionOff()) { finish(); return { w, h }; }

      content.style.opacity = "0";
      morphAnim = nav.animate([
        { width: first.width + "px", height: first.height + "px", transform: `translate(${first.left}px, ${first.top}px)`, borderRadius: "22px" },
        { width: w + "px", height: h + "px", transform: `translate(${dest.x}px, ${dest.y}px)`, borderRadius: targetVertical ? "30px" : "22px" },
      ], { duration: DUR, easing: "cubic-bezier(0.3, 1.1, 0.4, 1)", fill: "both" });
      morphAnim.onfinish = finish;
      morphEnd = finish;
      morphTimer = setTimeout(() => { morphTimer = 0; const f = morphEnd; morphEnd = null; if (f) f(); }, DUR + 80);
      return { w, h };
    }

    // Dynamic sizing — no breakpoints. A horizontal bar shows labels only while
    // the labelled row actually fits; otherwise it falls back to icons and
    // shrinks the icons until they fit. A vertical rail always uses icons and
    // shrinks until it fits the viewport height.
    function fitDock() {
      if (!nav) return;
      const vv = window.visualViewport;
      const vw = innerWidth;
      const vh = vv && Math.abs((vv.scale || 1) - 1) < 0.01 ? vv.height : innerHeight;
      nav.classList.remove("is-condensed");
      nav.classList.remove("is-overflow");
      if (vertical) {
        nav.style.setProperty("--dock-item", "40px");
        if (nav.querySelector(".dock-bar").scrollHeight > vh - 32) nav.classList.add("is-overflow");
        return;
      }
      nav.style.setProperty("--dock-item", "46px");
      if (nav.scrollWidth <= vw - 16) return;      // labels fit
      nav.classList.add("is-condensed");
      if (nav.scrollWidth > vw - 16) nav.classList.add("is-overflow");
    }

    /* ── place: move to an edge, reorienting if needed ────────────────── */
    function place(e, animate) {
      if (!nav) return;
      // never re-place mid-morph: finish the animation, then act on the result
      if (morphEnd) {
        clearTimeout(morphTimer);
        morphTimer = 0;
        const f = morphEnd;
        morphEnd = null;
        f();
      }
      // While the card is open the bar isn't there: move the card instead of
      // collapsing it. (The auto-nav observer calls place() on every DOM change —
      // a toast appearing must not shrink the settings panel back to a bar.)
      if (expanded) {
        edge = e;
        nav.dataset.edge = e;
        P.set("edge", e);
        reflect();
        const t = cardTarget();
        settleCard(t);
        applyBodyEdge();
        dockLane(edge, t.w);
        return;
      }
      edge = e;
      nav.dataset.edge = e;
      const targetV = e === "left" || e === "right";
      const wasV = vertical;
      if (animate) P.set("edge", e);
      reflect();
      if (!animate || DS.motionOff()) {
        vertical = targetV;
        nav.classList.toggle("is-vertical", vertical);
        fitDock();
        const dims = dockDims(vertical);
        pos = { x: 0, y: 0, w: dims.w, h: dims.h };
        const t = targetFor(e, dims.w, dims.h);
        pos.x = t.x; pos.y = t.y;
        nav.classList.add("no-anim");
        setBox(t.x, t.y);
        void nav.offsetWidth;
        nav.classList.remove("no-anim");
        if (!vertical) lastH = dims;
        applyBodyEdge();
        resetDodge();
        layoutAlong();
        requestAnimationFrame(() => moveHighlight(activeNow(), true));
        return;
      }
      if (targetV !== wasV) {
        // reserve the destination lane *before* the bar travels, so the page
        // makes room first and the bar then slides into its spot. Instant: a
        // slow padding transition would leave content under the bar while it
        // arrives.
        instantLane(() => {
          if (targetV) {
            const laneW = dockDims(true).w;
            document.body.style.setProperty("--lrdl-lane", laneW + "px");
            document.body.dataset.lrdlLane = e;
          } else {
            document.body.style.removeProperty("--lrdl-lane");
            delete document.body.dataset.lrdlLane;
          }
        });
        vertical = targetV;
        DS.haptic([10, 16, 10]);
        morph(targetV);
        return;
      }
      // same shape: reserve the lane instantly, then snap into place
      const dims = dockDims(vertical);
      const t = targetFor(e, dims.w, dims.h);
      pos = { x: t.x, y: t.y, w: dims.w, h: dims.h };
      instantLane(() => applyBodyEdge());
      snap(t.x, t.y, () => layoutAlong());
    }

    /* ── reflow: shift page boxes out of a vertical dock's lane ───────── */
    function clearDodge(el) {
      const had = el.__insetX || el.__insetY || el.classList.contains("beside-left")
        || el.classList.contains("beside-right") || el.classList.contains("beside-top")
        || el.classList.contains("beside-bottom");
      if (!had) return false;
      el.__insetX = 0; el.__insetY = 0;
      el.style.removeProperty("--lane-x");
      el.style.removeProperty("--lane-y");
      el.classList.remove("beside-left", "beside-right", "beside-top", "beside-bottom");
      return true;
    }

    // Universal dodge: whichever edge the bar is on, every component it
    // overlaps moves out of its lane by exactly the overlap, on that axis.
    // The needed inset is measured once when the element enters the band and
    // cached — re-measuring on every scroll read mid-transition rects and made
    // the whole page twitch. Nested components don't compound (the outer wins).
    let dodgeEpoch = 0;
    function resetDodge() {
      dodgeEpoch += 1;
      componentEls.forEach((el) => { el.__need = null; });
    }

    function layoutAlong() {
      alongRaf = 0;
      if (!componentEls.length) return;
      // Side docks reserve space with the body lane; shifting elements too
      // would double up during the padding transition. Only a top/bottom bar
      // needs element dodging, and only for fixed/sticky things.
      if (expanded || edge === "left" || edge === "right") {
        componentEls.forEach((el) => { clearDodge(el); el.__need = null; });
        return;
      }
      const pad = 24;
      // the hard drop shadow is part of the component's footprint
      const shadow = parseFloat(getComputedStyle(document.documentElement).getPropertyValue("--shadow-extent")) || 6;
      const d = nav.getBoundingClientRect();
      const horizontal = edge === "left" || edge === "right";
      const epoch = dodgeEpoch;
      let changed = false;
      componentEls.forEach((el) => {
        if (el.parentElement && el.parentElement.closest(".lrdl-lane-target")) return;
        const r = el.getBoundingClientRect();
        const curX = el.__insetX || 0;
        const curY = el.__insetY || 0;
        const left = r.left - curX;
        const right = r.right + curX + shadow;
        const top = r.top - curY;
        const bottom = r.bottom + curY + shadow;
        const inBand = horizontal
          ? bottom > d.top - pad && top < d.bottom + pad
          : right > d.left - pad && left < d.right + pad;
        if (!inBand) {
          if (clearDodge(el)) changed = true;
          el.__need = null;
          el.__epoch = epoch;
          return;
        }
        if (el.__epoch !== epoch || el.__need == null) {
          el.__epoch = epoch;
          if (horizontal) {
            el.__need = edge === "left"
              ? Math.max(0, Math.ceil(d.right + pad - left))
              : Math.max(0, Math.ceil(right - (d.left - pad)));
          } else {
            // in-flow content is already clear of a top/bottom bar (body
            // padding); only sticky/fixed elements can really sit under it
            const positioned = el.__pos || (el.__pos = getComputedStyle(el).position);
            const floats = positioned === "fixed" || positioned === "sticky";
            el.__need = !floats
              ? 0
              : (edge === "top"
                ? Math.max(0, Math.ceil(d.bottom + pad - top))
                : Math.max(0, Math.ceil(bottom - (d.top - pad))));
          }
        }
        const want = el.__need || 0;
        const wantX = horizontal ? want : 0;
        const wantY = horizontal ? 0 : want;
        if (wantX !== curX || wantY !== curY) {
          el.__insetX = wantX;
          el.__insetY = wantY;
          if (wantX) el.style.setProperty("--lane-x", wantX + "px"); else el.style.removeProperty("--lane-x");
          if (wantY) el.style.setProperty("--lane-y", wantY + "px"); else el.style.removeProperty("--lane-y");
          changed = true;
        }
        el.classList.toggle("beside-left", wantX > 0 && edge === "left");
        el.classList.toggle("beside-right", wantX > 0 && edge === "right");
        el.classList.toggle("beside-top", wantY > 0 && edge === "top");
        el.classList.toggle("beside-bottom", wantY > 0 && edge === "bottom");
      });
      if (changed && alongPasses < 3) { alongPasses += 1; queueAlong(); } else { alongPasses = 0; }
    }
    function queueAlong() { if (!alongRaf) alongRaf = requestAnimationFrame(layoutAlong); }

    /* ── highlight + scroll spy ───────────────────────────────────────── */
    function moveHighlight(link, instant) {
      if (!link || !highlight) return;
      if (instant) highlight.style.transition = "none";
      highlight.style.width = link.offsetWidth + "px";
      highlight.style.height = link.offsetHeight + "px";
      highlight.style.transform = `translate(${link.offsetLeft}px, ${link.offsetTop}px)`;
      if (instant) { void highlight.offsetWidth; highlight.style.transition = ""; }
    }
    function activeNow() { return nav.querySelector('.dock-link[aria-current="page"]'); }
    function revealActiveItem(link) {
      const barEl = nav.querySelector(".dock-bar");
      if (!barEl || !link || !nav.classList.contains("is-overflow")) return;
      const smooth = DS.motionOff() ? "auto" : "smooth";
      if (nav.classList.contains("is-vertical")) {
        const top = link.offsetTop, h = link.offsetHeight;
        if (top < barEl.scrollTop) barEl.scrollTo({ top, behavior: smooth });
        else if (top + h > barEl.scrollTop + barEl.clientHeight) barEl.scrollTo({ top: top + h - barEl.clientHeight, behavior: smooth });
      } else {
        const left = link.offsetLeft, w = link.offsetWidth;
        if (left < barEl.scrollLeft) barEl.scrollTo({ left, behavior: smooth });
        else if (left + w > barEl.scrollLeft + barEl.clientWidth) barEl.scrollTo({ left: left + w - barEl.clientWidth, behavior: smooth });
      }
    }
    function setActive(link, animate) {
      if (!link) return;
      nav.querySelectorAll(".dock-link").forEach((a) => { if (a === link) a.setAttribute("aria-current", "page"); else a.removeAttribute("aria-current"); });
      moveHighlight(link, !animate);
      revealActiveItem(link);
    }
    let spyRaf = 0;
    function spy() {
      spyRaf = 0;
      if (!spyEls.length || performance.now() < spyLocked) return;
      const marker = innerHeight * 0.4;
      const DEAD = 28; // hysteresis: don't flip the highlight right at a boundary
      let idx = 0;
      spyEls.forEach((el, i) => { if (el.getBoundingClientRect().top <= marker) idx = i; });
      const current = nav.querySelector('.dock-link[aria-current="page"]');
      const curId = current ? (current.getAttribute("href") || "").slice(1) : "";
      const curIdx = spyEls.findIndex((s) => s.id === curId);
      if (curIdx >= 0 && Math.abs(idx - curIdx) === 1) {
        const boundary = spyEls[Math.max(idx, curIdx)].getBoundingClientRect().top;
        if (Math.abs(boundary - marker) < DEAD) idx = curIdx;
      }
      const cur = spyEls[idx];
      const link = [...nav.querySelectorAll(".dock-link")].find((a) => a.getAttribute("href") === "#" + cur.id);
      if (link && link.getAttribute("aria-current") !== "page") setActive(link, true);
      if (drag && zone && !zone.hidden) paintZone();
    }
    function queueSpy() { if (!spyRaf) spyRaf = requestAnimationFrame(spy); }
    document.addEventListener("scroll", queueSpy, { passive: true, capture: true });
    addEventListener("resize", queueSpy, { passive: true });

    /* ── drag + choose edge ───────────────────────────────────────────── */
    function chooseEdge() {
      const gaps = { top: pos.y, bottom: innerHeight - pos.y - pos.h, left: pos.x, right: innerWidth - pos.x - pos.w };
      const nearest = Object.keys(gaps).sort((a, b) => gaps[a] - gaps[b])[0];
      if (gaps[nearest] < 50) return nearest;
      const speed = Math.hypot(vx, vy);
      if (speed > 0.35) { if (Math.abs(vx) > Math.abs(vy)) return vx > 0 ? "right" : "left"; return vy > 0 ? "bottom" : "top"; }
      return nearest;
    }
    // paint the live preview: a translucent copy of the bar in its target spot,
    // with the highlight on the section you're currently on
    function paintZone() {
      if (!zone || zone.hidden) return;
      const v = zone.dataset.edge === "left" || zone.dataset.edge === "right";
      const copy = [...nav.querySelectorAll(".dock-link, .dock-gear")]
        .map((el) => el.cloneNode(true))
        .map((el) => { el.removeAttribute("id"); el.removeAttribute("aria-current"); el.removeAttribute("tabindex"); return el.outerHTML; })
        .join("");
      const active = activeNow();
      const activeIdx = active ? [...nav.querySelectorAll(".dock-link")].indexOf(active) : 0;
      zone.innerHTML = `<span class="dock-highlight"></span>` + copy;
      if (v) zone.classList.add("is-vertical"); else zone.classList.remove("is-vertical");
      const hz = zone.querySelector(".dock-highlight");
      const target = zone.querySelectorAll(".dock-link")[activeIdx];
      if (hz && target) {
        hz.style.width = target.offsetWidth + "px";
        hz.style.height = target.offsetHeight + "px";
        hz.style.transform = `translate(${target.offsetLeft}px, ${target.offsetTop}px)`;
        hz.style.opacity = "1";
      }
    }
    function showZone(e) {
      if (!zone) return;
      if (zone.dataset.edge !== e) {
        zone.dataset.edge = e;
        const v = e === "left" || e === "right";
        const dims = dockDims(v);
        const t = targetFor(e, dims.w, dims.h);
        zone.style.left = t.x + "px"; zone.style.top = t.y + "px";
        zone.style.width = dims.w + "px"; zone.style.height = dims.h + "px";
        zone.style.setProperty("--dock-item", v ? "40px" : "46px");
        DS.haptic(6);
      }
      paintZone();
      if (zone.hidden) {
        zone.hidden = false;
        requestAnimationFrame(() => zone.classList.add("show"));
      }
    }
    function hideZone() { if (!zone) return; zone.classList.remove("show"); setTimeout(() => { if (!zone.classList.contains("show")) zone.hidden = true; }, 160); }
    // Floating = picked up: release the reserved lane immediately (the page
    // reflows in real time), lift the bar, and expand it if it was icon-only.
    function floatOn() {
      // release the reserved space immediately — the page reflows in real time
      document.body.style.removeProperty("--lrdl-lane");
      delete document.body.dataset.lrdlLane;
      document.body.classList.add("is-floating-dock");
      const from = nav.getBoundingClientRect();
      const wasVertical = nav.classList.contains("is-vertical");
      const wasCondensed = nav.classList.contains("is-condensed");
      nav.classList.add("is-floating");
      // a wide bar is already big: skip the scale so it can't spill off-screen
      nav.classList.toggle("is-floating-wide", nav.offsetWidth > innerWidth * 0.55);
      // floating expands: a rail/icon pill becomes a labelled bar
      if (wasVertical || wasCondensed) {
        // clip while the box grows, so labels can't spill past the rail width
        nav.classList.add("is-morphing");
        setTimeout(() => nav.classList.remove("is-morphing"), 320);
        // FLIP so the items fly from the rail layout into the floating bar
        const items = [...nav.querySelectorAll(".dock-link, .dock-gear")];
        const firstItems = items.map((el) => el.getBoundingClientRect());
        const firstRect = nav.getBoundingClientRect();
        nav.classList.remove("is-vertical", "is-condensed");
        vertical = false;                 // the bar is horizontal while it floats
        nav.style.setProperty("--dock-item", "46px");
        fitDock();                       // re-condense only if labels cannot fit
        nav.classList.toggle("is-floating-wide", nav.offsetWidth > innerWidth * 0.55);
        const w1 = nav.offsetWidth, h1 = nav.offsetHeight;
        pos.w = w1; pos.h = h1;
        if (!DS.motionOff()) {
          const lastItems = items.map((el) => el.getBoundingClientRect());
          items.forEach((el, i) => {
            const dx = firstItems[i].left - lastItems[i].left;
            const dy = firstItems[i].top - lastItems[i].top;
            if (dx || dy) {
              el.animate([{ transform: `translate(${dx}px, ${dy}px)` }, { transform: "none" }],
                { duration: 280, easing: "cubic-bezier(0.3, 1.25, 0.4, 1)" });
            }
          });
          nav.animate([
            { width: firstRect.width + "px", height: firstRect.height + "px" },
            { width: w1 + "px", height: h1 + "px" },
          ], { duration: 280, easing: "cubic-bezier(0.3, 1.25, 0.4, 1)" });
        }
        // keep the grown bar on screen and put the ink pill back on its item
        const nx = clamp(from.left, 6, Math.max(6, innerWidth - w1 - 6));
        const ny = clamp(from.top, 6, Math.max(6, innerHeight - h1 - 6));
        setBox(nx, ny);
        pos.x = nx; pos.y = ny;
        if (drag) { drag.ox = nx; drag.oy = ny; }
        moveHighlight(activeNow(), true);
      }
    }
    function floatOff() {
      nav.classList.remove("is-floating", "is-floating-wide");
      document.body.classList.remove("is-floating-dock");
    }

    // ── drag the highlight itself along the dock ────────────────────────
    let hlDrag = null;
    function linkAt(x, y) {
      let best = null, bestD = Infinity;
      nav.querySelectorAll(".dock-link").forEach((a) => {
        const r = a.getBoundingClientRect();
        const inside = x >= r.left && x <= r.right && y >= r.top && y <= r.bottom;
        const d = inside ? 0 : Math.hypot(x - (r.left + r.width / 2), y - (r.top + r.height / 2));
        if (d < bestD) { bestD = d; best = a; }
      });
      return best;
    }
    function activateLink(link, smooth) {
      if (!link) return;
      spyLocked = performance.now() + 900;
      setActive(link, true);
      const id = (link.getAttribute("href") || "").replace(/^#/, "");
      const sec = id ? document.getElementById(id) : null;
      if (sec) sec.scrollIntoView({ behavior: smooth && !DS.motionOff() ? "smooth" : "auto", block: "start" });
      try { if (link.getAttribute("href")) history.replaceState(null, "", link.getAttribute("href")); } catch (_) {}
    }

    nav.addEventListener("pointerdown", (e) => {
      if (e.button !== 0 || expanded) return;
      if (morphEnd) { clearTimeout(morphTimer); morphTimer = 0; const f = morphEnd; morphEnd = null; f(); }
      const activeLink = e.target.closest && e.target.closest('.dock-link[aria-current="page"]');
      if (activeLink && highlight) {
        // grab the highlight (the active pill) and drag it along the bar
        hlDrag = { id: e.pointerId, sx: e.clientX, sy: e.clientY, x: e.clientX, y: e.clientY, moved: false, link: null };
        try { nav.setPointerCapture(e.pointerId); } catch (_) {}
        return;
      }
      const r = nav.getBoundingClientRect();
      drag = { id: e.pointerId, sx: e.clientX, sy: e.clientY, ox: r.left, oy: r.top, moved: false, touch: e.pointerType === "touch" };
      lastX = e.clientX; lastY = e.clientY; lastT = performance.now(); vx = 0; vy = 0;
    });
    let stripRaf = 0;
    function stripAutoScroll() {
      stripRaf = 0;
      const active = hlDrag && hlDrag.moved ? hlDrag : (drag && drag.moved ? { x: lastX, y: lastY } : null);
      if (!active) return;
      const barEl = nav.querySelector(".dock-bar");
      if (barEl && nav.classList.contains("is-overflow")) {
        const r = barEl.getBoundingClientRect();
        const v = nav.classList.contains("is-vertical");
        const pos = v ? active.y : active.x;
        const lo = v ? r.top : r.left;
        const hi = v ? r.bottom : r.right;
        const edge = 48;
        let d = 0;
        if (pos < lo + edge) d = -Math.ceil((lo + edge - pos) / 5);
        else if (pos > hi - edge) d = Math.ceil((pos - (hi - edge)) / 5);
        if (d) { if (v) barEl.scrollTop += d; else barEl.scrollLeft += d; }
      }
      stripRaf = requestAnimationFrame(stripAutoScroll);
    }
    document.addEventListener("pointermove", (e) => {
      if (hlDrag && e.pointerId === hlDrag.id) {
        hlDrag.x = e.clientX; hlDrag.y = e.clientY;
        if (!hlDrag.moved && Math.hypot(e.clientX - hlDrag.sx, e.clientY - hlDrag.sy) > 4) {
          hlDrag.moved = true;
          nav.classList.add("is-hl-dragging");
          highlight.style.transition = "none";
          if (!stripRaf) stripRaf = requestAnimationFrame(stripAutoScroll);
        }
        if (hlDrag.moved) {
          const link = linkAt(e.clientX, e.clientY);
          if (link && link !== hlDrag.link) {
            hlDrag.link = link;
            moveHighlight(link, true);
            const id = (link.getAttribute("href") || "").replace(/^#/, "");
            const sec = id ? document.getElementById(id) : null;
            if (sec) sec.scrollIntoView({ behavior: "auto", block: "start" });   // live scrub
          }
        }
        return;
      }
      if (!drag || e.pointerId !== drag.id) return;
      const dx = e.clientX - drag.sx, dy = e.clientY - drag.sy;
      if (!drag.moved && Math.hypot(dx, dy) > (drag.touch ? 12 : 6)) {
        drag.moved = true;
        nav.classList.add("is-dragging");
        floatOn();
        if (!stripRaf) stripRaf = requestAnimationFrame(stripAutoScroll);
        try { nav.setPointerCapture(e.pointerId); } catch (_) {}
        DS.haptic([10, 20, 10]);
      }
      if (!drag.moved) return;
      const x = clamp(drag.ox + dx, 6, innerWidth - pos.w - 6);
      const y = clamp(drag.oy + dy, 6, innerHeight - pos.h - 6);
      nav.classList.add("no-anim");
      setBox(x, y);
      const now = performance.now(), dt = now - lastT;
      if (dt > 0) { vx = (e.clientX - lastX) / dt; vy = (e.clientY - lastY) / dt; }
      lastX = e.clientX; lastY = e.clientY; lastT = now;
      pos.x = x; pos.y = y;
      showZone(chooseEdge());
    });
    document.addEventListener("pointerup", (e) => {
      if (hlDrag && e.pointerId === hlDrag.id) {
        const d = hlDrag; hlDrag = null;
        nav.classList.remove("is-hl-dragging");
        if (highlight) highlight.style.transition = "";
        try { nav.releasePointerCapture(e.pointerId); } catch (_) {}
        if (d.moved && d.link) {
          suppressClick = true;
          setTimeout(() => { suppressClick = false; }, 220);
          activateLink(d.link, true);
        }
        return;
      }
      if (!drag || e.pointerId !== drag.id) return;
      const moved = drag.moved; drag = null;
      if (stripRaf) { cancelAnimationFrame(stripRaf); stripRaf = 0; }
      nav.classList.remove("is-dragging", "no-anim");
      floatOff();
      try { nav.releasePointerCapture(e.pointerId); } catch (_) {}
      hideZone();
      if (!moved) return;
      suppressClick = true; setTimeout(() => { suppressClick = false; }, 160);
      place(chooseEdge(), true);
      DS.haptic([12, 24, 8]);
    });
    document.addEventListener("pointercancel", () => { drag = null; hlDrag = null; if (stripRaf) { cancelAnimationFrame(stripRaf); stripRaf = 0; } nav.classList.remove("is-dragging", "is-hl-dragging", "no-anim"); floatOff(); hideZone(); });
    nav.addEventListener("click", (e) => { if (suppressClick) { e.preventDefault(); e.stopPropagation(); suppressClick = false; } }, true);

    /* ── settings: the same element expands ───────────────────────────── */
    function cardTarget() {
      const m = 12, vw = innerWidth, vh = innerHeight;
      const wide = vw >= 980;
      const narrow = vw <= 640;
      const w = narrow
        ? Math.round(vw - 2 * m)
        : wide
          ? Math.round(Math.min(420, Math.max(300, vw * 0.32)))
          : Math.round(Math.min(420, Math.max(212, vw * 0.44)));
      const wasHidden = panel.hidden;
      nav.style.width = w + "px"; panel.hidden = false;
      const natural = panel.scrollHeight + 4;
      panel.hidden = wasHidden; nav.style.width = "";
      const h = narrow ? Math.round(Math.min(vh - 2 * m, Math.max(natural, vh * 0.82))) : Math.min(natural, vh - 2 * m - 8);
      let x, y, side = null;
      if (wide) {
        // large screens: the card becomes a side panel and the page reflows
        side = edge === "left" ? "left" : "right";
        x = side === "left" ? m : vw - w - m;
        y = Math.round((vh - h) / 2);
      } else if (edge === "bottom") { x = narrow ? m : (vw - w) / 2; y = vh - h - m; }
      else if (edge === "top") { x = narrow ? m : (vw - w) / 2; y = m; }
      else if (edge === "left") { x = m; y = (vh - h) / 2; }
      else { x = vw - w - m; y = (vh - h) / 2; }
      return { x: clamp(x, 6, Math.max(6, vw - w - 6)), y: clamp(y, 6, Math.max(6, vh - h - 6)), w, h, side };
    }
    function dockLane(e, w) {
      if (e === "left" || e === "right") {
        document.body.style.setProperty("--lrdl-lane", w + "px");
        document.body.dataset.lrdlLane = e;
      } else { document.body.style.removeProperty("--lrdl-lane"); delete document.body.dataset.lrdlLane; }
    }
    function open() {
      if (expanded) return;
      expanded = true;
      const from = nav.getBoundingClientRect();
      nav.classList.add("is-expanded");
      panel.hidden = false;
      const to = cardTarget();
      dockLane(to.side || edge, to.w);
      gear.setAttribute("aria-expanded", "true");
      if (settingsAnim) { try { settingsAnim.cancel(); } catch (_) {} }
      if (DS.motionOff()) { settleCard(to); }
      else {
        nav.classList.add("is-animating");
        settingsAnim = nav.animate([
          { width: from.width + "px", height: from.height + "px", transform: `translate3d(${from.left}px, ${from.top}px, 0)`, borderRadius: "34px" },
          { width: to.w + "px", height: to.h + "px", transform: `translate3d(${to.x}px, ${to.y}px, 0)`, borderRadius: "22px" },
        ], { duration: 440, easing: "cubic-bezier(0.3, 1.02, 0.35, 1)", fill: "both" });
        requestAnimationFrame(() => nav.classList.add("is-settled")); // content fades in while the glass grows
        settingsAnim.onfinish = () => { const a = settingsAnim; settingsAnim = null; if (a) { try { a.cancel(); } catch (_) {} } settleCard(to); nav.classList.remove("is-animating"); };
      }
      trap.activate();
    }
    // While the settings card is open, toasts must not paint over it: park the
    // stack in whichever free strip is bigger (above or below the card), and
    // only fall back to invisible-but-announced when the card fills the screen.
    function syncToastLane() {
      const body = document.body;
      body.classList.remove("toasts-hidden");
      if (!expanded) { body.classList.remove("toasts-top"); return; }
      const r = nav.getBoundingClientRect();
      const vv = window.visualViewport;
      const vh = vv && Math.abs((vv.scale || 1) - 1) < 0.01 ? vv.height : innerHeight;
      const topGap = Math.max(0, r.top);
      const bottomGap = Math.max(0, vh - r.bottom);
      const fits = 64;
      if (topGap >= fits && topGap >= bottomGap) body.classList.add("toasts-top");
      else body.classList.remove("toasts-top");
      if (topGap < fits && bottomGap < fits) body.classList.add("toasts-hidden");
    }

    function settleCard(t) {
      nav.style.width = t.w + "px"; nav.style.height = t.h + "px";
      nav.style.setProperty("--dx", t.x + "px"); nav.style.setProperty("--dy", t.y + "px");
      pos = { x: t.x, y: t.y, w: t.w, h: t.h };
      nav.classList.add("is-settled");
      syncToastLane();
      // one more pass on the next frame, when the animated box has landed
      requestAnimationFrame(syncToastLane);
    }
    // The real bar size, measured off the bar element (it is still laid out,
    // just visually hidden, while the card is open). dockDims() is only an
    // estimate — animating to it made the bar snap to a different size at the
    // end of the collapse.
    function realBarDims() {
      const bar = nav.querySelector(".dock-bar");
      const cs = getComputedStyle(nav);
      const pad = (parseFloat(cs.getPropertyValue("--dock-pad")) || 7) * 2;
      const border = (parseFloat(cs.borderLeftWidth) || 0) * 2;
      if (bar && bar.offsetWidth) {
        return { w: Math.round(bar.offsetWidth + pad + border), h: Math.round(bar.offsetHeight + pad + border) };
      }
      return dockDims(vertical);
    }

    function close() {
      if (!expanded) return;
      gear.setAttribute("aria-expanded", "false");
      nav.classList.remove("is-settled");               // fade content out first
      const from = nav.getBoundingClientRect();
      const dims = realBarDims();
      const t = targetFor(edge, dims.w, dims.h);
      if (settingsAnim) { try { settingsAnim.cancel(); } catch (_) {} }
      const finish = () => {
        if (settingsAnim) { try { settingsAnim.cancel(); } catch (_) {} settingsAnim = null; }
        nav.classList.remove("is-expanded", "is-settled", "is-animating");
        nav.style.width = ""; nav.style.height = "";
        panel.hidden = true;
        pos = { x: t.x, y: t.y, w: dims.w, h: dims.h };
        setBox(t.x, t.y);
        expanded = false;
        document.body.style.removeProperty("--lrdl-lane"); delete document.body.dataset.lrdlLane;
        applyBodyEdge(); layoutAlong(); moveHighlight(activeNow(), true);
        syncToastLane();
        trap.deactivate();
      };
      if (DS.motionOff()) { finish(); return; }
      nav.classList.add("is-animating");
      settingsAnim = nav.animate([
        { width: from.width + "px", height: from.height + "px", transform: `translate3d(${from.left}px, ${from.top}px, 0)`, borderRadius: "22px" },
        { width: dims.w + "px", height: dims.h + "px", transform: `translate3d(${t.x}px, ${t.y}px, 0)`, borderRadius: "34px" },
      ], { duration: 360, easing: "cubic-bezier(0.4, 0, 0.2, 1)", fill: "both" });
      settingsAnim.onfinish = finish;
    }
    const toggle = () => (expanded ? close() : open());

    function reflect() {
      const p = P.all();
      panel.querySelectorAll("[data-theme-choice]").forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.themeChoice === p.theme)));
      panel.querySelectorAll("[data-edge-choice]").forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.edgeChoice === edge)));
      panel.querySelectorAll("[data-palette-choice]").forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.paletteChoice === (p.palette || "default"))));
      const m = panel.querySelector("#lrdl-motion"); if (m) m.checked = p.motion === "1";
      const c = panel.querySelector("#lrdl-contrast"); if (c) c.checked = p.contrast === "1";
      const iv = panel.querySelector("#lrdl-invert"); if (iv) iv.checked = p.invert === "1";
      const h = panel.querySelector("#lrdl-haptics"); if (h) h.checked = p.haptics !== "0";
    }

    gear.addEventListener("click", (e) => { e.stopPropagation(); toggle(); });
    closeBtn.addEventListener("click", close);
    document.addEventListener("click", (e) => { if (expanded && !nav.contains(e.target)) close(); }, true);
    panel.addEventListener("click", (e) => {
      const t = e.target.closest("[data-theme-choice]");
      if (t) { P.set("theme", t.dataset.themeChoice); reflect(); onSettingsChange("theme"); return; }
      const d = e.target.closest("[data-edge-choice]");
      if (d) { place(d.dataset.edgeChoice, true); onSettingsChange("edge"); }
      const pal = e.target.closest("[data-palette-choice]");
      if (pal) { P.set("palette", pal.dataset.paletteChoice); reflect(); onSettingsChange("palette"); }
    });
    [["lrdl-motion", "motion"], ["lrdl-contrast", "contrast"], ["lrdl-invert", "invert"], ["lrdl-haptics", "haptics"]].forEach(([id, key]) => {
      const el = panel.querySelector("#" + id);
      if (el) el.addEventListener("change", (e) => { P.set(key, e.target.checked ? "1" : "0"); onSettingsChange(key); });
    });
    appSettings.forEach((s) => { const el = panel.querySelector("#lrdl-app-" + CSS.escape(s.id)); if (el) el.addEventListener("change", (e) => { if (s.onChange) s.onChange(e.target.checked); }); });

    function refit() {
      if (expanded) { const t = cardTarget(); settleCard(t); dockLane(t.side || edge, t.w); return; }
      if (!P.stored("edge")) {
        const want = defaultEdgeForViewport();
        if (want !== edge) { place(want, false); return; }
      }
      fitDock();
      const dims = dockDims(vertical);
      const t = targetFor(edge, dims.w, dims.h);
      if (Math.abs(t.x - pos.x) < 1 && Math.abs(t.y - pos.y) < 1 && dims.w === pos.w && dims.h === pos.h) return;
      pos.x = t.x; pos.y = t.y; pos.w = dims.w; pos.h = dims.h;
      nav.classList.add("no-anim"); setBox(t.x, t.y); void nav.offsetWidth; nav.classList.remove("no-anim");
      applyBodyEdge(); resetDodge(); layoutAlong(); moveHighlight(activeNow(), true);
    }
    // Scrolling never moves the bar. Only the viewport changing size does, and
    // then it snaps (no tween) so it reads as glued to the edge, not sliding.
    document.addEventListener("scroll", queueAlong, { passive: true, capture: true });
    addEventListener("resize", refit);
    if (window.visualViewport) visualViewport.addEventListener("resize", refit, { passive: true });

    /* ── init ─────────────────────────────────────────────────────────── */
    renderLinks();
    if (autoNav && "MutationObserver" in window) {
      let mt = 0;
      new MutationObserver((muts) => {
        if (muts.every((m) => nav.contains(m.target) || zone.contains(m.target))) return;
        clearTimeout(mt);
        mt = setTimeout(() => { renderLinks(); refreshComponents(); place(edge, false); layoutAlong(); queueSpy(); }, 140);
      }).observe(document.body, { childList: true, subtree: true });
    }
    requestAnimationFrame(() => {
      nav.classList.add("is-ready");
      place(edge, false);
      reflect();
      setActive(activeNow() || itemEls[0], true);
      moveHighlight(activeNow() || itemEls[0], true);
      queueSpy();
    });

    return { el: nav, place: (e) => place(e, true), open, close, toggle, audit: shellAudit, refresh: () => { refreshComponents(); layoutAlong(); } };
  };
})();
