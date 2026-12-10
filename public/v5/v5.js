/* ══ LRDL v5 — one line per component ═════════════════════════════════════
   The authoring layer. Import the design system (one stylesheet + this
   script), then write a page as one tag per component:

     <lrdl-section title="Work" lead="Things that got out.">
       <lrdl-grid>
         <lrdl-sticker num="01" title="Bloo" text="An Android client."></lrdl-sticker>
       </lrdl-grid>
     </lrdl-section>

   Each tag is a thin wrapper over the same factories the sites already use
   (window.UI), so v5 adds no look of its own: it makes the markup terse and
   predictable. Compound components collect their children and emit the
   canonical design-system markup, so the runtime (tabs, sliders, carousels,
   folds, likes…) keeps working exactly as it does on the main site.

   Every host is `display: contents`: the rendered child is the layout, the
   tag is just the name you write. */
(() => {
  "use strict";
  const UI = window.UI;
  if (!UI) { console.error("v5 needs ui.js loaded first"); return; }

  const esc = (v) => String(v ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const attr = (el, name, fallback = "") => el.getAttribute(name) ?? fallback;
  const has = (el, name) => el.hasAttribute(name);
  const rich = (v) => esc(v).replace(/\*([^*]+)\*/g, "<em>$1</em>");
  const list = (v) => String(v ?? "").split("|").map((x) => x.trim()).filter(Boolean);
  const pairs = (v) => String(v ?? "").split(";").map((r) => r.split("|").map((c) => c.trim())).filter((r) => r.length && r[0] !== "");

  // the animations that ship with the library: `name` picks one, `src` takes
  // any other JSON. Declared before the first tag: a define() can upgrade an
  // element already on the page synchronously, which reads this.
  const LOTTIE_NAMES = {
    pulse: "/lrdl/lottie/pulse.json", spin: "/lrdl/lottie/spin.json",
    heart: "/lrdl/lottie/heart.json", check: "/lrdl/lottie/check.json",
    wave: "/lrdl/lottie/wave.json",
  };

  // ── base element: renders once, keeps children as the slot ─────────────
  const defined = [];
  function define(tag, render) {
    if (customElements.get(tag)) return;
    class El extends HTMLElement {
      connectedCallback() {
        if (this.__rendered || this.__waiting) return;
        // A script in the body can upgrade a host before the parser has put
        // its children in. Wait for the document when that is possible.
        if (document.readyState === "loading") {
          this.__waiting = true;
          document.addEventListener("DOMContentLoaded", () => { this.__waiting = false; this.__upgrade(); }, { once: true });
          return;
        }
        this.__upgrade();
      }
      __upgrade() {
        if (this.__rendered || !this.isConnected) return;
        this.__rendered = true;
        const kids = this.innerHTML.trim();
        // The children are real nodes, possibly already upgraded. Hand the
        // render a marker instead of their HTML, then move the *same* nodes
        // into the marker: re-parsing rendered markup would upgrade it again
        // and nest a component inside itself.
        const nodes = [...this.childNodes];
        const slot = "v5-slot-" + Math.random().toString(36).slice(2, 8);
        // compound components read their children before replacing them
        const html = render(this, `<i data-v5-slot="${slot}"></i>`);
        if (html == null) { this.style.display = "none"; return; } // consumed by the parent
        this.style.display = "contents";
        this.innerHTML = html;
        const marker = this.querySelector(`[data-v5-slot="${slot}"]`);
        if (marker && nodes.length) marker.replaceWith(...nodes);
        // the standard attributes every tag shares: shadow="none|s|l" and
        // cls="…" reach the rendered root(s), not the invisible host.
        const std = ["shadow", "pad", "radius"];
        const cls = this.getAttribute("cls");
        [...this.children].forEach((el) => {
          // the real box behind a display:contents host: the floating bar
          // dodges these, so every component is a carrier, not just the ones
          // the older factories stamped with data-lrdl
          el.setAttribute("data-v5-root", "");
          std.forEach((k) => { const v = this.getAttribute(k); if (v) el.setAttribute("data-" + k, v); });
          if (cls) el.classList.add(...cls.split(/\s+/).filter(Boolean));
        });
      }
    }
    customElements.define(tag, El);
    defined.push(tag);
  }

  // a small built-in set, so a section can say icon="parts" instead of
  // carrying raw SVG path markup in an attribute
  const NAV_ICONS = {
    top: '<path d="M12 19V5M5 12l7-7 7 7"/>',
    parts: '<path d="M4 4h7v7H4zM13 4h7v7h-7zM4 13h7v7H4zM13 13h7v7h-7z"/>',
    forms: '<path d="M4 6h16M4 12h10M4 18h7"/>',
    lang: '<path d="m8 5 4 14M4 9h12M14 5l4 14M10 15h8"/>',
    media: '<rect x="3" y="5" width="18" height="14" rx="2"/><path d="m10 9 5 3-5 3z"/>',
    data: '<ellipse cx="12" cy="6" rx="8" ry="3"/><path d="M4 6v6c0 1.7 3.6 3 8 3s8-1.3 8-3V6M4 12v6c0 1.7 3.6 3 8 3s8-1.3 8-3v-6"/>',
    more: '<circle cx="5" cy="12" r="1.6"/><circle cx="12" cy="12" r="1.6"/><circle cx="19" cy="12" r="1.6"/>',
    doc: '<path d="M6 3h8l4 4v14H6zM14 3v4h4M9 12h6M9 16h6"/>',
    heart: '<path d="M12 20S4 14.5 4 9.5A4.5 4.5 0 0 1 12 6a4.5 4.5 0 0 1 8 3.5C20 14.5 12 20 12 20z"/>',
  };
  const navIcon = (v) => NAV_ICONS[v] || v;

  // ── layout ─────────────────────────────────────────────────────────────
  define("lrdl-section", (a, kids) => {
    const index = attr(a, "num") || attr(a, "index");
    const title = attr(a, "title");
    const lead = attr(a, "lead");
    const eyebrow = attr(a, "eyebrow") || attr(a, "kicker");
    return UI.section({
      id: attr(a, "id"), index, kicker: eyebrow, title, lead,
      body: `<div class="stack">${kids}</div>`,
      nav: attr(a, "nav") || title,
      action: attr(a, "action"),
      note: attr(a, "note"),
      icon: navIcon(attr(a, "icon")),
    });
  });

  define("lrdl-hero", (a, kids) => {
    const eyebrow = attr(a, "eyebrow");
    const display = attr(a, "display") || attr(a, "title");
    const lead = attr(a, "lead");
    return `<section class="section v5-hero"${attr(a, "id") ? ` id="${esc(attr(a, "id"))}"` : ""} data-nav="Top"${attr(a, "icon") ? ` data-icon="${esc(navIcon(attr(a, "icon")))}"` : ""}><div class="wrap">`
      + (eyebrow ? `<p class="masthead" data-lrdl><span class="masthead-dot" aria-hidden="true"></span>${esc(eyebrow)}</p>` : "")
      + `<h1 class="display" data-lrdl>${rich(display)}</h1>`
      + (lead ? `<p class="lede" data-lrdl>${esc(lead)}</p>` : "")
      + (kids ? `<div class="cluster" data-lrdl>${kids}</div>` : "")
      + `</div></section>`;
  });

  define("lrdl-grid", (a, kids) => {
    const n = attr(a, "cols");
    return `<div class="auto-grid${n ? " g" + esc(n) : ""}" data-n="${a.children.length || ""}">${kids}</div>`;
  });
  define("lrdl-stack", (a, kids) => `<div class="stack${attr(a, "tight") === "1" ? " tight" : ""}">${kids}</div>`);
  define("lrdl-cluster", (a, kids) => `<div class="cluster">${kids || attr(a, "items")}</div>`);
  define("lrdl-row", (a, kids) => UI.row({
    lead: attr(a, "lead"), label: attr(a, "label"), sub: attr(a, "sub"),
    body: kids, trail: attr(a, "trail"), icon: attr(a, "icon"),
    glyph: has(a, "glyph"), cls: attr(a, "cls"),
  }));
  define("lrdl-actions", (a, kids) => `<div class="hero-actions" data-lrdl>${kids || attr(a, "items")}</div>`);
  define("lrdl-group", (a, kids) => UI.group({
    title: attr(a, "title"), meta: attr(a, "meta"), lead: attr(a, "lead"),
    body: `<div class="auto-grid" data-cols="${esc(attr(a, "cols", "3"))}">${kids}</div>`,
  }));
  define("lrdl-marquee", (a) => UI.marquee(list(attr(a, "text"))));

  // ── surfaces ──────────────────────────────────────────────────────────
  define("lrdl-panel", (a, kids) => UI.panel({
    id: attr(a, "id"), kicker: attr(a, "eyebrow") || attr(a, "kicker"), title: attr(a, "title"),
    body: `<div class="stack tight">${attr(a, "text") ? `<p>${esc(attr(a, "text"))}</p>` : ""}${kids}</div>`,
    cls: attr(a, "cls"), actions: attr(a, "actions"),
  }));
  define("lrdl-box", (a, kids) => UI.panel({
    title: attr(a, "title"),
    body: `<div class="stack tight">${attr(a, "text") ? `<p>${esc(attr(a, "text"))}</p>` : ""}${kids}</div>`,
    cls: attr(a, "cls"),
  }));
  define("lrdl-card", (a) => UI.card({ variant: "surface", title: attr(a, "title"), body: attr(a, "text"), cls: attr(a, "cls") }));
  define("lrdl-sticker", (a) => UI.card({
    variant: "work", num: attr(a, "num"), title: attr(a, "title"),
    body: attr(a, "text") || attr(a, "body"),
    links: attr(a, "href") ? [{ href: attr(a, "href"), label: attr(a, "link", "Open") }] : [],
    cls: "sticker",
  }));
  define("lrdl-callout", (a, kids) => `<div class="callout" data-lrdl${attr(a, "tone") ? ` data-tone="${esc(attr(a, "tone"))}"` : ""}><b>${esc(attr(a, "title"))}</b>${attr(a, "text") ? `<p>${esc(attr(a, "text"))}</p>` : ""}${kids}</div>`);
  define("lrdl-quote", (a) => UI.quote({ text: attr(a, "text"), cite: attr(a, "cite"), role: attr(a, "role") }));
  define("lrdl-stat", (a) => UI.stat({ label: attr(a, "label"), value: attr(a, "value") || 0, tone: attr(a, "tone", "mint"), id: attr(a, "id") }));
  define("lrdl-metric", (a) => `<div class="metric"><b>${esc(attr(a, "value"))}</b><span>${esc(attr(a, "label"))}</span></div>`);
  define("lrdl-metrics", (a, kids) => `<div class="metrics" data-lrdl>${kids}</div>`);
  define("lrdl-empty", (a) => UI.empty({ icon: attr(a, "icon", "∅"), title: attr(a, "title"), body: attr(a, "text") }));
  define("lrdl-skeleton", (a) => UI.skeleton({ lines: Number(attr(a, "lines")) || 3, media: has(a, "media") }));
  define("lrdl-avatar", (a) => UI.avatar(attr(a, "name") || attr(a, "text") || "?", attr(a, "size")));
  define("lrdl-avatars", (a) => UI.avatarGroup(list(attr(a, "names")), Number(attr(a, "max")) || 3));
  define("lrdl-badge", (a) => UI.badge({ text: attr(a, "text") || attr(a, "label"), tone: attr(a, "tone", "neutral"), dot: has(a, "dot") }));
  define("lrdl-tag", (a) => UI.tag(attr(a, "text") || attr(a, "label"), attr(a, "tone") ? "tag-" + attr(a, "tone") : ""));
  define("lrdl-kbd", (a) => UI.kbd(attr(a, "text")));
  define("lrdl-alert", (a) => UI.alert({ tone: attr(a, "tone", "info"), title: attr(a, "title"), body: attr(a, "text"), icon: attr(a, "icon") }));
  define("lrdl-block", (a, kids) => UI.block({ id: attr(a, "id"), title: attr(a, "title"), body: kids, actions: attr(a, "actions"), tone: attr(a, "tone"), cls: attr(a, "cls") }));
  define("lrdl-cta", (a, kids) => UI.cta({ title: attr(a, "title"), body: attr(a, "text"), actions: kids }));
  define("lrdl-bottombar", (a) => UI.bottombar({ id: attr(a, "id", "brandbar"), name: attr(a, "name"), accent: attr(a, "accent"), href: attr(a, "href"), actions: attr(a, "actions"), label: attr(a, "label"), hidden: has(a, "hidden") }));

  // ── text ──────────────────────────────────────────────────────────────
  define("lrdl-text", (a) => `<p>${esc(attr(a, "text"))}</p>`);
  define("lrdl-lede", (a) => `<p class="lede">${esc(attr(a, "text"))}</p>`);
  define("lrdl-meta", (a) => `<p class="meta">${esc(attr(a, "text"))}</p>`);
  define("lrdl-h3", (a) => `<h3 class="h3">${esc(attr(a, "text") || attr(a, "title"))}</h3>`);
  define("lrdl-title", (a) => `<h2 class="h2">${esc(attr(a, "text"))}</h2>`);
  define("lrdl-eyebrow", (a) => `<span class="kicker">${esc(attr(a, "text"))}</span>`);
  define("lrdl-code", (a) => UI.code({ lang: attr(a, "language", "text"), code: attr(a, "text"), copy: attr(a, "copy") !== "0" }));
  define("lrdl-divider", (a) => UI.divider({ subtle: has(a, "subtle"), label: attr(a, "label") }));
  define("lrdl-display", (a) => UI.display({
    as: attr(a, "as", "h1"), id: attr(a, "id"), cls: attr(a, "cls"),
    title: attr(a, "title"), lines: list(attr(a, "lines")).map((text) => ({ text })),
  }));
  define("lrdl-masthead", (a) => UI.masthead({ label: attr(a, "label"), parts: list(attr(a, "parts")) }));
  define("lrdl-sectionhead", (a) => UI.sectionHead({
    index: attr(a, "num") || attr(a, "index"), kicker: attr(a, "eyebrow"), title: attr(a, "title"),
    lead: attr(a, "lead"), note: attr(a, "note"), action: attr(a, "action"), heading: attr(a, "heading", "h2"),
  }));
  define("lrdl-icon", (a) => UI.icon(
    attr(a, "path") || (attr(a, "d") ? `<path d="${esc(attr(a, "d"))}"/>` : ""),
    { size: Number(attr(a, "size")) || 22, label: attr(a, "label") },
  ));
  define("lrdl-list", (a) => UI.list({ items: list(attr(a, "items")), ordered: has(a, "ordered") }));
  define("lrdl-spacer", (a) => UI.spacer({ size: attr(a, "size", "var(--s4)") }));

  // ── controls ──────────────────────────────────────────────────────────
  const button = (a) => {
    const kind = attr(a, "kind");
    const cls = ["btn", kind === "ghost" && "btn-ghost", kind === "sun" && "btn-sun",
      attr(a, "size") === "sm" && "btn-sm", attr(a, "size") === "lg" && "btn-lg", attr(a, "cls")].filter(Boolean).join(" ");
    const label = attr(a, "text") || attr(a, "label");
    const href = attr(a, "href");
    return href ? `<a class="${cls}" href="${esc(href)}">${esc(label)}</a>` : `<button class="${cls}" type="button">${esc(label)}</button>`;
  };
  define("lrdl-btn", button);
  define("lrdl-button", button);
  define("lrdl-link", (a) => `<a href="${esc(attr(a, "href", "#"))}">${esc(attr(a, "text") || attr(a, "label"))}</a>`);
  define("lrdl-field", (a) => UI.field({
    id: attr(a, "id"), label: attr(a, "label"), name: attr(a, "name"), type: attr(a, "type", "text"),
    value: attr(a, "value"), placeholder: attr(a, "placeholder"), hint: attr(a, "hint"), required: has(a, "required"),
  }));
  define("lrdl-select", (a) => UI.select({
    id: attr(a, "id"), inputId: attr(a, "input"), name: attr(a, "name"), value: attr(a, "value"),
    options: list(attr(a, "options")).map((o) => { const c = o.indexOf(":"); return c > -1 ? { id: o.slice(0, c).trim(), label: o.slice(c + 1).trim() } : { id: o, label: o }; }),
  }));
  define("lrdl-switch", (a) => UI.switch({ id: attr(a, "id"), label: attr(a, "label"), hint: attr(a, "hint"), checked: has(a, "checked"), setting: attr(a, "setting") }));
  define("lrdl-check", (a) => UI.checkbox({ id: attr(a, "id"), label: attr(a, "label"), hint: attr(a, "hint"), checked: has(a, "checked") }));
  define("lrdl-progress", (a) => UI.progress({ id: attr(a, "id"), value: Number(attr(a, "value")) || 0, label: attr(a, "label") }));
  define("lrdl-rating", (a) => UI.rating({ id: attr(a, "id"), value: Number(attr(a, "value")) || 0, max: Number(attr(a, "max")) || 5, label: attr(a, "label", "Rating") }));
  define("lrdl-slider", (a) => {
    const labels = list(attr(a, "steps"));
    const value = Math.max(0, Math.min(100, Number(attr(a, "value")) || 0));
    const steps = labels.map((label, i) => ({ value: Math.round((i / Math.max(1, labels.length - 1)) * 100), label, hint: "" }));
    return UI.slider({
      id: attr(a, "id"), inputId: (attr(a, "id") || "sl") + "-value", name: attr(a, "name"),
      min: 0, max: 100, value, label: attr(a, "label", "Value"),
      steps, variant: steps.length > 1 ? "fixed" : "dynamic",
    });
  });
  define("lrdl-segmented", (a) => UI.segmented({
    kind: attr(a, "kind", "view"), value: attr(a, "value"),
    options: list(attr(a, "options")).map((o) => { const c = o.indexOf(":"); return c > -1 ? { id: o.slice(0, c).trim(), label: o.slice(c + 1).trim() } : { id: o, label: o }; }),
  }));
  define("lrdl-tabs", (a, kids) => {
    const tabs = [...a.querySelectorAll("lrdl-tab")].map((t) => ({
      id: attr(t, "id") || attr(t, "title"),
      label: attr(t, "title") || attr(t, "text"),
      active: has(t, "active"),
    }));
    const panels = new Map([...a.querySelectorAll("lrdl-tabpanel")].map((p) => [attr(p, "id"), p.innerHTML]));
    return UI.tabs({
      id: attr(a, "id", "tabs"),
      active: (tabs.find((t) => t.active) || {}).id || "",
      tabs: tabs.map((t) => ({ id: t.id, label: t.label, body: panels.get(t.id) || "" })),
    });
  });
  define("lrdl-tab", () => null); // consumed by lrdl-tabs; stays inert standalone
  define("lrdl-tabpanel", () => null);
  define("lrdl-fold", (a, kids) => UI.fold({ id: attr(a, "id"), title: attr(a, "title") || attr(a, "text"), body: kids, open: has(a, "open") }));
  define("lrdl-modal", (a, kids) => {
    const id = attr(a, "id") || "v5-modal-" + Math.random().toString(36).slice(2, 8);
    const trigger = attr(a, "trigger");
    return (trigger ? `<button class="btn" type="button" data-open-modal="${esc(id)}">${esc(trigger)}</button>` : "")
      + UI.modal({ id, title: attr(a, "title"), body: kids });
  });
  define("lrdl-toast", (a) => `<div class="toast ${esc(attr(a, "tone", "ok"))}" role="status" data-lrdl><span>${esc(attr(a, "text"))}</span></div>`);

  // ── media / data ─────────────────────────────────────────────────────
  define("lrdl-photo", (a) => UI.photoTile({ src: attr(a, "src"), alt: attr(a, "alt", attr(a, "label")), label: attr(a, "label"), meta: attr(a, "meta") }));
  define("lrdl-image", (a) => UI.media({ src: attr(a, "src"), alt: attr(a, "alt"), ratio: attr(a, "ratio", "16 / 9"), caption: attr(a, "caption") }));
  define("lrdl-audio", (a) => UI.audioPlayer({ src: attr(a, "src"), title: attr(a, "title"), artist: attr(a, "artist"), art: attr(a, "art") }));
  define("lrdl-player", (a) => UI.mediaPlayer({ title: attr(a, "title"), artist: attr(a, "artist"), art: attr(a, "art"), time: attr(a, "time", "0:00"), total: attr(a, "total", "3:00") }));
  define("lrdl-file", (a) => UI.fileViewer({ src: attr(a, "src"), thumb: attr(a, "thumb"), name: attr(a, "name"), kind: attr(a, "kind", "other"), size: attr(a, "size"), note: attr(a, "note") }));
  define("lrdl-gitem", (a) => UI.photoTile({ src: attr(a, "img") || attr(a, "src"), alt: attr(a, "alt", attr(a, "label")), label: attr(a, "label"), meta: attr(a, "meta") }));
  const carousel = (a) => {
    const fromKids = [...a.querySelectorAll("lrdl-gitem")].map((g) => ({
      src: attr(g, "video") || attr(g, "audio") || attr(g, "img") || attr(g, "src"),
      type: attr(g, "video") ? "video" : attr(g, "audio") ? "audio" : undefined,
      poster: attr(g, "poster"), ratio: Number(attr(g, "ratio")) || 1.6,
      label: attr(g, "label"), meta: attr(g, "meta"),
    }));
    const ratio = Number(attr(a, "ratio")) || 0;
    const items = (fromKids.length ? fromKids : list(attr(a, "items")).map((src) => ({ src })))
      .map((it) => ({ ...it, ratio: it.ratio || ratio || undefined }));
    const html = UI.photoCarousel({ id: attr(a, "id"), items, label: attr(a, "label", "Media") });
    // wrap: float it in the prose so the text flows around it
    if (has(a, "wrap")) {
      return `<div class="v5-carousel-inline v5-carousel-wrap" data-inline data-side="${esc(attr(a, "side", "right"))}"`
        + `${attr(a, "width") ? ` style="--wrap-w:${esc(attr(a, "width"))}"` : ""}>${html}</div>`;
    }
    // inline: keep the carousel in the text flow instead of full-bleed
    return has(a, "inline") ? `<div class="v5-carousel-inline" data-inline>${html}</div>` : html;
  };
  define("lrdl-carousel", carousel);
  define("lrdl-gallery", carousel);
  define("lrdl-table", (a) => UI.table({ head: list(attr(a, "head")), rows: pairs(attr(a, "rows")) }));
  define("lrdl-steps", (a) => {
    const fromKids = [...a.querySelectorAll("lrdl-step")].map((s) => ({ title: attr(s, "title"), body: attr(s, "body") }));
    const items = fromKids.length ? fromKids : pairs(attr(a, "items")).map((r) => ({ title: r[0], body: r[1] }));
    return UI.steps({ items });
  });
  define("lrdl-step", () => null); // consumed by lrdl-steps
  define("lrdl-timeline", (a) => {
    const fromKids = [...a.querySelectorAll("lrdl-titem")].map((t) => ({ title: attr(t, "title"), meta: attr(t, "meta"), now: has(t, "now") }));
    return UI.timeline({ items: fromKids.length ? fromKids : pairs(attr(a, "items")).map((r) => ({ title: r[0], meta: r[1], now: r[2] === "now" })) });
  });
  define("lrdl-titem", () => null); // consumed by lrdl-timeline
  define("lrdl-activity", (a) => UI.activity({ items: pairs(attr(a, "items")).map((r) => ({ text: r[0], time: r[1] || "", now: r[2] === "now" })) }));
  define("lrdl-chat", (a) => {
    const fromKids = [...a.querySelectorAll("lrdl-msg")].map((m) => ({ name: attr(m, "name"), text: attr(m, "text"), me: has(m, "me"), typing: has(m, "typing") }));
    const messages = fromKids.length ? fromKids : pairs(attr(a, "messages")).map((r) => ({ name: r[0], text: r[1], me: r[2] === "me" }));
    return UI.chat({ messages });
  });
  define("lrdl-msg", () => null); // consumed by lrdl-chat
  define("lrdl-datagrid", (a) => UI.datagrid({
    columns: list(attr(a, "columns")).map((label) => ({ label: label.replace(/#$/, ""), num: /#$/.test(label) })),
    rows: pairs(attr(a, "rows")), sum: attr(a, "sum"),
    search: attr(a, "search", "Filter rows…"), label: attr(a, "label", "Table"),
    cls: has(a, "wide") ? "dg-wide" : "",
  }));
  define("lrdl-chart", (a) => UI.chart({ kind: attr(a, "kind", "bars"), key: attr(a, "key"), label: attr(a, "label"), unit: attr(a, "unit"), note: attr(a, "note", "Last 12 hours"), cls: has(a, "wide") ? "chart-wide" : "" }));
  define("lrdl-integration", (a) => UI.integration({ key: attr(a, "key"), service: attr(a, "service"), icon: attr(a, "icon"), title: attr(a, "title"), value: attr(a, "value"), detail: attr(a, "detail"), state: attr(a, "state"), href: attr(a, "href") }));
  define("lrdl-pager", (a) => UI.pager({ pages: Number(attr(a, "pages")) || 5, page: Number(attr(a, "page")) || 1, label: attr(a, "label", "Pages") }));
  define("lrdl-crumbs", (a) => UI.crumbs({ items: list(attr(a, "items")) }));
  define("lrdl-spark", (a) => UI.spark({ values: String(attr(a, "values") || "").split(",").filter(Boolean), label: attr(a, "label", "Trend") }));
  define("lrdl-bars", (a) => UI.bars({ values: String(attr(a, "values") || "").split(",").filter(Boolean), label: attr(a, "label", "Bars") }));
  define("lrdl-donut", (a) => UI.donut({ value: Number(attr(a, "value")) || 0, max: Number(attr(a, "max")) || 100, label: attr(a, "label"), unit: attr(a, "unit", "%") }));
  define("lrdl-counter", (a) => UI.counter({ value: attr(a, "value", "0"), label: attr(a, "label"), note: attr(a, "note") }));
  define("lrdl-eq", (a) => UI.eq({ bars: Number(attr(a, "bars")) || 7, label: attr(a, "label") }));
  define("lrdl-like", (a) => UI.like({ count: attr(a, "count", "0"), label: attr(a, "label", "Nice"), id: attr(a, "id") }));
  define("lrdl-swatches", (a) => UI.swatches({ colors: list(attr(a, "colors")), note: attr(a, "note") }));

  // ── more layout: split, sidebar, scroller, contents ──────────────────
  define("lrdl-split", (a, kids) => {
    const ratio = attr(a, "ratio");
    return `<div class="v5-split${ratio === "2:1" ? " give-first" : ratio === "1:2" ? " give-last" : ""}">${kids}</div>`;
  });
  define("lrdl-sidebar", (a, kids) => `<div class="v5-sidebar${has(a, "flip") ? " flip" : ""}">${kids}</div>`);
  define("lrdl-scroller", (a, kids) => `<div class="v5-scroller">${kids}</div>`);
  define("lrdl-toc", (a) => `<nav class="v5-toc" aria-label="${esc(attr(a, "label", attr(a, "title", "Contents")))}"><b>${esc(attr(a, "title", "Contents"))}</b><ol>${pairs(attr(a, "items")).map((r) => `<li><a href="${esc(r[1] || "#")}">${esc(r[0])}</a></li>`).join("")}</ol></nav>`);

  // ── more content: figure, video, details, definition list ────────────
  define("lrdl-figure", (a) => `<figure class="v5-figure"><img src="${esc(attr(a, "src"))}" alt="${esc(attr(a, "alt"))}" loading="lazy" decoding="async">${attr(a, "caption") ? `<figcaption>${esc(attr(a, "caption"))}</figcaption>` : ""}</figure>`);
  define("lrdl-video", (a) => `<figure class="v5-figure"><video controls playsinline preload="metadata"${attr(a, "poster") ? ` poster="${esc(attr(a, "poster"))}"` : ""} src="${esc(attr(a, "src"))}"></video>${attr(a, "caption") ? `<figcaption>${esc(attr(a, "caption"))}</figcaption>` : ""}</figure>`);
  define("lrdl-details", (a, kids) => `<details class="v5-details"${has(a, "open") ? " open" : ""}><summary>${esc(attr(a, "title") || attr(a, "text"))}</summary><div class="v5-details-body">${kids}</div></details>`);
  define("lrdl-dl", (a) => `<dl class="v5-dl">${pairs(attr(a, "items")).map((r) => `<div><dt>${esc(r[0])}</dt><dd>${esc(r[1] || "")}</dd></div>`).join("")}</dl>`);

  // ── more controls: textarea, radio, chip, pill, fab ───────────────────
  define("lrdl-textarea", (a) => `<label class="v5-textarea"><span>${esc(attr(a, "label"))}</span><textarea name="${esc(attr(a, "name"))}" rows="${Number(attr(a, "rows")) || 4}" placeholder="${esc(attr(a, "placeholder"))}">${esc(attr(a, "value"))}</textarea>${attr(a, "hint") ? `<small>${esc(attr(a, "hint"))}</small>` : ""}</label>`);
  define("lrdl-radio", (a) => `<label class="check v5-radio" data-lrdl><input type="radio" name="${esc(attr(a, "name", "choice"))}"${has(a, "checked") ? " checked" : ""}><span class="check-box" aria-hidden="true"></span><span class="check-text"><b>${esc(attr(a, "label"))}</b>${attr(a, "hint") ? `<small>${esc(attr(a, "hint"))}</small>` : ""}</span></label>`);
  define("lrdl-chip", (a) => {
    const label = esc(attr(a, "text") || attr(a, "label"));
    const cls = `chip${has(a, "on") ? " is-on" : ""}`;
    return attr(a, "href") ? `<a class="${cls}" href="${esc(attr(a, "href"))}">${label}</a>` : `<button class="${cls}" type="button">${label}</button>`;
  });
  define("lrdl-pill", (a) => `<a class="pill" href="${esc(attr(a, "href", "#"))}">${esc(attr(a, "text") || attr(a, "label"))}</a>`);
  define("lrdl-fab", (a) => `<button class="v5-fab${has(a, "inline") ? " inline" : ""}" type="button" aria-label="${esc(attr(a, "label", "Action"))}">${esc(attr(a, "text", "+"))}</button>`);

  // ── more feedback: tooltip, banner, snackbar ──────────────────────────
  define("lrdl-tooltip", (a) => `<span class="v5-tip" tabindex="0" data-tip="${esc(attr(a, "tip"))}">${esc(attr(a, "text"))}</span>`);
  define("lrdl-banner", (a) => `<div class="v5-banner" role="status"><span>${esc(attr(a, "text"))}</span>${attr(a, "action") ? `<a class="v5-banner-act" href="${esc(attr(a, "href", "#"))}">${esc(attr(a, "action"))}</a>` : ""}</div>`);
  define("lrdl-snackbar", (a) => `<div class="v5-snackbar" role="status"><span>${esc(attr(a, "text"))}</span>${attr(a, "action") ? `<button type="button">${esc(attr(a, "action"))}</button>` : ""}</div>`);

  // ── more data: kpi, legend, meter, gauge ───────────────────────────────
  define("lrdl-kpi", (a) => `<div class="v5-kpi"${attr(a, "dir") ? ` data-dir="${esc(attr(a, "dir"))}"` : ""}><small>${esc(attr(a, "label"))}</small><b>${esc(attr(a, "value"))}</b><span>${esc(attr(a, "note"))}</span></div>`);
  define("lrdl-legend", (a) => `<div class="v5-legend">${pairs(attr(a, "items")).map((r) => `<span><i style="--c:${esc(r[1] || "var(--mint)")}"></i>${esc(r[0])}</span>`).join("")}</div>`);
  define("lrdl-meter", (a) => `<div class="v5-meter"><div class="v5-meter-head"><span>${esc(attr(a, "label"))}</span><span>${Number(attr(a, "value")) || 0}%</span></div>${UI.progress({ value: Number(attr(a, "value")) || 0, label: attr(a, "label", "Value") })}</div>`);
  define("lrdl-gauge", (a) => UI.donut({ value: Number(attr(a, "value")) || 0, max: Number(attr(a, "max")) || 100, label: attr(a, "label"), unit: attr(a, "unit", "%") }));

  // ── page structure: head, footer, center, embed ───────────────────────
  define("lrdl-pagehead", (a) => `<header class="v5-pagehead${has(a, "sticky") ? " sticky" : ""}"><a class="v5-brand" href="${esc(attr(a, "href", "#"))}">${esc(attr(a, "brand"))}</a><nav aria-label="Primary">${pairs(attr(a, "links")).map((r) => `<a href="${esc(r[1] || "#")}">${esc(r[0])}</a>`).join("")}</nav></header>`);
  define("lrdl-footer", (a) => `<footer class="v5-footer"><b>${esc(attr(a, "brand"))}</b><small>${esc(attr(a, "note"))}</small><nav aria-label="Footer">${pairs(attr(a, "links")).map((r) => `<a href="${esc(r[1] || "#")}">${esc(r[0])}</a>`).join("")}</nav></footer>`);
  define("lrdl-center", (a, kids) => `<div class="v5-center"${attr(a, "width") ? ` style="max-width:${esc(attr(a, "width"))};margin-inline:auto"` : ""}>${kids}</div>`);
  define("lrdl-embed", (a) => `<figure class="v5-embed"${attr(a, "ratio") ? ` style="--ar:${esc(attr(a, "ratio"))}"` : ""}><iframe src="${esc(attr(a, "src"))}" title="${esc(attr(a, "title", "Embedded content"))}" loading="lazy" allowfullscreen></iframe>${attr(a, "caption") ? `<figcaption>${esc(attr(a, "caption"))}</figcaption>` : ""}</figure>`);

  // ── native popover + dialog (one tag, trigger included) ───────────────
  define("lrdl-popover", (a) => {
    const id = attr(a, "id") || "v5-pop-" + Math.random().toString(36).slice(2, 8);
    return `<button class="btn btn-ghost" type="button" popovertarget="${esc(id)}">${esc(attr(a, "text", "Open"))}</button>`
      + `<div class="v5-popover" id="${esc(id)}" popover>${attr(a, "title") ? `<b>${esc(attr(a, "title"))}</b>` : ""}${attr(a, "body") ? `<p>${esc(attr(a, "body"))}</p>` : ""}</div>`;
  });
  define("lrdl-dialog", (a, kids) => {
    const id = attr(a, "id") || "v5-dlg-" + Math.random().toString(36).slice(2, 8);
    return `<button class="btn" type="button" data-open-dialog="${esc(id)}">${esc(attr(a, "text", "Open"))}</button>`
      + `<dialog class="v5-dialog" id="${esc(id)}"><form method="dialog"><h3>${esc(attr(a, "title"))}</h3>${kids || (attr(a, "body") ? `<p>${esc(attr(a, "body"))}</p>` : "")}<div class="cluster"><button class="btn" value="ok">Done</button><button class="btn btn-ghost" value="cancel" formnovalidate>Cancel</button></div></form></dialog>`;
  });

  // ── plurals: one tag, a row of the same part ────────────────────────────
  define("lrdl-buttons", (a) => `<div class="cluster">${pairs(attr(a, "items")).map((r) => {
    const kind = r[1] || "";
    const cls = ["btn", kind === "ghost" && "btn-ghost", kind === "sun" && "btn-sun"].filter(Boolean).join(" ");
    return `<button class="${cls}" type="button">${esc(r[0])}</button>`;
  }).join("")}</div>`);
  define("lrdl-tags", (a) => `<div class="cluster">${pairs(attr(a, "items")).map((r) => UI.tag(r[0], r[1] ? "tag-" + r[1] : "")).join("")}</div>`);
  define("lrdl-stats", (a) => `<div class="cluster">${pairs(attr(a, "items")).map((r) => UI.stat({ value: r[0], label: r[1] || "", tone: r[2] || "mint" })).join("")}</div>`);
  define("lrdl-links", (a) => `<div class="cluster">${pairs(attr(a, "items")).map((r) => `<a class="pill" href="${esc(r[1] || "#")}">${esc(r[0])}</a>`).join("")}</div>`);
  define("lrdl-cards", (a) => `<div class="auto-grid">${pairs(attr(a, "items")).map((r) => UI.card({ variant: "surface", title: r[0], body: r[1] || "" })).join("")}</div>`);

  // ── more parts: accordion, menu, search, dropzone, fieldset, note ─────
  define("lrdl-accordion", (a) => `<div class="v5-accordion">${pairs(attr(a, "items")).map((r) => `<details class="v5-details"${r[2] === "open" ? " open" : ""}><summary>${esc(r[0])}</summary><div class="v5-details-body"><p>${esc(r[1] || "")}</p></div></details>`).join("")}</div>`);
  define("lrdl-menu", (a) => {
    const id = attr(a, "id") || "v5-menu-" + Math.random().toString(36).slice(2, 8);
    return `<button class="btn btn-ghost" type="button" popovertarget="${esc(id)}">${esc(attr(a, "text", "Menu"))}</button>`
      + `<div class="v5-menu" id="${esc(id)}" popover role="menu">${pairs(attr(a, "items")).map((r) => `<a href="${esc(r[1] || "#")}" role="menuitem">${esc(r[0])}</a>`).join("")}</div>`;
  });
  define("lrdl-searchbar", (a) => `<form class="v5-searchbar" role="search" action="${esc(attr(a, "action", "#"))}"><input type="search" name="${esc(attr(a, "name", "q"))}" placeholder="${esc(attr(a, "placeholder", "Search…"))}" aria-label="${esc(attr(a, "label", "Search"))}"><button class="btn" type="submit">${esc(attr(a, "text", "Search"))}</button></form>`);
  define("lrdl-dropzone", (a) => `<label class="v5-dropzone"><input type="file" name="${esc(attr(a, "name", "file"))}"${has(a, "multiple") ? " multiple" : ""}><b>${esc(attr(a, "title", "Drop a file"))}</b><span>${esc(attr(a, "text", "or click to choose"))}</span></label>`);
  define("lrdl-fieldset", (a, kids) => `<fieldset class="v5-fieldset"><legend>${esc(attr(a, "title") || attr(a, "legend"))}</legend>${kids}</fieldset>`);
  define("lrdl-sidenote", (a) => `<div class="v5-sidenote">${attr(a, "title") ? `<b>${esc(attr(a, "title"))}</b>` : ""}<p>${esc(attr(a, "text"))}</p></div>`);
  define("lrdl-caption", (a) => `<p class="v5-caption">${esc(attr(a, "text"))}</p>`);
  define("lrdl-heat", (a) => {
    const values = String(attr(a, "values") || "").split(",").map((x) => Number(x.trim())).filter((n) => Number.isFinite(n));
    const max = Math.max(1, ...values);
    return `<div class="v5-heat" role="img" style="--cols:${Number(attr(a, "cols")) || 12}" aria-label="${esc(attr(a, "label", "Heatmap"))}">${values.map((v) => `<i style="--v:${Math.max(0, Math.min(1, v / max)).toFixed(2)}"></i>`).join("")}</div>`;
  });

  // ── structure helpers and small facts ─────────────────────────────────
  define("lrdl-prose", (a, kids) => `<div class="v5-prose">${kids}</div>`);
  define("lrdl-columns", (a, kids) => `<div class="v5-columns" style="--cols:${Number(attr(a, "cols")) || 2}">${kids}</div>`);
  define("lrdl-aspect", (a, kids) => `<div class="v5-aspect" style="--ar:${esc(attr(a, "ratio", "16 / 9"))}">${kids}</div>`);
  define("lrdl-sticky", (a, kids) => `<div class="v5-sticky" style="--top:${esc(attr(a, "top", "16px"))}">${kids}</div>`);
  define("lrdl-toolbar", (a, kids) => `<div class="v5-toolbar" role="toolbar" aria-label="${esc(attr(a, "label", "Toolbar"))}">${kids}</div>`);
  define("lrdl-toolsep", () => `<span class="v5-toolbar-sep" aria-hidden="true"></span>`);
  define("lrdl-end", (a, kids) => `<span class="v5-toolbar-end">${kids}</span>`);
  define("lrdl-status", (a) => `<span class="v5-status"${attr(a, "state") ? ` data-state="${esc(attr(a, "state"))}"` : ""}><i aria-hidden="true"></i>${esc(attr(a, "text") || attr(a, "label"))}</span>`);
  define("lrdl-dot", (a) => `<span class="v5-dot" role="img" style="--dot:var(--${esc(attr(a, "tone", "mint"))})" aria-label="${esc(attr(a, "label", "Status"))}"></span>`);
  define("lrdl-time", (a) => `<time class="v5-time"${attr(a, "datetime") ? ` datetime="${esc(attr(a, "datetime"))}"` : ""}>${esc(attr(a, "text") || attr(a, "datetime"))}</time>`);
  define("lrdl-address", (a) => `<address class="v5-address">${attr(a, "name") ? `<b>${esc(attr(a, "name"))}</b>` : ""}${esc(attr(a, "text"))}</address>`);

  // ── two behaviors: back to top, share ──────────────────────────────────
  define("lrdl-backtotop", (a) => `<button class="btn btn-ghost" type="button" data-to-top>${esc(attr(a, "text", "Back to top"))}</button>`);
  define("lrdl-share", (a) => `<button class="btn btn-ghost" type="button" data-share data-title="${esc(attr(a, "title", document.title))}" data-url="${esc(attr(a, "url", ""))}">${esc(attr(a, "text", "Share"))}</button>`);

  // ── scoped looks: a theme or palette on one part of the page ───────────
  define("lrdl-theme", (a, kids) => `<div data-theme="${esc(attr(a, "name", "dark"))}">${kids}</div>`);
  define("lrdl-palette", (a, kids) => `<div data-palette="${esc(attr(a, "name"))}">${kids}</div>`);

  // ── layout primitives ────────────────────────────────────────────────
  define("lrdl-container", (a, kids) => `<div class="v5-container" style="--w:${esc(attr(a, "width", "var(--wrap)"))}">${kids}</div>`);
  define("lrdl-bleed", (a, kids) => `<div class="v5-bleed" data-bleed>${kids}</div>`);
  define("lrdl-cover", (a, kids) => `<div class="v5-cover" style="--h:${esc(attr(a, "height", "60vh"))}">${kids}</div>`);
  define("lrdl-flow", (a, kids) => `<div class="v5-flow" style="--flow:${esc(attr(a, "gap", "1em"))}">${kids}</div>`);
  define("lrdl-imposter", (a, kids) => `<div class="v5-imposter${has(a, "fixed") ? " fixed" : ""}">${kids}</div>`);
  define("lrdl-switcher", (a, kids) => `<div class="v5-switcher" style="--threshold:${esc(attr(a, "threshold", "18rem"))}">${kids}</div>`);

  // ── composite parts ──────────────────────────────────────────────────
  define("lrdl-profile", (a) => `<div class="v5-profile">${UI.avatar(attr(a, "name", "?"), attr(a, "size"))}<div class="v5-profile-text"><b>${esc(attr(a, "name"))}</b><span>${esc(attr(a, "text"))}</span></div>${attr(a, "action") ? `<span class="v5-profile-act">${esc(attr(a, "action"))}</span>` : ""}</div>`);
  define("lrdl-comment", (a) => `<div class="v5-comment">${UI.avatar(attr(a, "name", "?"))}<div class="v5-comment-body"><b>${esc(attr(a, "name"))}</b>${attr(a, "when") ? `<time>${esc(attr(a, "when"))}</time>` : ""}<p>${esc(attr(a, "text"))}</p></div></div>`);
  define("lrdl-comments", (a) => `<div class="v5-comments">${pairs(attr(a, "items")).map((r) => `<div class="v5-comment">${UI.avatar(r[0] || "?")}<div class="v5-comment-body"><b>${esc(r[0])}</b>${r[2] ? `<time>${esc(r[2])}</time>` : ""}<p>${esc(r[1] || "")}</p></div></div>`).join("")}</div>`);
  define("lrdl-pricing", (a) => `<div class="v5-pricing${has(a, "featured") ? " featured" : ""}"><header><b>${esc(attr(a, "plan"))}</b>${attr(a, "note") ? `<span>${esc(attr(a, "note"))}</span>` : ""}</header><div class="v5-price">${esc(attr(a, "price"))}<small>${esc(attr(a, "unit", "/mo"))}</small></div><ul>${list(attr(a, "features")).map((f) => `<li>${esc(f)}</li>`).join("")}</ul><button class="btn" type="button">${esc(attr(a, "text", "Choose"))}</button></div>`);
  define("lrdl-feature", (a) => `<div class="v5-feature"><span class="v5-feature-icon" aria-hidden="true">${esc(attr(a, "icon", "✦"))}</span><b>${esc(attr(a, "title"))}</b><p>${esc(attr(a, "text"))}</p></div>`);
  define("lrdl-features", (a) => `<div class="auto-grid">${pairs(attr(a, "items")).map((r) => `<div class="v5-feature"><b>${esc(r[0])}</b><p>${esc(r[1] || "")}</p></div>`).join("")}</div>`);
  define("lrdl-byline", (a) => `<div class="v5-byline">${attr(a, "author") ? `<b>${esc(attr(a, "author"))}</b>` : ""}${attr(a, "date") ? `<span class="sep" aria-hidden="true"></span><span>${esc(attr(a, "date"))}</span>` : ""}${attr(a, "read") ? `<span class="sep" aria-hidden="true"></span><span>${esc(attr(a, "read"))}</span>` : ""}</div>`);
  define("lrdl-article", (a, kids) => `<article class="v5-article"><h2 class="h2">${esc(attr(a, "title"))}</h2>${attr(a, "author") || attr(a, "date") ? `<lrdl-byline author="${esc(attr(a, "author"))}" date="${esc(attr(a, "date"))}" read="${esc(attr(a, "read"))}"></lrdl-byline>` : ""}<div class="v5-prose">${kids}</div></article>`);

  // ── data atoms + loader + error page ──────────────────────────────────
  define("lrdl-barrow", (a) => `<div class="v5-barrow"><div class="v5-barrow-head"><span>${esc(attr(a, "label"))}</span><span>${esc(attr(a, "value"))}</span></div><div class="v5-barrow-track"><span class="v5-barrow-fill" style="--v:${Math.max(0, Math.min(100, Number(attr(a, "percent")) || 0))}%"></span></div></div>`);
  define("lrdl-delta", (a) => `<span class="v5-delta" data-dir="${esc(attr(a, "dir", "up"))}">${attr(a, "dir", "up") === "up" ? "↑" : "↓"} ${esc(attr(a, "text"))}</span>`);
  define("lrdl-bignum", (a) => `<div class="v5-bignum"><b>${esc(attr(a, "value"))}</b><span>${esc(attr(a, "label"))}</span></div>`);
  define("lrdl-loader", (a) => `<span class="v5-loader" role="status"><span class="v5-lottie" data-lottie data-src="${LOTTIE_NAMES.spin}" style="--size:20px" aria-hidden="true"></span>${esc(attr(a, "text", "Loading…"))}</span>`);
  define("lrdl-errorpage", (a) => `<div class="v5-errorpage"><b>${esc(attr(a, "code", "404"))}</b><h2 class="h2">${esc(attr(a, "title", "Not found"))}</h2><p>${esc(attr(a, "text"))}</p>${attr(a, "href") ? `<a class="btn" href="${esc(attr(a, "href"))}">${esc(attr(a, "link", "Go home"))}</a>` : ""}</div>`);

  // ── behaviors: theme, copy, print, clock, nav ─────────────────────────
  define("lrdl-theme-toggle", (a) => `<button class="btn btn-ghost" type="button" data-theme-toggle data-light="${esc(attr(a, "light", "Light mode"))}" data-dark="${esc(attr(a, "dark", "Dark mode"))}">${esc(attr(a, "text", "Theme"))}</button>`);
  define("lrdl-copy", (a) => `<button class="btn btn-ghost" type="button" data-copy="${esc(attr(a, "text") || attr(a, "value"))}" data-copy-done="${esc(attr(a, "done", "Copied"))}">${esc(attr(a, "label", "Copy"))}</button>`);
  define("lrdl-print", (a) => `<button class="btn btn-ghost" type="button" data-print>${esc(attr(a, "text", "Print"))}</button>`);
  define("lrdl-clock", (a) => `<time class="v5-time" data-clock data-format="${esc(attr(a, "format", "time"))}">--:--</time>`);
  define("lrdl-nav", (a) => `<nav class="v5-nav${has(a, "inline") ? " inline" : ""}" aria-label="${esc(attr(a, "label", "Sections"))}">${pairs(attr(a, "items")).map((r) => r[0] === "-" ? `<span class="v5-nav-sep" aria-hidden="true"></span>` : `<a href="${esc(r[1] || "#")}">${esc(r[0])}</a>`).join("")}</nav>`);

  // ── behaviors: filter, progress, countdown, stepper, reading time ─────
  define("lrdl-filter", (a) => `<label class="v5-searchbar v5-filter"><input type="search" placeholder="${esc(attr(a, "placeholder", "Filter…"))}" aria-label="${esc(attr(a, "label", "Filter"))}" data-filter="${esc(attr(a, "target"))}"></label>`);
  define("lrdl-scrollprogress", (a) => `<div class="v5-scrollprogress" role="progressbar" aria-label="${esc(attr(a, "label", "Page progress"))}" aria-valuemin="0" aria-valuemax="100" aria-valuenow="0"><i></i></div>`);
  define("lrdl-countdown", (a) => `<time class="v5-countdown" data-countdown="${esc(attr(a, "to"))}">--:--</time>`);
  define("lrdl-stepper", (a) => {
    const min = Number(attr(a, "min")) || 0, max = Number(attr(a, "max")) || 10;
    const v = Math.max(min, Math.min(max, Number(attr(a, "value")) || min));
    return `<span class="v5-stepper" data-stepper data-min="${min}" data-max="${max}"><button type="button" data-step="-1" aria-label="Less">−</button><input type="number" value="${v}" min="${min}" max="${max}" aria-label="${esc(attr(a, "label", "Amount"))}"><button type="button" data-step="1" aria-label="More">+</button></span>`;
  });
  define("lrdl-readingtime", (a) => `<span class="v5-readingtime" data-readingtime data-target="${esc(attr(a, "target"))}" data-wpm="${Number(attr(a, "wpm")) || 200}" data-label="${esc(attr(a, "label", "min read"))}">– ${esc(attr(a, "label", "min read"))}</span>`);
  define("lrdl-lightbox", (a) => {
    const id = attr(a, "id") || "v5-lb-" + Math.random().toString(36).slice(2, 8);
    return `<button class="v5-lightbox" type="button" data-lightbox="${esc(id)}"><img src="${esc(attr(a, "src"))}" alt="${esc(attr(a, "alt"))}" loading="lazy"></button>`
      + `<dialog class="v5-dialog v5-lightbox-dialog" id="${esc(id)}"><img src="${esc(attr(a, "full") || attr(a, "src"))}" alt="${esc(attr(a, "alt"))}"><form method="dialog"><button class="btn">Close</button></form></dialog>`;
  });
  define("lrdl-form", (a, kids) => `<form class="stack" data-v5-form="${esc(attr(a, "sent", "Sent"))}" action="${esc(attr(a, "action", "#"))}" method="${esc(attr(a, "method", "get"))}">${kids}</form>`);
  define("lrdl-submit", (a) => `<button class="btn" type="submit">${esc(attr(a, "text", "Submit"))}</button>`);

  // ── terminal, status page, changelog ──────────────────────────────────
  define("lrdl-terminal", (a) => `<div class="v5-terminal"><div class="v5-term-head"><span class="v5-term-dot"></span><span class="v5-term-dot"></span><span class="v5-term-dot"></span><span>${esc(attr(a, "title", "terminal"))}</span></div><pre>${String(attr(a, "lines")).split(";").filter(Boolean).map((line) => `<span class="p">$</span> ${esc(line)}\n`).join("")}</pre></div>`);
  define("lrdl-statuspage", (a) => `<div class="v5-statuspage">${pairs(attr(a, "items")).map((r) => `<div class="v5-statusrow">${esc(r[0])}<span class="v5-status" data-state="${esc(r[1] || "up")}"><i aria-hidden="true"></i>${esc(r[2] || r[1] || "up")}</span></div>`).join("")}</div>`);
  define("lrdl-changelog", (a) => `<div class="v5-changelog">${pairs(attr(a, "items")).map((r) => `<div class="v5-change"><time>${esc(r[0])}</time><div><b>${esc(r[1])}</b><p>${esc(r[2] || "")}</p></div></div>`).join("")}</div>`);

  // ── dev parts: otp, diff, tree, drawer, popconfirm ────────────────────
  define("lrdl-otp", (a) => {
    const n = Math.max(3, Math.min(8, Number(attr(a, "length")) || 6));
    return `<span class="v5-otp" data-otp role="group" aria-label="${esc(attr(a, "label", "One-time code"))}">${Array.from({ length: n }, (_, i) => `<input inputmode="numeric" autocomplete="one-time-code" maxlength="1" aria-label="Digit ${i + 1}">`).join("")}</span>`;
  });
  define("lrdl-date", (a) => UI.field({ id: attr(a, "id"), label: attr(a, "label"), name: attr(a, "name"), type: "date", value: attr(a, "value"), hint: attr(a, "hint") }));
  define("lrdl-spy", (a) => `<nav class="v5-nav${has(a, "inline") ? " inline" : ""}" data-spy aria-label="${esc(attr(a, "label", "Sections"))}">${pairs(attr(a, "items")).map((r) => `<a href="${esc(r[1] || "#")}">${esc(r[0])}</a>`).join("")}</nav>`);
  define("lrdl-diff", (a) => `<div class="v5-diff" role="group" aria-label="${esc(attr(a, "label", "Diff"))}">${String(attr(a, "lines") || attr(a, "text")).split(";").filter((x) => x.length).map((line) => `<span class="${line[0] === "+" ? "add" : line[0] === "-" ? "del" : "ctx"}">${esc(line)}</span>`).join("")}</div>`);
  define("lrdl-tree", (a) => `<ul class="v5-tree">${pairs(attr(a, "items")).map((r) => `<li class="${/\/$/.test(r[0]) ? "dir" : ""}" style="--d:${Number(r[1]) || 0}">${esc(r[0])}</li>`).join("")}</ul>`);
  define("lrdl-popconfirm", (a) => {
    const id = attr(a, "id") || "v5-pc-" + Math.random().toString(36).slice(2, 8);
    return `<button class="btn btn-ghost" type="button" popovertarget="${esc(id)}">${esc(attr(a, "text", "Delete"))}</button>`
      + `<div class="v5-popover v5-popconfirm" id="${esc(id)}" popover><b>${esc(attr(a, "title", "Are you sure?"))}</b>${attr(a, "body") ? `<p>${esc(attr(a, "body"))}</p>` : ""}`
      + `<div class="cluster"><button class="btn" type="button" data-confirm="${esc(attr(a, "action", "confirm"))}" data-confirm-id="${esc(id)}">${esc(attr(a, "confirm", "Yes"))}</button>`
      + `<button class="btn btn-ghost" type="button" data-cancel="${esc(id)}">${esc(attr(a, "cancel", "No"))}</button></div></div>`;
  });
  define("lrdl-drawer", (a, kids) => {
    const id = attr(a, "id") || "v5-dr-" + Math.random().toString(36).slice(2, 8);
    return `<button class="btn" type="button" data-open-dialog="${esc(id)}">${esc(attr(a, "text", "Open"))}</button>`
      + `<dialog class="v5-dialog v5-drawer" id="${esc(id)}"><form method="dialog"><h3>${esc(attr(a, "title"))}</h3>${kids}<div class="cluster"><button class="btn">Close</button></div></form></dialog>`;
  });

  // ── more data parts and field aliases ─────────────────────────────────
  define("lrdl-filelist", (a) => `<div class="v5-filelist">${pairs(attr(a, "items")).map((r) => `<div class="v5-filerow"><span class="v5-fileicon">${esc((r[2] || "file").slice(0, 4))}</span><span>${esc(r[0])}</span><span class="v5-filesize">${esc(r[1] || "")}</span></div>`).join("")}</div>`);
  define("lrdl-log", (a) => `<div class="v5-log" role="log">${pairs(attr(a, "lines") || attr(a, "items")).map((r) => {
    const raw = (r[0] || "info").toLowerCase();
    const kind = /^warn/.test(raw) ? "warn" : /^(err|fail)/.test(raw) ? "err" : "info";
    return `<div class="${kind}"><span class="lvl">${esc(raw)}</span><span>${esc(r[1] || "")}</span></div>`;
  }).join("")}</div>`);
  define("lrdl-keyvalue", (a) => `<dl class="v5-dl">${pairs(attr(a, "items")).map((r) => `<div><dt>${esc(r[0])}</dt><dd>${esc(r[1] || "")}</dd></div>`).join("")}</dl>`);
  define("lrdl-progresslist", (a) => `<div class="stack tight">${pairs(attr(a, "items")).map((r) => `<div class="v5-barrow"><div class="v5-barrow-head"><span>${esc(r[0])}</span><span>${esc(r[1] || "0")}%</span></div><div class="v5-barrow-track"><span class="v5-barrow-fill" style="--v:${Math.max(0, Math.min(100, Number(r[1]) || 0))}%"></span></div></div>`).join("")}</div>`);
  define("lrdl-rating-summary", (a) => `<div class="v5-rating-summary"><b>${esc(attr(a, "value", "4.8"))}</b><lrdl-rating value="${Math.round(Number(attr(a, "value")) || 5)}" label="${esc(attr(a, "label", "Rating"))}"></lrdl-rating><span>${esc(attr(a, "text"))}</span></div>`);
  define("lrdl-testimonial", (a) => `<figure class="v5-testimonial"><p>“${esc(attr(a, "text"))}”</p><figcaption class="v5-t-foot">${UI.avatar(attr(a, "name", "?"))}<b>${esc(attr(a, "name"))}</b><span>${esc(attr(a, "by"))}</span></figcaption></figure>`);
  define("lrdl-contact", (a) => `<address class="v5-contact">${attr(a, "name") ? `<b>${esc(attr(a, "name"))}</b>` : ""}${attr(a, "text") ? `<span>${esc(attr(a, "text"))}</span>` : ""}${attr(a, "email") ? `<a href="mailto:${esc(attr(a, "email"))}">${esc(attr(a, "email"))}</a>` : ""}${attr(a, "phone") ? `<a href="tel:${esc(attr(a, "phone"))}">${esc(attr(a, "phone"))}</a>` : ""}</address>`);
  define("lrdl-masonry", (a, kids) => `<div class="v5-masonry" style="--cols:${Number(attr(a, "cols")) || 3}">${kids}</div>`);
  define("lrdl-reveal", (a, kids) => `<div class="rise">${kids}</div>`);
  define("lrdl-confetti", (a) => `<button class="btn btn-sun" type="button" data-confetti>${esc(attr(a, "text", "Celebrate"))}</button>`);
  define("lrdl-help", (a) => `<p class="v5-help"><i aria-hidden="true">i</i><span>${esc(attr(a, "text"))}</span></p>`);
  define("lrdl-email", (a) => UI.field({ id: attr(a, "id"), label: attr(a, "label", "Email"), name: attr(a, "name"), type: "email", value: attr(a, "value"), placeholder: attr(a, "placeholder"), hint: attr(a, "hint"), required: has(a, "required") }));
  define("lrdl-password", (a) => UI.field({ id: attr(a, "id"), label: attr(a, "label", "Password"), name: attr(a, "name"), type: "password", value: attr(a, "value"), placeholder: attr(a, "placeholder"), hint: attr(a, "hint"), required: has(a, "required") }));
  define("lrdl-number", (a) => UI.field({ id: attr(a, "id"), label: attr(a, "label"), name: attr(a, "name"), type: "number", value: attr(a, "value"), placeholder: attr(a, "placeholder"), hint: attr(a, "hint") }));

  // ── page furniture ───────────────────────────────────────────────────
  define("lrdl-skip", (a) => `<a class="skip" href="${esc(attr(a, "href", "#main"))}">${esc(attr(a, "text", "Skip to content"))}</a>`);
  define("lrdl-glow", () => `<div class="v5-glow" aria-hidden="true"></div>`);
  define("lrdl-json", (a) => {
    let pretty = String(attr(a, "text"));
    try { pretty = JSON.stringify(JSON.parse(pretty), null, Number(attr(a, "indent")) || 2); } catch (_) {}
    const lines = pretty.split("\n").map((line) => {
      const m = line.match(/^(\s*)("(?:[^"\\]|\\.)*")(\s*:)(.*)$/);
      return m ? `${m[1]}<span class="k">${esc(m[2])}</span>${m[3]}${esc(m[4])}` : esc(line);
    });
    return `<pre class="v5-json" aria-label="${esc(attr(a, "label", "JSON"))}">${lines.join("\n")}</pre>`;
  });
  define("lrdl-colors", (a) => `<div class="v5-colors">${pairs(attr(a, "items")).map((r) => `<div class="v5-color"><i style="--c:${esc(r[0])}"></i><b>${esc(r[1] || r[0])}</b><span>${esc(r[0])}</span></div>`).join("")}</div>`);
  define("lrdl-copyfield", (a) => `<div class="v5-copyfield"><input readonly value="${esc(attr(a, "value"))}" aria-label="${esc(attr(a, "label", "Value"))}"><button class="btn btn-ghost" type="button" data-copy="${esc(attr(a, "value"))}" data-copy-done="${esc(attr(a, "done", "Copied"))}">${esc(attr(a, "text", "Copy"))}</button></div>`);

  // ── page patterns ─────────────────────────────────────────────────────
  define("lrdl-logo", (a) => `<a class="v5-logo" href="${esc(attr(a, "href", "#"))}"><span class="v5-logo-mark" aria-hidden="true">${esc(attr(a, "mark", "◆"))}</span>${esc(attr(a, "text", "LRDL"))}</a>`);
  define("lrdl-post", (a) => `<article class="v5-post"><div class="v5-post-media"${attr(a, "color") ? ` style="--c:${esc(attr(a, "color"))}"` : ""} aria-hidden="true">${esc(attr(a, "mark", "✦"))}</div><div class="v5-post-body"><div class="v5-post-meta"><span>${esc(attr(a, "date"))}</span><span>${esc(attr(a, "read"))}</span></div><b>${esc(attr(a, "title"))}</b><p>${esc(attr(a, "text"))}</p>${attr(a, "href") ? `<a class="pill" href="${esc(attr(a, "href"))}">${esc(attr(a, "link", "Read"))}</a>` : ""}</div></article>`);
  define("lrdl-postlist", (a) => `<div class="auto-grid">${pairs(attr(a, "items")).map((r) => `<lrdl-post title="${esc(r[0])}" text="${esc(r[1] || "")}" date="${esc(r[2] || "")}"></lrdl-post>`).join("")}</div>`);
  define("lrdl-event", (a) => `<div class="v5-event"><div class="v5-event-date"><span>${esc(attr(a, "month"))}</span><b>${esc(attr(a, "day"))}</b></div><div><h3>${esc(attr(a, "title"))}</h3><p>${esc(attr(a, "text"))}</p></div></div>`);
  define("lrdl-events", (a) => `<div>${pairs(attr(a, "items")).map((r) => `<lrdl-event day="${esc(r[0])}" title="${esc(r[1])}" month="${esc(r[2] || "")}"></lrdl-event>`).join("")}</div>`);
  define("lrdl-team", (a) => `<div class="v5-team">${pairs(attr(a, "items")).map((r) => `<div class="v5-member">${UI.avatar(r[0], "lg")}<b>${esc(r[0])}</b><span>${esc(r[1] || "")}</span></div>`).join("")}</div>`);
  define("lrdl-faq", (a) => `<div class="v5-faq">${attr(a, "title") ? `<h3 class="h3">${esc(attr(a, "title"))}</h3>` : ""}<lrdl-accordion items="${esc(attr(a, "items"))}"></lrdl-accordion></div>`);
  define("lrdl-newsletter", (a) => `<div class="v5-newsletter"><b>${esc(attr(a, "title", "Stay in the loop"))}</b><p>${esc(attr(a, "text"))}</p><div class="v5-nl-row"><lrdl-email label="${esc(attr(a, "label", "Email"))}" name="${esc(attr(a, "name", "email"))}" placeholder="you@example.com"></lrdl-email><lrdl-btn text="${esc(attr(a, "button", "Subscribe"))}"></lrdl-btn></div></div>`);
  define("lrdl-signin", (a) => `<div class="v5-signin"><b>${esc(attr(a, "title", "Sign in"))}</b><p>${esc(attr(a, "text"))}</p><lrdl-email label="Email" name="email"></lrdl-email><lrdl-password label="Password" name="password"></lrdl-password><lrdl-btn text="${esc(attr(a, "button", "Continue"))}"></lrdl-btn>${attr(a, "note") ? `<lrdl-help text="${esc(attr(a, "note"))}"></lrdl-help>` : ""}</div>`);
  define("lrdl-statband", (a) => `<div class="v5-statband">${pairs(attr(a, "items")).map((r) => `<div><b>${esc(r[0])}</b><span>${esc(r[1] || "")}</span></div>`).join("")}</div>`);
  define("lrdl-timeago", (a) => `<time class="v5-time" data-timeago="${esc(attr(a, "at"))}">--</time>`);

  // ── editorial, groups, tab bar ────────────────────────────────────────
  define("lrdl-anchor", (a) => {
    const id = attr(a, "id") || "v5-h-" + Math.random().toString(36).slice(2, 7);
    return `<h3 class="h3" id="${esc(id)}">${esc(attr(a, "text"))}<a class="v5-anchor" href="#${esc(id)}" aria-label="Link to this section">#</a></h3>`;
  });
  define("lrdl-pullquote", (a) => `<blockquote class="v5-pullquote">${esc(attr(a, "text"))}${attr(a, "cite") ? `<cite>${esc(attr(a, "cite"))}</cite>` : ""}</blockquote>`);
  define("lrdl-gallery-grid", (a) => `<div class="v5-photogrid">${pairs(attr(a, "items")).map((r) => UI.photoTile({ src: r[0], label: r[1] || "", alt: r[1] || "" })).join("")}</div>`);
  define("lrdl-toastbutton", (a) => `<button class="btn btn-ghost" type="button" data-toast="${esc(attr(a, "text", "Saved"))}" data-tone="${esc(attr(a, "tone", "ok"))}">${esc(attr(a, "label", "Show a toast"))}</button>`);
  define("lrdl-chipset", (a) => `<div class="v5-chipset" data-chipset>${pairs(attr(a, "items")).map((r) => `<button class="chip${r[1] === "on" ? " is-on" : ""}" type="button" aria-pressed="${r[1] === "on"}">${esc(r[0])}</button>`).join("")}</div>`);
  define("lrdl-checkgroup", (a) => `<div class="v5-checkgroup">${pairs(attr(a, "items")).map((r) => UI.checkbox({ label: r[0], checked: r[1] === "on" })).join("")}</div>`);
  define("lrdl-radiogroup", (a) => {
    const items = pairs(attr(a, "items"));
    const anyOn = items.some((x) => x[1] === "on");
    return `<div class="v5-radiogroup" role="radiogroup" aria-label="${esc(attr(a, "label", "Options"))}">${items.map((r, i) => `<label class="check v5-radio" data-lrdl><input type="radio" name="${esc(attr(a, "name", "rg"))}"${r[1] === "on" || (!anyOn && i === 0) ? " checked" : ""}><span class="check-box" aria-hidden="true"></span><span class="check-text"><b>${esc(r[0])}</b>${r[2] ? `<small>${esc(r[2])}</small>` : ""}</span></label>`).join("")}</div>`;
  });
  define("lrdl-footnotes", (a) => `<ol class="v5-footnotes">${pairs(attr(a, "items")).map((r) => `<li>${esc(r[0])}${r[1] ? ` <a href="${esc(r[1])}">${esc(r[1])}</a>` : ""}</li>`).join("")}</ol>`);
  define("lrdl-tabbar", (a) => `<nav class="v5-tabbar" aria-label="${esc(attr(a, "label", "Sections"))}">${pairs(attr(a, "items")).map((r) => `<a href="${esc(r[1] || "#")}"><i aria-hidden="true">${esc(r[2] || "•")}</i>${esc(r[0])}</a>`).join("")}</nav>`);

  // ── a real PDF reader: pages drawn by pdf.js ──────────────────────────
  // The engine is vendored under /lrdl/vendor/pdfjs (no CDN at runtime) and
  // imported the first time a viewer is near the viewport.
  let pdfEngine = null;
  function loadPdfEngine() {
    if (!pdfEngine) pdfEngine = import("/lrdl/vendor/pdfjs/pdf.min.js").then((lib) => {
      lib.GlobalWorkerOptions.workerSrc = "/lrdl/vendor/pdfjs/pdf.worker.min.js";
      return lib;
    }).catch((e) => { pdfEngine = null; throw e; });
    return pdfEngine;
  }

  // a shelf: a row that scrolls sideways, snaps, and can be dragged
  define("lrdl-shelf", (a, kids) => `<div class="v5-shelf" data-shelf role="region" tabindex="0" aria-label="${esc(attr(a, "label", "Shelf"))}">${kids}</div>`);

  // the big answer: one huge word with its offset shadow, and the why under it
  define("lrdl-biganswer", (a, kids) => {
    const hadKids = a.innerHTML.trim().length > 0;
    return `<div class="v5-biganswer">`
      + `<span class="v5-ba-word" aria-hidden="true">${esc(attr(a, "text", "NO."))}</span>`
      + `<p class="v5-ba-body">${hadKids ? kids : esc(attr(a, "body"))}</p></div>`;
  });

  // a command list: grouped rows, a kbd hint each, narrowed as you type
  define("lrdl-commandlist", (a) => {
    const items = pairs(attr(a, "items"));   // "Group>Label|hint;…"
    const groups = [];
    items.forEach((r) => {
      const [g, label] = String(r[0] || "").split(">").map((x) => x.trim());
      const name = label === undefined ? "Actions" : g;
      const text = label === undefined ? g : label;
      let grp = groups.find((x) => x.name === name);
      if (!grp) groups.push((grp = { name, rows: [] }));
      grp.rows.push([text, r[1] || ""]);
    });
    return `<div class="v5-cmdlist" data-cmdlist>`
      + `<input class="v5-cl-input" type="search" placeholder="${esc(attr(a, "placeholder", "Type a command…"))}" aria-label="${esc(attr(a, "label", "Commands"))}">`
      + `<div class="v5-cl-list" role="listbox" aria-label="${esc(attr(a, "label", "Commands"))}">`
      + groups.map((g) => `<div class="v5-cl-group"><b>${esc(g.name)}</b>`
        + g.rows.map(([text, hint]) => `<button class="v5-cl-row" type="button" role="option" aria-selected="false">`
          + `<span>${esc(text)}</span>${hint ? `<kbd class="kbd">${esc(hint)}</kbd>` : ""}</button>`).join("")
        + `</div>`).join("")
      + `<p class="v5-cl-empty" hidden>No matches</p></div></div>`;
  });

  // a filter row with a live count and a clear: the catalog's own filter
  define("lrdl-filterbar", (a) => `<div class="v5-filterbar" data-filterbar data-target="${esc(attr(a, "target", ""))}">`
    + `<input class="v5-fb-input" type="search" placeholder="${esc(attr(a, "placeholder", "Filter…"))}" aria-label="${esc(attr(a, "label", "Filter"))}">`
    + `<span class="v5-fb-count" aria-live="polite"></span>`
    + `<button class="v5-fb-clear btn btn-ghost" type="button" hidden>${esc(attr(a, "clear", "Clear"))}</button></div>`);

  // click a value to rename it: Enter or blur saves, Escape cancels
  define("lrdl-inline-edit", (a) => {
    const v = attr(a, "value", "");
    return `<span class="v5-inline-edit" data-inline-edit data-value="${esc(v)}">`
      + `<button class="v5-ie-view" type="button" aria-label="${esc(attr(a, "label", "Edit"))}: ${esc(v)}">${esc(v)}</button>`
      + `<input class="v5-ie-input" type="text" value="${esc(v)}" aria-label="${esc(attr(a, "label", "Edit value"))}" hidden></span>`;
  });

  // a sticky save bar: the change, and the two answers to it
  define("lrdl-savebar", (a) => `<div class="v5-savebar" data-savebar role="region" aria-label="${esc(attr(a, "label", "Unsaved changes"))}">`
    + `<span class="v5-sb-text">${esc(attr(a, "text", "You have unsaved changes"))}</span>`
    + `<span class="v5-sb-actions">`
    + `<button class="btn btn-ghost" type="button" data-sb="discard">${esc(attr(a, "discard", "Discard"))}</button>`
    + `<button class="btn" type="button" data-sb="save">${esc(attr(a, "save", "Save"))}</button>`
    + `</span></div>`);

  // a shortcut list: the key on the right, what it does on the left
  define("lrdl-keymap", (a) => `<div class="v5-keymap">`
    + pairs(attr(a, "items")).map((r) => `<div class="v5-km-row"><span>${esc(r[1] || "")}</span>`
      + String(r[0] || "").split("+").map((k) => `<kbd class="kbd">${esc(k.trim())}</kbd>`).join("").replace(/</g, "<") + `</div>`).join("")
    + `</div>`);

  // a diff summary: how much was added and removed, at a glance
  define("lrdl-diffstat", (a) => {
    const add = Math.max(0, Number(attr(a, "added")) || 0);
    const del = Math.max(0, Number(attr(a, "removed")) || 0);
    const total = add + del || 1;
    return `<div class="v5-diffstat" role="img" aria-label="${esc(attr(a, "label", "Changes"))}: plus ${add}, minus ${del}">`
      + (attr(a, "label") ? `<b class="v5-ds-label">${esc(attr(a, "label"))}</b>` : "")
      + `<span class="v5-ds-bar" aria-hidden="true">`
      + `<i class="v5-ds-add" style="--v:${(add / total * 100).toFixed(1)}%"></i>`
      + `<i class="v5-ds-del" style="--v:${(del / total * 100).toFixed(1)}%"></i></span>`
      + `<span class="v5-ds-n"><b>+${add}</b><i>-${del}</i></span></div>`;
  });

  // segmented language tabs over one code block, with copy
  define("lrdl-codetabs", (a) => {
    const items = pairs(attr(a, "items"));   // "HTML|<p>Hi</p>;CSS|.a{…}"
    const first = Math.max(0, items.findIndex((r) => r[0] === attr(a, "active")));
    const id = attr(a, "id") || "v5-ct-" + Math.random().toString(36).slice(2, 7);
    return `<figure class="v5-codetabs" data-codetabs>`
      + `<div class="v5-ct-bar">`
      + `<div class="v5-ct-tabs" role="tablist" aria-label="${esc(attr(a, "label", "Code"))}">`
      + items.map((r, i) => `<button class="v5-ct-tab${i === first ? " is-on" : ""}" id="${id}-tab-${i}" aria-controls="${id}-panel-${i}" tabindex="${i === first ? 0 : -1}" type="button" role="tab" aria-selected="${i === first}" data-ct="${i}">${esc(r[0])}</button>`).join("")
      + `</div>`
      + `<button class="v5-ct-copy" type="button" data-copy="${esc((items[first] || [])[1] || "")}" data-copy-done="Copied" aria-label="Copy">Copy</button>`
      + `</div>`
      + items.map((r, i) => `<pre id="${id}-panel-${i}" role="tabpanel" aria-labelledby="${id}-tab-${i}" data-ct-panel="${i}"${i === first ? "" : " hidden"}><code>${esc(r[1] || "")}</code></pre>`).join("")
      + `</figure>`;
  });

  // a poll: pick an option, vote, the bars re-tally
  define("lrdl-poll", (a) => {
    const items = pairs(attr(a, "items"));   // "Label|votes;…"
    const name = "v5-poll-" + Math.random().toString(36).slice(2, 7);
    return `<div class="v5-poll" data-poll>
      <b class="v5-poll-q">${esc(attr(a, "title", "Which one?"))}</b>`
      + items.map((r, i) => `<label class="v5-poll-opt"><input type="radio" name="${name}" value="${i}">`
        + `<span class="v5-poll-label">${esc(r[0])}</span>`
        + `<span class="v5-poll-bar" aria-hidden="true" style="--v:0%"><i></i></span>`
        + `<small>${Number(r[1]) || 0}</small></label>`).join("")
      + `<button class="btn" type="button" data-poll-vote>${esc(attr(a, "button", "Vote"))}</button></div>`;
  });

  // a code block with its own copy button (the copy handler ticks it)
  define("lrdl-copycode", (a) => {
    const text = attr(a, "text");
    return `<figure class="v5-copycode">`
      + `<div class="v5-cc-bar"><span>${esc(attr(a, "language", "code"))}</span>`
      + `<button class="btn btn-ghost" type="button" data-copy="${esc(text)}" data-copy-done="Copied">${esc(attr(a, "label", "Copy"))}</button></div>`
      + `<pre><code>${esc(text)}</code></pre></figure>`;
  });

  // ── Lottie: the animations are JSON, played by a vendored player ──────
  define("lrdl-lottie", (a) => {
    const src = attr(a, "src") || LOTTIE_NAMES[attr(a, "name", "pulse")] || LOTTIE_NAMES.pulse;
    return `<div class="v5-lottie" data-lottie data-src="${esc(src)}"`
      + ` style="--size:${esc(attr(a, "size", "120px"))}" role="img" aria-label="${esc(attr(a, "label", "Animation"))}"></div>`;
  });

  define("lrdl-pdf", (a) => {
    const src = attr(a, "src"), title = attr(a, "title", "PDF");
    const ico = (d) => `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${d}"/></svg>`;
    return `<figure class="v5-pdf" data-pdf data-src="${esc(src)}" data-title="${esc(title)}" style="--h:${esc(attr(a, "height", "520px"))}">`
      + `<div class="v5-pdf-bar"><b class="v5-pdf-name">${esc(title)}</b>`
      + `<span class="v5-pdf-count" data-pdf-count aria-live="polite">– / –</span>`
      + `<div class="v5-pdf-tools">`
      + `<button class="v5-pdf-btn" type="button" data-pdf-prev aria-label="Previous page" disabled>${ico("M15 5 8 12l7 7")}</button>`
      + `<button class="v5-pdf-btn" type="button" data-pdf-next aria-label="Next page" disabled>${ico("m9 5 7 7-7 7")}</button>`
      + `<span class="v5-pdf-zoom"><button class="v5-pdf-btn" type="button" data-pdf-out aria-label="Zoom out">−</button><span data-pdf-scale>100%</span><button class="v5-pdf-btn" type="button" data-pdf-in aria-label="Zoom in">+</button></span>`
      + `<a class="v5-pdf-dl" href="${esc(src)}" download aria-label="Download PDF">${ico("M12 4v12m0 0 5-5m-5 5-5-5M5 20h14")}</a>`
      + `</div></div>`
      + `<div class="v5-pdf-stage" data-pdf-stage><canvas data-pdf-canvas role="img" aria-label="${esc(title)}"></canvas>`
      + `<p class="v5-pdf-note" data-pdf-note>Loading PDF…</p></div>`
      + `</figure>`;
  });

  // ── a 3D model you can spin: STL drawn by three.js ───────────────────
  // three is vendored under /lrdl/vendor/three (no CDN at runtime) and
  // imported the first time a model is near the viewport.
  let threeEngine = null;
  function loadThree() {
    if (!threeEngine) threeEngine = import("/lrdl/vendor/three/three.module.js")
      .catch((e) => { threeEngine = null; throw e; });
    return threeEngine;
  }

  // STL -> flat triangle soup. Binary or ascii, no loader dependency.
  function stlPositions(buf) {
    const dv = new DataView(buf);
    let binary = buf.byteLength >= 84;
    if (binary) {
      const head = new TextDecoder().decode(new Uint8Array(buf, 0, Math.min(80, buf.byteLength)));
      // an ascii file starts with "solid" and never matches the binary size
      if (/^\s*solid/.test(head) && buf.byteLength !== 84 + dv.getUint32(80, true) * 50) binary = false;
    }
    if (binary) {
      const n = dv.getUint32(80, true);
      const pos = new Float32Array(n * 9);
      let o = 84, k = 0;
      for (let i = 0; i < n; i++) {
        o += 12;                                   // facet normal
        for (let v = 0; v < 3; v++) {
          pos[k++] = dv.getFloat32(o, true);
          pos[k++] = dv.getFloat32(o + 4, true);
          pos[k++] = dv.getFloat32(o + 8, true);
          o += 12;
        }
        o += 2;                                    // attribute byte count
      }
      return pos;
    }
    const text = new TextDecoder().decode(buf);
    const out = [];
    const re = /vertex\s+(-?[\d.eE+-]+)\s+(-?[\d.eE+-]+)\s+(-?[\d.eE+-]+)/g;
    let m;
    while ((m = re.exec(text))) out.push(+m[1], +m[2], +m[3]);
    return new Float32Array(out);
  }

  define("lrdl-model", (a) => {
    const srcs = String(attr(a, "src")).split("|").map((x) => x.trim()).filter(Boolean);
    const src = srcs[0] || "", alt = attr(a, "alt", "3D model"), cap = attr(a, "caption");
    const ico = (d) => `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${d}"/></svg>`;
    const h = attr(a, "height"), ar = attr(a, "ratio", "4 / 3").replace(/\s*\/\s*/, " / ");
    return `<figure class="v5-model" data-model data-src="${esc(src)}" data-srcs="${esc(srcs.join("|"))}" style="--ar:${esc(ar)}${h ? `;--h:${esc(h)}` : ""}"${h ? " data-fixed" : ""}${has(a, "autorotate") ? ' data-spin="1"' : ""}${has(a, "wide") ? " data-wide" : ""}>`
      + `<div class="v5-model-stage" data-model-stage>`
      + `<canvas data-model-canvas tabindex="0" role="img" aria-label="${esc(alt)}"></canvas>`
      + `<p class="v5-model-note" data-model-note>Loading model…</p>`
      + `<div class="v5-model-tools">`
      + `<button class="v5-model-btn" type="button" data-model-spin aria-pressed="false" aria-label="Auto-rotate" title="Auto-rotate">${ico("M20 11a8 8 0 1 0-.7 4M20 5v6h-6")}</button>`
      + `<button class="v5-model-btn" type="button" data-model-iso aria-label="Three-quarter view" title="Three-quarter view">${ico("M12 3 20 7.5v9L12 21 4 16.5v-9zM4 7.5l8 4.5 8-4.5M12 12v9")}</button>`
      + `<button class="v5-model-btn" type="button" data-model-proj aria-pressed="false" aria-label="Orthographic projection" title="Perspective - click for orthographic">${ico("M9 4h6l3 16H6zM9 4v16M15 4v16")}</button>`
      + `<button class="v5-model-btn" type="button" data-model-wire aria-pressed="false" aria-label="Wireframe" title="Wireframe">${ico("M12 3 20 7.5v9L12 21 4 16.5v-9zM4 7.5l8 4.5 8-4.5M12 12v9M8 5.4v13.2M16 5.4v13.2")}</button>`
      + `<button class="v5-model-btn" type="button" data-model-full aria-pressed="false" aria-label="Full screen" title="Full screen">${ico("M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5")}</button>`
      + `<a class="v5-model-btn v5-model-dl" href="${esc(src)}" download aria-label="Download the model file" title="Download STL">${ico("M12 4v12m0 0 5-5m-5 5-5-5M5 20h14")}</a>`
      + `</div>`
      + (srcs.length > 1 ? `<div class="v5-model-pager"><button class="v5-model-btn" type="button" data-model-prev aria-label="Previous model">${ico("m15 5-7 7 7 7")}</button><span data-model-count>1 / ${srcs.length}</span><button class="v5-model-btn" type="button" data-model-next aria-label="Next model">${ico("m9 5 7 7-7 7")}</button></div>` : "")
      + `<span class="v5-model-hint" aria-hidden="true"><span class="hint-fine">drag · scroll</span><span class="hint-coarse">drag · pinch</span></span>`
      + `</div>`
      + (cap ? `<figcaption class="v5-model-cap">${esc(cap)}</figcaption>` : "")
      + `</figure>`;
  });

  // ── the palette switch: one row, the whole page re-skins ══════════════
  define("lrdl-palette-switch", (a) => {
    const items = pairs(attr(a, "options", "default|Default;blueprint|Blueprint;newsprint|Newsprint;sunset|Sunset;forest|Forest;candy|Candy"));
    const cur = document.documentElement.getAttribute("data-palette") || "default";
    return `<div class="v5-paletteswitch" data-palette-switch role="group" aria-label="${esc(attr(a, "label", "Palette"))}">`
      + items.map((r) => `<button class="chip${r[0] === cur ? " is-on" : ""}" type="button" data-palette-id="${esc(r[0])}" aria-pressed="${r[0] === cur}">${esc(r[1] || r[0])}</button>`).join("")
      + `</div>`;
  });

  // ── the palette as a ledger ───────────────────────────────────────────
  // The three colours a page is built on get a tile each; the rest are lines,
  // grouped like the token layers. Values are read where the chips sit, so an
  // island shows its own palette.
  const PALETTE_LEAD = [["paper", "--pal-paper"], ["ink", "--pal-ink"], ["accent", "--pal-accent"]];
  const PALETTE_REST = [
    ["Support", [["sun", "--pal-sun"], ["sky", "--pal-sky"], ["mint", "--pal-mint"], ["plum", "--pal-plum"]]],
    ["Surfaces", [["raised", "--pal-paper-raised"], ["ink soft", "--pal-ink-soft"], ["accent deep", "--pal-accent-deep"], ["code", "--pal-code"], ["code ink", "--pal-code-ink"], ["on bright", "--pal-on-bright"], ["on accent", "--pal-on-accent"]]],
    ["Tints", [["mint", "--tint-mint"], ["sun", "--tint-sun"], ["sky", "--tint-sky"], ["rust", "--tint-rust"]]],
  ];
  define("lrdl-palette-chips", () => `<div class="v5-pal">`
    + `<div class="v5-pal-lead">` + PALETTE_LEAD.map(([label, token]) =>
      `<span class="v5-pal-tile"><i data-pal-token="${token}" aria-hidden="true"></i><span><b>${esc(label)}</b><small data-pal-value="${token}">–</small></span></span>`).join("") + `</div>`
    + PALETTE_REST.map(([group, items]) => `<div class="v5-pal-line"><b>${esc(group)}</b>`
      + items.map(([label, token]) => `<span class="v5-pal-item"><i data-pal-token="${token}" aria-hidden="true"></i><span>${esc(label)}</span><small data-pal-value="${token}">–</small></span>`).join("")
      + `</div>`).join("")
    + `</div>`);

  // ── a pop-up grows out of the button that opened it ───────────────────
  // (the FLIP is just the two rects: from the trigger's centre and size to
  // the panel's, then a spring back to its own shape)
  function morphFrom(trigger, panel) {
    if (!trigger || !panel || !panel.animate) return;
    if (window.DS && DS.motionOff && DS.motionOff()) return;
    const t = trigger.getBoundingClientRect();
    const p = panel.getBoundingClientRect();
    if (!p.width || !p.height) return;
    const dx = t.left + t.width / 2 - (p.left + p.width / 2);
    const dy = t.top + t.height / 2 - (p.top + p.height / 2);
    const sx = Math.max(0.15, Math.min(1, t.width / p.width));
    const sy = Math.max(0.15, Math.min(1, t.height / p.height));
    const from = getComputedStyle(trigger).borderRadius;
    const to = getComputedStyle(panel).borderRadius;
    panel.animate([
      { transform: `translate(${dx}px, ${dy}px) scale(${sx}, ${sy})`, opacity: 0.25, borderRadius: from },
      { transform: "none", opacity: 1, borderRadius: to },
    ], { duration: 320, easing: "cubic-bezier(0.26, 1.08, 0.38, 1)" });
  }

  // ── after the shell, the content arrives in order ─────────────────────
  // A pop-up used to be: empty box → full box → every word at once. Now the
  // box morphs out of the trigger and its parts follow in a short stagger,
  // starting while the shell is still growing.
  function choreograph(panel) {
    if (!panel || !panel.animate) return;
    if (window.DS && DS.motionOff && DS.motionOff()) return;
    const targets = [];
    const walk = (root, depth) => {
      [...root.children].forEach((el) => {
        if (targets.length >= 9) return;
        if (el.matches("input, select, textarea, canvas, svg, script, style, [popover], .v5-pdf-stage")) return;
        const cs = getComputedStyle(el);
        if (cs.display === "none" || cs.position === "fixed") return;
        const r = el.getBoundingClientRect();
        if (!r.width || !r.height) return;
        targets.push(el);
        if (depth < 1) walk(el, depth + 1);
      });
    };
    walk(panel, 0);
    targets.forEach((el, i) => {
      el.animate([
        { opacity: 0, transform: "translateY(7px)" },
        { opacity: 1, transform: "none" },
      ], {
        duration: 240, delay: 90 + i * 40, fill: "backwards",
        easing: "cubic-bezier(0.2, 0.7, 0.2, 1)",
      });
    });
  }

  // ── wire the interactive parts once everything is connected ───────────
  function wirePdf() {
    const roots = document.querySelectorAll("[data-pdf]");
    if (!roots.length) return;
    const start = (root) => {
      if (root.__pdf) return;
      root.__pdf = true;
      const srcs = (root.getAttribute("data-srcs") || root.getAttribute("data-src")).split("|");
      let idx = 0;
      const title = root.getAttribute("data-title") || "PDF";
      const canvas = root.querySelector("[data-pdf-canvas]");
      const stage = root.querySelector("[data-pdf-stage]");
      const note = root.querySelector("[data-pdf-note]");
      const count = root.querySelector("[data-pdf-count]");
      const prev = root.querySelector("[data-pdf-prev]");
      const next = root.querySelector("[data-pdf-next]");
      const zin = root.querySelector("[data-pdf-in]");
      const zout = root.querySelector("[data-pdf-out]");
      const scaleOut = root.querySelector("[data-pdf-scale]");
      let doc = null, page = 1, zoom = 1, busy = false;
      const fail = (msg) => {
        root.classList.add("is-error");
        note.hidden = false;
        note.textContent = msg;
      };
      const render = async () => {
        if (!doc || busy) return;
        busy = true;
        try {
          const p = await doc.getPage(page);
          const base = Math.max(120, stage.clientWidth - 24) / p.getViewport({ scale: 1 }).width;
          const dpr = Math.min(2, window.devicePixelRatio || 1);
          const vp = p.getViewport({ scale: base * zoom * dpr });
          canvas.width = Math.max(1, Math.floor(vp.width));
          canvas.height = Math.max(1, Math.floor(vp.height));
          canvas.style.width = Math.floor(vp.width / dpr) + "px";
          canvas.style.height = Math.floor(vp.height / dpr) + "px";
          canvas.setAttribute("aria-label", `${title} - page ${page} of ${doc.numPages}`);
          await p.render({ canvasContext: canvas.getContext("2d"), viewport: vp }).promise;
          count.textContent = `${page} / ${doc.numPages}`;
          prev.disabled = page <= 1;
          next.disabled = page >= doc.numPages;
          scaleOut.textContent = Math.round(zoom * 100) + "%";
          note.hidden = true;
          root.classList.add("is-ready");
        } catch (_) {
          fail("This page could not be drawn.");
        } finally { busy = false; }
      };
      prev.addEventListener("click", () => { if (page > 1) { page--; render(); } });
      next.addEventListener("click", () => { if (doc && page < doc.numPages) { page++; render(); } });
      zin.addEventListener("click", () => { zoom = Math.min(3, zoom + 0.25); render(); });
      zout.addEventListener("click", () => { zoom = Math.max(0.5, zoom - 0.25); render(); });
      let settle = 0;
      if ("ResizeObserver" in window) {
        new ResizeObserver(() => { clearTimeout(settle); settle = setTimeout(render, 150); }).observe(stage);
      }
      loadPdfEngine()
        .then((lib) => lib.getDocument({ url: srcs[idx], useSystemFonts: true }).promise)
        .then((d) => { doc = d; return render(); })
        .catch((e) => {
          root.setAttribute("data-pdf-error", String((e && e.message) || e).slice(0, 160));
          fail("This PDF could not be opened. Use the download link.");
        });
    };
    // the engine is ~1.7 MB: only start when the viewer is near the viewport
    if ("IntersectionObserver" in window) {
      const io = new IntersectionObserver((es) => es.forEach((e) => {
        if (e.isIntersecting) { io.unobserve(e.target); start(e.target); }
      }), { rootMargin: "300px" });
      roots.forEach((r) => io.observe(r));
    } else roots.forEach(start);
  }

  // ── the 3D viewer: free orbit, zoom, pinch, keys, view cube ══════════
  // Rotation is a quaternion, not angles: drag it any way you like, over the
  // poles included, even upside down. There is no gimbal to hit. A small
  // view cube in the corner mirrors the orbit - click a face, edge or corner
  // to fly to that view.
  function wireModels() {
    const roots = document.querySelectorAll("[data-model]");
    if (!roots.length) return;
    // a browser without WebGL can never show a model: say so instead of
    // sitting on "Loading model…" forever
    const webglOk = () => {
      try {
        const c = document.createElement("canvas");
        return !!(window.WebGLRenderingContext && (c.getContext("webgl2") || c.getContext("webgl")));
      } catch (_) { return false; }
    };
    const still = window.DS && DS.motionOff && DS.motionOff();
    const start = (root) => {
      if (root.__model) return;
      root.__model = true;
      const srcs = (root.getAttribute("data-srcs") || root.getAttribute("data-src")).split("|");
      let idx = 0;
      const stage = root.querySelector("[data-model-stage]");
      const canvas = root.querySelector("[data-model-canvas]");
      const note = root.querySelector("[data-model-note]");
      const spinBtn = root.querySelector("[data-model-spin]");
      const isoBtn = root.querySelector("[data-model-iso]");
      const projBtn = root.querySelector("[data-model-proj]");
      const wireBtn = root.querySelector("[data-model-wire]");
      const fullBtn = root.querySelector("[data-model-full]");
      const fail = (msg) => { root.classList.add("is-error"); note.hidden = false; note.textContent = msg; };
      if (!webglOk()) { fail("3D is not available in this browser."); return; }
      // if the network stalls, the note should say so instead of spinning
      const watchdog = setTimeout(() => {
        if (!root.classList.contains("is-ready")) fail("The model is taking too long - check the connection.");
      }, 20000);
      const tok = (name, fallback) => getComputedStyle(root).getPropertyValue(name).trim() || fallback;
      // iPhone Safari has no element fullscreen: a popover puts the figure
      // in the top layer, which fills the screen from any column
      const popFull = () => root.hasAttribute("popover") && root.matches(":popover-open");
      const syncFull = () => fullBtn.setAttribute("aria-pressed",
        String(document.fullscreenElement === stage || popFull()));
      const popIn = () => {
        if (!root.showPopover) return false;
        if (!root.hasAttribute("popover")) root.setAttribute("popover", "");
        root.showPopover();
        return true;
      };
      fullBtn.addEventListener("click", async () => {
        if (document.fullscreenElement) { document.exitFullscreen(); return; }
        if (popFull()) { root.hidePopover(); syncFull(); return; }
        if (stage.requestFullscreen) {
          try { await stage.requestFullscreen(); } catch (_) { popIn(); }
        } else popIn();
        syncFull();
      });
      document.addEventListener("fullscreenchange", syncFull);
      // Escape light-dismisses the popover: keep the button in step
      root.addEventListener("toggle", (e) => { if (e.target === root) syncFull(); });
      loadThree().then(async (THREE) => {
        // bytes, with a progress count when the server sends a length
        const readModel = async (url) => {
          const res = await fetch(url);
          if (!res.ok) throw new Error("HTTP " + res.status);
          const total = Number(res.headers.get("content-length")) || 0;
          const chunks = [];
          let got = 0;
          if (res.body && res.body.getReader) {
            const reader = res.body.getReader();
            for (;;) {
              const step = await reader.read();
              if (step.done) break;
              chunks.push(step.value);
              got += step.value.length;
              if (total) note.textContent = "Loading model… " + Math.round((got / total) * 100) + "%";
            }
          } else chunks.push(new Uint8Array(await res.arrayBuffer()));
          const pos = stlPositions(await new Blob(chunks).arrayBuffer());
          if (!pos.length) throw new Error("no triangles");
          const geo = new THREE.BufferGeometry();
          geo.setAttribute("position", new THREE.BufferAttribute(pos, 3));
          geo.applyMatrix4(new THREE.Matrix4().makeRotationX(-Math.PI / 2));   // z-up -> y-up
          geo.computeVertexNormals();
          geo.computeBoundingBox();
          const bb = geo.boundingBox, ctr = new THREE.Vector3(), size = new THREE.Vector3();
          bb.getCenter(ctr); bb.getSize(size);
          geo.translate(-ctr.x, -ctr.y, -ctr.z);
          // the real bounding sphere: no clipping from any angle
          let R2 = 0;
          for (let i = 0; i < pos.length; i += 3) {
            const q = pos[i] * pos[i] + pos[i + 1] * pos[i + 1] + pos[i + 2] * pos[i + 2];
            if (q > R2) R2 = q;
          }
          return { geo, size, R: Math.sqrt(R2) || 1 };
        };
        let { geo, size, R } = await readModel(srcs[0]);

        let renderer;
        try {
          renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true });
        } catch (e) {
          fail("3D could not start on this device.");
          throw e;
        }
        renderer.setPixelRatio(Math.min(2, window.devicePixelRatio || 1));
        renderer.toneMapping = THREE.ACESFilmicToneMapping;
        renderer.toneMappingExposure = 1.05;
        renderer.shadowMap.enabled = true;
        renderer.shadowMap.type = THREE.PCFShadowMap;
        const scene = new THREE.Scene();
        const persp = new THREE.PerspectiveCamera(34, 1, R * 0.05, R * 60);
        const ortho = new THREE.OrthographicCamera(-1, 1, 1, -1, R * 0.01, R * 80);
        let cam = persp, isOrtho = false;
        scene.add(new THREE.HemisphereLight(0xffffff, 0x3c3c4c, 1.9));
        const key = new THREE.DirectionalLight(0xffffff, 2.6);
        key.position.set(1.4, 2.2, 1.2);
        key.castShadow = true;
        key.shadow.mapSize.set(1024, 1024);
        Object.assign(key.shadow.camera, { left: -R * 1.7, right: R * 1.7, top: R * 1.7, bottom: -R * 1.7, near: R * 0.1, far: R * 14 });
        key.shadow.camera.updateProjectionMatrix();
        scene.add(key);
        const rim = new THREE.DirectionalLight(0xffffff, 1.1);
        rim.position.set(-1.6, 0.8, -1.4);
        scene.add(rim);

        const mat = new THREE.MeshStandardMaterial({
          color: new THREE.Color(tok("--accent", "#3fae8c")),
          roughness: 0.46, metalness: 0.12,
        });
        const mesh = new THREE.Mesh(geo, mat);
        mesh.castShadow = true;
        scene.add(mesh);

        // soft contact shadow: the model reads as an object, not a sticker
        const ground = new THREE.Mesh(
          new THREE.PlaneGeometry(R * 12, R * 12),
          new THREE.ShadowMaterial({ opacity: 0.16 })
        );
        ground.rotation.x = -Math.PI / 2;
        ground.position.y = -size.y / 2 - R * 0.015;
        ground.receiveShadow = true;
        scene.add(ground);

        // a src list pages through models in one viewer
        const prevBtn = root.querySelector("[data-model-prev]");
        const nextBtn = root.querySelector("[data-model-next]");
        const countEl = root.querySelector("[data-model-count]");
        const dlLink = root.querySelector(".v5-model-dl");
        const rebuild = () => {
          setCorners();
          ground.geometry.dispose();
          ground.geometry = new THREE.PlaneGeometry(R * 12, R * 12);
          ground.position.y = -size.y / 2 - R * 0.015;
          fitBase();
          project();
          dirty = true; kick();
        };
        const swap = async (step) => {
          if (root.__busy) return;
          root.__busy = true;
          idx = (idx + step + srcs.length) % srcs.length;
          note.hidden = false; note.textContent = "Loading model…";
          try {
            const next = await readModel(srcs[idx]);
            mesh.geometry.dispose();
            mesh.geometry = next.geo;
            size = next.size; R = next.R;
            if (countEl) countEl.textContent = (idx + 1) + " / " + srcs.length;
            if (dlLink) dlLink.href = srcs[idx];
            rebuild();
            note.hidden = true;
          } catch (e) {
            fail("This model could not be shown.");
          } finally { root.__busy = false; }
        };
        if (prevBtn) prevBtn.addEventListener("click", () => swap(-1));
        if (nextBtn) nextBtn.addEventListener("click", () => swap(1));

        // ── the view cube: a little labelled box that mirrors the orbit ──
        const gScene = new THREE.Scene();
        const gCam = new THREE.OrthographicCamera(-1.6, 1.6, 1.6, -1.6, 0.1, 30);
        const faceMat = (text) => {
          const c = document.createElement("canvas");
          c.width = c.height = 128;
          const g = c.getContext("2d");
          g.fillStyle = tok("--paper-raised", "#f4f1ea"); g.fillRect(0, 0, 128, 128);
          g.strokeStyle = tok("--ink", "#1b1b1b"); g.lineWidth = 7; g.strokeRect(4, 4, 120, 120);
          g.fillStyle = tok("--ink", "#1b1b1b");
          g.font = "700 30px ui-monospace, monospace";
          g.textAlign = "center"; g.textBaseline = "middle";
          g.fillText(text, 64, 66);
          const tx = new THREE.CanvasTexture(c);
          tx.colorSpace = THREE.SRGBColorSpace;
          return new THREE.MeshStandardMaterial({ map: tx, roughness: 0.9, metalness: 0.0, transparent: true, opacity: 0.62, depthWrite: false });
        };
        const bev = 0.24;
        const bgeo = new THREE.BoxGeometry(2, 2, 2, 8, 8, 8);
        const gp = bgeo.attributes.position, gv = new THREE.Vector3(), gq = new THREE.Vector3();
        for (let i = 0; i < gp.count; i++) {
          gv.fromBufferAttribute(gp, i);
          gq.set(
            Math.max(-1 + bev, Math.min(1 - bev, gv.x)),
            Math.max(-1 + bev, Math.min(1 - bev, gv.y)),
            Math.max(-1 + bev, Math.min(1 - bev, gv.z)));
          gv.sub(gq).normalize().multiplyScalar(bev).add(gq);
          gp.setXYZ(i, gv.x, gv.y, gv.z);
        }
        bgeo.computeVertexNormals();
        const cube = new THREE.Mesh(bgeo, [
          faceMat("R"), faceMat("L"), faceMat("T"), faceMat("B"), faceMat("F"), faceMat("BK"),
        ]);
        gScene.add(cube);
        const gizInk = new THREE.Color(tok("--accent", "#3fae8c"));
        const edgeMat = new THREE.LineBasicMaterial({ color: gizInk, transparent: true, opacity: 0.95 });
        gScene.add(new THREE.LineSegments(new THREE.EdgesGeometry(bgeo, 25), edgeMat));
        const dotMat = new THREE.MeshBasicMaterial({ color: gizInk, transparent: true, opacity: 0.95 });
        for (const sx of [-1, 1]) for (const sy of [-1, 1]) for (const sz of [-1, 1]) {
          const dot = new THREE.Mesh(new THREE.SphereGeometry(0.11, 12, 10), dotMat);
          dot.position.set(sx * (1 - bev * 0.2), sy * (1 - bev * 0.2), sz * (1 - bev * 0.2));
          gScene.add(dot);
        }
        gScene.add(new THREE.AmbientLight(0xffffff, 1.6));
        const gl = new THREE.DirectionalLight(0xffffff, 1.8);
        gl.position.set(2, 3, 4);
        gScene.add(gl);
        const gsize = () => Math.max(71, Math.min(106, stage.clientWidth * 0.184));
        const drawCube = () => {
          const s = gsize(), w = stage.clientWidth, h = stage.clientHeight;
          renderer.autoClear = false;
          renderer.clearDepth();
          renderer.setScissorTest(true);
          renderer.setViewport(w - s - 10, 10, s, s);
          renderer.setScissor(w - s - 10, 10, s, s);
          gCam.position.set(0, 0, 8).applyQuaternion(camQ);
          gCam.up.set(0, 1, 0).applyQuaternion(camQ);
          gCam.lookAt(0, 0, 0);
          renderer.render(gScene, gCam);
          renderer.setScissorTest(false);
          renderer.setViewport(0, 0, w, h);
          renderer.autoClear = true;
        };

        // a view is a quaternion: any orientation is reachable
        const target = new THREE.Vector3(0, 0, 0);
        const sphPos = (th, ph) => new THREE.Vector3(Math.sin(ph) * Math.sin(th), Math.cos(ph), Math.sin(ph) * Math.cos(th));
        const qFromPos = (p, up = new THREE.Vector3(0, 1, 0)) => new THREE.Quaternion().setFromRotationMatrix(
          new THREE.Matrix4().lookAt(p, target, up));
        const home = qFromPos(sphPos(0.55, 1.18));
        const iso = qFromPos(sphPos(Math.PI / 4, Math.acos(1 / Math.sqrt(3))));
        const camQ = home.clone();
        let zoom = 1, base = 0;
        let spin = root.getAttribute("data-spin") === "1" && !still;
        let raf = 0, dirty = true, vdx = 0, vdy = 0, tween = null;
        // exact fit: project the box corners for this orientation and aspect,
        // so nothing clips and nothing is wasted
        const corners = [];
        const setCorners = () => {
          corners.length = 0;
          for (const sx of [-1, 1]) for (const sy of [-1, 1]) for (const sz of [-1, 1])
            corners.push(new THREE.Vector3(sx * size.x / 2, sy * size.y / 2, sz * size.z / 2));
        };
        setCorners();
        const fitBase = () => {
          const inv = camQ.clone().invert();
          const fv = persp.fov * Math.PI / 180;
          const fh = 2 * Math.atan(Math.tan(fv / 2) * persp.aspect);
          const v = new THREE.Vector3();
          let d = 0;
          for (const c of corners) {
            v.copy(c).applyQuaternion(inv);
            d = Math.max(d,
              v.z + Math.abs(v.y) / Math.tan(fv / 2),
              v.z + Math.abs(v.x) / Math.tan(fh / 2));
          }
          base = Math.max(d, R * 1.2) * 1.06;
        };
        const project = () => {
          const d = base * zoom;
          const hh = Math.tan((persp.fov * Math.PI / 180) / 2) * d;
          const hw = hh * persp.aspect;
          ortho.left = -hw; ortho.right = hw; ortho.top = hh; ortho.bottom = -hh;
          ortho.updateProjectionMatrix();
        };
        const place = () => {
          const d = base * zoom;
          cam.position.set(0, 0, 1).applyQuaternion(camQ).multiplyScalar(d);
          cam.up.set(0, 1, 0).applyQuaternion(camQ);
          cam.lookAt(target);
          ground.visible = cam.position.y > 0;
        };
        // one drag step, in the camera's own frame: the model follows the finger
        const turn = (dx, dy, k = 0.0085) => {
          const ax = new THREE.Vector3(1, 0, 0).applyQuaternion(camQ);
          const ay = new THREE.Vector3(0, 1, 0).applyQuaternion(camQ);
          camQ.premultiply(new THREE.Quaternion().setFromAxisAngle(ay, -dx * k));
          camQ.premultiply(new THREE.Quaternion().setFromAxisAngle(ax, -dy * k));
        };
        const moving = () => spin || tween || Math.abs(vdx) > 1e-4 || Math.abs(vdy) > 1e-4;
        const frame = (now) => {
          raf = 0;
          if (spin) {
            camQ.premultiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), 0.006));
            dirty = true;
          }
          if (Math.abs(vdx) > 1e-4 || Math.abs(vdy) > 1e-4) {
            turn(vdx, vdy);
            vdx *= 0.93; vdy *= 0.93;
            dirty = true;
          }
          if (tween) {
            const k = Math.min(1, (now - tween.t0) / tween.dur);
            const e = k < 0.5 ? 2 * k * k : 1 - Math.pow(-2 * k + 2, 2) / 2;
            camQ.slerpQuaternions(tween.q0, tween.q1, e);
            if (k >= 1) tween = null;
            dirty = true;
          }
          if (dirty) { dirty = false; place(); renderer.render(scene, cam); drawCube(); }
          if (moving() && onScreen) raf = requestAnimationFrame(frame);
        };
        const kick = () => { if (!raf) raf = requestAnimationFrame(frame); };
        const glide = (to) => {
          tween = { q0: camQ.clone(), q1: to.clone(), t0: performance.now(), dur: still ? 1 : 380 };
          kick();
        };
        const resize = () => {
          const w = stage.clientWidth, h = stage.clientHeight;
          if (!w || !h) return;
          renderer.setSize(w, h, false);
          persp.aspect = w / h;
          persp.updateProjectionMatrix();
          fitBase();
          project();
          dirty = true; kick();
        };
        if ("ResizeObserver" in window) new ResizeObserver(resize).observe(stage);
        resize();

        const reset = () => { zoom = 1; vdx = vdy = 0; glide(home); };
        const pointers = new Map();
        let pinch = 0;
        canvas.addEventListener("pointerdown", (e) => {
          // a click on the view cube flies to that view instead of orbiting
          const s = gsize();
          const box = stage.getBoundingClientRect();
          const lx = e.clientX - box.left, ly = e.clientY - box.top;
          if (lx > box.width - s - 10 && ly > box.height - s - 10) {
            const ndc = new THREE.Vector2(((lx - (box.width - s - 10)) / s) * 2 - 1, -(((ly - (box.height - s - 10)) / s) * 2 - 1));
            const ray = new THREE.Raycaster();
            ray.setFromCamera(ndc, gCam);
            const hit = ray.intersectObject(cube)[0];
            if (hit) {
              const l = cube.worldToLocal(hit.point.clone());
              const dir = new THREE.Vector3(
                Math.abs(l.x) > 0.62 ? Math.sign(l.x) : 0,
                Math.abs(l.y) > 0.62 ? Math.sign(l.y) : 0,
                Math.abs(l.z) > 0.62 ? Math.sign(l.z) : 0);
              if (dir.lengthSq()) {
                dir.normalize();
                const up = Math.abs(dir.y) > 0.99 ? new THREE.Vector3(0, 0, -1) : new THREE.Vector3(0, 1, 0);
                vdx = vdy = 0;
                glide(qFromPos(dir.multiplyScalar(3), up));
              }
            }
            if (spin) {
              spin = false;
              spinBtn.setAttribute("aria-pressed", "false");
              root.classList.remove("is-spinning");
            }
            return;
          }
          canvas.setPointerCapture(e.pointerId);
          pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
          root.classList.add("is-grabbing");
          vdx = vdy = 0; tween = null;
          // touching it takes over: the spin waits for the button again
          if (spin) {
            spin = false;
            spinBtn.setAttribute("aria-pressed", "false");
            root.classList.remove("is-spinning");
          }
          if (pointers.size === 2) { const [p, q] = [...pointers.values()]; pinch = Math.hypot(p.x - q.x, p.y - q.y); }
        });
        canvas.addEventListener("pointermove", (e) => {
          const p = pointers.get(e.pointerId);
          if (!p) return;
          const dx = e.clientX - p.x, dy = e.clientY - p.y;
          p.x = e.clientX; p.y = e.clientY;
          if (pointers.size === 2) {
            const [q, w] = [...pointers.values()];
            const gap = Math.hypot(q.x - w.x, q.y - w.y);
            if (pinch && gap) zoom = Math.min(3, Math.max(0.45, zoom * (pinch / gap)));
            pinch = gap;
            project();
          } else {
            turn(dx, dy);
            vdx = dx * 0.55; vdy = dy * 0.55;
          }
          dirty = true; kick();
        });
        const lift = (e) => {
          pointers.delete(e.pointerId);
          pinch = 0;
          if (!pointers.size) root.classList.remove("is-grabbing");
        };
        canvas.addEventListener("pointerup", lift);
        canvas.addEventListener("pointercancel", lift);
        canvas.addEventListener("wheel", (e) => {
          e.preventDefault();
          zoom = Math.min(3, Math.max(0.45, zoom * (1 + Math.sign(e.deltaY) * 0.1)));
          project();
          dirty = true; kick();
        }, { passive: false });
        canvas.addEventListener("dblclick", reset);
        let lastTap = 0, lastX = 0, lastY = 0;
        canvas.addEventListener("pointerup", (e) => {
          if (e.pointerType === "mouse") return;
          const now = performance.now();
          if (now - lastTap < 320 && Math.hypot(e.clientX - lastX, e.clientY - lastY) < 30) {
            reset();
            lastTap = 0;
          } else {
            lastTap = now; lastX = e.clientX; lastY = e.clientY;
          }
        });
        canvas.addEventListener("keydown", (e) => {
          const step = 14;
          if (e.key === "ArrowLeft") turn(-step, 0);
          else if (e.key === "ArrowRight") turn(step, 0);
          else if (e.key === "ArrowUp") turn(0, -step);
          else if (e.key === "ArrowDown") turn(0, step);
          else if (e.key === "+" || e.key === "=") { zoom = Math.max(0.45, zoom * 0.9); project(); }
          else if (e.key === "-" || e.key === "_") { zoom = Math.min(3, zoom * 1.1); project(); }
          else if (e.key === "r" || e.key === "R") reset();
          else if (e.key === "o" || e.key === "O") projBtn.click();
          else if (e.key === "w" || e.key === "W") wireBtn.click();
          else if (e.key === "f" || e.key === "F") fullBtn.click();
          else return;
          e.preventDefault(); tween = null; dirty = true; kick();
        });
        spinBtn.addEventListener("click", () => {
          spin = !spin;
          spinBtn.setAttribute("aria-pressed", String(spin));
          root.classList.toggle("is-spinning", spin);
          kick();
        });
        isoBtn.addEventListener("click", () => { vdx = vdy = 0; glide(iso); });
        projBtn.addEventListener("click", () => {
          isOrtho = !isOrtho;
          cam = isOrtho ? ortho : persp;
          projBtn.setAttribute("aria-pressed", String(isOrtho));
          projBtn.title = isOrtho ? "Orthographic - click for perspective" : "Perspective - click for orthographic";
          if (isOrtho) project();
          dirty = true; kick();
        });
        wireBtn.addEventListener("click", () => {
          mat.wireframe = !mat.wireframe;
          wireBtn.setAttribute("aria-pressed", String(mat.wireframe));
          dirty = true; kick();
        });
        // no battery spent drawing a model that is off screen
        let onScreen = true;
        if ("IntersectionObserver" in window) {
          new IntersectionObserver((es) => es.forEach((en) => {
            onScreen = en.isIntersecting;
            if (onScreen) kick();
          })).observe(stage);
        }
        if (spin) { spinBtn.setAttribute("aria-pressed", "true"); root.classList.add("is-spinning"); }
        clearTimeout(watchdog);
        note.hidden = true;
        root.classList.remove("is-error");
        root.classList.add("is-ready");
        kick();
      }).catch((e) => {
        clearTimeout(watchdog);
        root.setAttribute("data-model-error", String((e && e.message) || e).slice(0, 160));
        fail("This model could not be shown.");
      });
    };
    // three is ~1.7 MB: only start when the model is near the viewport
    if ("IntersectionObserver" in window) {
      const io = new IntersectionObserver((es) => es.forEach((e) => {
        if (e.isIntersecting) { io.unobserve(e.target); start(e.target); }
      }), { rootMargin: "300px" });
      roots.forEach((r) => io.observe(r));
    } else roots.forEach(start);
  }

  // a wide model spans the visible viewport: its column can sit off-centre
  // (a rail dodges the page), so measure where the figure would start and
  // pull it to the edge instead of guessing from 50% - 50vw
  function wireWideModels() {
    const figs = [...document.querySelectorAll(".v5-model[data-wide]")];
    if (!figs.length) return;
    let raf = 0;
    const measure = () => {
      raf = 0;
      const vw = document.documentElement.clientWidth;
      figs.forEach((fig) => {
        fig.style.setProperty("--wide-l", "0px");
        fig.style.setProperty("--wide-w", vw + "px");
        const left = fig.getBoundingClientRect().left;
        fig.style.setProperty("--wide-l", Math.round(left) + "px");
      });
    };
    const schedule = () => { if (!raf) raf = requestAnimationFrame(measure); };
    // measure now, not only on rAF: a background tab never runs the frame
    measure();
    addEventListener("resize", schedule, { passive: true });
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(measure).catch(() => {});
    if ("ResizeObserver" in window) figs.forEach((f) => new ResizeObserver(measure).observe(f.parentElement));
  }

  // the wrapping carousel reaches the screen edge on the side away from the
  // rail: measure the gutter from its column to the viewport, once per resize
  function wireCarousels() {
    const wraps = document.querySelectorAll(".v5-carousel-wrap");
    if (!wraps.length) return;
    let raf = 0;
    const measure = () => {
      raf = 0;
      const vw = document.documentElement.clientWidth;
      const edge = document.body.dataset.edge || "";
      const vertical = parseFloat(getComputedStyle(document.body).getPropertyValue("--dock-clear-x")) > 0;
      wraps.forEach((el) => {
        const r = el.parentElement.getBoundingClientRect();
        const side = el.getAttribute("data-side") === "left" ? "left" : "right";
        const room = side === "left" ? r.left : vw - r.right;
        // the image runs rail-to-screen only when a rail stands opposite it;
        // otherwise it stays in its column (never bleed under the rail)
        const bleed = vertical && edge !== side ? room : 0;
        el.style.setProperty("--edge-bleed", Math.max(0, Math.round(bleed)) + "px");
      });
    };
    const schedule = () => { if (!raf) raf = requestAnimationFrame(measure); };
    schedule();
    addEventListener("resize", schedule, { passive: true });
  }

  // the chapter rules reach the page edges: the bar floats over them, so a
  // line that stops at the column looks like a stray stroke under the rail
  function wireRules() {
    const heads = [...document.querySelectorAll(".section-head")]
      // a section shown inside a demo cell keeps its column-width rule
      .filter((h) => !h.closest(".v5-entry, .demo, .panel"));
    if (!heads.length) return;
    const measure = () => {
      const vw = document.documentElement.clientWidth;
      heads.forEach((h) => {
        // the page column, not the head: a head that the bar dodges is
        // shifted, and the rule should still start at the screen edge
        const r = (h.closest(".wrap") || h).getBoundingClientRect();
        h.style.setProperty("--rule-l", Math.max(0, Math.round(r.left)) + "px");
        h.style.setProperty("--rule-r", Math.max(0, Math.round(vw - r.right)) + "px");
      });
    };
    measure();
    addEventListener("resize", measure, { passive: true });
    // the bar can dodge a head after load (margin + max-width change), which
    // moves the edge the rule starts from: watch the box, not just the window
    if ("ResizeObserver" in window) {
      const ro = new ResizeObserver(measure);
      heads.forEach((h) => ro.observe(h));
    }
  }

  // fill the chips from the palette actually in force where they sit, so an
  // island shows its own colours and the page shows the current one
  function wirePaletteMaps() {
    document.querySelectorAll(".v5-pal").forEach((map) => {
      const scope = map.closest("[data-palette]") || document.documentElement;
      const cs = getComputedStyle(scope);
      map.querySelectorAll("[data-pal-token]").forEach((el) => {
        const v = cs.getPropertyValue(el.getAttribute("data-pal-token")).trim();
        // the gradient does the work: full colour at the top, settling into
        // the page's paper at the bottom
        if (v) el.style.background = `linear-gradient(180deg, ${v} 0%, ${v} 62%, color-mix(in srgb, ${v} 22%, var(--paper)) 100%)`;
      });
      map.querySelectorAll("[data-pal-value]").forEach((el) => {
        const v = cs.getPropertyValue(el.getAttribute("data-pal-value")).trim();
        if (v) el.textContent = v;
      });
      queueLedger(map);
    });
  }

  // the ledger arrives once, in order: tiles first, then the lines, never
  // replaying when the palette switch repaints it
  const ledgerSeen = new WeakSet();
  let ledgerIO = null;
  function queueLedger(map) {
    if (ledgerSeen.has(map)) return;
    if (!("IntersectionObserver" in window)) { animateLedger(map); return; }
    if (!ledgerIO) ledgerIO = new IntersectionObserver((es) => es.forEach((e) => {
      if (e.isIntersecting) { ledgerIO.unobserve(e.target); animateLedger(e.target); }
    }), { rootMargin: "100px" });
    ledgerIO.observe(map);
  }
  function animateLedger(map) {
    if (ledgerSeen.has(map)) return;
    ledgerSeen.add(map);
    if (window.DS && DS.motionOff && DS.motionOff()) return;
    const items = [...map.querySelectorAll(".v5-pal-tile, .v5-pal-item")];
    items.forEach((el, i) => el.animate([
      { opacity: 0, transform: "translateY(7px)" },
      { opacity: 1, transform: "none" },
    ], {
      duration: 260, delay: Math.min(i, 10) * 35, fill: "backwards",
      easing: "cubic-bezier(0.2, 0.7, 0.2, 1)",
    }));
  }

  let lottieLib = null;
  function loadLottie() {
    if (!lottieLib) lottieLib = new Promise((resolve, reject) => {
      if (window.lottie) { resolve(window.lottie); return; }
      const s = document.createElement("script");
      s.src = "/lrdl/vendor/lottie/lottie_light.min.js";
      s.onload = () => (window.lottie ? resolve(window.lottie) : reject(new Error("lottie missing")));
      s.onerror = reject;
      document.head.appendChild(s);
    });
    return lottieLib;
  }

  // one box, one animation: the lazy viewers and the one-shot bursts share it
  function playLottie(box, { loop = true, once = false } = {}) {
    if (!box || box.__lottie) return null;
    box.__lottie = true;
    const src = box.getAttribute("data-src");
    const autoplay = !(window.DS && DS.motionOff && DS.motionOff());
    return Promise.all([loadLottie(), fetch(src).then((r) => r.json())])
      .then(([lottie, animationData]) => {
        const anim = lottie.loadAnimation({ container: box, renderer: "svg", loop, autoplay, animationData });
        box.__anim = anim;
        box.classList.add("is-ready");
        if (once) {
          const drop = () => { try { anim.destroy(); } catch (_) {} box.remove(); };
          anim.addEventListener("complete", drop);
          setTimeout(() => { if (box.isConnected) drop(); }, 2600);
        }
        return anim;
      })
      .catch(() => box.classList.add("is-error"));
  }

  function wireLottie() {
    const boxes = document.querySelectorAll("[data-lottie]");
    if (!boxes.length) return;
    if ("IntersectionObserver" in window) {
      const io = new IntersectionObserver((es) => es.forEach((e) => {
        if (e.isIntersecting) { io.unobserve(e.target); playLottie(e.target); }
      }), { rootMargin: "200px" });
      boxes.forEach((b) => io.observe(b));
    } else boxes.forEach((b) => playLottie(b));
  }

  // one shipped animation, played once, where the thing happened
  function lottieMoment(host, name, size, inline) {
    if (!host || !host.appendChild) return;
    if (window.DS && DS.motionOff && DS.motionOff()) return;
    const box = document.createElement("span");
    box.className = "v5-lottie" + (inline ? " v5-lottie-inline" : " v5-lottie-burst");
    box.setAttribute("data-src", LOTTIE_NAMES[name]);
    box.setAttribute("aria-hidden", "true");
    box.style.setProperty("--size", size);
    host.appendChild(box);
    playLottie(box, { loop: false, once: true });
  }

  // the shipped animations on the components that mean them: a heart when a
  // like turns on, a check when a toast says something worked
  function wireLottieMoments() {
    const burst = (host, name, size) => lottieMoment(host, name, size, false);
    document.addEventListener("click", (e) => {
      const like = e.target.closest && e.target.closest(".like");
      if (!like) return;
      const on = like.classList.contains("is-on") || like.classList.contains("active")
        || like.getAttribute("aria-pressed") === "true";
      if (on) burst(like, "heart", "54px");
    });
    const check = (toast) => {
      if (!toast || toast.__check || toast.hasAttribute("data-lottie")) return;
      if (toast.matches(".tone-bad, .bad, .error, [data-tone=bad]")) return;
      toast.__check = true;
      const box = document.createElement("span");
      box.className = "v5-lottie";
      box.setAttribute("data-src", LOTTIE_NAMES.check);
      box.setAttribute("aria-hidden", "true");
      box.style.setProperty("--size", "18px");
      toast.prepend(box);
      playLottie(box);
    };
    document.querySelectorAll(".toast").forEach(check);
    new MutationObserver((ms) => ms.forEach((m) => m.addedNodes.forEach((n) => {
      if (n.nodeType !== 1) return;
      if (n.matches && n.matches(".toast")) check(n);
      else if (n.querySelectorAll) n.querySelectorAll(".toast").forEach(check);
    }))).observe(document.body, { childList: true, subtree: true });
  }

  // meters and bar rows fill from zero the first time they are seen
  function wireBarFills() {
    const fills = document.querySelectorAll(".v5-barrow-fill, .progress > span");
    if (!fills.length) return;
    const grow = (el) => {
      if (el.__grown) return;
      el.__grown = true;
      if (window.DS && DS.motionOff && DS.motionOff()) return;
      if (!el.animate) return;
      const to = getComputedStyle(el).width;
      if (!to || to === "0px") return;
      el.animate([{ width: "0px" }, { width: to }],
        { duration: 520, easing: "cubic-bezier(0.2, 0.8, 0.2, 1)", fill: "backwards" });
    };
    if ("IntersectionObserver" in window) {
      const io = new IntersectionObserver((es) => es.forEach((e) => {
        if (e.isIntersecting) { io.unobserve(e.target); grow(e.target); }
      }), { rootMargin: "80px" });
      fills.forEach((f) => io.observe(f));
    } else fills.forEach(grow);
  }

  // one-shot entrance for the page's groups: each element rises once the
  // first time it is seen, then it is done - leaving never replays it
  function wireReveals() {
    if (!("IntersectionObserver" in window) || !Element.prototype.animate) return;
    if (window.DS && DS.motionOff && DS.motionOff()) return;
    const sel = ".section-head, .v5-post, .v5-event, .v5-team, .v5-faq, .v5-newsletter,"
      + " .v5-signin, .v5-statband, .v5-profile, .v5-comment, .v5-testimonial, .v5-contact,"
      + " .v5-changelog, .v5-statuspage, .v5-pdf, .v5-figure, .v5-photogrid, .v5-photo,"
      + " .v5-pricing, .v5-feature, .v5-terminal, .v5-json, .media-player, .file-viewer,"
      + " .table-wrap, .datagrid, .carousel, .v5-scroller, .v5-fieldset, .v5-toolbar,"
      + " .v5-searchbar, .v5-checkgroup, .v5-radiogroup, .v5-chipset,"
      // the rest of the page's groups: editorial, data, feedback, controls
      + " .v5-toc, .v5-tabbar, .v5-footer, .v5-pagehead, .v5-steps, .v5-timeline,"
      + " .v5-activity, .v5-chat, .v5-accordion, .v5-details, .v5-pager, .v5-crumbs,"
      + " .v5-chart, .v5-kpi, .v5-legend, .v5-meter, .v5-alert, .v5-banner, .v5-snackbar,"
      + " .v5-fab, .v5-dl, .v5-address, .v5-heat, .v5-swatches, .v5-menu, .v5-dropzone,"
      + " .v5-sidenote, .v5-caption, .v5-pullquote, .v5-anchor, .v5-footnotes, .v5-log,"
      + " .v5-kv, .v5-progresslist, .v5-filelist, .v5-tree, .v5-diff, .v5-otp, .v5-date,"
      + " .v5-stepper, .v5-readingtime, .tags, .cluster,"
      + " .v5-hero .masthead, .v5-hero .display, .v5-hero .lede, .v5-hero .cluster,"
      + " .v5-entry, .code, .field, .switch, .seg, .slider-field, .select, .empty-state,"
      + " .masonry, .aspect, .embed, .cover, .flow, .imposter, .container, .sticky,"
      + " .delta, .bignum, .byline, .article, .rating-summary, .help, .timeago, .status";
    // never inside the bar or an overlay (those have their own motion), and
    // never nested: the outermost group is the one that enters
    const all = new Set([...document.querySelectorAll(sel)]
      .filter((el) => !el.closest(".dock, dialog, [popover], .toast, .modal")));
    const els = [...all].filter((el) => {
      for (let p = el.parentElement; p; p = p.parentElement) if (all.has(p)) return false;
      return true;
    });
    if (!els.length) return;
    const io = new IntersectionObserver((es) => {
      const hits = es.filter((e) => e.isIntersecting);
      if (!hits.length) return;
      hits.forEach((h) => io.unobserve(h.target));
      // a batch enters in reading order, not all at once
      hits.sort((x, y) => els.indexOf(x.target) - els.indexOf(y.target));
      hits.forEach((h, i) => {
        const el = h.target;
        el.__revealed = true;
        el.animate([
          { opacity: 0, translate: "0 14px" },
          { opacity: 1, translate: "0 0" },
        ], {
          duration: 420, delay: Math.min(i, 6) * 55, fill: "backwards",
          easing: "cubic-bezier(0.25, 1.12, 0.35, 1)",
        });
        // inside a group, the small parts follow it in: swatches, avatars,
        // badges, chips, rows, captions, transports, bars, dots - never more
        // than a handful
        const micro = ".swatch, .avatar, .badge, .chip, .tag, .pill, tr, .list li,"
          + " .carousel-slide figcaption, .slide-transport, .bars i, .steps li, .v5-stepper > *,"
          + " .mp-btn, .mp-cover, .timeline li, .pager button, .dg-row,"
          + " .check-box, .seg-btn, .slider-thumb, .switch i, .empty-icon,"
          + " .rating .star, .v5-heat i, .donut circle";
        [...el.querySelectorAll(micro)].slice(0, 8).forEach((k, j) => {
          const grows = k.matches(".bars i");
          k.animate(grows
            ? [{ scale: "1 0.15" }, { scale: "1 1" }]
            : [{ opacity: 0, scale: "0.86" }, { opacity: 1, scale: "1" }], {
            duration: grows ? 420 : 260,
            delay: 140 + Math.min(i, 6) * 55 + j * 40, fill: "backwards",
            easing: "cubic-bezier(0.2, 0.8, 0.2, 1)",
          });
        });
      });
    }, { rootMargin: "0px 0px -40px 0px" });
    els.forEach((el) => io.observe(el));
  }

  function wire() {
    wirePdf();
    wireLottie();
    wireLottieMoments();
    wireReveals();
    wireBarFills();
    wireModels();
    wireWideModels();
    wireCarousels();
    wireRules();
    wirePaletteMaps();
    if (UI.wireMedia) { try { UI.wireMedia(); } catch (_) {} }
    if (UI.wireMarquee) { try { UI.wireMarquee(); } catch (_) {} }
    if (UI.wireCounter) { try { UI.wireCounter(); } catch (_) {} }
    if (UI.wireLike) { try { UI.wireLike(); } catch (_) {} }
    document.querySelectorAll("[data-tabs]").forEach((root) => {
      const tabs = root.querySelectorAll("[data-tab]");
      const panels = root.querySelectorAll("[data-tabpanel]");
      if (panels.length && ![...panels].some((p) => p.classList.contains("on"))) panels[0].classList.add("on");
      if (tabs.length && ![...tabs].some((t) => t.getAttribute("aria-selected") === "true")) tabs[0].setAttribute("aria-selected", "true");
    });
    // the floating bar: one attribute on <body>, the runtime does the rest
    const body = document.body;
    if (body && body.hasAttribute("data-dock") && UI.dock && !window.__dock) {
      window.__dock = UI.dock({
        label: body.getAttribute("data-dock") || document.title,
        autoNav: true, navSelector: "main .section[id]",
        brand: {
          text: body.getAttribute("data-dock-brand") || "",
          logo: body.getAttribute("data-dock-logo") || "",
          icon: body.getAttribute("data-dock-icon") || "",
          href: body.getAttribute("data-dock-href") || "#top",
        },
      });
      setTimeout(() => { try { window.__dock.refresh(); } catch (_) {} }, 60);
      // once the bar has settled, the page's clearance eases instead of
      // snapping when a resize moves the bar to another edge
      setTimeout(() => document.documentElement.classList.add("dock-settled"), 600);
      // the page is on screen now: split it into words so the bar can dodge
      setTimeout(() => { try { if (window.DS && DS.reflow) { DS.reflow.split(); DS.reflow.capture(); } } catch (_) {} }, 120);
    }
    // a switch that names a real setting is the setting, not a demo
    document.querySelectorAll("[data-setting]").forEach((wrap) => {
      const key = wrap.getAttribute("data-setting");
      const input = wrap.querySelector("input");
      if (!input || !window.DS || !DS.prefs) return;
      const on = () => (key === "dodge" ? DS.prefs.get("dodge") !== "0" : DS.prefs.get(key) === "1");
      input.checked = on();
      input.addEventListener("change", () => {
        const v = input.checked;
        if (key === "dodge" && window.__dock && __dock.dodge) __dock.dodge(v);
        else DS.prefs.set(key, v ? "1" : "0");
        if (key === "motion" && window.__dock && __dock.refresh) __dock.refresh();
      });
    });
    // theme toggle: flips the page theme and remembers it
    const themeBtns = document.querySelectorAll("[data-theme-toggle]");
    if (themeBtns.length) {
      let stored = null;
      try { stored = localStorage.getItem("v5-theme"); } catch (_) {}
      if (stored === "dark" || stored === "light") document.documentElement.setAttribute("data-theme", stored);
      const isDark = () => document.documentElement.getAttribute("data-theme") === "dark"
        || (!document.documentElement.getAttribute("data-theme") && matchMedia("(prefers-color-scheme: dark)").matches);
      // the label swaps with a small morph instead of blinking
      const paintTheme = (morph) => themeBtns.forEach((b) => {
        const next = isDark() ? b.getAttribute("data-light") : b.getAttribute("data-dark");
        if (!morph || next === b.textContent || !b.animate || (window.DS && DS.motionOff && DS.motionOff())) {
          b.textContent = next;
          return;
        }
        const out = b.animate([{ opacity: 1, translate: "0 0" }, { opacity: 0, translate: "0 -5px" }], { duration: 110, easing: "ease-in" });
        out.onfinish = () => {
          b.textContent = next;
          b.animate([{ opacity: 0, translate: "0 5px" }, { opacity: 1, translate: "0 0" }],
            { duration: 190, easing: "cubic-bezier(0.2, 0.8, 0.2, 1)" });
        };
      });
      themeBtns.forEach((b) => b.addEventListener("click", () => {
        document.documentElement.setAttribute("data-theme", isDark() ? "light" : "dark");
        try { localStorage.setItem("v5-theme", isDark() ? "dark" : "light"); } catch (_) {}
        if (window.__dock && __dock.refresh) __dock.refresh();
        paintTheme(true);
      }));
      paintTheme();
    }
    // a form that is a demo (not a search) answers in place: the button
    // ticks, the toast says it was sent
    document.querySelectorAll("[data-v5-form]").forEach((form) => form.addEventListener("submit", (e) => {
      e.preventDefault();
      // an invalid field is the browser's to flag, not something to
      // celebrate with a check (submit normally never fires when invalid)
      if (form.checkValidity && !form.checkValidity()) { form.reportValidity(); return; }
      const btn = form.querySelector('[type="submit"]') || form.querySelector(".btn");
      lottieMoment(btn, "check", "16px", true);
      if (window.DS && DS.toast) DS.toast({ text: form.getAttribute("data-v5-form") || "Sent", tone: "ok" });
    }));
    // copy to clipboard
    document.querySelectorAll("[data-copy]").forEach((b) => b.addEventListener("click", async () => {
      try { await navigator.clipboard.writeText(b.getAttribute("data-copy") || ""); } catch (_) {}
      if (window.DS && DS.toast) DS.toast({ text: b.getAttribute("data-copy-done") || "Copied", tone: "ok" });
      // the button itself shows the check, not just the toast
      lottieMoment(b, "check", "15px", true);
    }));
    // print
    document.querySelectorAll("[data-print]").forEach((b) => b.addEventListener("click", () => window.print()));
    // a live clock (one timer for all of them)
    const clocks = document.querySelectorAll("[data-clock]");
    if (clocks.length) {
      const tick = () => clocks.forEach((c) => {
        const d = new Date(), f = c.getAttribute("data-format");
        c.textContent = f === "date" ? d.toLocaleDateString() : f === "both" ? d.toLocaleString() : d.toLocaleTimeString();
        c.setAttribute("datetime", d.toISOString());
        // the tick is a breath, not a jump
        if (c.animate && !(window.DS && DS.motionOff && DS.motionOff())) c.animate([{ opacity: 0.5 }, { opacity: 1 }], { duration: 220 });
      });
      tick();
      setInterval(tick, 1000);
    }
    // shelves: wheel/touch scroll natively; a mouse can drag the row
    document.querySelectorAll("[data-shelf]").forEach((shelf) => {
      if (shelf.__shelf) return;
      shelf.__shelf = true;
      let down = false, x0 = 0, s0 = 0, moved = 0;
      shelf.addEventListener("pointerdown", (e) => {
        if (e.pointerType !== "mouse") return;
        down = true; x0 = e.clientX; s0 = shelf.scrollLeft; moved = 0;
        shelf.classList.add("is-grabbing");
        try { shelf.setPointerCapture(e.pointerId); } catch (_) {}
      });
      shelf.addEventListener("pointermove", (e) => {
        if (!down) return;
        const dx = e.clientX - x0;
        moved = Math.max(moved, Math.abs(dx));
        shelf.scrollLeft = s0 - dx;
      });
      const up = () => { if (!down) return; down = false; shelf.classList.remove("is-grabbing"); };
      shelf.addEventListener("pointerup", up);
      shelf.addEventListener("pointercancel", up);
      // a drag is not a tap: swallow the click it would leave behind
      shelf.addEventListener("click", (e) => {
        if (moved > 6) { e.preventDefault(); e.stopPropagation(); moved = 0; }
      }, true);
    });
    // command lists: typing narrows rows, a group with no rows goes away
    document.querySelectorAll("[data-cmdlist]").forEach((box) => {
      const input = box.querySelector(".v5-cl-input");
      const rows = [...box.querySelectorAll(".v5-cl-row")];
      const groups = [...box.querySelectorAll(".v5-cl-group")];
      const empty = box.querySelector(".v5-cl-empty");
      if (!input) return;
      const apply = () => {
        const q = input.value.trim().toLowerCase();
        let shown = 0;
        rows.forEach((r) => {
          // the group's name is part of what you can search for
          const g = r.closest(".v5-cl-group");
          const hay = ((g && g.querySelector("b") ? g.querySelector("b").textContent : "") + " " + r.textContent).toLowerCase();
          const hit = !q || hay.includes(q);
          r.hidden = !hit;
          if (hit) shown++;
        });
        groups.forEach((g) => { g.hidden = ![...g.querySelectorAll(".v5-cl-row")].some((r) => !r.hidden); });
        if (empty) empty.hidden = shown > 0;
      };
      input.addEventListener("input", apply);
      input.addEventListener("keydown", (e) => { if (e.key === "Escape") { input.value = ""; apply(); } });
      rows.forEach((r) => r.addEventListener("click", () => {
        rows.forEach((x) => x.setAttribute("aria-selected", "false"));
        r.setAttribute("aria-selected", "true");
      }));
      apply();
    });
    // filter bars: narrow a list and say how much is left
    document.querySelectorAll("[data-filterbar]").forEach((bar) => {
      const target = document.querySelector(bar.getAttribute("data-target"));
      const input = bar.querySelector(".v5-fb-input");
      const count = bar.querySelector(".v5-fb-count");
      const clear = bar.querySelector(".v5-fb-clear");
      if (!target || !input) return;
      const items = [...target.children];
      const apply = () => {
        const q = input.value.trim().toLowerCase();
        let shown = 0;
        items.forEach((el) => {
          const hide = !!q && !el.textContent.toLowerCase().includes(q);
          el.style.display = hide ? "none" : (el.tagName.indexOf("LRDL-") === 0 ? "contents" : "");
          if (!hide) shown++;
        });
        if (count) count.textContent = shown + " / " + items.length;
        if (clear) clear.hidden = !q;
      };
      input.addEventListener("input", apply);
      if (clear) clear.addEventListener("click", () => { input.value = ""; apply(); input.focus(); });
      apply();
    });
    // inline edits: click to rename, Enter or blur saves, Escape cancels
    document.querySelectorAll("[data-inline-edit]").forEach((box) => {
      const view = box.querySelector(".v5-ie-view");
      const input = box.querySelector(".v5-ie-input");
      if (!view || !input) return;
      let original = box.getAttribute("data-value") || view.textContent;
      const open = () => {
        original = box.getAttribute("data-value") || view.textContent;
        input.value = original;
        view.hidden = true; input.hidden = false;
        input.focus(); input.select();
      };
      const close = (commit) => {
        if (commit && input.value.trim()) {
          box.setAttribute("data-value", input.value.trim());
          view.textContent = input.value.trim();
        } else {
          input.value = original;
        }
        input.hidden = true; view.hidden = false; view.focus();
      };
      view.addEventListener("click", open);
      input.addEventListener("keydown", (e) => {
        if (e.key === "Enter") { e.preventDefault(); close(true); }
        else if (e.key === "Escape") { e.preventDefault(); close(false); }
      });
      input.addEventListener("blur", () => { if (!input.hidden) close(true); });
    });
    // save bars: save ticks and settles, discard puts it away
    document.querySelectorAll("[data-savebar]").forEach((bar) => {
      const text = bar.querySelector(".v5-sb-text");
      const save = bar.querySelector('[data-sb="save"]');
      const discard = bar.querySelector('[data-sb="discard"]');
      if (save) save.addEventListener("click", () => {
        lottieMoment(save, "check", "15px", true);
        if (text) text.textContent = "Saved";
        bar.classList.add("is-saved");
        if (save) save.disabled = true;
        if (discard) discard.disabled = true;
      });
      if (discard) discard.addEventListener("click", () => {
        const hide = () => { bar.hidden = true; };
        if (!bar.animate || (window.DS && DS.motionOff && DS.motionOff())) { hide(); return; }
        // the animation is decoration: hiding must not depend on it finishing
        // (a background tab, or a paused animation, would never fire onfinish)
        bar.animate([{ opacity: 1, translate: "0 0" }, { opacity: 0, translate: "0 10px" }], { duration: 220, fill: "forwards" });
        setTimeout(hide, 240);
      });
    });
    // code tabs: one language at a time, the copy button follows it
    document.querySelectorAll("[data-codetabs]").forEach((box) => {
      const tabs = [...box.querySelectorAll("[data-ct]")];
      const panels = [...box.querySelectorAll("[data-ct-panel]")];
      const copy = box.querySelector("[data-copy]");
      const choose = (i) => {
        tabs.forEach((t, j) => {
          t.classList.toggle("is-on", j === i);
          t.setAttribute("aria-selected", String(j === i));
          t.tabIndex = j === i ? 0 : -1;
        });
        panels.forEach((p, j) => { p.hidden = j !== i; });
        if (copy) copy.setAttribute("data-copy", (panels[i] && panels[i].textContent) || "");
      };
      tabs.forEach((tab, i) => {
        tab.addEventListener("click", () => choose(i));
        // the tablist is one stop: arrows move between tabs
        tab.addEventListener("keydown", (e) => {
          const last = tabs.length - 1;
          const to = e.key === "ArrowRight" ? (i === last ? 0 : i + 1)
            : e.key === "ArrowLeft" ? (i === 0 ? last : i - 1)
            : e.key === "Home" ? 0 : e.key === "End" ? last : -1;
          if (to < 0) return;
          e.preventDefault();
          choose(to);
          tabs[to].focus();
        });
      });
    });
    // polls: one vote, then the bars re-tally
    document.querySelectorAll("[data-poll]").forEach((poll) => {
      const opts = [...poll.querySelectorAll(".v5-poll-opt")];
      const tally = () => {
        const votes = opts.map((o) => Number(o.querySelector("small").textContent) || 0);
        const total = votes.reduce((x, y) => x + y, 0) || 1;
        opts.forEach((o, i) => o.querySelector(".v5-poll-bar").style.setProperty("--v", (votes[i] / total * 100).toFixed(1) + "%"));
      };
      tally();
      const btn = poll.querySelector("[data-poll-vote]");
      if (!btn) return;
      btn.addEventListener("click", () => {
        const picked = poll.querySelector("input:checked");
        if (!picked) {
          btn.animate([{ translate: "-3px 0" }, { translate: "3px 0" }, { translate: "0 0" }], { duration: 200 });
          return;
        }
        const opt = picked.closest(".v5-poll-opt");
        const small = opt.querySelector("small");
        small.textContent = String((Number(small.textContent) || 0) + 1);
        opt.classList.add("is-picked");
        poll.querySelectorAll("input").forEach((i) => { i.disabled = true; });
        btn.textContent = "Voted"; btn.disabled = true;
        tally();
      });
    });
    // the nav marks the section you are on
    const markNav = () => document.querySelectorAll(".v5-nav a, .v5-tabbar a").forEach((link) => {
      const href = link.getAttribute("href") || "";
      if (href && href !== "#" && href === location.hash) link.setAttribute("aria-current", "page");
      else link.removeAttribute("aria-current");
    });
    markNav();
    addEventListener("hashchange", markNav);
    // filter: one search box narrows whatever it points at
    document.querySelectorAll("[data-filter]").forEach((input) => {
      const target = document.querySelector(input.getAttribute("data-filter"));
      if (!target) return;
      const items = [...target.children];
      input.addEventListener("input", () => {
        const q = input.value.trim().toLowerCase();
        items.forEach((el) => {
          const hide = !!q && !el.textContent.toLowerCase().includes(q);
          // a v5 host is display:contents inline, so `hidden` alone would lose
          el.style.display = hide ? "none" : (el.tagName.indexOf("LRDL-") === 0 ? "contents" : "");
        });
      });
    });
    // a progress line for the whole page
    const pageProgress = document.querySelectorAll(".v5-scrollprogress");
    if (pageProgress.length) {
      let raf = 0;
      const drawProgress = () => {
        raf = 0;
        const max = document.documentElement.scrollHeight - innerHeight;
        const p = max > 0 ? Math.max(0, Math.min(100, (scrollY / max) * 100)) : 0;
        pageProgress.forEach((el) => { el.style.setProperty("--p", p.toFixed(2) + "%"); el.setAttribute("aria-valuenow", String(Math.round(p))); });
      };
      addEventListener("scroll", () => { if (!raf) raf = requestAnimationFrame(drawProgress); }, { passive: true });
      drawProgress();
    }
    // countdowns
    const countdowns = document.querySelectorAll("[data-countdown]");
    if (countdowns.length) {
      const tickDown = () => countdowns.forEach((el) => {
        const to = new Date(el.getAttribute("data-countdown")).getTime();
        const left = Math.max(0, to - Date.now());
        if (!left) { el.textContent = "now"; return; }
        const d = Math.floor(left / 864e5), h = Math.floor(left / 36e5) % 24, m = Math.floor(left / 6e4) % 60, s = Math.floor(left / 1e3) % 60;
        el.textContent = (d ? d + "d " : "") + [h, m, s].map((n) => String(n).padStart(2, "0")).join(":");
        if (el.animate && !(window.DS && DS.motionOff && DS.motionOff())) el.animate([{ opacity: 0.5 }, { opacity: 1 }], { duration: 260 });
      });
      tickDown();
      setInterval(tickDown, 1000);
    }
    // steppers
    document.querySelectorAll("[data-stepper]").forEach((box) => {
      const input = box.querySelector("input");
      const min = Number(box.getAttribute("data-min")), max = Number(box.getAttribute("data-max"));
      box.querySelectorAll("[data-step]").forEach((b) => b.addEventListener("click", () => {
        const v = Math.max(min, Math.min(max, (Number(input.value) || 0) + Number(b.getAttribute("data-step"))));
        input.value = String(v);
        input.dispatchEvent(new Event("change", { bubbles: true }));
      }));
    });
    // reading time
    document.querySelectorAll("[data-readingtime]").forEach((el) => {
      const target = document.querySelector(el.getAttribute("data-target"));
      if (!target) return;
      const words = (target.textContent || "").trim().split(/\s+/).filter(Boolean).length;
      const mins = Math.max(1, Math.round(words / (Number(el.getAttribute("data-wpm")) || 200)));
      el.textContent = mins + " " + (el.getAttribute("data-label") || "min read");
    });
    // lightbox
    document.querySelectorAll("[data-lightbox]").forEach((b) => b.addEventListener("click", () => {
      const d = document.getElementById(b.getAttribute("data-lightbox"));
      if (d && d.showModal) { d.showModal(); requestAnimationFrame(() => { morphFrom(b, d); choreograph(d); }); }
    }));
    // otp: one digit per box, forward on type, back on delete, paste fills
    document.querySelectorAll("[data-otp]").forEach((box) => {
      const inputs = [...box.querySelectorAll("input")];
      inputs.forEach((inp, i) => {
        inp.addEventListener("input", () => {
          inp.value = inp.value.replace(/\D/g, "").slice(0, 1);
          if (inp.value && inputs[i + 1]) inputs[i + 1].focus();
        });
        inp.addEventListener("keydown", (e) => {
          if (e.key === "Backspace" && !inp.value && inputs[i - 1]) { inputs[i - 1].focus(); inputs[i - 1].value = ""; e.preventDefault(); }
        });
        inp.addEventListener("paste", (e) => {
          const t = ((e.clipboardData || window.clipboardData).getData("text") || "").replace(/\D/g, "");
          if (!t) return;
          e.preventDefault();
          inputs.forEach((x, j) => { x.value = t[j] || ""; });
          inputs[Math.min(inputs.length - 1, t.length)].focus();
        });
      });
    });
    // spy: the nav follows the section you are looking at
    document.querySelectorAll("[data-spy]").forEach((nav) => {
      const links = [...nav.querySelectorAll("a")];
      const map = new Map();
      links.forEach((l) => {
        const id = (l.getAttribute("href") || "").slice(1);
        const el = id && document.getElementById(id);
        if (el) map.set(el, l);
      });
      if (!map.size || !("IntersectionObserver" in window)) return;
      const io = new IntersectionObserver((entries) => entries.forEach((e) => {
        if (!e.isIntersecting) return;
        links.forEach((l) => l.removeAttribute("aria-current"));
        const l = map.get(e.target);
        if (l) l.setAttribute("aria-current", "page");
      }), { rootMargin: "-20% 0px -70% 0px" });
      map.forEach((_, el) => io.observe(el));
    });
    // popconfirm: yes fires an event and closes, no just closes
    document.querySelectorAll("[data-confirm]").forEach((b) => b.addEventListener("click", () => {
      const box = document.getElementById(b.getAttribute("data-confirm-id"));
      document.dispatchEvent(new CustomEvent("v5:confirm", { detail: { action: b.getAttribute("data-confirm") } }));
      if (window.DS && DS.toast) DS.toast({ text: "Confirmed", tone: "ok" });
      if (box && box.hidePopover) box.hidePopover();
    }));
    document.querySelectorAll("[data-cancel]").forEach((b) => b.addEventListener("click", () => {
      const box = document.getElementById(b.getAttribute("data-cancel"));
      if (box && box.hidePopover) box.hidePopover();
    }));
    // relative time, kept fresh
    const timeagos = document.querySelectorAll("[data-timeago]");
    if (timeagos.length) {
      const paintAgo = () => timeagos.forEach((el) => {
        const t = new Date(el.getAttribute("data-timeago")).getTime();
        if (!Number.isFinite(t)) return;
        const d = Math.max(0, Date.now() - t) / 1000;
        el.textContent = d < 60 ? "just now" : d < 3600 ? Math.floor(d / 60) + " min ago" : d < 86400 ? Math.floor(d / 3600) + " h ago" : Math.floor(d / 86400) + " d ago";
        el.setAttribute("datetime", new Date(t).toISOString());
      });
      paintAgo();
      setInterval(paintAgo, 60000);
    }
    // palette switch: one block of tokens, every colour follows
    const paletteBtns = document.querySelectorAll("[data-palette-id]");
    if (paletteBtns.length) {
      const applyPalette = (id) => {
        if (!id || id === "default") document.documentElement.removeAttribute("data-palette");
        else document.documentElement.setAttribute("data-palette", id);
        paletteBtns.forEach((b) => {
          const on = b.getAttribute("data-palette-id") === id;
          b.classList.toggle("is-on", on);
          b.setAttribute("aria-pressed", String(on));
        });
      };
      let stored = null;
      try { stored = localStorage.getItem("v5-palette"); } catch (_) {}
      if (stored) applyPalette(stored);
      paletteBtns.forEach((b) => b.addEventListener("click", () => {
        const id = b.getAttribute("data-palette-id");
        applyPalette(id);
        wirePaletteMaps();
        try { localStorage.setItem("v5-palette", id); } catch (_) {}
      }));
    }
    // native popovers grow out of their invoker
    document.querySelectorAll("[popovertarget]").forEach((b) => b.addEventListener("click", () => {
      const target = document.getElementById(b.getAttribute("popovertarget"));
      if (target) requestAnimationFrame(() => { if (target.matches(":popover-open")) { morphFrom(b, target); choreograph(target); } });
    }));
    // toast buttons
    document.querySelectorAll("[data-toast]").forEach((b) => b.addEventListener("click", () => {
      if (window.DS && DS.toast) DS.toast({ text: b.getAttribute("data-toast"), tone: b.getAttribute("data-tone") || "" });
    }));
    // chips toggle themselves
    document.querySelectorAll("[data-chipset] .chip").forEach((c) => c.addEventListener("click", () => {
      const on = !c.classList.contains("is-on");
      c.classList.toggle("is-on", on);
      c.setAttribute("aria-pressed", String(on));
    }));
    // back to top + share
    document.querySelectorAll("[data-to-top]").forEach((b) => b.addEventListener("click", () => {
      const smooth = !(window.DS && DS.motionOff && DS.motionOff());
      window.scrollTo({ top: 0, behavior: smooth ? "smooth" : "auto" });
    }));
    document.querySelectorAll("[data-share]").forEach((b) => b.addEventListener("click", async () => {
      const url = b.getAttribute("data-url") || location.href;
      const title = b.getAttribute("data-title") || document.title;
      try {
        if (navigator.share) await navigator.share({ title, url });
        else if (navigator.clipboard) { await navigator.clipboard.writeText(url); if (window.DS && DS.toast) DS.toast({ text: "Link copied", tone: "ok" }); }
      } catch (_) {}
    }));
    // modals open from their own trigger
    document.querySelectorAll("[data-open-modal]").forEach((b) => b.addEventListener("click", () => {
      if (UI.openModal) UI.openModal(b.getAttribute("data-open-modal"));
    }));
    // native dialogs open from their own trigger
    document.querySelectorAll("[data-open-dialog]").forEach((b) => b.addEventListener("click", () => {
      const d = document.getElementById(b.getAttribute("data-open-dialog"));
      if (d && d.showModal) { d.showModal(); requestAnimationFrame(() => { morphFrom(b, d); choreograph(d); }); }
    }));
    if (window.DS && window.DS.revealRise) requestAnimationFrame(() => window.DS.revealRise());
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", () => setTimeout(wire, 0));
  else setTimeout(wire, 0);

  window.LRDLv5 = { version: "5.0.0", tags: defined, standard: ["shadow", "pad", "radius", "cls"] };
})();
