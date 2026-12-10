/* LRDL v6 - the component tags. Rebuilt from the ground up: one element,
   one render, children kept as real nodes in a slot. */
(() => {
  "use strict";
  const defined = [];
  const esc = (v) => String(v ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const attr = (el, name, fallback = "") => el.getAttribute(name) ?? fallback;
  const has = (el, name) => el.hasAttribute(name);
  const list = (v) => String(v ?? "").split("|").map((x) => x.trim()).filter(Boolean);
  const pairs = (v) => String(v ?? "").split(";").map((r) => r.split("|").map((c) => c.trim())).filter((r) => r.length && r[0] !== "");
  const rich = (v) => esc(v).replace(/\*([^*]+)\*/g, "<em>$1</em>");

  function define(tag, render) {
    if (customElements.get(tag)) return;
    class El extends HTMLElement {
      connectedCallback() {
        if (this.__done) return;
        if (document.readyState === "loading") {
          document.addEventListener("DOMContentLoaded", () => this.__up(), { once: true });
          return;
        }
        this.__up();
      }
      __up() {
        if (this.__done || !this.isConnected) return;
        this.__done = true;
        const nodes = [...this.childNodes];
        const slot = "v6-slot-" + Math.random().toString(36).slice(2, 8);
        const html = render(this, `<i data-v6-slot="${slot}"></i>`);
        if (html == null) { this.style.display = "none"; return; }
        this.style.display = "contents";
        this.innerHTML = html;
        const marker = this.querySelector(`[data-v6-slot="${slot}"]`);
        if (marker && nodes.length) marker.replaceWith(...nodes);
        const cls = this.getAttribute("cls");
        if (cls) [...this.children].forEach((el) => el.classList.add(...cls.split(/\s+/).filter(Boolean)));
      }
    }
    customElements.define(tag, El);
    defined.push(tag);
  }

  define("lrdl-section", (a, kids) => `<section class="section"${attr(a, "id") ? ` id="${esc(attr(a, "id"))}"` : ""}>`
    + `<div class="wrap stack">`
    + `<div class="section-head">${attr(a, "eyebrow") ? `<span class="kicker">${esc(attr(a, "eyebrow"))}</span>` : ""}`
    + `${attr(a, "title") ? `<h2 class="h2">${rich(attr(a, "title"))}</h2>` : ""}`
    + `${attr(a, "lead") ? `<p class="lead">${esc(attr(a, "lead"))}</p>` : ""}</div>`
    + `${kids}</div></section>`);
  define("lrdl-stack", (a, kids) => `<div class="stack${has(a, "tight") ? " tight" : ""}">${kids}</div>`);
  define("lrdl-cluster", (a, kids) => `<div class="cluster">${kids}</div>`);
  define("lrdl-grid", (a, kids) => `<div class="grid">${kids}</div>`);
  define("lrdl-panel", (a, kids) => `<div class="panel">${attr(a, "title") ? `<h3 class="panel-title">${esc(attr(a, "title"))}</h3>` : ""}${attr(a, "text") ? `<p>${esc(attr(a, "text"))}</p>` : ""}${kids}</div>`);
  define("lrdl-btn", (a) => `<a class="btn${has(a, "ghost") ? " ghost" : ""}" href="${esc(attr(a, "href", "#"))}">${esc(attr(a, "text"))}</a>`);
  define("lrdl-text", (a, kids) => `<p class="text">${attr(a, "text") ? esc(attr(a, "text")) : kids}</p>`);
  define("lrdl-prose", (a, kids) => `<div class="prose">${kids}</div>`);
  define("lrdl-kicker", (a) => `<span class="kicker">${esc(attr(a, "text"))}</span>`);
  define("lrdl-lead", (a) => `<p class="lead">${esc(attr(a, "text"))}</p>`);
  define("lrdl-meta", (a) => `<p class="meta">${esc(attr(a, "text"))}</p>`);
  define("lrdl-h2", (a) => `<h2 class="h2">${rich(attr(a, "text") || attr(a, "title"))}</h2>`);
  define("lrdl-h3", (a) => `<h3 class="h3">${esc(attr(a, "text") || attr(a, "title"))}</h3>`);
  define("lrdl-tag", (a) => `<span class="tag${attr(a, "tone") ? " " + esc(attr(a, "tone")) : ""}">${esc(attr(a, "text"))}</span>`);
  define("lrdl-badge", (a) => `<span class="badge${attr(a, "tone") ? " " + esc(attr(a, "tone")) : ""}">${esc(attr(a, "text"))}</span>`);
  define("lrdl-kbd", (a) => `<kbd class="kbd">${esc(attr(a, "text"))}</kbd>`);
  define("lrdl-divider", () => `<div class="divider" role="separator"></div>`);
  define("lrdl-quote", (a) => `<blockquote class="quote">${esc(attr(a, "text"))}${attr(a, "cite") ? `<cite>${esc(attr(a, "cite"))}</cite>` : ""}</blockquote>`);
  define("lrdl-stat", (a) => `<div class="stat"><b>${esc(attr(a, "value"))}</b><span>${esc(attr(a, "label"))}</span></div>`);
  define("lrdl-toc", (a) => `<nav class="toc" aria-label="${esc(attr(a, "title", "Contents"))}"><b>${esc(attr(a, "title", "Contents"))}</b><ol>`
    + pairs(attr(a, "items")).map((r) => `<li><a href="${esc(r[1] || "#")}">${esc(r[0])}</a></li>`).join("") + `</ol></nav>`);
  define("lrdl-callout", (a, kids) => `<div class="callout">${attr(a, "title") ? `<b>${esc(attr(a, "title"))}</b>` : ""}${attr(a, "text") ? `<span>${esc(attr(a, "text"))}</span>` : ""}${kids}</div>`);
  define("lrdl-code", (a, kids) => `<div class="code"><pre><code>${attr(a, "text") ? esc(attr(a, "text")) : kids}</code></pre></div>`);
  define("lrdl-footer", (a) => `<footer class="footer wrap"><b>${esc(attr(a, "brand"))}</b><span class="meta">${esc(attr(a, "note"))}</span>`
    + `<nav aria-label="Footer">${pairs(attr(a, "links")).map((r) => `<a href="${esc(r[1] || "#")}">${esc(r[0])}</a>`).join("")}</nav></footer>`);

  window.LRDLv6 = { version: "6.0.0", tags: defined };
})();
