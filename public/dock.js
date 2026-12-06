/* LRDL dock — a modular, state-driven floating bar.

   The bar is built from the page's heading hierarchy: a top-level heading per
   section, its subheadings in a quieter second row, and its sub-subheadings in
   the outline card. There is no scrolling in the bar. When space runs out the
   subheadings collapse into the outline first, then the headings do too,
   leaving only the contents button and the gear.

   One state object, one geometry source (offsetWidth, never estimates), one
   render pass per change, safe-area aware on all four edges. */
(() => {
  "use strict";

  const DS = window.DS;
  const UI = window.UI;
  if (!DS || !UI) return;

  const esc = DS.esc;
  const clamp = (n, a, b) => Math.max(a, Math.min(b, n));
  const GEAR =
    '<circle cx="12" cy="12" r="3.2"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.9l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.9-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.9.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.9 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.9l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.9.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.9-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.9V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z"/>';
  const LIST = '<circle cx="4.5" cy="6" r="1.1" fill="currentColor" stroke="none"/><circle cx="4.5" cy="12" r="1.1" fill="currentColor" stroke="none"/><circle cx="4.5" cy="18" r="1.1" fill="currentColor" stroke="none"/><path d="M8.5 6h11M8.5 12h11M8.5 18h7"/>';

  UI.dock = (config = {}) => {
    /* ── configuration (everything is overridable per site) ─────────── */
    const cfg = Object.assign({
      label: "Site",
      settingsTitle: "Settings",
      contentsTitle: "Contents",
      appSettings: [],
      appSettingsTitle: "This app",
      items: [],
      autoNav: false,
      navSelector: "section[id]",
      defaultEdge: "auto",
      onSettingsChange: () => {},
      labels: "auto",          // auto | always | never
      railWidth: 40,           // vertical rail item size
      gap: 3,
      dodge: true,             // wrap-around reflow on side rails
      sheetBelow: 640,         // phones: card is a sheet
      cardAbove: 720,           // tablet portrait and up: docked panel
      cardSides: { top: "left", bottom: "right", left: "left", right: "right" },
      spy: true,
      levels: ["h3", "h4"],    // subheading, sub-subheading (by id, in order)
    }, config);
    cfg.cardSides = Object.assign({ top: "left", bottom: "right", left: "left", right: "right" }, config.cardSides || {});

    const P = DS.prefs;
    const M = DS.motion || { soft: "cubic-bezier(0.26,1.08,0.38,1)", bounce: "cubic-bezier(0.32,1.4,0.62,1)" };

    /* ── state ─────────────────────────────────────────────────────── */
    const state = {
      edge: null,
      expanded: false,
      mode: null,              // "settings" | "outline"
      dragging: false,
      floating: false,
      previewEdge: null,
      single: false,
      cardSide: null,
      tier: "full",            // full | subs-hidden | bare
      tree: [],
      barH: 0,                 // collapsed bar height: the reserved edge band
      barBox: null,            // the bar's footprint while a pop-up covers it
    };
    let pos = { x: 0, y: 0, w: 0, h: 0 };
    let drag = null;           // bar drag
    let suppress = false;
    let spyLocked = 0, spyRaf = 0, alongRaf = 0, alongPasses = 0, dodgeEpoch = 0;
    let dodgeAnimUntil = 0, dodgeAnimTimer = 0, dodgeSettleTimer = 0, dodgePending = false, wrapAnimFrom = 0, laneOffTimer = 0;
    let snapAnim = null, cardAnim = null, cardMove = null, settledTimer = 0, closeTimer = 0, outlineTimer = 0, trap = null;
    const sizeCache = {};   // { vertical: {w,h}, horizontal: {w,h} }

    /* ── viewport + safe areas ─────────────────────────────────────── */
    // The bar is pinned to the *visual* viewport: a phone's URL/tab bar hides
    // as you scroll and the visible height grows, and the bar has to follow that
    // immediately. (Cards keep the safer clamped box below.)
    function visualBox() {
      const vv = window.visualViewport;
      const zoomed = vv && Math.abs((vv.scale || 1) - 1) > 0.01;
      if (vv && !zoomed) return { w: vv.width || document.documentElement.clientWidth || innerWidth, h: vv.height };
      return { w: document.documentElement.clientWidth || innerWidth, h: innerHeight };
    }
    function viewport() {
      const vv = window.visualViewport;
      const zoomed = vv && Math.abs((vv.scale || 1) - 1) > 0.01;
      const w = document.documentElement.clientWidth || innerWidth;
      // during an emulator/OS resize the visual viewport can be a frame behind
      // the layout viewport; never claim a box taller than the page actually has
      const h = vv && !zoomed ? Math.min(vv.height, document.documentElement.clientHeight || vv.height) : innerHeight;
      return { w, h };
    }
    function insets() {
      const cs = getComputedStyle(document.documentElement);
      const n = (name) => parseFloat(cs.getPropertyValue(name)) || 0;
      return { t: n("--safe-top"), r: n("--safe-right"), b: n("--safe-bottom"), l: n("--safe-left") };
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
    // media queries measure the viewport *with* the scrollbar, which is what a
    // 720px breakpoint means to a designer — and they update in the same frame
    const isWide = () => !isPhone() && matchMedia(`(min-width: ${cfg.cardAbove}px)`).matches;

    function border() {
      const cs = getComputedStyle(nav);
      return (parseFloat(cs.borderLeftWidth) || 0) * 2;
    }
    // a side rail sits against the page column, not out in the far margin:
    // the content wraps around it instead of the rail floating away from it
    function targetFor(edge, w, h) {
      const m = 14;
      const { w: vw, h: vh } = visualBox();
      const s = insets();
      let x, y;
      if (edge === "top") { x = s.l + (vw - s.l - s.r - w) / 2; y = s.t + m; }
      else if (edge === "bottom") { x = s.l + (vw - s.l - s.r - w) / 2; y = vh - s.b - h - m; }
      else if (edge === "left") { x = s.l + m; y = s.t + (vh - s.t - s.b - h) / 2; }
      else { x = vw - s.r - w - m; y = s.t + (vh - s.t - s.b - h) / 2; }
      const pad = 8;
      return {
        x: clamp(x, s.l + pad, Math.max(s.l + pad, vw - s.r - w - pad)),
        y: clamp(y, s.t + pad, Math.max(s.t + pad, vh - s.b - h - pad)),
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
      <div class="dock-bar">
        <span class="dock-highlight" aria-hidden="true"></span>
        <div class="dock-items" id="lrdl-items"></div>
        <button class="dock-contents" type="button" aria-label="${esc(cfg.contentsTitle)}" aria-expanded="false" aria-controls="lrdl-outline"><svg class="dock-icon" viewBox="0 0 24 24" aria-hidden="true">${LIST}</svg><span class="dock-contents-text">${esc(cfg.contentsTitle)}</span></button>
        <button class="dock-gear" type="button" aria-label="${esc(cfg.settingsTitle)}" aria-expanded="false" aria-controls="lrdl-settings"><svg class="dock-icon" viewBox="0 0 24 24" aria-hidden="true">${GEAR}</svg></button>
      </div>
      <div class="dock-subs" id="lrdl-subs" aria-label="Subsections"></div>
      <section class="dock-card dock-pane dock-settings sheet" id="lrdl-settings" aria-label="${esc(cfg.settingsTitle)}" hidden>
        <header class="sheet-head">
          <div class="sheet-titles"><span class="sheet-kicker">Make it yours</span><h2>${esc(cfg.settingsTitle)}</h2></div>
          <button class="sheet-close pane-close settings-close" type="button" aria-label="Close settings">×</button>
        </header>
        <div class="pane-scroll sheet-body settings-scroll">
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
          ${UI.switch({ id: "lrdl-fonts", label: "Atkinson for all text", hint: "Hero, numbers and code included" })}
        </fieldset>
        <fieldset class="set-group"><legend>Content</legend>
          ${UI.switch({ id: "lrdl-dodge", label: "Dodge content", hint: "Move text around the bar" })}
        </fieldset>
        <fieldset class="set-group"><legend>Bar edge</legend>
          <div class="segset" data-pref="edge"><button type="button" data-edge-choice="bottom">Bottom</button><button type="button" data-edge-choice="top">Top</button><button type="button" data-edge-choice="left">Left</button><button type="button" data-edge-choice="right">Right</button></div>
        </fieldset>
        ${appHTML}
        <p class="fine">Stays in this browser. No account, no cookies from this panel.</p>
        </div>
        <span class="edge-fade is-top" aria-hidden="true"></span>
        <span class="edge-fade is-bottom" aria-hidden="true"></span>
      </section>
      <section class="dock-card dock-pane dock-outline sheet" id="lrdl-outline" aria-label="${esc(cfg.contentsTitle)}" hidden>
        <header class="sheet-head">
          <div class="sheet-titles"><span class="sheet-kicker">On this page</span><h2>${esc(cfg.contentsTitle)}</h2></div>
          <button class="sheet-close pane-close outline-close" type="button" aria-label="Close contents">×</button>
        </header>
        <div class="pane-scroll sheet-body outline-scroll">
        <div class="outline-top">
          <div class="outline-now" aria-live="polite">
            <span class="outline-now-no" id="lrdl-now-no">01</span>
            <span class="outline-now-title" id="lrdl-now-title">Top</span>
            <span class="outline-now-meta" id="lrdl-now-meta">1 / 1</span>
          </div>
          <div class="outline-progress" aria-hidden="true"><span id="lrdl-progress"></span></div>
        </div>
        <div class="outline-body">
          <div class="outline-list" id="lrdl-outline-list"></div>
        </div>
        </div>
        <span class="edge-fade is-top" aria-hidden="true"></span>
        <span class="edge-fade is-bottom" aria-hidden="true"></span>
      </section>`;
    document.body.appendChild(nav);

    const bar = nav.querySelector(".dock-bar");
    const itemsEl = nav.querySelector(".dock-items");
    const subsEl = nav.querySelector(".dock-subs");
    const highlight = nav.querySelector(".dock-highlight");
    const gear = nav.querySelector(".dock-gear");
    const contentsBtn = nav.querySelector(".dock-contents");
    const settingsPanel = nav.querySelector(".dock-settings");
    const outlinePanel = nav.querySelector(".dock-outline");
    // the close lives at the bottom-right of the sheet itself, not in the
    // header: move it out so the sheet is its containing block (one-handed
    // reach, and the header no longer reserves a corner)
    [settingsPanel, outlinePanel].forEach((panel) => {
      if (!panel) return;
      panel.querySelectorAll(".sheet-close").forEach((b) => panel.appendChild(b));
    });
    const outlineList = nav.querySelector("#lrdl-outline-list");
    const nowNo = nav.querySelector("#lrdl-now-no");
    const nowTitle = nav.querySelector("#lrdl-now-title");
    const nowMeta = nav.querySelector("#lrdl-now-meta");
    const progressBar = nav.querySelector("#lrdl-progress");
    const outlineTop = nav.querySelector(".outline-top");
    const outlineScroll = nav.querySelector(".outline-scroll");
    const settingsScroll = nav.querySelector(".settings-scroll");
    const fades = [...nav.querySelectorAll(".dock-pane")].map((card) => ({
      scroll: card.querySelector(".pane-scroll"),
      top: card.querySelector(".edge-fade.is-top"),
      bottom: card.querySelector(".edge-fade.is-bottom"),
    }));
    // the blur band only shows when there is more content in that direction,
    // so the first/last row is never sitting under it
    function updateEdgeFades() {
      fades.forEach(({ scroll, top, bottom }) => {
        if (!scroll) return;
        const y = scroll.scrollTop;
        const max = scroll.scrollHeight - scroll.clientHeight;
        if (top) top.classList.toggle("is-on", y > 2);
        if (bottom) bottom.classList.toggle("is-on", max - y > 2);
      });
    }
    if (outlineScroll) outlineScroll.addEventListener("scroll", updateEdgeFades, { passive: true });
    if (settingsScroll) settingsScroll.addEventListener("scroll", updateEdgeFades, { passive: true });
    const closeBtns = [...nav.querySelectorAll(".sheet-close")];

    // The drop preview is a ghost of the bar in its target shape. It is one
    // element, animated as a box (position + size) from wherever it last was,
    // so every state change (bar <-> rail, slot <-> slot, hidden <-> shown)
    // is a morph rather than a jump.
    const zone = document.createElement("div");
    zone.className = "dock-zone";
    zone.hidden = true;
    document.body.appendChild(zone);
    let zoneEdge = null, zoneHideTimer = 0;

    // pop-ups (phone / below the panel width) get a scrim and pop in place;
    // the wide side panel is docked and never uses it
    const scrim = document.createElement("div");
    scrim.className = "dock-scrim";
    scrim.hidden = true;
    scrim.setAttribute("aria-hidden", "true");
    document.body.appendChild(scrim);
    scrim.addEventListener("click", () => closeCard());
    let scrimTimer = 0;
    function showScrim() {
      clearTimeout(scrimTimer);
      if (!scrim.hidden) return;
      scrim.hidden = false;
      if (DS.motionOff()) scrim.classList.add("no-anim");
      requestAnimationFrame(() => scrim.classList.add("show"));
    }
    function hideScrim() {
      scrim.classList.remove("show");
      clearTimeout(scrimTimer);
      scrimTimer = setTimeout(() => {
        if (!scrim.classList.contains("show")) { scrim.hidden = true; scrim.classList.remove("no-anim"); }
      }, 320);
    }

    const panelFor = (mode) => (mode === "outline" ? outlinePanel : settingsPanel);

    /* ── the heading tree ──────────────────────────────────────────── */
    function collectTree() {
      if (!cfg.autoNav) {
        return (cfg.items || []).map((it) => ({ icon: "", el: null, ...it, children: it.children || [] }));
      }
      const sel = typeof cfg.autoNav === "string" ? cfg.autoNav : cfg.navSelector;
      return [...document.querySelectorAll(sel)].map((el) => {
        const h = el.querySelector(".h2, h2");
        const root = {
          id: el.id,
          label: el.getAttribute("data-nav") || (h ? h.textContent.trim() : el.id),
          icon: el.getAttribute("data-icon") || "",
          el,
          children: [],
        };
        let group = null;
        el.querySelectorAll("h3[id], h4[id]").forEach((node) => {
          const item = {
            id: node.id,
            label: node.getAttribute("data-nav") || node.textContent.trim(),
            icon: "",
            el: node,
            children: [],
          };
          if (node.tagName === "H3") { root.children.push(item); group = item; }
          else if (group) group.children.push(item);
        });
        return root;
      });
    }
    function rootOf(item) {
      return state.tree.find((r) => r === item || r.children.includes(item) || r.children.some((c) => c.children.includes(item))) || null;
    }
    function idOf(item) { return item.el ? item.el.id : item.id; }

    function makeLink(item, cls) {
      const a = document.createElement("a");
      a.className = "dock-link" + (cls ? " " + cls : "");
      a.href = "#" + idOf(item);
      // the rail hides .dock-text, so the name has to live on the link itself
      a.setAttribute("aria-label", item.label);
      a.innerHTML = (item.icon ? `<svg class="dock-icon" viewBox="0 0 24 24" aria-hidden="true">${item.icon}</svg>` : "") +
        `<span class="dock-text">${esc(item.label)}</span>`;
      a.addEventListener("click", (ev) => {
        if (suppress) { ev.preventDefault(); suppress = false; return; }
        // leave modified clicks alone: they mean new tab / new window
        if (ev.metaKey || ev.ctrlKey || ev.shiftKey || ev.altKey) return;
        ev.preventDefault();
        pick(item);
      });
      return a;
    }

    function renderNav(keepId) {
      state.tree = collectTree();
      itemsEl.innerHTML = "";
      state.tree.forEach((item) => itemsEl.appendChild(makeLink(item)));
      renderSubs();
      renderOutline();
      const wanted = keepId || (state.tree[0] && state.tree[0].id);
      let link = wanted ? [...itemsEl.querySelectorAll(".dock-link")].find((a) => a.getAttribute("href") === "#" + wanted) : null;
      if (!link) link = itemsEl.querySelector(".dock-link");
      setActive(link, false);
      refreshComponents();
      hideSingleSection(state.tree.length <= 1 && !!cfg.autoNav);
    }

    function renderSubs() {
      const root = activeItem();
      subsEl.innerHTML = "";
      if (!root) return;
      root.children.forEach((child) => subsEl.appendChild(makeLink(child, "dock-sub")));
    }

    const pad2 = (n) => String(n).padStart(2, "0");
    function outlineRow(item, level, no, count, i) {
      return `<a class="outline-row lv${level}" href="#${esc(idOf(item))}" data-id="${esc(idOf(item))}"${i != null ? ` style="--i:${i}"` : ""}>` +
        `<span class="outline-no" aria-hidden="true">${esc(no)}</span>` +
        `<span class="outline-label">${esc(item.label)}</span>` +
        (count != null ? `<span class="outline-count">${count}</span>` : "") +
        `</a>`;
    }
    // one chapter block: a serif title, its own progress bar, then its items
    function outlineChapterBlock(l1, i1) {
      const count = l1.children.length + l1.children.reduce((n, c) => n + c.children.length, 0);
      const meta = count ? `${count} ${count === 1 ? "item" : "items"}` : "";
      let html = `<section class="outline-block" data-chapter="${esc(idOf(l1))}" style="--i:${i1}">` +
        `<a class="outline-chapter-head" href="#${esc(idOf(l1))}" data-id="${esc(idOf(l1))}">` +
          `<span class="outline-chapter-no" aria-hidden="true">${pad2(i1 + 1)}</span>` +
          `<span class="outline-chapter-label">${esc(l1.label)}</span>` +
          `<span class="outline-chapter-meta">${esc(meta)}</span>` +
          `<span class="outline-chapter-mark" aria-hidden="true">→</span>` +
        `</a>` +
        `<span class="outline-chapter-bar" aria-hidden="true"><i data-bar="${esc(idOf(l1))}"></i></span>` +
        `<div class="outline-items">`;
      l1.children.forEach((l2, i2) => {
        html += outlineRow(l2, 2, `${pad2(i1 + 1)}.${pad2(i2 + 1)}`, null);
        l2.children.forEach((l3) => { html += outlineRow(l3, 3, "", null); });
      });
      if (!l1.children.length) {
        html += `<a class="outline-row lv2 outline-jump" href="#${esc(idOf(l1))}" data-id="${esc(idOf(l1))}">` +
          `<span class="outline-no" aria-hidden="true">→</span>` +
          `<span class="outline-label">Go to ${esc(l1.label)}</span></a>`;
      }
      return html + `</div></section>`;
    }
    function bindOutlineRows() {
      outlineList.querySelectorAll(".outline-row, .outline-chapter-head").forEach((a) => {
        a.addEventListener("click", (ev) => {
          ev.preventDefault();
          const item = findItem(a.dataset.id);
          if (!item) return;
          const root = rootOf(item);
          if (root) {
            const rootLink = [...itemsEl.querySelectorAll(".dock-link")].find((l) => l.getAttribute("href") === "#" + root.id);
            if (rootLink) setActive(rootLink, true);
          }
          if (state.expanded) closeCard(false, () => goTo(item));
          else goTo(item);
        });
      });
    }
    function renderOutline() {
      outlineList.innerHTML = state.tree.map((l1, i1) => outlineChapterBlock(l1, i1)).join("");
      bindOutlineRows();
      markCurrent();
      requestAnimationFrame(updateEdgeFades);
    }
    function findItem(id) {
      for (const r of state.tree) {
        if (r.id === id) return r;
        for (const c of r.children) {
          if (c.id === id) return c;
          for (const d of c.children) if (d.id === id) return d;
        }
      }
      return null;
    }
    function goTo(item) {
      const el = item.el || document.getElementById(idOf(item));
      if (!el) return;
      spyLocked = performance.now() + 900;
      el.scrollIntoView({ behavior: DS.motionOff() ? "auto" : "smooth", block: "start" });
      if (DS.overlay) DS.overlay.setHash("#" + idOf(item));
      else { try { history.replaceState(null, "", "#" + idOf(item)); } catch (_) {} }
      // closing the card re-fits the bar, which can put the previous chapter
      // back in the bar; the one you asked for owns it from here on
      const root = rootOf(item);
      if (root) {
        const link = [...itemsEl.querySelectorAll(".dock-link")]
          .find((l) => l.getAttribute("href") === "#" + root.id);
        if (link) setActive(link, true);
      }
      // after the smooth scroll lands, re-read the hierarchy so the clicked
      // subheading is the one that ends up marked
      clearTimeout(goTo._t);
      goTo._t = setTimeout(() => {
        spyLocked = 0;
        // the pick can be undone by the card closing (the bar re-fits while the
        // page is still at the old position); once the jump has landed, the
        // chapter that was asked for owns the bar
        const root = rootOf(item);
        if (root) {
          const link = [...itemsEl.querySelectorAll(".dock-link")]
            .find((l) => l.getAttribute("href") === "#" + root.id);
          if (link) setActive(link, true);
        }
        markCurrent();
      }, 1000);
    }
    function pick(item) {
      const root = rootOf(item);
      if (root) {
        const rootLink = [...itemsEl.querySelectorAll(".dock-link")].find((l) => l.getAttribute("href") === "#" + root.id);
        if (rootLink) setActive(rootLink, true);
      }
      if (state.expanded) closeCard(false, () => goTo(item));
      else goTo(item);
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

    /* ── active / subcurrent / outline current ─────────────────────── */
    function activeNow() { return itemsEl.querySelector('.dock-link[aria-current="page"]'); }
    function activeItem() {
      const a = activeNow();
      if (!a) return null;
      const id = (a.getAttribute("href") || "").slice(1);
      return state.tree.find((r) => r.id === id) || null;
    }
    function moveHighlight(link, instantMove) {
      if (!link || !highlight) return;
      if (instantMove) highlight.style.transition = "none";
      // a small inset keeps the ink pill from merging with the bar's end cap
      const inset = 3;
      highlight.style.width = Math.max(0, link.offsetWidth - inset * 2) + "px";
      highlight.style.height = Math.max(0, link.offsetHeight - inset * 2) + "px";
      highlight.style.transform = `translate(${link.offsetLeft + inset}px, ${link.offsetTop + inset}px)`;
      if (instantMove) { void highlight.offsetWidth; highlight.style.transition = ""; }
    }
    // the ink pill belongs to the item: whenever the bar re-lays itself out
    // (shape flip, tier change, resize), re-pin it to the active link
    if (window.ResizeObserver) {
      const ro = new ResizeObserver(() => { const a = activeNow(); if (a) moveHighlight(a, true); });
      ro.observe(bar);
    }
    function setActive(link, animate) {
      if (!link) return;
      itemsEl.querySelectorAll(".dock-link").forEach((a) => {
        if (a === link) a.setAttribute("aria-current", "page");
        else a.removeAttribute("aria-current");
      });
      moveHighlight(link, !animate);
      renderSubs();
      settleBar();
      markCurrent();
    }
    // the bar's height depends on whether this section has subheadings; keep
    // the main row anchored (the sub row appears on its inner side)
    function settleBar() {
      if (state.expanded || state.single || !pos.w) return;
      // never measure while the shell is animating: the animated width/height
      // would be mistaken for the settled size and pin the bar at a bad spot
      if (state.dragging || snapAnim || nav.classList.contains("is-morphing") ||
          nav.classList.contains("is-animating") || nav.classList.contains("is-closing")) return;
      const w = nav.offsetWidth, h = nav.offsetHeight;
      if (w === pos.w && h === pos.h) return;
      const t = targetFor(state.edge, w, h);
      pos = { x: t.x, y: t.y, w, h };
      nav.classList.add("no-anim");
      setBox(t.x, t.y);
      void nav.offsetWidth;
      nav.classList.remove("no-anim");
      applyBody();
    }
    function markCurrent() {
      const marker = viewport().h * 0.4;
      const root = activeItem();
      let sub = null, subsub = null;
      if (root) {
        root.children.forEach((c) => { if (c.el && c.el.getBoundingClientRect().top <= marker) sub = c; });
        if (sub) sub.children.forEach((d) => { if (d.el && d.el.getBoundingClientRect().top <= marker) subsub = d; });
      }
      subsEl.querySelectorAll(".dock-sub").forEach((a) => {
        const id = (a.getAttribute("href") || "").slice(1);
        if (sub && id === sub.id) a.setAttribute("aria-current", "true");
        else a.removeAttribute("aria-current");
      });
      const current = subsub || sub || root;
      // each chapter block: read how much of it sits above the reading line,
      // fill its bar, and flag the one the page is in
      outlineList.querySelectorAll(".outline-block").forEach((block) => {
        const ch = state.tree.find((r) => r.id === block.dataset.chapter);
        if (!ch || !ch.el) return;
        const r = ch.el.getBoundingClientRect();
        const p = clamp((marker - r.top) / Math.max(1, r.height), 0, 1);
        const bar = block.querySelector(".outline-chapter-bar i");
        if (bar) bar.style.transform = `scaleX(${p.toFixed(3)})`;
        block.classList.toggle("is-current", !!root && ch.id === root.id);
      });
      outlineList.querySelectorAll(".outline-row").forEach((a) => {
        const on = !!current && a.dataset.id === idOf(current);
        a.classList.toggle("is-current", on);
        if (on) a.setAttribute("aria-current", "true"); else a.removeAttribute("aria-current");
      });
      outlineList.querySelectorAll(".outline-chapter-head").forEach((a) => {
        const on = !!(root && current === root && a.dataset.id === root.id);
        a.classList.toggle("is-current", on);
        if (on) a.setAttribute("aria-current", "true"); else a.removeAttribute("aria-current");
      });
      if (root) {
        const idx = state.tree.indexOf(root) + 1;
        if (nowNo) {
          const txt = pad2(idx);
          if (nowNo.textContent !== txt && !DS.motionOff() && nowNo.parentElement) {
            nowNo.parentElement.animate(
              [{ transform: "translateY(-3px)", opacity: 0.4 }, { transform: "none", opacity: 1 }],
              { duration: 240, easing: M.soft }
            );
          }
          nowNo.textContent = txt;
        }
        if (nowTitle) nowTitle.textContent = root.label;
        if (nowMeta) nowMeta.textContent = `${idx} / ${state.tree.length}`;
      }
      if (progressBar) {
        const sc = (DS.scroller && DS.scroller()) || document.documentElement;
        const max = sc.scrollHeight - sc.clientHeight;
        const p = max > 0 ? clamp(sc.scrollTop / max, 0, 1) : 0;
        progressBar.style.transform = `scaleX(${p.toFixed(4)})`;
      }
    }
    function spy() {
      spyRaf = 0;
      if (!cfg.spy || !state.tree.length || performance.now() < spyLocked) return;
      const marker = viewport().h * 0.4;
      const DEAD = 28;
      let idx = 0;
      state.tree.forEach((it, i) => { if (it.el.getBoundingClientRect().top <= marker) idx = i; });
      const cur = activeNow();
      const curId = cur ? (cur.getAttribute("href") || "").slice(1) : "";
      const curIdx = state.tree.findIndex((s) => s.id === curId);
      if (curIdx >= 0 && Math.abs(idx - curIdx) === 1) {
        const boundary = state.tree[Math.max(idx, curIdx)].el.getBoundingClientRect().top;
        if (Math.abs(boundary - marker) < DEAD) idx = curIdx;
      }
      const wanted = state.tree[idx];
      const link = [...itemsEl.querySelectorAll(".dock-link")].find((a) => a.getAttribute("href") === "#" + wanted.id);
      if (link && link.getAttribute("aria-current") !== "page") setActive(link, true);
      else markCurrent();
    }
    function queueSpy() { if (!spyRaf) spyRaf = requestAnimationFrame(spy); }

    /* ── no scrolling: fit the bar by collapsing levels ─────────────── */
    function naturalSize() {
      const max = nav.style.maxWidth;
      nav.style.maxWidth = "none";
      const w = nav.offsetWidth, h = nav.offsetHeight;
      nav.style.maxWidth = max;
      return { w, h };
    }
    function subsWidest() {
      if (isVertical() || !state.tree.some((r) => r.children.length)) return 0;
      const probe = subsEl.cloneNode(false);
      probe.removeAttribute("id");
      probe.style.cssText = "position:absolute;left:0;top:0;width:max-content;visibility:hidden;pointer-events:none;";
      nav.appendChild(probe);
      let max = 0;
      state.tree.forEach((root) => {
        probe.innerHTML = "";
        root.children.forEach((child) => probe.appendChild(makeLink(child, "dock-sub")));
        max = Math.max(max, probe.scrollWidth);
      });
      probe.remove();
      return max;
    }
    function fit() {
      const v = isVertical();
      const { w: vw, h: vh } = viewport();
      const s = insets();
      const availW = vw - s.l - s.r - 16;
      const availH = vh - s.t - s.b - 16;
      const hasSubs = state.tree.some((r) => r.children.length);
      nav.classList.toggle("is-vertical", v);
      nav.classList.remove("is-condensed", "no-subs", "is-bare");
      nav.style.setProperty("--dock-item", (v ? cfg.railWidth : 46) + "px");
      nav.classList.toggle("has-subs", hasSubs);
      if (v) nav.classList.add("no-subs");
      else if (hasSubs && subsWidest() > availW) nav.classList.add("no-subs");
      let size = naturalSize();
      if (!v && (cfg.labels === "never" || (cfg.labels === "auto" && size.w > availW))) {
        nav.classList.add("is-condensed");
        nav.style.setProperty("--dock-item", "40px");   // slim icons fit longer
        size = naturalSize();
      }
      if (!v && nav.classList.contains("is-condensed") && size.w > availW) {
        for (const px of [36, 34]) {
          nav.style.setProperty("--dock-item", px + "px");
          size = naturalSize();
          if (size.w <= availW) break;
        }
      }
      if (size.w > availW || (v && size.h > availH)) {
        nav.classList.add("is-bare");
        size = naturalSize();
      }
      state.tier = nav.classList.contains("is-bare") ? "bare"
        : nav.classList.contains("no-subs") ? "subs-hidden" : "full";
      return size;
    }

    /* ── rendering ─────────────────────────────────────────────────── */
    function setBox(x, y) {
      nav.style.setProperty("--dx", x + "px");
      nav.style.setProperty("--dy", y + "px");
    }
    function applyBody() {
      const body = document.body;
      const { w, h } = pos;
      const v = isVertical();
      const s = insets();
      body.dataset.edge = state.edge;
      document.documentElement.dataset.edge = state.edge;
      body.style.setProperty("--dock-w", w + "px");
      body.style.setProperty("--dock-h", h + "px");
      body.style.setProperty("--dock-clear-x", v ? w + 14 + (state.edge === "left" ? s.l : s.r) + "px" : "0px");
      body.style.setProperty("--dock-clear-y", v ? "0px" : h + 14 + (state.edge === "top" ? s.t : s.b) + "px");
      body.style.setProperty("--dock-clear-top", state.edge === "top" ? h + 14 + s.t + "px" : "0px");
      body.style.setProperty("--dock-clear-bottom", state.edge === "bottom" ? h + 14 + s.b + "px" : "0px");
      if (v) body.style.setProperty("--rail-lane", cfg.railWidth + 10 + border() + "px");
      else body.style.removeProperty("--rail-lane");
      body.style.setProperty("--bar-h", (state.barH || h) + "px");

      // toasts live in the content area: the lane of a side rail or an open
      // card, the height of a top/bottom bar, and the safe insets
      const railW = cfg.railWidth + 10 + border();
      const cardSide = state.expanded ? state.cardSide : null;
      // a bar in your hand owns no edge: the free strip gets the whole page
      // back the moment it is picked up (the media bar resizes at once)
      const held = !!state.floating;
      const leftLane = held ? 0 : cardSide === "left" ? pos.w + 28
        : (state.edge === "left" ? (state.expanded ? railW : w) + 28 : 0);
      const rightLane = held ? 0 : cardSide === "right" ? pos.w + 28
        : (state.edge === "right" ? (state.expanded ? railW : w) + 28 : 0);
      const topBar = held ? 0 : state.edge === "top" ? (state.barH || h) + 14 : 0;
      const bottomBar = held ? 0 : state.edge === "bottom" ? (state.barH || h) + 14 : 0;
      body.style.setProperty("--toast-l", (leftLane + s.l) + "px");
      body.style.setProperty("--toast-r", (rightLane + s.r) + "px");
      body.style.setProperty("--toast-t", (topBar + s.t) + "px");
      body.style.setProperty("--toast-b", (bottomBar + s.b) + "px");
      // the bar's band is always reserved, so anchors/landing never pop
      const barH = state.barH || h;
      document.documentElement.style.scrollPaddingTop = state.edge === "top" ? (barH + 14 + s.t) + "px" : "0px";
      document.documentElement.style.scrollPaddingBottom = state.edge === "bottom" ? (barH + 14 + s.b) + "px" : "0px";
      // a docked side rail reserves its own lane, exactly like a card: the
      // page always gives the bar its room, so closing a panel lands on the
      // same width instead of flashing full and snapping back
      // only on a wide screen: on a phone the rail is an overlay at the very
      // edge (a 82px lane would eat a third of a 320px column)
      const railSide = !state.expanded && !state.floating && dodgeOn() && v &&
        window.innerWidth >= cfg.cardAbove ? state.edge : null;
      const nextLane = state.expanded && state.cardSide ? state.cardSide : railSide;
      const nextSide = !state.floating && v ? state.edge : null;
      const wrapEl = document.querySelector(".wrap");
      let reflowChange = false;
      if (wrapEl && ((body.dataset.lrdlLane || null) !== nextLane || (body.dataset.lrdlSide || null) !== nextSide)) {
        // remember the page column before a lane/side change so the shared
        // animation can widen it in step with the dodge
        wrapAnimFrom = wrapEl.getBoundingClientRect().width;
        reflowChange = true;
        if (DS.reflow && !state.settling) DS.reflow.capture();
      }
      if (nextLane) {
        clearTimeout(laneOffTimer);
        body.dataset.lrdlLane = nextLane;
        const laneW = state.expanded && state.cardSide ? pos.w + 28 : w + 28;
        body.style.setProperty("--lrdl-lane", laneW + "px");
        body.dataset.lrdlSide = nextLane;
      } else {
        // keep the lane attribute for one transition so the column can ease
        // back to full width instead of snapping when the panel closes
        if (body.dataset.lrdlLane) {
          body.style.setProperty("--lrdl-lane", "0px");
          clearTimeout(laneOffTimer);
          laneOffTimer = setTimeout(() => {
            if (body.dataset.lrdlLane || state.cardSide) return;
            body.style.removeProperty("--lrdl-lane");
          }, 440);
          setTimeout(() => { if (!state.cardSide) delete body.dataset.lrdlLane; }, 440);
        }
        if (nextSide) body.dataset.lrdlSide = nextSide;
        else delete body.dataset.lrdlSide;
      }
      if (reflowChange && DS.reflow && !state.settling) DS.reflow.play();
      if (window.UI && window.UI.measureBottombar) window.UI.measureBottombar();
      // the free strip just moved: media that keys off it (the carousel's safe
      // column) listens for this instead of polling the dock
      try { window.dispatchEvent(new Event("lrdl:frame")); } catch (_) {}
    }
    function reflect() {
      const p = P.all();
      settingsPanel.querySelectorAll("[data-theme-choice]").forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.themeChoice === p.theme)));
      settingsPanel.querySelectorAll("[data-palette-choice]").forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.paletteChoice === (p.palette || "default"))));
      settingsPanel.querySelectorAll("[data-edge-choice]").forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.edgeChoice === state.edge)));
      const m = settingsPanel.querySelector("#lrdl-motion"); if (m) m.checked = p.motion === "1";
      const c = settingsPanel.querySelector("#lrdl-contrast"); if (c) c.checked = p.contrast === "1";
      const iv = settingsPanel.querySelector("#lrdl-invert"); if (iv) iv.checked = p.invert === "1";
      const hh = settingsPanel.querySelector("#lrdl-haptics"); if (hh) hh.checked = p.haptics !== "0";
      const ff = settingsPanel.querySelector("#lrdl-fonts"); if (ff) ff.checked = p.fonts === "1";
      const dd = settingsPanel.querySelector("#lrdl-dodge"); if (dd) dd.checked = p.dodge !== "0";
      gear.setAttribute("aria-expanded", String(state.mode === "settings"));
      contentsBtn.setAttribute("aria-expanded", String(state.mode === "outline"));
    }

    /* ── wrap-around reflow ────────────────────────────────────────── */
    let componentEls = [];
    let dodgeActive = false;
    const DODGE = "[data-lrdl], .section-no, .eyebrow, .kicker, .group-head, .group-lead, .demo-head, .masthead, .actions, .hero-foot, .cluster, .btns, .tags, .field-row, .carousel-nav";
    function refreshComponents() {
      // never dodge the dock's own content: the settings card lives inside the
      // same element that is the dodge target, so its rows must stay full width
      // full-bleed strips (the photo carousel) are deliberately under the bar:
      // they must never be shifted or narrowed by the lane
      // the carousel strip itself lives under the bar on purpose, but its two
      // arrows are ordinary components and dodge like everything else
      const all = [...new Set([...document.querySelectorAll(DODGE)])]
        .filter((el) => !nav.contains(el) && !el.hasAttribute("data-bleed")
          && (!el.closest(".is-bleed") || el.matches(".carousel-nav"))
          // the hero is pushed line by line (railflow), not as one block
          && !el.classList.contains("hero-title"));
      // A target that sits inside a grid or flex row cannot be shifted on its
      // own: a margin inside a track moves it out of that track and it lands on
      // top of its neighbours. Lift such targets to the nearest layout box that
      // owns them, shift that once, and let the box reflow its children.
      const wrapEl = document.querySelector(".wrap");
      const isLayoutBox = (el) => {
        const d = getComputedStyle(el).display;
        return d.includes("grid") || d.includes("flex");
      };
      const carriers = new Set();
      all.forEach((el) => {
        // every component is its own dodge target: a grid row full of cards
        // does not move as one block, each card moves when it meets the rail
        carriers.add(el);
      });
      // drop carriers nested inside another carrier: moving the outer one
      // already moves them
      const list = [...carriers];
      const carrierSet = new Set(list);
      componentEls = list.filter((el) => {
        for (let p = el.parentElement; p && p !== document.body; p = p.parentElement) {
          if (carrierSet.has(p)) return false;
        }
        return true;
      });
      const keep = new Set(componentEls);
      // drop the marker from anything that is no longer a carrier: a stale
      // class makes the dodge pass think a live target is nested under it
      document.querySelectorAll(".lrdl-lane-target").forEach((el) => {
        if (keep.has(el)) return;
        el.classList.remove("lrdl-lane-target");
        el.__need = null;
        if (el.__insetX) releaseDodge(el);
        else { el.classList.remove("beside-left", "beside-right"); el.style.removeProperty("--lane-x"); }
        if (el.__insetY) releaseDodgeY(el);
      });
      componentEls.forEach((el) => el.classList.add("lrdl-lane-target"));
      dodgeEpoch += 1;
      componentEls.forEach((el) => { el.__need = null; });
    }
    function resetDodge() {
      dodgeEpoch += 1;
      componentEls.forEach((el) => { el.__need = null; });
    }
    function clearAllDodges() {
      dodgeActive = false;
      // ease every lane back to zero: clearing a dodge is still a move, and a
      // snap here is what made the page widen instantly when the bar floated
      // or a preview ended
      document.querySelectorAll(".beside-left, .beside-right, .beside-top, .beside-bottom").forEach(clearDodge);
      componentEls.forEach((el) => {
        el.__need = null;
        if (el.__insetX) { releaseDodge(el); return; }
        if (el.__insetY) { releaseDodgeY(el); return; }
        if (!el.__clearDodge && !el.__clearDodgeY) {
          el.style.removeProperty("--lane-x");
          el.style.removeProperty("--lane-y");
        }
      });
    }
    function releaseDodgeY(el) {
      el.__insetY = 0;
      el.style.setProperty("--lane-y", "0px");
      el.__clearDodgeY = true;
      clearTimeout(el.__clearTimerY);
      el.__clearTimerY = setTimeout(() => {
        if ((el.__insetY || 0) === 0) {
          el.style.removeProperty("--lane-y");
          el.classList.remove("beside-top", "beside-bottom");
          el.__clearDodgeY = false;
        }
      }, 240);
    }
    function releaseDodge(el) {
      el.__insetX = 0;
      el.style.setProperty("--lane-x", "0px");
      el.__clearDodge = true;
      clearTimeout(el.__clearTimer);
      el.__clearTimer = setTimeout(() => {
        if ((el.__insetX || 0) === 0) {
          el.style.removeProperty("--lane-x");
          el.classList.remove("beside-left", "beside-right");
          el.__clearDodge = false;
        }
      }, 240);
    }
    function clearDodge(el) {
      if (el.__insetY) {
        el.__insetY = 0;
        el.style.removeProperty("--lane-y");
        el.classList.remove("beside-top", "beside-bottom");
      }
      if (el.__insetX) {
        releaseDodge(el);
        return true;
      }
      if (el.classList.contains("beside-left") || el.classList.contains("beside-right")) {
        // a release already in flight keeps the class until its lane reaches 0
        if (el.__clearDodge || performance.now() < dodgeAnimUntil) {
          el.style.setProperty("--lane-x", "0px");
          el.__clearDodge = true;
        } else {
          el.classList.remove("beside-left", "beside-right");
        }
        return true;
      }
      return false;
    }
    function settleDodgeClasses() {
      componentEls.forEach((el) => {
        if (!el.__clearDodge) return;
        delete el.__clearDodge;
        if (el.__insetX) return;
        el.style.removeProperty("--lane-x");
        el.classList.remove("beside-left", "beside-right");
      });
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
    function layoutAlong(force) {
      alongRaf = 0;
      // while the shared dodge animation runs, measuring the painted box would
      // read a half-finished margin; wait for it and settle once at the end.
      // The same applies while the card shell itself is animating open/closed.
      if (!force && (performance.now() < dodgeAnimUntil || cardAnim)) { dodgePending = true; return; }
      if (!componentEls.length) return;
      const previewSide = state.previewEdge && isVertical(state.previewEdge) ? state.previewEdge : null;
      const popup = state.expanded && !state.cardSide;
      const side = previewSide || state.cardSide || (isVertical() ? state.edge : null);
      // a docked panel reflows the whole content column (CSS inset), so no
      // component needs its own lane — and a per-component margin would break
      // grids whose tracks are already narrower
      // a lane already clears the bar for every component; the per-component
      // dodge only exists for the no-lane case (top/bottom, floating, dodge off)
      if (document.body.dataset.lrdlLane) {
        if (dodgeActive) clearAllDodges();
        return;
      }
      // floating with no side preview, or a top/bottom pop-up: nothing to dodge
      if (!dodgeOn() || (state.floating && !previewSide) || (popup && !side)) {
        if (dodgeActive) clearAllDodges();
        return;
      }
      if (!side) {
        // horizontal bar: only fixed/sticky elements move; the page keeps its
        // edge space instead of a band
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
          if (want > 0) dodgeActive = true;
          if (want !== curY) {
            el.__insetY = want;
            if (want) el.style.setProperty("--lane-y", want + "px"); else el.style.removeProperty("--lane-y");
          }
          el.classList.toggle("beside-top", want > 0 && state.edge === "top");
          el.classList.toggle("beside-bottom", want > 0 && state.edge === "bottom");
        });
        return;
      }
      // vertical sidebar: the page stays full width and the components that
      // cross the rail/panel shift and shrink around it
      const pad = 24;
      // no anticipation: a component moves when the bar is actually on it
      const lead = 0;
      const shadow = parseFloat(getComputedStyle(document.documentElement).getPropertyValue("--shadow-extent")) || 6;
      const d = previewSide ? dodgeBox(side)
        : ((popup || state.closing) && state.barBox
          ? { left: state.barBox.x, right: state.barBox.x + state.barBox.w, top: state.barBox.y, bottom: state.barBox.y + state.barBox.h }
          : nav.getBoundingClientRect());
      // Measure every carrier that crosses the rail, then move *all* of them by
      // one lane. A grid, the cards inside it, the section rule and the heading
      // all shift by the same amount, so a group can never break apart and the
      // column keeps its edges. Each component still dodges (it owns its own
      // margin), but they dodge together instead of independently.
      let changed = false;
      const captured = (el, cs) => {
        if (el.__baseReady) return;
        el.__baseML = parseFloat(cs.marginLeft) || 0;
        el.__baseMR = parseFloat(cs.marginRight) || 0;
        el.__baseMax = cs.maxWidth === "none" ? "100%" : cs.maxWidth;
        el.style.setProperty("--base-ml", el.__baseML + "px");
        el.style.setProperty("--base-mr", el.__baseMR + "px");
        el.style.setProperty("--base-max", el.__baseMax);
        el.__baseReady = true;
      };
      componentEls.forEach((el) => {
        if (nav.contains(el) || el.hasAttribute("data-bleed")) { el.__need = null; return; }
        // componentEls holds outermost carriers only, so nothing here is nested
        // inside another target (see refreshComponents)
        const r = el.getBoundingClientRect();
        if (!r.width || !r.height) { el.__need = null; return; }
        // cheap band test first: most carriers are nowhere near the rail, and a
        // computed-style read for every one of them on every scroll frame is
        // what made the page stutter while scrolling past a corner
        const dodged = (el.__insetX || 0) > 0;
        const slack = (dodged ? pad + 8 : pad) + lead;   // hysteresis + anticipation
        if (!(r.bottom + shadow > d.top - slack && r.top < d.bottom + slack)) {
          el.__need = 0;
          el.__inBand = false;
          return;
        }
        const cs = getComputedStyle(el);
        captured(el, cs);
        // measure from the painted margin, not the target: a pass that lands
        // mid-transition must not over- or under-shoot the lane
        const ml = parseFloat(cs.marginLeft) || 0;
        const mr = parseFloat(cs.marginRight) || 0;
        const paintedX = side === "left"
          ? Math.max(0, ml - (el.__baseML || 0))
          : Math.max(0, mr - (el.__baseMR || 0));
        let left = r.left - (side === "left" ? paintedX : 0);
        let right = r.right + (side === "right" ? paintedX : 0) + shadow;
        // while the card closes, the page lane is on its way to zero: measure
        // the component where it will *end up*, so the dodge starts as the
        // lane is given back instead of arriving after the card is gone
        let laneNow = 0;
        if (state.closing) {
          laneNow = parseFloat(getComputedStyle(document.body).getPropertyValue("--lrdl-lane")) || 0;
          if (side === "left") left -= laneNow; else right += laneNow;
        }
        // the band test already ran above (with hysteresis)
        let need = side === "left"
          ? Math.max(0, Math.ceil(d.right + pad - left))
          : Math.max(0, Math.ceil(right - (d.left - pad)));
        // as the card lane is given back, hand the same distance to the dodge:
        // the component stays put instead of jumping out early (right) or
        // flashing full width and popping back (late)
        if (state.closing && state.closingLane > 0) {
          need = Math.round(need * Math.max(0, Math.min(1, 1 - laneNow / state.closingLane)));
        }
        el.__need = need;
        // horizontal hysteresis: a component already in the lane must not be
        // released while its undodged box still sits in the rail's column —
        // that flip-flopped the dodge and made the close settle twice
        el.__inBand = side === "left" ? left < d.right + pad : right > d.left - pad;
      });
      componentEls.forEach((el) => {
        if (nav.contains(el)) return;
        // a full-bleed strip lives under the bar on purpose
        if (el.hasAttribute("data-bleed")) {
          if (clearDodge(el)) changed = true;
          return;
        }
        if (!el.getBoundingClientRect().width) { if (clearDodge(el)) changed = true; return; }
        let want = el.__need || 0;
        // while the card closes, a dodge only grows: never release it mid-way
        if (state.closing && (el.__insetX || 0) > 0) want = Math.max(want, el.__insetX);
        // a dodge that lands as the card hands over is held while the element's
        // *undodged* box is still in the rail's column: releasing it here is
        // what flashed the content full width for a few frames
        if (!want && (el.__insetX || 0) > 0) {
          const rr = el.getBoundingClientRect();
          const cs = getComputedStyle(el);
          const px = side === "left"
            ? Math.max(0, (parseFloat(cs.marginLeft) || 0) - (el.__baseML || 0))
            : Math.max(0, (parseFloat(cs.marginRight) || 0) - (el.__baseMR || 0));
          const undodged = side === "left" ? rr.left - px : rr.right + px;
          if ((side === "left" ? undodged < d.right + pad : undodged > d.left - pad) ||
              el.__inBand || performance.now() < (state.settlingUntil || 0)) want = el.__insetX;
        }
        if (want > 0) {
          dodgeActive = true;
          if (!el.__baseReady) captured(el, getComputedStyle(el));
        }
        const curX = el.__insetX || 0;
        if (want !== curX) {
          el.__insetX = want;
          if (want) {
            clearTimeout(el.__clearTimer);
            el.__clearDodge = false;
            el.style.setProperty("--lane-x", want + "px");
          } else {
            releaseDodge(el);
          }
          changed = true;
        }
        if (want > 0) {
          el.classList.toggle("beside-left", side === "left");
          el.classList.toggle("beside-right", side === "right");
        }
      });
      if (changed && alongPasses < 3) { alongPasses += 1; alongRaf = requestAnimationFrame(() => layoutAlong()); }
      else alongPasses = 0;
    }
    // the one shared dodge animation: every component gets the same eased
    // margin/max-width transition (see .lrdl-dodge-anim in dock.css)
    function animateDodge(ms = 380) {
      if (!cfg.dodge || DS.motionOff()) { layoutAlong(true); return; }
      const root = document.documentElement;
      clearTimeout(dodgeAnimTimer);
      dodgeAnimUntil = performance.now() + ms;
      dodgePending = false;
      alongPasses = 0;
      root.classList.add("lrdl-dodge-anim");
      layoutAlong(true);
      const wrap = document.querySelector(".wrap");
      const fromW = wrapAnimFrom || (wrap ? wrap.getBoundingClientRect().width : 0);
      wrapAnimFrom = 0;
      if (wrap && fromW) {
        const toW = wrap.getBoundingClientRect().width;
        if (Math.abs(toW - fromW) > 0.5) {
          if (wrap.__wrapAnim) { try { wrap.__wrapAnim.cancel(); } catch (_) {} }
          wrap.__wrapAnim = wrap.animate([{ width: fromW + "px" }, { width: toW + "px" }],
            { duration: ms, easing: M.soft });
          wrap.__wrapAnim.onfinish = () => { if (wrap.__wrapAnim) wrap.__wrapAnim = null; };
        }
      }
      dodgeAnimTimer = setTimeout(() => {
        root.classList.remove("lrdl-dodge-anim");
        dodgeAnimUntil = 0;
        settleDodgeClasses();
        layoutAlong(true);
        if (dodgePending) { dodgePending = false; layoutAlong(true); }
      }, ms + 40);
      // the page can still be scroll-anchoring while the width/dodge lands;
      // one late pass catches components that re-entered the band after it
      clearTimeout(dodgeSettleTimer);
      dodgeSettleTimer = setTimeout(() => layoutAlong(true), ms + 220);
    }
    const queueAlong = () => { if (!alongRaf) alongRaf = requestAnimationFrame(() => layoutAlong()); };

    /* ── placement ─────────────────────────────────────────────────── */
    function applyTarget(edge, animate) {
      if (state.dragging) return;
      cancelShapeAnim();
      stopFollow();
      if (state.expanded) {
        state.edge = edge;
        nav.dataset.edge = edge;
        if (animate) P.set("edge", edge);
        reflect();
        moveCard(cardTarget(state.mode));
        return;
      }
      state.edge = edge;
      nav.dataset.edge = edge;
      if (animate) P.set("edge", edge);
      reflect();
      const from = nav.getBoundingClientRect();
      const startRadius = getComputedStyle(nav).borderTopLeftRadius;
      const wasV = nav.classList.contains("is-vertical");
      const targetV = isVertical(edge);
      cancelSnap();
      fit();
      const endRadius = getComputedStyle(nav).borderTopLeftRadius;
      const w = nav.offsetWidth, h = nav.offsetHeight;
      state.barH = h;
      sizeCache[targetV] = { w, h };
      const t = targetFor(edge, w, h);
      pos = { x: t.x, y: t.y, w, h };
      const shapeChange = wasV !== targetV;

      nav.classList.add("no-anim");
      setBox(t.x, t.y);
      void nav.offsetWidth;
      nav.classList.remove("no-anim");
      applyBody();
      resetDodge();
      animateDodge();
      queueSpy();

      if (!animate || DS.motionOff()) {
        moveHighlight(activeNow(), true);
        return;
      }
      cancelSnap();
      if (shapeChange) {
        const faded = [bar, subsEl];
        faded.forEach((el) => { el.style.opacity = "0"; });
        nav.classList.add("is-morphing");
        snapAnim = nav.animate([
          { width: from.width + "px", height: from.height + "px", transform: `translate(${from.left}px, ${from.top}px)`, borderRadius: startRadius },
          { width: w + "px", height: h + "px", transform: `translate(${t.x}px, ${t.y}px)`, borderRadius: endRadius },
        ], { duration: 280, easing: M.soft, fill: "both" });
        snapAnim.onfinish = () => {
          try { snapAnim.cancel(); } catch (_) {}
          snapAnim = null;
          nav.classList.remove("is-morphing");
          faded.forEach((el) => { el.style.opacity = ""; });
          bar.animate([{ opacity: 0, transform: "scale(0.985)" }, { opacity: 1, transform: "scale(1)" }],
            { duration: 180, easing: M.bounce });
          moveHighlight(activeNow(), true);
          layoutAlong();
        };
        return;
      }
      snapAnim = nav.animate([
        { transform: `translate(${from.left}px, ${from.top}px)` },
        { transform: `translate(${t.x}px, ${t.y}px)` },
      ], { duration: 360, easing: M.soft, fill: "both" });
      snapAnim.onfinish = () => {
        try { snapAnim.cancel(); } catch (_) {}
        snapAnim = null;
        moveHighlight(activeNow(), true);
        layoutAlong();
      };
    }

    /* ── the card: settings and contents ───────────────────────────── */
    function cardTarget(mode) {
      const { w: vw, h: vh } = viewport();
      const s = insets();
      const iw = vw;
      const phone = vw <= cfg.sheetBelow;
      const maxW = vw - s.l - s.r - 24;
      // tablet portrait and up pushes the page aside; phones pop up. The ToC
      // gets a wider panel than the settings so its two columns fit.
      const wide = !phone && isWide();
      const panelW = Math.round(Math.min(maxW, mode === "outline" ? clamp(vw * 0.42, 340, 560) : clamp(vw * 0.32, 300, 420)));
      const w = Math.round(Math.min(maxW, phone ? maxW : wide ? panelW : clamp(vw * 0.44, 212, 420)));
      const p = panelFor(mode);
      // the ToC is a different list in its wide form (chapters + detail) than
      // in its phone form (one flat column), so lay the right one out first
      if (mode === "outline") renderOutline();
      // A docked panel is a full-height column: its box never depends on what
      // is inside, so switching cards or chapters can't reflow the page. A
      // pop-up still fits its content.
      let h;
      if (wide) {
        h = Math.round(vh - s.t - s.b - 20);
      } else {
        const wasHidden = p.hidden;
        nav.style.setProperty("--card-w", Math.max(200, w - border()) + "px");
        p.hidden = false;
        p.style.display = "block";      // measure it even while the dock is a bar
        // the panel carries the previous card's height, so measure with height:auto
        p.style.height = "auto";
        const natural = p.scrollHeight + border();
        p.style.height = "";
        p.style.display = "";
        p.hidden = wasHidden;
        const maxH = vh - s.t - s.b - 24;
        h = Math.round(Math.min(maxH, natural + 2));
      }
      let x, y, side = null;
      if (wide) {
        side = cfg.cardSides[state.edge] || "right";
        x = side === "left" ? s.l + 10 : vw - s.r - w - 10;
        y = s.t + 10;
      } else {
        // below the panel width this is a pop-up, never a side-by-side card.
        // Pop-ups come up from the bottom edge: the sheet's bulk (its body)
        // then sits at the bottom, in reach, and it rises out of that edge.
        x = s.l + (vw - s.l - s.r - w) / 2;
        y = vh - s.b - h - 12;
      }
      return {
        x: clamp(x, s.l + 8, Math.max(s.l + 8, vw - s.r - w - 8)),
        y: clamp(y, s.t + 8, Math.max(s.t + 8, vh - s.b - h - 8)),
        w, h, side,
      };
    }
    function setCardVars(card) {
      nav.style.setProperty("--card-w", (card.w - border()) + "px");
      nav.style.setProperty("--card-h", (card.h - border()) + "px");
    }
    function swapPanels(mode) {
      settingsPanel.hidden = mode !== "settings";
      outlinePanel.hidden = mode !== "outline";
      nav.dataset.mode = mode;
    }
    function moveCard(card, animate = true) {
      const from = nav.getBoundingClientRect();
      state.cardSide = card.side;
      pos = { x: card.x, y: card.y, w: card.w, h: card.h };
      setCardVars(card);
      nav.style.width = card.w + "px";
      nav.style.height = card.h + "px";
      setBox(card.x, card.y);
      applyBody();
      animateDodge();
      if (!animate || DS.motionOff()) { moveHighlight(activeNow(), true); return; }
      cancelCardMotion();
      if (cardMove) { try { cardMove.cancel(); } catch (_) {} }
      cardMove = nav.animate([
        { width: from.width + "px", height: from.height + "px", transform: `translate(${from.left}px, ${from.top}px)` },
        { width: card.w + "px", height: card.h + "px", transform: `translate(${card.x}px, ${card.y}px)` },
      ], { duration: 300, easing: M.soft, fill: "both" });
      cardMove.onfinish = () => {
        try { cardMove.cancel(); } catch (_) {}
        cardMove = null;
        // the dodge was measured with the shell at its destination; re-run it
        // once the painted position agrees, or an edge change leaves the page
        // shifted against the previous side
        layoutAlong();
        moveHighlight(activeNow(), true);
      };
    }
    let laneTrackRaf = 0;
    // While the card collapses, the page column has to give the space back as
    // the panel gives it up — not after it is gone. Drive the lane from the
    // animation's own progress so the padding follows the shell frame by frame.
    function followLane(anim, fromLane, toLane) {
      const wrap = document.querySelector(".wrap");
      cancelAnimationFrame(laneTrackRaf);
      laneTrackRaf = 0;
      if (wrap) wrap.style.transition = "none";
      const step = () => {
        let p = 0;
        try { p = anim.effect.getComputedTiming().progress; } catch (_) {}
        // before the first frame the progress is null: start at the card's
        // lane, not at the end, or the page snaps wide under the card
        if (p == null) p = 0;
        // the spring overshoots past 1; never collapse below the lane the bar
        // itself will need, or the column goes wider than its resting width
        const lane = Math.max(toLane, fromLane + (toLane - fromLane) * p);
        // never reserve more room than the shell actually occupies: when the
        // panel shrinks in place its painted width is the true edge
        const painted = nav.getBoundingClientRect().width + 28;
        // the bar's own spring can dip under its settled width for a frame;
        // never take the lane below what the bar will actually need
        const want = Math.max(toLane, Math.min(lane, painted));
        document.body.style.setProperty("--lrdl-lane", want.toFixed(2) + "px");
        if (state.closing) layoutAlong(true);
        if (p < 1 && anim.playState !== "idle" && anim.playState !== "finished") {
          laneTrackRaf = requestAnimationFrame(step);
        } else {
          laneTrackRaf = 0;
          if (wrap) wrap.style.transition = "";
        }
      };
      laneTrackRaf = requestAnimationFrame(step);
    }
    function stopLaneTracking() {
      cancelAnimationFrame(laneTrackRaf);
      laneTrackRaf = 0;
      const wrap = document.querySelector(".wrap");
      if (wrap) wrap.style.transition = "";
      document.body.classList.remove("lane-tracking");
    }
    function cancelCardMotion() {
      if (cardAnim) { try { cardAnim.cancel(); } catch (_) {} cardAnim = null; }
      if (cardMove) { try { cardMove.cancel(); } catch (_) {} cardMove = null; }
      stopLaneTracking();
      clearTimeout(settledTimer);
      clearTimeout(closeTimer);
      clearTimeout(outlineTimer);
    }
    function openCard(mode) {
      stopFollow();
      if (state.expanded) {
        if (state.mode !== mode) switchCard(mode);
        return;
      }
      state.expanded = true;
      state.mode = mode;
      const from = nav.getBoundingClientRect();
      const startRadius = getComputedStyle(nav).borderTopLeftRadius;
      const card = cardTarget(mode);
      // a pop-up must keep the bar's reserved lane: remember the bar before
      // the shell turns into the card, so the page never shifts on open/close
      state.barBox = state.cardSide ? state.barBox : { x: pos.x, y: pos.y, w: pos.w, h: pos.h };
      state.cardSide = card.side;
      // opening from a side rail: start the page's lane at the clearance the
      // rail already had, so the column grows from where it is instead of
      // snapping left for one frame when the rail's dodge is cleared
      const wrapAtOpen = document.querySelector(".wrap");
      if (card.side && isVertical() && wrapAtOpen && !document.body.dataset.lrdlLane) {
        const rail = nav.getBoundingClientRect();
        const clear = Math.max(0, Math.round(rail.right + 24 - wrapAtOpen.getBoundingClientRect().left));
        document.body.dataset.lrdlLane = card.side;
        document.body.style.setProperty("--lrdl-lane", clear + "px");
        void wrapAtOpen.offsetWidth;   // flush, so this is the transition's start
      }
      pos = { x: card.x, y: card.y, w: card.w, h: card.h };
      swapPanels(mode);
      if (mode === "outline") renderOutline();
      setCardVars(card);
      nav.classList.add("is-expanded");
      nav.style.width = card.w + "px";
      nav.style.height = card.h + "px";
      setBox(card.x, card.y);
      // Start the shell's motion BEFORE the page reflow: applyBody() captures
      // every word and component (hundreds of reads), and when that ran first
      // the opening spent its first frames before anything moved.
      let motion = null;
      if (!DS.motionOff()) {
        cancelCardMotion();
        nav.classList.add("is-animating");
        // the same spring the bar rides when it changes edge: it overshoots
        // the slot, then settles — no separate "pop-up" motion language
        cardAnim = nav.animate([
          { width: from.width + "px", height: from.height + "px", borderRadius: startRadius },
          { width: card.w + "px", height: card.h + "px", borderRadius: "22px" },
        ], { duration: 380, easing: M.soft, fill: "both" });
        cardMove = nav.animate([
          { transform: `translate(${from.left}px, ${from.top}px)` },
          { transform: `translate(${card.x}px, ${card.y}px)` },
        ], { duration: 420, easing: M.soft, fill: "both" });
        // the shell grows first; the card's own blocks arrive once it has
        // landed, so nothing is ever shown as a clipped slice of text
        settledTimer = setTimeout(() => nav.classList.add("is-settled", "is-shown"), 310);
        if (mode === "outline") {
          outlineTimer = setTimeout(() => { markCurrent(); updateEdgeFades(); }, 460);
        }
        cardAnim.onfinish = () => {
          try { cardAnim.cancel(); } catch (_) {}
          try { cardMove.cancel(); } catch (_) {}
          cardAnim = cardMove = null;
          nav.classList.remove("is-animating");
          nav.classList.add("is-settled");
          applyBody();
          layoutAlong();
        };
        motion = cardAnim;
      }
      // the page column eases to its new width on the same beat as the shell
      // (the CSS padding transition): the panel and the content resize
      // together instead of the page jumping 366px in one frame
      applyBody();
      animateDodge();
      if (!card.side) showScrim();
      reflect();
      trap = DS.a11y.focusTrap(panelFor(mode), { onEscape: closeCard, returnTo: document.activeElement });
      trap.activate();
      DS.haptic(6);
      if (DS.overlay) DS.overlay.push("dock", () => closeCard(true));
      if (!motion) {
        nav.classList.add("is-settled");
        markCurrent();
        if (mode === "outline") revealOutlineCurrent();
        moveHighlight(activeNow(), true);
        return;
      }
    }
    function revealOutlineCurrent() {
      requestAnimationFrame(() => {
        const cur = outlineList.querySelector(".outline-row.is-current");
        if (!cur) return;
        const box = outlineScroll || outlinePanel;
        const top = cur.getBoundingClientRect().top - box.getBoundingClientRect().top + box.scrollTop - 24;
        box.scrollTo({ top: Math.max(0, top), behavior: DS.motionOff() ? "auto" : "smooth" });
      });
    }
    function switchCard(mode) {
      if (!state.expanded || state.mode === mode) return;
      if (trap) { trap.deactivate(); trap = null; }
      state.mode = mode;
      const from = nav.getBoundingClientRect();
      swapPanels(mode);
      const card = cardTarget(mode);
      state.cardSide = card.side;
      pos = { x: card.x, y: card.y, w: card.w, h: card.h };
      setCardVars(card);
      nav.style.width = card.w + "px";
      nav.style.height = card.h + "px";
      setBox(card.x, card.y);
      applyBody();
      animateDodge();
      if (mode === "outline") renderOutline();
      reflect();
      trap = DS.a11y.focusTrap(panelFor(mode), { onEscape: closeCard, returnTo: document.activeElement });
      trap.activate();
      if (DS.motionOff()) return;
      cancelCardMotion();
      cardAnim = nav.animate([
        { width: from.width + "px", height: from.height + "px", transform: `translate(${from.left}px, ${from.top}px)` },
        { width: card.w + "px", height: card.h + "px", transform: `translate(${card.x}px, ${card.y}px)` },
      ], { duration: 300, easing: M.soft, fill: "both" });
      cardAnim.onfinish = () => {
        try { cardAnim.cancel(); } catch (_) {}
        cardAnim = null;
        applyBody();
      };
    }
    function closeCard(fromHistory, then) {
      if (!state.expanded) { if (typeof then === "function") then(); return; }
      if (!fromHistory && DS.overlay) DS.overlay.drop("dock");
      stopFollow();
      const from = nav.getBoundingClientRect();
      const card = { w: pos.w, h: pos.h, x: pos.x, y: pos.y };
      if (trap) { trap.deactivate(); trap = null; }
      // keep the card readable at the start of the close; is-closing fades it
      nav.classList.remove("is-shown");
      nav.classList.add("is-settled", "is-animating");
      // measure the collapsed bar, not the card
      nav.classList.remove("is-expanded");
      nav.style.width = "";
      nav.style.height = "";
      const size = fit();
      const w = size.w, h = size.h;
      const t = targetFor(state.edge, w, h);
      const endRadius = getComputedStyle(nav).borderTopLeftRadius;
      nav.classList.add("is-expanded");
      // the animation's backwards fill is not in the layout yet on the frame it
      // is created; put the card's size back so the first measurement is right
      nav.style.width = card.w + "px";
      nav.style.height = card.h + "px";
      state.expanded = false;
      state.mode = null;
      state.cardSide = null;
      state.closing = true;
      state.closingLane = parseFloat(getComputedStyle(document.body).getPropertyValue("--lrdl-lane")) || 0;
      document.body.classList.add("lane-tracking");
      pos = { x: t.x, y: t.y, w, h };
      // the content goes back to its rail-dodged place *as* the card lane is
      // given up. The need is already the smooth ramp (see layoutAlong), so it
      // is applied without a second transition here: the two offsets cancel.
      layoutAlong(true);
      // keep the panel's lane/dodge until the shell has finished closing, then
      // ease the page back in one piece (no un-dodge snap mid-animation)
      moveHighlight(activeNow(), true);
      const done = () => {
        cancelCardMotion();
        state.closing = false;
        // remember the page with the card lane still applied, so the words can
        // FLIP back to the full column in one shared pass at the end
        if (DS.reflow) DS.reflow.capture();
        hideScrim();
        // the lane hands over to the rail's own dodge here: snap both so the
        // column does not ease from one reservation to the other
        const wrapEl = document.querySelector(".wrap");
        if (wrapEl) wrapEl.style.transition = "none";
        document.body.classList.add("lane-tracking");
        nav.classList.remove("is-expanded", "is-animating", "is-settled", "is-shown", "is-closing");
        delete nav.dataset.mode;
        settingsPanel.hidden = true;
        outlinePanel.hidden = true;
        nav.style.removeProperty("--card-w");
        nav.style.removeProperty("--card-h");
        nav.style.width = "";
        nav.style.height = "";
        setBox(t.x, t.y);
        state.settling = true;
        state.settlingUntil = performance.now() + 900;
        applyBody();
        state.settling = false;
        if (DS.reflow) DS.reflow.play();
        // with the lane gone, land the dodge at its final value in this
        // no-transition frame, then let the shared dodge run from there
        layoutAlong(true);
        animateDodge();
        moveHighlight(activeNow(), true);
        reflect();
        requestAnimationFrame(() => {
          const w = document.querySelector(".wrap");
          if (w) w.style.transition = "";
          document.body.classList.remove("lane-tracking");
        });
        // the wrap's lane/padding is still settling: keep the dodge measuring
        // frame by frame, so it never arrives after the column has gone wide
        const settleStart = performance.now();
        const settleDodge = () => {
          layoutAlong(true);
          if (performance.now() - settleStart < 560) requestAnimationFrame(settleDodge);
        };
        requestAnimationFrame(settleDodge);
        // the bar lands with the same little bounce it uses on an edge change
        DS.overshoot(nav);
        // the page has reflowed to its final width here; anything that measures
        // a position (a chapter jump) must wait for this, not the first frame
        if (typeof then === "function") then();
      };
      reflect();
      if (DS.motionOff()) { done(); return; }
      cancelCardMotion();
      stopLaneTracking();
      hideScrim();
      // fade the card out from the first frame (a clipped slice of text reads
      // as broken); the bar itself fades in late via the CSS delay
      nav.classList.add("is-closing");
      cardAnim = nav.animate([
        { width: card.w + "px", height: card.h + "px", transform: `translate(${card.x}px, ${card.y}px)`, borderRadius: "22px" },
        { width: w + "px", height: h + "px", transform: `translate(${t.x}px, ${t.y}px)`, borderRadius: "24px" },
      ], { duration: 360, easing: M.soft, fill: "both" });
      // the page expands in step with the collapsing shell, so the column
      // never sits narrow over an empty lane after the card is gone
      if (document.body.dataset.lrdlLane) {
        // the lane is a LEFT inset: closing onto a right rail gives it all
        // back (the side attribute handles the right), not a full-width lane
        // close onto the rail's own lane, not full width: the width after the
        // close is the width during the close, so nothing snaps afterwards
        const laneTo = isVertical(state.edge) ? Math.round(w + 28) : 0;
        const fromLane = parseFloat(getComputedStyle(document.body).getPropertyValue("--lrdl-lane")) || 0;
        followLane(cardAnim, fromLane, laneTo);
      }
      cardAnim.onfinish = () => { stopLaneTracking(); done(); };
    }

    /* ── drop preview ──────────────────────────────────────────────── */
    // Which edge would this point drop on? One rule for the preview and the
    // drop, so the ghost can never show a different slot from the one you get.
    function edgeUnder(x, y, m = 110) {
      const s = insets();
      const { w: vw, h: vh } = viewport();
      const gaps = { top: y - s.t, bottom: vh - s.b - y, left: x - s.l, right: vw - s.r - x };
      const nearest = Object.keys(gaps).sort((a, b) => gaps[a] - gaps[b])[0];
      if (gaps[nearest] > m + (s.t + s.b + s.l + s.r) / 4) return null;
      return nearest;
    }
    // measure the bar as it will be at `edge` (orientation + collapse tier),
    // then put the live bar back exactly as it was — no paint happens in between
    function measureBarFor(edge) {
      const cached = sizeCache[isVertical(edge)];
      if (cached) return cached;
      const savedEdge = state.edge, savedTier = state.tier;
      const savedCls = nav.className;
      const savedItem = nav.style.getPropertyValue("--dock-item");
      const savedDataset = nav.dataset.edge;
      nav.getAnimations().forEach((a) => { if (a.__orient) return; try { a.finish(); } catch (_) {} });
      state.edge = edge;
      nav.dataset.edge = edge;
      nav.classList.remove("is-expanded", "is-floating", "is-dragging", "is-morphing", "is-animating", "is-settled", "is-closing");
      const size = fit();
      nav.className = savedCls;
      if (savedDataset == null) delete nav.dataset.edge; else nav.dataset.edge = savedDataset;
      if (savedItem) nav.style.setProperty("--dock-item", savedItem); else nav.style.removeProperty("--dock-item");
      state.edge = savedEdge;
      state.tier = savedTier;
      return size;
    }
    function zoneTarget(edge) {
      const size = measureBarFor(edge);
      const dims = {
        w: Math.min(viewport().w - 32, size.w),
        h: Math.min(viewport().h - 28, size.h),
      };
      const t = targetFor(edge, dims.w, dims.h);
      return { x: t.x, y: t.y, w: dims.w, h: dims.h, vertical: isVertical(edge) };
    }
    function zoneContent(vertical) {
      // the preview is an empty frame: it shows the shape and the exact slot,
      // not a copy of the bar (icons in a drop zone read as a second bar)
      if (zone.firstElementChild) zone.replaceChildren();
      zone.classList.toggle("is-vertical", vertical);
    }
    function showZone(edge) {
      const t = zoneTarget(edge);
      const changed = zoneEdge !== edge;
      zoneEdge = edge;
      zone.dataset.edge = edge;
      if (changed) zoneContent(t.vertical);
      zone.hidden = false;
      clearTimeout(zoneHideTimer);
      // no travelling: the frame lands on the slot it describes, at once
      zone.style.left = Math.round(t.x) + "px";
      zone.style.top = Math.round(t.y) + "px";
      zone.style.width = Math.round(t.w) + "px";
      zone.style.height = Math.round(t.h) + "px";
      requestAnimationFrame(() => zone.classList.add("show"));
      if (changed) DS.haptic(6);
    }
    function hideZone() {
      zone.classList.remove("show");
      clearTimeout(zoneHideTimer);
      zoneHideTimer = setTimeout(() => {
        if (!zone.classList.contains("show")) zone.hidden = true;
      }, 220);
    }

    // While the bar is in your hand, holding it over an edge shows that edge's
    // shape: a left/right slot grows the rail, a top/bottom slot lays the bar
    // back out. The drop then only has to place it, not restyle it.
    // Shape flips are a rAF morph, not a keyframe: each frame resizes the
    // shell and re-centres it on the pointer, so the bar stays under the finger
    // and its centre never jumps when the box starts at the other size.
    let shapeAnim = null, shapeQueue;
    // a cancelled shape morph leaves the bar faded and flagged: the next
    // placement must restore it or the bar renders as an empty pill
    function settleMorph() {
      if (!nav.classList.contains("is-morphing") && !(bar && bar.style.opacity)) return;
      nav.classList.remove("is-morphing");
      if (bar) bar.style.opacity = "";
      if (subsEl) subsEl.style.opacity = "";
    }
    function cancelSnap() {
      if (snapAnim) { try { snapAnim.cancel(); } catch (_) {} snapAnim = null; }
      settleMorph();
    }
    function cancelShapeAnim() {
      if (!shapeAnim) return;
      const a = shapeAnim;
      shapeAnim = null;
      if (a.raf) cancelAnimationFrame(a.raf);
      nav.style.removeProperty("width");
      nav.style.removeProperty("height");
      nav.classList.remove("is-shape-morphing");
    }
    function beginShapeAnim(fromW, fromH, toW, toH, fromCx, fromCy) {
      cancelShapeAnim();
      nav.classList.add("is-shape-morphing");
      const maxW = Math.max(120, viewport().w - 12);
      const maxH = Math.max(80, viewport().h - 12);
      toW = Math.min(toW, maxW);
      toH = Math.min(toH, maxH);
      shapeAnim = { t0: performance.now(), dur: 260, fromW, fromH, toW, toH, fromCx, fromCy };
      const tick = () => {
        const a = shapeAnim;
        if (!a) return;
        const p = Math.min(1, (performance.now() - a.t0) / a.dur);
        const e = 1 - Math.pow(1 - p, 3);
        const w = Math.round(a.fromW + (a.toW - a.fromW) * e);
        const h = Math.round(a.fromH + (a.toH - a.fromH) * e);
        const targetX = drag ? drag.x : a.fromCx;
        const targetY = drag ? drag.y : a.fromCy;
        const cx = a.fromCx + (targetX - a.fromCx) * e;
        const cy = a.fromCy + (targetY - a.fromCy) * e;
        const s = insets();
        const x = clamp(Math.round(cx - w / 2), 6 + s.l, Math.max(6 + s.l, viewport().w - w - 6 - s.r));
        const y = clamp(Math.round(cy - h / 2), 6 + s.t, Math.max(6 + s.t, viewport().h - h - 6 - s.b));
        nav.style.width = w + "px";
        nav.style.height = h + "px";
        nav.classList.add("no-anim");
        setBox(x, y);
        pos.x = x; pos.y = y; pos.w = w; pos.h = h;
        if (p < 1) a.raf = requestAnimationFrame(tick);
        else {
          shapeAnim = null;
          nav.style.removeProperty("width");
          nav.style.removeProperty("height");
          nav.classList.remove("is-shape-morphing");
          if (drag) {
            const r = nav.getBoundingClientRect();
            drag.ox = r.left - (drag.x - drag.sx);
            drag.oy = r.top - (drag.y - drag.sy);
          }
          if (shapeQueue !== undefined) {
            const q = shapeQueue;
            shapeQueue = undefined;
            orientTo(q, true);
          }
        }
      };
      shapeAnim.raf = requestAnimationFrame(tick);
    }
    function orientTo(edge, animate) {
      // open space has no shape: keep whatever you picked up
      if (!edge) { nav.dataset.edge = state.edge; return false; }
      const vertical = isVertical(edge);
      // one morph at a time; a newer target waits for the current one to land
      if (shapeAnim) { shapeQueue = edge; return false; }
      // compare against the shape on screen, not state.edge: the preview edge
      // is not committed until the drop, but the class already changes
      if (nav.classList.contains("is-vertical") === vertical) {
        nav.dataset.edge = edge || state.edge;
        return false;
      }
      const before = nav.getBoundingClientRect();
      const savedEdge = state.edge;
      // fit() reads state.edge for the shape, so measure with the preview edge
      // (or a horizontal edge when the bar is in neutral open space)
      const measureEdge = edge;
      const wasVertical = nav.classList.contains("is-vertical");
      state.edge = measureEdge;
      nav.dataset.edge = edge || savedEdge;
      fit();
      state.edge = savedEdge;
      if (!edge) nav.dataset.edge = savedEdge;
      let w = nav.offsetWidth, h = nav.offsetHeight;
      const availW = Math.max(160, viewport().w - 16);
      const availH = Math.max(120, viewport().h - 16);
      if (w > availW || h > availH) {
        // the cached size was measured in a wider/taller viewport: re-fit this
        // shape here (this is what condensed the bar on a phone)
        state.edge = measureEdge;
        nav.dataset.edge = edge || savedEdge;
        void nav.offsetWidth;
        fit();
        state.edge = savedEdge;
        if (!edge) nav.dataset.edge = savedEdge;
        w = nav.offsetWidth; h = nav.offsetHeight;
      }
      sizeCache[vertical] = { w, h };
      pos.w = w; pos.h = h;
      const s = insets();
      // keep the bar under the finger: flipping shape re-centres on the pointer,
      // not on the old box, or the bar drifts away from the drag
      const px = drag ? drag.x : before.left + before.width / 2;
      const py = drag ? drag.y : before.top + before.height / 2;
      let nx = Math.round(px - w / 2);
      let ny = Math.round(py - h / 2);
      nx = clamp(nx, 6 + s.l, Math.max(6 + s.l, viewport().w - w - 6 - s.r));
      ny = clamp(ny, 6 + s.t, Math.max(6 + s.t, viewport().h - h - 6 - s.b));
      nav.classList.add("no-anim");
      setBox(nx, ny);
      pos.x = nx; pos.y = ny;
      moveHighlight(activeNow(), true);
      if (animate && !DS.motionOff()) {
        // the contents re-lay themselves out at the new flex direction now;
        // a short fade masks the swap while the shell morphs around the finger
        const barEl = nav.querySelector(".dock-bar");
        if (barEl) barEl.animate([{ opacity: 0.3 }, { opacity: 1 }], { duration: 200, easing: "ease-out" });
        beginShapeAnim(before.width, before.height, w, h,
          before.left + before.width / 2, before.top + before.height / 2);
      }
      // keep the drag math continuous: the bar's new origin is the reference
      if (drag) {
        drag.ox = nx - (drag.x - drag.sx);
        drag.oy = ny - (drag.y - drag.sy);
      }
      return true;
    }
    function preview(e, keepShape) {
      if (state.previewEdge === e) {
        if (e) orientTo(e, true);
        return;
      }
      state.previewEdge = e;
      // on drop the shape is already the target's: don't flip back to the
      // floating bar for the frame between release and the snap
      if (state.dragging && !keepShape) orientTo(e, true);
      else if (!keepShape) nav.dataset.edge = state.edge;
      if (e) showZone(e); else hideZone();
      // the page must already be full width for a side preview, exactly as it
      // will be after the drop, or the rail sits in the page margin and there
      // is nothing to dodge (and the dodge pops in on release)
      const w = document.querySelector(".wrap");
      if (w) wrapAnimFrom = w.getBoundingClientRect().width;
      if (e && isVertical(e)) document.body.dataset.lrdlSide = e;
      else if (!state.expanded) delete document.body.dataset.lrdlSide;
      resetDodge();
      animateDodge();
    }

    /* ── floating (pick-up) ────────────────────────────────────────── */
    function floatOn() {
      state.floating = true;
      // keep the side lane while the bar is in your hand: the content must not
      // expand under the floating bar only to snap back on drop
      document.body.style.removeProperty("--lrdl-lane");
      delete document.body.dataset.lrdlLane;
      // the page is widening right now: tell the views that key off the free
      // strip (the carousel) immediately, not on the drop
      applyBody();
      // keep the settled side dodge while the bar is in your hand: the page
      // must not expand and snap back the moment you pick the rail up. The
      // preview edge takes over as soon as you move toward another edge.
      resetDodge();
      nav.classList.add("is-floating");
      // the bar is off its edge now: let the page widen as it leaves, instead
      // of staying compressed until the drop
      layoutAlong(true);
      // a rail stays a rail in your hand. It used to flip to the wide
      // horizontal bar the moment you picked it up, which on a phone is wider
      // than the screen and just got clipped — the shape only changes when you
      // actually preview an edge, never in open space.
      DS.overshoot(nav);
    }
    function floatOff() {
      state.floating = false;
      nav.classList.remove("is-floating");
      nav.style.removeProperty("--tilt");
      resetDodge();
    }

    /* ── gestures ──────────────────────────────────────────────────── */
    function chooseEdge(x, y) {
      const s = insets();
      const { w: vw, h: vh } = viewport();
      const gaps = {
        top: y - s.t,
        bottom: vh - s.b - y,
        left: x - s.l,
        right: vw - s.r - x,
      };
      const nearest = Object.keys(gaps).sort((a, b) => gaps[a] - gaps[b])[0];
      if (gaps[nearest] < 60 + (s.t + s.b + s.l + s.r) / 4) return nearest;
      const speed = drag ? Math.hypot(drag.vx, drag.vy) : 0;
      if (speed > 0.35 && drag) {
        return Math.abs(drag.vx) > Math.abs(drag.vy) ? (drag.vx > 0 ? "right" : "left") : (drag.vy > 0 ? "bottom" : "top");
      }
      return nearest;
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
      cancelShapeAnim();
      nav.classList.add("is-dragging");
      floatOn();
      DS.haptic([10, 20, 10]);
      try { nav.setPointerCapture(e.pointerId); } catch (_) {}
    }
    function dragMove(e) {
      const dx = e.clientX - drag.sx, dy = e.clientY - drag.sy;
      const now = performance.now();
      const dt = now - drag.t;
      if (dt > 0) { drag.vx = (e.clientX - drag.x) / dt; drag.vy = (e.clientY - drag.y) / dt; }
      drag.x = e.clientX; drag.y = e.clientY; drag.t = now;
      if (state.dragging) {
        const tilt = Math.max(-4.5, Math.min(4.5, drag.vx * 2.4));
        nav.style.setProperty("--tilt", tilt.toFixed(2) + "deg");
      }
      const s = insets();
      const x = clamp(drag.ox + dx, 6 + s.l, viewport().w - pos.w - 6 - s.r);
      const y = clamp(drag.oy + dy, 6 + s.t, viewport().h - pos.h - 6 - s.b);
      if (!shapeAnim) {
        nav.classList.add("no-anim");
        setBox(x, y);
        pos.x = x; pos.y = y;
      }
      const nextEdge = edgeUnder(e.clientX, e.clientY);
      if (nextEdge !== state.previewEdge) preview(nextEdge);
    }

    nav.addEventListener("pointerdown", (e) => {
      if (e.button !== 0 || state.expanded) return;
      stopFollow();
      cancelSnap();
      const r = nav.getBoundingClientRect();
      drag = {
        id: e.pointerId, sx: e.clientX, sy: e.clientY,
        ox: r.left, oy: r.top, x: e.clientX, y: e.clientY,
        moved: false, touch: e.pointerType === "touch", vx: 0, vy: 0, t: performance.now(),
      };
    });

    document.addEventListener("pointermove", (e) => {
      if (!drag || e.pointerId !== drag.id) return;
      if (!drag.moved) {
        const dx = e.clientX - drag.sx, dy = e.clientY - drag.sy;
        if (Math.hypot(dx, dy) <= (drag.touch ? 12 : 6)) return;
        beginDrag(e);
      }
      dragMove(e);
    });

    document.addEventListener("pointerup", (e) => {
      if (!drag || e.pointerId !== drag.id) return;
      const moved = drag.moved;
      const chosen = state.previewEdge || chooseEdge(e.clientX, e.clientY);
      drag = null;
      state.dragging = false;
      nav.classList.remove("is-dragging", "no-anim");
      floatOff();
      preview(null, moved);
      if (!moved) return;
      suppress = true;
      setTimeout(() => { suppress = false; }, 200);
      applyTarget(chosen, true);
      DS.haptic([12, 24, 8]);
    });

    // A cancelled gesture (the OS took the touch — back-swipe, notification
    // shade, app switch) used to leave the bar stranded wherever the finger
    // was: wide, mid-page, no edge. Cancel means undo: put it back on the edge
    // it came from.
    function cancelDrag() {
      if (!drag) return;
      const moved = drag.moved;
      drag = null;
      state.dragging = false;
      cancelShapeAnim();
      nav.classList.remove("is-dragging", "no-anim");
      floatOff();
      preview(null, moved);
      if (moved) applyTarget(state.edge, true);
      else queueSpy();
    }
    document.addEventListener("pointercancel", cancelDrag);
    document.addEventListener("visibilitychange", () => {
      if (document.hidden) { cancelDrag(); return; }
      // coming back from the background: re-place the bar if a paused
      // animation or a cancelled gesture left it away from its slot
      if (!state.dragging && !state.expanded) requestAnimationFrame(() => recenterBar(false));
    });
    // only when the dock itself loses the capture: a child link handing capture
    // up (the implicit touch capture) must not read as a cancelled drag
    nav.addEventListener("lostpointercapture", (e) => { if (e.target === nav && drag) cancelDrag(); });

    nav.addEventListener("click", (e) => {
      if (suppress) { e.preventDefault(); e.stopPropagation(); }
    }, true);

    /* ── card interactions ─────────────────────────────────────────── */
    gear.addEventListener("click", (e) => {
      e.stopPropagation();
      if (state.mode === "settings") closeCard(); else openCard("settings");
    });
    contentsBtn.addEventListener("click", (e) => {
      e.stopPropagation();
      if (state.mode === "outline") closeCard(); else openCard("outline");
    });
    closeBtns.forEach((b) => b.addEventListener("click", closeCard));
    document.addEventListener("click", (e) => { if (state.expanded && !nav.contains(e.target)) closeCard(); }, true);
    document.addEventListener("keydown", (e) => { if (e.key === "Escape" && state.expanded) closeCard(); });
    settingsPanel.addEventListener("click", (e) => {
      const t = e.target.closest("[data-theme-choice]");
      if (t) { P.set("theme", t.dataset.themeChoice); reflect(); cfg.onSettingsChange("theme"); return; }
      const pal = e.target.closest("[data-palette-choice]");
      if (pal) { P.set("palette", pal.dataset.paletteChoice); reflect(); cfg.onSettingsChange("palette"); return; }
      const d = e.target.closest("[data-edge-choice]");
      if (d) { applyTarget(d.dataset.edgeChoice, true); cfg.onSettingsChange("edge"); }
    });
    function dodgeOn() { return !!cfg.dodge && P.get("dodge") !== "0"; }
    function applyDodgePref() {
      // the page may key its own layout (the V4 scroll frame) off this pref
      try { window.dispatchEvent(new Event("lrdl:frame")); } catch (_) {}
      // the reserved lane belongs to the dodge setting: turning it off gives
      // the page its full width back (and on reserves it again)
      applyBody();
      if (!dodgeOn()) {
        clearAllDodges();
        dodgeActive = false;
        return;
      }
      refreshComponents();
      layoutAlong(true);
      animateDodge();
    }
    [["lrdl-motion", "motion"], ["lrdl-contrast", "contrast"], ["lrdl-invert", "invert"], ["lrdl-fonts", "fonts"],
     ["lrdl-haptics", "haptics"], ["lrdl-dodge", "dodge"]].forEach(([id, key]) => {
      const el = settingsPanel.querySelector("#" + id);
      if (el) el.addEventListener("change", (e) => {
        P.set(key, e.target.checked ? "1" : "0");
        if (key === "dodge") applyDodgePref();
        cfg.onSettingsChange(key);
      });
    });
    cfg.appSettings.forEach((s) => {
      const el = settingsPanel.querySelector("#lrdl-app-" + CSS.escape(s.id));
      if (el) el.addEventListener("change", (e) => { if (s.onChange) s.onChange(e.target.checked); });
    });

    /* ── scroll + resize ───────────────────────────────────────────── */
    let scrollPulseT = 0;
    document.addEventListener("scroll", () => {
      nav.classList.add("is-scrolling");
      clearTimeout(scrollPulseT);
      scrollPulseT = setTimeout(() => nav.classList.remove("is-scrolling"), 180);
    }, { passive: true });
    document.addEventListener("scroll", queueSpy, { passive: true, capture: true });
    document.addEventListener("scroll", queueAlong, { passive: true, capture: true });
    // the viewport changed size (URL bar, window, rotation): move the bar to
    // its new place right away and let it spring there
    // ── realtime adaptive placement ─────────────────────────────────
    // The bar follows its edge with a small spring. Every resize / visual
    // viewport change retargets it immediately; the spring chases the newest
    // target frame by frame, so a moving URL bar is tracked, not waited out.
    const follow = { x: 0, y: 0, vx: 0, vy: 0, tx: 0, ty: 0, raf: 0, on: false };
    function stopFollow() {
      if (follow.raf) cancelAnimationFrame(follow.raf);
      follow.raf = 0;
      follow.on = false;
      nav.classList.remove("no-anim");
    }
    function followTo(tx, ty) {
      follow.tx = tx;
      follow.ty = ty;
      if (DS.motionOff()) {
        stopFollow();
        nav.classList.add("no-anim");
        setBox(tx, ty);
        pos.x = tx; pos.y = ty;
        void nav.offsetWidth;
        nav.classList.remove("no-anim");
        return;
      }
      const cur = nav.getBoundingClientRect();
      if (!follow.on) {
        follow.x = cur.left; follow.y = cur.top;
        follow.vx = 0; follow.vy = 0;
        follow.on = true;
        nav.classList.add("no-anim");
        // a visible first step in the same frame: the bar starts moving the
        // instant the new size is known, the spring does the rest
        follow.x += (tx - follow.x) * 0.2;
        follow.y += (ty - follow.y) * 0.2;
        setBox(follow.x, follow.y);
        pos.x = follow.x; pos.y = follow.y;
      }
      if (follow.raf) return;
      let last = performance.now();
      const tick = (now) => {
        const dt = Math.min(2.5, Math.max(0.3, (now - last) / 16.6667));
        last = now;
        const k = 0.19, damp = 0.74;
        follow.vx = (follow.vx + (follow.tx - follow.x) * k) * Math.pow(damp, dt);
        follow.vy = (follow.vy + (follow.ty - follow.y) * k) * Math.pow(damp, dt);
        follow.x += follow.vx * dt;
        follow.y += follow.vy * dt;
        const done = Math.abs(follow.tx - follow.x) < 0.35 && Math.abs(follow.ty - follow.y) < 0.35 &&
          Math.abs(follow.vx) < 0.35 && Math.abs(follow.vy) < 0.35;
        if (done) {
          setBox(follow.tx, follow.ty);
          pos.x = follow.tx; pos.y = follow.ty;
          stopFollow();
          moveHighlight(activeNow(), true);
          layoutAlong();
          return;
        }
        setBox(follow.x, follow.y);
        pos.x = follow.x; pos.y = follow.y;
        follow.raf = requestAnimationFrame(tick);
      };
      follow.raf = requestAnimationFrame(tick);
    }
    // the viewport changed size: re-measure, retarget, and let the spring run
    let lastBarW = viewport().w;
    function recenterBar(animate) {
      if (state.dragging) return;
      // never leave a drop preview behind a bar that is not being dragged
      if (!zone.hidden) { hideZone(); zone.hidden = true; }
      if (state.expanded) { queueReflow(); return; }
      // a different width can change the tier of the *other* shape too
      if (Math.abs(viewport().w - lastBarW) > 2) {
        lastBarW = viewport().w;
        sizeCache[!isVertical()] = null;
      }
      const from = nav.getBoundingClientRect();
      if (snapAnim) {
        try { snapAnim.cancel(); } catch (_) {}
        snapAnim = null;
        nav.classList.add("no-anim");
        setBox(from.left, from.top);
        pos = { x: from.left, y: from.top, w: from.width, h: from.height };
        void nav.offsetWidth;
        nav.classList.remove("no-anim");
      }
      fit();
      const w = nav.offsetWidth, h = nav.offsetHeight;
      state.barH = h;
      lastVisualH = visualBox().h;
      sizeCache[isVertical()] = { w, h };
      const t = targetFor(state.edge, w, h);
      const sizeChanged = Math.abs(w - pos.w) >= 1 || Math.abs(h - pos.h) >= 1;
      if (sizeChanged && animate && !DS.motionOff()) {
        cancelSnap();
        snapAnim = nav.animate([
          { width: from.width + "px", height: from.height + "px" },
          { width: w + "px", height: h + "px" },
        ], { duration: 170, easing: M.soft });
        snapAnim.onfinish = () => { try { snapAnim.cancel(); } catch (_) {} snapAnim = null; };
      }
      pos.w = w; pos.h = h;
      pos.x = t.x; pos.y = t.y;
      applyBody();
      layoutAlong(true);
      if (Math.abs(t.x - follow.x) < 0.5 && Math.abs(t.y - follow.y) < 0.5 && !sizeChanged) {
        moveHighlight(activeNow(), true);
        return;
      }
      followTo(t.x, t.y);
    }
    // the URL/tab bar can animate while scrolling without a resize event: keep
    // the bar glued to the visible bottom whenever the visual height changes
    let vpSyncRaf = 0, lastVisualH = 0;
    function syncBarEdge() {
      if (vpSyncRaf) return;
      vpSyncRaf = requestAnimationFrame(() => {
        vpSyncRaf = 0;
        if (state.dragging || state.expanded) return;
        const h = visualBox().h;
        if (Math.abs(h - lastVisualH) < 1) return;
        lastVisualH = h;
        const t = targetFor(state.edge, pos.w, pos.h);
        followTo(t.x, t.y);
      });
    }
    addEventListener("scroll", syncBarEdge, { passive: true });
    if (window.visualViewport) {
      visualViewport.addEventListener("scroll", syncBarEdge, { passive: true });
    }
    function reflowCard() {
      if (!state.expanded) return;
      const card = cardTarget(state.mode);
      if (card.side) hideScrim(); else showScrim();
      if (card.w !== pos.w || card.h !== pos.h || card.x !== pos.x || card.y !== pos.y) moveCard(card, true);
      if (state.mode === "outline") renderOutline();
    }
    let reflowTimer = 0;
    function queueReflow() {
      reflowCard();
      // a phone's URL bar / an emulator's resize can report a stale viewport
      // for the first frame: settle once more shortly after
      clearTimeout(reflowTimer);
      reflowTimer = setTimeout(reflowCard, 220);
    }
    addEventListener("resize", () => {
      if (state.expanded) { queueReflow(); return; }
      if (!P.stored("edge")) {
        const want = defaultEdge();
        if (want !== state.edge) { applyTarget(want, true); return; }
      }
      recenterBar(true);
    });
    if (window.visualViewport) visualViewport.addEventListener("resize", () => {
      // fires the moment the phone's chrome starts moving, so the bar springs
      // to the new edge immediately instead of waiting for the scroll to settle
      recenterBar(true);
    }, { passive: true });

    /* ── init ──────────────────────────────────────────────────────── */
    state.edge = P.stored("edge") || defaultEdge();
    nav.dataset.edge = state.edge;
    document.body.classList.add("has-dock");
    document.documentElement.classList.add("has-dock");
    document.body.dataset.edge = state.edge;
    document.documentElement.dataset.edge = state.edge;

    renderNav();
    fit();
    sizeCache[isVertical()] = { w: nav.offsetWidth, h: nav.offsetHeight };
    sizeCache[!isVertical()] = measureBarFor(isVertical() ? "top" : "left");
    const start = targetFor(state.edge, nav.offsetWidth, nav.offsetHeight);
    pos = { x: start.x, y: start.y, w: nav.offsetWidth, h: nav.offsetHeight };
    state.barH = pos.h;
    nav.style.setProperty("--dx", start.x + "px");
    nav.style.setProperty("--dy", start.y + "px");
    applyBody();
    moveHighlight(activeNow(), true);
    queueSpy();
    requestAnimationFrame(() => nav.classList.add("is-ready"));

    const mo = new MutationObserver(() => {
      clearTimeout(mo._t);
      mo._t = setTimeout(() => {
        const before = state.tree;
        const next = collectTree();
        const sig = (tree) => tree.map((a) => a.id + ":" + a.label + "[" + a.children.map((b) => b.id + ":" + b.label + "[" + b.children.map((c) => c.id).join(",") + "]").join(",") + "]").join("|");
        if (sig(before) !== sig(next)) {
          state.tree = next;
          const keep = activeItem() ? activeItem().id : null;
          renderNav(keep);
          fit();
          applyTarget(state.edge, false);
        } else {
          refreshComponents();
          layoutAlong();
        }
      }, 140);
    });
    mo.observe(document.body, { childList: true, subtree: true });

    return {
      el: nav,
      place: (e) => applyTarget(e, true),
      open: () => openCard("settings"),
      openOutline: () => openCard("outline"),
      close: closeCard,
      toggle: () => (state.mode ? closeCard() : openCard("settings")),
      refresh: () => { renderNav(activeItem() ? activeItem().id : null); fit(); applyTarget(state.edge, false); },
      state: () => ({ edge: state.edge, tier: state.tier, mode: state.mode, expanded: state.expanded }),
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
        return { edge: state.edge, tier: state.tier, lane: document.body.dataset.lrdlLane || null, side: document.body.dataset.lrdlSide || null, visible, boxes };
      },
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
            out.push({ tag: el.tagName, cls: String(el.className).slice(0, 50), l: Math.round(r.left), r: Math.round(r.right), t: Math.round(r.top), b: Math.round(r.bottom) });
          }
        });
        return { dock: { l: d.left, r: d.right, t: d.top, b: d.bottom }, out: out.slice(0, 8) };
      },
      // turn the wrap-around dodge on/off (the settings panel uses the same pref)
      dodge: (on) => {
        P.set("dodge", on ? "1" : "0");
        reflect();
        applyDodgePref();
        return dodgeOn();
      },
      dodgeOn,
      _dbg: () => ({ components: componentEls.length, tier: state.tier, mode: state.mode, edge: state.edge, side: document.body.dataset.lrdlSide || null, beside: document.querySelectorAll(".beside-left, .beside-right").length }),
    };
  };
})();
