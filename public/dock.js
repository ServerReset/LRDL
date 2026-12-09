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
      brand: null,             // { text, logo, icon, href, label }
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
    let spyLocked = 0, spyRaf = 0, wrapAnimFrom = 0, laneOffTimer = 0, laneSnapTimer = 0;
    let snapAnim = null, cardAnim = null, cardMove = null, settledTimer = 0, closeTimer = 0, outlineTimer = 0, trap = null;
    let holdLane = null;   // the panel's lane stays put while it collapses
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

    const brand = cfg.brand || {};
    const brandMark = brand.logo
      ? `<img src="${esc(brand.logo)}" alt="">`
      : esc(brand.icon || (brand.text ? brand.text.slice(0, 1) : ""));
    const brandHTML = (brand.logo || brand.icon || brand.text)
      ? `<a class="dock-brand" href="${esc(brand.href || "#")}" aria-label="${esc(brand.label || brand.text || "Home")}">`
        + `<span class="dock-brand-mark${brand.logo ? " has-logo" : ""}" aria-hidden="true">${brandMark}</span>`
        + (brand.text ? `<span class="dock-brand-text">${esc(brand.text)}</span>` : "")
        + `</a>`
      : "";
    nav.innerHTML = `
      <div class="dock-bar">
        <span class="dock-highlight" aria-hidden="true"></span>
        ${brandHTML}
        <div class="dock-items" id="lrdl-items"></div>
        <button class="dock-contents" type="button" aria-label="${esc(cfg.contentsTitle)}" aria-expanded="false" aria-controls="lrdl-outline"><svg class="dock-icon" viewBox="0 0 24 24" aria-hidden="true">${LIST}</svg><span class="dock-contents-text">${esc(cfg.contentsTitle)}</span></button>
        <button class="dock-gear" type="button" aria-label="${esc(cfg.settingsTitle)}" aria-expanded="false" aria-controls="lrdl-settings"><svg class="dock-icon" viewBox="0 0 24 24" aria-hidden="true">${GEAR}</svg></button>
      </div>
      <div class="dock-subs" id="lrdl-subs" aria-label="Subsections"></div>
      <section class="dock-card dock-pane dock-settings sheet" id="lrdl-settings" aria-label="${esc(cfg.settingsTitle)}" hidden>
        <header class="sheet-head">
          <div class="sheet-titles"><span class="sheet-kicker">Make it yours<span class="build-tag"></span></span><h2>${esc(cfg.settingsTitle)}</h2></div>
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
    {
      const build = document.documentElement.dataset.build || "";
      const tag = settingsPanel.querySelector(".build-tag");
      if (build && tag) tag.textContent = " · build " + build;
    }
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
      // a chapter with no sub-headings needs no second "Go to …" row: the
      // chapter head above is already the link to exactly that anchor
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
      // measure the *settled* bar: a label/item transition from the previous
      // shape must not become the size we freeze into pos/targetFor
      nav.classList.add("is-measuring");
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
      nav.classList.remove("is-measuring");
      return size;
    }

    // The live bar's own fit, in the same shape as measureBarFor's plan. The
    // size cache must keep the tier/item too: a plain {w,h} made a later
    // a later edge change drop is-condensed/is-bare and overflow the labels.
    function livePlan() {
      const vertical = nav.classList.contains("is-vertical");
      const item = parseFloat(getComputedStyle(nav).getPropertyValue("--dock-item")) || (vertical ? cfg.railWidth : 46);
      const tier = nav.classList.contains("is-bare") ? "bare"
        : nav.classList.contains("is-condensed") ? "condensed" : "full";
      return { w: nav.offsetWidth, h: nav.offsetHeight, vertical, tier, item };
    }

    /* ── rendering ─────────────────────────────────────────────────── */
    function setBox(x, y) {
      nav.style.setProperty("--dx", x + "px");
      nav.style.setProperty("--dy", y + "px");
    }
    // On close the card lane leaves in the same frame the shell does. Measure
    // the *coming* boxes once (old box minus the lane) and write the rail
    // dodge for them before the snap, so the first painted frame is already
    // beside the rail — no card slides under it for a frame.
    function predictDodge(laneW, side) {
      if (!laneW || side !== "left") return;
      const g = dodgeTarget();
      if (!g || g.kind !== "side") return;
      const box = g.box;
      const shadow = parseFloat(getComputedStyle(document.documentElement).getPropertyValue("--shadow-extent")) || 6;
      componentEls.forEach((el) => {
        if (!el.isConnected) return;
        const r = el.getBoundingClientRect();
        if (!r.width || !r.height) return;
        baseOf(el);
        const finalLeft = r.left - laneW;
        let want = Math.max(0, Math.ceil(box.right + LANE_PAD - finalLeft));
        want = Math.min(want, Math.ceil(box.right - box.left) + LANE_PAD);
        setLaneX(el, side, want);
      });
    }

    // The edge the page should be laid out for right now: while the bar is in
    // your hand that is the edge it would drop on, not the edge it left.
    function liveEdge() {
      return state.floating ? (state.previewEdge || state.edge) : state.edge;
    }

    function applyBody() {
      const body = document.body;
      const { w, h } = pos;
      const edge = liveEdge();
      const v = isVertical(edge);
      // the real bar at that edge has its own size: the page is laid out for
      // the bar that is about to be there, not for the floating shell
      const target = state.floating ? measureBarFor(edge) : { w, h };
      const tw = target.w, th = target.h;
      const s = insets();
      body.dataset.edge = edge;
      document.documentElement.dataset.edge = edge;
      body.style.setProperty("--dock-w", tw + "px");
      body.style.setProperty("--dock-h", th + "px");
      body.style.setProperty("--dock-clear-x", v ? tw + 14 + (edge === "left" ? s.l : s.r) + "px" : "0px");
      body.style.setProperty("--dock-clear-y", v ? "0px" : th + 14 + (edge === "top" ? s.t : s.b) + "px");
      body.style.setProperty("--dock-clear-top", edge === "top" ? th + 14 + s.t + "px" : "0px");
      body.style.setProperty("--dock-clear-bottom", edge === "bottom" ? th + 14 + s.b + "px" : "0px");
      if (v) body.style.setProperty("--rail-lane", cfg.railWidth + 10 + border() + "px");
      else body.style.removeProperty("--rail-lane");
      body.style.setProperty("--bar-h", th + "px");

      // toasts live in the content area: the lane of the target rail, the
      // height of the target bar, and the safe insets
      const railW = cfg.railWidth + 10 + border();
      const cardSide = state.expanded ? state.cardSide : null;
      const leftLane = cardSide === "left" ? pos.w + 28
        : (edge === "left" ? (state.expanded ? railW : tw) + 28 : 0);
      const rightLane = cardSide === "right" ? pos.w + 28
        : (edge === "right" ? (state.expanded ? railW : tw) + 28 : 0);
      const topBar = edge === "top" ? th + 14 : 0;
      const bottomBar = edge === "bottom" ? th + 14 : 0;
      body.style.setProperty("--toast-l", (leftLane + s.l) + "px");
      body.style.setProperty("--toast-r", (rightLane + s.r) + "px");
      body.style.setProperty("--toast-t", (topBar + s.t) + "px");
      body.style.setProperty("--toast-b", (bottomBar + s.b) + "px");
      // the bar's band is always reserved, so anchors/landing never pop
      document.documentElement.style.scrollPaddingTop = edge === "top" ? (th + 14 + s.t) + "px" : "0px";
      document.documentElement.style.scrollPaddingBottom = edge === "bottom" ? (th + 14 + s.b) + "px" : "0px";
      // A docked *panel* is a column and takes its room out of the page (one
      // lane, eased). A side *rail* does not: the page stays full width and
      // every component dodges on its own. The two combine: while a panel is
      // open each component keeps its own rail dodge, measured in the
      // full-width page, so opening/closing is only the lane easing — the
      // dodge itself never changes, so nothing flashes or snaps.
      // A collapsing panel keeps its lane until the bar is back: handing the
      // lane back at the start let the page widen *under* the still-open card
      // (the content appeared to be pulled out from behind it).
      const nextLane = holdLane ? holdLane.side : (state.expanded && state.cardSide ? state.cardSide : null);
      const nextSide = v ? edge : null;
      const wrapEl = document.querySelector(".wrap");
      let reflowChange = false;
      const laneChanged = (body.dataset.lrdlLane || null) !== nextLane;
      const prevLanePx = parseFloat(body.style.getPropertyValue("--lrdl-lane")) || 0;
      const prevLaneSide = body.dataset.lrdlLane || null;
      if (wrapEl && (laneChanged || (body.dataset.lrdlSide || null) !== nextSide)) {
        // remember the page column before a side change so the shared
        // animation can widen it in step with the dodge
        wrapAnimFrom = wrapEl.getBoundingClientRect().width;
        reflowChange = true;
        if (DS.reflow && !state.settling && !state.dragging) DS.reflow.capture();
      }
      if (nextLane) {
        clearTimeout(laneOffTimer);
        body.dataset.lrdlLane = nextLane;
        body.dataset.lrdlSide = nextLane;
        body.style.setProperty("--lrdl-lane", (holdLane ? holdLane.w : pos.w + 28) + "px");
      } else {
        // The lane is handed back in this frame: the FLIP is the transition.
        // Keeping the attribute for 440ms held the page at the narrow width
        // while the words were measured, then widened it under them (the
        // late line rewrap that read as a bounce).
        if (body.dataset.lrdlLane) {
          body.style.setProperty("--lrdl-lane", "0px");
          delete body.dataset.lrdlLane;
        }
        if (nextSide) body.dataset.lrdlSide = nextSide;
        else delete body.dataset.lrdlSide;
      }
      // closing a side card: the column has just snapped wide, so measure the
      // *final* boxes and give the rail its dodge before the FLIP is measured.
      // Measuring before the snap was what let a card slide under the rail.
      if (laneChanged && state.closing && prevLaneSide && prevLanePx) {
        document.body.classList.add("lane-tracking");
        document.querySelectorAll(".wrap").forEach((w) => { void w.offsetWidth; });
        predictDodge(prevLanePx, prevLaneSide);
        document.querySelectorAll(".wrap").forEach((w) => { void w.offsetWidth; });
      }
      if (reflowChange && !state.dragging && laneChanged && !state.settling) {
        // A panel lane is a layout change, not a transport: flipping every
        // card 360px sideways over 300ms was the "content being pulled" feel.
        // Snap to the new column and let the card do the animating.
        if (DS.reflow && DS.reflow.cancel) DS.reflow.cancel();
      } else if (reflowChange && !state.dragging && DS.reflow && !state.settling) DS.reflow.play();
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

    /* ── dodge ────────────────────────────────────────────────────────
       Every component that meets the bar moves out of its way.

       A pass is read → plan → write, and nothing more:

         read   the bar's box for this state, and every carrier's rect once
         plan   the overlap of each carrier with the bar's band
         write  --lane-x / --lane-y and the beside-* class, only on change

       The lane is a registered <length> whose transition lives in dock.css,
       so writing it moves the margin, the max-width and the box together on
       the shared bounce; the pass itself never animates anything by hand.
       `--base-ml/mr/max` remember the component's own geometry, so a lane of
       0 puts it back exactly where it belongs — no release timers, no class
       choreography, no second pass to settle.
    ─────────────────────────────────────────────────────────────────── */
    const DODGE_SEL = "[data-lrdl], [data-v5-root], .section-no, .eyebrow, .kicker, .group-head, .group-lead, .demo-head, .masthead, .actions, .cluster, .btns, .tags, .field-row, .carousel-nav";
    const LANE_PAD = 24;          // air between the bar and the content
    let componentEls = [];        // outermost carriers only
    let dodgeActive = false;
    let alongRaf = 0;
    let dodgeUntil = 0;           // hold passes while a lane transition runs
    let dodgeSettleTimer = 0;

    // The carriers: the outermost [data-lrdl] boxes, minus the dock itself and
    // anything deliberately full-bleed. A wrapper that is a carrier takes its
    // children with it, so a nested target is never moved twice.
    function refreshComponents() {
      const all = [...new Set([...document.querySelectorAll(DODGE_SEL)])]
        .filter((el) => !nav.contains(el)
          && (!el.closest("[data-bleed]") || el.matches(".carousel-nav"))
          && (!el.closest(".is-bleed") || el.matches(".carousel-nav")));
      const set = new Set(all);
      const carriers = all.filter((el) => {
        for (let p = el.parentElement; p && p !== document.body; p = p.parentElement) {
          if (set.has(p)) return false;
        }
        return true;
      });
      const keep = new Set(carriers);
      document.querySelectorAll(".lrdl-lane-target").forEach((el) => {
        if (keep.has(el)) return;
        el.classList.remove("lrdl-lane-target", "beside-left", "beside-right", "beside-top", "beside-bottom");
        el.style.removeProperty("--lane-x");
        el.style.removeProperty("--lane-y");
        el.__insetX = 0; el.__insetY = 0; el.__need = 0;
        el.__baseReady = false;
      });
      carriers.forEach((el) => el.classList.add("lrdl-lane-target"));
      componentEls = carriers;
    }

    // The footprint the rail would occupy at a previewed edge: the bar's
    // measured shape pinned to that edge, with its own clearance. Used while a
    // drag is previewing a side, so the page parts flex out of the way *as*
    // the bar approaches rather than snapping on release.
    function dodgeBox(side) {
      const { w: vw, h: vh } = viewport();
      const s = insets();
      const m = 14;
      const size = measureBarFor(side);
      const x = side === "left" ? s.l + m : vw - s.r - size.w - m;
      return {
        left: x, right: x + size.w,
        top: s.t + m, bottom: vh - s.b - m,
      };
    }

    // The box that must be cleared for the current state, or null when nothing
    // dodges (off, in your hand, or a panel lane that already clears the page).
    function dodgeTarget() {
      if (!dodgeOn()) return null;
      if (state.floating) {
        // in your hand, the page is laid out for the edge it would drop on:
        // a side rail dodges the components, a top/bottom bar reserves its
        // band through applyBody and no component needs a sideways lane
        const e = liveEdge();
        if (!isVertical(e)) return null;
        return { kind: "side", side: e, box: dodgeBox(e) };
      }
      const previewSide = state.previewEdge && isVertical(state.previewEdge) ? state.previewEdge : null;
      // a sheet (a pop-up) is an overlay: the page behind it keeps exactly the
      // layout it had, so nothing moves under the scrim. A side column is a
      // lane and the content moves beside it.
      if (state.expanded && !state.cardSide) return { kind: "hold" };
      const side = previewSide || state.cardSide || (isVertical() ? state.edge : null);
      if (!side) return { kind: "edge" };
      const panel = !!(state.expanded && state.cardSide);
      // a panel opened from a top/bottom bar is a side column: its lane already
      // takes the room out of the page, so no component is dodged sideways by
      // the (horizontal) bar's own footprint
      if (panel && !isVertical(state.edge)) return null;
      let box;
      if (previewSide) box = dodgeBox(side);
      else if ((panel || state.closing) && state.barBox) {
        // with a panel open (or closing) the rail keeps its own dodge: measure
        // the bar's resting footprint, not the panel (the lane handles it)
        box = { left: state.barBox.x, right: state.barBox.x + state.barBox.w, top: state.barBox.y, bottom: state.barBox.y + state.barBox.h };
      } else if (snapAnim) {
        // While the rail is flying from another edge its painted box is
        // mid-flight, and dodging against that threw a carrier hundreds of px
        // sideways for a frame. The slot it is heading for is known.
        box = dodgeBox(side);
      } else {
        const r = nav.getBoundingClientRect();
        box = { left: r.left, right: r.right, top: r.top, bottom: r.bottom };
      }
      // a panel is a full-height column: parts above the rail's pill must keep
      // their dodge too, or they drift out of line with the cards beside it.
      // A *closing* card is already gone: use the rail's real band, or every
      // part above it is dodged during the close and rewraps when it is
      // released at the very end (a late bounce in the text).
      if (panel) { box.top = -1e9; box.bottom = 1e9; }
      return { kind: "side", side, box };
    }

    // The component's own margin / max-width, remembered before any lane.
    function baseOf(el) {
      if (el.__baseReady) return;
      const cs = getComputedStyle(el);
      const lx = el.__laneSide === "left" ? (el.__insetX || 0) : 0;
      const rx = el.__laneSide === "right" ? (el.__insetX || 0) : 0;
      el.__baseML = (parseFloat(cs.marginLeft) || 0) - lx;
      el.__baseMR = (parseFloat(cs.marginRight) || 0) - rx;
      // max-width: 100% computes as the *string* "100%"; parseFloat would
      // turn it into 100 and the component would be pinned to 100px once it
      // met the rail. Only a resolved px value is a real base; anything else
      // stays the page's 100%.
      const mw = /^-?[\d.]+px$/.test(String(cs.maxWidth).trim()) ? parseFloat(cs.maxWidth) : NaN;
      el.__baseMax = Number.isFinite(mw) ? Math.round(mw + (el.__insetX || 0)) + "px" : "100%";
      el.style.setProperty("--base-ml", el.__baseML + "px");
      el.style.setProperty("--base-mr", el.__baseMR + "px");
      el.style.setProperty("--base-max", el.__baseMax);
      el.__baseReady = true;
    }

    function setLaneX(el, side, want) {
      const changed = want !== (el.__insetX || 0);
      el.__need = want;
      if (!want) {
        // The class has to stay while the lane eases back to 0: the margin is
        // the !important `beside-*` rule, and dropping the class in the same
        // frame drops the animated margin with it (a release used to snap).
        // It is removed once the transition has actually landed.
        if (!changed) return false;
        el.__insetX = 0;
        el.style.setProperty("--lane-x", "0px");
        if (el.classList.contains("beside-left") || el.classList.contains("beside-right")) {
          clearTimeout(el.__laneOffX);
          el.__laneOffX = setTimeout(() => {
            if (!(el.__insetX || 0) && el.isConnected) {
              el.classList.remove("beside-left", "beside-right");
              el.__laneSide = null;
              el.__baseReady = false;   // re-measure the base at its rest
            }
          }, 560);
        }
        return true;
      }
      clearTimeout(el.__laneOffX);
      if (!changed && el.__laneSide === side) return false;
      el.__insetX = want;
      el.__laneSide = side;
      el.style.setProperty("--lane-x", want + "px");
      el.classList.toggle("beside-left", side === "left");
      el.classList.toggle("beside-right", side === "right");
      return true;
    }
    function setLaneY(el, edge, want) {
      const changed = want !== (el.__insetY || 0);
      el.__need = want;
      if (!want) {
        if (!changed) return false;
        el.__insetY = 0;
        el.style.setProperty("--lane-y", "0px");
        if (el.classList.contains("beside-top") || el.classList.contains("beside-bottom")) {
          clearTimeout(el.__laneOffY);
          el.__laneOffY = setTimeout(() => {
            if (!(el.__insetY || 0) && el.isConnected) {
              el.classList.remove("beside-top", "beside-bottom");
            }
          }, 560);
        }
        return true;
      }
      clearTimeout(el.__laneOffY);
      if (!changed) return false;
      el.__insetY = want;
      el.style.setProperty("--lane-y", want + "px");
      el.classList.toggle("beside-top", edge === "top");
      el.classList.toggle("beside-bottom", edge === "bottom");
      return true;
    }
    function isFixed(el) {
      if (el.__pos == null) el.__pos = getComputedStyle(el).position;
      return el.__pos === "fixed" || el.__pos === "sticky";
    }

    // One pass. `force` skips the "wait for the running transition" guard.
    function layoutAlong(force) {
      alongRaf = 0;
      if (!componentEls.length) return;
      // never measure while the bar itself is in flight: a placement snap or a
      // shape morph would be measured half-way and every lane would be wrong
      if (!force && (performance.now() < dodgeUntil || cardAnim || snapAnim || shapeAnim)) return;
      const g = dodgeTarget();
      if (!g) { if (dodgeActive) clearAllDodges(); return; }
      if (g.kind === "hold") return;   // a sheet is over the page: leave it as is
      const shadow = parseFloat(getComputedStyle(document.documentElement).getPropertyValue("--shadow-extent")) || 6;

      // ── read (nothing has been written yet) ─────────────────────────
      const reads = [];
      const vh = viewport().h;
      for (const el of componentEls) {
        if (!el.isConnected) continue;
        const r = el.getBoundingClientRect();
        if (!r.width || !r.height) { el.__need = 0; continue; }
        // a long library page has most of its carriers off-screen; they keep
        // their lane until a scroll brings them back, so there is no reason to
        // measure and re-lane them on every drag/edge pass
        if (r.bottom < -vh || r.top > vh * 2) continue;
        if (g.kind === "side") baseOf(el);
        const x = el.__insetX || 0, y = el.__insetY || 0;
        reads.push({ el, r, x, y, left: r.left - x, right: r.right + x + shadow, top: r.top - y, bottom: r.bottom + y });
      }

      // ── plan + write ────────────────────────────────────────────────
      let changed = false;
      if (g.kind === "edge") {
        // a horizontal bar keeps the page's edge band: only elements that do
        // not scroll with the page (fixed/sticky) are pushed off its band
        const d = nav.getBoundingClientRect();
        const pad = 10;
        for (const it of reads) {
          const { el } = it;
          // a top/bottom bar never needs a sideways lane: hand back one left
          // over from a rail edge, or the page stays shifted for no reason
          if (setLaneX(el, null, 0)) changed = true;
          if (el.parentElement && el.parentElement.closest(".lrdl-lane-target")) continue;
          if (!isFixed(el)) { if (setLaneY(el, state.edge, 0)) changed = true; continue; }
          let want = 0;
          if (it.bottom > d.top - pad && it.top < d.bottom + pad) {
            want = state.edge === "top"
              ? Math.max(0, Math.ceil(d.bottom + pad - it.top))
              : Math.max(0, Math.ceil(it.bottom - (d.top - pad)));
          }
          if (setLaneY(el, state.edge, want)) changed = true;
        }
      } else {
        const { side, box } = g;
        for (const it of reads) {
          const { el, r } = it;
          if (setLaneY(el, side, 0)) changed = true;
          // the band is the bar's own height, with a few px of hysteresis so
          // the edge cannot flicker (the 24px clearance is horizontal only)
          const slack = (el.__insetX || 0) > 0 ? 8 : 2;
          const inBand = r.bottom + shadow > box.top - slack && r.top < box.bottom + slack;
          let want = 0;
          if (inBand) {
            want = side === "left"
              ? Math.max(0, Math.ceil(box.right + LANE_PAD - it.left))
              : Math.max(0, Math.ceil(it.right - (box.left - LANE_PAD)));
          }
          // a component never needs to clear more than the bar's own width plus
          // the clearance: a bigger number means the box was measured wrong
          want = Math.min(want, Math.ceil(box.right - box.left) + LANE_PAD);
          // A component that is vertically beside the rail keeps the lane it
          // already has. Re-deriving the clear from the painted box every pass
          // let the lane fall to 0 for a frame (which put the right edge back
          // under the rail), then rise again: a visible flicker. The lane is
          // released when the component scrolls out of the rail's band or the
          // rail changes side.
          if (!want && inBand && (el.__insetX || 0) > 0 && el.__laneSide === side) want = el.__insetX;
          if (setLaneX(el, side, want)) changed = true;
        }
      }
      if (changed) dodgeActive = componentEls.some((el) => (el.__insetX || 0) + (el.__insetY || 0) > 0);
    }

    // Called by the reflow in the frame it measures, so the final dodge (and
    // the line wrap it may cause) is already in the boxes it reads.
    DS.reflowBefore = () => layoutAlong(true);

    // Every lane back to zero (still a transition, never a snap).
    function clearAllDodges() {
      dodgeActive = false;
      componentEls.forEach((el) => {
        el.__need = 0;
        if (el.__insetX) { el.__insetX = 0; el.style.setProperty("--lane-x", "0px"); }
        if (el.__insetY) { el.__insetY = 0; el.style.setProperty("--lane-y", "0px"); }
      });
    }

    function resetDodge() {
      componentEls.forEach((el) => { el.__need = 0; });
    }

    // The dodge as an event: run a pass now and again once the transition has
    // landed (scroll anchoring can bring a new carrier into the band).
    function animateDodge(ms = 380) {
      if (!cfg.dodge || DS.motionOff()) { layoutAlong(true); return; }
      const root = document.documentElement;
      dodgeUntil = performance.now() + ms;
      root.classList.add("lrdl-dodge-anim");
      layoutAlong(true);
      // every section has its own .wrap: animate the whole page column, not
      // just the first one, or a side <-> top move would jump 54px per section
      const wraps = [...document.querySelectorAll(".wrap")];
      const fromW = wrapAnimFrom || (wraps[0] ? wraps[0].getBoundingClientRect().width : 0);
      wrapAnimFrom = 0;
      // In a drag the column has already taken its new width in one frame
      // (html.dock-dragging). Animating every .wrap width here re-laid out the
      // whole document on each frame of the 380 ms window; the components'
      // own lane transitions are the part worth keeping.
      if (fromW && !state.skipWrapAnim && !state.dragging) {
        wraps.forEach((w) => {
          const toW = w.getBoundingClientRect().width;
          if (Math.abs(toW - fromW) <= 0.5) return;
          if (w.__wrapAnim) { try { w.__wrapAnim.cancel(); } catch (_) {} }
          w.__wrapAnim = w.animate([{ width: fromW + "px" }, { width: toW + "px" }],
            { duration: ms, easing: M.soft });
          const anim = w.__wrapAnim;
          anim.onfinish = () => { if (w.__wrapAnim === anim) w.__wrapAnim = null; };
        });
      }
      clearTimeout(dodgeSettleTimer);
      // two settle passes: one when the guard window closes, one after the
      // CSS transition has actually finished (a pass can land mid-flight)
      dodgeSettleTimer = setTimeout(() => {
        root.classList.remove("lrdl-dodge-anim");
        dodgeUntil = 0;
        refreshComponents();      // a view may have rebuilt itself meanwhile
        layoutAlong(true);
        dodgeSettleTimer = setTimeout(() => { refreshComponents(); layoutAlong(true); }, 140);
      }, ms + 40);
    }

    // A panel lane is a snap + word FLIP, never a sliding column: the old
    // 380ms wrap-width animation was the second half of the "slow collapse".
    function dodgeNoWrap() {
      state.skipWrapAnim = true;
      animateDodge();
      state.skipWrapAnim = false;
    }

    // A page-lane change is a single FLIP, not a sliding column: snap the
    // lane, settle the dodge, and measure the final boxes in one task. The
    // first painted frame is then the FLIP's own first frame, so nothing is
    // ever shown at a half-finished width and no word drifts after it lands.
    function snapAndReflow() {
      const wraps = [...document.querySelectorAll(".wrap")];
      wraps.forEach((w) => { w.style.transition = "none"; });
      document.body.classList.add("lane-tracking");
      state.snapHold = true;
      state.skipWrapAnim = true;
      wrapAnimFrom = 0;
      // force every column's layout (not just the body) so the dodge reads the
      // new positions, not the old ones
      document.documentElement.offsetHeight;
      wraps.forEach((w) => { void w.offsetWidth; });
      layoutAlong(true);
      wraps.forEach((w) => { void w.offsetWidth; });
      if (DS.reflow && DS.reflow.cancel) DS.reflow.cancel();
      if (DS.reflow) DS.reflow.play(true);
      clearTimeout(laneSnapTimer);
      laneSnapTimer = setTimeout(() => {
        document.body.classList.remove("lane-tracking");
        wraps.forEach((w) => { w.style.transition = ""; });
        state.skipWrapAnim = false;
        state.snapHold = false;
      }, 760);
    }

    // A scroll always measures: the guard only exists to avoid reading a bar
    // that is mid-flight, and the bar does not move while the page scrolls.
    const queueAlong = () => { if (!alongRaf) alongRaf = requestAnimationFrame(() => layoutAlong(true)); };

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
      state.previewEdge = null;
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
      sizeCache[targetV] = livePlan();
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
        faded.forEach((el) => { el.style.opacity = "0.25"; });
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
          layoutAlong(true);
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
        layoutAlong(true);
      };
    }

    /* ── the card: settings and contents ───────────────────────────── */
    function cardTarget(mode) {
      // Wide screens get the side view; narrow ones get a bottom sheet. Either
      // way it is an **overlay**: it never takes a page lane and never reflows
      // the page — the scrim is the separation, so nothing behind it moves.
      const { w: vw, h: vh } = viewport();
      const s = insets();
      const phone = vw <= cfg.sheetBelow;
      const maxW = Math.max(220, vw - s.l - s.r - 24);
      const wide = !phone && isWide();
      const panelW = Math.round(Math.min(maxW, mode === "outline" ? clamp(vw * 0.42, 340, 560) : clamp(vw * 0.32, 300, 420)));
      const w = Math.round(Math.min(maxW, wide ? panelW : Math.min(maxW, mode === "outline" ? 560 : 520)));
      const p = panelFor(mode);
      // the ToC is a different list in its wide form (chapters + detail) than
      // in its phone form (one flat column), so lay the right one out first
      if (mode === "outline") renderOutline();
      let h, x, y, side = null;
      if (wide) {
        // the contents outline is a full-height column; the settings card is
        // short enough to fit its own content (capped at 86vh), so it never
        // ships as a 980px panel with half a screen of empty paper under it
        if (mode === "settings") {
          const wasHidden = p.hidden;
          p.hidden = false;
          p.style.display = "block";
          p.style.height = "auto";
          const natural = p.scrollHeight + border();
          p.style.height = "";
          p.style.display = "";
          p.hidden = wasHidden;
          const maxH = Math.round(Math.min(vh - s.t - s.b - 20, vh * 0.86));
          h = Math.round(Math.max(420, Math.min(maxH, natural + 2)));
        } else {
          h = Math.round(vh - s.t - s.b - 20);
        }
        side = cfg.cardSides[state.edge] || "right";
        x = side === "left" ? s.l + 10 : vw - s.r - w - 10;
        y = s.t + 10;
      } else {
        // the pop-up: a bottom sheet that fits its content, up to a cap
        const wasHidden = p.hidden;
        nav.style.setProperty("--card-w", Math.max(200, w - border()) + "px");
        p.hidden = false;
        p.style.display = "block";      // measure it even while the dock is a bar
        p.style.height = "auto";
        const natural = p.scrollHeight + border();
        p.style.height = "";
        p.style.display = "";
        p.hidden = wasHidden;
        // the sheet lives in the space the bar leaves: under a top bar,
        // above a bottom one - never half off the screen
        const bar = nav.getBoundingClientRect();
        const topEdge = liveEdge() === "top";
        const room = topEdge ? vh - bar.bottom - s.b - 20 : vh - s.t - 24;
        const maxH = Math.round(Math.max(240, Math.min(room, vh * 0.86)));
        h = Math.round(Math.max(240, Math.min(maxH, natural + 2)));
        x = s.l + (vw - s.l - s.r - w) / 2;
        y = topEdge ? Math.max(s.t + 8, bar.bottom + 10) : vh - s.b - h - 12;
      }
      return {
        x: clamp(x, s.l + 8, Math.max(s.l + 8, vw - s.r - w - 8)),
        y: clamp(y, s.t + 8, Math.max(s.t + 8, vh - s.b - h - 8)),
        w, h, side,
        place: wide ? "side" : "sheet",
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
      dodgeNoWrap();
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
      if (state.snapHold) return;   // a FLIP owns the lanes until it lands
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
      holdLane = null;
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
        ], { duration: 300, easing: M.soft, fill: "both" });
        cardMove = nav.animate([
          { transform: `translate(${from.left}px, ${from.top}px)` },
          { transform: `translate(${card.x}px, ${card.y}px)` },
        ], { duration: 320, easing: M.soft, fill: "both" });
        // the shell grows first; the card's own blocks arrive once it has
        // landed, so nothing is ever shown as a clipped slice of text
        // the content starts arriving while the shell is still growing: a
        // 240ms wait made the open read as empty box → full box → text
        settledTimer = setTimeout(() => nav.classList.add("is-settled", "is-shown"), 130);
        if (mode === "outline") {
          outlineTimer = setTimeout(() => { markCurrent(); updateEdgeFades(); }, 360);
        }
        let openWatch = 0;
        cardAnim.onfinish = () => {
          clearTimeout(openWatch);
          try { cardAnim.cancel(); } catch (_) {}
          try { cardMove.cancel(); } catch (_) {}
          cardAnim = cardMove = null;
          nav.classList.remove("is-animating");
          nav.classList.add("is-settled");
          applyBody();
          layoutAlong();
        };
        // the shell must always land: if the animation never finishes (a
        // throttled frame, a competing animation), settle it anyway so the
        // card can never stay bar-sized with its content hanging off-screen
        openWatch = setTimeout(() => {
          if (!nav.classList.contains("is-expanded") || !nav.classList.contains("is-animating")) return;
          try { cardAnim && cardAnim.cancel(); } catch (_) {}
          try { cardMove && cardMove.cancel(); } catch (_) {}
          cardAnim = cardMove = null;
          nav.classList.remove("is-animating");
          nav.classList.add("is-settled", "is-shown");
          applyBody();
          layoutAlong();
        }, 700);
        motion = cardAnim;
      }
      // the page column eases to its new width on the same beat as the shell
      // (the CSS padding transition): the panel and the content resize
      // together instead of the page jumping 366px in one frame
      applyBody();
      dodgeNoWrap();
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
      dodgeNoWrap();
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
      // hold the card's lane for the whole collapse; done() releases it in one
      // frame once the shell is the bar again
      const laneSide = state.cardSide || document.body.dataset.lrdlLane || null;
      const lanePx = parseFloat(document.body.style.getPropertyValue("--lrdl-lane")) || 0;
      if (laneSide && lanePx) holdLane = { side: laneSide, w: lanePx };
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
      pos = { x: t.x, y: t.y, w, h };
      // the scrim fades out with the shell: otherwise the collapsed bar sits on
      // the dark overlay for a beat and then changes colour when it is removed
      hideScrim();
      // hand the lane back in the same frame the shell starts to shrink: the
      // column eases out from under the panel while every component keeps its
      // own rail dodge, so nothing jumps wide and nothing snaps back
      applyBody();
      layoutAlong(true);
      moveHighlight(activeNow(), true);
      const done = () => {
        cancelCardMotion();
        state.closing = false;
        // The FLIP was captured when applyBody handed the lane back (before
        // the column widened). Re-capturing here would measure the post-close
        // layout and every word would take the "settle" branch instead of
        // flying back to its old place.
        nav.classList.remove("is-expanded", "is-animating", "is-settled", "is-shown", "is-closing");
        delete nav.dataset.mode;
        settingsPanel.hidden = true;
        outlinePanel.hidden = true;
        nav.style.removeProperty("--card-w");
        nav.style.removeProperty("--card-h");
        nav.style.width = "";
        nav.style.height = "";
        // Re-measure the collapsed bar with the card content gone. A close
        // can otherwise keep the card's inline size in `pos` (and the card's
        // height can leave the rail stamped as bare) until the next resize.
        const barSize = fit();
        const bt = targetFor(state.edge, barSize.w, barSize.h);
        pos = { x: bt.x, y: bt.y, w: barSize.w, h: barSize.h };
        setBox(bt.x, bt.y);
        // the bar is back: hand the lane over in this one frame, with the
        // word FLIP doing the widening instead of a 340ms column slide
        holdLane = null;
        state.settling = true;
        applyBody();
        state.settling = false;
        // No second FLIP here: the words were already launched when the lane
        // was handed back. Re-playing now would capture the post-close layout
        // and replace every arc with a 2px settle.
        // with the lane gone, land the dodge at its final value in this
        // no-transition frame, then let the shared dodge run from there
        layoutAlong(true);
        dodgeNoWrap();
        moveHighlight(activeNow(), true);
        reflect();
        requestAnimationFrame(() => {
          const w = document.querySelector(".wrap");
          if (w) w.style.transition = "";
        });
        // the wrap's lane/padding is still settling: keep the dodge measuring
        // frame by frame, so it never arrives after the column has gone wide
        const settleStart = performance.now();
        const settleDodge = () => {
          layoutAlong(true);
          if (performance.now() - settleStart < 220) requestAnimationFrame(settleDodge);
        };
        requestAnimationFrame(settleDodge);
        // The card's scroll lock removes the page scrollbar; re-measuring the
        // bar before it comes back left it 12px too wide on a 1024 screen.
        // Re-fit once the lock and the scrollbar have actually gone.
        setTimeout(() => { if (!state.expanded && !state.dragging) recenterBar(false); }, 140);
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
      ], { duration: 220, easing: M.soft, fill: "both" });
      // the lane is held until this finishes; then done() gives it back in one
      // frame with the word FLIP, so the content never slides out from under
      // the still-visible panel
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
    // The bar's shape at an edge, measured on a throw-away clone: the live bar
    // is never restyled to find out how big it would be, so nothing can flash
    // a half-fitted bar while a frame is being flipped.
    function measureBarFor(edge) {
      const vertical = isVertical(edge);
      const cached = sizeCache[vertical];
      if (cached && cached.tier) return cached;
      const probe = nav.cloneNode(true);
      probe.removeAttribute("id");
      probe.classList.remove("is-expanded", "is-floating", "is-dragging", "is-morphing", "is-animating", "is-settled", "is-closing", "is-ready", "is-shown", "no-anim", "is-bare", "is-condensed", "no-subs", "has-subs");
      probe.querySelectorAll("[id]").forEach((el) => el.removeAttribute("id"));
      probe.classList.toggle("is-vertical", vertical);
      probe.style.cssText = "position:fixed;left:-99999px;top:0;visibility:hidden;pointer-events:none;";
      nav.parentNode.appendChild(probe);
      const size = () => ({ w: probe.offsetWidth, h: probe.offsetHeight });
      const hasSubs = !vertical && state.tree.some((r) => r.children.length);
      probe.classList.toggle("has-subs", hasSubs);
      if (vertical) probe.classList.add("no-subs");
      let item = vertical ? cfg.railWidth : 46;
      let tier = "full";
      probe.style.setProperty("--dock-item", item + "px");
      let s = size();
      const availW = viewport().w - 16;
      if (!vertical && (cfg.labels === "never" || (cfg.labels === "auto" && s.w > availW))) {
        tier = "condensed";
        item = 40;
        probe.classList.add("is-condensed");
        probe.style.setProperty("--dock-item", item + "px");
        s = size();
        // the same slim steps the docked bar uses
        for (const px of [36, 34]) {
          if (s.w <= availW) break;
          item = px;
          probe.style.setProperty("--dock-item", px + "px");
          s = size();
        }
      }
      if (s.w > availW || (vertical && s.h > viewport().h - 16)) {
        tier = "bare";
        probe.classList.add("is-bare");
        s = size();
      }
      probe.remove();
      const plan = { w: s.w, h: s.h, vertical, tier, item };
      sizeCache[vertical] = plan;
      return plan;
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
    let shapeAnim = null;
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
      if (shapeAnim) { try { shapeAnim.cancel(); } catch (_) {} shapeAnim = null; }
      nav.classList.remove("is-measuring");
    }

    // The bar is a real object in your hand. It follows the pointer, and when
    // the nearest edge changes the *live bar* resizes to that edge's measured
    // shape: no clone, no second layer, no crossfade. The thing you see and
    // hold is the thing that docks, at the size it will be.
    function shapeTo(edge) {
      if (!edge || state.previewEdge === edge) return;
      state.previewEdge = edge;
      const vertical = isVertical(edge);
      const plan = measureBarFor(edge);
      const w = Math.min(plan.w, viewport().w - 16);
      const h = Math.min(plan.h, viewport().h - 16);
      nav.dataset.edge = edge;
      nav.classList.toggle("is-vertical", vertical);
      nav.classList.toggle("no-subs", vertical);
      nav.classList.toggle("is-condensed", plan.tier === "condensed");
      nav.classList.toggle("is-bare", plan.tier === "bare");
      nav.style.setProperty("--dock-item", plan.item + "px");
      pos.w = w; pos.h = h;
      nav.style.width = w + "px";
      nav.style.height = h + "px";
      moveHighlight(activeNow(), true);
      if (drag) {
        const mx = Math.max(0, w / 2 - 14), my = Math.max(0, h / 2 - 14);
        drag.gx = clamp(drag.gx, -mx, mx);
        drag.gy = clamp(drag.gy, -my, my);
      }
      applyBody();
      resetDodge();
      animateDodge();
      DS.haptic(6);
      hideZone();
    }

    /* ── floating (pick-up) ────────────────────────────────────────── */
    // In hand the bar is centred on the pointer: --dx/--dy are the centre and
    // the floating rule translates by -50% of the bar's own size, so a live
    // change of shape grows/shrinks around the finger instead of jumping.
    function floatOn(e) {
      state.floating = true;
      state.previewEdge = state.edge;
      const r = nav.getBoundingClientRect();
      const cx = r.left + r.width / 2, cy = r.top + r.height / 2;
      // the grab point is where the *press* was, not where the threshold
      // firing move is: the bar catches up with the finger instead of keeping
      // the few pixels it took to start the drag as a permanent offset
      drag.gx = drag.sx - cx;
      drag.gy = drag.sy - cy;
      pos.w = nav.offsetWidth; pos.h = nav.offsetHeight;
      pos.x = cx - pos.w / 2; pos.y = cy - pos.h / 2;
      // freeze the start size as a length: the bar rests at `width:auto`, and
      // an auto → px change is not animatable, so a shape change in the same
      // task would jump instead of resizing
      nav.style.width = pos.w + "px";
      nav.style.height = pos.h + "px";
      setBox(cx, cy);
      nav.classList.add("is-floating");
      void nav.offsetWidth;
      moveHighlight(activeNow(), true);
      applyBody();
      DS.haptic([10, 20, 10]);
    }
    // the frame the gesture started in (cached: no style reads per move)
    function dragFrame() {
      if (drag && drag.vw) return { s: drag.ins, vw: drag.vw, vh: drag.vh };
      return { s: insets(), vw: viewport().w, vh: viewport().h };
    }
    // centre the bar on the pointer, with the grab offset it was picked up
    // with, kept inside the viewport
    function placeInHand(e) {
      const { s, vw, vh } = dragFrame();
      const hw = pos.w / 2, hh = pos.h / 2;
      const x = clamp(e.clientX - drag.gx, hw + 8 + s.l, Math.max(hw + 8 + s.l, vw - hw - 8 - s.r));
      const y = clamp(e.clientY - drag.gy, hh + 8 + s.t, Math.max(hh + 8 + s.t, vh - hh - 8 - s.b));
      setBox(x, y);
      pos.x = x - hw;
      pos.y = y - hh;
    }

    /* ── gestures ──────────────────────────────────────────────────── */
    function chooseEdge(x, y) {
      const { s, vw, vh } = dragFrame();
      const gaps = {
        top: y - s.t,
        bottom: vh - s.b - y,
        left: x - s.l,
        right: vw - s.r - x,
      };
      let nearest = Object.keys(gaps).sort((a, b) => gaps[a] - gaps[b])[0];
      // hysteresis: once an edge is the target, it takes a clear move past the
      // middle to pick another, or the page would flip at the boundary
      const keep = state.previewEdge || state.edge;
      if (keep && gaps[keep] != null && gaps[keep] - gaps[nearest] < 26) nearest = keep;
      return nearest;
    }

    function beginDrag(e) {
      drag.moved = true;
      cancelSnap();
      cancelShapeAnim();
      // The page's safe insets and viewport size cannot change during a
      // pointer gesture. Reading them per move meant a getComputedStyle on
      // every frame, which is the expensive part of carrying the bar.
      drag.ins = insets();
      drag.vw = viewport().w;
      drag.vh = viewport().h;
      state.dragging = true;
      // the page band/lane changes are part of the gesture; they must land in
      // one frame, not animate the whole page's padding for 0.4s, or every
      // drag across the midline is a second of 30fps layout
      document.documentElement.classList.add("dock-dragging");
      floatOn(e);
      nav.classList.add("is-dragging");
      try { nav.setPointerCapture(e.pointerId); } catch (_) {}
    }
    function dragMove(e) {
      const now = performance.now();
      const dt = now - drag.t;
      if (dt > 0) { drag.vx = (e.clientX - drag.x) / dt; drag.vy = (e.clientY - drag.y) / dt; }
      drag.x = e.clientX; drag.y = e.clientY; drag.t = now;
      placeInHand(e);
      const nextEdge = chooseEdge(e.clientX, e.clientY);
      if (nextEdge !== state.previewEdge) {
        shapeTo(nextEdge);
        placeInHand(e);
      }
    }

    nav.addEventListener("pointerdown", (e) => {
      if (e.button !== 0 || state.expanded) return;
      stopFollow();
      cancelSnap();
      drag = {
        id: e.pointerId, sx: e.clientX, sy: e.clientY,
        ox: e.clientX, oy: e.clientY, x: e.clientX, y: e.clientY,
        gx: 0, gy: 0,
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
      const edge = state.previewEdge || chooseEdge(e.clientX, e.clientY);
      drag = null;
      if (!moved) {
        state.dragging = false;
        document.documentElement.classList.remove("dock-dragging");
        nav.classList.remove("is-dragging");
        return;
      }
      nav.classList.remove("is-dragging");
      suppress = true;
      setTimeout(() => { suppress = false; }, 220);
      dropSnap(edge);
      DS.haptic([12, 24, 8]);
    });

    // Release: the bar already has the target shape, so the drop is a real
    // snap — the live bar travels from the hand to its exact slot, and nothing
    // else about it (size, tier, content) changes.
    function dropSnap(edge) {
      const from = nav.getBoundingClientRect();
      document.documentElement.classList.remove("dock-dragging");
      state.dragging = false;
      state.floating = false;
      state.previewEdge = null;
      state.edge = edge;
      cancelShapeAnim();
      nav.classList.remove("is-floating", "is-dragging");
      nav.style.removeProperty("--tilt");
      nav.dataset.edge = edge;
      P.set("edge", edge);
      reflect();
      // measure the settled docked bar, not the in-hand inline size
      nav.style.removeProperty("width");
      nav.style.removeProperty("height");
      fit();
      const w = nav.offsetWidth, h = nav.offsetHeight;
      state.barH = h;
      sizeCache[isVertical(edge)] = livePlan();
      const t = targetFor(edge, w, h);
      pos = { x: t.x, y: t.y, w, h };
      nav.classList.add("no-anim");
      setBox(t.x, t.y);
      void nav.offsetWidth;
      nav.classList.remove("no-anim");
      applyBody();
      resetDodge();
      animateDodge();
      queueSpy();
      if (DS.motionOff() || !from.width) { moveHighlight(activeNow(), true); layoutAlong(true); return; }
      snapAnim = nav.animate([
        { width: from.width + "px", height: from.height + "px", transform: `translate(${from.left}px, ${from.top}px)` },
        { width: w + "px", height: h + "px", transform: `translate(${t.x}px, ${t.y}px)` },
      ], { duration: 300, easing: M.soft, fill: "both" });
      snapAnim.onfinish = () => {
        try { snapAnim.cancel(); } catch (_) {}
        snapAnim = null;
        moveHighlight(activeNow(), true);
        layoutAlong(true);
      };
    }

    // A cancelled gesture (the OS took the touch — back-swipe, notification
    // shade, app switch) used to leave the bar stranded wherever the finger
    // was: wide, mid-page, no edge. Cancel means undo: put it back on the edge
    // it came from.
    function cancelDrag() {
      if (!drag) return;
      const moved = drag.moved;
      drag = null;
      nav.classList.remove("is-dragging");
      if (!moved) {
        state.dragging = false;
        document.documentElement.classList.remove("dock-dragging");
        queueSpy();
        return;
      }
      dropSnap(state.edge);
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
    // the dodge pass measures every visible carrier; running it on every
    // scroll event is the main cost of scrolling a wide page. Coalesce to
    // every other frame (the lane only moves a few px per scroll tick).
    let alongScrollT = 0;
    document.addEventListener("scroll", () => {
      if (performance.now() - alongScrollT < 28) return;
      alongScrollT = performance.now();
      queueAlong();
    }, { passive: true, capture: true });
    // a view that rebuilds itself on a frame (the carousel's slides/arrows)
    // replaces its nodes: re-collect the carriers and dodge the new ones
    let frameRaf = 0, frameTimer = 0;
    window.addEventListener("lrdl:frame", () => {
      if (state.dragging) return;
      // a card open/close is not a view rebuild either: the carriers do not
      // change, and re-scanning 81 of them on every lane pass was pure jank
      if (state.expanded || state.closing) {
        if (!alongRaf) alongRaf = requestAnimationFrame(() => layoutAlong(true));
        return;
      }
      if (frameRaf) return;
      frameRaf = requestAnimationFrame(() => { frameRaf = 0; refreshComponents(); layoutAlong(true); });
      // the media can rebuild one more frame later (its own rAF): catch that
      clearTimeout(frameTimer);
      frameTimer = setTimeout(() => { refreshComponents(); layoutAlong(true); }, 240);
    }, { passive: true });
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
      sizeCache[isVertical()] = livePlan();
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
    sizeCache[isVertical()] = livePlan();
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
      box: () => ({ x: pos.x, y: pos.y, w: pos.w, h: pos.h }),
      dodgeDebug: () => { const g = dodgeTarget(); return { g: g && { kind: g.kind, side: g.side, box: g.box }, carriers: componentEls.length, until: Math.round(dodgeUntil - performance.now()), snap: !!snapAnim, shape: !!shapeAnim, floating: state.floating, off: !dodgeOn(), arr: [...document.querySelectorAll('.carousel-nav')].map((a) => (componentEls.includes(a) ? 1 : 0) + ":" + Math.round(a.__insetX || 0)) }; },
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
