/* LRDL v9 - <lrdl-bar>: the floating bar. Top and bottom only.
   One horizontal glass pill with the brand, the page's sections, a
   contents card and a settings card. No side rail, no drag, no lane. */

import { DS } from "./runtime.js";

const escBar = (v) => String(v ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

const ICONS = {
  list: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8 6h13M8 12h13M8 18h13M3 6h.01M3 12h.01M3 18h.01"/></svg>',
  gear: '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .34 1.87l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.7 1.7 0 0 0-1.87-.34 1.7 1.7 0 0 0-1 1.55V21a2 2 0 1 1-4 0v-.09a1.7 1.7 0 0 0-1.11-1.55 1.7 1.7 0 0 0-1.87.34l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.7 1.7 0 0 0 .34-1.87 1.7 1.7 0 0 0-1.55-1H3a2 2 0 1 1 0-4h.09a1.7 1.7 0 0 0 1.55-1.11 1.7 1.7 0 0 0-.34-1.87l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.7 1.7 0 0 0 1.87.34h.08A1.7 1.7 0 0 0 10 3.09V3a2 2 0 1 1 4 0v.09a1.7 1.7 0 0 0 1 1.55 1.7 1.7 0 0 0 1.87-.34l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.7 1.7 0 0 0-.34 1.87v.08a1.7 1.7 0 0 0 1.55 1H21a2 2 0 1 1 0 4h-.09a1.7 1.7 0 0 0-1.55 1Z"/></svg>',
  close: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18"/></svg>',
};

class LrdlBar extends HTMLElement {
  connectedCallback() {
    if (this.__init) return;
    this.__init = true;
    this._build();
    this._place(this._savedEdge(), false);
    this._spy();
    this._fit();
    document.fonts?.ready?.then(() => this._fit());

    this._onResize = () => this._fit();
    addEventListener("resize", this._onResize, { passive: true });
    this._onScroll = () => this._updateActive();
    addEventListener("scroll", this._onScroll, { passive: true });
    /* a page that assembles or changes later keeps the bar honest */
    const main = document.querySelector("main") || document.body;
    this._obs = new MutationObserver(() => {
      if (this._obsQueued) return;
      this._obsQueued = true;
      requestAnimationFrame(() => { this._obsQueued = false; this.refresh(); });
    });
    this._obs.observe(main, { childList: true, subtree: true });
    document.addEventListener("click", (e) => {
      if (!this.contains(e.target) && !this._cards.some((c) => c.contains(e.target))) this.close();
    });
    document.addEventListener("keydown", (e) => {
      if (e.key === "Escape" && this._openCard) { e.preventDefault(); this.close(); }
    });
    this.refresh();
  }

  disconnectedCallback() {
    removeEventListener("resize", this._onResize);
    removeEventListener("scroll", this._onScroll);
    this._obs?.disconnect();
  }

  /* ── build ─────────────────────────────────────────────────────────── */
  _build() {
    const brand = this.getAttribute("brand") || "Site";
    const href = this.getAttribute("href") || "#top";
    const label = this.getAttribute("label") || "Site";
    const mark = this.getAttribute("mark") || brand.slice(0, 1);
    const id = (suffix) => `bar-${(this.id || "main")}-${suffix}`;

    this.innerHTML = `
      <nav class="bar" data-edge="top" aria-label="${escBar(label)}">
        <a class="bar-brand" href="${escBar(href)}">
          <span class="bar-mark" aria-hidden="true">${escBar(mark)}</span>
          <span class="bar-brand-text">${escBar(brand)}</span>
        </a>
        <div class="bar-links"></div>
        <div class="bar-tools">
          <button class="bar-btn" type="button" data-bar-contents aria-expanded="false" aria-controls="${id("contents")}" aria-label="Contents" title="Contents">${ICONS.list}</button>
          <button class="bar-btn" type="button" data-bar-settings aria-expanded="false" aria-controls="${id("settings")}" aria-label="Settings" title="Settings">${ICONS.gear}</button>
        </div>
      </nav>
      <div class="bar-card" id="${id("contents")}" data-edge="top" aria-label="Contents" role="region" hidden>
        <div class="bar-card-head"><b>Contents</b><button class="bar-close" type="button" data-bar-close aria-label="Close">${ICONS.close}</button></div>
        <ul class="bar-list" data-bar-outline></ul>
      </div>
      <div class="bar-card" id="${id("settings")}" data-edge="top" aria-label="Settings" role="region" hidden>
        <div class="bar-card-head"><b>Settings</b><button class="bar-close" type="button" data-bar-close aria-label="Close">${ICONS.close}</button></div>
        <div class="bar-set">
          <div class="bar-set-group"><span class="bar-set-label">Theme</span><div class="bar-set-chips" data-set="theme">
            ${this._chip("auto", "Auto")}${this._chip("light", "Light")}${this._chip("dark", "Dark")}
          </div></div>
          <div class="bar-set-group"><span class="bar-set-label">Bar edge</span><div class="bar-set-chips" data-set="edge">
            ${this._chip("top", "Top")}${this._chip("bottom", "Bottom")}
          </div></div>
          <div class="bar-set-group"><span class="bar-set-label">Motion</span><div class="bar-set-chips" data-set="motion">
            ${this._chip("on", "Full")}${this._chip("off", "Reduced")}
          </div></div>
          <div class="bar-set-group"><span class="bar-set-label">Contrast</span><div class="bar-set-chips" data-set="contrast">
            ${this._chip("normal", "Default")}${this._chip("more", "High")}
          </div></div>
          <div class="bar-set-group"><span class="bar-set-label">Palette</span><div class="bar-set-chips" data-set="palette">
            ${this._chip("default", "Cream")}${this._chip("blueprint", "Blueprint")}${this._chip("newsprint", "Newsprint")}${this._chip("forest", "Forest")}
          </div></div>
          <p class="bar-note">The bar sits on the top or bottom edge only. Preferences are remembered in this browser.</p>
        </div>
      </div>`;

    this._bar = this.querySelector(".bar");
    this._cards = [...this.querySelectorAll(".bar-card")];
    this._contents = this.querySelector('[aria-controls$="contents"], [data-bar-contents]');
    this._settings = this.querySelector("[data-bar-settings]");

    this._contents.addEventListener("click", () => this._toggle(this._settings, this.querySelector('[id$="contents"]'), this._contents));
    this._settings.addEventListener("click", () => this._toggle(this._contents, this.querySelector('[id$="settings"]'), this._settings));
    this.querySelectorAll("[data-bar-close]").forEach((b) => b.addEventListener("click", () => this.close()));
    this.querySelector('[data-set="edge"]')?.addEventListener("click", (e) => {
      const chip = e.target.closest("[data-chip]");
      if (chip) this._place(chip.dataset.chip, true);
    });
    document.querySelectorAll('[data-set="theme"] [data-chip]').forEach(() => {});
    this.querySelector('[data-set="theme"]')?.addEventListener("click", (e) => {
      const chip = e.target.closest("[data-chip]");
      if (!chip) return;
      const v = chip.dataset.chip;
      DS.prefs.set("theme", v === "auto" ? null : v);
      if (v === "auto") delete document.documentElement.dataset.theme;
      this._syncSettings();
    });
    this.querySelector('[data-set="motion"]')?.addEventListener("click", (e) => {
      const chip = e.target.closest("[data-chip]");
      if (!chip) return;
      DS.prefs.set("motion", chip.dataset.chip === "off" ? "off" : null);
      this._syncSettings();
    });
    this.querySelector('[data-set="contrast"]')?.addEventListener("click", (e) => {
      const chip = e.target.closest("[data-chip]");
      if (!chip) return;
      DS.prefs.set("contrast", chip.dataset.chip === "more" ? "more" : null);
      this._syncSettings();
    });
    this.querySelector('[data-set="palette"]')?.addEventListener("click", (e) => {
      const chip = e.target.closest("[data-chip]");
      if (!chip) return;
      DS.prefs.set("palette", chip.dataset.chip === "default" ? null : chip.dataset.chip);
      this._syncSettings();
    });
    this._syncSettings();

    /* deep links in the contents card close it after the jump */
    this.querySelector("[data-bar-outline]")?.addEventListener("click", (e) => {
      if (e.target.closest("a")) this.close();
    });
  }

  _chip(value, label) {
    return `<button class="bar-chip" type="button" data-chip="${value}" aria-pressed="false">${label}</button>`;
  }

  /* ── the section list ──────────────────────────────────────────────── */
  refresh() {
    if (!this._bar) return;
    const sections = [...document.querySelectorAll("main section[id], main article[id], main [data-nav]")]
      .filter((s) => !s.closest(".bar, .bar-card, dialog"));
    const items = this.getAttribute("items");
    const entries = items
      ? items.split(";").map((r) => r.split("|").map((x) => x.trim())).filter((r) => r[0])
      : sections.map((s) => [
        s.dataset.nav || s.querySelector("h1, h2, h3")?.textContent.trim() || s.id,
        `#${s.id}`,
      ]);
    const entriesWithSubs = items ? entries.map((e) => ({ label: e[0], href: e[1] || "#", subs: [] })) : entries.map((e, i) => ({
      label: e[0],
      href: e[1],
      subs: [...(sections[i]?.querySelectorAll("h3[id]") || [])].map((h) => ({ label: h.textContent.trim(), href: `#${h.id}` })),
    }));

    this._entries = entriesWithSubs;
    const links = this.querySelector(".bar-links");
    if (links) {
      links.innerHTML = entriesWithSubs.map((e, i) => `<a class="bar-link" href="${e.href}" data-short="${(e.label || "").slice(0, 1)}" data-i="${i}"><span class="bar-link-label">${e.label}</span></a>`).join("");
    }
    const outline = this.querySelector("[data-bar-outline]");
    if (outline) {
      outline.innerHTML = entriesWithSubs.map((e, i) => `<li><a href="${e.href}" data-i="${i}"><span class="bar-n">${String(i + 1).padStart(2, "0")}</span>${e.label}</a>${e.subs.map((s) => `<a class="bar-sub" href="${s.href}">${s.label}</a>`).join("")}</li>`).join("");
    }
    this._updateActive();
    this._fit();
  }

  _updateActive() {
    if (!this._entries?.length) return;
    const targets = this._entries.map((e) => (e.href.startsWith("#") ? document.getElementById(e.href.slice(1)) : null));
    let active = 0;
    const line = 120;
    targets.forEach((t, i) => {
      if (t && t.getBoundingClientRect().top <= line) active = i;
    });
    this.querySelectorAll(".bar-link").forEach((a) => {
      if (Number(a.dataset.i) === active) a.setAttribute("aria-current", "page");
      else a.removeAttribute("aria-current");
    });
    this.querySelectorAll(".bar-list a:not(.bar-sub)").forEach((a) => {
      if (Number(a.dataset.i) === active) a.setAttribute("aria-current", "true");
      else a.removeAttribute("aria-current");
    });
  }

  /* ── edge ──────────────────────────────────────────────────────────── */
  _savedEdge() {
    const saved = (() => { try { return localStorage.getItem("v9-bar-edge"); } catch { return null; } })();
    if (saved === "top" || saved === "bottom") return saved;
    return innerWidth >= 1025 ? "top" : "bottom";
  }

  _place(edge, save) {
    const e = edge === "bottom" ? "bottom" : "top";
    if (this._bar) this._bar.dataset.edge = e;
    this._cards.forEach((c) => { c.dataset.edge = e; });
    document.body.dataset.barEdge = e;
    document.body.classList.add("has-bar");
    if (save) { try { localStorage.setItem("v9-bar-edge", e); } catch { /* ignore */ } }
    this._syncSettings();
    requestAnimationFrame(() => this._measure());
  }

  _measure() {
    if (!this._bar) return;
    const h = this._bar.getBoundingClientRect().height;
    document.documentElement.style.setProperty("--bar-h", `${Math.round(h)}px`);
  }

  /* ── fit: keep as many links as fit; the brand text goes last ─────── */
  _fit() {
    if (!this._bar) return;
    const bar = this._bar;
    bar.classList.remove("is-mid", "is-compact");
    const links = [...bar.querySelectorAll(".bar-link")];
    links.forEach((l) => { l.hidden = false; });
    const max = innerWidth - 16;
    const fits = () => bar.scrollWidth <= max;
    this._measure();
    for (let i = links.length - 1; i >= 0 && !fits(); i--) links[i].hidden = true;
    if (!fits()) bar.classList.add("is-mid");
    bar.classList.toggle("is-compact", links.length > 0 && links.every((l) => l.hidden));
    this._measure();
  }

  /* ── the cards ─────────────────────────────────────────────────────── */
  _toggle(otherBtn, card, btn) {
    if (!card) return;
    if (this._openCard === card) { this.close(); return; }
    this.close(false);
    card.hidden = false;
    card.dataset.edge = this._bar.dataset.edge;
    void card.offsetWidth;
    card.classList.add("is-open");
    btn.setAttribute("aria-expanded", "true");
    otherBtn?.setAttribute("aria-expanded", "false");
    this._openCard = card;
    this._openBtn = btn;
    this._release = DS.trapFocus(card, () => this.close());
  }

  close(returnFocus = true) {
    if (!this._openCard) return;
    const card = this._openCard;
    card.classList.remove("is-open");
    setTimeout(() => { if (!card.classList.contains("is-open")) card.hidden = true; }, 240);
    this._openBtn?.setAttribute("aria-expanded", "false");
    this._release?.();
    if (!returnFocus) {
      /* the opener already took focus via trapFocus; nothing else to do */
    }
    this._openCard = null;
    this._openBtn = null;
  }

  openContents() { this._toggle(this._settings, this.querySelector('[id$="contents"]'), this._contents); }
  openSettings() { this._toggle(this._contents, this.querySelector('[id$="settings"]'), this._settings); }

  _syncSettings() {
    const p = DS.prefs.all();
    const current = {
      theme: p.theme || "auto",
      edge: this._bar?.dataset.edge || this._savedEdge(),
      motion: p.motion === "off" ? "off" : "on",
      contrast: p.contrast === "more" ? "more" : "normal",
      palette: p.palette || "default",
    };
    for (const [set, value] of Object.entries(current)) {
      this.querySelectorAll(`[data-set="${set}"] [data-chip]`).forEach((chip) => {
        chip.setAttribute("aria-pressed", String(chip.dataset.chip === value));
      });
    }
  }
}

if (!customElements.get("lrdl-bar")) customElements.define("lrdl-bar", LrdlBar);
