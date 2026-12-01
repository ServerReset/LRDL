/* LRDL dock — a modular, state-driven floating bar.
   One state object, one render pass, one geometry source. The bar never
   measures a half-applied state, so it can't snap, double-reflow or leave
   stale classes behind.

   Features (see docs/DOCK.md): four edges, reorienting bar, direct morphs,
   device-aware default edge, same-element settings card (side panel on wide
   screens, sheet on phones), wrap-around side reflow, overlay horizontals,
   live drop preview, draggable highlight, scrolling strip, auto-nav, haptics,
   frosted glass. */
(() => {
  "use strict";

  const DS = window.DS;
  const UI = window.UI;
  if (!DS || !UI) return;

  const esc = DS.esc;
  const clamp = (n, a, b) => Math.max(a, Math.min(b, n));
  const GEAR =
    '<circle cx="12" cy="12" r="3.2"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.9l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.9-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.9.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.9 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.9l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.9.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.9-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.9V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z"/>';

  UI.dock = (config = {}) => {
    /* ── configuration (everything is overridable per site) ─────────── */
    const cfg = Object.assign({
      label: "Site",
      settingsTitle: "Settings",
      appSettings: [],
      appSettingsTitle: "This app",
      items: [],
      sections: [],
      autoNav: false,
      navSelector: "section[id]",
      defaultEdge: "auto",
      onSettingsChange: () => {},
      labels: "auto",          // auto | always | never
      railWidth: 40,           // vertical rail item size
      gap: 3,
      dodge: true,             // wrap-around reflow on side rails
      sheetBelow: 640,         // phones: card is a sheet
      cardAbove: 980,          // wide: card is a side panel
      cardSides: { top: "left", bottom: "right", left: "left", right: "right" },
      spy: true,
    }, config);
    cfg.cardSides = Object.assign({ top: "left", bottom: "right", left: "left", right: "right" }, config.cardSides || {});

    const P = DS.prefs;

    /* ── state ─────────────────────────────────────────────────────── */
    const state = {
      edge: null,
      expanded: false,
      dragging: false,
      floating: false,
      previewEdge: null,
      single: false,
      cardSide: null,
    };
    let pos = { x: 0, y: 0, w: 0, h: 0 };
    let drag = null;         // bar drag
    let hl = null;           // highlight drag
    let suppress = false;
    let spyLocked = 0, spyRaf = 0, alongRaf = 0, alongPasses = 0, dodgeEpoch = 0;
    let stripRaf = 0, morphAnim = null, morphTimer = 0, morphEnd = null, snapAnim = null;

    /* ── viewport + geometry ───────────────────────────────────────── */
    function viewport() {
      const vv = window.visualViewport;
      const zoomed = vv && Math.abs((vv.scale || 1) - 1) > 0.01;
      // clientWidth excludes a classic scrollbar, so the bar is centred inside
      // the area the page can actually paint in
      const w = document.documentElement.clientWidth || innerWidth;
      return { w, h: vv && !zoomed ? vv.height : innerHeight };
    }
    function defaultEdge() {
      if (cfg.defaultEdge && cfg.defaultEdge !== "auto") return cfg.defaultEdge;
      const { w, h } = viewport();
      if (w >= 1024) return "top";          // computer
      if (w <= 640) return "bottom";        // phone
      return w > h ? "right" : "bottom";    // landscape tablet → side
    }
    const isVertical = (e = state.edge) => e === "left" || e === "right";
    const isPhone = () => viewport().w <= cfg.sheetBelow;

    function border() {
      const cs = getComputedStyle(nav);
      return (parseFloat(cs.borderLeftWidth) || 0) * 2;
    }
    function targetFor(edge, w, h) {
      const m = 14;
      const { w: vw, h: vh } = viewport();
      let x, y;
      if (edge === "top") { x = (vw - w) / 2; y = m; }
      else if (edge === "bottom") { x = (vw - w) / 2; y = vh - h - m; }
      else if (edge === "left") { x = m; y = (vh - h) / 2; }
      else { x = vw - w - m; y = (vh - h) / 2; }
      const pad = 8;
      return {
        x: clamp(x, pad, Math.max(pad, vw - w - pad)),
        y: clamp(y, pad, Math.max(pad, vh - h - pad)),
      };
    }

    /* ── DOM ───────────────────────────────────────────────────────── */
    const nav = document.createElement("nav");
    nav.className = "dock";
    nav.setAttribute("aria-label", cfg.label);
    nav.style.setProperty("--dx", "0px");
    nav.style.setProperty("--dy", "0px");

    const appHTML = cfg.appSettings.length
      ? `<fieldset class="set-group"><legend>${esc(cfg.appSettingsTitle)}</legend>${cfg.appSettings
          .map((s) => UI.switch({ id: `lrdl-app-${esc(s.id)}`, label: s.label, hint: s.hint || "", checked: !!s.checked }))
          .join("")}</fieldset>`
      : "";

    nav.innerHTML = `
      <div class="dock-bar"><span class="dock-highlight" aria-hidden="true"></span>
        <button class="dock-gear" type="button" aria-label="${esc(cfg.settingsTitle)}" aria-expanded="false" aria-controls="lrdl-settings"><svg class="dock-icon" viewBox="0 0 24 24" aria-hidden="true">${GEAR}</svg></button>
      </div>
      <section class="dock-settings" id="lrdl-settings" aria-label="${esc(cfg.settingsTitle)}" hidden>
        <div class="settings-head"><h2>${esc(cfg.settingsTitle)}</h2><button class="sheet-close" type="button" aria-label="Close settings">×</button></div>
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

    const bar = nav.querySelector(".dock-bar");
    const highlight = nav.querySelector(".dock-highlight");
    const gear = nav.querySelector(".dock-gear");
    const closeBtn = nav.querySelector(".sheet-close");
    const panel = nav.querySelector(".dock-settings");

    const zone = document.createElement("div");
    zone.className = "dock-zone";
    zone.hidden = true;
    document.body.appendChild(zone);

    /* ── measurement / mode ────────────────────────────────────────── */
    // Apply the shape for the current edge and pick labels / icons / overflow.
    function applyMode() {
      const v = isVertical();
      const { w: vw, h: vh } = viewport();
      nav.classList.toggle("is-vertical", v);
      nav.classList.remove("is-condensed", "is-overflow");
      nav.style.setProperty("--dock-item", (v ? cfg.railWidth : 46) + "px");
      if (v) {
        if (bar.scrollHeight + 10 + border() > vh - 28) nav.classList.add("is-overflow");
        return;
      }
      if (cfg.labels === "never") {
        nav.classList.add("is-condensed");
      } else if (cfg.labels === "auto") {
        if (nav.scrollWidth > vw - 16) nav.classList.add("is-condensed");
      }
      if (nav.scrollWidth > vw - 16) nav.classList.add("is-overflow");
    }
    function vwSafe() { return viewport().w - 16; }

    /* ── rendering ─────────────────────────────────────────────────── */
    function setBox(x, y) {
      nav.style.setProperty("--dx", x + "px");
      nav.style.setProperty("--dy", y + "px");
    }
    function applyBody() {
      const body = document.body;
      const { w, h } = pos;
      const v = isVertical();
      body.dataset.edge = state.edge;
      document.documentElement.dataset.edge = state.edge;
      body.style.setProperty("--dock-w", w + "px");
      body.style.setProperty("--dock-h", h + "px");
      body.style.setProperty("--dock-clear-x", v ? w + 14 + "px" : "0px");
      body.style.setProperty("--dock-clear-y", v ? "0px" : h + 14 + "px");
      body.style.setProperty("--dock-clear-top", state.edge === "top" ? h + 14 + "px" : "0px");
      body.style.setProperty("--dock-clear-bottom", state.edge === "bottom" ? h + 14 + "px" : "0px");
      if (state.expanded && state.cardSide) {
        body.dataset.lrdlLane = state.cardSide;
        body.style.setProperty("--lrdl-lane", w + "px");
        delete body.dataset.lrdlSide;
      } else {
        body.style.removeProperty("--lrdl-lane");
        delete body.dataset.lrdlLane;
        if (v) body.dataset.lrdlSide = state.edge;
        else delete body.dataset.lrdlSide;
      }
      if (window.UI && window.UI.measureBottombar) window.UI.measureBottombar();
    }
    function instant(fn) {
      document.body.classList.add("lane-instant");
      fn();
      void document.body.offsetWidth;
      requestAnimationFrame(() => document.body.classList.remove("lane-instant"));
    }
    function reflect() {
      const p = P.all();
      panel.querySelectorAll("[data-theme-choice]").forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.themeChoice === p.theme)));
      panel.querySelectorAll("[data-palette-choice]").forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.paletteChoice === (p.palette || "default"))));
      panel.querySelectorAll("[data-edge-choice]").forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.edgeChoice === state.edge)));
      const m = panel.querySelector("#lrdl-motion"); if (m) m.checked = p.motion === "1";
      const c = panel.querySelector("#lrdl-contrast"); if (c) c.checked = p.contrast === "1";
      const iv = panel.querySelector("#lrdl-invert"); if (iv) iv.checked = p.invert === "1";
      const hh = panel.querySelector("#lrdl-haptics"); if (hh) hh.checked = p.haptics !== "0";
      gear.setAttribute("aria-expanded", String(state.expanded));
    }

    /* ── nav items ─────────────────────────────────────────────────── */
    function collectItems() {
      if (!cfg.autoNav) return cfg.items.slice();
      const sel = typeof cfg.autoNav === "string" ? cfg.autoNav : cfg.navSelector;
      return [...document.querySelectorAll(sel)].map((el) => {
        const h = el.querySelector(".h2, h2");
        return {
          href: "#" + el.id,
          label: el.getAttribute("data-nav") || (h ? h.textContent.trim() : el.id),
          icon: el.getAttribute("data-icon") || "",
        };
      });
    }
    let spyEls = [];
    let renderedHrefs = [];
    function renderLinks() {
      const prev = activeNow();
      const prevHref = prev ? prev.getAttribute("href") : null;
      bar.querySelectorAll(".dock-link").forEach((a) => a.remove());
      const list = collectItems();
      renderedHrefs = list.map((it) => it.href);
      list.forEach((it) => {
        const a = document.createElement("a");
        a.className = "dock-link";
        a.href = it.href;
        // the rail hides .dock-text, so the name has to live on the link itself
        a.setAttribute("aria-label", it.label);
        a.innerHTML = it.icon
          ? `<svg class="dock-icon" viewBox="0 0 24 24" aria-hidden="true">${it.icon}</svg><span class="dock-text">${esc(it.label)}</span>`
          : `<span class="dock-text">${esc(it.label)}</span>`;
        bar.insertBefore(a, gear);
        a.addEventListener("click", (ev) => {
          if (suppress) { ev.preventDefault(); suppress = false; return; }
          // leave modified clicks alone: they mean new tab / new window
          if (ev.metaKey || ev.ctrlKey || ev.shiftKey || ev.altKey) return;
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
      spyEls = list.map((it) => document.querySelector(it.href)).filter(Boolean);
      refreshComponents();
      const links = [...bar.querySelectorAll(".dock-link")];
      const keep = prevHref ? links.find((a) => a.getAttribute("href") === prevHref) : null;
      setActive(keep || links[0], false);
      hideSingleSection(list.length <= 1 && !!cfg.autoNav);
    }

    function hideSingleSection(hide) {
      if (hide === state.single) return;
      state.single = hide;
      nav.style.display = hide ? "none" : "";
      document.body.classList.toggle("has-dock", !hide);
      document.documentElement.classList.toggle("has-dock", !hide);
      if (hide) {
        ["x", "y"].forEach((k) => document.body.style.setProperty("--dock-clear-" + k, "0px"));
        ["top", "bottom"].forEach((k) => document.body.style.setProperty("--dock-clear-" + k, "0px"));
        document.body.style.removeProperty("--lrdl-lane");
        delete document.body.dataset.lrdlLane;
        delete document.body.dataset.lrdlSide;
      }
    }

    /* ── highlight + spy ───────────────────────────────────────────── */
    function activeNow() { return nav.querySelector('.dock-link[aria-current="page"]'); }
    function moveHighlight(link, instantMove) {
      if (!link || !highlight) return;
      if (instantMove) highlight.style.transition = "none";
      highlight.style.width = link.offsetWidth + "px";
      highlight.style.height = link.offsetHeight + "px";
      highlight.style.transform = `translate(${link.offsetLeft}px, ${link.offsetTop}px)`;
      if (instantMove) { void highlight.offsetWidth; highlight.style.transition = ""; }
      reveal(link);
    }
    function setActive(link, animate) {
      if (!link) return;
      nav.querySelectorAll(".dock-link").forEach((a) => {
        if (a === link) a.setAttribute("aria-current", "page");
        else a.removeAttribute("aria-current");
      });
      moveHighlight(link, !animate);
    }
    function reveal(link) {
      if (!link || !nav.classList.contains("is-overflow")) return;
      const smooth = DS.motionOff() ? "auto" : "smooth";
      if (isVertical()) {
        const top = link.offsetTop, hgt = link.offsetHeight;
        if (top < bar.scrollTop) bar.scrollTo({ top, behavior: smooth });
        else if (top + hgt > bar.scrollTop + bar.clientHeight) bar.scrollTo({ top: top + hgt - bar.clientHeight, behavior: smooth });
      } else {
        const left = link.offsetLeft, w = link.offsetWidth;
        if (left < bar.scrollLeft) bar.scrollTo({ left, behavior: smooth });
        else if (left + w > bar.scrollLeft + bar.clientWidth) bar.scrollTo({ left: left + w - bar.clientWidth, behavior: smooth });
      }
    }
    function spy() {
      spyRaf = 0;
      if (!cfg.spy || !spyEls.length || performance.now() < spyLocked) return;
      const marker = viewport().h * 0.4;
      const DEAD = 28;
      let idx = 0;
      spyEls.forEach((el, i) => { if (el.getBoundingClientRect().top <= marker) idx = i; });
      const cur = activeNow();
      const curId = cur ? (cur.getAttribute("href") || "").slice(1) : "";
      const curIdx = spyEls.findIndex((s) => s.id === curId);
      if (curIdx >= 0 && Math.abs(idx - curIdx) === 1) {
        const boundary = spyEls[Math.max(idx, curIdx)].getBoundingClientRect().top;
        if (Math.abs(boundary - marker) < DEAD) idx = curIdx;
      }
      const sec = spyEls[idx];
      const link = [...nav.querySelectorAll(".dock-link")].find((a) => a.getAttribute("href") === "#" + sec.id);
      if (link && link.getAttribute("aria-current") !== "page") setActive(link, true);
    }
    function queueSpy() { if (!spyRaf) spyRaf = requestAnimationFrame(spy); }

    /* ── wrap-around reflow ────────────────────────────────────────── */
    let componentEls = [];
    const DODGE = "[data-lrdl], .kicker, .h2, .section-lead, .section-note, .cluster, .btns, .tags, .field-row";
    function refreshComponents() {
      componentEls = [...new Set([...document.querySelectorAll(DODGE)])];
      componentEls.forEach((el) => el.classList.add("lrdl-lane-target"));
      dodgeEpoch += 1;
      componentEls.forEach((el) => { el.__need = null; });
    }
    function resetDodge() {
      dodgeEpoch += 1;
      componentEls.forEach((el) => { el.__need = null; });
    }
    function clearAllDodges() {
      document.querySelectorAll(".beside-left, .beside-right").forEach(clearDodge);
      componentEls.forEach((el) => {
        el.__insetX = 0;
        el.__need = null;
        el.style.removeProperty("--lane-x");
      });
    }
    function clearDodge(el) {
      if (el.__insetY) {
        el.__insetY = 0;
        el.style.removeProperty("--lane-y");
        el.classList.remove("beside-top", "beside-bottom");
      }
      if (el.__insetX) {
        el.__insetX = 0;
        el.style.removeProperty("--lane-x");
        el.classList.remove("beside-left", "beside-right");
        return true;
      }
      if (el.classList.contains("beside-left") || el.classList.contains("beside-right")) {
        el.classList.remove("beside-left", "beside-right");
        return true;
      }
      return false;
    }
    function dodgeBox(e) {
      if (!state.previewEdge) {
        const r = nav.getBoundingClientRect();
        return { left: r.left, right: r.right, top: r.top, bottom: r.bottom };
      }
      const railW = cfg.railWidth + 10 + border();
      const t = targetFor(e, railW, Math.min(viewport().h - 28, 520));
      return { left: t.x, right: t.x + railW, top: 0, bottom: viewport().h };
    }
    function layoutAlong() {
      alongRaf = 0;
      if (!componentEls.length) return;
      const e = state.previewEdge || state.edge;
      const vertical = isVertical(e);
      // floating clears the wrap, unless a side preview is asking for it
      if (!cfg.dodge || state.expanded || (state.floating && !state.previewEdge)) {
        clearAllDodges();
        return;
      }
      if (!vertical) {
        // horizontal bar: flow content stays behind it, only fixed/sticky moves
        const d = nav.getBoundingClientRect();
        const pad = 10;
        componentEls.forEach((el) => {
          if (el.parentElement && el.parentElement.closest(".lrdl-lane-target")) return;
          const cs = el.__pos || (el.__pos = getComputedStyle(el).position);
          if (cs !== "fixed" && cs !== "sticky") { clearDodge(el); return; }
          const r = el.getBoundingClientRect();
          const curY = el.__insetY || 0;
          const top = r.top - curY, bottom = r.bottom + curY;
          let want = 0;
          if (bottom > d.top - pad && top < d.bottom + pad) {
            want = state.edge === "top" ? Math.max(0, Math.ceil(d.bottom + pad - top)) : Math.max(0, Math.ceil(bottom - (d.top - pad)));
          }
          if (want !== curY) {
            el.__insetY = want;
            if (want) el.style.setProperty("--lane-y", want + "px"); else el.style.removeProperty("--lane-y");
          }
          el.classList.toggle("beside-top", want > 0 && state.edge === "top");
          el.classList.toggle("beside-bottom", want > 0 && state.edge === "bottom");
        });
        return;
      }
      if (isPhone()) {
        clearAllDodges();
        return;
      }
      const pad = 24;
      const shadow = parseFloat(getComputedStyle(document.documentElement).getPropertyValue("--shadow-extent")) || 6;
      const d = dodgeBox(e);
      const epoch = dodgeEpoch;
      let changed = false;
      componentEls.forEach((el) => {
        if (el.parentElement && el.parentElement.closest(".lrdl-lane-target")) return;
        const r = el.getBoundingClientRect();
        const curX = el.__insetX || 0;
        const left = r.left - curX;
        const right = r.right + curX + shadow;
        const top = r.top;
        const bottom = r.bottom + shadow;
        const inBand = bottom > d.top - pad && top < d.bottom + pad;
        if (!inBand) {
          if (clearDodge(el)) changed = true;
          el.__need = null;
          el.__epoch = epoch;
          return;
        }
        // always recompute from the current box: content above can reflow,
        // fonts can land, reveals can finish — a cached inset goes stale
        el.__epoch = epoch;
        el.__need = e === "left"
          ? Math.max(0, Math.ceil(d.right + pad - left))
          : Math.max(0, Math.ceil(right - (d.left - pad)));
        const want = el.__need || 0;
        if (want !== curX) {
          el.__insetX = want;
          if (want) el.style.setProperty("--lane-x", want + "px");
          else el.style.removeProperty("--lane-x");
          changed = true;
        }
        el.classList.toggle("beside-left", want > 0 && e === "left");
        el.classList.toggle("beside-right", want > 0 && e === "right");
      });
      if (changed && alongPasses < 3) { alongPasses += 1; alongRaf = requestAnimationFrame(layoutAlong); }
      else alongPasses = 0;
    }
    const queueAlong = () => { if (!alongRaf) alongRaf = requestAnimationFrame(layoutAlong); };

    /* ── placement ─────────────────────────────────────────────────── */
    function applyTarget(edge, animate) {
      if (state.dragging) return;
      if (state.expanded) {
        state.edge = edge;
        nav.dataset.edge = edge;
        if (animate) P.set("edge", edge);
        reflect();
        const card = cardTarget();
        state.cardSide = card.side;
        pos = { x: card.x, y: card.y, w: card.w, h: card.h };
        nav.style.width = card.w + "px";
        nav.style.height = card.h + "px";
        setBox(card.x, card.y);
        document.body.dataset.edge = edge;
        document.documentElement.dataset.edge = edge;
        if (card.side) {
          document.body.dataset.lrdlLane = card.side;
          document.body.style.setProperty("--lrdl-lane", card.w + "px");
          delete document.body.dataset.lrdlSide;
        }
        layoutAlong();
        return;
      }
      state.edge = edge;
      nav.dataset.edge = edge;
      if (animate) P.set("edge", edge);
      reflect();
      const from = nav.getBoundingClientRect();
      const wasV = nav.classList.contains("is-vertical");
      const targetV = isVertical(edge);
      applyMode();
      const w = nav.classList.contains("is-overflow") ? Math.min(nav.offsetWidth, vwSafe()) : nav.offsetWidth;
      const h = nav.offsetHeight;
      const t = targetFor(edge, w, h);
      pos = { x: t.x, y: t.y, w, h };
      const shapeChange = wasV !== targetV;

      nav.classList.add("no-anim");
      setBox(t.x, t.y);
      void nav.offsetWidth;
      nav.classList.remove("no-anim");
      instant(applyBody);
      resetDodge();
      layoutAlong();
      queueSpy();

      if (!animate || DS.motionOff()) {
        moveHighlight(activeNow(), true);
        return;
      }
      if (snapAnim) { try { snapAnim.cancel(); } catch (_) {} }
      if (shapeChange) {
        // morph the container straight to its final box, then reveal contents
        const content = bar;
        content.style.opacity = "0";
        nav.classList.add("is-morphing");
        snapAnim = nav.animate([
          { width: from.width + "px", height: from.height + "px", transform: `translate(${from.left}px, ${from.top}px)`, borderRadius: "22px" },
          { width: w + "px", height: h + "px", transform: `translate(${t.x}px, ${t.y}px)`, borderRadius: targetV ? "30px" : "22px" },
        ], { duration: 280, easing: "cubic-bezier(0.3, 1.12, 0.4, 1)", fill: "both" });
        snapAnim.onfinish = () => {
          try { snapAnim.cancel(); } catch (_) {}
          snapAnim = null;
          nav.classList.remove("is-morphing");
          content.style.opacity = "";
          content.animate([{ opacity: 0, transform: "scale(0.985)" }, { opacity: 1, transform: "scale(1)" }],
            { duration: 180, easing: "cubic-bezier(0.3, 1.2, 0.4, 1)" });
          moveHighlight(activeNow(), true);
          layoutAlong();
        };
        return;
      }
      snapAnim = nav.animate([
        { transform: `translate(${from.left}px, ${from.top}px)` },
        { transform: `translate(${t.x}px, ${t.y}px)` },
      ], { duration: 360, easing: "cubic-bezier(0.3, 1.12, 0.4, 1)", fill: "both" });
      snapAnim.onfinish = () => {
        try { snapAnim.cancel(); } catch (_) {}
        snapAnim = null;
        moveHighlight(activeNow(), true);
        layoutAlong();
      };
    }

    /* ── settings card ─────────────────────────────────────────────── */
    function cardTarget() {
      const { w: vw, h: vh } = viewport();
      const wide = vw >= cfg.cardAbove;
      const phone = vw <= cfg.sheetBelow;
      const w = phone ? Math.round(vw - 24) : wide ? Math.round(clamp(vw * 0.32, 300, 420)) : Math.round(clamp(vw * 0.44, 212, 420));
      const wasHidden = panel.hidden;
      nav.style.width = w + "px";
      panel.hidden = false;
      const natural = panel.scrollHeight + 4;
      panel.hidden = wasHidden;
      nav.style.width = "";
      const h = phone ? Math.round(Math.min(vh - 24, Math.max(natural, vh * 0.82))) : Math.min(natural, vh - 32);
      let x, y, side = null;
      if (wide) {
        side = cfg.cardSides[state.edge] || "right";
        x = side === "left" ? 12 : vw - w - 12;
        y = Math.round((vh - h) / 2);
      } else if (state.edge === "bottom") { x = phone ? Math.round((vw - w) / 2) : (vw - w) / 2; y = vh - h - 12; }
      else if (state.edge === "top") { x = phone ? Math.round((vw - w) / 2) : (vw - w) / 2; y = 12; }
      else if (state.edge === "left") { x = 12; y = (vh - h) / 2; }
      else { x = vw - w - 12; y = (vh - h) / 2; }
      return { x: clamp(x, 6, Math.max(6, vw - w - 6)), y: clamp(y, 6, Math.max(6, vh - h - 6)), w, h, side };
    }
    let cardAnim = null, trap = null;
    function open() {
      if (state.expanded) return;
      state.expanded = true;
      const from = nav.getBoundingClientRect();
      nav.classList.add("is-expanded");
      panel.hidden = false;
      const card = cardTarget();
      state.cardSide = card.side;
      pos = { x: card.x, y: card.y, w: card.w, h: card.h };
      if (card.side) {
        document.body.dataset.lrdlLane = card.side;
        document.body.style.setProperty("--lrdl-lane", card.w + "px");
        delete document.body.dataset.lrdlSide;
      }
      gear.setAttribute("aria-expanded", "true");
      layoutAlong();
      nav.style.width = card.w + "px";
      nav.style.height = card.h + "px";
      setBox(card.x, card.y);
      if (DS.motionOff()) {
        nav.classList.add("is-settled");
        DS.overshoot(panel);
        return;
      }
      nav.classList.add("is-animating");
      cardAnim = nav.animate([
        { width: from.width + "px", height: from.height + "px", transform: `translate(${from.left}px, ${from.top}px)`, borderRadius: "34px" },
        { width: card.w + "px", height: card.h + "px", transform: `translate(${card.x}px, ${card.y}px)`, borderRadius: "22px" },
      ], { duration: 320, easing: "cubic-bezier(0.3, 1.1, 0.4, 1)", fill: "both" });
      requestAnimationFrame(() => nav.classList.add("is-settled"));
      cardAnim.onfinish = () => {
        try { cardAnim.cancel(); } catch (_) {}
        cardAnim = null;
        nav.classList.remove("is-animating");
        nav.classList.add("is-settled");
        applyBody();
        DS.overshoot(panel);
      };
      trap = DS.a11y.focusTrap(panel, { onEscape: close, returnTo: document.activeElement });
      trap.activate();
      DS.haptic(6);
    }
    function close() {
      if (!state.expanded) return;
      const from = nav.getBoundingClientRect();
      if (trap) { trap.deactivate(); trap = null; }
      // measure the *collapsed* bar, not the card, before animating
      nav.classList.remove("is-settled", "is-expanded");
      nav.style.width = "";
      nav.style.height = "";
      panel.hidden = true;
      state.expanded = false;
      state.cardSide = null;
      applyMode();
      const w = nav.offsetWidth, h = nav.offsetHeight;
      const t = targetFor(state.edge, w, h);
      pos = { x: t.x, y: t.y, w, h };
      setBox(t.x, t.y);
      gear.setAttribute("aria-expanded", "false");
      instant(applyBody);
      layoutAlong();
      moveHighlight(activeNow(), true);
      if (DS.motionOff()) { nav.classList.remove("is-animating"); return; }
      if (cardAnim) { try { cardAnim.cancel(); } catch (_) {} }
      cardAnim = nav.animate([
        { width: from.width + "px", height: from.height + "px", transform: `translate(${from.left}px, ${from.top}px)`, borderRadius: "22px" },
        { width: w + "px", height: h + "px", transform: `translate(${t.x}px, ${t.y}px)`, borderRadius: isVertical() ? "30px" : "34px" },
      ], { duration: 300, easing: "cubic-bezier(0.3, 1.1, 0.4, 1)", fill: "both" });
      cardAnim.onfinish = () => {
        try { cardAnim.cancel(); } catch (_) {}
        cardAnim = null;
        nav.classList.remove("is-animating");
        applyBody();
        moveHighlight(activeNow(), true);
      };
    }
    const toggle = () => (state.expanded ? close() : open());

    /* ── drag preview zone ─────────────────────────────────────────── */
    function edgeNear(x, y) {
      const m = 110;
      if (x < m) return "left";
      if (x > viewport().w - m) return "right";
      if (y < m) return "top";
      if (y > viewport().h - m) return "bottom";
      return null;
    }
    function showZone(e) {
      if (!zone) return;
      if (zone.dataset.edge !== e) {
        zone.dataset.edge = e;
        const v = isVertical(e);
        const railW = cfg.railWidth + 10 + border();
        const items = nav.querySelectorAll(".dock-link, .dock-gear").length;
        const dims = v
          ? { w: railW, h: Math.min(viewport().h - 28, items * cfg.railWidth + (items - 1) * cfg.gap + 10 + border()) }
          : { w: Math.min(vwSafe(), nav.offsetWidth), h: nav.offsetHeight };
        const t = targetFor(e, dims.w, dims.h);
        zone.style.left = t.x + "px";
        zone.style.top = t.y + "px";
        zone.style.width = dims.w + "px";
        zone.style.height = dims.h + "px";
        zone.classList.toggle("is-vertical", v);
        DS.haptic(6);
      }
      if (zone.hidden) {
        zone.hidden = false;
        requestAnimationFrame(() => zone.classList.add("show"));
      }
    }
    function hideZone() {
      if (!zone) return;
      zone.classList.remove("show");
      setTimeout(() => { if (!zone.classList.contains("show")) zone.hidden = true; }, 160);
    }
    function preview(e) {
      if (state.previewEdge === e) return;
      state.previewEdge = e;
      if (e) showZone(e); else hideZone();
      resetDodge();
      layoutAlong();
    }

    /* ── floating (pick-up) ────────────────────────────────────────── */
    function floatOn() {
      state.floating = true;
      document.body.style.removeProperty("--lrdl-lane");
      delete document.body.dataset.lrdlLane;
      delete document.body.dataset.lrdlSide;
      clearAllDodges();
      resetDodge();
      const from = nav.getBoundingClientRect();
      const wasV = isVertical();
      nav.classList.add("is-floating");
      if (wasV) {
        nav.classList.remove("is-vertical");
        applyMode();
        const w = nav.offsetWidth, h = nav.offsetHeight;
        pos.w = w; pos.h = h;
        if (!DS.motionOff()) {
          nav.animate([
            { width: from.width + "px", height: from.height + "px" },
            { width: w + "px", height: h + "px" },
          ], { duration: 240, easing: "cubic-bezier(0.3, 1.2, 0.4, 1)" });
        }
      }
      nav.classList.toggle("is-floating-wide", nav.offsetWidth > viewport().w * 0.55);
    }
    function floatOff() {
      state.floating = false;
      nav.classList.remove("is-floating", "is-floating-wide");
      resetDodge();
    }

    /* ── strip auto-scroll while dragging ──────────────────────────── */
    function stripAutoScroll() {
      stripRaf = 0;
      const point = hl && hl.moved ? { x: hl.x, y: hl.y } : drag && drag.moved ? { x: drag.x, y: drag.y } : null;
      if (!point) return;
      if (nav.classList.contains("is-overflow")) {
        const r = bar.getBoundingClientRect();
        const v = isVertical();
        const p = v ? point.y : point.x;
        const lo = v ? r.top : r.left;
        const hi = v ? r.bottom : r.right;
        const edge = 48;
        let d = 0;
        if (p < lo + edge) d = -Math.ceil((lo + edge - p) / 5);
        else if (p > hi - edge) d = Math.ceil((p - (hi - edge)) / 5);
        if (d) { if (v) bar.scrollTop += d; else bar.scrollLeft += d; }
      }
      stripRaf = requestAnimationFrame(stripAutoScroll);
    }

    /* ── gestures ──────────────────────────────────────────────────── */
    function nearestLink(x, y) {
      let best = null, bestD = Infinity;
      nav.querySelectorAll(".dock-link").forEach((a) => {
        const r = a.getBoundingClientRect();
        const inside = x >= r.left && x <= r.right && y >= r.top && y <= r.bottom;
        const d = inside ? 0 : Math.hypot(x - (r.left + r.width / 2), y - (r.top + r.height / 2));
        if (d < bestD) { bestD = d; best = a; }
      });
      return best;
    }
    function chooseEdge(x, y) {
      const gaps = {
        top: y,
        bottom: viewport().h - y,
        left: x,
        right: viewport().w - x,
      };
      const nearest = Object.keys(gaps).sort((a, b) => gaps[a] - gaps[b])[0];
      if (gaps[nearest] < 60) return nearest;
      const speed = drag ? Math.hypot(drag.vx, drag.vy) : 0;
      if (speed > 0.35 && drag) {
        return Math.abs(drag.vx) > Math.abs(drag.vy) ? (drag.vx > 0 ? "right" : "left") : (drag.vy > 0 ? "bottom" : "top");
      }
      return nearest;
    }
    function goTo(link, smooth) {
      if (!link) return;
      spyLocked = performance.now() + 900;
      setActive(link, true);
      const id = (link.getAttribute("href") || "").replace(/^#/, "");
      const sec = id ? document.getElementById(id) : null;
      if (sec) sec.scrollIntoView({ behavior: smooth && !DS.motionOff() ? "smooth" : "auto", block: "start" });
      try { if (link.getAttribute("href")) history.replaceState(null, "", link.getAttribute("href")); } catch (_) {}
    }

    function beginDrag(e) {
      const r = nav.getBoundingClientRect();
      drag.moved = true;
      drag.ox = r.left;
      drag.oy = r.top;
      drag.x = e.clientX;
      drag.y = e.clientY;
      drag.t = performance.now();
      state.dragging = true;
      nav.classList.add("is-dragging");
      floatOn();
      if (!stripRaf) stripRaf = requestAnimationFrame(stripAutoScroll);
      DS.haptic([10, 20, 10]);
      try { nav.setPointerCapture(e.pointerId); } catch (_) {}
    }
    function dragMove(e) {
      const dx = e.clientX - drag.sx, dy = e.clientY - drag.sy;
      const now = performance.now();
      const dt = now - drag.t;
      if (dt > 0) { drag.vx = (e.clientX - drag.x) / dt; drag.vy = (e.clientY - drag.y) / dt; }
      drag.x = e.clientX; drag.y = e.clientY; drag.t = now;
      const x = clamp(drag.ox + dx, 6, viewport().w - pos.w - 6);
      const y = clamp(drag.oy + dy, 6, viewport().h - pos.h - 6);
      nav.classList.add("no-anim");
      setBox(x, y);
      pos.x = x; pos.y = y;
      preview(edgeNear(e.clientX, e.clientY));
    }

    nav.addEventListener("pointerdown", (e) => {
      if (e.button !== 0 || state.expanded) return;
      if (snapAnim) { try { snapAnim.cancel(); } catch (_) {} snapAnim = null; }
      const active = e.target.closest && e.target.closest('.dock-link[aria-current="page"]');
      const touch = e.pointerType === "touch";
      if (active && highlight) {
        hl = { id: e.pointerId, sx: e.clientX, sy: e.clientY, x: e.clientX, y: e.clientY, moved: false, touch, link: null };
        try { nav.setPointerCapture(e.pointerId); } catch (_) {}
        return;
      }
      const r = nav.getBoundingClientRect();
      drag = { id: e.pointerId, sx: e.clientX, sy: e.clientY, ox: r.left, oy: r.top, x: e.clientX, y: e.clientY, moved: false, touch, vx: 0, vy: 0, t: performance.now() };
    });

    document.addEventListener("pointermove", (e) => {
      if (hl && e.pointerId === hl.id) {
        hl.x = e.clientX; hl.y = e.clientY;
        if (!hl.moved) {
          const dx = e.clientX - hl.sx, dy = e.clientY - hl.sy;
          if (Math.hypot(dx, dy) > (hl.touch ? 12 : 6)) {
            hl.moved = true;
            nav.classList.add("is-hl-dragging");
            highlight.style.transition = "none";
            if (!stripRaf) stripRaf = requestAnimationFrame(stripAutoScroll);
          }
        }
        if (hl.moved) {
          // inside the strip's band = scrub the page; pulled clear of the
          // bar = you meant to move the dock
          const br = bar.getBoundingClientRect();
          const out = isVertical()
            ? Math.max(br.left - e.clientX, e.clientX - br.right, 0)
            : Math.max(br.top - e.clientY, e.clientY - br.bottom, 0);
          const band = (isVertical() ? br.width : br.height) * 1.4 + 12;
          if (out > band) {
            const { id, sx, sy, touch } = hl;
            hl = null;
            nav.classList.remove("is-hl-dragging");
            if (highlight) highlight.style.transition = "";
            drag = { id, sx, sy, ox: 0, oy: 0, x: e.clientX, y: e.clientY, moved: false, touch, vx: 0, vy: 0, t: performance.now() };
            beginDrag(e);
            dragMove(e);
            return;
          }
          const link = nearestLink(e.clientX, e.clientY);
          if (link && link !== hl.link) {
            hl.link = link;
            moveHighlight(link, true);
            const id = (link.getAttribute("href") || "").replace(/^#/, "");
            const sec = id ? document.getElementById(id) : null;
            if (sec) sec.scrollIntoView({ behavior: "auto", block: "start" });
          }
        }
        return;
      }
      if (!drag || e.pointerId !== drag.id) return;
      if (!drag.moved) {
        const dx = e.clientX - drag.sx, dy = e.clientY - drag.sy;
        if (Math.hypot(dx, dy) <= (drag.touch ? 12 : 6)) return;
        beginDrag(e);
      }
      dragMove(e);
    });

    document.addEventListener("pointerup", (e) => {
      if (hl && e.pointerId === hl.id) {
        const d = hl; hl = null;
        nav.classList.remove("is-hl-dragging");
        if (highlight) highlight.style.transition = "";
        try { nav.releasePointerCapture(e.pointerId); } catch (_) {}
        if (d.moved && d.link) {
          suppress = true;
          setTimeout(() => { suppress = false; }, 220);
          goTo(d.link, true);
        }
        if (stripRaf) { cancelAnimationFrame(stripRaf); stripRaf = 0; }
        return;
      }
      if (!drag || e.pointerId !== drag.id) return;
      const moved = drag.moved;
      drag = null;
      state.dragging = false;
      nav.classList.remove("is-dragging", "no-anim");
      floatOff();
      preview(null);
      if (stripRaf) { cancelAnimationFrame(stripRaf); stripRaf = 0; }
      if (!moved) return;
      suppress = true;
      setTimeout(() => { suppress = false; }, 200);
      applyTarget(chooseEdge(e.clientX, e.clientY), true);
      DS.haptic([12, 24, 8]);
    });

    document.addEventListener("pointercancel", () => {
      drag = null; hl = null;
      state.dragging = false;
      if (stripRaf) { cancelAnimationFrame(stripRaf); stripRaf = 0; }
      nav.classList.remove("is-dragging", "is-hl-dragging", "no-anim");
      floatOff();
      preview(null);
    });

    nav.addEventListener("click", (e) => {
      if (suppress) { e.preventDefault(); e.stopPropagation(); }
    }, true);

    /* ── settings interactions ─────────────────────────────────────── */
    gear.addEventListener("click", (e) => { e.stopPropagation(); toggle(); });
    closeBtn.addEventListener("click", close);
    document.addEventListener("click", (e) => { if (state.expanded && !nav.contains(e.target)) close(); }, true);
    document.addEventListener("keydown", (e) => { if (e.key === "Escape" && state.expanded) close(); });
    panel.addEventListener("click", (e) => {
      const t = e.target.closest("[data-theme-choice]");
      if (t) { P.set("theme", t.dataset.themeChoice); reflect(); cfg.onSettingsChange("theme"); return; }
      const pal = e.target.closest("[data-palette-choice]");
      if (pal) { P.set("palette", pal.dataset.paletteChoice); reflect(); cfg.onSettingsChange("palette"); return; }
      const d = e.target.closest("[data-edge-choice]");
      if (d) { applyTarget(d.dataset.edgeChoice, true); cfg.onSettingsChange("edge"); }
    });
    [["lrdl-motion", "motion"], ["lrdl-contrast", "contrast"], ["lrdl-invert", "invert"], ["lrdl-haptics", "haptics"]].forEach(([id, key]) => {
      const el = panel.querySelector("#" + id);
      if (el) el.addEventListener("change", (e) => { P.set(key, e.target.checked ? "1" : "0"); cfg.onSettingsChange(key); });
    });
    cfg.appSettings.forEach((s) => {
      const el = panel.querySelector("#lrdl-app-" + CSS.escape(s.id));
      if (el) el.addEventListener("change", (e) => { if (s.onChange) s.onChange(e.target.checked); });
    });

    /* ── scroll + resize ───────────────────────────────────────────── */
    document.addEventListener("scroll", queueSpy, { passive: true, capture: true });
    document.addEventListener("scroll", queueAlong, { passive: true, capture: true });
    addEventListener("resize", () => {
      if (state.expanded) {
        const card = cardTarget();
        state.cardSide = card.side;
        pos = { x: card.x, y: card.y, w: card.w, h: card.h };
        nav.style.width = card.w + "px";
        nav.style.height = card.h + "px";
        setBox(card.x, card.y);
        if (card.side) {
          document.body.dataset.lrdlLane = card.side;
          document.body.style.setProperty("--lrdl-lane", card.w + "px");
          delete document.body.dataset.lrdlSide;
        } else {
          // narrow again: the card is a sheet, so the lane has to go
          document.body.style.removeProperty("--lrdl-lane");
          delete document.body.dataset.lrdlLane;
          if (isVertical()) document.body.dataset.lrdlSide = state.edge;
          else delete document.body.dataset.lrdlSide;
        }
        return;
      }
      if (!P.stored("edge")) {
        const want = defaultEdge();
        if (want !== state.edge) { applyTarget(want, false); return; }
      }
      applyTarget(state.edge, false);
    });
    if (window.visualViewport) visualViewport.addEventListener("resize", () => applyTarget(state.edge, false), { passive: true });

    /* ── init ──────────────────────────────────────────────────────── */
    state.edge = P.stored("edge") || defaultEdge();
    nav.dataset.edge = state.edge;
    document.body.classList.add("has-dock");
    document.documentElement.classList.add("has-dock");
    document.body.dataset.edge = state.edge;
    document.documentElement.dataset.edge = state.edge;

    applyMode();
    renderLinks();
    applyMode();
    const start = targetFor(state.edge, nav.offsetWidth, nav.offsetHeight);
    pos = { x: start.x, y: start.y, w: nav.offsetWidth, h: nav.offsetHeight };
    nav.style.setProperty("--dx", start.x + "px");
    nav.style.setProperty("--dy", start.y + "px");
    applyBody();
    moveHighlight(activeNow(), true);
    queueSpy();
    requestAnimationFrame(() => nav.classList.add("is-ready"));

    const mo = new MutationObserver(() => {
      clearTimeout(mo._t);
      mo._t = setTimeout(() => {
        const list = collectItems();
        const next = list.map((it) => it.href);
        const changed = next.length !== renderedHrefs.length || next.some((h, i) => h !== renderedHrefs[i]);
        if (changed) { renderLinks(); applyMode(); applyTarget(state.edge, false); }
        else { refreshComponents(); layoutAlong(); }
      }, 140);
    });
    mo.observe(document.body, { childList: true, subtree: true });

    return {
      el: nav,
      place: (e) => applyTarget(e, true),
      open,
      close,
      toggle,
      refresh: () => { renderLinks(); applyTarget(state.edge, false); },
      _auditDetail: () => {
        const d = nav.getBoundingClientRect();
        const out = [];
        componentEls.forEach((el) => {
          if (el.closest(".dock")) return;
          const r = el.getBoundingClientRect();
          if (!r.width || !r.height) return;
          const l = Math.max(r.left, 0), rr = Math.min(r.right, innerWidth);
          const t = Math.max(r.top, 0), bb = Math.min(r.bottom, innerHeight);
          if (rr > l && bb > t && l < d.right - 1 && rr > d.left + 1 && bb > d.top + 1 && t < d.bottom - 1) {
            out.push({ tag: el.tagName, cls: String(el.className).slice(0, 50), l: Math.round(r.left), r: Math.round(r.right), t: Math.round(r.top), b: Math.round(r.bottom), op: getComputedStyle(el).opacity, vis: getComputedStyle(el).visibility });
          }
        });
        return { dock: { l: d.left, r: d.right, t: d.top, b: d.bottom }, out: out.slice(0, 8) };
      },
      _dbg: () => ({ components: componentEls.length, floating: state.floating, preview: state.previewEdge, edge: state.edge, side: document.body.dataset.lrdlSide || null, beside: document.querySelectorAll(".beside-left, .beside-right").length }),
      audit: () => {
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
        return { edge: state.edge, lane: document.body.dataset.lrdlLane || null, side: document.body.dataset.lrdlSide || null, visible, boxes };
      },
    };
  };
})();
