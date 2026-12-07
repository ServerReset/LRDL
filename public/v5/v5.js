/* ══ LRDL v5 — one line per component ═════════════════════════════════════
   A minimal, from-scratch component layer. Import the design system's CSS
   (tokens + base + layout + components + v5) and this script, then write a
   page as one line per component:

     <lrdl-section title="Work" lead="Things that got out.">
       <lrdl-grid>
         <lrdl-sticker num="01" title="Bloo" text="An Android client."></lrdl-sticker>
       </lrdl-grid>
     </lrdl-section>

   Every element below is a thin wrapper over the same classes the sites
   already use, so v5 adds no new look — it only makes the markup terse and
   predictable. The runtime handles mounting, the dock, the reflow and the
   responsive layout. */
(() => {
  "use strict";
  const UI = window.UI;
  if (!UI) { console.error("v5 needs ui.js loaded first"); return; }

  const esc = (v) => String(v ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const attr = (el, name, fallback = "") => el.getAttribute(name) ?? fallback;
  const bool = (el, name) => el.hasAttribute(name) && el.getAttribute(name) !== "0" && el.getAttribute(name) !== "false";

  // ── base element: renders once, keeps children as the slot ─────────────
  function define(tag, render) {
    if (customElements.get(tag)) return;
    class El extends HTMLElement {
      connectedCallback() {
        if (this.__rendered) return;
        this.__rendered = true;
        const slot = this.innerHTML.trim();
        this.innerHTML = render(this, slot);
        // re-run the site runtime hooks that expect [data-lrdl] carriers
        if (window.DS && DS.revealRise) requestAnimationFrame(() => DS.revealRise());
      }
    }
    customElements.define(tag, El);
  }

  // ── layout ─────────────────────────────────────────────────────────────
  define("lrdl-section", (a, kids) => {
    const index = a.getAttribute("num") || a.getAttribute("index") || "";
    const title = a.getAttribute("title") || "";
    const lead = a.getAttribute("lead") || "";
    const eyebrow = a.getAttribute("eyebrow") || "";
    return UI.section({ index, kicker: eyebrow, title, lead, body: `<div class="stack">${kids}</div>`, nav: a.getAttribute("nav") || title });
  });
  define("lrdl-hero", (a, kids) => {
    const eyebrow = a.getAttribute("eyebrow") || "";
    const display = a.getAttribute("display") || a.getAttribute("title") || "";
    const lead = a.getAttribute("lead") || "";
    return `<section class="section v4-hero" data-nav="Top"><div class="wrap"><div class="v4-hero-body">`
      + (eyebrow ? `<p class="masthead v4-hero-eyebrow" data-lrdl><span class="masthead-dot" aria-hidden="true"></span>${esc(eyebrow)}</p>` : "")
      + `<h1 class="display hero-title" data-lrdl>${display}</h1>`
      + (lead ? `<p class="lede hero-lead" data-lrdl>${esc(lead)}</p>` : "")
      + `<div class="hero-foot" data-lrdl>${kids}</div></div></div></section>`;
  });
  define("lrdl-grid", (a, kids) => {
    const n = a.getAttribute("cols");
    const cls = n ? " auto-grid g" + n : " auto-grid";
    return `<div class="${cls.trim()}" data-n="${a.children.length || ""}">${kids}</div>`;
  });
  define("lrdl-stack", (a, kids) => `<div class="stack${a.getAttribute("tight") === "1" ? " tight" : ""}">${kids}</div>`);
  define("lrdl-row", (a, kids) => `<div class="cluster">${kids}</div>`);
  define("lrdl-group", (a, kids) => {
    const cols = a.getAttribute("cols") || "3";
    return `<section class="group" data-cols="${esc(cols)}" data-kind="${esc(a.getAttribute("kind") || "")}">`
      + `<div class="group-head"><span class="group-no" aria-hidden="true"></span><h3 class="group-title">${esc(a.getAttribute("title") || "")}</h3><span class="group-rule"></span>`
      + (a.getAttribute("meta") ? `<span class="group-meta">${esc(a.getAttribute("meta"))}</span>` : "") + `</div>`
      + `<div class="auto-grid">${kids}</div></section>`;
  });
  define("lrdl-marquee", (a) => {
    const words = (a.getAttribute("text") || "").split("|").map((w) => w.trim()).filter(Boolean);
    return UI.marquee(words);
  });

  // ── surfaces ───────────────────────────────────────────────────────────
  define("lrdl-panel", (a, kids) => UI.panel({
    id: a.getAttribute("id") || "", kicker: a.getAttribute("eyebrow") || a.getAttribute("kicker") || "",
    title: a.getAttribute("title") || "", body: `<div class="stack tight">${a.getAttribute("text") ? `<p>${esc(a.getAttribute("text"))}</p>` : ""}${kids}</div>`,
    cls: a.getAttribute("cls") || "",
  }));
  define("lrdl-box", (a, kids) => UI.panel({
    title: a.getAttribute("title") || "", body: `<div class="stack tight">${a.getAttribute("text") ? `<p>${esc(a.getAttribute("text"))}</p>` : ""}${kids}</div>`,
  }));
  define("lrdl-card", (a) => UI.card({ variant: "surface", title: a.getAttribute("title") || "", body: a.getAttribute("text") || "", cls: a.getAttribute("cls") || "" }));
  define("lrdl-sticker", (a) => UI.card({ variant: "work", num: a.getAttribute("num") || "", title: a.getAttribute("title") || "", body: a.getAttribute("text") || a.getAttribute("body") || "", links: a.getAttribute("href") ? [{ href: a.getAttribute("href"), label: a.getAttribute("link") || "Open" }] : [], cls: "sticker" }));
  define("lrdl-callout", (a) => `<div class="callout v4-callout" data-lrdl><b>${esc(a.getAttribute("title") || "")}</b>${a.getAttribute("text") ? `<p>${esc(a.getAttribute("text"))}</p>` : ""}</div>`);
  define("lrdl-quote", (a) => UI.quote({ text: a.getAttribute("text") || "", cite: a.getAttribute("cite") || "" }));
  define("lrdl-stat", (a) => UI.stat({ label: a.getAttribute("label") || "", value: a.getAttribute("value") || 0, tone: a.getAttribute("tone") || "mint" }));
  define("lrdl-metric", (a, kids) => `<div class="metric">${kids || `<b>${esc(a.getAttribute("value") || "")}</b><span>${esc(a.getAttribute("label") || "")}</span>`}</div>`);
  define("lrdl-metrics", (a, kids) => `<div class="metrics" data-lrdl>${kids}</div>`);
  define("lrdl-empty", (a) => UI.empty({ icon: a.getAttribute("icon") || "∅", title: a.getAttribute("title") || "", text: a.getAttribute("text") || "" }));
  define("lrdl-skeleton", (a) => UI.skeleton({ lines: Number(a.getAttribute("lines")) || 3, avatar: a.getAttribute("avatar") === "1" }));
  define("lrdl-avatar", (a) => UI.avatar(a.getAttribute("name") || a.getAttribute("text") || "?", a.getAttribute("size") === "lg" ? "lg" : a.getAttribute("size") === "sm" ? "sm" : ""));
  define("lrdl-avatars", (a) => UI.avatarGroup((a.getAttribute("names") || "").split("|").filter(Boolean), Number(a.getAttribute("max")) || 3));
  define("lrdl-badge", (a) => UI.badge({ text: a.getAttribute("text") || a.getAttribute("label") || "", tone: a.getAttribute("tone") || "neutral", dot: a.getAttribute("dot") === "1" }));
  define("lrdl-tag", (a) => UI.tag(a.getAttribute("text") || a.getAttribute("label") || "", a.getAttribute("tone") ? "tag-" + a.getAttribute("tone") : ""));
  define("lrdl-kbd", (a) => UI.kbd(a.getAttribute("text") || ""));
  define("lrdl-alert", (a) => UI.alert({ tone: a.getAttribute("tone") || "info", title: a.getAttribute("title") || "", body: a.getAttribute("text") || "" }));
  define("lrdl-callout", (a) => `<div class="callout v4-callout" data-lrdl><b>${esc(a.getAttribute("title") || "")}</b>${a.getAttribute("text") ? `<p>${esc(a.getAttribute("text"))}</p>` : ""}</div>`);

  // ── text ───────────────────────────────────────────────────────────────
  define("lrdl-text", (a) => `<p>${esc(a.getAttribute("text") || "")}</p>`);
  define("lrdl-lede", (a) => `<p class="lede">${esc(a.getAttribute("text") || "")}</p>`);
  define("lrdl-meta", (a) => `<p class="meta">${esc(a.getAttribute("text") || "")}</p>`);
  define("lrdl-h3", (a) => `<h3 class="h3">${esc(a.getAttribute("text") || a.getAttribute("title") || "")}</h3>`);
  define("lrdl-title", (a) => `<h2 class="h2">${esc(a.getAttribute("text") || "")}</h2>`);
  define("lrdl-eyebrow", (a) => `<span class="kicker">${esc(a.getAttribute("text") || "")}</span>`);
  define("lrdl-code", (a) => UI.code({ lang: a.getAttribute("lang") || "text", text: a.getAttribute("text") || "" }));
  define("lrdl-divider", (a) => UI.divider({ subtle: a.getAttribute("subtle") === "1" }));

  // ── controls ───────────────────────────────────────────────────────────
  define("lrdl-btn", (a) => {
    const cls = ["btn", a.getAttribute("kind") === "ghost" && "btn-ghost", a.getAttribute("kind") === "sun" && "btn-sun",
      a.getAttribute("size") === "sm" && "btn-sm", a.getAttribute("size") === "lg" && "btn-lg", a.getAttribute("cls") || ""].filter(Boolean).join(" ");
    const href = a.getAttribute("href");
    const label = a.getAttribute("text") || a.getAttribute("label") || "";
    return href ? `<a class="${cls}" href="${esc(href)}">${esc(label)}</a>` : `<button class="${cls}" type="button">${esc(label)}</button>`;
  });
  define("lrdl-link", (a) => `<a class="v4-link" href="${esc(a.getAttribute("href") || "#")}">${esc(a.getAttribute("text") || a.getAttribute("label") || "")}</a>`);
  define("lrdl-field", (a) => UI.field({ id: a.getAttribute("id") || "", label: a.getAttribute("label") || "", name: a.getAttribute("name") || "", type: a.getAttribute("type") || "text", value: a.getAttribute("value") || "", placeholder: a.getAttribute("placeholder") || "", hint: a.getAttribute("hint") || "", required: a.getAttribute("required") === "1" }));
  define("lrdl-select", (a) => {
    const options = String(a.getAttribute("options") || "").split("|").filter(Boolean).map((o) => { const c = o.indexOf(":"); return c > -1 ? { id: o.slice(0, c).trim(), label: o.slice(c + 1).trim() } : { id: o.trim(), label: o.trim() }; });
    return UI.select({ id: a.getAttribute("id") || "", inputId: a.getAttribute("input") || "", name: a.getAttribute("name") || "", options, value: a.getAttribute("value") || "" });
  });
  define("lrdl-switch", (a) => UI.switch({ id: a.getAttribute("id") || "", label: a.getAttribute("label") || "", hint: a.getAttribute("hint") || "", checked: a.getAttribute("checked") === "1", setting: a.getAttribute("setting") || "" }));
  define("lrdl-check", (a) => UI.checkbox({ label: a.getAttribute("label") || "", hint: a.getAttribute("hint") || "", checked: a.getAttribute("checked") === "1" }));
  define("lrdl-progress", (a) => UI.progress({ value: Number(a.getAttribute("value")) || 0, label: a.getAttribute("label") || "", id: a.getAttribute("id") || "" }));
  define("lrdl-rating", (a) => UI.rating({ value: Number(a.getAttribute("value")) || 0, max: Number(a.getAttribute("max")) || 5, label: a.getAttribute("label") || "Rating" }));
  define("lrdl-slider", (a) => {
    const labels = String(a.getAttribute("steps") || "").split("|").map((x) => x.trim()).filter(Boolean);
    const value = Math.max(0, Math.min(100, Number(a.getAttribute("value")) || 0));
    const steps = labels.map((label, i) => ({ value: Math.round((i / Math.max(1, labels.length - 1)) * 100), label, hint: "" }));
    return UI.slider({ id: a.getAttribute("id") || "", inputId: (a.getAttribute("id") || "sl") + "-value", name: a.getAttribute("name") || "", min: 0, max: 100, value, label: a.getAttribute("label") || "", steps, variant: steps.length > 1 ? "fixed" : "dynamic" });
  });
  define("lrdl-segmented", (a) => UI.segmented({ kind: a.getAttribute("kind") || "view", options: String(a.getAttribute("options") || "").split("|").filter(Boolean).map((o) => { const c = o.indexOf(":"); return c > -1 ? { id: o.slice(0, c).trim(), label: o.slice(c + 1).trim() } : { id: o.trim(), label: o.trim() }; }), value: a.getAttribute("value") || "" }));
  define("lrdl-tabs", (a, kids) => `<div class="tabs" data-tabs>${kids}</div>`);
  define("lrdl-tablist", (a, kids) => `<div class="tablist" role="tablist">${kids}</div>`);
  define("lrdl-tab", (a) => `<button class="tab" role="tab" data-tab="${esc(a.getAttribute("id") || a.getAttribute("title") || "")}" aria-selected="${a.getAttribute("active") === "1"}">${esc(a.getAttribute("title") || a.getAttribute("text") || "")}</button>`);
  define("lrdl-tabpanel", (a, kids) => `<div class="tabpanel ${a.getAttribute("active") === "1" ? "on" : ""}" role="tabpanel" data-tabpanel="${esc(a.getAttribute("id") || "")}">${kids}</div>`);
  define("lrdl-fold", (a, kids) => UI.fold({ id: a.getAttribute("id") || "", title: a.getAttribute("title") || a.getAttribute("text") || "", body: kids || "", open: a.getAttribute("open") === "1" }));
  define("lrdl-modal", (a, kids) => UI.modal({ id: a.getAttribute("id") || "", title: a.getAttribute("title") || "", text: a.getAttribute("text") || "", body: kids || "" }));
  define("lrdl-toast", (a) => UI.toast({ text: a.getAttribute("text") || "", tone: a.getAttribute("tone") || "ok" }));

  // ── media / data ───────────────────────────────────────────────────────
  define("lrdl-photo", (a) => UI.photo({ src: a.getAttribute("src") || "", label: a.getAttribute("label") || "", meta: a.getAttribute("meta") || "" }));
  define("lrdl-player", (a) => UI.player({ title: a.getAttribute("title") || "", artist: a.getAttribute("artist") || "", art: a.getAttribute("art") || "", time: a.getAttribute("time") || "0:00", total: a.getAttribute("total") || "0:00" }));
  define("lrdl-file", (a) => UI.file({ src: a.getAttribute("src") || "", thumb: a.getAttribute("thumb") || "", name: a.getAttribute("name") || "", kind: a.getAttribute("kind") || "", size: a.getAttribute("size") || "" }));
  define("lrdl-image", (a) => UI.image({ src: a.getAttribute("src") || "", alt: a.getAttribute("alt") || "", caption: a.getAttribute("caption") || "" }));
  define("lrdl-gallery", (a, kids) => `<div class="gallery">${kids}</div>`);
  define("lrdl-gitem", (a) => UI.gitem({ img: a.getAttribute("img") || "", video: a.getAttribute("video") || "", ratio: a.getAttribute("ratio") || "1", label: a.getAttribute("label") || "", meta: a.getAttribute("meta") || "", poster: a.getAttribute("poster") || "" }));
  define("lrdl-carousel", (a, kids) => UI.carousel({ label: a.getAttribute("label") || "", kids }));
  define("lrdl-table", (a) => UI.table({ head: a.getAttribute("head") || "", rows: a.getAttribute("rows") || "" }));
  define("lrdl-steps", (a, kids) => `<div class="steps">${kids}</div>`);
  define("lrdl-step", (a) => UI.step({ title: a.getAttribute("title") || "", body: a.getAttribute("body") || "" }));
  define("lrdl-timeline", (a, kids) => `<ol class="timeline" data-lrdl>${kids}</ol>`);
  define("lrdl-titem", (a) => `<li${a.getAttribute("now") === "1" ? ' class="is-now"' : ""}><b>${esc(a.getAttribute("title") || "")}</b><span>${esc(a.getAttribute("meta") || "")}</span></li>`);
  define("lrdl-activity", (a) => UI.activity({ items: String(a.getAttribute("items") || "").split(";").map((x) => { const [text, time, now] = x.split("|"); return { text: text || "", time: time || "", now: now === "now" }; }) }));
  define("lrdl-chat", (a, kids) => `<div class="chat" data-lrdl>${kids}</div>`);
  define("lrdl-msg", (a) => {
    const name = a.getAttribute("name") || "", text = a.getAttribute("text") || "";
    const typing = a.getAttribute("typing") === "1";
    return `<div class="chat-msg ${a.getAttribute("me") === "1" ? "me" : "them"}">${name ? `<b>${esc(name)}</b>` : ""}${typing ? `<span class="chat-typing" role="status"><span class="sr-only">typing</span><i aria-hidden="true"></i><i aria-hidden="true"></i><i aria-hidden="true"></i></span>` : esc(text)}</div>`;
  });
  define("lrdl-datagrid", (a) => UI.datagrid({ columns: a.getAttribute("columns") || "", rows: a.getAttribute("rows") || "", sum: a.getAttribute("sum") || "", label: a.getAttribute("label") || "Table", wide: a.getAttribute("wide") === "1" }));
  define("lrdl-chart", (a) => UI.chart({ kind: a.getAttribute("kind") || "bars", key: a.getAttribute("key") || "", label: a.getAttribute("label") || "", unit: a.getAttribute("unit") || "", note: a.getAttribute("note") || "Last 12 hours", wide: a.getAttribute("wide") === "1" }));
  define("lrdl-integration", (a) => UI.integration({ key: a.getAttribute("key") || "", service: a.getAttribute("service") || "", icon: a.getAttribute("icon") || "", title: a.getAttribute("title") || "", detail: a.getAttribute("detail") || "", state: a.getAttribute("state") || "idle", href: a.getAttribute("href") || "" }));
  define("lrdl-pager", (a) => UI.pager({ pages: Number(a.getAttribute("pages")) || 5, page: Number(a.getAttribute("page")) || 1, label: a.getAttribute("label") || "Pages" }));
  define("lrdl-crumbs", (a) => UI.crumbs({ items: String(a.getAttribute("items") || "").split("|").map((x) => x.trim()).filter(Boolean) }));
  define("lrdl-spark", (a) => UI.spark({ values: String(a.getAttribute("values") || "").split(","), label: a.getAttribute("label") || "Trend" }));
  define("lrdl-bars", (a) => UI.bars({ values: String(a.getAttribute("values") || "").split(","), label: a.getAttribute("label") || "Bars" }));
  define("lrdl-donut", (a) => UI.donut({ value: Number(a.getAttribute("value")) || 0, max: Number(a.getAttribute("max")) || 100, label: a.getAttribute("label") || "", unit: a.getAttribute("unit") || "%" }));
  define("lrdl-counter", (a) => UI.counter({ value: a.getAttribute("value") || "0", label: a.getAttribute("label") || "", note: a.getAttribute("note") || "" }));
  define("lrdl-eq", (a) => UI.eq({ bars: a.getAttribute("bars") || "7", label: a.getAttribute("label") || "" }));
  define("lrdl-like", (a) => UI.like({ count: a.getAttribute("count") || "0", label: a.getAttribute("label") || "Nice", id: a.getAttribute("id") || "" }));
  define("lrdl-segmented", (a) => UI.segmented({ kind: a.getAttribute("kind") || "view", options: String(a.getAttribute("options") || "").split("|").filter(Boolean).map((o) => { const c = o.indexOf(":"); return c > -1 ? { id: o.slice(0, c).trim(), label: o.slice(c + 1).trim() } : { id: o.trim(), label: o.trim() }; }), value: a.getAttribute("value") || "" }));
  define("lrdl-swatches", (a) => UI.swatches({ colors: String(a.getAttribute("colors") || "").split("|").map((x) => x.trim()).filter(Boolean), note: a.getAttribute("note") || "" }));
  define("lrdl-timeline", (a, kids) => `<div class="timeline">${kids}</div>`);
  define("lrdl-fold", (a, kids) => UI.fold({ id: a.getAttribute("id") || "", title: a.getAttribute("title") || a.getAttribute("text") || "", body: kids || "", open: a.getAttribute("open") === "1" }));

  // ── wire the interactive parts once everything is connected ───────────
  function wire() {
    if (window.UI && UI.wireMedia) { try { UI.wireMedia(); } catch (_) {} }
    if (window.UI && UI.wireMarquee) { try { UI.wireMarquee(); } catch (_) {} }
    if (window.UI && UI.wireCounter) { try { UI.wireCounter(); } catch (_) {} }
    if (window.UI && UI.wireLike) { try { UI.wireLike(); } catch (_) {} }
    document.querySelectorAll("[data-tabs]").forEach((root) => {
      const tabs = root.querySelectorAll("[data-tab]");
      const panels = root.querySelectorAll("[data-tabpanel]");
      if (panels.length && ![...panels].some((p) => p.classList.contains("on"))) panels[0].classList.add("on");
      if (tabs.length && ![...tabs].some((t) => t.getAttribute("aria-selected") === "true")) tabs[0].setAttribute("aria-selected", "true");
    });
    if (window.DS && DS.revealRise) requestAnimationFrame(() => DS.revealRise());
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", () => setTimeout(wire, 0));
  else setTimeout(wire, 0);

  window.LRDLv5 = { version: "5.0.0" };
})();
