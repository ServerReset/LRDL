/* LRDL v9 - <lrdl-bar>: the floating bar. Top, bottom, left or right (bottom-centric by default).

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
const WIDE = "(min-width: 720px)";
const BAR_VERSION = "10.32.0";
window.LRDL_VERSION = BAR_VERSION;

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
  [/\bheroes\b/i, svg("M12 2l3 6.5L22 9.5l-5 4.8 1.2 6.7L12 17.8 5.8 21 7 14.3 2 9.5l7-1Z")],
  [/\bcatalog\b/i, svg("M4 4h4v4H4zM10 4h4v4h-4zM16 4h4v4h-4zM4 10h4v4H4zM10 10h4v4h-4zM16 10h4v4h-4zM4 16h4v4H4zM10 16h4v4h-4zM16 16h4v4h-4z")],
  [/\bwork\b|portfolio|projects?/i, svg("M4 6a2 2 0 0 1 2-2h5l2 2h5a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V6Z")],
  [/\barcade\b/i, svg("M6 4h12v4a6 6 0 0 1-12 0V4ZM6 6H4a2 2 0 0 0 0 4h2m12-4h2a2 2 0 0 1 0 4h-2M12 14v4m-4 2h8")],
  [/\bhome\b|house|\bev\b/i, svg("M3 10.5 12 3l9 7.5V20a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1v-9.5Z")],
  [/identity|passkey|sso/i, svg("M12 2l7 4v6c0 5-3.5 8.5-7 10-3.5-1.5-7-5-7-10V6l7-4Zm-2 10 1.5 1.5L15 10")],
  [/\bhub\b|services?/i, svg("M12 3a3 3 0 1 0 0 6 3 3 0 0 0 0-6ZM5 15a3 3 0 1 0 0 6 3 3 0 0 0 0-6Zm14 0a3 3 0 1 0 0 6 3 3 0 0 0 0-6ZM9.5 8.5 6.5 15m8-6.5 3 6.5M8 18h8")],
  [/\bmore\b|links/i, svg("M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71")],
  [/\bclose\b|outro|bye/i, svg("M5 12h14m-6-6 6 6-6 6")],
  [/flair|spark|shine|star|energy|bold/i, svg("M12 2l2.4 6.6L21 11l-6.6 2.4L12 20l-2.4-6.6L3 11l6.6-2.4Z")],
  [/slider|range|dial|knob|tune|adjust/i, svg("M4 7h10m4 0h2M16 5v4M4 17h4m4 0h8M10 15v4M4 12h16")],
  [/\bflows?\b|checkout|pay|commerce|book/i, svg("M6 2 3 6v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V6l-3-4ZM3 6h18M16 10a4 4 0 0 1-8 0")],
  [/workflow|pipe|ops|branch|step/i, svg("M6 5a2 2 0 1 0 0 4 2 2 0 0 0 0-4Zm12 0a2 2 0 1 0 0 4 2 2 0 0 0 0-4Zm-6 10a2 2 0 1 0 0 4 2 2 0 0 0 0-4ZM6 9v2a3 3 0 0 0 3 3h6a3 3 0 0 0 3-3V9M12 14v1")],
  [/game\s*kit|party/i, svg("M6 12h4m-2-2v4m7-2h.01M17 10h.01M5 7h14a3 3 0 0 1 3 3v4a3 3 0 0 1-3 3h-2.5l-2-2h-5l-2 2H5a3 3 0 0 1-3-3v-4a3 3 0 0 1 3-3Z")],
  [/fun\s*lab|\blab\b|play|exper|toy|game|confetti/i, svg("M9 3h6M10 3v6l-5 9a2 2 0 0 0 1.7 3h10.6a2 2 0 0 0 1.7-3l-5-9V3M8.5 15h7")],
  [/extra\s*kit|bonus|addon|plus/i, svg("M12 3l9 9-9 9-9-9 9-9ZM12 8v8M8 12h8")],
  [/struct|tabs?|fold|accordion/i, svg("M4 5h16v4H4zM4 11h7v8H4zM13 11h7v8h-7z")],
  [/layer|arch|system|stack|schema/i, svg("M12 3l9 5-9 5-9-5 9-5ZM3 12l9 5 9-5M3 16l9 5 9-5")],
  [/pattern|template|recipe|blueprint/i, svg("M4 4h6v6H4zM14 4h6v6h-6zM4 14h6v6H4zM14 17h6m-3-3v6")],
  [/\b3d\b|model|mesh|cube|geometry|scene|webgl/i, svg("M12 3 4 7.5v9L12 21l8-4.5v-9L12 3ZM12 12l8-4.5M12 12v9M12 12 4 7.5")],
  [/\bpdf\b|doc(ument)?|paper|spec|slide|markdown/i, svg("M14 3H6a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V9l-6-6ZM14 3v6h6M8 13h8M8 17h5")],
  [/media|audio|video|image|photo|sound|music|gallery|\bsvg\b/i, svg("M4 6a2 2 0 0 1 2-2h12a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V6ZM10 9l5 3-5 3V9Z")],
  [/workbench|\btool|\blab|sandbox|playground|util/i, svg("M3 8h18v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8ZM8 8V6a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2M3 13h18M12 11v4")],
  [/\bgeo\b|\bmap|location|globe/i, svg("M12 21s-6-5.3-6-10a6 6 0 1 1 12 0c0 4.7-6 10-6 10ZM12 11a2 2 0 1 0 0-.01")],
  [/content|\btoc\b|index|outline/i, svg("M8 6h13M8 12h13M8 18h13M3 6h.01M3 12h.01M3 18h.01")],
  [/setting|prefer|option|config/i, svg("M4 6h10M18 6h2M14 4v4M4 12h2M10 12h10M8 10v4M4 18h8M16 18h4M12 16v4")],
  [/progress|status|track/i, svg("M4 16l5-5 4 4 7-7M15 8h5v5")],
  [/layout|grid|page/i, svg("M3 4h18v16H3zM3 10h18M9 10v10")],
  [/motion|anim|move/i, svg("M3 12c3-8 6-8 9 0s6 8 9 0")],
  [/palette|colou?r|theme|design|style/i, svg("M12 3a9 9 0 1 0 0 18c1.5 0 2-1 1.5-2s0-2 1.5-2h2a3 3 0 0 0 3-3c0-5-4-11-8-11ZM7.5 10.5h.01M9.5 7h.01M13.5 6.5h.01M16.5 9.5h.01")],
  [/start|intro|hello|welcome|overview|about/i, svg("M12 22a10 10 0 1 0 0-20 10 10 0 0 0 0 20ZM16.2 7.8l-2.1 6.3-6.3 2.1 2.1-6.3z")],
  [/block|component|\bpart|element|\bkit\b/i, svg("M4 4h7v7H4zM13 4h7v7h-7zM4 13h7v7H4zM13 13h7v7h-7z")],
  [/type|font|text|\bread\b|write|prose/i, svg("M5 7V5h14v2M12 5v14M9 19h6")],
  [/access|a11y|inclus/i, svg("M12 4a1.5 1.5 0 1 0 0 3 1.5 1.5 0 0 0 0-3ZM5 9l7 1.5L19 9M12 10.5V16m0 0-3 5m3-5 3 5")],
  [/price|\bplan|cost|buy|pay/i, svg("M12 3v18M16 7.5C15 6 13.5 5.5 12 5.5c-2 0-3.5 1-3.5 2.5s1.5 2.2 3.5 2.7 3.5 1.2 3.5 2.8-1.5 2.5-3.5 2.5c-1.6 0-3.2-.6-4-2")],
  [/faq|help|question|support/i, svg("M9.5 9a2.5 2.5 0 1 1 3.5 2.3c-.7.4-1 1-1 1.7M12 17h.01M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18Z")],
  [/contact|mail|message|news/i, svg("M3 6h18v12H3zM3 7l9 6 9-6")],
  [/data|chart|\bstat|number|metric/i, svg("M6 20v-7M12 20V5M18 20v-10M3 20h18")],
  [/code|\bdev\b|\bapi\b|build|script/i, svg("m8 7-5 5 5 5M16 7l5 5-5 5")],
  [/team|people|author|\bwho\b/i, svg("M16 20v-1.5a3.5 3.5 0 0 0-3.5-3.5h-3A3.5 3.5 0 0 0 6 18.5V20M11 11a3 3 0 1 0 0-6 3 3 0 0 0 0 6Z")],
  [/form|input|field|button|control|select/i, svg("M4 7h16M4 12h10M4 17h6M16 15l2 2 4-4")],
  [/\bbar\b|nav|menu|\btab|dock|rail|overlay/i, svg("M3 16h18v4H3zM6 12h12M8 8h8")],
  [/card|box|surface|panel|modal|dialog|popup/i, svg("M4 5h16a1 1 0 0 1 1 1v12a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V6a1 1 0 0 1 1-1ZM3 10h18")],
  [/list|table|grid|feed|row|log|history/i, svg("M4 6h16M4 10h16M4 14h16M4 18h16M9 6v12")],
  [/toast|alert|notice|warn|notif|banner|cookie/i, svg("M12 3a6 6 0 0 0-6 6v4l-2 3h16l-2-3V9a6 6 0 0 0-6-6ZM10 19a2 2 0 0 0 4 0")],
  [/feedback|review|rat(e|ing)|star|like|score/i, svg("m12 3 2.8 5.7 6.2.9-4.5 4.4 1.1 6.2L12 17.3 6.4 20.2l1.1-6.2L3 9.6l6.2-.9Z")],
  [/calendar|event|schedule|time|date|clock|roadmap/i, svg("M4 6h16v14H4zM8 3v4M16 3v4M4 10h16")],
  [/file|upload|download|archive|zip|export|import|save/i, svg("M12 3v12m0 0-4-4m4 4 4-4M4 17v2a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-2")],
  [/search|find|filter|explore|lookup/i, svg("M11 4a7 7 0 1 0 0 14 7 7 0 0 0 0-14Zm5 12 4 4")],
  [/security|auth|login|lock|privacy|safe|trust/i, svg("M6 11h12v9H6zM8 11V8a4 4 0 0 1 8 0v3")],
  [/shortcut|key|command|cmd|palette/i, svg("M5 8h14a2 2 0 0 1 2 2v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-6a2 2 0 0 1 2-2Zm2 4h.01M11 12h.01M15 12h.01M8 15h8")],
  [/badge|chip|tag|pill|token/i, svg("M12 3H5a2 2 0 0 0-2 2v7l9 9 9-9-9-9ZM7.5 7.5h.01")],
  [/\bicon|glyph|avatar|emoji|stamp/i, svg("M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18Zm-3 7h.01M15 10h.01M8.5 14.5a4 4 0 0 0 7 0")],
  [/hero|header|footer|top|end|sample|demo|example|showcase/i, svg("M4 5h16v5H4zM4 13h7v6H4zM13 13h7v6h-7z")],
];
const FALLBACK_GLYPH = svg("M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18Zm0 6a3 3 0 1 0 0 6 3 3 0 0 0 0-6Z");
const glyphFor = (label) => { for (const [re, g] of GLYPHS) if (re.test(label)) return g; return FALLBACK_GLYPH; };
DS.glyphFor = glyphFor;
window.LRDL_GLYPH = glyphFor;

const PALETTES = [
  ["device", "Device"],
  ["default", "Cream Pop"],
  ["arcade", "Arcade"],
  ["citrus", "Citrus"],
  ["reef", "Reef"],
  ["candy", "Candy"],
];

class LrdlBar extends HTMLElement {
  connectedCallback() {
    if (this.__init) return;
    this.__init = true;
    this._mode = null; /* "contents" | "settings" | null */
    this._token = 0;
    this._mq = matchMedia(WIDE);
    this._build();
    this._animateBarSize(() => { this._place(this._savedEdge(), false); this._fit(); }, { duration: 340 });
    this._fit();
    document.fonts?.ready?.then(() => { if (this.isConnected) this._animateBarSize(() => this._fit(), { duration: 280 }); });

    this._onSideChange = () => { if (this.isConnected) this._animateBarSize(() => this._fit(), { duration: 320 }); };
    document.addEventListener("lrdl:side-change", this._onSideChange);
    this._onResize = () => {
      if (this._resizeRaf) return;
      this._resizeRaf = requestAnimationFrame(() => {
        this._resizeRaf = 0;
        if (!this.isConnected) return;
        this._animateBarSize(() => this._fit(), { duration: 240 });
        this._updateProgress();
      });
    };
    addEventListener("resize", this._onResize, { passive: true });
    this._onVV = () => {
      if (this._vvRaf) return;
      this._vvRaf = requestAnimationFrame(() => {
        this._vvRaf = 0;
        const vv = window.visualViewport;
        if (!vv || !this.isConnected) return;
        if (vv.scale > 1.02) return;
        const top = Math.max(0, Math.round(vv.offsetTop));
        const h = Math.round(vv.height);
        const bottom = Math.max(0, Math.round(window.innerHeight - (vv.offsetTop + vv.height)));
        const root = document.documentElement.style;
        let resized = false;
        if (top !== this._lastVvTop) { this._lastVvTop = top; root.setProperty("--vv-top", `${top}px`); }
        if (bottom !== this._lastVvBottom) { this._lastVvBottom = bottom; root.setProperty("--vv-bottom", `${bottom}px`); }
        if (h !== this._lastVvH) { this._lastVvH = h; root.setProperty("--vv-h", `${h}px`); resized = true; }
        if (resized) this._animateBarSize(() => this._fit(), { duration: 260 });
      });
    };
    window.visualViewport?.addEventListener("resize", this._onVV, { passive: true });
    window.visualViewport?.addEventListener("scroll", this._onVV, { passive: true });
    this._onVV();
    this._onScroll = () => {
      if (this._raf) return;
      this._raf = requestAnimationFrame(() => { this._raf = 0; this._updateActive(); });
    };
    addEventListener("scroll", this._onScroll, { passive: true });
    this._onMq = () => this._remount();
    this._mq.addEventListener?.("change", this._onMq);
    if (typeof ResizeObserver === "function") {
      this._ro = new ResizeObserver(() => this._onResize());
      this._ro.observe(document.documentElement);
    }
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
    this._onTrackTrigger = (e) => {
      const t = e.target?.closest?.("button, [role='button'], a.btn, [data-modal-open], [data-drawer-open], [data-toast-msg]");
      if (t && !this.contains(t)) this._lastTrigger = { el: t, ts: performance.now() };
    };
    document.addEventListener("click", this._onTrackTrigger, true);
    document.addEventListener("click", this._onDocClick);
    document.addEventListener("keydown", this._onKey);
    this.refresh();
  }

  disconnectedCallback() {
    cancelAnimationFrame(this._vvRaf);
    window.visualViewport?.removeEventListener("resize", this._onVV);
    window.visualViewport?.removeEventListener("scroll", this._onVV);
    this._ro?.disconnect();
    removeEventListener("resize", this._onResize);
    removeEventListener("scroll", this._onScroll);
    this._mq?.removeEventListener?.("change", this._onMq);
    document.removeEventListener("click", this._onTrackTrigger, true);
    document.removeEventListener("click", this._onDocClick);
    document.removeEventListener("keydown", this._onKey);
    this._obs?.disconnect();
    clearTimeout(this._dragSettleTimer);
    document.body.classList.remove("bar-card-open", "bar-side-open", "bar-is-dragging", "has-bar");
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

    if (!document.getElementById("lrdl-liquid-glass-svg")) {
      const svgNS = "http://www.w3.org/2000/svg";
      const wrap = document.createElement("div");
      wrap.setAttribute("aria-hidden", "true");
      wrap.innerHTML = `<svg id="lrdl-liquid-glass-svg" xmlns="${svgNS}" style="position:fixed;width:0;height:0;overflow:hidden;pointer-events:none" aria-hidden="true">
        <defs>
          <filter id="lrdl-refract-bar" x="-4%" y="-4%" width="108%" height="108%" color-interpolation-filters="sRGB">
            <feTurbulence type="fractalNoise" baseFrequency="0.012 0.018" numOctaves="1" seed="7" result="noise"/>
            <feGaussianBlur in="noise" stdDeviation="1.6" result="smooth"/>
            <feDisplacementMap in="SourceGraphic" in2="smooth" scale="10" xChannelSelector="R" yChannelSelector="G"/>
          </filter>
          <filter id="lrdl-refract-pebble" x="-6%" y="-6%" width="112%" height="112%" color-interpolation-filters="sRGB">
            <feTurbulence type="fractalNoise" baseFrequency="0.014 0.022" numOctaves="1" seed="11" result="noise"/>
            <feGaussianBlur in="noise" stdDeviation="1.4" result="smooth"/>
            <feDisplacementMap in="SourceGraphic" in2="smooth" scale="14" xChannelSelector="R" yChannelSelector="G"/>
          </filter>
        </defs>
      </svg>`;
      document.body.appendChild(wrap.firstElementChild);
    }

    const noBrand = this.hasAttribute("no-brand") || this.hasAttribute("hide-brand");
    const noSections = this.hasAttribute("no-sections") || this.hasAttribute("hide-sections");
    const noIndex = this.hasAttribute("no-index") || this.hasAttribute("hide-index");
    this._noBrand = noBrand;
    this._noSections = noSections;
    this._noIndex = noIndex;
    this._noPalettes = this.hasAttribute("no-palettes") || this.hasAttribute("hide-palettes");

    this.innerHTML = `
      <div class="bar" data-edge="bottom">
        <div class="bar-tray" data-bar-tray aria-live="polite" hidden></div>
        <nav class="bar-strip" aria-label="${escBar(label)}">
          ${noBrand ? "" : `<a class="bar-brand" href="${escBar(href)}" aria-label="${escBar(brand)}">
            <span class="bar-mark" aria-hidden="true">${escBar(mark)}</span>
            <span class="bar-brand-text">${escBar(brand)}</span>
          </a>`}
          ${noSections ? "" : `<div class="bar-links"></div>
          <div class="bar-subs" role="group" aria-label="In this section" hidden></div>`}
          <div class="bar-tools">
            ${noIndex ? "" : `<button class="bar-btn bar-contents-btn" type="button" data-bar-contents aria-expanded="false" aria-controls="${pid}" aria-label="Table of contents" title="Table of contents">${ICONS.list}<span class="bar-more-n" data-bar-more-n></span></button>`}
            <button class="bar-btn" type="button" data-bar-settings aria-expanded="false" aria-controls="${pid}" aria-label="Settings and accessibility" title="Settings and accessibility">${ICONS.gear}</button>
          </div>
        </nav>
        <div class="bar-morph" hidden></div>
        <div class="bar-rainbow" aria-hidden="true"><i data-bar-rainbow></i></div>
      </div>
      <div class="bar-drop-zone" data-bar-drop aria-hidden="true" hidden></div>
      <div class="bar-scrim" data-bar-scrim></div>
      <aside class="bar-sidebar" aria-label="${escBar(label)} menu" hidden></aside>
      <div class="bar-hold" hidden>${this._panelHtml(pid)}</div>`;

    this._bar = this.querySelector(".bar");
    this._tray = this.querySelector("[data-bar-tray]");
    this._strip = this.querySelector(".bar-strip");
    this._brand = this._strip.querySelector(".bar-brand");
    this._morph = this.querySelector(".bar-morph");
    this._side = this.querySelector(".bar-sidebar");
    this._rainbow = this.querySelector("[data-bar-rainbow]");
    this._linksBox = this.querySelector(".bar-links");
    this._subsBox = this.querySelector(".bar-subs");
    this._dropZone = this.querySelector("[data-bar-drop]");
    this._hold = this.querySelector(".bar-hold");
    this._scrim = this.querySelector("[data-bar-scrim]");
    this._panel = this.querySelector(".bar-panel");
    this._customPane = this._panel.querySelector('[data-pane="custom"]');
    this._dock = this._panel.querySelector("[data-bar-dock]");
    this._panesBox = this._panel.querySelector(".bar-panes");
    this._searchDock = this._panel.querySelector("[data-bar-search-dock]");
    this._tabsBox = this._panel.querySelector(".bar-tabs");
    this._actionsBox = this._panel.querySelector("[data-bar-actions]");
    this._pages = new Map();
    this._contentsBtn = this.querySelector("[data-bar-contents]");
    this._moreCount = this._contentsBtn?.querySelector("[data-bar-more-n]") || null;
    this._settingsBtn = this.querySelector("[data-bar-settings]");

    if (this._contentsBtn) this._contentsBtn.addEventListener("click", () => this._toggle("contents"));
    this._settingsBtn.addEventListener("click", () => this._toggle("settings"));
    this._syncTabs();
    this._scrim.addEventListener("click", () => this.close(false));
    this._panel.querySelector("[data-bar-close]").addEventListener("click", () => this.close());

    /* all pages (built-in + declarative/registered) share one delegated tablist */
    this._tabsBox?.addEventListener("click", (e) => {
      const t = e.target.closest("[data-pane-tab]");
      if (!t || !this._mode) return;
      this._switch(t.dataset.paneTab);
    });
    this._tabsBox?.addEventListener("keydown", (e) => {
      if (e.key !== "ArrowLeft" && e.key !== "ArrowRight" && e.key !== "Home" && e.key !== "End") return;
      const tabs = [...this._tabsBox.querySelectorAll("[data-pane-tab]")];
      const cur = e.target.closest("[data-pane-tab]");
      const i = tabs.indexOf(cur);
      if (i < 0 || !tabs.length) return;
      e.preventDefault();
      const nextIdx = e.key === "Home" ? 0
        : e.key === "End" ? tabs.length - 1
        : (i + (e.key === "ArrowRight" ? 1 : -1) + tabs.length) % tabs.length;
      const nextTab = tabs[nextIdx];
      this._switch(nextTab.dataset.paneTab);
      nextTab.focus();
    });
    this._initPageSwipe();
    this._discoverPages();

    /* settings: one delegated handler */
    this._panel.querySelector('[data-pane="settings"]').addEventListener("click", (e) => {
      const reset = e.target.closest("[data-bar-reset]");
      if (reset) { this._resetAll(); return; }
      const copyVer = e.target.closest("[data-bar-copy-version]");
      if (copyVer) {
        DS.copy?.(BAR_VERSION);
        DS.haptic?.("success", copyVer);
        DS.toast?.({ text: `Version ${BAR_VERSION} copied`, tone: "ok", ms: 1600 });
        return;
      }
      const chip = e.target.closest("[data-chip]");
      if (!chip) return;
      const pane = this._panel.querySelector('[data-pane="settings"]');
      if (pane && pane.dataset.revealed !== "true") pane.dataset.revealed = "true";
      const set = chip.closest("[data-set]")?.dataset.set;
      this._applySetting(set, chip.dataset.chip);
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
    this._list?.addEventListener("keydown", (e) => {
      const links = this._visibleLinks();
      const i = links.indexOf(document.activeElement);
      if (i < 0) return;
      if (e.key === "ArrowDown") { e.preventDefault(); links[Math.min(i + 1, links.length - 1)].focus(); }
      else if (e.key === "ArrowUp") { e.preventDefault(); (i === 0 ? this._search : links[i - 1]).focus(); }
      else if (e.key === "Home") { e.preventDefault(); links[0].focus(); }
      else if (e.key === "End") { e.preventDefault(); links[links.length - 1].focus(); }
    });
    const jumpTo = (a) => {
      const href = a.getAttribute("href") || "";
      if (!href.startsWith("#")) return;
      const target = document.getElementById(href.slice(1));
      if (!target) return;
      const idx = Number(a.dataset.i);
      const hasIdx = Number.isFinite(idx) && a.dataset.i !== undefined;
      if (hasIdx) {
        this._active = idx;
        this._navLock = { idx, until: performance.now() + 950 };
        clearTimeout(this._navLockTimer);
        this._navLockTimer = setTimeout(() => { this._navLock = null; this._updateActive(); }, 980);
        (this._barLinks || []).forEach((x) => { if (Number(x.dataset.i) === idx) x.setAttribute("aria-current", "page"); else x.removeAttribute("aria-current"); });
        (this._listLinks || []).forEach((x) => { if (Number(x.dataset.i) === idx) x.setAttribute("aria-current", "true"); else x.removeAttribute("aria-current"); });
        this._subsDone = true;
        this._renderSubs();
        this._moveIndicator(true);
      }
      const edge = this._bar?.dataset.edge || "bottom";
      const topClear = edge === "top" ? Math.ceil((this._bar?.offsetHeight || 56) + 28) : 24;
      const y = Math.max(0, Math.round(target.getBoundingClientRect().top + scrollY - topClear));
      scrollTo({ top: y, behavior: DS.reduced() ? "auto" : "smooth" });
      if (href !== location.hash) history.replaceState?.(null, "", href);
    };
    this._list?.addEventListener("click", (e) => {
      const a = e.target.closest("a");
      if (!a) return;
      e.preventDefault();
      DS.haptic?.(8);
      jumpTo(a);
      if (!this._wide()) this.close(false);
    });
    this.querySelector(".bar-links").addEventListener("click", (e) => {
      const a = e.target.closest(".bar-link");
      if (a) {
        e.preventDefault();
        DS.haptic?.("select", a);
        jumpTo(a);
      }
      if (this._mode && !this._wide()) this.close(false);
    });
    const unlockNav = () => { if (this._navLock) { this._navLock = null; clearTimeout(this._navLockTimer); } };
    addEventListener("wheel", unlockNav, { passive: true });
    addEventListener("touchstart", unlockNav, { passive: true });
    /* Drag or fling by grabbing the logo (.bar-brand) or empty strip; no handle, no tooltip */
    let suppressBrandClick = false;
    this._strip.querySelector(".bar-brand")?.addEventListener("click", (e) => {
      if (suppressBrandClick) { e.preventDefault(); e.stopPropagation(); suppressBrandClick = false; return; }
      e.preventDefault();
      DS.haptic?.("tap", e.currentTarget);
      scrollTo({ top: 0, behavior: DS.reduced() ? "auto" : "smooth" });
      if (this._mode) this.close(false);
    });
    this._strip.addEventListener("pointerdown", (e) => {
      if (this._mode || e.button !== 0) return;
      const onLogo = !!e.target.closest(".bar-brand");
      if (!onLogo && e.target.closest("a, button, input")) return;
      this._dragAnims?.forEach((a) => { try { a.cancel(); } catch {} });
      this._dragAnims = null;
      this._snapToken = (this._snapToken || 0) + 1;
      clearTimeout(this._dragSettleTimer);

      const pid = e.pointerId;
      const sx = e.clientX, sy = e.clientY;
      const PUCK = 68, HALF = PUCK / 2;
      const startEdge = this._bar.dataset.edge || "bottom";
      let lx = sx, ly = sy, lt = performance.now(), vx = 0, vy = 0;
      let moved = false, dragRaf = 0, targetEdge = startEdge, lastPreviewEdge = "";

      const vvBounds = () => {
        const vv = window.visualViewport;
        return { top: vv ? vv.offsetTop : 0, h: vv ? vv.height : innerHeight };
      };
      const clampX = (x) => Math.max(HALF + 4, Math.min(innerWidth - HALF - 4, x));
      const clampY = (y) => {
        const { top, h } = vvBounds();
        return Math.max(top + HALF + 4, Math.min(top + h - HALF - 4, y));
      };
      const pickEdge = (x, y) => {
        const { top, h } = vvBounds();
        const dTop = y - top;
        const dBot = (top + h) - y;
        const dLeft = x;
        const dRight = innerWidth - x;
        const m = Math.min(dTop, dBot, dLeft, dRight);
        return m === dLeft ? "left" : m === dRight ? "right" : m === dBot ? "bottom" : "top";
      };

      const previewEdge = (edge) => {
        if (edge === lastPreviewEdge) return;
        const firstPreview = lastPreviewEdge === "";
        lastPreviewEdge = edge;
        /* Live-shift page content to preview the final bar dock position */
        document.body.dataset.barEdge = edge;
        if (this._dropZone) {
          this._dropZone.dataset.edge = edge;
          this._dropZone.dataset.same = String(edge === startEdge);
          this._dropZone.hidden = false;
          if (!DS.reduced() && typeof this._dropZone.animate === "function") {
            try { this._dropZoneAnim?.cancel(); } catch {}
            const isVert = edge === "left" || edge === "right";
            this._dropZoneAnim = this._dropZone.animate(
              [
                { opacity: firstPreview ? 0 : 0.65, transform: isVert ? "translateY(-50%) scale(0.92)" : "translateX(-50%) scale(0.92)" },
                { opacity: 1, transform: isVert ? "translateY(-50%) scale(1)" : "translateX(-50%) scale(1)" },
              ],
              { duration: 220, easing: "cubic-bezier(0.22, 1, 0.36, 1)" }
            );
          }
        }
        if (!firstPreview) DS.haptic?.("tick", this._bar);
      };

      const onMove = (ev) => {
        if (ev.pointerId !== pid) return;
        const now = performance.now();
        const dt = Math.max(8, now - lt);
        vx = vx * 0.38 + ((ev.clientX - lx) / dt) * 0.62;
        vy = vy * 0.38 + ((ev.clientY - ly) / dt) * 0.62;
        lx = ev.clientX; ly = ev.clientY; lt = now;

        if (!moved && Math.hypot(ev.clientX - sx, ev.clientY - sy) > 6) {
          moved = true;
          const from = this._bar.getBoundingClientRect();
          const cx0 = clampX(ev.clientX), cy0 = clampY(ev.clientY);
          this._bar.classList.remove("is-snapping");
          this._bar.classList.add("is-dragging");
          document.body.classList.add("bar-is-dragging");
          this._bar.style.transform = `translate3d(${cx0 - HALF}px, ${cy0 - HALF}px, 0)`;
          try { this._strip.setPointerCapture(pid); } catch { /* ignore */ }
          DS.haptic?.("tap", this._bar);
          targetEdge = pickEdge(ev.clientX, ev.clientY, 0, 0);
          previewEdge(targetEdge);

          if (!DS.reduced() && typeof this._bar.animate === "function") {
            const ox = (from.left + from.width / 2) - cx0;
            const oy = (from.top + from.height / 2) - cy0;
            const mark = this._bar.querySelector(".bar-mark");
            this._dragAnims = [
              this._bar.animate(
                [
                  { transform: `translate3d(${ox}px, ${oy}px, 0) scale(1.22)`, offset: 0 },
                  { transform: "translate3d(0, 0, 0) scale(1.04)", offset: 0.72 },
                  { transform: "translate3d(0, 0, 0) scale(1)", offset: 1 },
                ],
                { duration: 240, easing: "cubic-bezier(0.22, 1, 0.36, 1)", composite: "add" }
              ),
              ...(mark ? [mark.animate(
                [{ transform: "scale(0.66)" }, { transform: "scale(1.08)", offset: 0.7 }, { transform: "scale(1)" }],
                { duration: 240, easing: "cubic-bezier(0.22, 1, 0.36, 1)" }
              )] : []),
            ];
          }
        }
        if (!moved) return;

        const cx = clampX(ev.clientX), cy = clampY(ev.clientY);
        targetEdge = pickEdge(ev.clientX, ev.clientY, vx, vy);
        if (!dragRaf) {
          dragRaf = requestAnimationFrame(() => {
            dragRaf = 0;
            this._bar.style.transform = `translate3d(${cx - HALF}px, ${cy - HALF}px, 0)`;
            previewEdge(targetEdge);
          });
        }
      };

      const onUp = (ev) => {
        if (ev.pointerId !== pid) return;
        cancelAnimationFrame(dragRaf);
        this._strip.removeEventListener("pointermove", onMove);
        this._strip.removeEventListener("pointerup", onUp);
        this._strip.removeEventListener("pointercancel", onUp);
        try { this._strip.releasePointerCapture(pid); } catch { /* ignore */ }
        this._dragAnims?.forEach((a) => { try { a.cancel(); } catch {} });
        this._dragAnims = null;
        try { this._dropZoneAnim?.cancel(); } catch {}
        this._dropZoneAnim = null;
        if (this._dropZone) {
          this._dropZone.hidden = true;
          delete this._dropZone.dataset.same;
        }
        if (!moved) return;
        if (onLogo) suppressBrandClick = true;

        const cancelled = ev.type === "pointercancel";
        const cx = clampX(ev.clientX), cy = clampY(ev.clientY);
        const next = cancelled ? startEdge : (lastPreviewEdge || targetEdge || pickEdge(ev.clientX, ev.clientY, 0, 0));
        this._bar.classList.remove("is-dragging");
        this._bar.style.transform = "";
        this._place(next, !cancelled);
        this._fit();
        if (!cancelled) DS.haptic?.(next !== startEdge ? "success" : "tap", this._bar);

        const snapTok = (this._snapToken = (this._snapToken || 0) + 1);
        const clearDragBody = () => {
          if (snapTok !== this._snapToken) return;
          clearTimeout(this._dragSettleTimer);
          document.body.classList.remove("bar-is-dragging");
        };

        if (DS.reduced() || typeof this._bar.animate !== "function") {
          clearDragBody();
          this._measure();
          return;
        }

        const to = this._bar.getBoundingClientRect();
        const isVert = next === "left" || next === "right";
        const dx = cx - (to.left + to.width / 2);
        const dy = cy - (to.top + to.height / 2);
        const rEnd = Math.round(Math.min(to.width, to.height) / 2);
        const ix = Math.max(0, (to.width - PUCK) / 2);
        const iy = Math.max(0, (to.height - PUCK) / 2);
        const sx0 = to.width < PUCK ? Math.min(1.5, PUCK / Math.max(1, to.width)) : 1;
        const sy0 = to.height < PUCK ? Math.min(1.5, PUCK / Math.max(1, to.height)) : 1;
        const rStart = Math.round(Math.min(to.width, to.height, PUCK) / 2);

        this._bar.classList.add("is-snapping");
        const barAnim = this._bar.animate(
          [
            { transform: `translate3d(${dx.toFixed(1)}px, ${dy.toFixed(1)}px, 0) scale(${sx0.toFixed(3)}, ${sy0.toFixed(3)})`, offset: 0 },
            { transform: isVert ? "translate3d(0, 0, 0) scale(1.015, 1.008)" : "translate3d(0, 0, 0) scale(1.008, 1.025)", offset: 0.78 },
            { transform: "translate3d(0, 0, 0) scale(1, 1)", offset: 1 },
          ],
          { duration: 380, easing: "cubic-bezier(0.22, 1, 0.36, 1)", composite: "add" }
        );
        const clipAnim = this._bar.animate(
          [
            { clipPath: `inset(${iy.toFixed(1)}px ${ix.toFixed(1)}px ${iy.toFixed(1)}px ${ix.toFixed(1)}px round ${rStart}px)`, offset: 0 },
            { clipPath: `inset(0px 0px 0px 0px round ${rEnd}px)`, offset: 1 },
          ],
          { duration: 340, easing: "cubic-bezier(0.22, 1, 0.36, 1)" }
        );
        const kidAnims = [...this._strip.children].map((el, i) =>
          el.animate(
            [
              { opacity: 0, transform: isVert ? "translate3d(0, 6px, 0) scale(0.92)" : "translate3d(0, 4px, 0) scale(0.94)", offset: 0 },
              { opacity: 0, transform: isVert ? "translate3d(0, 6px, 0) scale(0.92)" : "translate3d(0, 4px, 0) scale(0.94)", offset: 0.28 },
              { opacity: 1, transform: "translate3d(0, 0, 0) scale(1)", offset: 1 },
            ],
            { duration: 340 + i * 28, easing: "cubic-bezier(0.22, 1, 0.36, 1)" }
          )
        );
        this._dragAnims = [barAnim, clipAnim, ...kidAnims];
        this._dragSettleTimer = setTimeout(clearDragBody, 390);
        const doneSnap = () => {
          if (snapTok !== this._snapToken) return;
          this._bar.classList.remove("is-snapping");
          this._dragAnims = null;
          clearDragBody();
          this._measure();
        };
        barAnim.onfinish = doneSnap;
        barAnim.oncancel = doneSnap;
      };

      this._strip.addEventListener("pointermove", onMove);
      this._strip.addEventListener("pointerup", onUp);
      this._strip.addEventListener("pointercancel", onUp);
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
    const showIndex = !this._noIndex;
    const showPalettes = !this._noPalettes;
    const contentsTab = showIndex ? `<button class="bar-tab" type="button" role="tab" id="${pid}-tab-contents" aria-label="Contents" data-pane-tab="contents" aria-selected="true" aria-controls="${pid}-pane-contents">${ICONS.list}<span>Contents</span></button>` : "";
    const settingsTab = `<button class="bar-tab" type="button" role="tab" id="${pid}-tab-settings" aria-label="Settings" data-pane-tab="settings" aria-selected="${showIndex ? "false" : "true"}" ${showIndex ? 'tabindex="-1"' : ""} aria-controls="${pid}-pane-settings">${ICONS.gear}<span>Settings</span></button>`;
    return `
      <div class="bar-panel" id="${pid}" role="region" aria-label="Menu" tabindex="-1">
        <div class="bar-panes">
          ${showIndex ? `<div class="bar-pane" data-pane="contents" role="tabpanel" id="${pid}-pane-contents" aria-labelledby="${pid}-tab-contents">
            <div class="bar-read" aria-live="off">
              <div class="bar-read-row"><b data-read-total>–</b><span data-read-left></span><span class="bar-read-pct" data-read-pct>0%</span></div>
              <div class="bar-progress" role="progressbar" aria-label="Reading progress" aria-valuemin="0" aria-valuemax="100" aria-valuenow="0"><i></i></div>
            </div>
            <ul class="bar-list" data-bar-outline></ul>
            <p class="bar-empty" data-bar-empty hidden></p>
            <div class="bar-foot"><span class="bar-here" data-bar-here></span></div>
          </div>` : ""}
          <div class="bar-pane" data-pane="settings" role="tabpanel" id="${pid}-pane-settings" aria-labelledby="${pid}-tab-settings" ${showIndex ? "hidden" : ""}>
            <div class="bar-preview" aria-hidden="true">
              <b>Aa</b><span>The quick brown fox, <u>a link</u>, and a <mark>highlight</mark>.</span>
            </div>
            <div class="bar-set">
              <div class="bar-set-sec">Appearance</div>
              ${this._group("Theme", "theme", c("theme", [["auto", "Auto"], ["light", "Light"], ["dark", "Dark"]]))}
              ${showPalettes ? this._group("Palette", "palette", swatches, "is-swatches") : ""}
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
                <p class="bar-note">Remembered in this browser. Under 720px this menu grows out of the bar; on a wide screen it docks beside the page and shifts the content over.</p>
                <div class="bar-version" data-bar-version>
                  <span class="bar-version-label">LRDL Paperback</span>
                  <button class="bar-version-pill" type="button" data-bar-copy-version aria-label="Copy build version ${BAR_VERSION}" title="Copy build version">${BAR_VERSION}</button>
                </div>
              </div>
            </div>
          </div>
          <div class="bar-pane bar-pane-custom" data-pane="custom" role="region" aria-label="Panel" hidden></div>
        </div>
        <div class="bar-panel-dock" data-bar-dock>
          <div class="bar-search-dock${showIndex ? " is-open" : ""}" data-bar-search-dock${showIndex ? "" : ' inert aria-hidden="true"'}>
            <label class="bar-search">${ICONS.search}<span class="sr-only">Filter sections</span>
              <input class="bar-search-input" type="search" placeholder="Filter sections" autocomplete="off" enterkeyhint="go">
              <span class="bar-count" data-bar-count aria-live="polite"></span>
              <button class="bar-clear" type="button" data-bar-clear aria-label="Clear filter" hidden>${ICONS.close}</button>
            </label>
          </div>
          <div class="bar-panel-head">
            <div class="bar-tabs" role="tablist" aria-label="Menu section">
              ${contentsTab}
              ${settingsTab}
            </div>
            <div class="bar-panel-actions" data-bar-actions hidden></div>
            <button class="bar-close" type="button" data-bar-close aria-label="Close menu">${ICONS.close}</button>
          </div>
        </div>
      </div>`;
  }

  /* ── settings ─────────────────────────────────────────────────────── */
  _applySetting(set, v) {
    const P = DS.prefs;
    if (set === "edge") { this._place(v, true); this._fit(); return; }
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

  /* ── the section list (ranked deterministically by importance) ─────── */
  refresh() {
    if (!this._bar) return;
    const sections = [...document.querySelectorAll("main section[id], main article[id], main [data-nav]")]
      .filter((s) => !s.closest(".bar, .bar-panel, dialog") && s.id && !s.parentElement?.closest("main section[id], main article[id]"));
    const items = this.getAttribute("items");
    const wordsIn = (el) => (el?.textContent || "").trim().split(/\s+/).filter(Boolean).length;
    const LEVEL_W = { 1: 1.25, 2: 1.15, 3: 1.0, 4: 0.9 };
    let entries;
    if (items) {
      entries = items.split(";").map((r) => r.split("|").map((x) => x.trim())).filter((r) => r[0])
        .map((e, i) => ({ i, label: e[0], href: e[1] || "#", subs: [], words: 0, level: 2, hasNav: true, score: 200 }));
    } else {
      entries = sections.map((s, i) => {
        const own = s.querySelector("h1") || s.querySelector("h2") || s.querySelector("h3");
        const level = own ? Number(own.tagName[1]) : 4;
        const words = wordsIn(s);
        const hasNav = s.hasAttribute("data-nav");
        const subs = [...s.querySelectorAll("h2[id], h3[id], h4[id]")]
          .filter((h) => h.id !== s.id && h !== own && !h.closest("[hidden], dialog, .lrdl-modal-backdrop, .lrdl-drawer-backdrop"))
          .map((h, si) => ({ si, label: h.textContent.trim(), href: `#${h.id}`, depth: h.tagName === "H4" ? 2 : 1, level: Number(h.tagName[1]) }));
        const score = Math.round(words * (LEVEL_W[level] ?? 1)) + (hasNav ? 200 : 0);
        return { i, label: s.dataset.nav || own?.textContent.trim() || s.id, href: `#${s.id}`, subs, words, level, hasNav, score };
      });
    }
    const sig = entries.map((e) => `${e.href}|${e.label}|${e.score}|${e.subs.map((x) => x.href + x.label).join(",")}`).join(";;");
    this._entries = entries;
    this._totalWords = entries.reduce((n, e) => n + e.words, 0) || wordsIn(document.querySelector("main"));
    this._targets = entries.map((e) => (e.href.startsWith("#") && e.href.length > 1 ? document.getElementById(e.href.slice(1)) : null));
    if (sig === this._sig) return;
    this._sig = sig;
    this._active = undefined;
    this._lastPct = -1;
    this._lastIndKey = "";

    const navEntries = entries.filter((e) => !/^home$/i.test(String(e.label || "").trim()));
    const links = this._linksBox;
    if (links) {
      links.innerHTML = `<span class="bar-indicator" aria-hidden="true"></span>` + navEntries.map((e) => {
        const i = entries.indexOf(e);
        const label = String(e.label || "");
        return `<a class="bar-link" href="${escBar(e.href)}" data-i="${i}" data-score="${e.score}" aria-label="${escBar(label)}" title="${escBar(label)}"><span class="bar-link-short" aria-hidden="true">${glyphFor(label)}</span><span class="bar-link-label">${escBar(label)}</span></a>`;
      }).join("");
      this._indicator = links.querySelector(".bar-indicator");
      this._barLinks = [...links.querySelectorAll(".bar-link")];
    }
    this._renderList();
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
    this._listLinks = [...this._list.querySelectorAll("li > a:not(.bar-sub)")];
    const empty = this._panel.querySelector("[data-bar-empty]");
    empty.hidden = shown > 0 || !want;
    if (!empty.hidden) empty.textContent = `No sections match “${q}”.`;
    const count = this._panel.querySelector("[data-bar-count]");
    count.textContent = want ? `${shown}/${this._entries.length}` : "";
    this._panel.querySelector("[data-bar-clear]").hidden = !want;
    this._updateActive();
  }

  _filter() {
    const q = this._search.value.trim();
    if (!this._wide() && this._mode === "contents") {
      this._animateBarSize(() => this._renderList(q), { duration: 240 });
    } else {
      this._renderList(q);
    }
  }
  _visibleLinks() { return this._list ? [...this._list.querySelectorAll("a")] : []; }

  _updateProgress() {
    const max = Math.max(1, document.documentElement.scrollHeight - innerHeight);
    const raw = Math.max(0, Math.min(1, scrollY / max));
    const pct = Math.round(raw * 100);
    if (this._brand) {
      const atHome = scrollY < 160;
      if (atHome !== this._atHome) {
        this._atHome = atHome;
        this._brand.classList.toggle("is-home", atHome);
        if (atHome) this._brand.setAttribute("aria-current", "page");
        else this._brand.removeAttribute("aria-current");
      }
    }
    if (this._rainbow) {
      const edge = this._bar?.dataset.edge || "bottom";
      const isVert = edge === "left" || edge === "right";
      this._rainbow.style.transform = isVert ? `scaleY(${raw.toFixed(4)})` : `scaleX(${raw.toFixed(4)})`;
    }
    if (pct === this._lastPct && this._totalWords === this._lastWords) return;
    this._lastPct = pct;
    this._lastWords = this._totalWords;
    if (!this._panel) return;
    const total = Math.max(1, Math.round(this._totalWords / WPM));
    const left = Math.max(0, Math.ceil(total * (1 - raw)));
    const set = (sel, fn) => { const el = this._panel.querySelector(sel); if (el) fn(el); };
    set("[data-read-total]", (el) => { el.textContent = this._totalWords ? `${total} min read` : "Contents"; });
    set("[data-read-left]", (el) => { el.textContent = this._totalWords ? (pct >= 99 ? "finished" : `${left} min left`) : ""; });
    set("[data-read-pct]", (el) => { el.textContent = `${pct}%`; });
    set(".bar-progress", (el) => {
      el.setAttribute("aria-valuenow", String(pct));
      if (el.firstElementChild) el.firstElementChild.style.transform = `scaleX(${raw.toFixed(4)})`;
    });
  }

  /* Shared magnetic ease: hugs each stop, glides smoothly through the middle */
  _magnetEase(t) {
    const x = Math.max(0, Math.min(1, t));
    /* Steep-shoulder quintic smoothstep for tactile magnetic detent */
    return x < 0.5
      ? 16 * x * x * x * x * x
      : 1 - Math.pow(-2 * x + 2, 5) / 2;
  }

  _lerpRect(a, b, t) {
    const m = this._magnetEase(t);
    return {
      left: a.offsetLeft + (b.offsetLeft - a.offsetLeft) * m,
      top: a.offsetTop + (b.offsetTop - a.offsetTop) * m,
      width: a.offsetWidth + (b.offsetWidth - a.offsetWidth) * m,
      height: a.offsetHeight + (b.offsetHeight - a.offsetHeight) * m,
    };
  }

  _updateActive() {
    this._updateProgress();
    if (!this._entries?.length) return;
    if (this._navLock && performance.now() < this._navLock.until) return;
    this._navLock = null;
    const targets = this._targets || [];
    let active = 0;
    let frac = 0;
    const edge = this._bar?.dataset.edge || "bottom";
    const line = edge === "top" ? Math.ceil((this._bar?.offsetHeight || 56) + 64) : 148;
    const atBottom = scrollY + innerHeight >= document.documentElement.scrollHeight - 4;
    if (atBottom && targets.length) {
      active = targets.length - 1;
      frac = 0;
    } else {
      for (let i = 0; i < targets.length; i++) {
        const t = targets[i];
        if (t && t.getBoundingClientRect().top <= line) active = i;
      }
      if (targets[active] && targets[active + 1]) {
        const topA = targets[active].getBoundingClientRect().top;
        const topB = targets[active + 1].getBoundingClientRect().top;
        const span = Math.max(1, topB - topA);
        frac = Math.max(0, Math.min(1, (line - topA) / span));
      }
    }
    this._scrollFrac = frac;
    if (active === this._active && this._subsDone) {
      this._moveIndicator(false, frac);
      return;
    }
    this._active = active;
    (this._barLinks || []).forEach((a) => {
      if (Number(a.dataset.i) === active) a.setAttribute("aria-current", "page"); else a.removeAttribute("aria-current");
    });
    (this._listLinks || []).forEach((a) => {
      if (Number(a.dataset.i) === active) a.setAttribute("aria-current", "true"); else a.removeAttribute("aria-current");
    });
    const here = this._panel?.querySelector("[data-bar-here]");
    if (here) here.textContent = this._entries[active]?.label || "";
    this._subsDone = true;
    this._renderSubs();
    this._moveIndicator(false, frac);
  }

  _moveIndicator(force = false, scrollFrac = 0) {
    const ind = this._indicator;
    if (!ind || this._bar?.classList.contains("is-compact") || this._bar?.classList.contains("is-expanded")) {
      if (ind && ind.style.opacity !== "0") ind.style.opacity = "0";
      this._lastIndKey = "";
      return;
    }
    const links = this._barLinks || [];
    const curIdx = this._active || 0;
    const cur = links.find((a) => Number(a.dataset.i) === curIdx);
    if (!cur || cur.hidden || !cur.offsetWidth || !cur.offsetHeight) {
      if (ind.style.opacity !== "0") ind.style.opacity = "0";
      this._lastIndKey = "";
      return;
    }
    const rect = { left: cur.offsetLeft, top: cur.offsetTop, width: cur.offsetWidth, height: cur.offsetHeight };
    ind.classList.remove("is-tracking");
    const key = `${rect.left.toFixed(1)}|${rect.top.toFixed(1)}|${rect.width.toFixed(1)}|${rect.height.toFixed(1)}`;
    if (!force && key === this._lastIndKey) return;
    this._lastIndKey = key;
    ind.style.opacity = "1";
    ind.style.width = `${rect.width.toFixed(1)}px`;
    ind.style.height = `${rect.height.toFixed(1)}px`;
    ind.style.transform = `translate3d(${rect.left.toFixed(1)}px, ${rect.top.toFixed(1)}px, 0)`;
  }

  /* ── edge ──────────────────────────────────────────────────────────── */
  _savedEdge() {
    try {
      const s = localStorage.getItem("v9-bar-edge");
      if (s === "top" || s === "bottom" || s === "left" || s === "right") return s;
    } catch { /* ignore */ }
    return "bottom";
  }

  _place(edge, save) {
    const e = (edge === "top" || edge === "bottom" || edge === "left" || edge === "right") ? edge : "bottom";
    if (this._bar) this._bar.dataset.edge = e;
    document.body.dataset.barEdge = e;
    document.body.classList.add("has-bar");
    if (save) {
      try { localStorage.setItem("v9-bar-edge", e); } catch { /* ignore */ }
    }
    this._homeTray();
    this._syncSettings();
    this._updateProgress();
    this._scheduleMeasure();
  }

  _scheduleMeasure() {
    if (this._measureRaf) return;
    this._measureRaf = requestAnimationFrame(() => { this._measureRaf = 0; if (this.isConnected) this._measure(); });
  }

  _measure() {
    if (!this._strip || !this._bar) return;
    if (this._bar.classList.contains("is-dragging") || this._bar.classList.contains("is-snapping")) return;
    const r = this._bar.getBoundingClientRect();
    const edge = this._bar.dataset.edge || "bottom";
    const isVert = edge === "left" || edge === "right";
    /* Don't let the transient tray, expanded panel, or vertical rail inflate --bar-h */
    const expanded = this._bar.classList.contains("is-expanded") || this._bar.classList.contains("has-tray");
    if (!expanded) {
      if (isVert) this._railW = Math.min(96, Math.max(52, Math.round(r.width)));
      else this._pillH = Math.min(84, Math.max(44, Math.round(r.height)));
    }
    const stripH = (isVert || expanded) ? (this._pillH || 56) : Math.min(84, Math.max(44, Math.round(r.height)));
    const railW = this._railW || 62;
    const nh = Math.round(stripH);
    const nw = Math.round(isVert ? railW : r.width);
    const totalH = Math.round(r.height);
    const trayH = this._bar.classList.contains("has-tray") && this._tray ? Math.round(this._tray.getBoundingClientRect().height) : 0;
    if (nh !== this._lastBarH) { this._lastBarH = nh; document.documentElement.style.setProperty("--bar-h", `${nh}px`); }
    if (nw !== this._lastBarW) { this._lastBarW = nw; document.documentElement.style.setProperty("--bar-w", `${nw}px`); }
    if (railW !== this._lastRailW) { this._lastRailW = railW; document.documentElement.style.setProperty("--bar-rail-w", `${railW}px`); }
    if (totalH !== this._lastTotalH) { this._lastTotalH = totalH; document.documentElement.style.setProperty("--bar-total-h", `${totalH}px`); }
    if (trayH !== this._lastTrayH) { this._lastTrayH = trayH; document.documentElement.style.setProperty("--bar-tray-h", `${trayH}px`); }
  }

  /* ── fit cascade: words+icons+subs -> icons+subs -> icons only
     -> drop lowest-ranked headings (+more) -> minimal -> brand icon ── */
  _fit() {
    if (!this._bar || this._bar.classList.contains("is-expanded")) return;
    const bar = this._bar;
    const strip = this._strip;
    const edge = bar.dataset.edge || "bottom";
    const links = this._barLinks || [];
    const setMore = (n) => {
      if (this._moreCount) this._moreCount.textContent = n > 0 ? `+${n}` : "";
      if (this._contentsBtn) {
        this._contentsBtn.classList.toggle("has-count", n > 0);
        this._contentsBtn.setAttribute("aria-label", n > 0 ? `Table of contents (${n} more sections)` : "Table of contents");
      }
    };
    if (edge === "left" || edge === "right") {
      bar.classList.remove("is-mid", "is-compact", "is-icons", "is-nosubs");
      links.forEach((l) => { l.hidden = false; });
      setMore(0);
      const barCS = getComputedStyle(bar);
      const borderY = (parseFloat(barCS.borderTopWidth) || 0) + (parseFloat(barCS.borderBottomWidth) || 0);
      const padY = (parseFloat(barCS.paddingTop) || 0) + (parseFloat(barCS.paddingBottom) || 0);
      const maxH = Math.max(180, (window.visualViewport?.height || innerHeight) - 32 - borderY - padY);
      const fitsV = () => strip.scrollHeight <= maxH;
      let hiddenV = 0;
      if (!fitsV() && links.length > 0) {
        const byDropOrder = [...links]
          .filter((l) => Number(l.dataset.i) !== (this._active || 0))
          .sort((a, b) => (Number(a.dataset.score) - Number(b.dataset.score)) || (Number(b.dataset.i) - Number(a.dataset.i)));
        for (const l of byDropOrder) {
          if (fitsV()) break;
          l.hidden = true;
          hiddenV++;
          setMore(hiddenV);
        }
      }
      if (!fitsV()) {
        bar.classList.add("is-compact");
        setMore(links.length);
      }
      this._moveIndicator(true);
      this._measure();
      return;
    }
    bar.classList.remove("is-mid", "is-compact", "is-icons", "is-nosubs");
    links.forEach((l) => { l.hidden = false; });
    setMore(0);

    const bodyCS = getComputedStyle(document.body);
    const sideL = this._wide() ? (parseFloat(bodyCS.getPropertyValue("--side-l")) || 0) : 0;
    const sideR = this._wide() ? (parseFloat(bodyCS.getPropertyValue("--side-r")) || 0) : 0;
    const barCS = getComputedStyle(bar);
    const borderX = (parseFloat(barCS.borderLeftWidth) || 0) + (parseFloat(barCS.borderRightWidth) || 0);
    const padX = (parseFloat(barCS.paddingLeft) || 0) + (parseFloat(barCS.paddingRight) || 0);
    const usableW = document.documentElement.clientWidth || innerWidth;
    const max = Math.max(120, usableW - 20 - sideL - sideR - borderX - padX - 8);
    /* Compare required strip width against target available width (not stale transitioning clientWidth) */
    const fits = () => strip.scrollWidth <= max;

    /* 1. Try full: words + icons + subsections; if tight, collapse to icons first */
    if (!fits()) bar.classList.add("is-icons");
    /* 2. If still tight, drop subheadings */
    if (!fits()) bar.classList.add("is-nosubs");
    /* 3. Drop lowest-ranked non-active headings one by one, expanding the single Index button with +N */
    let hiddenCount = 0;
    if (!fits() && links.length > 0) {
      const byDropOrder = [...links]
        .filter((l) => Number(l.dataset.i) !== (this._active || 0))
        .sort((a, b) => (Number(a.dataset.score) - Number(b.dataset.score)) || (Number(b.dataset.i) - Number(a.dataset.i)));
      for (const l of byDropOrder) {
        if (fits()) break;
        l.hidden = true;
        hiddenCount++;
        setMore(hiddenCount);
      }
    }
    /* 4. Minimal bar: brand + expanded Index (+all sections) + settings */
    if (!fits()) {
      bar.classList.add("is-compact");
      setMore(links.length);
    }
    /* 5. Very small displays: drop service name, keep icon only */
    if (!fits() || innerWidth <= 360) {
      bar.classList.add("is-mid");
    }
    this._moveIndicator(true);
    this._measure();
  }

  _renderSubs() {
    const box = this._subsBox;
    if (!box) return;
    const raw = this._entries?.[this._active || 0]?.subs || [];
    /* Keep highest-level subs first, then restore document order */
    const picked = [...raw].sort((a, b) => (a.level - b.level) || (a.si - b.si)).slice(0, 5).sort((a, b) => a.si - b.si);
    const key = picked.map((x) => x.href).join("|") + "@" + (this._active || 0);
    if (box.__key === key) return;
    box.__key = key;
    this._animateBarSize(() => {
      box.hidden = !picked.length;
      box.innerHTML = picked.map((x) => `<a class="bar-subl" href="${escBar(x.href)}" title="${escBar(x.label)}">${escBar(x.label)}</a>`).join("");
      this._fit();
    }, { duration: 280 });
  }

  /* ── slam-into-bar pop-up launch ────────────────────────────────────── */
  _recentTrigger(explicit) {
    if (explicit instanceof Element && !this.contains(explicit)) return explicit;
    const t = this._lastTrigger;
    if (t && t.el?.isConnected && !this.contains(t.el) && performance.now() - t.ts < 350) {
      return t.el;
    }
    return null;
  }

  _isSideEdge() {
    const edge = this._bar?.dataset?.edge || this._edge;
    return edge === "left" || edge === "right";
  }

  _homeTray() {
    if (!this._tray || !this._bar) return;
    if (this._isSideEdge()) {
      if (this._tray.parentElement !== document.body) document.body.appendChild(this._tray);
      this._tray.classList.add("is-detached");
      this._bar.classList.remove("has-tray");
    } else {
      if (this._tray.parentElement !== this._bar) {
        this._bar.insertBefore(this._tray, this._strip || this._bar.firstChild);
      }
      this._tray.classList.remove("is-detached");
    }
  }

  slamFrom(originEl, onImpact) {
    const run = () => { try { onImpact?.(); } catch { /* ignore */ } };
    if (!originEl || !this._bar || DS.reduced() || typeof originEl.animate !== "function") {
      run();
      return;
    }
    const src = originEl.getBoundingClientRect();
    const isSide = this._isSideEdge();
    const dst = isSide
      ? { left: window.innerWidth / 2 - 80, top: window.innerHeight - 64, width: 160, height: 48 }
      : this._bar.getBoundingClientRect();
    if (!src.width || !src.height || !dst.width || !dst.height) { run(); return; }

    const cs = getComputedStyle(originEl);
    const ghost = document.createElement("div");
    ghost.className = "bar-slam-ghost";
    ghost.setAttribute("aria-hidden", "true");
    ghost.textContent = (originEl.textContent || "").trim().slice(0, 28);
    ghost.style.cssText = [
      "position:fixed",
      "z-index:130",
      "pointer-events:none",
      "display:grid",
      "place-items:center",
      "overflow:hidden",
      "white-space:nowrap",
      `left:${src.left}px`,
      `top:${src.top}px`,
      `width:${src.width}px`,
      `height:${src.height}px`,
      `border-radius:${cs.borderRadius || "999px"}`,
      `background:${cs.backgroundColor || "var(--ink)"}`,
      `color:${cs.color || "var(--paper)"}`,
      `border:${cs.borderWidth || "2px"} solid ${cs.borderColor || "var(--ink)"}`,
      `font:${cs.fontWeight || "800"} ${cs.fontSize || "13px"}/1 ${cs.fontFamily || "var(--sans)"}`,
      "box-shadow:0 6px 18px color-mix(in srgb, var(--shadow-color) 45%, transparent)",
      "transform-origin:center center",
      "will-change:transform,opacity",
    ].join(";");
    document.body.appendChild(ghost);

    const dx = (dst.left + dst.width / 2) - (src.left + src.width / 2);
    const dy = (dst.top + dst.height / 2) - (src.top + src.height / 2);
    const tilt = Math.max(-14, Math.min(14, dx * 0.025));

    const flight = ghost.animate(
      [
        { transform: "translate3d(0,0,0) scale(1) rotate(0deg)", opacity: 1 },
        { transform: `translate3d(${(dx * 0.65).toFixed(1)}px, ${(dy * 0.65 - 18).toFixed(1)}px, 0) scale(0.78) rotate(${tilt.toFixed(1)}deg)`, opacity: 0.96, offset: 0.58 },
        { transform: `translate3d(${dx.toFixed(1)}px, ${dy.toFixed(1)}px, 0) scale(0.32) rotate(${(tilt * -0.4).toFixed(1)}deg)`, opacity: 0.15 },
      ],
      { duration: 210, easing: "cubic-bezier(0.55, 0.06, 0.9, 0.25)", fill: "forwards" }
    );

    const impact = () => {
      ghost.remove();
      if (!isSide) {
        try {
          this._bar.animate(
            [
              { transform: "translate3d(0,0,0) scale(1,1)" },
              { transform: "translate3d(0,4px,0) scale(1.04,0.9)", offset: 0.28 },
              { transform: "translate3d(0,-2px,0) scale(0.99,1.03)", offset: 0.66 },
              { transform: "translate3d(0,0,0) scale(1,1)" },
            ],
            { duration: 240, easing: "cubic-bezier(0.22, 1, 0.36, 1)", composite: "add" }
          );
        } catch { /* ignore */ }
      }
      DS.haptic?.("impact", isSide ? this._tray : this._bar);
      run();
    };
    flight.onfinish = impact;
    flight.oncancel = impact;
  }

  /* ── unified pop-up tray: expands the box behind the static .bar-strip ── */
  _syncTray() {
    if (!this._tray || !this._bar) return;
    this._homeTray();
    const tray = this._tray;
    const detached = tray.classList.contains("is-detached");
    const has = tray.children.length > 0;
    const reduced = DS.reduced();

    const cancelTrayAnim = () => {
      try { this._trayAnim?.cancel(); } catch {}
      this._trayAnim = null;
      tray.style.height = "";
      tray.style.opacity = "";
      tray.style.overflow = "";
    };

    if (has) {
      const wasHidden = tray.hidden;
      const startH = wasHidden ? 0 : tray.getBoundingClientRect().height;
      cancelTrayAnim();
      tray.hidden = false;
      if (!detached) this._bar.classList.add("has-tray");
      document.body.classList.add("bar-tray-open");
      this._measure();
      const targetH = tray.scrollHeight;
      if (!reduced && typeof tray.animate === "function" && Math.abs(targetH - startH) > 1) {
        tray.style.overflow = "hidden";
        const anim = tray.animate(
          [
            { height: `${startH.toFixed(1)}px`, opacity: wasHidden ? 0 : 1 },
            { height: `${targetH.toFixed(1)}px`, opacity: 1 },
          ],
          { duration: 240, easing: "cubic-bezier(0.22, 1, 0.36, 1)" }
        );
        this._trayAnim = anim;
        const done = () => {
          if (this._trayAnim !== anim) return;
          this._trayAnim = null;
          tray.style.overflow = "";
          this._measure();
        };
        anim.onfinish = done;
        anim.oncancel = done;
      }
      this._scheduleMeasure();
      return;
    }

    if (tray.hidden) return;
    if (reduced || typeof tray.animate !== "function") {
      cancelTrayAnim();
      tray.hidden = true;
      this._bar.classList.remove("has-tray");
      document.body.classList.remove("bar-tray-open");
      this._scheduleMeasure();
      return;
    }

    const startH = tray.getBoundingClientRect().height;
    cancelTrayAnim();
    tray.style.overflow = "hidden";
    const anim = tray.animate(
      [
        { height: `${startH.toFixed(1)}px`, opacity: 1 },
        { height: "0px", opacity: 0 },
      ],
      { duration: 190, easing: "cubic-bezier(0.4, 0, 0.2, 1)" }
    );
    this._trayAnim = anim;
    const done = () => {
      if (this._trayAnim !== anim) return;
      this._trayAnim = null;
      tray.style.overflow = "";
      if (tray.children.length === 0) {
        tray.hidden = true;
        this._bar.classList.remove("has-tray");
        document.body.classList.remove("bar-tray-open");
        this._measure();
      }
    };
    anim.onfinish = done;
    anim.oncancel = done;
  }

  showToast(input, ms = 3600) {
    if (!this._tray) return null;
    const o = typeof input === "string" ? { text: input } : (input || {});
    const life = o.ms ?? ms;
    const tone = o.tone || "ok";
    const text = String(o.text || "");
    const hasAction = Boolean(o.action && typeof o.onAction === "function");

    const scheduleAutoClose = (el) => {
      clearTimeout(el.__lrdlCloseT);
      el.__lrdlCloseT = null;
      if (life > 0) el.__lrdlCloseT = setTimeout(() => el.__lrdlClose?.(), life);
    };

    /* Reuse active non-action toast so consecutive toasts smoothly roll in place */
    const existing = !hasAction
      ? [...this._tray.querySelectorAll(".bar-toast")].find((t) => !t.dataset.hasAction && !t.classList.contains("is-leaving"))
      : null;
    if (existing) {
      const roll = () => {
        existing.dataset.tone = tone;
        existing.setAttribute("role", tone === "err" ? "alert" : "status");
        const msg = existing.querySelector(".bar-toast-msg");
        if (msg) {
          const prev = msg.textContent || "";
          if (prev !== text) {
            if (DS.ui?.setLabel) DS.ui.setLabel(msg, text, { prev, duration: 240 });
            else msg.textContent = text;
          }
        }
        this._syncTray();
        scheduleAutoClose(existing);
      };
      const origin = o.origin || this._recentTrigger(null);
      if (origin && !DS.reduced() && !this._mode) {
        this._lastTrigger = null;
        this.slamFrom(origin, roll);
      } else {
        roll();
      }
      return existing;
    }

    /* Cap live toasts cleanly at 2 */
    const live = [...this._tray.querySelectorAll(".bar-toast")];
    while (live.length >= 2) {
      const old = live.shift();
      clearTimeout(old.__lrdlCloseT);
      old.remove();
    }

    const el = document.createElement("div");
    el.className = "bar-toast";
    el.dataset.tone = tone;
    if (hasAction) el.dataset.hasAction = "1";
    el.setAttribute("role", tone === "err" ? "alert" : "status");

    const msg = document.createElement("span");
    msg.className = "bar-toast-msg";
    msg.textContent = text;
    el.appendChild(msg);

    const close = () => {
      if (!el.isConnected || el.classList.contains("is-leaving")) return;
      clearTimeout(el.__lrdlCloseT);
      el.classList.add("is-leaving");
      setTimeout(() => {
        el.remove();
        this._syncTray();
      }, DS.reduced() ? 0 : 120);
    };
    el.__lrdlClose = close;

    if (hasAction) {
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

    el.addEventListener("pointerenter", () => { clearTimeout(el.__lrdlCloseT); el.__lrdlCloseT = null; });
    el.addEventListener("pointerleave", () => { if (life > 0 && !el.__lrdlCloseT) el.__lrdlCloseT = setTimeout(close, 1600); });
    el.addEventListener("focusin", () => { clearTimeout(el.__lrdlCloseT); el.__lrdlCloseT = null; });
    el.addEventListener("focusout", () => { if (life > 0 && !el.__lrdlCloseT) el.__lrdlCloseT = setTimeout(close, 1600); });

    const mount = () => {
      this._tray.appendChild(el);
      this._syncTray();
      scheduleAutoClose(el);
    };
    const origin = o.origin || this._recentTrigger(null);
    if (origin && !DS.reduced() && !this._mode) {
      this._lastTrigger = null;
      this.slamFrom(origin, mount);
    } else {
      mount();
    }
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
    if (mode === "contents" && this._noIndex) mode = "settings";
    if (this._mode === mode) { this.close(); return; }
    if (this._mode) { this._switch(mode); return; }
    this._open(mode);
  }

  _clearFlip() {
    const bar = this._bar;
    bar.classList.add("is-morphing");
    bar.style.cssText = "";
    this._morph.style.cssText = "";
    void bar.offsetWidth;
    bar.classList.remove("is-morphing");
  }

  _pageIds() {
    if (!this._tabsBox) return this._noIndex ? ["settings"] : ["contents", "settings"];
    return [...this._tabsBox.querySelectorAll("[data-pane-tab]")].map((t) => t.dataset.paneTab);
  }

  _syncTabs(forceHide = false) {
    if (!this._tabsBox) return;
    const tabs = this._tabsBox.querySelectorAll("[data-pane-tab]");
    this._tabsBox.hidden = Boolean(forceHide) || tabs.length <= 1;
  }

  _scrollToPane(mode, instant = true) {
    if (!this._panesBox || !this._panel) return;
    const activePane = this._panel.querySelector(`[data-pane="${mode}"]`);
    if (!activePane || this._panesBox.offsetWidth <= 0) return;
    const left = mode === "custom" ? 0 : Math.max(0, activePane.offsetLeft - this._panesBox.offsetLeft);
    this._panesBox.scrollTo({ left, behavior: "auto" });
  }

  _setPane(mode, { instant = true } = {}) {
    const pageMeta = this._pages?.get(mode);
    this._panel.querySelectorAll("[data-pane-tab]").forEach((t) => {
      const on = t.dataset.paneTab === mode;
      t.setAttribute("aria-selected", String(on));
      t.tabIndex = on || (mode === "custom" && t.dataset.paneTab === "contents") ? 0 : -1;
    });
    this._panel.querySelectorAll("[data-pane]").forEach((p) => {
      const on = p.dataset.pane === mode;
      p.hidden = !on;
      p.setAttribute("aria-hidden", String(!on));
    });
    if (this._panesBox) {
      this._panesBox.scrollLeft = 0;
    }
    this._scrollToPane(mode, true);
    if (this._searchDock) {
      const showSearch = mode === "contents" || Boolean(pageMeta?.searchable);
      this._searchDock.hidden = false;
      this._searchDock.classList.toggle("is-open", showSearch);
      this._searchDock.toggleAttribute("inert", !showSearch);
      this._searchDock.setAttribute("aria-hidden", String(!showSearch));
    }
    const hasActions = mode === "custom" && Boolean(this._actionsBox && this._actionsBox.childNodes.length);
    this._syncTabs(hasActions);
    if (this._actionsBox) this._actionsBox.hidden = !hasActions;
    if (this._contentsBtn) this._contentsBtn.setAttribute("aria-expanded", String(mode === "contents"));
    if (this._settingsBtn) this._settingsBtn.setAttribute("aria-expanded", String(mode === "settings"));
    this._panel.setAttribute(
      "aria-label",
      mode === "custom"
        ? (this._custom?.title || "Panel")
        : mode === "contents"
          ? "Table of contents"
          : mode === "settings"
            ? "Settings and accessibility"
            : (pageMeta?.label || mode)
    );
    if (mode === "contents") this._updateActive();
    if (pageMeta?.onOpen) { try { pageMeta.onOpen(this); } catch { /* ignore */ } }
  }

  _animateDock(dockH0) {
    if (!this._dock || DS.reduced() || typeof this._dock.animate !== "function") return;
    const dockH1 = this._dock.getBoundingClientRect().height;
    if (Math.abs(dockH1 - dockH0) < 1.5) return;
    try { this._dockAnim?.cancel(); } catch {}
    this._dockAnim = this._dock.animate(
      [
        { height: `${dockH0.toFixed(1)}px` },
        { height: `${dockH1.toFixed(1)}px` },
      ],
      { duration: 300, easing: "cubic-bezier(0.22, 1, 0.36, 1)" }
    );
    this._dockAnim.onfinish = () => { this._dockAnim = null; };
    this._dockAnim.oncancel = () => { this._dockAnim = null; };
  }

  _stepInPaneItems(pane, dir = 1) {
    if (!pane || DS.reduced()) return;
    if (typeof pane.animate !== "function") return;
    try { pane.__stepAnim?.cancel(); } catch {}
    pane.__stepAnim = pane.animate(
      [
        { opacity: 0, transform: `translate3d(${dir * 6}px, 0, 0)` },
        { opacity: 1, transform: "translate3d(0, 0, 0)" },
      ],
      { duration: 180, easing: "cubic-bezier(0.22, 1, 0.36, 1)", fill: "both" }
    );
    pane.__stepAnim.onfinish = () => { pane.__stepAnim = null; };
    pane.__stepAnim.oncancel = () => { pane.__stepAnim = null; };
  }

  _stepInDockEl(el) {
    if (!el || el.hidden || DS.reduced()) return;
    el.classList.remove("bar-dock-step-in");
    void el.offsetWidth;
    el.classList.add("bar-dock-step-in");
    clearTimeout(el.__dockStepT);
    el.__dockStepT = setTimeout(() => el.classList.remove("bar-dock-step-in"), 260);
  }

  _switch(mode, swipeDir = 0, { skipAnim = false } = {}) {
    if (!this._mode || this._mode === mode) return;
    const ids = this._pageIds();
    const prevMode = this._mode;
    const prevIdx = ids.indexOf(prevMode);
    const nextIdx = ids.indexOf(mode);
    const dir = swipeDir || (prevIdx >= 0 && nextIdx >= 0 ? (nextIdx > prevIdx ? 1 : -1) : 1);
    const prevMeta = this._pages?.get(prevMode);
    if (prevMeta?.onClose) { try { prevMeta.onClose(this); } catch { /* ignore */ } }
    if (prevMode === "custom" && mode !== "custom") this._clearCustom();
    const token = ++this._token;
    const animate = !this._wide() && !DS.reduced();
    const box = this._bar;
    const dockH0 = this._dock && !DS.reduced() ? this._dock.getBoundingClientRect().height : 0;
    const searchWasHidden = this._searchDock ? this._searchDock.hidden : true;
    const tabsWasHidden = this._tabsBox ? this._tabsBox.hidden : true;
    const actsWasHidden = this._actionsBox ? this._actionsBox.hidden : true;
    this._mode = mode;
    this._setPane(mode);
    this._animateDock(dockH0);
    if (!DS.reduced() && !skipAnim) {
      if (this._searchDock && searchWasHidden && !this._searchDock.hidden) this._stepInDockEl(this._searchDock);
      if (this._tabsBox && tabsWasHidden && !this._tabsBox.hidden) this._stepInDockEl(this._tabsBox);
      if (this._actionsBox && actsWasHidden && !this._actionsBox.hidden) this._stepInDockEl(this._actionsBox);
      const activePane = this._panel.querySelector(`[data-pane="${mode}"]`);
      this._stepInPaneItems(activePane, dir);
      DS.haptic?.("tick", this._panel);
    }
  }

  _initPageSwipe() {
    if (!this._panesBox) return;
    let pid = null, sx = 0, sy = 0, startT = 0, dx = 0, active = false;
    let paneEl = null, peerEl = null, peerMode = null, peerDir = 0, width = 1;
    let settling = false;

    const cleanup = () => {
      if (paneEl) {
        paneEl.classList.remove("is-swipe-active");
        paneEl.style.transform = "";
      }
      if (peerEl) {
        peerEl.classList.remove("is-swipe-peer");
        peerEl.style.transform = "";
        if (peerMode !== this._mode) peerEl.hidden = true;
      }
      this._panesBox.classList.remove("is-swiping");
      paneEl = null; peerEl = null; peerMode = null; peerDir = 0;
      pid = null; active = false; dx = 0; settling = false;
    };

    this._panesBox.addEventListener("pointerdown", (e) => {
      if (settling || !this._mode || this._mode === "custom" || e.button !== 0) return;
      if (e.target.closest("input, textarea, select, [data-no-swipe], .bar-sw")) return;
      const ids = this._pageIds();
      if (ids.length < 2) return;
      pid = e.pointerId;
      sx = e.clientX;
      sy = e.clientY;
      startT = performance.now();
      dx = 0;
      active = false;
      width = Math.max(200, this._panesBox.clientWidth || 320);
      paneEl = this._panel.querySelector(`[data-pane="${this._mode}"]`);
    });

    this._panesBox.addEventListener("pointermove", (e) => {
      if (settling || e.pointerId !== pid || !paneEl) return;
      const mx = e.clientX - sx;
      const my = e.clientY - sy;
      if (!active) {
        if (Math.abs(mx) < 10 && Math.abs(my) < 10) return;
        if (Math.abs(my) > Math.abs(mx) * 0.85) { cleanup(); return; }
        active = true;
        try { this._panesBox.setPointerCapture(pid); } catch {}
        this._panesBox.classList.add("is-swiping");
        paneEl.classList.add("is-swipe-active");
      }
      dx = mx;
      const ids = this._pageIds();
      const idx = ids.indexOf(this._mode);
      if (idx < 0) return;
      const dir = dx < 0 ? 1 : -1;
      const nextIdx = (idx + dir + ids.length) % ids.length;
      const nextMode = ids[nextIdx];
      if (nextMode !== peerMode) {
        if (peerEl) {
          peerEl.classList.remove("is-swipe-peer");
          peerEl.style.transform = "";
          if (peerMode !== this._mode) peerEl.hidden = true;
        }
        peerMode = nextMode;
        peerDir = dir;
        peerEl = this._panel.querySelector(`[data-pane="${peerMode}"]`);
        if (peerEl) {
          peerEl.hidden = false;
          peerEl.classList.add("is-swipe-peer");
        }
      }
      if (!DS.reduced()) {
        const clamped = Math.max(-width, Math.min(width, dx));
        paneEl.style.transform = `translate3d(${clamped.toFixed(1)}px, 0, 0)`;
        if (peerEl) {
          const peerX = clamped + peerDir * width;
          peerEl.style.transform = `translate3d(${peerX.toFixed(1)}px, 0, 0)`;
        }
      }
    });

    const endSwipe = (e) => {
      if (settling || e.pointerId !== pid) return;
      const wasActive = active;
      const mode = this._mode;
      const finalDx = dx;
      const targetMode = peerMode;
      const targetDir = peerDir;
      const curEl = paneEl;
      const nextEl = peerEl;
      const dt = Math.max(16, performance.now() - startT);
      const velocity = finalDx / dt; /* px/ms */
      if (!wasActive || e.type === "pointercancel" || !mode || mode === "custom" || !curEl) {
        cleanup();
        return;
      }
      const commit = Boolean(targetMode && targetMode !== mode && (
        Math.abs(finalDx) / width >= 0.24 ||
        (Math.abs(velocity) >= 0.42 && Math.sign(velocity) === Math.sign(finalDx))
      ));
      if (DS.reduced() || typeof curEl.animate !== "function") {
        cleanup();
        if (commit) this._switch(targetMode, targetDir, { skipAnim: true });
        return;
      }
      settling = true;
      const ease = "cubic-bezier(0.22, 1, 0.36, 1)";
      const dur = 260;
      const startCur = Math.max(-width, Math.min(width, finalDx));
      const endCur = commit ? -targetDir * width : 0;
      const anims = [
        curEl.animate(
          [{ transform: `translate3d(${startCur.toFixed(1)}px, 0, 0)` }, { transform: `translate3d(${endCur.toFixed(1)}px, 0, 0)` }],
          { duration: dur, easing: ease, fill: "forwards" }
        ),
      ];
      if (nextEl) {
        const startPeer = startCur + targetDir * width;
        const endPeer = commit ? 0 : targetDir * width;
        anims.push(
          nextEl.animate(
            [{ transform: `translate3d(${startPeer.toFixed(1)}px, 0, 0)` }, { transform: `translate3d(${endPeer.toFixed(1)}px, 0, 0)` }],
            { duration: dur, easing: ease, fill: "forwards" }
          )
        );
      }
      anims[0].onfinish = () => {
        anims.forEach((a) => { try { a.cancel(); } catch {} });
        cleanup();
        if (commit) {
          this._switch(targetMode, targetDir, { skipAnim: true });
          DS.haptic?.("select", this._panel);
        }
      };
      anims[0].oncancel = () => { cleanup(); };
    };

    this._panesBox.addEventListener("pointerup", endSwipe);
    this._panesBox.addEventListener("pointercancel", endSwipe);

    let wheelCool = 0;
    this._panesBox.addEventListener("wheel", (e) => {
      if (settling || !this._mode || this._mode === "custom") return;
      if (e.target.closest("input, textarea, select, [data-no-swipe]")) return;
      if (Math.abs(e.deltaX) < 28 || Math.abs(e.deltaX) <= Math.abs(e.deltaY) * 1.4) return;
      const now = performance.now();
      if (now < wheelCool) return;
      const ids = this._pageIds();
      if (ids.length < 2) return;
      const idx = ids.indexOf(this._mode);
      if (idx < 0) return;
      const dir = e.deltaX > 0 ? 1 : -1;
      const nextMode = ids[(idx + dir + ids.length) % ids.length];
      if (!nextMode || nextMode === this._mode) return;
      e.preventDefault();
      wheelCool = now + 420;
      this._switch(nextMode, dir);
      DS.haptic?.("select", this._panel);
    }, { passive: false });
  }

  _sideEdge() {
    const edge = this._bar?.dataset.edge || "bottom";
    if (edge === "left" || edge === "right") return edge;
    return getComputedStyle(document.documentElement).direction === "rtl" ? "right" : "left";
  }

  _sideKeyframes(first, last, edge, sideEdge) {
    const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
    const isVert = edge === "left" || edge === "right";
    const lw = Math.max(1, last.width);
    const lh = Math.max(1, last.height);

    if (isVert) {
      /* Vertical rail -> side window: unfold directly out of the bar along the same edge */
      const originX = sideEdge === "right" ? "100%" : "0%";
      const firstCY = first.top + first.height / 2;
      const originY = `${Math.round(clamp(((firstCY - last.top) / lh) * 100, 12, 88))}%`;
      const dx = sideEdge === "right" ? first.right - last.right : first.left - last.left;
      const dy = firstCY - (last.top + (lh * parseFloat(originY)) / 100);
      const sx = clamp(first.width / lw, 0.22, 0.92);
      const sy = clamp(first.height / lh, 0.3, 0.96);
      return {
        origin: `${originX} ${originY}`,
        from: { transform: `translate3d(${dx.toFixed(1)}px, ${dy.toFixed(1)}px, 0) scale(${sx.toFixed(3)}, ${sy.toFixed(3)})`, opacity: 0.72, borderRadius: "28px" },
        mid: { transform: "translate3d(0, 0, 0) scale(1.012, 1.006)", opacity: 1, borderRadius: "var(--r5, 24px)", offset: 0.76 },
        to: { transform: "translate3d(0, 0, 0) scale(1, 1)", opacity: 1, borderRadius: "var(--r5, 24px)" },
        closeTo: { transform: `translate3d(${dx.toFixed(1)}px, ${dy.toFixed(1)}px, 0) scale(${sx.toFixed(3)}, ${sy.toFixed(3)})`, opacity: 0, borderRadius: "28px" },
      };
    }

    /* Horizontal bar (top/bottom) -> side window: center-aligned originX so dx is exact */
    const fromTop = edge === "top";
    const originY = fromTop ? "0%" : "100%";
    const barCX = first.left + first.width / 2;
    const targetCX = last.left + lw / 2;
    const dx = clamp(barCX - targetCX, -window.innerWidth * 0.55, window.innerWidth * 0.55);
    const dy = fromTop ? (first.top - last.top) : (first.bottom - last.bottom);
    const sx = clamp(first.width / lw, 0.58, 1);
    const sy = clamp((first.height / lh) * 2.2, 0.22, 0.42);
    const shiftX = sideEdge === "right" ? -10 : 10;
    return {
      origin: `50% ${originY}`,
      from: { transform: `translate3d(${dx.toFixed(1)}px, ${dy.toFixed(1)}px, 0) scale(${sx.toFixed(3)}, ${sy.toFixed(3)})`, opacity: 0.65, borderRadius: "999px" },
      mid: { transform: `translate3d(${shiftX * 0.15}px, 0, 0) scale(1.01, 1.008)`, opacity: 1, borderRadius: "var(--r5, 24px)", offset: 0.78 },
      to: { transform: "translate3d(0, 0, 0) scale(1, 1)", opacity: 1, borderRadius: "var(--r5, 24px)" },
      closeTo: { transform: `translate3d(${(dx * 0.65).toFixed(1)}px, ${dy.toFixed(1)}px, 0) scale(${sx.toFixed(3)}, ${sy.toFixed(3)})`, opacity: 0, borderRadius: "999px" },
    };
  }

  _cancelBarSizeAnim() {
    this._sizeTok = (this._sizeTok || 0) + 1;
    if (this._sizeAnims) {
      this._sizeAnims.forEach((a) => { try { a.cancel(); } catch {} });
      this._sizeAnims = null;
    }
  }

  _animateBarSize(fn, { duration = 300, easing = "cubic-bezier(0.22, 1, 0.36, 1)", animate = true } = {}) {
    const bar = this._bar;
    const can = animate && bar && this.isConnected && !DS.reduced() && typeof bar.animate === "function"
      && !bar.matches(".is-dragging, .is-snapping, .is-morphing, .is-side-morphing")
      && !document.body.classList.contains("bar-is-morphing-side")
      && !(this._wide() && document.body.classList.contains("bar-side-open"));
    if (!can) {
      this._cancelBarSizeAnim();
      return fn();
    }
    const clampR = (el, r) => Math.min(parseFloat(getComputedStyle(el).borderRadius) || 0, Math.min(r.width, r.height) / 2);
    const first = bar.getBoundingClientRect();
    const firstR = clampR(bar, first);
    this._cancelBarSizeAnim();
    const tok = this._sizeTok;
    const res = fn();
    if (first.width < 1 || first.height < 1) return res;
    const last = bar.getBoundingClientRect();
    const lastR = clampR(bar, last);
    if (last.width < 1 || last.height < 1) return res;
    if (
      Math.abs(last.width - first.width) < 1 &&
      Math.abs(last.height - first.height) < 1 &&
      Math.abs(last.left - first.left) < 1 &&
      Math.abs(last.top - first.top) < 1 &&
      Math.abs(lastR - firstR) < 0.5
    ) return res;

    /* Probe CSS position at old size under new anchoring to preserve centering transforms */
    const pw = bar.style.width, ph = bar.style.height;
    bar.style.width = `${first.width.toFixed(1)}px`;
    bar.style.height = `${first.height.toFixed(1)}px`;
    const atStart = bar.getBoundingClientRect();
    bar.style.width = pw;
    bar.style.height = ph;
    const dx = first.left - atStart.left;
    const dy = first.top - atStart.top;

    const anims = [
      bar.animate(
        [
          { width: `${first.width.toFixed(1)}px`, height: `${first.height.toFixed(1)}px`, borderRadius: `${firstR.toFixed(1)}px` },
          { width: `${last.width.toFixed(1)}px`, height: `${last.height.toFixed(1)}px`, borderRadius: `${lastR.toFixed(1)}px` },
        ],
        { duration, easing }
      ),
    ];
    if (Math.abs(dx) >= 0.5 || Math.abs(dy) >= 0.5) {
      anims.push(
        bar.animate(
          [
            { transform: `translate3d(${dx.toFixed(1)}px, ${dy.toFixed(1)}px, 0)` },
            { transform: "translate3d(0, 0, 0)" },
          ],
          { duration, easing, composite: "add" }
        )
      );
    }
    this._sizeAnims = anims;
    const clear = () => { if (this._sizeTok === tok) this._sizeAnims = null; };
    anims[0].onfinish = clear;
    anims[0].oncancel = clear;
    return res;
  }

  _stepIn(el) {
    if (!el) return;
    el.classList.remove("is-stepping-in");
    if (DS.reduced()) return;
    void el.offsetWidth;
    el.classList.add("is-stepping-in");
    clearTimeout(el.__stepT);
    el.__stepT = setTimeout(() => el.classList.remove("is-stepping-in"), 240);
  }

  _cancelSideAnim() {
    clearTimeout(this._sideSettleT);
    this._sideSettleT = null;
    if (this._sideAnim) {
      this._sideAnim.forEach((a) => { try { a.cancel(); } catch {} });
      this._sideAnim = null;
    }
    if (this._sideChoreo) {
      this._sideChoreo.forEach((a) => { try { a.cancel(); } catch {} });
      this._sideChoreo = null;
    }
    this._panel?.classList.remove("is-side-choreo");
  }

  _clearStripStep() {
    if (this._stripStepAnims) {
      this._stripStepAnims.forEach((a) => { try { a.cancel(); } catch {} });
      this._stripStepAnims = null;
    }
  }

  _stepInStripItems(baseDelay = 30) {
    this._clearStripStep();
    if (!this._strip || DS.reduced()) return [];
    const items = [...this._strip.querySelectorAll(".bar-brand, .bar-link, .bar-subl, .bar-tools .bar-btn")]
      .filter((el) => !el.hidden && el.offsetParent !== null && typeof el.animate === "function");
    const anims = items.map((el, i) => {
      const anim = el.animate(
        [
          { opacity: 0, transform: "translate3d(0, 7px, 0) scale(0.92)" },
          { opacity: 1, transform: "translate3d(0, 0, 0) scale(1)" },
        ],
        {
          duration: 185,
          delay: baseDelay + Math.min(i * 18, 96),
          easing: "cubic-bezier(0.22, 1, 0.36, 1)",
          fill: "backwards",
        }
      );
      anim.onfinish = () => {
        if (this._stripStepAnims) {
          this._stripStepAnims = this._stripStepAnims.filter((x) => x !== anim);
          if (!this._stripStepAnims.length) this._stripStepAnims = null;
        }
      };
      return anim;
    });
    this._stripStepAnims = anims.length ? anims : null;
    return anims;
  }

  _shellMorph(bar, first, last, r0, r1, duration = 340) {
    const dx = first.left - last.left;
    const dy = first.top - last.top;
    return bar.animate(
      [
        {
          transform: `translate3d(${dx.toFixed(1)}px, ${dy.toFixed(1)}px, 0)`,
          width: `${first.width.toFixed(1)}px`,
          height: `${first.height.toFixed(1)}px`,
          borderRadius: `${r0}px`,
          offset: 0,
        },
        {
          transform: "translate3d(0, 0, 0)",
          width: `${last.width.toFixed(1)}px`,
          height: `${last.height.toFixed(1)}px`,
          borderRadius: typeof r1 === "number" ? `${r1}px` : r1,
          offset: 1,
        },
      ],
      { duration, easing: "cubic-bezier(0.2, 1, 0.3, 1)", fill: "both" }
    );
  }

  _dockSlide(up = true) {
    if (!this._dock || DS.reduced() || typeof this._dock.animate !== "function") return null;
    try { this._dockSlideAnim?.cancel(); } catch {}
    const frames = up
      ? [
          { translate: "0 120%", scale: "0.96", opacity: 0 },
          { translate: "0 0", scale: "1", opacity: 1 },
        ]
      : [
          { translate: "0 0", scale: "1", opacity: 1 },
          { translate: "0 120%", scale: "0.96", opacity: 0 },
        ];
    const anim = this._dock.animate(
      frames,
      up
        ? { duration: 340, delay: 45, easing: "cubic-bezier(0.22, 1.12, 0.36, 1)", fill: "backwards" }
        : { duration: 150, easing: "ease-in", fill: "forwards" }
    );
    this._dockSlideAnim = anim;
    const clear = () => { if (this._dockSlideAnim === anim) this._dockSlideAnim = null; };
    anim.onfinish = clear;
    anim.oncancel = clear;
    return anim;
  }

  _open(mode) {
    const token = ++this._token;
    const wide = this._wide();
    this._clearStripStep();
    this._mode = mode;
    if (!this._opener) this._opener = (mode === "contents" && this._contentsBtn) ? this._contentsBtn : this._settingsBtn;
    document.body.classList.add("bar-card-open");
    this._setPane(mode);

    if (wide) {
      const sideEdge = this._sideEdge();
      const bar = this._bar;
      const side = this._side;
      const first = bar.getBoundingClientRect();
      this._cancelBarSizeAnim();
      this._cancelSideAnim();
      this._clearFlip();
      this._clearStripStep();
      side.dataset.side = sideEdge;
      document.body.dataset.barSide = sideEdge;
      /* Mount panel into sidebar ONCE at frame 0 — never reparented or re-rendered */
      if (this._panel.parentElement !== side) side.appendChild(this._panel);
      this._morph.hidden = true;
      side.style.cssText = "";
      side.hidden = false;
      side.classList.add("is-open", "is-flipping");
      side.classList.remove("is-waiting");
      document.body.classList.add("bar-side-open");
      this._fit();
      void side.offsetWidth;
      const last = side.getBoundingClientRect();
      const canAnim = !DS.reduced() && typeof side.animate === "function" && last.width > 0 && last.height > 0 && first.width > 0 && first.height > 0;

      if (!canAnim) {
        side.classList.remove("is-flipping");
        this._scrollToPane(mode, true);
        this._focusPanel();
        return;
      }

      document.body.classList.add("bar-is-morphing-side");
      this._panel.classList.add("is-handoff");
      const rPill = Math.round(Math.min(first.width, first.height) / 2);
      const shellAnim = this._shellMorph(side, first, last, rPill, "var(--r5, 24px)", 320);
      const fromX = sideEdge === "right" ? 14 : -14;
      const panelAnim = this._panel.animate(
        [
          { opacity: 0, transform: `translate3d(${fromX}px, 0, 0) scale(0.97)`, offset: 0 },
          { opacity: 0.35, transform: `translate3d(${(fromX * 0.45).toFixed(1)}px, 0, 0) scale(0.985)`, offset: 0.25 },
          { opacity: 1, transform: "translate3d(0, 0, 0) scale(1)", offset: 0.72 },
          { opacity: 1, transform: "translate3d(0, 0, 0) scale(1)", offset: 1 },
        ],
        { duration: 320, easing: "cubic-bezier(0.2, 1, 0.3, 1)", fill: "both" }
      );
      this._dockSlide(true);
      this._sideAnim = [shellAnim, panelAnim];

      const doneOpenSide = () => {
        if (token !== this._token) return;
        const oldAnims = this._sideAnim;
        this._sideAnim = null;
        /* Same component stays open — zero reparenting, zero bar flash, zero re-render */
        side.classList.remove("is-flipping");
        document.body.classList.remove("bar-is-morphing-side");
        oldAnims?.forEach?.((a) => { try { a.cancel(); } catch {} });
        this._scrollToPane(mode, true);
        requestAnimationFrame(() => {
          if (token === this._token) this._panel.classList.remove("is-handoff");
        });
        this._focusPanel();
      };
      shellAnim.onfinish = doneOpenSide;
      shellAnim.oncancel = () => { if (token === this._token) doneOpenSide(); };
      return;
    }

    /* small screens: unified single-element WAAPI morph with in-flight crossfade */
    const bar = this._bar;
    const first = bar.getBoundingClientRect();
    this._cancelBarSizeAnim();
    this._clearFlip();
    this._mobAnim?.forEach?.((a) => { try { a.cancel(); } catch {} });
    this._mobAnim = null;
    this._panel.classList.add("is-handoff");
    this._morph.hidden = false;
    this._morph.appendChild(this._panel);
    bar.classList.add("is-morphing", "is-expanded");
    this._scrim.classList.add("is-open");
    this._release = DS.trapFocus(this._morph, () => this.close());
    if (DS.reduced() || typeof bar.animate !== "function") {
      bar.classList.remove("is-morphing");
      this._panel.classList.remove("is-handoff");
      this._measure();
      this._scrollToPane(mode, true);
      this._focusPanel();
      return;
    }
    void bar.offsetHeight;
    const last = bar.getBoundingClientRect();
    const r0 = Math.round(Math.min(first.width, first.height) / 2);
    bar.style.cssText = `left:${last.left}px;top:${last.top}px;right:auto;bottom:auto;width:${last.width}px;height:${last.height}px;border-radius:var(--r5);transform:translate3d(0,0,0);overflow:hidden;`;
    bar.classList.add("is-emptying");
    bar.classList.remove("is-morphing");

    const openAnim = this._shellMorph(bar, first, last, r0, "var(--r5)", 340);
    const stripAnim = this._strip.animate(
      [
        { opacity: 1, transform: "scale(1)" },
        { opacity: 0, transform: "scale(0.92)" },
      ],
      { duration: 110, easing: "ease-out", fill: "both" }
    );
    const panelAnim = this._panel.animate(
      [
        { opacity: 0, transform: "translate3d(0, 10px, 0) scale(0.97)", offset: 0 },
        { opacity: 0.25, transform: "translate3d(0, 5px, 0) scale(0.985)", offset: 0.25 },
        { opacity: 1, transform: "translate3d(0, 0, 0) scale(1)", offset: 0.75 },
        { opacity: 1, transform: "translate3d(0, 0, 0) scale(1)", offset: 1 },
      ],
      { duration: 340, easing: "cubic-bezier(0.2, 1, 0.3, 1)", fill: "both" }
    );
    this._dockSlide(true);
    this._mobAnim = [openAnim, stripAnim, panelAnim];

    const doneOpen = () => {
      if (token !== this._token) return;
      this._mobAnim?.forEach?.((a) => { try { a.cancel(); } catch {} });
      this._mobAnim = null;
      bar.classList.remove("is-emptying");
      bar.style.cssText = "";
      this._clearFlip();
      this._measure();
      this._scrollToPane(mode, true);
      this._panel.classList.remove("is-handoff");
      this._focusPanel();
    };
    openAnim.onfinish = doneOpen;
    openAnim.oncancel = () => { if (token === this._token) doneOpen(); };
  }

  close(returnFocus = true) {
    if (!this._mode) return;
    if (this._search && document.activeElement === this._search) {
      try { this._search.blur(); } catch {}
    }
    this._clearCustom();
    const token = ++this._token;
    const opener = this._opener || ((this._mode === "contents" && this._contentsBtn) ? this._contentsBtn : this._settingsBtn);
    this._opener = null;
    const wide = this._wide();
    this._mode = null;
    if (this._contentsBtn) this._contentsBtn.setAttribute("aria-expanded", "false");
    if (this._settingsBtn) this._settingsBtn.setAttribute("aria-expanded", "false");
    document.body.classList.remove("bar-card-open");
    this._scrim.classList.remove("is-open");
    this._release?.(false);
    this._release = null;

    const finish = () => {
      if (token !== this._token) return;
      this._mobAnim?.forEach?.((a) => { try { a.cancel(); } catch {} });
      this._mobAnim = null;
      this._bar.classList.add("is-morphing");
      this._bar.classList.remove("is-expanded", "is-emptying");
      this._bar.style.cssText = "";
      this._morph.style.cssText = "";
      this._morph.hidden = true;
      this._hold.appendChild(this._panel);
      this._panel.classList.remove("is-handoff");
      void this._bar.offsetWidth;
      this._bar.classList.remove("is-morphing");
      if (returnFocus && opener) opener.focus();
      this._fit();
    };

    if (wide || !this._bar.classList.contains("is-expanded")) {
      const bar = this._bar;
      const side = this._side;
      const sideOpen = !side.hidden && side.classList.contains("is-open");
      const first = sideOpen ? side.getBoundingClientRect() : bar.getBoundingClientRect();
      this._cancelSideAnim();
      this._cancelBarSizeAnim();
      this._mobAnim?.forEach?.((a) => { try { a.cancel(); } catch {} });
      this._mobAnim = null;
      this._clearStripStep();
      this._strip.style.cssText = "";

      /* Reveal floating bar underneath cleanly with transitions suppressed to measure exact resting rect */
      document.body.classList.remove("bar-side-open");
      delete document.body.dataset.barSide;
      bar.classList.add("is-morphing");
      bar.classList.remove("is-expanded", "is-side-morphing", "is-emptying");
      bar.style.cssText = "";
      this._morph.hidden = true;
      this._fit();
      void bar.offsetWidth;
      const targetBar = bar.getBoundingClientRect();
      bar.classList.remove("is-morphing");

      const doneWide = () => {
        if (token !== this._token) return;
        const oldAnims = this._sideAnim;
        this._sideAnim = null;
        side.classList.remove("is-open", "is-flipping", "is-waiting");
        side.style.cssText = "";
        side.hidden = true;
        document.body.classList.remove("bar-is-morphing-side");
        this._hold.appendChild(this._panel);
        this._panel.classList.remove("is-handoff", "is-side-choreo");
        oldAnims?.forEach?.((a) => { try { a.cancel(); } catch {} });
        this._fit();
      };

      const canAnim = sideOpen && !DS.reduced() && typeof side.animate === "function" && first.width > 0 && first.height > 0 && targetBar.width > 0 && targetBar.height > 0;
      if (!canAnim) {
        doneWide();
      } else {
        document.body.classList.add("bar-is-morphing-side");
        side.classList.add("is-flipping");
        side.style.left = `${targetBar.left}px`;
        side.style.top = `${targetBar.top}px`;
        side.style.right = "auto";
        side.style.bottom = "auto";
        side.style.width = `${targetBar.width}px`;
        side.style.height = `${targetBar.height}px`;
        const rEnd = Math.round(Math.min(targetBar.width, targetBar.height) / 2);
        side.style.borderRadius = `${rEnd}px`;
        side.style.transform = "translate3d(0, 0, 0)";
        this._panel.classList.add("is-handoff");

        const shellAnim = this._shellMorph(side, first, targetBar, 24, rEnd, 260);
        const sideFade = side.animate(
          [
            { opacity: 1, offset: 0 },
            { opacity: 1, offset: 0.45 },
            { opacity: 0, offset: 1 },
          ],
          { duration: 260, easing: "ease-out", fill: "both" }
        );
        const panelClose = this._panel.animate(
          [
            { opacity: 1, transform: "scale(1)" },
            { opacity: 0, transform: "scale(0.96)" },
          ],
          { duration: 85, easing: "ease-out", fill: "both" }
        );
        const dockClose = this._dockSlide(false);
        this._stepInStripItems(28);
        this._sideAnim = [shellAnim, sideFade, panelClose, dockClose].filter(Boolean);
        shellAnim.onfinish = doneWide;
        shellAnim.oncancel = doneWide;
      }
    } else if (DS.reduced()) {
      finish();
    } else {
      const bar = this._bar;
      const first = bar.getBoundingClientRect();
      /* Cancel prior morph animations BEFORE measuring so strip scale(0.92) never pollutes target width */
      this._cancelBarSizeAnim();
      this._mobAnim?.forEach?.((a) => { try { a.cancel(); } catch {} });
      this._mobAnim = null;
      this._clearStripStep();
      this._strip.style.cssText = "";
      /* measure the pill cleanly with transitions suppressed */
      bar.classList.add("is-morphing");
      bar.classList.remove("is-expanded", "is-emptying");
      this._morph.hidden = true;
      bar.style.cssText = "";
      this._fit();
      void bar.offsetWidth;
      const last = bar.getBoundingClientRect();
      this._panel.classList.add("is-handoff");
      bar.classList.add("is-expanded", "is-emptying");
      this._morph.hidden = false;
      const rPill = Math.round(Math.min(last.width, last.height) / 2);
      bar.style.cssText = `left:${last.left}px;top:${last.top}px;right:auto;bottom:auto;width:${last.width}px;height:${last.height}px;border-radius:${rPill}px;transform:translate3d(0,0,0);overflow:hidden;`;
      void bar.offsetHeight;
      bar.classList.remove("is-morphing");

      const closeAnim = this._shellMorph(bar, first, last, 24, rPill, 260);
      const panelClose = this._panel.animate(
        [
          { opacity: 1, transform: "scale(1)" },
          { opacity: 0, transform: "scale(0.96)" },
        ],
        { duration: 85, easing: "ease-out", fill: "both" }
      );
      this._stepInStripItems(28);
      this._mobAnim = [closeAnim, panelClose];
      closeAnim.onfinish = finish;
      closeAnim.oncancel = finish;
    }
    if (returnFocus && opener && !this._bar.classList.contains("is-expanded")) opener.focus();
  }

  /* the viewport crossed 720px while the panel was open: rehome it */
  _remount() {
    if (!this._mode) { this._fit(); return; }
    const mode = this._mode;
    this._token++;
    this._cancelBarSizeAnim();
    this._clearStripStep();
    this._sideAnim?.forEach?.((a) => { try { a.cancel(); } catch {} });
    this._sideAnim = null;
    this._mobAnim?.forEach?.((a) => { try { a.cancel(); } catch {} });
    this._mobAnim = null;
    this._panel.classList.remove("is-handoff");
    try { this._dockAnim?.cancel(); } catch {}
    this._dockAnim = null;
    this._release?.(false);
    this._release = null;
    this._bar.classList.add("is-morphing");
    this._bar.classList.remove("is-expanded", "is-side-morphing", "is-emptying");
    this._bar.style.cssText = "";
    this._morph.style.cssText = "";
    this._morph.hidden = true;
    this._scrim.classList.remove("is-open");
    this._side.classList.remove("is-open", "is-flipping", "is-waiting");
    this._side.style.transformOrigin = "";
    this._side.hidden = true;
    document.body.classList.remove("bar-side-open", "bar-card-open", "bar-is-morphing-side");
    this._hold.appendChild(this._panel);
    this._mode = null;
    this._fit();
    void this._bar.offsetWidth;
    this._bar.classList.remove("is-morphing");
    this._open(mode);
  }

  _focusPanel() {
    const t = this._panel.querySelector(`[data-pane-tab="${this._mode}"]`);
    const target = this._mode === "custom"
      ? (this._customPane?.querySelector('button:not([disabled]),a[href],input:not([disabled]),select,textarea,[tabindex]:not([tabindex="-1"])') || this._panel)
      : (t || this._panel);
    setTimeout(() => target?.focus({ preventScroll: true }), 40);
  }

  /* Standardized declarative pop-up / side-window pages */
  _discoverPages() {
    document.querySelectorAll("template[data-bar-page]").forEach((tpl) => {
      const id = tpl.id || tpl.dataset.barPage || "";
      if (!id || this._pages.has(id)) return;
      this.registerPage({
        id,
        label: tpl.dataset.label || id,
        icon: tpl.dataset.icon || "",
        searchable: tpl.hasAttribute("data-searchable"),
        content: tpl.content.cloneNode(true),
      });
    });
  }

  registerPage({ id, label, icon, content, searchable = false, onOpen = null, onClose = null } = {}) {
    const pid = String(id || "").trim().toLowerCase().replace(/[^a-z0-9_-]/g, "-");
    if (!pid || !this._panesBox || !this._tabsBox) return false;
    if (this._pages.has(pid)) this.removePage(pid);
    const pane = document.createElement("div");
    pane.className = "bar-pane bar-pane-user";
    pane.dataset.pane = pid;
    pane.setAttribute("role", "tabpanel");
    pane.id = `${this._pid}-pane-${pid}`;
    pane.setAttribute("aria-labelledby", `${this._pid}-tab-${pid}`);
    pane.hidden = true;
    if (content instanceof Node) pane.appendChild(content);
    else if (content != null) pane.innerHTML = String(content);
    this._panesBox.appendChild(pane);

    const tab = document.createElement("button");
    tab.className = "bar-tab";
    tab.type = "button";
    tab.dataset.paneTab = pid;
    tab.setAttribute("role", "tab");
    tab.setAttribute("aria-selected", "false");
    tab.setAttribute("aria-controls", pane.id);
    tab.id = `${this._pid}-tab-${pid}`;
    tab.tabIndex = -1;
    tab.innerHTML = `${icon && ICONS[icon] ? ICONS[icon] : ""}<span>${escBar(label || pid)}</span>`;
    this._tabsBox.appendChild(tab);

    this._pages.set(pid, { id: pid, label: label || pid, searchable: Boolean(searchable), onOpen, onClose, pane, tab });
    DS.wire?.(pane);
    this._syncTabs();
    return true;
  }

  removePage(id) {
    const pid = String(id || "").trim().toLowerCase().replace(/[^a-z0-9_-]/g, "-");
    const meta = this._pages.get(pid);
    if (!meta) return false;
    if (this._mode === pid) this._switch("contents");
    meta.pane?.remove();
    meta.tab?.remove();
    this._pages.delete(pid);
    this._syncTabs();
    return true;
  }

  openPage(id) {
    const pid = String(id || "").trim().toLowerCase().replace(/[^a-z0-9_-]/g, "-");
    if (pid === "contents") return this.openContents();
    if (pid === "settings") return this.openSettings();
    if (!this._pages.has(pid)) return false;
    if (!this._mode) this._open(pid);
    else if (this._mode !== pid) this._switch(pid);
    return true;
  }

  _clearCustom() {
    if (!this._custom) return;
    const { onClose } = this._custom;
    this._custom = null;
    try { onClose?.(); } catch { /* ignore */ }
    if (this._customPane) this._customPane.innerHTML = "";
    if (this._actionsBox) { this._actionsBox.innerHTML = ""; this._actionsBox.hidden = true; }
    if (this._tabsBox) this._tabsBox.hidden = false;
  }

  isCustomOpen(id) {
    return this._mode === "custom" && (!id || this._custom?.id === String(id));
  }

  openCustomPanel({ id, title, content, actions, opener, onClose } = {}) {
    if (!this._customPane) return false;
    const cid = id ? String(id) : "custom";
    if (this.isCustomOpen(cid)) { this.close(); return false; }
    this._clearCustom();
    this._custom = { id: cid, title: title || "Panel", onClose: typeof onClose === "function" ? onClose : null };
    this._customPane.innerHTML = "";
    this._customPane.setAttribute("aria-label", this._custom.title);
    if (title) {
      const h = document.createElement("h3");
      h.className = "bar-custom-title h3";
      h.style.margin = "0 0 10px";
      h.textContent = String(title);
      this._customPane.appendChild(h);
    }
    if (content instanceof Node) this._customPane.appendChild(content);
    else if (content != null) {
      const wrap = document.createElement("div");
      wrap.className = "bar-custom-body";
      wrap.innerHTML = String(content);
      this._customPane.appendChild(wrap);
    }
    if (this._actionsBox) {
      this._actionsBox.innerHTML = "";
      if (actions instanceof Node) this._actionsBox.appendChild(actions);
      else if (Array.isArray(actions)) actions.forEach((n) => { if (n instanceof Node) this._actionsBox.appendChild(n); });
      else if (actions != null) this._actionsBox.innerHTML = String(actions);
    }
    this._opener = opener || document.activeElement || null;
    const reveal = () => {
      if (this._mode === "custom") {
        if (!this._wide()) {
          this._animateBarSize(() => this._setPane("custom"), { duration: 280 });
        } else {
          this._setPane("custom");
        }
        this._stepIn(this._customPane);
        this._focusPanel();
      } else if (this._mode) {
        this._switch("custom");
        this._focusPanel();
      } else {
        this._open("custom");
      }
    };
    const origin = this._recentTrigger(opener);
    if (origin && !this._mode) {
      this._lastTrigger = null;
      this.slamFrom(origin, reveal);
    } else {
      reveal();
    }
    return true;
  }

  openContents() {
    const mode = this._noIndex ? "settings" : "contents";
    if (this._mode !== mode) this._toggle(mode);
  }
  openSettings() { if (this._mode !== "settings") this._toggle("settings"); }
}

if (!customElements.get("lrdl-bar")) customElements.define("lrdl-bar", LrdlBar);
