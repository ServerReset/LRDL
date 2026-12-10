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

  define("lrdl-otp", (a) => `<div class="otp" role="group" aria-label="${esc(attr(a, "label", "One-time code"))}">${Array.from({ length: Number(attr(a, "length")) || 6 }, (_, i) => `<input inputmode="numeric" autocomplete="one-time-code" maxlength="1" aria-label="Digit ${i + 1}">`).join("")}</div>`);
  define("lrdl-stepper", (a) => `<div class="stepper"><button type="button" data-step="-1" aria-label="Less">&minus;</button>`
    + `<input type="number" value="${Number(attr(a, "value")) || 1}" min="0" max="99" aria-label="${esc(attr(a, "label", "Count"))}">`
    + `<button type="button" data-step="1" aria-label="More">+</button></div>`);
  define("lrdl-countdown", (a) => `<time class="countdown" data-countdown="${esc(attr(a, "to"))}">–</time>`);
  define("lrdl-heat", (a) => {
    const vals = String(attr(a, "values")).split(",").map(Number).filter((n) => !isNaN(n));
    const max = Math.max(1, ...vals);
    return `<div class="heat" role="img" style="--cols:${Number(attr(a, "cols")) || 12}" aria-label="${esc(attr(a, "label", "Heatmap"))}">`
      + vals.map((v) => `<i style="--v:${(v / max).toFixed(2)}"></i>`).join("") + `</div>`;
  });
  define("lrdl-diff", (a) => `<div class="diff">${String(attr(a, "lines")).split(";").filter(Boolean).map((l) => {
    const kind = l[0] === "+" ? "add" : l[0] === "-" ? "del" : "ctx";
    return `<span class="${kind}">${esc(l.trim())}</span>`;
  }).join("")}</div>`);
  define("lrdl-tree", (a) => `<div class="tree">${pairs(attr(a, "items")).map((r) => `<div style="--d:${Number(r[0]) || 0}"><b>${esc(r[1] || r[0])}</b></div>`).join("")}</div>`);
  define("lrdl-terminal", (a) => `<div class="terminal"><header aria-hidden="true"><i></i><i></i><i></i></header><pre>${esc(attr(a, "text"))}</pre></div>`);
  define("lrdl-log", (a) => `<div class="log">${pairs(attr(a, "items")).map((r) => `<div class="${esc(r[0])}"><span class="lvl">${esc(r[0])}</span><span>${esc(r[1] || "")}</span></div>`).join("")}</div>`);
  define("lrdl-kv", (a) => `<dl class="kv">${pairs(attr(a, "items")).map((r) => `<div><dt>${esc(r[0])}</dt><dd>${esc(r[1] || "")}</dd></div>`).join("")}</dl>`);
  define("lrdl-progresslist", (a) => `<div class="progresslist">${pairs(attr(a, "items")).map((r) => `<div class="plrow"><div class="plrow-head"><span>${esc(r[0])}</span><span>${Number(r[1]) || 0}%</span></div><lrdl-progress value="${Number(r[1]) || 0}" label="${esc(r[0])}"></lrdl-progress></div>`).join("")}</div>`);
  define("lrdl-filelist", (a) => `<div class="filelist">${pairs(attr(a, "items")).map((r) => `<div class="file-row"><span class="file-ico" aria-hidden="true">${esc((r[2] || "file").slice(0, 4))}</span><span>${esc(r[0])}</span><small>${esc(r[1] || "")}</small></div>`).join("")}</div>`);
  define("lrdl-dropzone", (a) => `<label class="dropzone"><input type="file"${has(a, "multiple") ? " multiple" : ""}><b>${esc(attr(a, "title", "Drop a file"))}</b><span>${esc(attr(a, "text", "or click to choose"))}</span></label>`);
  define("lrdl-lightbox", (a) => {
    const id = attr(a, "id") || "v6-lb-" + Math.random().toString(36).slice(2, 7);
    return `<button class="btn" type="button" data-open-dialog="${esc(id)}">${esc(attr(a, "text", "Open the image"))}</button>`
      + `<dialog class="lightbox" id="${esc(id)}" aria-label="${esc(attr(a, "title", "Image"))}">`
      + `<div class="lb-frame" aria-hidden="true">${esc(attr(a, "mark", "✦"))}</div>`
      + `<div class="lb-cap"><span>${esc(attr(a, "caption"))}</span><button class="btn ghost" type="button" data-close-drawer>Close</button></div></dialog>`;
  });

  define("lrdl-aspect", (a, kids) => `<div class="aspect" style="--ar:${esc(attr(a, "ratio", "16 / 9"))};--tint:${esc(attr(a, "tint", "var(--sky)"))}">${kids}</div>`);
  define("lrdl-columns", (a, kids) => `<div class="columns" style="--cols:${Number(attr(a, "cols")) || 2}">${kids}</div>`);
  define("lrdl-sticky", (a, kids) => `<div class="sticky" style="--top:${esc(attr(a, "top", "16px"))}">${kids}</div>`);
  define("lrdl-toolbar", (a, kids) => `<div class="toolbar" role="toolbar" aria-label="${esc(attr(a, "label", "Toolbar"))}">${kids}</div>`);
  define("lrdl-toolsep", () => `<span class="sep" aria-hidden="true"></span>`);
  define("lrdl-end", (a, kids) => `<span class="end">${kids}</span>`);
  define("lrdl-fieldset", (a, kids) => `<fieldset class="fieldset"><legend>${esc(attr(a, "title") || attr(a, "legend"))}</legend>${kids}</fieldset>`);
  define("lrdl-sidenote", (a) => `<aside class="sidenote">${attr(a, "title") ? `<b>${esc(attr(a, "title"))}</b> ` : ""}${esc(attr(a, "text"))}</aside>`);
  define("lrdl-embed", (a) => `<figure class="embed" style="--ar:${esc(attr(a, "ratio", "16 / 9"))}"><iframe src="${esc(attr(a, "src"))}" title="${esc(attr(a, "title", "Embedded content"))}" loading="lazy"></iframe>${attr(a, "caption") ? `<figcaption>${esc(attr(a, "caption"))}</figcaption>` : ""}</figure>`);
  define("lrdl-crumbs", (a) => {
    const items = list(attr(a, "items"));
    return `<nav class="crumbs" aria-label="Breadcrumb">` + items.map((x, i) => `<a href="#">${esc(x)}</a>${i < items.length - 1 ? `<i aria-hidden="true">/</i>` : ""}`).join("") + `</nav>`;
  });
  define("lrdl-pager", (a) => {
    const pages = Number(attr(a, "pages")) || 5, page = Number(attr(a, "page")) || 1;
    return `<nav class="pager" aria-label="${esc(attr(a, "label", "Pages"))}">` + Array.from({ length: pages }, (_, i) => i + 1)
      .map((n) => `<a href="#"${n === page ? ' aria-current="page"' : ""}>${n}</a>`).join("") + `</nav>`;
  });
  define("lrdl-metric", (a) => `<div class="metric"><b>${esc(attr(a, "value"))}</b><span>${esc(attr(a, "label"))}</span></div>`);
  define("lrdl-metrics", (a, kids) => `<div class="metrics">${kids}</div>`);
  define("lrdl-kpi", (a) => `<div class="kpi"><small>${esc(attr(a, "label"))}</small><b>${esc(attr(a, "value"))}</b><span>${esc(attr(a, "note"))}</span></div>`);
  define("lrdl-legend", (a) => `<div class="legend">${pairs(attr(a, "items")).map((r) => `<span><i style="--c:${esc(r[1] || "var(--mint)")}"></i>${esc(r[0])}</span>`).join("")}</div>`);
  define("lrdl-gauge", (a) => `<lrdl-donut value="${Number(attr(a, "value")) || 0}" label="${esc(attr(a, "label"))}"></lrdl-donut>`);

  define("lrdl-chat", (a, kids) => `<div class="chat">${kids}</div>`);
  define("lrdl-msg", (a, kids) => `<div class="chat-msg${has(a, "me") ? " me" : ""}">`
    + `${attr(a, "name") ? `<b>${esc(attr(a, "name"))}</b>` : ""}`
    + `${a.innerHTML.trim() ? kids : esc(attr(a, "text"))}</div>`);
  define("lrdl-timeline", (a) => `<ol class="timeline">${pairs(attr(a, "items")).map((r) => `<li${r[2] === "now" ? ' class="is-now"' : ""}>`
    + `<b>${esc(r[0])}</b>${r[1] ? `<span>${esc(r[1])}</span>` : ""}</li>`).join("")}</ol>`);
  define("lrdl-steps", (a) => `<div class="steps">${pairs(attr(a, "items")).map((r) => `<div class="step${r[2] === "now" ? " is-now" : ""}">`
    + `<div><b>${esc(r[0])}</b>${r[1] ? `<p>${esc(r[1])}</p>` : ""}</div></div>`).join("")}</div>`);
  define("lrdl-comments", (a) => `<div class="comments">${pairs(attr(a, "items")).map((r) => `<lrdl-comment name="${esc(r[0])}" text="${esc(r[1] || "")}" when="${esc(r[2] || "")}"></lrdl-comment>`).join("")}</div>`);

  define("lrdl-popover", (a) => {
    const id = attr(a, "id") || "v6-pop-" + Math.random().toString(36).slice(2, 7);
    return `<button class="btn" type="button" popovertarget="${esc(id)}">${esc(attr(a, "text", "Open"))}</button>`
      + `<div class="popover" id="${esc(id)}" popover>${attr(a, "title") ? `<b>${esc(attr(a, "title"))}</b>` : ""}`
      + `${attr(a, "body") ? `<p>${esc(attr(a, "body"))}</p>` : ""}</div>`;
  });
  define("lrdl-menu", (a) => {
    const id = attr(a, "id") || "v6-menu-" + Math.random().toString(36).slice(2, 7);
    return `<button class="btn ghost" type="button" popovertarget="${esc(id)}" aria-haspopup="menu">${esc(attr(a, "text", "Menu"))}</button>`
      + `<div class="menu" id="${esc(id)}" popover role="menu">`
      + pairs(attr(a, "items")).map((r) => `<a href="${esc(r[1] || "#")}" role="menuitem">${esc(r[0])}</a>`).join("") + `</div>`;
  });
  define("lrdl-toast", (a) => `<div class="toast${attr(a, "tone") ? " " + esc(attr(a, "tone")) : ""}" role="status">${esc(attr(a, "text"))}</div>`);
  define("lrdl-tooltip", (a) => `<span class="tip" tabindex="0" data-tip="${esc(attr(a, "tip"))}">${esc(attr(a, "text"))}</span>`);
  define("lrdl-chip", (a) => `<button class="chip${has(a, "on") ? " is-on" : ""}" type="button" aria-pressed="${has(a, "on")}">${esc(attr(a, "text"))}</button>`);
  define("lrdl-pill", (a) => `<a class="pill" href="${esc(attr(a, "href", "#"))}">${esc(attr(a, "text"))}</a>`);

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

  define("lrdl-slider", (a) => {
    const v = Number(attr(a, "value")) || 40, min = Number(attr(a, "min")) || 0, max = Number(attr(a, "max")) || 100;
    const pct = ((v - min) / Math.max(1, max - min) * 100).toFixed(1);
    return `<label class="slider-field"><span class="slider-head"><b>${esc(attr(a, "label", "Value"))}</b><span data-slider-out>${v}</span></span>`
      + `<input class="slider" type="range" min="${min}" max="${max}" value="${v}" style="--p:${pct}%" aria-label="${esc(attr(a, "label", "Value"))}"></label>`;
  });
  define("lrdl-segmented", (a) => {
    const items = pairs(attr(a, "items"));
    const on = items.findIndex((r) => r[1] === "on");
    return `<div class="segmented" role="group" aria-label="${esc(attr(a, "label", "Options"))}">`
      + items.map((r, i) => `<button type="button" aria-pressed="${i === (on < 0 ? 0 : on)}">${esc(r[0])}</button>`).join("") + `</div>`;
  });
  define("lrdl-radio", (a) => `<label class="radio"><input type="radio" name="${esc(attr(a, "name", "choice"))}"${has(a, "checked") ? " checked" : ""}>${esc(attr(a, "label"))}</label>`);
  define("lrdl-chart", (a) => {
    const vals = String(attr(a, "values") || "3,6,4,8,5,9,7").split(",").map(Number).filter((n) => !isNaN(n));
    const max = Math.max(1, ...vals);
    const line = attr(a, "kind") === "line";
    const bw = 100 / vals.length;
    const pts = vals.map((v, i) => `${(i * bw + bw / 2).toFixed(2)},${(40 - (v / max) * 34).toFixed(2)}`).join(" ");
    return `<svg class="chart" viewBox="0 0 100 40" preserveAspectRatio="none" role="img" aria-label="${esc(attr(a, "label", "Chart"))}">`
      + (line ? `<polyline points="${pts}"/>`
        : vals.map((v, i) => `<rect x="${(i * bw + 0.5).toFixed(2)}" y="${(40 - (v / max) * 36).toFixed(2)}" width="${(bw - 1).toFixed(2)}" height="${((v / max) * 36).toFixed(2)}" rx="0.5"/>`).join(""))
      + `</svg>`;
  });
  define("lrdl-counter", (a) => `<span class="counter">${Number(attr(a, "value")) || 0}<small>${esc(attr(a, "label"))}</small></span>`);
  define("lrdl-like", (a) => `<button class="like" type="button" aria-pressed="false" data-like>`
    + `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 20s-7-4.4-7-9.3A4 4 0 0 1 12 7a4 4 0 0 1 7 3.7C19 15.6 12 20 12 20z"/></svg>`
    + `<span data-like-n>${Number(attr(a, "count")) || 0}</span></button>`);
  define("lrdl-swatches", (a) => `<div class="swatches" role="group" aria-label="Colours">`
    + list(attr(a, "colors")).map((c) => `<button class="swatch" type="button" style="--c:${esc(c)}" data-copy="${esc(c)}" aria-label="${esc(c)}"></button>`).join("")
    + (attr(a, "note") ? `<span class="swatches-note">${esc(attr(a, "note"))}</span>` : "") + `</div>`);
  define("lrdl-photo", (a) => `<figure class="photo" style="--tint:${esc(attr(a, "tint", "var(--mint)"))}">`
    + (attr(a, "src") ? `<img src="${esc(attr(a, "src"))}" alt="${esc(attr(a, "alt"))}" loading="lazy">` : "")
    + (attr(a, "label") ? `<figcaption>${esc(attr(a, "label"))}${attr(a, "meta") ? ` - ${esc(attr(a, "meta"))}` : ""}</figcaption>` : "")
    + `</figure>`);
  define("lrdl-audio", (a) => `<div class="player-audio"><button type="button" data-audio-toggle aria-label="Play">&#9654;</button>`
    + `<audio src="${esc(attr(a, "src"))}" preload="metadata"></audio><input type="range" min="0" max="1000" value="0" aria-label="Seek">`
    + `<span class="time">${esc(attr(a, "time", "0:00"))}</span></div>`);
  define("lrdl-player", (a) => `<div class="player-media"><div class="pm-top"><span class="pm-art" aria-hidden="true"></span>`
    + `<div><b>${esc(attr(a, "title"))}</b><br><small>${esc(attr(a, "artist"))}</small></div></div>`
    + `<div class="pm-bar" style="--p:${esc(attr(a, "progress", "32%"))}"><i></i></div></div>`);
  define("lrdl-video", (a) => `<video class="video" controls playsinline preload="metadata"${attr(a, "poster") ? ` poster="${esc(attr(a, "poster"))}"` : ""} src="${esc(attr(a, "src"))}"></video>`);

  define("lrdl-donut", (a) => {
    const v = Math.max(0, Math.min(100, Number(attr(a, "value")) || 0));
    const R = 38, C = 2 * Math.PI * R;
    return `<span class="donut-wrap"><svg class="donut" viewBox="0 0 92 92" role="img" aria-label="${esc(attr(a, "label", "Value"))}: ${v}${esc(attr(a, "unit", "%"))}">`
      + `<circle class="bg" cx="46" cy="46" r="${R}"/>`
      + `<circle class="fg" cx="46" cy="46" r="${R}" stroke-dasharray="${(v / 100 * C).toFixed(1)} ${C.toFixed(1)}" transform="rotate(-90 46 46)"/></svg></span>`;
  });
  define("lrdl-carousel", (a) => {
    const items = pairs(attr(a, "items"));   // "Label|image|tint;…"
    return `<div class="carousel" data-v6-carousel><div class="car-track" role="region" aria-label="${esc(attr(a, "label", "Carousel"))}" tabindex="0">`
      + items.map((r) => `<div class="car-slide" style="--tint:${esc(r[2] || "var(--sky)")}">`
        + (r[1] && /^(https?:|\/)/.test(r[1]) ? `<img src="${esc(r[1])}" alt="${esc(r[0])}" loading="lazy">` : esc(r[1] || r[0]))
        + `</div>`).join("")
      + `</div><button class="car-nav prev" type="button" data-car-prev aria-label="Previous">&#8249;</button>`
      + `<button class="car-nav next" type="button" data-car-next aria-label="Next">&#8250;</button></div>`;
  });
  define("lrdl-datagrid", (a) => {
    const head = list(attr(a, "head")), rows = pairs(attr(a, "rows"));
    return `<div class="datagrid" data-v6-dg><div class="dg-search">`
      + `<input type="search" placeholder="${esc(attr(a, "search", "Filter rows…"))}" aria-label="Filter rows"></div>`
      + `<div class="dg-scroll"><table class="dg"><thead><tr>`
      + head.map((h, i) => `<th scope="col" data-col="${i}" tabindex="0">${esc(h)}</th>`).join("")
      + `</tr></thead><tbody>`
      + rows.map((r) => `<tr>${r.map((c) => `<td>${esc(c)}</td>`).join("")}</tr>`).join("")
      + `</tbody></table></div><div class="dg-foot"><span>${rows.length} rows</span><span>${head.length} columns</span></div></div>`;
  });

  define("lrdl-container", (a, kids) => `<div class="container" style="--wrap:${esc(attr(a, "width", "1180px"))}">${kids}</div>`);
  define("lrdl-center", (a, kids) => `<div class="center" style="--max:${esc(attr(a, "max", "64ch"))}">${kids}</div>`);
  define("lrdl-bleed", (a, kids) => `<div class="bleed">${kids}</div>`);
  define("lrdl-flow", (a, kids) => `<div class="flow" style="--flow:${esc(attr(a, "gap", "var(--s4)"))}">${kids}</div>`);
  define("lrdl-switcher", (a, kids) => `<div class="switcher" style="--threshold:${esc(attr(a, "threshold", "18rem"))}">${kids}</div>`);
  define("lrdl-split", (a, kids) => `<div class="split-lay">${kids}</div>`);
  define("lrdl-sidebar", (a, kids) => `<div class="sidebar-lay${has(a, "flip") ? " flip" : ""}">${kids}</div>`);
  define("lrdl-scroller", (a, kids) => `<div class="scroller">${kids}</div>`);
  define("lrdl-details", (a, kids) => `<details class="details-native"><summary>${esc(attr(a, "title") || attr(a, "text"))}</summary><div class="answer">${kids}</div></details>`);
  define("lrdl-dl", (a) => `<dl class="dl">${pairs(attr(a, "items")).map((r) => `<div><dt>${esc(r[0])}</dt><dd>${esc(r[1] || "")}</dd></div>`).join("")}</dl>`);

  define("lrdl-hero", (a, kids) => `<section class="hero"${attr(a, "id") ? ` id="${esc(attr(a, "id"))}"` : ""}><div class="wrap stack">`
    + (attr(a, "eyebrow") ? `<p class="masthead"><span class="masthead-dot" aria-hidden="true"></span>${esc(attr(a, "eyebrow"))}</p>` : "")
    + `<h1 class="h1 display">${rich(attr(a, "display") || attr(a, "title"))}</h1>`
    + (attr(a, "lead") ? `<p class="lead lede">${esc(attr(a, "lead"))}</p>` : "")
    + (kids ? `<div class="cluster">${kids}</div>` : "")
    + `</div></section>`);
  define("lrdl-shelf", (a, kids) => `<div class="shelf" role="region" aria-label="${esc(attr(a, "label", "Shelf"))}" tabindex="0">${kids}</div>`);
  define("lrdl-figure", (a) => `<figure class="figure" style="--ar:${esc(attr(a, "ratio", "16 / 9"))};--tint:${esc(attr(a, "tint", "var(--mint)"))}">`
    + `<div class="frame" aria-hidden="true"></div><figcaption>${esc(attr(a, "caption"))}</figcaption></figure>`);
  define("lrdl-pricing", (a) => `<div class="pricing"><b>${esc(attr(a, "title", "Pro"))}</b>`
    + `<div class="price">${esc(attr(a, "price", "$9"))} <small>${esc(attr(a, "per", "/ month"))}</small></div>`
    + `<ul>${list(attr(a, "features")).map((x) => `<li>${esc(x)}</li>`).join("")}</ul>`
    + `<a class="btn" href="${esc(attr(a, "href", "#"))}">${esc(attr(a, "button", "Choose"))}</a></div>`);
  define("lrdl-feature", (a) => `<div class="feature"><span class="ico" aria-hidden="true">${esc(attr(a, "icon", "✦"))}</span>`
    + `<b class="h3">${esc(attr(a, "title"))}</b><p>${esc(attr(a, "text"))}</p></div>`);
  define("lrdl-profile", (a) => `<div class="profile"><lrdl-avatar name="${esc(attr(a, "name"))}"></lrdl-avatar>`
    + `<div><b>${esc(attr(a, "name"))}</b><span>${esc(attr(a, "note"))}</span></div></div>`);
  define("lrdl-newsletter", (a) => `<div class="newsletter"><b>${esc(attr(a, "title", "Stay in the loop"))}</b>`
    + `<p>${esc(attr(a, "text"))}</p><div class="cluster"><lrdl-input label="Email" name="email" type="email"></lrdl-input>`
    + `<lrdl-btn text="${esc(attr(a, "button", "Subscribe"))}"></lrdl-btn></div></div>`);
  define("lrdl-signin", (a) => `<div class="signin"><b>${esc(attr(a, "title", "Sign in"))}</b><p>${esc(attr(a, "text"))}</p>`
    + `<lrdl-input label="Email" name="email" type="email"></lrdl-input><lrdl-input label="Password" name="password" type="password"></lrdl-input>`
    + `<lrdl-btn text="${esc(attr(a, "button", "Continue"))}"></lrdl-btn></div>`);
  define("lrdl-team", (a) => `<div class="team">${pairs(attr(a, "items")).map((r) => `<div class="member">`
    + `<lrdl-avatar name="${esc(r[0])}"></lrdl-avatar><b>${esc(r[0])}</b><span>${esc(r[1] || "")}</span></div>`).join("")}</div>`);
  define("lrdl-testimonial", (a) => `<blockquote class="testimonial">${esc(attr(a, "text"))}`
    + `<footer><lrdl-avatar name="${esc(attr(a, "name"))}"></lrdl-avatar>${esc(attr(a, "name"))} · ${esc(attr(a, "note"))}</footer></blockquote>`);
  define("lrdl-contact", (a) => `<div class="contact"><lrdl-input label="Name" name="name"></lrdl-input>`
    + `<lrdl-input label="Email" name="email" type="email"></lrdl-input><lrdl-textarea label="Message" rows="3"></lrdl-textarea>`
    + `<lrdl-btn text="${esc(attr(a, "button", "Send"))}"></lrdl-btn></div>`);
  define("lrdl-statuspage", (a) => `<div class="statuspage">${pairs(attr(a, "items")).map((r) => `<div class="status-row"${r[1] === "down" ? ' data-state="down"' : ""}>`
    + `<i aria-hidden="true"></i><b>${esc(r[0])}</b><span>${esc(r[1] || "up")}</span></div>`).join("")}</div>`);
  define("lrdl-changelog", (a) => `<div class="changelog">${pairs(attr(a, "items")).map((r) => `<div class="change">`
    + `<time>${esc(r[0])}</time><b>${esc(r[1])}</b>${r[2] ? `<p>${esc(r[2])}</p>` : ""}</div>`).join("")}</div>`);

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

  // ── band, folds ─────────────────────────────────────────────────────
  define("lrdl-marquee", (a) => {
    const set = list(attr(a, "text")).map((w) => `<span>${esc(w)}</span>`).join("");
    return `<div class="marquee" aria-hidden="true"><div class="marquee-track"><div class="mq-set">${set}</div><div class="mq-set">${set}</div></div></div>`;
  });
  define("lrdl-accordion", (a) => `<div class="accordion">${pairs(attr(a, "items")).map((r) => `<details class="fold"${r[2] === "open" ? " open" : ""}><summary>${esc(r[0])}</summary><div class="fold-body"><p>${esc(r[1] || "")}</p></div></details>`).join("")}</div>`);

  // ── page furniture ──────────────────────────────────────────────────
  define("lrdl-title", (a) => `<h2 class="h2">${rich(attr(a, "text"))}</h2>`);
  define("lrdl-eyebrow", (a) => `<span class="kicker">${esc(attr(a, "text"))}</span>`);
  define("lrdl-lede", (a) => `<p class="lead">${esc(attr(a, "text"))}</p>`);
  define("lrdl-caption", (a) => `<p class="caption">${esc(attr(a, "text"))}</p>`);
  define("lrdl-display", (a) => `<h1 class="display h1">${rich(attr(a, "text") || attr(a, "title"))}</h1>`);
  define("lrdl-masthead", (a) => `<header class="masthead-bar"><span class="masthead-label">${esc(attr(a, "label"))}</span>`
    + `<span class="masthead-parts">${list(attr(a, "parts")).map((p) => `<span>${esc(p)}</span>`).join("")}</span></header>`);
  define("lrdl-pagehead", (a) => `<header class="pagehead${has(a, "sticky") ? " is-sticky" : ""}">`
    + `<a class="pagehead-brand" href="${esc(attr(a, "href", "#"))}">${esc(attr(a, "brand"))}</a>`
    + `<nav aria-label="Primary">${pairs(attr(a, "links")).map((r) => `<a href="${esc(r[1] || "#")}">${esc(r[0])}</a>`).join("")}</nav></header>`);
  define("lrdl-sectionhead", (a) => `<header class="section-head">${attr(a, "kicker") || attr(a, "eyebrow") ? `<span class="kicker">${esc(attr(a, "kicker") || attr(a, "eyebrow"))}</span>` : ""}`
    + `<h2 class="h2">${rich(attr(a, "title"))}</h2>${attr(a, "lead") ? `<p class="lead">${esc(attr(a, "lead"))}</p>` : ""}</header>`);

  // ── status + numbers ────────────────────────────────────────────────
  define("lrdl-status", (a) => `<span class="status"${attr(a, "state") ? ` data-state="${esc(attr(a, "state"))}"` : ""}><i aria-hidden="true"></i>${esc(attr(a, "text") || attr(a, "label"))}</span>`);
  define("lrdl-dot", (a) => `<span class="dot" role="img" style="--dot:var(--${esc(attr(a, "tone", "mint"))})" aria-label="${esc(attr(a, "label", "Status"))}"></span>`);
  define("lrdl-delta", (a) => `<span class="delta" data-dir="${esc(attr(a, "dir", "up"))}">${attr(a, "dir", "up") === "up" ? "↑" : "↓"} ${esc(attr(a, "text"))}</span>`);
  define("lrdl-bignum", (a) => `<div class="bignum"><b>${esc(attr(a, "value"))}</b><span>${esc(attr(a, "label"))}</span></div>`);
  define("lrdl-statband", (a) => `<div class="statband">${pairs(attr(a, "items")).map((r) => `<div><b>${esc(r[0])}</b><span>${esc(r[1] || "")}</span></div>`).join("")}</div>`);
  define("lrdl-stats", (a) => `<div class="cluster">${pairs(attr(a, "items")).map((r) => `<lrdl-stat value="${esc(r[0])}" label="${esc(r[1] || "")}"></lrdl-stat>`).join("")}</div>`);
  define("lrdl-barrow", (a) => `<div class="barrow"><div class="barrow-head"><span>${esc(attr(a, "label"))}</span><span>${esc(attr(a, "value"))}</span></div>`
    + `<div class="barrow-track"><span style="--v:${Math.max(0, Math.min(100, Number(attr(a, "percent")) || 0))}%"></span></div></div>`);
  define("lrdl-meter", (a) => `<div class="meter"><div class="meter-head"><span>${esc(attr(a, "label"))}</span><span>${Number(attr(a, "value")) || 0}%</span></div>`
    + `<lrdl-progress value="${Number(attr(a, "value")) || 0}" label="${esc(attr(a, "label", "Value"))}"></lrdl-progress></div>`);

  // ── notices, empties, little buttons ─────────────────────────────────
  define("lrdl-banner", (a) => `<div class="banner" role="status"><span>${esc(attr(a, "text"))}</span>${attr(a, "action") ? `<a class="banner-act" href="${esc(attr(a, "href", "#"))}">${esc(attr(a, "action"))}</a>` : ""}</div>`);
  define("lrdl-snackbar", (a) => `<div class="snackbar" role="status"><span>${esc(attr(a, "text"))}</span>${attr(a, "action") ? `<button type="button" data-snack="${esc(attr(a, "action"))}">${esc(attr(a, "action"))}</button>` : ""}</div>`);
  define("lrdl-empty", (a) => `<div class="empty"><span class="empty-ico" aria-hidden="true">${esc(attr(a, "icon", "∅"))}</span><b>${esc(attr(a, "title", "Nothing here"))}</b>`
    + `${attr(a, "text") ? `<p>${esc(attr(a, "text"))}</p>` : ""}${attr(a, "action") ? `<a class="btn" href="${esc(attr(a, "href", "#"))}">${esc(attr(a, "action"))}</a>` : ""}</div>`);
  define("lrdl-errorpage", (a) => `<div class="errorpage"><b>${esc(attr(a, "code", "404"))}</b><h2 class="h2">${esc(attr(a, "title", "Not found"))}</h2><p>${esc(attr(a, "text"))}</p>`
    + `${attr(a, "href") ? `<a class="btn" href="${esc(attr(a, "href"))}">${esc(attr(a, "link", "Go home"))}</a>` : ""}</div>`);
  define("lrdl-help", (a) => `<p class="help"><i aria-hidden="true">i</i><span>${esc(attr(a, "text"))}</span></p>`);
  define("lrdl-fab", (a) => `<button class="fab${has(a, "inline") ? " inline" : ""}" type="button" aria-label="${esc(attr(a, "label", "Action"))}">${esc(attr(a, "text", "+"))}</button>`);
  define("lrdl-backtotop", (a) => `<button class="btn ghost" type="button" data-to-top>${esc(attr(a, "text", "Back to top"))}</button>`);
  define("lrdl-scrollprogress", (a) => `<div class="scrollprogress" role="progressbar" aria-label="${esc(attr(a, "label", "Page progress"))}" aria-valuemin="0" aria-valuemax="100" aria-valuenow="0"><i></i></div>`);
  define("lrdl-skip", (a) => `<a class="skip" href="${esc(attr(a, "href", "#main"))}">${esc(attr(a, "text", "Skip to content"))}</a>`);

  // ── layout utilities ────────────────────────────────────────────────
  define("lrdl-spacer", (a) => `<span class="spacer" style="--size:${esc(attr(a, "size", "var(--s4)"))}" aria-hidden="true"></span>`);
  define("lrdl-inline", (a, kids) => `<span class="inline${has(a, "tight") ? " tight" : ""}">${kids}</span>`);
  define("lrdl-row", (a, kids) => `<div class="row${has(a, "between") ? " between" : ""}">`
    + `${attr(a, "icon") ? `<span class="row-ico" aria-hidden="true">${esc(attr(a, "icon"))}</span>` : ""}`
    + `<span class="row-text">${attr(a, "label") ? `<b class="row-label">${esc(attr(a, "label"))}</b>` : ""}${attr(a, "sub") ? `<small>${esc(attr(a, "sub"))}</small>` : ""}${kids || esc(attr(a, "body"))}</span>`
    + `${attr(a, "trail") ? `<span class="row-trail">${esc(attr(a, "trail"))}</span>` : ""}</div>`);
  define("lrdl-block", (a, kids) => `<section class="block${attr(a, "tone") ? " " + esc(attr(a, "tone")) : ""}">`
    + `${attr(a, "title") ? `<h3 class="h3">${esc(attr(a, "title"))}</h3>` : ""}${kids || (attr(a, "body") ? `<p>${esc(attr(a, "body"))}</p>` : "")}`
    + `${attr(a, "actions") ? `<div class="cluster">${esc(attr(a, "actions"))}</div>` : ""}</section>`);
  define("lrdl-box", (a, kids) => `<div class="panel">${attr(a, "title") ? `<h3 class="panel-title">${esc(attr(a, "title"))}</h3>` : ""}${attr(a, "text") ? `<p>${esc(attr(a, "text"))}</p>` : ""}${kids}</div>`);
  define("lrdl-group", (a, kids) => `<section class="group"><header class="group-head"><h3 class="h3">${esc(attr(a, "title"))}</h3>`
    + `<span class="group-rule" aria-hidden="true"></span>${attr(a, "meta") ? `<span class="meta">${esc(attr(a, "meta"))}</span>` : ""}</header>`
    + `${attr(a, "lead") ? `<p class="lead">${esc(attr(a, "lead"))}</p>` : ""}${kids}</section>`);
  define("lrdl-actions", (a, kids) => `<div class="cluster actions">${kids || attr(a, "items")}</div>`);
  define("lrdl-cover", (a, kids) => `<div class="cover" style="--h:${esc(attr(a, "height", "60vh"))}">${kids}</div>`);
  define("lrdl-imposter", (a, kids) => `<div class="imposter${has(a, "fixed") ? " fixed" : ""}"><div>${kids}</div></div>`);

  // ── nav pieces ──────────────────────────────────────────────────────
  define("lrdl-logo", (a) => `<a class="logo" href="${esc(attr(a, "href", "#"))}"><span class="logo-mark" aria-hidden="true">${esc(attr(a, "mark", "◆"))}</span>${esc(attr(a, "text", "LRDL"))}</a>`);
  define("lrdl-nav", (a) => `<nav class="nav${has(a, "inline") ? " inline" : ""}" aria-label="${esc(attr(a, "label", "Sections"))}">`
    + pairs(attr(a, "items")).map((r) => r[0] === "-" ? `<span class="nav-sep" aria-hidden="true"></span>` : `<a href="${esc(r[1] || "#")}">${esc(r[0])}</a>`).join("") + `</nav>`);
  define("lrdl-tabbar", (a) => `<nav class="tabbar" aria-label="${esc(attr(a, "label", "Sections"))}">`
    + pairs(attr(a, "items")).map((r) => `<a href="${esc(r[1] || "#")}"><i aria-hidden="true">${esc(r[2] || "•")}</i>${esc(r[0])}</a>`).join("") + `</nav>`);
  define("lrdl-bottombar", (a) => `<nav class="bottombar" aria-label="${esc(attr(a, "label", "App"))}">`
    + `${attr(a, "brand") ? `<a class="bottombar-brand" href="${esc(attr(a, "href", "#"))}"><b>${esc(attr(a, "brand"))}</b>${attr(a, "accent") ? `<span>${esc(attr(a, "accent"))}</span>` : ""}</a>` : ""}`
    + `<div class="bottombar-actions">${pairs(attr(a, "actions")).map((r) => `<a href="${esc(r[1] || "#")}">${esc(r[0])}</a>`).join("")}</div></nav>`);

  define("lrdl-bar", (a) => {
    const brand = attr(a, "brand", "");
    return `<nav class="bar" aria-label="${esc(attr(a, "label", "Site"))}">`
      + (brand ? `<span class="bar-brand">${esc(brand)}</span>` : "")
      + pairs(attr(a, "items")).map((r) => `<a href="${esc(r[1] || "#")}"${r[2] === "now" ? ' aria-current="page"' : ""}>${esc(r[0])}</a>`).join("")
      + `<button type="button" data-open-drawer aria-label="${esc(attr(a, "drawerLabel", "Menu"))}" aria-haspopup="dialog">${esc(attr(a, "drawerText", "Menu"))}</button>`
      + `<button type="button" data-open-settings aria-label="Settings" aria-haspopup="dialog">&#9881;</button>`
      + `<div class="bar-settings" id="v6-settings" popover aria-label="Settings">`
      + `<b>Settings</b><div class="cluster">`
      + `<button class="chip" type="button" data-theme-toggle aria-pressed="false">Dark</button>`
      + ["default", "blueprint", "newsprint", "forest"].map((n) => `<button class="chip" type="button" data-palette-choice="${n}">${n}</button>`).join("")
      + `</div></div>`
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
  define("lrdl-modal", (a, kids) => {
    const id = attr(a, "id") || "v6-modal-" + Math.random().toString(36).slice(2, 7);
    const trigger = attr(a, "trigger");
    return (trigger ? `<button class="btn" type="button" data-open-dialog="${esc(id)}">${esc(trigger)}</button>` : "")
      + `<dialog class="dialog modal" id="${esc(id)}" aria-label="${esc(attr(a, "title", "Dialog"))}">`
      + `<header class="modal-head"><h3 class="h3">${esc(attr(a, "title"))}</h3>`
      + `<button class="modal-x" type="button" data-close-drawer aria-label="Close">&times;</button></header>`
      + `<div class="modal-body">${kids}</div>`
      + `<footer class="modal-foot"><button class="btn" type="button" data-close-drawer>${esc(attr(a, "button", "Done"))}</button></footer></dialog>`;
  });

  // the runtime: open and close, no framework
  const toast = (text, tone) => {
    let region = document.querySelector(".toast-region");
    if (!region) { region = document.createElement("div"); region.className = "toast-region"; region.setAttribute("aria-live", "polite"); document.body.appendChild(region); }
    const el = document.createElement("div");
    el.className = "toast" + (tone ? " " + tone : "");
    el.setAttribute("role", "status");
    el.textContent = text;
    region.appendChild(el);
    setTimeout(() => el.remove(), 3200);
  };
  const open = (id, trigger) => {
    const d = document.getElementById(id);
    if (!d || !d.showModal) return;
    d.showModal();
    // the pop-up grows out of the thing that opened it
    if (!trigger || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const r = d.getBoundingClientRect(), t = trigger.getBoundingClientRect();
    if (!r.width || !r.height) return;
    const dx = t.left + t.width / 2 - (r.left + r.width / 2);
    const dy = t.top + t.height / 2 - (r.top + r.height / 2);
    const sx = Math.max(0.08, Math.min(1, t.width / r.width));
    const sy = Math.max(0.08, Math.min(1, t.height / r.height));
    d.animate([
      { transform: `translate(${dx}px, ${dy}px) scale(${sx}, ${sy})`, opacity: 0.3, borderRadius: "24px" },
      { transform: "none", opacity: 1 }
    ], { duration: 340, easing: "cubic-bezier(.2,.9,.25,1)" });
  };
  // carousels: arrows move a slide, disabled at the ends
  document.querySelectorAll("[data-v6-carousel]").forEach((car) => {
    const track = car.querySelector(".car-track");
    const prev = car.querySelector("[data-car-prev]"), next = car.querySelector("[data-car-next]");
    if (!track) return;
    const step = () => { const sl = track.querySelector(".car-slide"); return sl ? sl.getBoundingClientRect().width + 12 : track.clientWidth * 0.8; };
    const sync = () => {
      if (prev) prev.disabled = track.scrollLeft <= 2;
      if (next) next.disabled = track.scrollLeft >= track.scrollWidth - track.clientWidth - 2;
    };
    if (prev) prev.addEventListener("click", () => track.scrollBy({ left: -step(), behavior: "smooth" }));
    if (next) next.addEventListener("click", () => track.scrollBy({ left: step(), behavior: "smooth" }));
    track.addEventListener("scroll", sync, { passive: true });
    sync();
  });
  // data grids: the search narrows, a header sorts
  document.querySelectorAll("[data-v6-dg]").forEach((box) => {
    const table = box.querySelector(".dg"), tbody = table.querySelector("tbody");
    const input = box.querySelector(".dg-search input");
    const rows = [...tbody.rows];
    if (input) input.addEventListener("input", () => {
      const q = input.value.trim().toLowerCase();
      rows.forEach((r) => { r.hidden = !!q && !r.textContent.toLowerCase().includes(q); });
    });
    [...table.querySelectorAll("th")].forEach((th, i) => th.addEventListener("click", () => {
      const asc = th.getAttribute("aria-sort") !== "ascending";
      table.querySelectorAll("th").forEach((h) => h.removeAttribute("aria-sort"));
      th.setAttribute("aria-sort", asc ? "ascending" : "descending");
      rows.slice().sort((x, y) => {
        const av = (x.cells[i] || {}).textContent || "", bv = (y.cells[i] || {}).textContent || "";
        const na = parseFloat(av), nb = parseFloat(bv);
        const cmp = !isNaN(na) && !isNaN(nb) ? na - nb : av.localeCompare(bv);
        return asc ? cmp : -cmp;
      }).forEach((r) => tbody.appendChild(r));
    }));
  });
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
  // controls that answer: the slider, the segmented, the like, the audio
  document.addEventListener("input", (e) => {
    const sl = e.target.closest && e.target.closest(".slider");
    if (!sl) return;
    const pct = ((sl.value - sl.min) / Math.max(1, sl.max - sl.min) * 100).toFixed(1);
    sl.style.setProperty("--p", pct + "%");
    const out = sl.parentElement.querySelector("[data-slider-out]");
    if (out) out.textContent = sl.value;
  });
  document.addEventListener("click", (e) => {
    const seg = e.target.closest && e.target.closest(".segmented button");
    if (seg) seg.parentElement.querySelectorAll("button").forEach((b) => b.setAttribute("aria-pressed", String(b === seg)));
    const like = e.target.closest && e.target.closest("[data-like]");
    if (like) {
      const on = like.getAttribute("aria-pressed") !== "true";
      like.setAttribute("aria-pressed", String(on));
      const n = like.querySelector("[data-like-n]");
      if (n) n.textContent = String((Number(n.textContent) || 0) + (on ? 1 : -1));
    }
    const ab = e.target.closest && e.target.closest("[data-audio-toggle]");
    if (ab) {
      const audio = ab.parentElement.querySelector("audio");
      if (audio) {
        if (audio.paused) { audio.play().catch(() => {}); ab.innerHTML = "&#10074;&#10074;"; ab.setAttribute("aria-label", "Pause"); }
        else { audio.pause(); ab.innerHTML = "&#9654;"; ab.setAttribute("aria-label", "Play"); }
      }
    }
  });
  // codes, counts and the little clock
  document.addEventListener("input", (e) => {
    const o = e.target.closest && e.target.closest(".otp");
    if (!o) return;
    const cells = [...o.querySelectorAll("input")];
    const i = cells.indexOf(e.target);
    e.target.value = (e.target.value.match(/\d/) || [""])[0];
    if (e.target.value && i < cells.length - 1) cells[i + 1].focus();
    if (cells.every((c) => c.value)) o.dispatchEvent(new CustomEvent("otp:complete", { bubbles: true, detail: cells.map((c) => c.value).join("") }));
  });
  document.addEventListener("click", (e) => {
    const st = e.target.closest && e.target.closest(".stepper [data-step]");
    if (st) { const inp = st.parentElement.querySelector("input"); const n = (Number(inp.value) || 0) + Number(st.dataset.step); inp.value = Math.max(Number(inp.min) || 0, Math.min(Number(inp.max) || 99, n)); }
  });
  const tickClock = () => document.querySelectorAll("[data-countdown]").forEach((el) => {
    const to = new Date(el.getAttribute("data-countdown").replace(" ", "T")).getTime();
    const left = Math.max(0, to - Date.now());
    const d = Math.floor(left / 864e5), h = Math.floor(left / 36e5) % 24, m = Math.floor(left / 6e4) % 60, s = Math.floor(left / 1e3) % 60;
    el.textContent = left ? (d ? d + "d " : "") + [h, m, s].map((n) => String(n).padStart(2, "0")).join(":") : "now";
  });
  tickClock();
  setInterval(tickClock, 1000);

  // theme and palette, remembered like the v5 bar does
  const root = document.documentElement;
  try {
    const th = localStorage.getItem("v6-theme"), pa = localStorage.getItem("v6-palette");
    if (th === "dark" || th === "light") root.dataset.theme = th;
    if (pa && pa !== "default") root.dataset.palette = pa;
  } catch (_) {}
  document.addEventListener("click", (e) => {
    const sbtn = e.target.closest && e.target.closest("[data-open-settings]");
    if (sbtn) { const pane = document.getElementById("v6-settings"); if (pane && pane.showPopover) pane.showPopover(); else if (pane) pane.toggleAttribute("open"); }
    const tbtn = e.target.closest && e.target.closest("[data-theme-toggle]");
    if (tbtn) {
      const dark = root.dataset.theme ? root.dataset.theme === "dark" : matchMedia("(prefers-color-scheme: dark)").matches;
      root.dataset.theme = dark ? "light" : "dark";
      tbtn.setAttribute("aria-pressed", String(!dark));
      tbtn.textContent = dark ? "Dark" : "Light";
      try { localStorage.setItem("v6-theme", root.dataset.theme); } catch (_) {}
    }
    const pbtn = e.target.closest && e.target.closest("[data-palette-choice]");
    if (pbtn) {
      const name = pbtn.getAttribute("data-palette-choice");
      if (name === "default") delete root.dataset.palette; else root.dataset.palette = name;
      document.querySelectorAll("[data-palette-choice]").forEach((b) => b.setAttribute("aria-pressed", String(b.getAttribute("data-palette-choice") === name)));
      try { localStorage.setItem("v6-palette", name); } catch (_) {}
    }
    const chip = e.target.closest && e.target.closest(".chip");
    // the theme and palette chips keep their own state
    if (chip && !chip.matches("[data-theme-toggle], [data-palette-choice]"))
      chip.setAttribute("aria-pressed", String(chip.getAttribute("aria-pressed") !== "true"));
    const t = e.target.closest && e.target.closest("[data-open-drawer], [data-open-dialog], [data-close-drawer]");
    if (!t) return;
    if (t.hasAttribute("data-open-drawer")) open(t.getAttribute("data-drawer") || "v6-drawer", t);
    else if (t.hasAttribute("data-open-dialog")) open(t.getAttribute("data-open-dialog"), t);
    else { const d = t.closest("dialog"); if (d) d.close(); }
  });

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", wireTabs, { once: true });
  else setTimeout(wireTabs, 0);

  // ── media engines: loaded once, on first use ──────────────────────────
  const loadScript = (src, ready) => new Promise((resolve, reject) => {
    if (ready()) return resolve(ready());
    const el = document.createElement("script");
    el.src = src;
    el.onload = () => (ready() ? resolve(ready()) : reject(new Error(src)));
    el.onerror = reject;
    document.head.appendChild(el);
  });
  let pdfLib = null, lottieLib = null;
  const loadPdf = () => (pdfLib = pdfLib || loadScript("/lrdl/vendor/pdfjs/pdf.min.js", () => window.pdfjsLib))
    .then((lib) => { lib.GlobalWorkerOptions.workerSrc = "/lrdl/vendor/pdfjs/pdf.worker.min.js"; return lib; });
  const loadLottie = () => (lottieLib = lottieLib || loadScript("/lrdl/vendor/lottie/lottie_light.min.js", () => window.lottie));

  define("lrdl-pdf", (a) => `<figure class="pdf" data-pdf data-src="${esc(attr(a, "src"))}" data-title="${esc(attr(a, "title", "PDF"))}" style="--h:${esc(attr(a, "height", "480px"))}">`
    + `<div class="pdf-bar"><b class="pdf-name">${esc(attr(a, "title", "PDF"))}</b><span class="pdf-count" data-pdf-count aria-live="polite">– / –</span>`
    + `<div class="pdf-tools">`
    + `<button class="pdf-btn" type="button" data-pdf-prev aria-label="Previous page" disabled>&#8249;</button>`
    + `<button class="pdf-btn" type="button" data-pdf-next aria-label="Next page" disabled>&#8250;</button>`
    + `<button class="pdf-btn" type="button" data-pdf-out aria-label="Zoom out">&minus;</button>`
    + `<span class="pdf-scale" data-pdf-scale>100%</span>`
    + `<button class="pdf-btn" type="button" data-pdf-in aria-label="Zoom in">+</button>`
    + `<a class="pdf-btn" href="${esc(attr(a, "src"))}" download aria-label="Download">&#8595;</a>`
    + `</div></div>`
    + `<div class="pdf-stage" data-pdf-stage><canvas data-pdf-canvas role="img" aria-label="${esc(attr(a, "title", "PDF"))}"></canvas>`
    + `<p class="pdf-note" data-pdf-note>Loading PDF…</p></div></figure>`);

  define("lrdl-lottie", (a) => `<div class="lottie" data-lottie data-src="${esc(attr(a, "src"))}" style="--size:${esc(attr(a, "size", "96px"))}" role="img" aria-label="${esc(attr(a, "label", "Animation"))}"></div>`);

  function wireMedia() {
    document.querySelectorAll("[data-pdf]").forEach((root) => {
      if (root.__pdf) return;
      root.__pdf = true;
      const canvas = root.querySelector("[data-pdf-canvas]");
      const stage = root.querySelector("[data-pdf-stage]");
      const note = root.querySelector("[data-pdf-note]");
      const count = root.querySelector("[data-pdf-count]");
      const prev = root.querySelector("[data-pdf-prev]"), next = root.querySelector("[data-pdf-next]");
      let doc = null, page = 1, zoom = 1;
      const fail = (msg) => { note.hidden = false; note.textContent = msg; };
      const draw = async () => {
        if (!doc) return;
        const p = await doc.getPage(page);
        const base = Math.max(120, stage.clientWidth - 24) / p.getViewport({ scale: 1 }).width;
        const dpr = Math.min(2, window.devicePixelRatio || 1);
        const vp = p.getViewport({ scale: base * zoom * dpr });
        canvas.width = Math.floor(vp.width); canvas.height = Math.floor(vp.height);
        canvas.style.width = Math.floor(vp.width / dpr) + "px";
        canvas.style.height = Math.floor(vp.height / dpr) + "px";
        canvas.setAttribute("aria-label", `${root.dataset.title} - page ${page} of ${doc.numPages}`);
        await p.render({ canvasContext: canvas.getContext("2d"), viewport: vp }).promise;
        count.textContent = `${page} / ${doc.numPages}`;
        prev.disabled = page <= 1; next.disabled = page >= doc.numPages;
        root.querySelector("[data-pdf-scale]").textContent = Math.round(zoom * 100) + "%";
        note.hidden = true;
      };
      prev.addEventListener("click", () => { if (page > 1) { page--; draw(); } });
      next.addEventListener("click", () => { if (doc && page < doc.numPages) { page++; draw(); } });
      root.querySelector("[data-pdf-in]").addEventListener("click", () => { zoom = Math.min(3, zoom + 0.25); draw(); });
      root.querySelector("[data-pdf-out]").addEventListener("click", () => { zoom = Math.max(0.5, zoom - 0.25); draw(); });
      loadPdf().then((lib) => lib.getDocument({ url: root.dataset.src, useSystemFonts: true }).promise)
        .then((d) => { doc = d; return draw(); })
        .catch(() => fail("This PDF could not be opened."));
    });
    document.querySelectorAll("[data-lottie]").forEach((box) => {
      if (box.__lot) return;
      box.__lot = true;
      Promise.all([loadLottie(), fetch(box.dataset.src).then((r) => r.json())])
        .then(([lottie, data]) => {
          box.__anim = lottie.loadAnimation({ container: box, renderer: "svg", loop: true, autoplay: true, animationData: data });
          box.classList.add("is-ready");
        })
        .catch(() => box.classList.add("is-error"));
    });
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", wireMedia, { once: true });
  else setTimeout(wireMedia, 0);

  // ── marquee: constant speed, no frames while off screen ──────────────
  function wireMarquee() {
    document.querySelectorAll(".marquee").forEach((m) => {
      if (m.__mq) return;
      m.__mq = true;
      const set = m.querySelector(".mq-set");
      if (!set) return;
      const speed = () => {
        const w = set.scrollWidth;
        if (w) m.style.setProperty("--mq-dur", Math.max(14, Math.min(80, w / 62)).toFixed(1) + "s");
      };
      speed();
      if (document.fonts && document.fonts.ready) document.fonts.ready.then(speed);
      if (window.ResizeObserver) { m.__mqRO = new ResizeObserver(speed); m.__mqRO.observe(set); }
      if ("IntersectionObserver" in window) {
        m.__mqIO = new IntersectionObserver((es) => es.forEach((e) => m.classList.toggle("is-off", !e.isIntersecting)), { rootMargin: "140px" });
        m.__mqIO.observe(m);
      }
    });
  }
  // ── folds: <details> with a real height animation ─────────────────────
  function wireFolds() {
    document.querySelectorAll("details.fold, details.details-native").forEach((d) => {
      if (d.__fold) return;
      d.__fold = true;
      const sum = d.querySelector("summary");
      const body = d.querySelector(".fold-body, .answer");
      if (!sum || !body) return;
      sum.addEventListener("click", (e) => {
        e.preventDefault();
        const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;
        if (reduced || document.hidden) { d.open = !d.open; return; }
        body.style.overflow = "hidden";
        if (d.open) {
          const anim = body.animate(
            [{ height: body.scrollHeight + "px", opacity: 1 }, { height: "0px", opacity: 0 }],
            { duration: 240, easing: "cubic-bezier(.3,.7,.3,1)" });
          const done = () => { d.open = false; body.style.overflow = ""; };
          anim.onfinish = done; anim.oncancel = done;
        } else {
          d.open = true;
          const anim = body.animate(
            [{ height: "0px", opacity: 0 }, { height: body.scrollHeight + "px", opacity: 1 }],
            { duration: 320, easing: "cubic-bezier(.2,.8,.2,1)" });
          anim.onfinish = () => { body.style.overflow = ""; };
          anim.oncancel = () => { body.style.overflow = ""; };
        }
      });
    });
  }
  function wireBits() { wireMarquee(); wireFolds(); }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", wireBits, { once: true });
  else setTimeout(wireBits, 0);

  // little buttons: to the top, dismiss a snackbar, fill the reading progress
  document.addEventListener("click", (e) => {
    const top = e.target.closest && e.target.closest("[data-to-top]");
    if (top) window.scrollTo({ top: 0, behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });
    const sn = e.target.closest && e.target.closest("[data-snack]");
    if (sn) { const bar = sn.closest(".snackbar"); if (bar) bar.remove(); }
  });
  const tickProgress = () => document.querySelectorAll(".scrollprogress").forEach((el) => {
    const max = document.documentElement.scrollHeight - innerHeight;
    const p = max > 0 ? Math.round(Math.max(0, Math.min(100, scrollY / max * 100))) : 0;
    const fill = el.querySelector("i");
    if (fill) fill.style.width = p + "%";
    el.setAttribute("aria-valuenow", p);
  });
  addEventListener("scroll", tickProgress, { passive: true });
  tickProgress();

  window.LRDLv6 = { version: "6.0.0", tags: defined, toast };
})();
