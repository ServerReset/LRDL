/* LRDL v9 - <lrdl-bar>: the floating bar. Top and bottom only.

   One panel, two homes:
   - under 1024px the bar IS the menu. Tapping Contents or Settings grows the
     very same glass surface out of the pill (width, height and corner radius
     are animated from the pill's rect to the panel's rect) and it shrinks back
     into the pill when it closes. No second popup, no cross-fade of cards.
   - from 1024px the panel slides in as a full-height sidebar on the LEFT and
     shoves the whole page (and the bar) over. No scrim, it stays open while
     you read and navigate.

   The panel has two panes: Contents (search, reading progress, read times,
   nested headings) and Settings (appearance, reading, accessibility, motion
   and feedback, merged). */

import { DS } from "./runtime.js";

const escBar = (v) => String(v ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const escRe = (v) => String(v).replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
const WPM = 220;
const WIDE = "(min-width: 1024px)";

const ICONS = {
  list: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8 6h13M8 12h13M8 18h13M3 6h.01M3 12h.01M3 18h.01"/></svg>',
  gear: '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .34 1.87l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.7 1.7 0 0 0-1.87-.34 1.7 1.7 0 0 0-1 1.55V21a2 2 0 1 1-4 0v-.09a1.7 1.7 0 0 0-1.11-1.55 1.7 1.7 0 0 0-1.87.34l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.7 1.7 0 0 0 .34-1.87 1.7 1.7 0 0 0-1.55-1H3a2 2 0 1 1 0-4h.09a1.7 1.7 0 0 0 1.55-1.11 1.7 1.7 0 0 0-.34-1.87l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.7 1.7 0 0 0 1.87.34h.08A1.7 1.7 0 0 0 10 3.09V3a2 2 0 1 1 4 0v.09a1.7 1.7 0 0 0 1 1.55 1.7 1.7 0 0 0 1.87-.34l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.7 1.7 0 0 0-.34 1.87v.08a1.7 1.7 0 0 0 1.55 1H21a2 2 0 1 1 0 4h-.09a1.7 1.7 0 0 0-1.55 1Z"/></svg>',
  close: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18"/></svg>',
  search: '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/></svg>',
  up: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 19V5M5 12l7-7 7 7"/></svg>',
};

const svg = (d) => `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${d}"/></svg>`;
ICONS.more = svg("M5 12h.01M12 12h.01M19 12h.01");
/* section glyphs: matched on the heading text, else the first letter */
const GLYPHS = [
  [/content|toc|index|outline/i, svg("M8 6h13M8 12h13M8 18h13M3 6h.01M3 12h.01M3 18h.01")],
  [/setting|prefer|option|config/i, svg("M4 6h10M18 6h2M4 12h2M10 12h10M4 18h12M20 18h0M14 4v4M8 10v4M16 16v4")],
  [/filter|search|find/i, svg("M3 5h18l-7 8v6l-4-2v-4z")],
  [/progress|status|track/i, svg("M4 12h16M4 12l4-4M4 12l4 4")],
  [/layout|grid|page/i, svg("M3 4h18v16H3zM3 10h18M9 10v10")],
  [/motion|anim|move/i, svg("M3 12c3-8 6-8 9 0s6 8 9 0")],
  [/palette|colou?r|theme|design|style/i, svg("M12 3a9 9 0 1 0 0 18c1.5 0 2-1 1.5-2s0-2 1.5-2h2a3 3 0 0 0 3-3c0-5-4-11-8-11Z")],
  [/start|intro|hello|welcome|home|overview|about/i, svg("M3 11 12 4l9 7v9h-6v-6H9v6H3z")],
  [/block|component|part|element|kit/i, svg("M4 4h7v7H4zM13 4h7v7h-7zM4 13h7v7H4zM13 13h7v7h-7z")],
  [/type|font|text|read|write|prose/i, svg("M5 7V5h14v2M12 5v14M9 19h6")],
  [/access|a11y|inclus/i, svg("M12 5a1.5 1.5 0 1 0 0 .01M5 9l7 1.5L19 9M12 10.5V16m0 0-3 5m3-5 3 5")],
  [/price|plan|cost|buy|pay/i, svg("M12 3v18M16 7.5C15 6 13.5 5.5 12 5.5c-2 0-3.5 1-3.5 2.5s1.5 2.2 3.5 2.7 3.5 1.2 3.5 2.8-1.500 2.500-3.500 2.500c-1.600 0-3.200-.6-4-2")],
  [/faq|help|question|support/i, svg("M9.5 9a2.5 2.5 0 1 1 3.500 2.300c-.700.400-1 1-1 1.700M12 17h.01M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18")],
  [/contact|mail|message|news/i, svg("M3 6h18v12H3zM3 7l9 6 9-6")],
  [/data|chart|stat|number|metric/i, svg("M4 20V10M10 20V4M16 20v-7M22 20H2")],
  [/code|dev|api|build/i, svg("m8 7-5 5 5 5M16 7l5 5-5 5")],
  [/team|people|author|who/i, svg("M16 20v-1.500a3.500 3.500 0 0 0-3.500-3.500h-3A3.500 3.500 0 0 0 6 18.500V20M11 11a3 3 0 1 0 0-6 3 3 0 0 0 0 6")],
];
const glyphFor = (label) => { for (const [re, g] of GLYPHS) if (re.test(label)) return g; return ""; };

const PALETTES = [
  ["device", "Device"], ["default", "Cream"], ["blueprint", "Blueprint"], ["newsprint", "Newsprint"], ["forest", "Forest"],
  ["terracotta", "Terracotta"], ["matcha", "Matcha"], ["studio", "Studio"], ["ink", "Ink"],
  ["rosepaper", "Rose"], ["midnight", "Midnight"],
];

class LrdlBar extends HTMLElement {
  connectedCallback() {
    if (this.__init) return;
    this.__init = true;
    this._mode = null; /* "contents" | "settings" | null */
    this._token = 0;
    this._mq = matchMedia(WIDE);
    this._build();
    this._place(this._savedEdge(), false);
    this._fit();
    document.fonts?.ready?.then(() => this._fit());

    this._onResize = () => { this._fit(); };
    addEventListener("resize", this._onResize, { passive: true });
    this._onScroll = () => {
      if (this._raf) return;
      this._raf = requestAnimationFrame(() => { this._raf = 0; this._updateActive(); });
    };
    addEventListener("scroll", this._onScroll, { passive: true });
    this._onMq = () => this._remount();
    this._mq.addEventListener?.("change", this._onMq);
    const main = document.querySelector("main") || document.body;
    this._obs = new MutationObserver((muts) => {
      if (muts.every((m) => this.contains(m.target))) return;
      const relevant = muts.some((m) => [...m.addedNodes, ...m.removedNodes].some((n) =>
        n.nodeType === 1 && (n.matches?.("section[id], article[id], [data-nav], h2[id], h3[id], h4[id]") || n.querySelector?.("section[id], article[id], [data-nav], h2[id], h3[id], h4[id]"))
      ));
      if (!relevant) return;
      clearTimeout(this._obsTimer);
      this._obsTimer = setTimeout(() => this.refresh(), 180);
    });
    this._obs.observe(main, { childList: true, subtree: true });
    this._onDocClick = (e) => {
      if (!this._mode || this._wide()) return; /* the sidebar stays put while you read */
      if (!this.contains(e.target)) this.close(false);
    };
    this._onKey = (e) => {
      if (e.key === "Escape" && this._mode) { e.preventDefault(); this.close(); }
    };
    document.addEventListener("click", this._onDocClick);
    document.addEventListener("keydown", this._onKey);
    this.refresh();
  }

  disconnectedCallback() {
    removeEventListener("resize", this._onResize);
    removeEventListener("scroll", this._onScroll);
    this._mq?.removeEventListener?.("change", this._onMq);
    document.removeEventListener("click", this._onDocClick);
    document.removeEventListener("keydown", this._onKey);
    this._obs?.disconnect();
    document.body.classList.remove("bar-card-open", "bar-side-open", "has-bar");
    this.__init = false;
  }

  _wide() { return this._mq.matches; }

  /* ── build ─────────────────────────────────────────────────────────── */
  _build() {
    const brand = this.getAttribute("brand") || "Site";
    const href = this.getAttribute("href") || "#top";
    const label = this.getAttribute("label") || "Site";
    const mark = this.getAttribute("mark") || brand.slice(0, 1);
    const pid = `bar-${this.id || "main"}-panel`;
    this._pid = pid;

    this.innerHTML = `
      <div class="bar" data-edge="bottom">
        <div class="bar-tray" data-bar-tray aria-live="polite" hidden></div>
        <nav class="bar-strip" aria-label="${escBar(label)}">
          <a class="bar-brand" href="${escBar(href)}">
            <span class="bar-mark" aria-hidden="true">${escBar(mark)}</span>
            <span class="bar-brand-text">${escBar(brand)}</span>
          </a>
          <div class="bar-links"></div>
          <div class="bar-subs" aria-label="In this section" hidden></div>
          <div class="bar-tools">
            <button class="bar-btn bar-more" type="button" data-bar-more hidden aria-label="More sections" title="More sections">${ICONS.more}<span class="bar-more-n"></span></button>
            <button class="bar-btn" type="button" data-bar-contents aria-expanded="false" aria-controls="${pid}" aria-label="Table of contents" title="Table of contents">${ICONS.list}</button>
            <button class="bar-btn" type="button" data-bar-settings aria-expanded="false" aria-controls="${pid}" aria-label="Settings and accessibility" title="Settings and accessibility">${ICONS.gear}</button>
          </div>
        </nav>
        <div class="bar-morph" hidden></div>
        <div class="bar-rainbow" aria-hidden="true"><i data-bar-rainbow></i></div>
      </div>
      <div class="bar-scrim" data-bar-scrim></div>
      <aside class="bar-sidebar" aria-label="${escBar(label)} menu" hidden></aside>
      <div class="bar-hold" hidden>${this._panelHtml(pid)}</div>`;

    this._bar = this.querySelector(".bar");
    this._tray = this.querySelector("[data-bar-tray]");
    this._strip = this.querySelector(".bar-strip");
    this._morph = this.querySelector(".bar-morph");
    this._side = this.querySelector(".bar-sidebar");
    this._hold = this.querySelector(".bar-hold");
    this._scrim = this.querySelector("[data-bar-scrim]");
    this._panel = this.querySelector(".bar-panel");
    this._contentsBtn = this.querySelector("[data-bar-contents]");
    this._settingsBtn = this.querySelector("[data-bar-settings]");

    this._contentsBtn.addEventListener("click", () => this._toggle("contents"));
    this._settingsBtn.addEventListener("click", () => this._toggle("settings"));
    this._scrim.addEventListener("click", () => this.close(false));
    this._panel.querySelector("[data-bar-close]").addEventListener("click", () => this.close());

    /* the two panes share one header */
    this._panel.querySelectorAll("[data-pane-tab]").forEach((t) => {
      t.addEventListener("click", () => { if (this._mode) this._switch(t.dataset.paneTab); });
      t.addEventListener("keydown", (e) => {
        if (e.key !== "ArrowLeft" && e.key !== "ArrowRight") return;
        e.preventDefault();
        const next = t.dataset.paneTab === "contents" ? "settings" : "contents";
        this._switch(next);
        this._panel.querySelector(`[data-pane-tab="${next}"]`).focus();
      });
    });

    /* settings: one delegated handler */
    this._panel.querySelector('[data-pane="settings"]').addEventListener("click", (e) => {
      const reset = e.target.closest("[data-bar-reset]");
      if (reset) { this._resetAll(); return; }
      const chip = e.target.closest("[data-chip]");
      if (!chip) return;
      const set = chip.closest("[data-set]")?.dataset.set;
      this._applySetting(set, chip.dataset.chip);
      DS.haptic?.(6);
      this._syncSettings();
    });

    /* contents: search + links */
    this._search = this._panel.querySelector(".bar-search-input");
    this._search.addEventListener("input", () => this._filter());
    this._search.addEventListener("keydown", (e) => {
      if (e.key === "ArrowDown") { e.preventDefault(); this._visibleLinks()[0]?.focus(); }
      else if (e.key === "Enter") { const a = this._visibleLinks()[0]; if (a) { e.preventDefault(); a.click(); } }
      else if (e.key === "Escape" && this._search.value) { e.stopPropagation(); this._search.value = ""; this._filter(); }
    });
    this._panel.querySelector("[data-bar-clear]").addEventListener("click", () => { this._search.value = ""; this._filter(); this._search.focus(); });
    this._list = this._panel.querySelector("[data-bar-outline]");
    this._list.addEventListener("keydown", (e) => {
      const links = this._visibleLinks();
      const i = links.indexOf(document.activeElement);
      if (i < 0) return;
      if (e.key === "ArrowDown") { e.preventDefault(); links[Math.min(i + 1, links.length - 1)].focus(); }
      else if (e.key === "ArrowUp") { e.preventDefault(); (i === 0 ? this._search : links[i - 1]).focus(); }
      else if (e.key === "Home") { e.preventDefault(); links[0].focus(); }
      else if (e.key === "End") { e.preventDefault(); links[links.length - 1].focus(); }
    });
    this._list.addEventListener("click", (e) => {
      if (!e.target.closest("a")) return;
      DS.haptic?.(8);
      if (!this._wide()) this.close(false);
    });
    this.querySelector("[data-bar-more]").addEventListener("click", () => this._toggle("contents"));
    this._panel.querySelector("[data-bar-top]").addEventListener("click", () => {
      scrollTo({ top: 0, behavior: DS.reduced() ? "auto" : "smooth" });
      if (!this._wide()) this.close(false);
    });
    this.querySelector(".bar-links").addEventListener("click", (e) => {
      const a = e.target.closest(".bar-link");
      if (a) { this._active = Number(a.dataset.i) || 0; this.querySelectorAll(".bar-link").forEach((x) => x.toggleAttribute("aria-current", x === a)); a.setAttribute("aria-current", "page"); this._moveIndicator(); }
      if (this._mode && !this._wide()) this.close(false);
    });
    /* Drag the bar strip to snap to top, bottom, left, or right */
    this._strip.addEventListener("pointerdown", (e) => {
      if (this._mode || e.button !== 0 || e.target.closest("a, button, input")) return;
      const sx = e.clientX, sy = e.clientY;
      let moved = false;
      const onMove = (ev) => {
        if (!moved && Math.hypot(ev.clientX - sx, ev.clientY - sy) > 10) {
          moved = true;
          this._bar.classList.add("is-dragging");
        }
        if (moved) {
          const dx = ev.clientX - sx, dy = ev.clientY - sy;
          this._bar.style.transform = `translate(${dx}px, ${dy}px)`;
        }
      };
      const onUp = (ev) => {
        window.removeEventListener("pointermove", onMove);
        window.removeEventListener("pointerup", onUp);
        if (!moved) return;
        this._bar.classList.remove("is-dragging");
        this._bar.style.transform = "";
        const dTop = ev.clientY;
        const dBot = innerHeight - ev.clientY;
        const dLeft = ev.clientX;
        const dRight = innerWidth - ev.clientX;
        const m = Math.min(dTop, dBot, dLeft, dRight);
        const next = m === dLeft ? "left" : m === dRight ? "right" : m === dBot ? "bottom" : "top";
        this._place(next, true);
        this._fit();
      };
      window.addEventListener("pointermove", onMove);
      window.addEventListener("pointerup", onUp);
    });

    this._syncSettings();
  }

  _chip(value, label, extra = "") {
    return `<button class="bar-chip" type="button" data-chip="${value}" aria-pressed="false"${extra}>${label}</button>`;
  }
  _group(label, set, chips, cls = "") {
    return `<div class="bar-set-group"><span class="bar-set-label" id="${this._pid}-${set}">${label}</span><div class="bar-set-chips ${cls}" data-set="${set}" role="group" aria-labelledby="${this._pid}-${set}">${chips}</div></div>`;
  }

  _panelHtml(pid) {
    this._pid = pid;
    const c = (set, items) => items.map(([v, l]) => this._chip(v, l)).join("");
    const swatches = PALETTES.map(([v, l]) =>
      `<button class="bar-chip bar-sw" type="button" data-chip="${v}" data-palette="${v}" aria-pressed="false"><span class="bar-sw-dots" aria-hidden="true"><i></i><i></i><i></i></span><span>${l}</span></button>`).join("");
    return `
      <div class="bar-panel" id="${pid}" role="region" aria-label="Menu" tabindex="-1">
        <div class="bar-panel-head">
          <div class="bar-tabs" role="tablist" aria-label="Menu section">
            <button class="bar-tab" type="button" role="tab" id="${pid}-tab-contents" data-pane-tab="contents" aria-selected="true" aria-controls="${pid}-pane-contents">${ICONS.list}<span>Contents</span></button>
            <button class="bar-tab" type="button" role="tab" id="${pid}-tab-settings" data-pane-tab="settings" aria-selected="false" tabindex="-1" aria-controls="${pid}-pane-settings">${ICONS.gear}<span>Settings</span></button>
          </div>
          <button class="bar-close" type="button" data-bar-close aria-label="Close menu">${ICONS.close}</button>
        </div>
        <div class="bar-panes">
          <div class="bar-pane" data-pane="contents" role="tabpanel" id="${pid}-pane-contents" aria-labelledby="${pid}-tab-contents">
            <div class="bar-read" aria-live="off">
              <div class="bar-read-row"><b data-read-total>–</b><span data-read-left></span><span class="bar-read-pct" data-read-pct>0%</span></div>
              <div class="bar-progress" role="progressbar" aria-label="Reading progress" aria-valuemin="0" aria-valuemax="100" aria-valuenow="0"><i></i></div>
            </div>
            <label class="bar-search">${ICONS.search}<span class="sr-only">Filter sections</span>
              <input class="bar-search-input" type="search" placeholder="Filter sections" autocomplete="off" enterkeyhint="go">
              <span class="bar-count" data-bar-count aria-live="polite"></span>
              <button class="bar-clear" type="button" data-bar-clear aria-label="Clear filter" hidden>${ICONS.close}</button>
            </label>
            <ul class="bar-list" data-bar-outline></ul>
            <p class="bar-empty" data-bar-empty hidden></p>
            <div class="bar-foot"><span class="bar-here" data-bar-here></span><button class="bar-top" type="button" data-bar-top>${ICONS.up}<span>Top</span></button></div>
          </div>
          <div class="bar-pane" data-pane="settings" role="tabpanel" id="${pid}-pane-settings" aria-labelledby="${pid}-tab-settings" hidden>
            <div class="bar-preview" aria-hidden="true">
              <b>Aa</b><span>The quick brown fox, <u>a link</u>, and a <mark>highlight</mark>.</span>
            </div>
            <div class="bar-set">
              <div class="bar-set-sec">Appearance</div>
              ${this._group("Theme", "theme", c("theme", [["auto", "Auto"], ["light", "Light"], ["dark", "Dark"]]))}
              ${this._group("Palette", "palette", swatches, "is-swatches")}
              ${this._group("Bar position", "edge", c("edge", [["top", "Top"], ["bottom", "Bottom"], ["left", "Left"], ["right", "Right"]]))}
              ${this._group("Paper grain", "grain", c("grain", [["off", "Off"], ["on", "On"]]))}
              <div class="bar-set-sec">Reading</div>
              ${this._group("Text size", "textSize", c("textSize", [["sm", "A−"], ["md", "A"], ["lg", "A+"], ["xl", "A++"]]))}
              ${this._group("Line spacing", "leading", c("leading", [["tight", "Tight"], ["normal", "Normal"], ["relaxed", "Relaxed"], ["loose", "Loose"]]))}
              ${this._group("Line length", "measure", c("measure", [["narrow", "Narrow"], ["normal", "Normal"], ["wide", "Wide"]]))}
              ${this._group("Typeface", "font", c("font", [["standard", "Standard"], ["plain", "Plain (Atkinson)"]]))}
              <div class="bar-set-sec">Accessibility</div>
              ${this._group("Contrast", "contrast", c("contrast", [["normal", "Default"], ["more", "High"]]))}
              ${this._group("Invert colours", "invert", c("invert", [["off", "Off"], ["on", "On"]]))}
              ${this._group("Links", "links", c("links", [["normal", "Normal"], ["underline", "Underlined"]]))}
              ${this._group("Focus ring", "focus", c("focus", [["normal", "Normal"], ["more", "Strong"]]))}
              <div class="bar-set-sec">Motion and feedback</div>
              ${this._group("Motion", "motion", c("motion", [["on", "Full"], ["gentle", "Gentle"], ["off", "Off"]]))}
              ${this._group("Haptics", "haptics", c("haptics", [["on", "On"], ["off", "Off"]]))}
              <div class="bar-set-foot">
                <button class="bar-reset" type="button" data-bar-reset>Reset everything</button>
                <p class="bar-note">Remembered in this browser. Under 1024px this menu grows out of the bar; on a wide screen it sits on the left and moves the page over.</p>
              </div>
            </div>
          </div>
        </div>
      </div>`;
  }

  /* ── settings ─────────────────────────────────────────────────────── */
  _applySetting(set, v) {
    const P = DS.prefs;
    if (set === "edge") { this._place(v, true); return; }
    if (set === "theme") { P.set("theme", v === "auto" ? null : v); if (v === "auto") delete document.documentElement.dataset.theme; return; }
    if (set === "palette") { P.set("palette", v === "default" ? null : v); return; }
    if (set === "motion") { P.set("motion", v === "on" ? null : v); return; }
    if (set === "haptics") { P.set("haptics", v === "off" ? "off" : null); return; }
    const off = { contrast: "normal", invert: "off", links: "normal", font: "standard", textSize: "md", leading: "normal", measure: "normal", focus: "normal", grain: "off" }[set];
    const on = { contrast: "more", invert: "on", links: "underline", font: "plain", focus: "more", grain: "on" }[set];
    P.set(set, v === off ? null : (on ?? v));
  }

  _resetAll() {
    DS.prefs.reset();
    document.documentElement.removeAttribute("data-theme");
    try { localStorage.removeItem("v9-bar-edge"); } catch { /* ignore */ }
    this._place(this._savedEdge(), false);
    this._syncSettings();
    DS.toast?.({ text: "Preferences reset", tone: "ok", ms: 1800 });
  }

  _syncSettings() {
    const p = DS.prefs.all();
    const current = {
      theme: p.theme || "auto",
      edge: this._bar?.dataset.edge || this._savedEdge(),
      motion: p.motion === "off" ? "off" : p.motion === "gentle" ? "gentle" : "on",
      contrast: p.contrast === "more" ? "more" : "normal",
      invert: p.invert === "on" ? "on" : "off",
      links: p.links === "underline" ? "underline" : "normal",
      font: p.font === "plain" ? "plain" : "standard",
      palette: p.palette || "default",
      textSize: p.textSize || "md",
      leading: p.leading || "normal",
      measure: p.measure || "normal",
      focus: p.focus === "more" ? "more" : "normal",
      grain: p.grain === "on" ? "on" : "off",
      haptics: p.haptics === "off" ? "off" : "on",
    };
    for (const [set, value] of Object.entries(current)) {
      this.querySelectorAll(`[data-set="${set}"] [data-chip]`).forEach((chip) => {
        chip.setAttribute("aria-pressed", String(chip.dataset.chip === value));
      });
    }
  }

  /* ── the section list ──────────────────────────────────────────────── */
  refresh() {
    if (!this._bar) return;
    const sections = [...document.querySelectorAll("main section[id], main article[id], main [data-nav]")]
      .filter((s) => !s.closest(".bar, .bar-panel, dialog") && s.id && !s.parentElement?.closest("main section[id], main article[id]"));
    const items = this.getAttribute("items");
    const wordsIn = (el) => (el?.textContent || "").trim().split(/\s+/).filter(Boolean).length;
    let entries;
    if (items) {
      entries = items.split(";").map((r) => r.split("|").map((x) => x.trim())).filter((r) => r[0])
        .map((e) => ({ label: e[0], href: e[1] || "#", subs: [], words: 0 }));
    } else {
      entries = sections.map((s) => {
        const own = s.querySelector("h1, h2, h3");
        const subs = [...s.querySelectorAll("h2[id], h3[id], h4[id]")]
          .filter((h) => h.id !== s.id && h !== own)
          .map((h) => ({ label: h.textContent.trim(), href: `#${h.id}`, depth: h.tagName === "H4" ? 2 : 1 }));
        return { label: s.dataset.nav || own?.textContent.trim() || s.id, href: `#${s.id}`, subs, words: wordsIn(s) };
      });
    }
    const sig = entries.map((e) => `${e.href}|${e.label}|${e.subs.map((x) => x.href + x.label).join(",")}`).join(";;");
    this._entries = entries;
    this._totalWords = entries.reduce((n, e) => n + e.words, 0) || wordsIn(document.querySelector("main"));
    if (sig === this._sig) return;
    this._sig = sig;

    const links = this.querySelector(".bar-links");
    if (links) {
      links.innerHTML = `<span class="bar-indicator" aria-hidden="true"></span>` + entries.map((e, i) => {
        const label = String(e.label || "");
        const short = (label.trim().slice(0, 1) || "•").toUpperCase();
        return `<a class="bar-link" href="${escBar(e.href)}" data-i="${i}" aria-label="${escBar(label)}" title="${escBar(label)}"><span class="bar-link-short" aria-hidden="true">${glyphFor(label) || escBar(short)}</span><span class="bar-link-label">${escBar(label)}</span></a>`;
      }).join("");
    }
    this._renderList();
    this._updateActive();
    this._fit();
  }

  _renderList(q = "") {
    if (!this._list) return;
    const re = q ? new RegExp(`(${escRe(escBar(q))})`, "gi") : null;
    const hi = (t) => (re ? escBar(t).replace(re, "<mark>$1</mark>") : escBar(t));
    const want = q.toLowerCase();
    let shown = 0;
    const rows = (this._entries || []).map((e, i) => {
      const selfHit = !want || String(e.label).toLowerCase().includes(want);
      const subs = e.subs.filter((s) => !want || selfHit || s.label.toLowerCase().includes(want));
      const subHit = want && e.subs.some((s) => s.label.toLowerCase().includes(want));
      if (!selfHit && !subHit) return "";
      shown++;
      const mins = e.words ? (e.words < 160 ? "<1m" : `${Math.round(e.words / WPM)}m`) : "";
      const subHtml = subs.map((s) => `<a class="bar-sub" data-depth="${s.depth}" href="${escBar(s.href)}">${hi(s.label)}</a>`).join("");
      return `<li style="--i:${shown}"><a href="${escBar(e.href)}" data-i="${i}"><span class="bar-n">${String(i + 1).padStart(2, "0")}</span><span class="bar-t">${hi(e.label)}</span>${mins ? `<span class="bar-m">${mins}</span>` : ""}</a>${subHtml}</li>`;
    }).join("");
    this._list.innerHTML = rows;
    const empty = this._panel.querySelector("[data-bar-empty]");
    empty.hidden = shown > 0 || !want;
    if (!empty.hidden) empty.textContent = `No sections match “${q}”.`;
    const count = this._panel.querySelector("[data-bar-count]");
    count.textContent = want ? `${shown}/${this._entries.length}` : "";
    this._panel.querySelector("[data-bar-clear]").hidden = !want;
    this._updateActive();
  }

  _filter() { this._renderList(this._search.value.trim()); }
  _visibleLinks() { return [...this._list.querySelectorAll("a")]; }

  _updateActive() {
    if (!this._entries?.length) return;
    const targets = this._entries.map((e) => (e.href.startsWith("#") && e.href.length > 1 ? document.getElementById(e.href.slice(1)) : null));
    let active = 0;
    const line = 120;
    targets.forEach((t, i) => { if (t && t.getBoundingClientRect().top <= line) active = i; });
    this.querySelectorAll(".bar-link").forEach((a) => {
      if (Number(a.dataset.i) === active) a.setAttribute("aria-current", "page"); else a.removeAttribute("aria-current");
    });
    this._list?.querySelectorAll("li > a:not(.bar-sub)").forEach((a) => {
      if (Number(a.dataset.i) === active) a.setAttribute("aria-current", "true"); else a.removeAttribute("aria-current");
    });
    /* reading progress */
    const max = Math.max(1, document.documentElement.scrollHeight - innerHeight);
    const pct = Math.max(0, Math.min(100, Math.round((scrollY / max) * 100)));
    const total = Math.max(1, Math.round(this._totalWords / WPM));
    const left = Math.max(0, Math.ceil(total * (1 - pct / 100)));
    const set = (sel, fn) => { const el = this._panel?.querySelector(sel); if (el) fn(el); };
    set("[data-read-total]", (el) => { el.textContent = this._totalWords ? `${total} min read` : "Contents"; });
    set("[data-read-left]", (el) => { el.textContent = this._totalWords ? (pct >= 99 ? "finished" : `${left} min left`) : ""; });
    set("[data-read-pct]", (el) => { el.textContent = `${pct}%`; });
    set(".bar-progress", (el) => { el.setAttribute("aria-valuenow", String(pct)); el.firstElementChild.style.width = `${pct}%`; });
    const rb = this.querySelector("[data-bar-rainbow]"); if (rb) rb.style.width = `${pct}%`;
    set("[data-bar-here]", (el) => { el.textContent = this._entries[active]?.label || ""; });
    const changed = this._active !== active;
    this._active = active;
    this._moveIndicator();
    if (changed || !this._subsDone) { this._subsDone = true; this._renderSubs(); }
  }

  _moveIndicator() {
    const links = this.querySelector(".bar-links");
    const ind = links?.querySelector(".bar-indicator");
    const cur = links?.querySelector(`.bar-link[data-i="${this._active || 0}"]`);
    if (!ind || !cur || cur.hidden || this._bar?.classList.contains("is-compact")) {
      if (ind) ind.style.opacity = "0";
      return;
    }
    ind.style.opacity = "1";
    ind.style.width = `${cur.offsetWidth}px`;
    ind.style.height = `${cur.offsetHeight}px`;
    ind.style.transform = `translate(${cur.offsetLeft}px, ${cur.offsetTop}px)`;
  }

  /* ── edge ──────────────────────────────────────────────────────────── */
  _savedEdge() {
    const saved = (() => { try { return localStorage.getItem("v9-bar-edge"); } catch { return null; } })();
    if (saved === "top" || saved === "bottom" || saved === "left" || saved === "right") return saved;
    return "bottom";
  }

  _place(edge, save) {
    const e = (edge === "bottom" || edge === "left" || edge === "right") ? edge : "top";
    if (this._bar) this._bar.dataset.edge = e;
    document.body.dataset.barEdge = e;
    document.body.classList.add("has-bar");
    if (save) { try { localStorage.setItem("v9-bar-edge", e); } catch { /* ignore */ } }
    this._syncSettings();
    requestAnimationFrame(() => this._measure());
  }

  _measure() {
    if (!this._strip) return;
    const h = this._bar.classList.contains("is-expanded") ? (this._pillH || 56) : this._bar.getBoundingClientRect().height;
    this._pillH = h;
    const r = this._bar.getBoundingClientRect();
    document.documentElement.style.setProperty("--bar-h", `${Math.round(h)}px`);
    document.documentElement.style.setProperty("--bar-w", `${Math.round(r.width)}px`);
  }

  /* ── fit: labels -> icons -> fewer icons; the brand text goes last ── */
  _fit() {
    if (!this._bar || this._bar.classList.contains("is-expanded")) return;
    const bar = this._bar;
    const strip = this._strip;
    bar.classList.remove("is-mid", "is-compact", "is-icons", "is-nosubs");
    const links = [...bar.querySelectorAll(".bar-link")];
    links.forEach((l) => { l.hidden = false; });
    const more = bar.querySelector("[data-bar-more]");
    if (more) more.hidden = true;
    const edge = bar.dataset.edge || "bottom";
    if (edge === "left" || edge === "right") {
      this._measure();
      this._moveIndicator();
      return;
    }
    const beside = this._wide() && !!this._mode;
    const max = innerWidth - 20 - (beside ? this._sideW() : 0);
    const fits = () => strip.scrollWidth <= strip.clientWidth + 1 && strip.scrollWidth <= max;
    /* 1. words+icons -> icons only (keep subheadings if they fit) */
    if (!fits()) bar.classList.add("is-icons");
    /* 2. drop subheadings */
    if (!fits()) bar.classList.add("is-nosubs");
    /* 3. drop all section headings -> clean bar with brand + contents + settings */
    if (!fits()) bar.classList.add("is-compact");
    /* 4. very small displays -> drop brand text, keep brand icon only */
    if (!fits() || innerWidth <= 360) bar.classList.add("is-mid");
    this._measure();
    this._moveIndicator();
  }

  _renderSubs() {
    const box = this.querySelector(".bar-subs");
    if (!box) return;
    const subs = this._entries?.[this._active || 0]?.subs || [];
    const key = subs.map((x) => x.href).join("|") + "@" + (this._active || 0);
    if (box.__key === key) return;
    box.__key = key;
    box.hidden = !subs.length;
    box.innerHTML = subs.slice(0, 5).map((x) => `<a class="bar-subl" href="${escBar(x.href)}" title="${escBar(x.label)}">${escBar(x.label)}</a>`).join("");
    this._fit();
  }

  /* ── unified pop-up tray: toasts, cookies & notices grow out of the bar ── */
  _syncTray() {
    if (!this._tray || !this._bar) return;
    const has = this._tray.children.length > 0;
    this._tray.hidden = !has;
    this._bar.classList.toggle("has-tray", has);
    requestAnimationFrame(() => this._measure());
  }

  showToast(input, ms = 3600) {
    if (!this._tray) return null;
    const o = typeof input === "string" ? { text: input } : (input || {});
    const live = [...this._tray.querySelectorAll(".bar-toast")];
    if (live.length >= 3) live[0].remove();
    const el = document.createElement("div");
    el.className = "bar-toast";
    if (o.tone) el.dataset.tone = o.tone;
    el.setAttribute("role", o.tone === "err" ? "alert" : "status");
    const msg = document.createElement("span");
    msg.className = "bar-toast-msg";
    msg.textContent = o.text || "";
    el.appendChild(msg);
    const close = () => {
      if (!el.isConnected) return;
      el.classList.add("is-leaving");
      setTimeout(() => { el.remove(); this._syncTray(); }, DS.reduced() ? 0 : 180);
    };
    if (o.action && typeof o.onAction === "function") {
      const act = document.createElement("button");
      act.type = "button";
      act.className = "bar-toast-act";
      act.textContent = o.action;
      act.addEventListener("click", (e) => { e.stopPropagation(); o.onAction(); close(); });
      el.appendChild(act);
    }
    const x = document.createElement("button");
    x.type = "button";
    x.className = "bar-toast-x";
    x.setAttribute("aria-label", "Dismiss");
    x.textContent = "×";
    x.addEventListener("click", (e) => { e.stopPropagation(); close(); });
    el.appendChild(x);
    this._tray.appendChild(el);
    this._syncTray();
    const life = o.ms ?? ms;
    let timer = life > 0 ? setTimeout(close, life) : null;
    el.addEventListener("pointerenter", () => { if (timer) { clearTimeout(timer); timer = null; } });
    el.addEventListener("pointerleave", () => { if (life > 0 && !timer) timer = setTimeout(close, 1800); });
    el.addEventListener("focusin", () => { if (timer) { clearTimeout(timer); timer = null; } });
    el.addEventListener("focusout", () => { if (life > 0 && !timer) timer = setTimeout(close, 1800); });
    return el;
  }

  showNotice(opts = {}) {
    if (!this._tray) return null;
    const id = opts.id ? String(opts.id) : "";
    if (id) this._tray.querySelector(`[data-notice-id="${CSS.escape(id)}"]`)?.remove();
    const el = document.createElement("div");
    el.className = "bar-notice";
    el.setAttribute("role", "region");
    el.setAttribute("aria-label", opts.title || "Notice");
    if (id) el.dataset.noticeId = id;
    const copy = document.createElement("div");
    copy.className = "bar-notice-copy";
    if (opts.title) { const b = document.createElement("b"); b.textContent = opts.title; copy.appendChild(b); }
    if (opts.text) { const p = document.createElement("p"); p.textContent = opts.text; copy.appendChild(p); }
    el.appendChild(copy);
    const acts = document.createElement("div");
    acts.className = "bar-notice-acts";
    const close = () => {
      if (!el.isConnected) return;
      el.classList.add("is-leaving");
      setTimeout(() => { el.remove(); this._syncTray(); }, DS.reduced() ? 0 : 180);
    };
    const buttons = Array.isArray(opts.actions) && opts.actions.length
      ? opts.actions
      : [{ label: opts.accept || "Accept", primary: true, onClick: opts.onAccept }, { label: opts.reject || "Decline", onClick: opts.onReject }];
    buttons.forEach((btn) => {
      const b = document.createElement("button");
      b.type = "button";
      b.className = `bar-notice-btn${btn.primary ? " is-primary" : ""}`;
      b.textContent = btn.label || "OK";
      b.addEventListener("click", () => { btn.onClick?.(); close(); });
      acts.appendChild(b);
    });
    el.appendChild(acts);
    this._tray.prepend(el);
    this._syncTray();
    return el;
  }

  clearTray() {
    if (!this._tray) return;
    this._tray.innerHTML = "";
    this._syncTray();
  }

  _sideW() { return parseFloat(getComputedStyle(document.documentElement).getPropertyValue("--sidebar-w")) || 360; }

  /* ── open / close / switch ─────────────────────────────────────────── */
  _toggle(mode) {
    if (this._mode === mode) { this.close(); return; }
    if (this._mode) { this._switch(mode); return; }
    this._open(mode);
  }

  _setPane(mode) {
    this._panel.querySelectorAll("[data-pane-tab]").forEach((t) => {
      const on = t.dataset.paneTab === mode;
      t.setAttribute("aria-selected", String(on));
      t.tabIndex = on ? 0 : -1;
    });
    this._panel.querySelectorAll("[data-pane]").forEach((p) => { p.hidden = p.dataset.pane !== mode; });
    this._contentsBtn.setAttribute("aria-expanded", String(mode === "contents"));
    this._settingsBtn.setAttribute("aria-expanded", String(mode === "settings"));
    this._panel.setAttribute("aria-label", mode === "contents" ? "Table of contents" : "Settings and accessibility");
    if (mode === "contents") this._updateActive();
  }

  _switch(mode) {
    if (!this._mode || this._mode === mode) return;
    const token = ++this._token;
    const animate = !this._wide() && !DS.reduced();
    const box = this._bar;
    const h0 = animate ? box.getBoundingClientRect().height : 0;
    this._mode = mode;
    this._setPane(mode);
    if (!animate) return;
    const h1 = box.getBoundingClientRect().height;
    if (Math.abs(h1 - h0) < 2) return;
    box.style.height = `${h0}px`;
    box.style.overflow = "hidden";
    void box.offsetHeight;
    box.style.transition = "height 0.34s var(--bar-spring, var(--ease))";
    box.style.height = `${h1}px`;
    const done = () => { if (token !== this._token) return; box.style.height = ""; box.style.overflow = ""; box.style.transition = ""; };
    setTimeout(done, 380);
  }

  _open(mode) {
    const token = ++this._token;
    const wide = this._wide();
    this._mode = mode;
    this._opener = mode === "contents" ? this._contentsBtn : this._settingsBtn;
    document.body.classList.add("bar-card-open");
    this._setPane(mode);

    if (wide) {
      this._side.hidden = false;
      this._side.appendChild(this._panel);
      void this._side.offsetWidth;
      this._side.classList.add("is-open");
      document.body.classList.add("bar-side-open");
      this._fit();
      this._focusPanel();
      return;
    }

    /* small screens: the bar itself becomes the panel */
    const bar = this._bar;
    const first = bar.getBoundingClientRect();
    this._morph.hidden = false;
    this._morph.appendChild(this._panel);
    bar.classList.add("is-expanded");
    this._scrim.classList.add("is-open");
    this._release = DS.trapFocus(bar, () => this.close());
    if (DS.reduced()) { this._measure(); return; }
    const last = bar.getBoundingClientRect();
    const r0 = Math.round(first.height / 2);
    bar.style.cssText = `width:${first.width}px;height:${first.height}px;border-radius:${r0}px;overflow:hidden;transition:none`;
    this._morph.style.opacity = "0";
    this._morph.style.transform = `translateY(${bar.dataset.edge === "top" ? -6 : 6}px)`;
    void bar.offsetHeight;
    bar.style.transition = "width .44s var(--bar-spring), height .44s var(--bar-spring), border-radius .4s var(--ease), box-shadow .3s var(--ease), background .25s var(--ease)";
    bar.style.width = `${last.width}px`;
    bar.style.height = `${last.height}px`;
    bar.style.borderRadius = "var(--r5)";
    this._morph.style.transition = "opacity .24s var(--ease) .1s, transform .34s var(--ease-out-expo) .08s";
    this._morph.style.opacity = "1";
    this._morph.style.transform = "none";
    setTimeout(() => {
      if (token !== this._token) return;
      bar.style.cssText = "";
      this._morph.style.cssText = "";
      this._measure();
    }, 480);
  }

  close(returnFocus = true) {
    if (!this._mode) return;
    const token = ++this._token;
    const opener = this._opener || (this._mode === "contents" ? this._contentsBtn : this._settingsBtn);
    this._opener = null;
    const wide = this._wide();
    this._mode = null;
    this._contentsBtn.setAttribute("aria-expanded", "false");
    this._settingsBtn.setAttribute("aria-expanded", "false");
    document.body.classList.remove("bar-card-open");
    this._scrim.classList.remove("is-open");
    this._release?.(false);
    this._release = null;

    const finish = () => {
      if (token !== this._token) return;
      this._bar.classList.remove("is-expanded");
      this._bar.style.cssText = "";
      this._morph.style.cssText = "";
      this._morph.hidden = true;
      this._hold.appendChild(this._panel);
      if (returnFocus && opener) opener.focus();
      this._strip.classList.add("is-back");
      setTimeout(() => this._strip.classList.remove("is-back"), 320);
      this._fit();
    };

    if (wide || !this._bar.classList.contains("is-expanded")) {
      document.body.classList.remove("bar-side-open");
      this._side.classList.remove("is-open");
      setTimeout(() => {
        if (token !== this._token) return;
        this._side.hidden = true;
        this._hold.appendChild(this._panel);
        this._fit();
      }, 420);
      this._fit();
    } else if (DS.reduced()) {
      finish();
    } else {
      const bar = this._bar;
      const first = bar.getBoundingClientRect();
      /* measure the pill without painting: collapse, read, re-expand */
      bar.classList.remove("is-expanded");
      this._morph.hidden = true;
      bar.style.cssText = "";
      this._fit();
      const last = bar.getBoundingClientRect();
      bar.classList.add("is-expanded");
      this._morph.hidden = false;
      bar.style.cssText = `width:${first.width}px;height:${first.height}px;border-radius:var(--r5);overflow:hidden;transition:none`;
      void bar.offsetHeight;
      bar.style.transition = "width .38s var(--bar-spring), height .38s var(--bar-spring), border-radius .34s var(--ease)";
      bar.style.width = `${last.width}px`;
      bar.style.height = `${last.height}px`;
      bar.style.borderRadius = `${Math.round(last.height / 2)}px`;
      this._morph.style.transition = "opacity .14s var(--ease)";
      this._morph.style.opacity = "0";
      setTimeout(finish, 420);
    }
    if (returnFocus && opener && !this._bar.classList.contains("is-expanded")) opener.focus();
    else if (returnFocus && opener && wide) opener.focus();
  }

  /* the viewport crossed 1024px while the panel was open: rehome it */
  _remount() {
    if (!this._mode) { this._fit(); return; }
    const mode = this._mode;
    this._token++;
    this._release?.(false);
    this._release = null;
    this._bar.classList.remove("is-expanded");
    this._bar.style.cssText = "";
    this._morph.style.cssText = "";
    this._morph.hidden = true;
    this._scrim.classList.remove("is-open");
    this._side.classList.remove("is-open");
    this._side.hidden = true;
    document.body.classList.remove("bar-side-open", "bar-card-open");
    this._hold.appendChild(this._panel);
    this._mode = null;
    this._fit();
    this._open(mode);
  }

  _focusPanel() {
    const t = this._panel.querySelector(`[data-pane-tab="${this._mode}"]`);
    setTimeout(() => (this._mode === "contents" ? this._search : t)?.focus({ preventScroll: true }), 60);
  }

  openContents() { if (this._mode !== "contents") this._toggle("contents"); }
  openSettings() { if (this._mode !== "settings") this._toggle("settings"); }
}

if (!customElements.get("lrdl-bar")) customElements.define("lrdl-bar", LrdlBar);
