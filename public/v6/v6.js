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

  define("lrdl-section", (a, kids) => {
    const lv = Math.min(6, Math.max(1, Number(attr(a, "level")) || 2));
    return `<section class="section"${attr(a, "id") ? ` id="${esc(attr(a, "id"))}"` : ""}>`
    + `<div class="wrap stack">`
    + `<div class="section-head">${attr(a, "eyebrow") ? `<span class="kicker">${esc(attr(a, "eyebrow"))}</span>` : ""}`
    + `${attr(a, "title") ? `<h${lv} class="h${lv}">${rich(attr(a, "title"))}</h${lv}>` : ""}`
    + `${attr(a, "lead") ? `<p class="lead">${esc(attr(a, "lead"))}</p>` : ""}</div>`
    + `${kids}</div></section>`;
  });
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

  define("lrdl-input", (a, kids) => `<label class="field"><span>${esc(attr(a, "label", "Text"))}</span>`
    + (a.innerHTML.trim() ? kids : `<input class="input" type="${esc(attr(a, "type", "text"))}" name="${esc(attr(a, "name"))}" placeholder="${esc(attr(a, "placeholder"))}"${has(a, "required") ? " required" : ""}>`)
    + `</label>`);
  define("lrdl-textarea", (a) => `<label class="field"><span>${esc(attr(a, "label", "Text"))}</span>`
    + `<textarea rows="${Number(attr(a, "rows")) || 4}" placeholder="${esc(attr(a, "placeholder"))}">${esc(attr(a, "value"))}</textarea></label>`);
  define("lrdl-switch", (a) => `<label class="switch"><input type="checkbox"${has(a, "checked") ? " checked" : ""}>`
    + `<span class="switch-track" aria-hidden="true"></span>${esc(attr(a, "text"))}</label>`);
  define("lrdl-check", (a) => `<label class="check"><input type="checkbox"${has(a, "checked") ? " checked" : ""}>${esc(attr(a, "text"))}</label>`);
  define("lrdl-alert", (a) => `<div class="alert${attr(a, "tone") ? " " + esc(attr(a, "tone")) : ""}" role="status">`
    + `${attr(a, "title") ? `<b>${esc(attr(a, "title"))}</b>` : ""}<span>${esc(attr(a, "text"))}</span></div>`);
  define("lrdl-table", (a) => `<div class="table-wrap"><table class="table"><thead><tr>`
    + list(attr(a, "head")).map((h) => `<th>${esc(h)}</th>`).join("") + `</tr></thead><tbody>`
    + pairs(attr(a, "rows")).map((r) => `<tr>${r.map((c) => `<td>${esc(c)}</td>`).join("")}</tr>`).join("")
    + `</tbody></table></div>`);
  define("lrdl-avatar", (a) => `<span class="avatar" title="${esc(attr(a, "name"))}">${esc((attr(a, "name") || "?").slice(0, 1).toUpperCase())}</span>`);

  define("lrdl-progress", (a) => {
    const v = Math.max(0, Math.min(100, Number(attr(a, "value")) || 0));
    return `<div class="progress" role="progressbar" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${v}" aria-label="${esc(attr(a, "label", "Progress"))}"><span style="--v:${v}%"></span></div>`;
  });
  define("lrdl-rating", (a) => {
    const n = Number(attr(a, "value")) || 0, max = Number(attr(a, "max")) || 5;
    return `<div class="rating" role="group" aria-label="${n} of ${max} stars">`
      + Array.from({ length: max }, (_, i) => `<button type="button" class="${i < n ? "is-on" : ""}" aria-label="${i + 1} star${i ? "s" : ""}">★</button>`).join("") + `</div>`;
  });
  define("lrdl-spark", (a) => {
    const vals = String(attr(a, "values")).split(",").map(Number).filter((n) => !isNaN(n));
    const max = Math.max(1, ...vals);
    const pts = vals.map((v, i) => `${(i / Math.max(1, vals.length - 1) * 100).toFixed(1)},${(40 - (v / max) * 36).toFixed(1)}`).join(" ");
    return `<svg class="spark" viewBox="0 0 100 40" preserveAspectRatio="none" role="img" aria-label="${esc(attr(a, "label", "Trend"))}"><polyline points="${pts}"/></svg>`;
  });
  define("lrdl-bars", (a) => {
    const vals = String(attr(a, "values")).split(",").map(Number).filter((n) => !isNaN(n));
    const max = Math.max(1, ...vals);
    return `<div class="bars" role="img" aria-label="${esc(attr(a, "label", "Bars"))}">` + vals.map((v) => `<i style="--v:${(v / max).toFixed(2)}"></i>`).join("") + `</div>`;
  });
  define("lrdl-skeleton", (a) => `<div class="skeleton" style="width:${esc(attr(a, "width", "100%"))}" aria-hidden="true"></div>`);
  define("lrdl-avatars", (a) => `<span class="avatar-group">${list(attr(a, "names")).map((n) => `<lrdl-avatar name="${esc(n)}"></lrdl-avatar>`).join("")}</span>`);
  define("lrdl-toast", (a) => `<div class="toast${attr(a, "tone") ? " " + esc(attr(a, "tone")) : ""}" role="status">${esc(attr(a, "text"))}</div>`);
  define("lrdl-select", (a) => `<label class="field"><span>${esc(attr(a, "label", "Choose"))}</span>`
    + `<select class="select-native" name="${esc(attr(a, "name"))}">${pairs(attr(a, "options")).map((r) => `<option value="${esc(r[0])}">${esc(r[1] || r[0])}</option>`).join("")}</select></label>`);
  define("lrdl-searchbar", (a) => `<form class="searchbar" role="search"><input class="input" type="search" placeholder="${esc(attr(a, "placeholder", "Search…"))}" aria-label="${esc(attr(a, "label", "Search"))}"><button class="btn" type="submit">${esc(attr(a, "text", "Search"))}</button></form>`);

  define("lrdl-tabs", (a, kids) => `<div class="tabs" data-v6-tabs>
    <div class="tablist" role="tablist" aria-label="${esc(attr(a, "label", "Tabs"))}">`
      + pairs(attr(a, "items")).map((r, i) => `<button class="tab" type="button" role="tab" aria-selected="${i === 0}"${i ? ' tabindex="-1"' : ""}>${esc(r[0])}</button>`).join("")
      + `</div>${kids}</div>`);
  define("lrdl-tab", (a, kids) => `<div class="tabpanel" role="tabpanel"${has(a, "active") ? "" : " hidden"}>${kids}</div>`);
  define("lrdl-fold", (a, kids) => `<details class="fold"${has(a, "open") ? " open" : ""}><summary>${esc(attr(a, "title") || attr(a, "text"))}</summary><div class="fold-body">${kids}</div></details>`);
  define("lrdl-pullquote", (a) => `<blockquote class="pullquote">${esc(attr(a, "text"))}${attr(a, "cite") ? `<cite>${esc(attr(a, "cite"))}</cite>` : ""}</blockquote>`);
  define("lrdl-byline", (a) => `<div class="byline"><lrdl-avatar name="${esc(attr(a, "name"))}"></lrdl-avatar><span><b>${esc(attr(a, "name"))}</b> · ${esc(attr(a, "note"))}</span></div>`);
  define("lrdl-comment", (a) => `<div class="comment"><lrdl-avatar name="${esc(attr(a, "name"))}"></lrdl-avatar><div class="comment-body"><b>${esc(attr(a, "name"))}</b><p>${esc(attr(a, "text"))}</p><time>${esc(attr(a, "when"))}</time></div></div>`);
  define("lrdl-post", (a) => `<article class="post"><div class="post-media" aria-hidden="true">${esc(attr(a, "mark", "✦"))}</div><div class="post-body">`
    + `<div class="post-meta"><span>${esc(attr(a, "date"))}</span><span>${esc(attr(a, "read"))}</span></div>`
    + `<b>${esc(attr(a, "title"))}</b><p>${esc(attr(a, "text"))}</p>`
    + `${attr(a, "href") ? `<a class="btn" href="${esc(attr(a, "href"))}">${esc(attr(a, "link", "Read"))}</a>` : ""}</div></article>`);
  define("lrdl-event", (a) => `<div class="event"><div class="event-date"><span>${esc(attr(a, "month"))}</span><b>${esc(attr(a, "day"))}</b></div><div><h3>${esc(attr(a, "title"))}</h3><p>${esc(attr(a, "text"))}</p></div></div>`);
  define("lrdl-faq", (a) => `<div class="stack tight">${attr(a, "title") ? `<h3 class="h3">${esc(attr(a, "title"))}</h3>` : ""}`
    + pairs(attr(a, "items")).map((r) => `<lrdl-fold title="${esc(r[0])}"><p>${esc(r[1] || "")}</p></lrdl-fold>`).join("") + `</div>`);

  define("lrdl-bar", (a) => {
    const brand = attr(a, "brand", "");
    return `<nav class="bar" aria-label="${esc(attr(a, "label", "Site"))}">`
      + (brand ? `<span class="bar-brand">${esc(brand)}</span>` : "")
      + pairs(attr(a, "items")).map((r) => `<a href="${esc(r[1] || "#")}"${r[2] === "now" ? ' aria-current="page"' : ""}>${esc(r[0])}</a>`).join("")
      + `<button type="button" data-open-drawer aria-label="${esc(attr(a, "drawerLabel", "Menu"))}" aria-haspopup="dialog">${esc(attr(a, "drawerText", "Menu"))}</button>`
      + `</nav>`;
  });
  define("lrdl-drawer", (a, kids) => `<dialog class="drawer" id="${esc(attr(a, "id") || "v6-drawer")}" aria-label="${esc(attr(a, "title", "Menu"))}">`
    + `<div class="drawer-head"><b>${esc(attr(a, "title", "Menu"))}</b>`
    + `<button class="drawer-close" type="button" data-close-drawer aria-label="Close">&times;</button></div>`
    + `${kids}</dialog>`);
  define("lrdl-dialog", (a, kids) => {
    const id = attr(a, "id") || "v6-dialog-" + Math.random().toString(36).slice(2, 7);
    return `<button class="btn" type="button" data-open-dialog="${esc(id)}">${esc(attr(a, "text", "Open"))}</button>`
      + `<dialog class="dialog" id="${esc(id)}" aria-label="${esc(attr(a, "title", "Dialog"))}">`
      + (attr(a, "title") ? `<h3 class="h3">${esc(attr(a, "title"))}</h3>` : "")
      + `${kids}`
      + `<div class="cluster" style="margin-top:var(--s4)"><form method="dialog"><button class="btn" value="ok">Done</button></form></div>`
      + `</dialog>`;
  });

  // the runtime: open and close, no framework
  const open = (id) => { const d = document.getElementById(id); if (d && d.showModal) d.showModal(); };
  // tabs: give each set unique ids, then keep one selected
  function wireTabs() {
    document.querySelectorAll("[data-v6-tabs]").forEach((box, n) => {
      const base = "v6tabs-" + n;
      const tabs = [...box.querySelectorAll(".tab")], panels = [...box.querySelectorAll(".tabpanel")];
      tabs.forEach((t, i) => { t.id = base + "-t" + i; t.setAttribute("aria-controls", base + "-p" + i); });
      panels.forEach((p, i) => {
        p.id = base + "-p" + i;
        p.setAttribute("role", "tabpanel");
        p.setAttribute("aria-labelledby", base + "-t" + i);
        p.hidden = i !== 0;
      });
      if (tabs[0]) { tabs[0].setAttribute("aria-selected", "true"); tabs[0].tabIndex = 0; }
    });
  }
  // tabs: one selected, the rest hidden; arrows move between them
  document.addEventListener("click", (e) => {
    const tab = e.target.closest && e.target.closest("[data-v6-tabs] .tab");
    if (tab) {
      const box = tab.closest("[data-v6-tabs]");
      const tabs = [...box.querySelectorAll(".tab")], panels = [...box.querySelectorAll(".tabpanel")];
      const i = tabs.indexOf(tab);
      tabs.forEach((t, j) => { t.setAttribute("aria-selected", String(j === i)); t.tabIndex = j === i ? 0 : -1; });
      panels.forEach((p, j) => { p.hidden = j !== i; });
      return;
    }
  });
  document.addEventListener("keydown", (e) => {
    const tab = e.target.closest && e.target.closest("[data-v6-tabs] .tab");
    if (!tab || !["ArrowRight", "ArrowLeft", "Home", "End"].includes(e.key)) return;
    const tabs = [...tab.closest("[data-v6-tabs]").querySelectorAll(".tab")];
    const i = tabs.indexOf(tab), last = tabs.length - 1;
    const to = e.key === "ArrowRight" ? (i === last ? 0 : i + 1) : e.key === "ArrowLeft" ? (i === 0 ? last : i - 1) : e.key === "Home" ? 0 : last;
    e.preventDefault(); tabs[to].click(); tabs[to].focus();
  });
  document.addEventListener("click", (e) => {
    const t = e.target.closest && e.target.closest("[data-open-drawer], [data-open-dialog], [data-close-drawer]");
    if (!t) return;
    if (t.hasAttribute("data-open-drawer")) open(t.getAttribute("data-drawer") || "v6-drawer");
    else if (t.hasAttribute("data-open-dialog")) open(t.getAttribute("data-open-dialog"));
    else { const d = t.closest("dialog"); if (d) d.close(); }
  });

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", wireTabs, { once: true });
  else setTimeout(wireTabs, 0);

  window.LRDLv6 = { version: "6.0.0", tags: defined };
})();
