/* LRDL v6 - the component tags. Rebuilt from the ground up: one element,
   one render, children kept as real nodes in a slot. */
(() => {
  "use strict";
  const defined = [];
  const esc = (v) => String(v ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const attr = (el, name, fallback = "") => el.getAttribute(name) ?? fallback;
  const has = (el, name) => el.hasAttribute(name);
  const list = (v) => String(v ?? "").split("|").map((x) => x.trim()).filter(Boolean);
  // list-like parts accept both "|" and ";" - the demo pages use ";" for lists
  const many = (v) => String(v ?? "").split(/[;|]/).map((x) => x.trim()).filter(Boolean);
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
  define("lrdl-panel", (a, kids) => `<div class="panel${attr(a, "tone") ? " " + esc(attr(a, "tone")) : ""}">${attr(a, "title") ? `<h3 class="panel-title">${esc(attr(a, "title"))}</h3>` : ""}${attr(a, "text") ? `<p>${esc(attr(a, "text"))}</p>` : ""}${kids}</div>`);
  define("lrdl-btn", (a) => `<a class="btn${has(a, "ghost") ? " ghost" : ""}" href="${esc(attr(a, "href", "#"))}">${esc(attr(a, "text"))}</a>`);
  define("lrdl-text", (a, kids) => `<p class="text">${attr(a, "text") ? esc(attr(a, "text")) : kids}</p>`);
  define("lrdl-prose", (a, kids) => `<div class="prose">${kids}</div>`);
  define("lrdl-kicker", (a) => `<span class="kicker">${esc(attr(a, "text"))}</span>`);
  define("lrdl-lead", (a) => `<p class="lead">${esc(attr(a, "text"))}</p>`);
  define("lrdl-meta", (a) => `<p class="meta">${esc(attr(a, "text"))}</p>`);
  define("lrdl-h2", (a) => `<h2 class="h2">${rich(attr(a, "text") || attr(a, "title"))}</h2>`);
  define("lrdl-h3", (a) => `<h3 class="h3">${esc(attr(a, "text") || attr(a, "title"))}</h3>`);
  define("lrdl-tag", (a) => `<span class="tag${attr(a, "tone") ? " " + esc(attr(a, "tone")) : ""}">${esc(attr(a, "text"))}`
    + `${has(a, "dismiss") ? `<button type="button" data-dismiss aria-label="Remove ${esc(attr(a, "text"))}">×</button>` : ""}</span>`);
  define("lrdl-badge", (a) => `<span class="badge${attr(a, "tone") ? " " + esc(attr(a, "tone")) : ""}">${esc(attr(a, "text"))}</span>`);
  define("lrdl-kbd", (a) => `<kbd class="kbd">${esc(attr(a, "text"))}</kbd>`);
  define("lrdl-divider", (a) => `<div class="divider" role="separator">${attr(a, "label") ? `<span>${esc(attr(a, "label"))}</span>` : ""}</div>`);
  define("lrdl-quote", (a) => `<blockquote class="quote">${esc(attr(a, "text"))}${attr(a, "cite") ? `<cite>${esc(attr(a, "cite"))}</cite>` : ""}</blockquote>`);
  define("lrdl-stat", (a) => `<div class="stat${attr(a, "tone") ? " " + esc(attr(a, "tone")) : ""}"><b>${esc(attr(a, "value"))}</b><span>${esc(attr(a, "label"))}</span></div>`);
  define("lrdl-toc", (a) => `<nav class="toc" aria-label="${esc(attr(a, "title", "Contents"))}"><b>${esc(attr(a, "title", "Contents"))}</b><ol>`
    + pairs(attr(a, "items")).map((r) => `<li><a href="${esc(r[1] || "#")}">${esc(r[0])}</a></li>`).join("") + `</ol></nav>`);
  define("lrdl-callout", (a, kids) => `<div class="callout${attr(a, "tone") ? " " + esc(attr(a, "tone")) : ""}">${attr(a, "title") ? `<b>${esc(attr(a, "title"))}</b>` : ""}${attr(a, "text") ? `<span>${esc(attr(a, "text"))}</span>` : ""}${kids}</div>`);
  define("lrdl-code", (a, kids) => `<div class="code"><pre tabindex="0"><code>${attr(a, "text") ? esc(attr(a, "text")) : kids}</code></pre></div>`);
  define("lrdl-footer", (a) => `<footer class="footer wrap"><b>${esc(attr(a, "brand"))}</b><span class="meta">${esc(attr(a, "note"))}</span>`
    + `<nav aria-label="Footer">${pairs(attr(a, "links")).map((r) => `<a href="${esc(r[1] || "#")}">${esc(r[0])}</a>`).join("")}</nav></footer>`);

  define("lrdl-input", (a, kids) => `<label class="field"><span>${esc(attr(a, "label", "Text"))}</span>`
    + (a.innerHTML.trim()
      ? kids
      : (attr(a, "prefix") || attr(a, "suffix")
        ? `<span class="input-addon">${attr(a, "prefix") ? `<span class="addon">${esc(attr(a, "prefix"))}</span>` : ""}`
          + `<input class="input" type="${esc(attr(a, "type", "text"))}" name="${esc(attr(a, "name"))}" placeholder="${esc(attr(a, "placeholder"))}"${has(a, "required") ? " required" : ""}>`
          + `${attr(a, "suffix") ? `<span class="addon">${esc(attr(a, "suffix"))}</span>` : ""}</span>`
        : `<input class="input" type="${esc(attr(a, "type", "text"))}" name="${esc(attr(a, "name"))}" placeholder="${esc(attr(a, "placeholder"))}"${has(a, "required") ? " required" : ""}>`))
    + `</label>`);
  define("lrdl-textarea", (a) => `<label class="field"><span>${esc(attr(a, "label", "Text"))}</span>`
    + `<textarea rows="${Number(attr(a, "rows")) || 4}" placeholder="${esc(attr(a, "placeholder"))}">${esc(attr(a, "value"))}</textarea></label>`);
  define("lrdl-switch", (a) => `<label class="switch"><input type="checkbox"${has(a, "checked") ? " checked" : ""}>`
    + `<span class="switch-track" aria-hidden="true"></span>${esc(attr(a, "text"))}</label>`);
  define("lrdl-check", (a) => `<label class="check"><input type="checkbox"${has(a, "checked") ? " checked" : ""}>${esc(attr(a, "text"))}</label>`);
  define("lrdl-alert", (a) => `<div class="alert${attr(a, "tone") ? " " + esc(attr(a, "tone")) : ""}" role="${attr(a, "tone") === "rust" ? "alert" : "status"}">`
    + `${attr(a, "title") ? `<b>${esc(attr(a, "title"))}</b>` : ""}<span>${esc(attr(a, "text"))}</span>`
    + `${attr(a, "action") ? `<a class="alert-act" href="${esc(attr(a, "href", "#"))}">${esc(attr(a, "action"))}</a>` : ""}`
    + `${has(a, "dismiss") ? `<button class="alert-x" type="button" data-dismiss aria-label="Dismiss">×</button>` : ""}</div>`);
  define("lrdl-table", (a) => {
    const head = list(attr(a, "head"));
    return `<div class="table-wrap" tabindex="0"><table class="table${has(a, "stack") ? " stack" : ""}"><thead><tr>`
      + head.map((h) => `<th>${esc(h)}</th>`).join("") + `</tr></thead><tbody>`
      + pairs(attr(a, "rows")).map((r) => `<tr>${r.map((c, i) => `<td${head[i] ? ` data-label="${esc(head[i])}"` : ""}>${esc(c)}</td>`).join("")}</tr>`).join("")
      + `</tbody></table></div>`;
  });
  define("lrdl-avatar", (a) => `<span class="avatar" title="${esc(attr(a, "name"))}${attr(a, "status") ? " - " + esc(attr(a, "status")) : ""}">${esc((attr(a, "name") || "?").slice(0, 1).toUpperCase())}`
    + `${attr(a, "status") ? `<i class="avatar-dot" data-status="${esc(attr(a, "status"))}" aria-hidden="true"></i>` : ""}</span>`);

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
  define("lrdl-diff", (a) => `<div class="diff" tabindex="0">${String(attr(a, "lines")).split(";").filter(Boolean).map((l) => {
    const kind = l[0] === "+" ? "add" : l[0] === "-" ? "del" : "ctx";
    return `<span class="${kind}">${esc(l.trim())}</span>`;
  }).join("")}</div>`);
  define("lrdl-tree", (a) => `<div class="tree" tabindex="0">${pairs(attr(a, "items")).map((r) => `<div style="--d:${Number(r[0]) || 0}"><b>${esc(r[1] || r[0])}</b></div>`).join("")}</div>`);
  define("lrdl-terminal", (a) => `<div class="terminal"><header aria-hidden="true"><i></i><i></i><i></i></header><pre tabindex="0">${esc(attr(a, "text"))}</pre></div>`);
  define("lrdl-log", (a) => `<div class="log">${pairs(attr(a, "items")).map((r) => `<div class="${esc(r[0])}"><span class="lvl">${esc(r[0])}</span><span>${esc(r[1] || "")}</span></div>`).join("")}</div>`);
  define("lrdl-kv", (a) => `<dl class="kv">${pairs(attr(a, "items")).map((r) => `<div><dt>${esc(r[0])}</dt><dd>${esc(r[1] || "")}</dd></div>`).join("")}</dl>`);
  define("lrdl-progresslist", (a) => `<div class="progresslist">${pairs(attr(a, "items")).map((r) => `<div class="plrow"><div class="plrow-head"><span>${esc(r[0])}</span><span>${Number(r[1]) || 0}%</span></div><lrdl-progress value="${Number(r[1]) || 0}" label="${esc(r[0])}"></lrdl-progress></div>`).join("")}</div>`);
  define("lrdl-filelist", (a) => `<div class="filelist">${pairs(attr(a, "items")).map((r) => `<div class="file-row"><span class="file-ico" aria-hidden="true">${esc((r[2] || "file").slice(0, 4))}</span><span>${esc(r[0])}</span><small>${esc(r[1] || "")}</small></div>`).join("")}</div>`);
  define("lrdl-dropzone", (a) => `<label class="dropzone"><input type="file"${has(a, "multiple") ? " multiple" : ""}><b>${esc(attr(a, "title", "Drop a file"))}</b><span>${esc(attr(a, "text", "or click to choose"))}</span></label>`);
  define("lrdl-lightbox", (a) => {
    const id = attr(a, "id") || "v6-lb-" + Math.random().toString(36).slice(2, 7);
    const src = attr(a, "src"), cap = attr(a, "caption", "");
    const media = src
      ? (/[.](mp4|webm|mov)$/i.test(src)
        ? `<video class="lb-media" controls playsinline preload="metadata" src="${esc(src)}"></video>`
        : `<img class="lb-media" src="${esc(src)}" alt="${esc(cap || attr(a, "title", "Image"))}" loading="lazy">`)
      : `<div class="lb-frame" aria-hidden="true">${esc(attr(a, "mark", "✦"))}</div>`;
    return `<button class="btn" type="button" data-open-dialog="${esc(id)}">${esc(attr(a, "text", "Open the image"))}</button>`
      + `<dialog class="lightbox" id="${esc(id)}" aria-label="${esc(attr(a, "title", "Image"))}">`
      + media
      + `<div class="lb-cap"><span>${esc(cap)}</span><button class="btn ghost" type="button" data-close-drawer>Close</button></div></dialog>`;
  });

  define("lrdl-aspect", (a, kids) => `<div class="aspect" style="--ar:${esc(attr(a, "ratio", "16 / 9"))};--tint:${esc(attr(a, "tint", "var(--sky)"))}">${kids}</div>`);
  define("lrdl-columns", (a, kids) => `<div class="columns" style="--cols:${Number(attr(a, "cols")) || 2}">${kids}</div>`);
  define("lrdl-sticky", (a, kids) => `<div class="sticky" style="--top:${esc(attr(a, "top", "16px"))}">${kids}</div>`);
  define("lrdl-toolbar", (a, kids) => `<div class="toolbar" role="toolbar" aria-label="${esc(attr(a, "label", "Toolbar"))}">${kids}</div>`);
  define("lrdl-toolsep", () => `<span class="sep" aria-hidden="true"></span>`);
  define("lrdl-end", (a, kids) => `<span class="end">${kids}</span>`);
  define("lrdl-fieldset", (a, kids) => `<fieldset class="fieldset"><legend>${esc(attr(a, "title") || attr(a, "legend"))}</legend>${kids}</fieldset>`);
  define("lrdl-sidenote", (a) => `<div class="sidenote" role="note">${attr(a, "title") ? `<b>${esc(attr(a, "title"))}</b> ` : ""}${esc(attr(a, "text"))}</div>`);
  define("lrdl-embed", (a) => `<figure class="embed" style="--ar:${esc(attr(a, "ratio", "16 / 9"))}"><iframe src="${esc(attr(a, "src"))}" title="${esc(attr(a, "title", "Embedded content"))}" loading="lazy"></iframe>${attr(a, "caption") ? `<figcaption>${esc(attr(a, "caption"))}</figcaption>` : ""}</figure>`);
  define("lrdl-crumbs", (a) => {
    const items = many(attr(a, "items"));
    const sep = attr(a, "sep", "/");
    return `<nav class="crumbs" aria-label="${esc(attr(a, "label", "Breadcrumb"))}">`
      + items.map((x, i) => i === items.length - 1
        ? `<span aria-current="page">${esc(x)}</span>`
        : `<a href="#">${esc(x)}</a><i aria-hidden="true">${esc(sep)}</i>`).join("")
      + `</nav>`;
  });
  define("lrdl-pager", (a) => {
    const pages = Math.max(1, Number(attr(a, "pages")) || 5);
    const page = Math.min(pages, Math.max(1, Number(attr(a, "page")) || 1));
    // long ranges keep the ends and the neighbourhood of the current page
    const nums = [];
    for (let n = 1; n <= pages; n++) {
      if (pages <= 7 || n === 1 || n === pages || Math.abs(n - page) <= 1) nums.push(n);
      else if (nums[nums.length - 1] !== "…") nums.push("…");
    }
    return `<nav class="pager" aria-label="${esc(attr(a, "label", "Pages"))}">`
      + `<a class="pager-arrow" href="#"${page === 1 ? ' aria-disabled="true"' : ""} aria-label="Previous page">‹</a>`
      + nums.map((n) => n === "…"
        ? `<span class="pager-gap" aria-hidden="true">…</span>`
        : `<a href="#"${n === page ? ' aria-current="page"' : ""} aria-label="Page ${n}">${n}</a>`).join("")
      + `<a class="pager-arrow" href="#"${page === pages ? ' aria-disabled="true"' : ""} aria-label="Next page">›</a>`
      + `</nav>`;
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
    return `<div class="progress${attr(a, "tone") ? " tone-" + esc(attr(a, "tone")) : ""}${has(a, "striped") ? " is-striped" : ""}" role="progressbar" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${v}" aria-label="${esc(attr(a, "label", "Progress"))}"><span style="--v:${v}%"></span></div>`;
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
  define("lrdl-avatars", (a) => {
    const names = many(attr(a, "names"));
    const max = Number(attr(a, "max")) || 0;
    const shown = max > 0 ? names.slice(0, max) : names;
    const rest = names.length - shown.length;
    return `<span class="avatar-group" role="group" aria-label="${esc(attr(a, "label", names.join(", ")))}">`
      + shown.map((n) => `<lrdl-avatar name="${esc(n)}"></lrdl-avatar>`).join("")
      + (rest > 0 ? `<span class="avatar avatar-more" aria-label="${rest} more">+${rest}</span>` : "")
      + `</span>`;
  });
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
  define("lrdl-carousel", (a, kids) => {
    const items = pairs(attr(a, "items"));   // "Label|media|tint" - media may be video:… / audio:…
    const hasKids = a.innerHTML.trim().length > 0;
    const one = hasKids ? a.children.length === 1 : items.length === 1;
    const media = (m, label) => {
      if (!m) return "";
      if (/^video:/.test(m)) return `<video class="car-media" controls playsinline preload="metadata" src="${esc(m.slice(6))}"></video>`;
      if (/^audio:/.test(m)) return `<audio class="car-media" controls preload="metadata" src="${esc(m.slice(6))}"></audio>`;
      if (/^(https?:|\/|data:)/.test(m)) return `<img src="${esc(m)}" alt="${esc(label)}" loading="lazy">`;
      return esc(m);
    };
    const slides = hasKids ? kids : items.map((r) => `<div class="car-slide" style="--tint:${esc(r[2] || "var(--sky)")}">${media(r[1], r[0]) || esc(r[0])}</div>`).join("");
    const inner = `<div class="carousel${one ? " solo" : ""}" data-v6-carousel><div class="car-track" role="region" aria-label="${esc(attr(a, "label", "Carousel"))}" tabindex="0"${attr(a, "ratio") ? ` style="--ar:${esc(attr(a, "ratio"))}"` : ""}>${slides}</div>`
      + (one ? "" : `<button class="car-nav prev" type="button" data-car-prev aria-label="Previous">&#8249;</button>`
        + `<button class="car-nav next" type="button" data-car-next aria-label="Next">&#8250;</button>`)
      + `</div>`;
    if (has(a, "wrap")) return `<div class="car-wrap" data-side="${esc(attr(a, "side", "right"))}"${attr(a, "width") ? ` style="--wrap-w:${esc(attr(a, "width"))}"` : ""}>${inner}</div>`;
    return has(a, "inline") ? `<div class="car-inline">${inner}</div>` : inner;
  });
  define("lrdl-datagrid", (a) => {
    const head = list(attr(a, "head")), rows = pairs(attr(a, "rows"));
    return `<div class="datagrid" data-v6-dg><div class="dg-search">`
      + `<input type="search" placeholder="${esc(attr(a, "search", "Filter rows…"))}" aria-label="Filter rows"></div>`
      + `<div class="dg-scroll" tabindex="0"><table class="dg"><thead><tr>`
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
  define("lrdl-scroller", (a, kids) => `<div class="scroller" tabindex="0" role="region" aria-label="${esc(attr(a, "label", "Scroller"))}">${kids}</div>`);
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
    const set = many(attr(a, "text")).map((w) => `<span>${esc(w)}</span>`).join("");
    return `<div class="marquee${has(a, "reverse") ? " is-reverse" : ""}" data-speed="${esc(attr(a, "speed", "normal"))}" aria-hidden="true"><div class="marquee-track"><div class="mq-set">${set}</div><div class="mq-set">${set}</div></div></div>`;
  });
  define("lrdl-paletteswitch", (a) => `<div class="cluster paletteswitch" role="group" aria-label="${esc(attr(a, "label", "Palette"))}" data-paletteswitch>`
    + ["default", "blueprint", "newsprint", "forest"].map((n) => `<button class="chip" type="button" data-palette-choice="${n}" aria-pressed="false">${n}</button>`).join("")
    + `</div>`);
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
    + `<span class="row-text">${attr(a, "label") ? `<b class="row-label">${esc(attr(a, "label"))}</b>` : ""}${attr(a, "sub") ? `<small>${esc(attr(a, "sub"))}</small>` : ""}${a.innerHTML.trim() ? kids : esc(attr(a, "body"))}</span>`
    + `${attr(a, "trail") ? `<span class="row-trail">${esc(attr(a, "trail"))}</span>` : ""}</div>`);
  define("lrdl-block", (a, kids) => `<section class="block${attr(a, "tone") ? " " + esc(attr(a, "tone")) : ""}">`
    + `${attr(a, "title") ? `<h3 class="h3">${esc(attr(a, "title"))}</h3>` : ""}${a.innerHTML.trim() ? kids : (attr(a, "body") ? `<p>${esc(attr(a, "body"))}</p>` : "")}`
    + `${attr(a, "actions") ? `<div class="cluster">${esc(attr(a, "actions"))}</div>` : ""}</section>`);
  define("lrdl-box", (a, kids) => `<div class="panel">${attr(a, "title") ? `<h3 class="panel-title">${esc(attr(a, "title"))}</h3>` : ""}${attr(a, "text") ? `<p>${esc(attr(a, "text"))}</p>` : ""}${kids}</div>`);
  define("lrdl-group", (a, kids) => `<section class="group"><header class="group-head"><h3 class="h3">${esc(attr(a, "title"))}</h3>`
    + `<span class="group-rule" aria-hidden="true"></span>${attr(a, "meta") ? `<span class="meta">${esc(attr(a, "meta"))}</span>` : ""}</header>`
    + `${attr(a, "lead") ? `<p class="lead">${esc(attr(a, "lead"))}</p>` : ""}${kids}</section>`);
  define("lrdl-actions", (a, kids) => `<div class="cluster actions">${a.innerHTML.trim() ? kids : attr(a, "items")}</div>`);
  define("lrdl-cover", (a, kids) => `<div class="cover" style="--h:${esc(attr(a, "height", "60vh"))}">${kids}</div>`);
  define("lrdl-imposter", (a, kids) => `<div class="imposter${has(a, "fixed") ? " fixed" : ""}"><div>${kids}</div></div>`);

  // ── nav pieces ──────────────────────────────────────────────────────
  define("lrdl-logo", (a) => `<a class="logo" href="${esc(attr(a, "href", "#"))}"><span class="logo-mark" aria-hidden="true">${esc(attr(a, "mark", "◆"))}</span>${esc(attr(a, "text", "LRDL"))}</a>`);
  define("lrdl-nav", (a) => `<nav class="nav${has(a, "inline") ? " inline" : ""}" aria-label="${esc(attr(a, "label", "Sections"))}">`
    + pairs(attr(a, "items")).map((r) => r[0] === "-" ? `<span class="nav-sep" aria-hidden="true"></span>` : `<a href="${esc(r[1] || "#")}">${esc(r[0])}</a>`).join("") + `</nav>`);
  define("lrdl-tabbar", (a) => `<nav class="tabbar" aria-label="${esc(attr(a, "label", "Quick links"))}">`
    + pairs(attr(a, "items")).map((r) => `<a href="${esc(r[1] || "#")}"><i aria-hidden="true">${esc(r[2] || "•")}</i>${esc(r[0])}</a>`).join("") + `</nav>`);
  define("lrdl-bottombar", (a) => `<nav class="bottombar" aria-label="${esc(attr(a, "label", "App"))}">`
    + `${attr(a, "brand") ? `<a class="bottombar-brand" href="${esc(attr(a, "href", "#"))}"><b>${esc(attr(a, "brand"))}</b>${attr(a, "accent") ? `<span>${esc(attr(a, "accent"))}</span>` : ""}</a>` : ""}`
    + `<div class="bottombar-actions">${pairs(attr(a, "actions")).map((r) => `<a href="${esc(r[1] || "#")}">${esc(r[0])}</a>`).join("")}</div></nav>`);

  // ── copy, code, keys ────────────────────────────────────────────────
  define("lrdl-copy", (a) => `<button class="btn ghost" type="button" data-copy="${esc(attr(a, "text") || attr(a, "value"))}" data-copy-done="${esc(attr(a, "done", "Copied"))}">${esc(attr(a, "label", "Copy"))}</button>`);
  define("lrdl-copyfield", (a) => `<div class="copyfield"><input readonly value="${esc(attr(a, "value"))}" aria-label="${esc(attr(a, "label", "Value"))}">`
    + `<button class="btn ghost" type="button" data-copy="${esc(attr(a, "value"))}" data-copy-done="${esc(attr(a, "done", "Copied"))}">${esc(attr(a, "text", "Copy"))}</button></div>`);
  define("lrdl-copycode", (a) => `<figure class="copycode"><div class="copycode-bar"><span>${esc(attr(a, "language", "code"))}</span>`
    + `<button class="btn ghost" type="button" data-copy="${esc(attr(a, "text"))}" data-copy-done="Copied">${esc(attr(a, "label", "Copy"))}</button></div>`
    + `<pre tabindex="0"><code>${esc(attr(a, "text"))}</code></pre></figure>`);
  define("lrdl-json", (a) => {
    let pretty = String(attr(a, "text"));
    try { pretty = JSON.stringify(JSON.parse(pretty), null, 2); } catch (_) {}
    const hl = esc(pretty)
      .replace(/(&quot;.*?&quot;)(\s*:)/g, '<span class="k">$1</span>$2')
      .replace(/:\s*(&quot;.*?&quot;)/g, ': <span class="s">$1</span>')
      .replace(/:\s*(-?\d+(?:\.\d+)?)/g, ': <span class="n">$1</span>')
      .replace(/:\s*(true|false|null)/g, ': <span class="b">$1</span>');
    return `<pre class="json" tabindex="0"><code>${hl}</code></pre>`;
  });
  define("lrdl-diffstat", (a) => {
    const add = Math.max(0, Number(attr(a, "added")) || 0);
    const del = Math.max(0, Number(attr(a, "removed")) || 0);
    const total = add + del || 1;
    return `<div class="diffstat" role="img" aria-label="${esc(attr(a, "label", "Changes"))}: plus ${add}, minus ${del}">`
      + (attr(a, "label") ? `<b class="ds-label">${esc(attr(a, "label"))}</b>` : "")
      + `<span class="ds-bar" aria-hidden="true"><i class="ds-add" style="--v:${(add / total * 100).toFixed(1)}%"></i><i class="ds-del" style="--v:${(del / total * 100).toFixed(1)}%"></i></span>`
      + `<span class="ds-n"><b>+${add}</b><i>-${del}</i></span></div>`;
  });
  define("lrdl-keymap", (a) => `<div class="keymap">${pairs(attr(a, "items")).map((r) => `<div class="km-row"><span>${esc(r[1] || "")}</span>`
    + `<span class="km-keys">${String(r[0] || "").split("+").map((k) => `<kbd class="kbd">${esc(k.trim())}</kbd>`).join("")}</span></div>`).join("")}</div>`);
  define("lrdl-commandlist", (a) => {
    const items = pairs(attr(a, "items"));
    const groups = [];
    items.forEach((r) => {
      const [g, label] = String(r[0] || "").split(">").map((x) => x.trim());
      const name = label === undefined ? "Actions" : g;
      const text = label === undefined ? g : label;
      let grp = groups.find((x) => x.name === name);
      if (!grp) groups.push((grp = { name, rows: [] }));
      grp.rows.push([text, r[1] || ""]);
    });
    return `<div class="cmdlist" data-cmdlist><input class="cl-input" type="search" placeholder="${esc(attr(a, "placeholder", "Type a command…"))}" aria-label="${esc(attr(a, "label", "Commands"))}">`
      + `<div class="cl-list" role="listbox" aria-label="${esc(attr(a, "label", "Commands"))}">`
      + groups.map((g) => `<div class="cl-group"><b>${esc(g.name)}</b>`
        + g.rows.map(([text, hint]) => `<button class="cl-row" type="button" role="option" aria-selected="false"><span>${esc(text)}</span>${hint ? `<kbd class="kbd">${esc(hint)}</kbd>` : ""}</button>`).join("")
        + `</div>`).join("")
      + `<p class="cl-empty" hidden>No matches</p></div></div>`;
  });
  define("lrdl-keyvalue", (a) => `<dl class="dl">${pairs(attr(a, "items")).map((r) => `<div><dt>${esc(r[0])}</dt><dd>${esc(r[1] || "")}</dd></div>`).join("")}</dl>`);
  define("lrdl-codetabs", (a) => {
    const items = pairs(attr(a, "items"));
    const first = Math.max(0, items.findIndex((r) => r[0] === attr(a, "active")));
    const id = attr(a, "id") || "v6-ct-" + Math.random().toString(36).slice(2, 7);
    return `<figure class="codetabs" data-codetabs><div class="ct-bar"><div class="ct-tabs" role="tablist" aria-label="${esc(attr(a, "label", "Code"))}">`
      + items.map((r, i) => `<button class="ct-tab${i === first ? " is-on" : ""}" id="${id}-tab-${i}" aria-controls="${id}-panel-${i}" tabindex="${i === first ? 0 : -1}" type="button" role="tab" aria-selected="${i === first}" data-ct="${i}">${esc(r[0])}</button>`).join("")
      + `</div><button class="ct-copy" type="button" data-copy="${esc((items[first] || [])[1] || "")}" data-copy-done="Copied" aria-label="Copy">Copy</button></div>`
      + items.map((r, i) => `<pre id="${id}-panel-${i}" tabindex="0" role="tabpanel" aria-labelledby="${id}-tab-${i}" data-ct-panel="${i}"${i === first ? "" : " hidden"}><code>${esc(r[1] || "")}</code></pre>`).join("")
      + `</figure>`;
  });

  // ── time, dates, reading ────────────────────────────────────────────
  define("lrdl-time", (a) => `<time class="time"${attr(a, "datetime") ? ` datetime="${esc(attr(a, "datetime"))}"` : ""}>${esc(attr(a, "text") || attr(a, "datetime"))}</time>`);
  define("lrdl-date", (a) => `<label class="field"><span>${esc(attr(a, "label", "Date"))}</span><input class="input" type="date" name="${esc(attr(a, "name"))}" value="${esc(attr(a, "value"))}"></label>`);
  define("lrdl-clock", (a) => `<time class="time" data-clock data-format="${esc(attr(a, "format", "time"))}">--:--</time>`);
  define("lrdl-timeago", (a) => `<time class="time" data-timeago="${esc(attr(a, "at"))}">--</time>`);
  define("lrdl-readingtime", (a) => `<span class="readingtime" data-readingtime data-target="${esc(attr(a, "target"))}" data-wpm="${Number(attr(a, "wpm")) || 200}" data-label="${esc(attr(a, "label", "min read"))}">– ${esc(attr(a, "label", "min read"))}</span>`);
  define("lrdl-address", (a) => `<address class="address">${attr(a, "name") ? `<b>${esc(attr(a, "name"))}</b>` : ""}${esc(attr(a, "text"))}</address>`);

  // ── forms ──────────────────────────────────────────────────────────
  define("lrdl-field", (a, kids) => `<label class="field"><span>${esc(attr(a, "label", "Field"))}</span>`
    + `${a.innerHTML.trim() ? kids : `<input class="input" type="${esc(attr(a, "type", "text"))}" name="${esc(attr(a, "name"))}" placeholder="${esc(attr(a, "placeholder"))}" value="${esc(attr(a, "value"))}">`}`
    + `${attr(a, "hint") ? `<small class="field-hint">${esc(attr(a, "hint"))}</small>` : ""}</label>`);
  define("lrdl-email", (a) => `<lrdl-field label="${esc(attr(a, "label", "Email"))}" name="${esc(attr(a, "name"))}" type="email" placeholder="${esc(attr(a, "placeholder", "you@example.com"))}" hint="${esc(attr(a, "hint"))}"></lrdl-field>`);
  define("lrdl-password", (a) => `<lrdl-field label="${esc(attr(a, "label", "Password"))}" name="${esc(attr(a, "name"))}" type="password" placeholder="${esc(attr(a, "placeholder"))}" hint="${esc(attr(a, "hint"))}"></lrdl-field>`);
  define("lrdl-number", (a) => `<lrdl-field label="${esc(attr(a, "label", "Number"))}" name="${esc(attr(a, "name"))}" type="number" placeholder="${esc(attr(a, "placeholder"))}" hint="${esc(attr(a, "hint"))}"></lrdl-field>`);
  define("lrdl-form", (a, kids) => `<form class="stack" data-v6-form="${esc(attr(a, "sent", "Sent"))}" action="${esc(attr(a, "action", "#"))}" method="${esc(attr(a, "method", "get"))}">${kids}</form>`);
  define("lrdl-submit", (a) => `<button class="btn" type="submit">${esc(attr(a, "text", "Submit"))}</button>`);

  // ── groups, polls, confirms ─────────────────────────────────────────
  define("lrdl-chipset", (a) => `<div class="chipset" data-chipset>${pairs(attr(a, "items")).map((r) => `<button class="chip${r[1] === "on" ? " is-on" : ""}" type="button" aria-pressed="${r[1] === "on"}">${esc(r[0])}</button>`).join("")}</div>`);
  define("lrdl-checkgroup", (a) => `<div class="checkgroup">${pairs(attr(a, "items")).map((r) => `<lrdl-check text="${esc(r[0])}"${r[1] === "on" ? " checked" : ""}></lrdl-check>`).join("")}</div>`);
  define("lrdl-radiogroup", (a) => {
    const name = attr(a, "name") || "v6-radio-" + Math.random().toString(36).slice(2, 7);
    return `<div class="radiogroup" role="radiogroup" aria-label="${esc(attr(a, "label", "Choose"))}">${pairs(attr(a, "items")).map((r) => `<lrdl-radio name="${name}" label="${esc(r[0])}"${r[1] === "on" ? " checked" : ""}></lrdl-radio>`).join("")}</div>`;
  });
  define("lrdl-footnotes", (a) => `<ol class="footnotes">${pairs(attr(a, "items")).map((r) => `<li>${esc(r[0])}${r[1] ? ` <a href="${esc(r[1])}">${esc(r[1])}</a>` : ""}</li>`).join("")}</ol>`);
  define("lrdl-poll", (a) => {
    const items = pairs(attr(a, "items"));
    const name = "v6-poll-" + Math.random().toString(36).slice(2, 7);
    return `<div class="poll" data-poll><b class="poll-q">${esc(attr(a, "title", "Which one?"))}</b>`
      + items.map((r, i) => `<label class="poll-opt"><input type="radio" name="${name}" value="${i}">`
        + `<span class="poll-label">${esc(r[0])}</span><span class="poll-bar" aria-hidden="true"><i></i></span><small>${Number(r[1]) || 0}</small></label>`).join("")
      + `<button class="btn" type="button" data-poll-vote>${esc(attr(a, "button", "Vote"))}</button></div>`;
  });
  define("lrdl-popconfirm", (a) => {
    const id = attr(a, "id") || "v6-pc-" + Math.random().toString(36).slice(2, 7);
    return `<button class="btn ghost" type="button" popovertarget="${esc(id)}">${esc(attr(a, "text", "Delete"))}</button>`
      + `<div class="popover popconfirm" id="${esc(id)}" popover><b>${esc(attr(a, "title", "Are you sure?"))}</b>${attr(a, "body") ? `<p>${esc(attr(a, "body"))}</p>` : ""}`
      + `<div class="cluster"><button class="btn" type="button" data-confirm="${esc(attr(a, "action", "confirm"))}" data-confirm-id="${esc(id)}">${esc(attr(a, "confirm", "Yes"))}</button>`
      + `<button class="btn ghost" type="button" data-cancel="${esc(id)}">${esc(attr(a, "cancel", "No"))}</button></div></div>`;
  });
  define("lrdl-savebar", (a) => `<div class="savebar" data-savebar role="region" aria-label="${esc(attr(a, "label", "Unsaved changes"))}"><span>${esc(attr(a, "text", "You have unsaved changes."))}</span>`
    + `<div class="cluster"><button class="btn" type="button" data-save>${esc(attr(a, "save", "Save"))}</button>`
    + `<button class="btn ghost" type="button" data-discard>${esc(attr(a, "discard", "Discard"))}</button></div></div>`);
  define("lrdl-toastbutton", (a) => `<button class="btn ghost" type="button" data-toast="${esc(attr(a, "text", "Saved"))}" data-tone="${esc(attr(a, "tone", "ok"))}">${esc(attr(a, "label", "Show a toast"))}</button>`);

  // ── filter, spy, anchors, article ───────────────────────────────────
  define("lrdl-filter", (a) => `<label class="searchbar filter"><input class="input" type="search" placeholder="${esc(attr(a, "placeholder", "Filter…"))}" aria-label="${esc(attr(a, "label", "Filter"))}" data-filter="${esc(attr(a, "target"))}"></label>`);
  define("lrdl-filterbar", (a) => `<div class="filterbar" data-filterbar data-target="${esc(attr(a, "target", ""))}">`
    + `<input class="filterbar-input" type="search" placeholder="${esc(attr(a, "placeholder", "Filter…"))}" aria-label="${esc(attr(a, "label", "Filter"))}">`
    + `<span class="filterbar-count" aria-live="polite"></span><button class="filterbar-clear btn ghost" type="button" hidden>${esc(attr(a, "clear", "Clear"))}</button></div>`);
  define("lrdl-spy", (a) => `<nav class="nav" data-spy aria-label="${esc(attr(a, "label", "On this page"))}">${pairs(attr(a, "items")).map((r) => `<a href="${esc(r[1] || "#")}">${esc(r[0])}</a>`).join("")}</nav>`);
  define("lrdl-anchor", (a) => `<a class="anchor" id="${esc(attr(a, "id"))}" href="#${esc(attr(a, "id"))}" aria-label="Link to this section">${esc(attr(a, "text", "#"))}</a>`);
  define("lrdl-article", (a, kids) => `<article class="article"><h2 class="h2">${esc(attr(a, "title"))}</h2>`
    + `${attr(a, "author") || attr(a, "date") ? `<lrdl-byline name="${esc(attr(a, "author"))}" note="${esc(attr(a, "date"))}${attr(a, "read") ? " · " + esc(attr(a, "read")) : ""}"></lrdl-byline>` : ""}`
    + `<div class="prose">${kids}</div></article>`);

  // ── lists, media, integrations ──────────────────────────────────────
  define("lrdl-integration", (a) => `<div class="integration"${attr(a, "state") ? ` data-state="${esc(attr(a, "state"))}"` : ""}>`
    + `<span class="int-ico" aria-hidden="true">${esc(attr(a, "icon", "◆"))}</span><span class="int-text"><b>${esc(attr(a, "title") || attr(a, "service"))}</b>${attr(a, "detail") ? `<small>${esc(attr(a, "detail"))}</small>` : ""}</span>`
    + `${attr(a, "value") ? `<span class="int-val">${esc(attr(a, "value"))}</span>` : ""}${attr(a, "href") ? `<a class="int-link" href="${esc(attr(a, "href"))}">Open</a>` : ""}</div>`);
  define("lrdl-activity", (a) => `<ol class="activity">${pairs(attr(a, "items")).map((r) => `<li${r[2] === "now" ? ' class="is-now"' : ""}><span>${esc(r[0])}</span><time>${esc(r[1] || "")}</time></li>`).join("")}</ol>`);
  define("lrdl-events", (a) => `<div>${pairs(attr(a, "items")).map((r) => `<lrdl-event day="${esc(r[0])}" title="${esc(r[1])}" month="${esc(r[2] || "")}"></lrdl-event>`).join("")}</div>`);
  define("lrdl-postlist", (a) => `<div class="grid">${pairs(attr(a, "items")).map((r) => `<lrdl-post title="${esc(r[0])}" text="${esc(r[1] || "")}" date="${esc(r[2] || "")}"></lrdl-post>`).join("")}</div>`);
  define("lrdl-step", () => null);
  define("lrdl-titem", () => null);
  define("lrdl-gitem", (a) => {
    const src = attr(a, "img") || attr(a, "src"), vid = attr(a, "video"), aud = attr(a, "audio");
    const body = vid ? `<video class="gitem-media" controls playsinline preload="metadata"${attr(a, "poster") ? ` poster="${esc(attr(a, "poster"))}"` : ""} src="${esc(vid)}"></video>`
      : aud ? `<audio class="gitem-media" controls preload="metadata" src="${esc(aud)}"></audio>`
      : `<span class="gitem-frame"${src ? ` style="background-image:url('${esc(src)}')"` : ""} aria-hidden="true"></span>`;
    return `<figure class="gitem"${attr(a, "ratio") ? ` style="--ar:${esc(attr(a, "ratio"))}"` : ""}>${body}`
      + `${attr(a, "label") ? `<figcaption>${esc(attr(a, "label"))}${attr(a, "meta") ? ` · ${esc(attr(a, "meta"))}` : ""}</figcaption>` : ""}</figure>`;
  });
  define("lrdl-gallery", (a, kids) => `<div class="gallery">${kids}</div>`);
  define("lrdl-masonry", (a, kids) => `<div class="masonry" style="--cols:${Number(attr(a, "cols")) || 3}">${kids}</div>`);
  define("lrdl-image", (a) => `<figure class="image"${attr(a, "ratio") ? ` style="--ar:${esc(attr(a, "ratio"))}"` : ""}>`
    + `${attr(a, "src") ? `<img src="${esc(attr(a, "src"))}" alt="${esc(attr(a, "alt"))}" loading="lazy">` : `<span class="image-frame" aria-hidden="true"></span>`}`
    + `${attr(a, "caption") ? `<figcaption>${esc(attr(a, "caption"))}</figcaption>` : ""}</figure>`);
  define("lrdl-icon", (a) => {
    const path = attr(a, "path"), label = attr(a, "label");
    if (path) return `<svg class="icon" viewBox="0 0 24 24" role="img" aria-label="${esc(label)}" style="--size:${esc(attr(a, "size", "22px"))}"><path d="${esc(path)}"/></svg>`;
    return `<span class="icon glyph" aria-hidden="true" style="--size:${esc(attr(a, "size", "22px"))}">${esc(attr(a, "name", "✦"))}</span>`;
  });
  define("lrdl-reveal", (a, kids) => `<div class="reveal">${kids}</div>`);
  define("lrdl-theme", (a, kids) => `<div data-theme="${esc(attr(a, "name", "dark"))}">${kids}</div>`);
  define("lrdl-palette", (a, kids) => `<div data-palette="${esc(attr(a, "name"))}">${kids}</div>`);
  define("lrdl-colors", (a) => `<div class="colors">${pairs(attr(a, "items")).map((r) => `<div class="color"><i style="--c:${esc(r[0])}"></i><b>${esc(r[1] || r[0])}</b><span>${esc(r[0])}</span></div>`).join("")}</div>`);

  // ── the last v5 family names: cards, lists, links, plurals ──────────
  define("lrdl-button", (a) => {
    const kind = attr(a, "kind");
    const cls = ["btn", kind === "ghost" && "ghost", kind === "sun" && "sun", attr(a, "size") === "sm" && "sm", attr(a, "size") === "lg" && "lg"].filter(Boolean).join(" ");
    const label = esc(attr(a, "text") || attr(a, "label"));
    const href = attr(a, "href");
    return href ? `<a class="${cls}" href="${esc(href)}">${label}</a>` : `<button class="${cls}" type="button">${label}</button>`;
  });
  define("lrdl-buttons", (a) => `<div class="cluster">${pairs(attr(a, "items")).map((r) => {
    const kind = r[1] || "";
    return `<button class="btn${kind === "ghost" ? " ghost" : kind === "sun" ? " sun" : ""}" type="button">${esc(r[0])}</button>`;
  }).join("")}</div>`);
  define("lrdl-card", (a, kids) => `<article class="card">${attr(a, "title") ? `<h3 class="panel-title">${esc(attr(a, "title"))}</h3>` : ""}${attr(a, "text") ? `<p>${esc(attr(a, "text"))}</p>` : ""}${kids}</article>`);
  define("lrdl-cards", (a) => `<div class="grid">${pairs(attr(a, "items")).map((r) => `<lrdl-card title="${esc(r[0])}" text="${esc(r[1] || "")}"></lrdl-card>`).join("")}</div>`);
  define("lrdl-sticker", (a) => `<article class="sticker"><span class="num" aria-hidden="true">${esc(attr(a, "num"))}</span>`
    + `${attr(a, "title") ? `<h3 class="h3">${esc(attr(a, "title"))}</h3>` : ""}${attr(a, "text") || attr(a, "body") ? `<p>${esc(attr(a, "text") || attr(a, "body"))}</p>` : ""}`
    + `${attr(a, "href") ? `<a class="pill" href="${esc(attr(a, "href"))}">${esc(attr(a, "link", "Open"))}</a>` : ""}</article>`);
  define("lrdl-tags", (a) => `<div class="cluster">${pairs(attr(a, "items")).map((r) => `<lrdl-tag text="${esc(r[0])}"${r[1] ? ` tone="${esc(r[1])}"` : ""}></lrdl-tag>`).join("")}</div>`);
  define("lrdl-link", (a) => `<a class="text-link" href="${esc(attr(a, "href", "#"))}">${esc(attr(a, "text") || attr(a, "label"))}</a>`);
  define("lrdl-links", (a) => `<div class="cluster">${pairs(attr(a, "items")).map((r) => `<a class="pill" href="${esc(r[1] || "#")}">${esc(r[0])}</a>`).join("")}</div>`);
  define("lrdl-list", (a) => {
    const tag = has(a, "ordered") ? "ol" : "ul";
    return `<${tag} class="list">${many(attr(a, "items")).map((x) => `<li>${esc(x)}</li>`).join("")}</${tag}>`;
  });
  define("lrdl-loader", (a) => `<span class="loader" role="status"><span class="loader-ring" aria-hidden="true"></span>${esc(attr(a, "text", "Loading…"))}</span>`);
  define("lrdl-eq", (a) => `<span class="eq" role="img" aria-label="${esc(attr(a, "label", "Level"))}" style="--bars:${Number(attr(a, "bars")) || 7}">`
    + Array.from({ length: Number(attr(a, "bars")) || 7 }, () => `<i></i>`).join("") + `</span>`);
  define("lrdl-glow", () => `<div class="glow" aria-hidden="true"></div>`);
  define("lrdl-features", (a) => `<div class="grid">${pairs(attr(a, "items")).map((r) => `<div class="feature"><b class="h3">${esc(r[0])}</b><p>${esc(r[1] || "")}</p></div>`).join("")}</div>`);
  define("lrdl-cta", (a, kids) => `<section class="cta"><div><b class="h2">${esc(attr(a, "title"))}</b>${attr(a, "text") ? `<p class="lead">${esc(attr(a, "text"))}</p>` : ""}</div>${a.innerHTML.trim() ? `<div class="cluster">${kids}</div>` : ""}</section>`);
  define("lrdl-print", (a) => `<button class="btn ghost" type="button" data-print>${esc(attr(a, "text", "Print"))}</button>`);
  define("lrdl-share", (a) => `<button class="btn ghost" type="button" data-share data-title="${esc(attr(a, "title", ""))}" data-url="${esc(attr(a, "url", ""))}">${esc(attr(a, "text", "Share"))}</button>`);
  define("lrdl-confetti", (a) => `<button class="btn sun" type="button" data-confetti>${esc(attr(a, "text", "Celebrate"))}</button>`);
  define("lrdl-biganswer", (a, kids) => `<div class="biganswer"><span class="ba-word" aria-hidden="true">${esc(attr(a, "text", "NO."))}</span>`
    + `<p class="ba-body">${a.innerHTML.trim() ? kids : esc(attr(a, "body"))}</p></div>`);
  define("lrdl-tabpanel", () => null);

  // ── new in v6: a theme switch, a speaker, a tilt card, typed text ────
  define("lrdl-themeswitch", (a) => `<button class="btn ghost themeswitch" type="button" data-theme-switch aria-pressed="false" aria-label="${esc(attr(a, "label", "Toggle dark mode"))}">`
    + `<span class="ts-ico" aria-hidden="true"><span class="ts-sun">☀</span><span class="ts-moon">☾</span></span>${esc(attr(a, "text", "Theme"))}</button>`);
  define("lrdl-speak", (a) => `<button class="btn ghost speak" type="button" data-speak="${esc(attr(a, "text"))}">`
    + `<span aria-hidden="true">♪</span>${esc(attr(a, "label", "Listen"))}</button>`);
  define("lrdl-tilt", (a, kids) => `<div class="tilt${attr(a, "tone") ? " " + esc(attr(a, "tone")) : ""}" data-tilt style="--max:${Number(attr(a, "max")) || 10}">`
    + `${a.innerHTML.trim() ? kids : (attr(a, "text") ? `<p>${esc(attr(a, "text"))}</p>` : "")}</div>`);
  define("lrdl-typing", (a) => `<span class="typing" data-typing="${esc(attr(a, "text"))}" data-speed="${esc(attr(a, "speed", "normal"))}"${has(a, "loop") ? " data-loop" : ""}>`
    + `<span class="sr-only">${esc(attr(a, "text"))}</span>`
    + `<span aria-hidden="true" data-typed></span><i class="caret" aria-hidden="true"></i></span>`);
  define("lrdl-splitbutton", (a) => {
    const id = attr(a, "id") || "v6-split-" + Math.random().toString(36).slice(2, 7);
    return `<span class="splitbtn">`
      + `<a class="btn split-main" href="${esc(attr(a, "href", "#"))}">${esc(attr(a, "text", "Action"))}</a>`
      + `<button class="btn split-toggle" type="button" popovertarget="${id}" aria-haspopup="menu" aria-label="${esc(attr(a, "label", "More options"))}">&#9662;</button>`
      + `<div class="menu split-menu" id="${id}" popover role="menu" aria-label="${esc(attr(a, "label", "More options"))}">`
      + pairs(attr(a, "items")).map((r) => `<a href="${esc(r[1] || "#")}" role="menuitem">${esc(r[0])}</a>`).join("")
      + `</div></span>`;
  });
  define("lrdl-contextmenu", (a, kids) => {
    const id = attr(a, "id") || "v6-ctx-" + Math.random().toString(36).slice(2, 7);
    return `<div class="ctx-zone" data-ctxmenu tabindex="0" role="group" aria-label="${esc(attr(a, "label", "Actions"))}">`
      + `${a.innerHTML.trim() ? kids : (attr(a, "text") ? `<p>${esc(attr(a, "text"))}</p>` : "")}`
      + `<div class="menu ctxmenu" id="${id}" popover role="menu" aria-label="${esc(attr(a, "label", "Actions"))}">`
      + pairs(attr(a, "items")).map((r) => `<a href="${esc(r[1] || "#")}" role="menuitem">${esc(r[0])}</a>`).join("")
      + `</div></div>`;
  });
  define("lrdl-zoom", (a) => `<figure class="zoom" data-zoom style="--ar:${esc(attr(a, "ratio", "4 / 3"))};--zoom:${Number(attr(a, "scale")) || 2}">`
    + `<div class="zoom-stage" tabindex="0" role="img" aria-label="${esc(attr(a, "alt", "Zoomable image"))}">`
    + `<img src="${esc(attr(a, "src"))}" alt="" loading="lazy">`
    + `<span class="zoom-lens" aria-hidden="true" style="background-image:url('${esc(attr(a, "src"))}')"></span></div>`
    + `${attr(a, "caption") ? `<figcaption>${esc(attr(a, "caption"))}</figcaption>` : ""}</figure>`);
  define("lrdl-editor", (a, kids) => {
    const cmds = [["bold", "Bold", "<b>B</b>"], ["italic", "Italic", "<i>I</i>"], ["underline", "Underline", "<u>U</u>"],
      ["insertUnorderedList", "Bullet list", "•"], ["link", "Link", "↗"], ["undo", "Undo", "↺"], ["redo", "Redo", "↻"]];
    return `<div class="editor" data-editor>`
      + `<div class="ed-toolbar" role="toolbar" aria-label="${esc(attr(a, "label", "Formatting"))}">`
      + cmds.map(([c, l, glyph]) => `<button type="button" class="ed-btn" data-ed="${c}" aria-pressed="false" aria-label="${l}" title="${l}">${glyph}</button>`).join("")
      + `<span class="ed-linkbar" hidden data-ed-linkbar>`
      + `<input class="ed-linkinput" type="url" placeholder="https://…" aria-label="Link address" data-ed-linkinput>`
      + `<button type="button" class="ed-btn" data-ed-link-apply aria-label="Add the link">✓</button>`
      + `<button type="button" class="ed-btn" data-ed-link-cancel aria-label="Cancel the link">×</button></span>`
      + `</div>`
      + `<div class="ed-body" contenteditable="true" role="textbox" aria-multiline="true" aria-label="${esc(attr(a, "label", "Editor"))}" data-ed-body>`
      + `${a.innerHTML.trim() ? kids : (attr(a, "text") ? `<p>${esc(attr(a, "text"))}</p>` : "<p>Start writing…</p>")}</div>`
      + `<input type="hidden" name="${esc(attr(a, "name", "body"))}" data-ed-value>`
      + `</div>`;
  });
  define("lrdl-tagsinput", (a) => {
    const vals = many(attr(a, "value"));
    const chip = (v) => `<span class="tag ti-tag">${esc(v)}<button type="button" data-ti-remove aria-label="Remove ${esc(v)}">×</button></span>`;
    return `<div class="tagsinput" data-tagsinput>`
      + `<label class="field"><span>${esc(attr(a, "label", "Tags"))}</span>`
      + `<span class="ti-box"><span class="ti-tags" data-ti-tags>${vals.map(chip).join("")}</span>`
      + `<input class="ti-input" type="text" aria-label="${esc(attr(a, "label", "Tags"))}" data-ti-input></span></label>`
      + `<input type="hidden" name="${esc(attr(a, "name", "tags"))}" data-ti-value value="${esc(vals.join(";"))}"></div>`;
  });
  define("lrdl-inlineedit", (a) => {
    const v = attr(a, "value", "");
    return `<div class="inlineedit" data-inlineedit>`
      + `<button class="ie-view" type="button" data-ie-view aria-label="${esc(attr(a, "label", "Edit"))}: ${esc(v)}">${esc(v)}</button>`
      + `<input class="input ie-edit" type="text" aria-label="${esc(attr(a, "label", "Edit"))}" value="${esc(v)}" data-ie-edit hidden>`
      + `<input type="hidden" name="${esc(attr(a, "name", "value"))}" data-ie-value value="${esc(v)}"></div>`;
  });
  define("lrdl-tour", (a) => {
    const id = attr(a, "id") || "v6-tour-" + Math.random().toString(36).slice(2, 7);
    return `<button class="btn" type="button" data-tour-open="${id}">${esc(attr(a, "text", "Take the tour"))}</button>`
      + `<dialog class="dialog tour" id="${id}" aria-label="${esc(attr(a, "label", "Tour"))}" data-tour data-steps="${esc(JSON.stringify(pairs(attr(a, "steps"))))}">`
      + `<div class="tour-head"><span class="tour-count" data-tour-count></span>`
      + `<button class="modal-x" type="button" data-close-drawer aria-label="Close">&times;</button></div>`
      + `<h3 class="h3" data-tour-title></h3><p class="tour-text" data-tour-text></p>`
      + `<div class="cluster tour-actions"><button class="btn ghost" type="button" data-tour-prev>Back</button>`
      + `<button class="btn" type="button" data-tour-next>Next</button></div></dialog>`;
  });
  define("lrdl-range", (a) => {
    const min = Number(attr(a, "min")) || 0, max = Number(attr(a, "max")) || 100;
    const step = Number(attr(a, "step")) || 1;
    const from = Math.max(min, Math.min(max, Number(attr(a, "from")) || min));
    const to = Math.max(from, Math.min(max, Number(attr(a, "to")) || max));
    const label = attr(a, "label", "Range");
    return `<div class="range" data-range>`
      + `<div class="range-head"><span>${esc(label)}</span><b data-range-out>${from} – ${to}</b></div>`
      + `<div class="range-track"><span class="range-fill" data-range-fill></span>`
      + `<input class="range-in" type="range" min="${min}" max="${max}" step="${step}" value="${from}" aria-label="${esc(label)} minimum" data-range-a>`
      + `<input class="range-in" type="range" min="${min}" max="${max}" step="${step}" value="${to}" aria-label="${esc(label)} maximum" data-range-b>`
      + `</div></div>`;
  });
  define("lrdl-contrast", (a) => {
    const fg = attr(a, "fg", "#15130f"), bg = attr(a, "bg", "#fbf6ec");
    return `<div class="contrast" data-contrast>`
      + `<div class="ct-preview" data-ct-preview style="--fg:${esc(fg)};--bg:${esc(bg)}"><b>Aa</b><span>Large text</span><small>Small text 14px</small></div>`
      + `<div class="ct-controls">`
      + `<label class="field"><span>Text</span><span class="cp-row"><input class="cp-swatch" type="color" value="${esc(fg)}" data-ct-fg aria-label="Text colour"><input class="input cp-text" type="text" value="${esc(fg)}" aria-label="Text colour hex" data-ct-fg-text></span></label>`
      + `<label class="field"><span>Background</span><span class="cp-row"><input class="cp-swatch" type="color" value="${esc(bg)}" data-ct-bg aria-label="Background colour"><input class="input cp-text" type="text" value="${esc(bg)}" aria-label="Background colour hex" data-ct-bg-text></span></label>`
      + `</div>`
      + `<div class="ct-result" aria-live="polite"><b data-ct-ratio>–</b>`
      + `<span class="ct-badge" data-ct-aa>AA</span><span class="ct-badge" data-ct-aaa>AAA</span><span class="ct-badge" data-ct-aal>AA large</span></div>`
      + `</div>`;
  });
  define("lrdl-waveform", (a) => {
    const n = Math.max(8, Math.min(160, Number(attr(a, "bars")) || 48));
    const prog = Math.max(0, Math.min(100, Number(attr(a, "progress")) || 0));
    let seed = Number(attr(a, "seed")) || 7;
    const rnd = () => { seed = (seed * 1664525 + 1013904223) % 4294967296; return seed / 4294967296; };
    return `<div class="waveform" role="img" aria-label="${esc(attr(a, "label", "Audio waveform"))}${prog ? `, ${prog}% played` : ""}">`
      + Array.from({ length: n }, (_, i2) => {
        const h = 18 + Math.pow(rnd(), 1.4) * 82;
        const on = (i2 + 1) / n * 100 <= prog;
        return `<i style="--h:${h.toFixed(1)}%"${on ? ' class="is-on"' : ""}></i>`;
      }).join("")
      + `</div>`;
  });
  define("lrdl-gantt", (a) => {
    const rows = pairs(attr(a, "items")).map((r) => [r[0], Math.max(0, Math.min(100, Number(r[1]) || 0)), Math.max(1, Number(r[2]) || 10)]);
    const today = attr(a, "today") !== undefined ? Math.max(0, Math.min(100, Number(attr(a, "today")))) : null;
    return `<table class="gantt" style="--today:${today === null ? "-4px" : today + "%"}">`
      + `<caption>${esc(attr(a, "label", "Timeline"))}${attr(a, "range") ? ` · ${esc(attr(a, "range"))}` : ""}</caption>`
      + `<tbody>${rows.map(([l, st, sp]) => `<tr><th scope="row">${esc(l)}</th>`
        + `<td><span class="gt-track"><i class="gt-bar" style="--s:${st}%;--w:${Math.min(100 - st, sp).toFixed(1)}%">`
        + `<span class="sr-only">${st}% to ${Math.min(100, st + sp).toFixed(0)}%</span></i></span></td></tr>`).join("")}</tbody></table>`;
  });
  define("lrdl-funnel", (a) => {
    const rows = pairs(attr(a, "items")).map((r) => [r[0], Number(r[1]) || 0]);
    const top = Math.max(1, ...rows.map((r) => r[1]));
    return `<div class="funnel" role="img" aria-label="${esc(attr(a, "label", "Funnel"))}: ${esc(rows.map((r) => r[0] + " " + r[1]).join(", "))}">`
      + rows.map(([label, n], i2) => `<div class="fn-row" style="--v:${(n / top * 100).toFixed(1)}%;--i:${i2}">`
        + `<span class="fn-label">${esc(label)}</span><span class="fn-bar"><i></i></span><b class="fn-n">${n}</b></div>`).join("")
      + `</div>`;
  });
  define("lrdl-quadrant", (a) => {
    const clamp = (v) => Math.max(0, Math.min(100, Number(v) || 0));
    const pts = pairs(attr(a, "items"));
    return `<figure class="quadrant">`
      + `<div class="quad-grid" role="img" aria-label="${esc(attr(a, "label", "Quadrant"))}: ${esc(pts.map((r) => r[0]).join(", "))}">`
      + `<span class="quad-ax quad-x">${esc(attr(a, "x", ""))}</span><span class="quad-ax quad-y">${esc(attr(a, "y", ""))}</span>`
      + `<span class="quad-q q1">${esc(attr(a, "q1", ""))}</span><span class="quad-q q2">${esc(attr(a, "q2", ""))}</span>`
      + `<span class="quad-q q3">${esc(attr(a, "q3", ""))}</span><span class="quad-q q4">${esc(attr(a, "q4", ""))}</span>`
      + pts.map((r) => `<span class="quad-dot${clamp(r[1]) > 60 ? " is-right" : ""}" style="--x:${clamp(r[1])}%;--y:${clamp(r[2])}%"><b>${esc(r[0])}</b></span>`).join("")
      + `</div>${attr(a, "caption") ? `<figcaption>${esc(attr(a, "caption"))}</figcaption>` : ""}</figure>`;
  });
  define("lrdl-timer", (a) => `<div class="timer" data-timer>`
    + `<output class="timer-display" data-timer-out>00:00.0</output>`
    + `<div class="cluster">`
    + `<button class="btn" type="button" data-timer-start>${esc(attr(a, "start", "Start"))}</button>`
    + `<button class="btn ghost" type="button" data-timer-lap>${esc(attr(a, "lap", "Lap"))}</button>`
    + `<button class="btn ghost" type="button" data-timer-reset>${esc(attr(a, "reset", "Reset"))}</button>`
    + `</div><ol class="timer-laps" data-timer-laps aria-label="Laps"></ol></div>`);
  define("lrdl-mask", (a) => {
    const mask = attr(a, "mask", "###-###");
    return `<label class="field"><span>${esc(attr(a, "label", "Value"))}</span>`
      + `<input class="input" type="text" inputmode="numeric" data-mask="${esc(mask)}" name="${esc(attr(a, "name", ""))}" placeholder="${esc(attr(a, "placeholder", mask.replace(/#/g, "0")))}">`
      + `</label>`;
  });
  define("lrdl-kanban", (a) => {
    const cols = many(attr(a, "columns"));
    return `<div class="kanban" data-kanban>`
      + cols.map((c, ci) => `<section class="kb-col" aria-label="${esc(c)}">`
        + `<header class="kb-head"><b>${esc(c)}</b><span class="kb-count" data-count>0</span></header>`
        + `<div class="kb-list" data-col="${ci}">`
        + pairs(attr(a, "items")).filter((r) => Number(r[1]) === ci + 1 || r[1] === c).map((r) => `<article class="kb-card" tabindex="0" data-card>`
          + `<span class="kb-title">${esc(r[0])}</span>`
          + `<span class="kb-move"><button type="button" data-mv="-1" aria-label="Move ${esc(r[0])} left">‹</button>`
          + `<button type="button" data-mv="1" aria-label="Move ${esc(r[0])} right">›</button></span></article>`).join("")
        + `</div></section>`).join("")
      + `</div>`;
  });
  define("lrdl-calendar", (a) => {
    const month = /^\d{4}-\d{2}$/.test(attr(a, "month")) ? attr(a, "month") : new Date().toISOString().slice(0, 7);
    return `<div class="calendar" data-calendar data-month="${esc(month)}" data-value="${esc(attr(a, "value"))}">`
      + `<div class="cal-head"><button class="cal-nav" type="button" data-cal-prev aria-label="Previous month">&#8249;</button>`
      + `<b class="cal-title" aria-live="polite"></b>`
      + `<button class="cal-nav" type="button" data-cal-next aria-label="Next month">&#8250;</button></div>`
      + `<table class="cal-grid" role="grid" aria-label="${esc(attr(a, "label", "Calendar"))}"><thead><tr>`
      + ["Mo", "Tu", "We", "Th", "Fr", "Sa", "Su"].map((d) => `<th scope="col"><span aria-hidden="true">${d}</span><span class="sr-only">${d === "Mo" ? "Monday" : d === "Tu" ? "Tuesday" : d === "We" ? "Wednesday" : d === "Th" ? "Thursday" : d === "Fr" ? "Friday" : d === "Sa" ? "Saturday" : "Sunday"}</span></th>`).join("")
      + `</tr></thead><tbody data-cal-body></tbody></table>`
      + `<input type="hidden" name="${esc(attr(a, "name", "date"))}" data-cal-value value="${esc(attr(a, "value"))}"></div>`;
  });
  define("lrdl-autocomplete", (a) => {
    const id = attr(a, "id") || "v6-ac-" + Math.random().toString(36).slice(2, 7);
    return `<div class="autocomplete" data-autocomplete>`
      + `<label class="field" for="${id}"><span>${esc(attr(a, "label", "Search"))}</span>`
      + `<input class="input ac-input" id="${id}" type="text" role="combobox" aria-expanded="false" aria-controls="${id}-list" aria-autocomplete="list" autocomplete="off" placeholder="${esc(attr(a, "placeholder", "Type to filter…"))}"${attr(a, "name") ? ` name="${esc(attr(a, "name"))}"` : ""}>`
      + `</label>`
      + `<ul class="ac-list" id="${id}-list" role="listbox" aria-label="${esc(attr(a, "label", "Options"))}" hidden>`
      + many(attr(a, "items")).map((x) => `<li role="option" tabindex="-1" aria-selected="false">${esc(x)}</li>`).join("")
      + `</ul></div>`;
  });
  define("lrdl-parallax", (a) => `<div class="parallax" data-parallax style="--depth:${Number(attr(a, "depth")) || 14}">`
    + `<span class="pl-layer pl-back"${attr(a, "img") ? ` style="background-image:url('${esc(attr(a, "img"))}')"` : ""} aria-hidden="true"></span>`
    + `<span class="pl-layer pl-mid" aria-hidden="true"></span>`
    + `<span class="pl-layer pl-front"><b>${esc(attr(a, "title", "Parallax"))}</b>${attr(a, "text") ? `<span>${esc(attr(a, "text"))}</span>` : ""}</span></div>`);
  define("lrdl-resizer", (a) => {
    const p = pairs(attr(a, "items"));
    const x = p[0] || ["Left", ""], y = p[1] || ["Right", ""];
    const split = Math.max(10, Math.min(90, Number(attr(a, "ratio")) || 40));
    return `<div class="resizer" data-resizer style="--split:${split}%">`
      + `<div class="rs-pane rs-a"><b>${esc(x[0])}</b>${x[1] ? `<span>${esc(x[1])}</span>` : ""}</div>`
      + `<button class="rs-handle" type="button" role="separator" aria-orientation="vertical" aria-label="${esc(attr(a, "label", "Resize"))}" aria-valuemin="10" aria-valuemax="90" aria-valuenow="${split}" data-rs-handle></button>`
      + `<div class="rs-pane rs-b"><b>${esc(y[0])}</b>${y[1] ? `<span>${esc(y[1])}</span>` : ""}</div></div>`;
  });
  define("lrdl-colorpick", (a) => {
    const id = attr(a, "id") || "v6-cp-" + Math.random().toString(36).slice(2, 7);
    const val = attr(a, "value", "#e2552b");
    const label = attr(a, "label", "Colour");
    return `<div class="colorpick" data-colorpick>`
      + `<label class="field" for="${esc(id)}"><span>${esc(label)}</span>`
      + `<span class="cp-row"><input class="cp-swatch" type="color" id="${esc(id)}" value="${esc(val)}">`
      + `<input class="input cp-text" type="text" value="${esc(val)}" aria-label="${esc(label)} hex"></span></label>`
      + `<input type="hidden" name="${esc(attr(a, "name", "colour"))}" data-cp-value value="${esc(val)}"></div>`;
  });
  define("lrdl-strength", (a) => `<div class="strength" data-strength data-target="${esc(attr(a, "target") || attr(a, "for"))}">`
    + `<div class="strength-head"><span>${esc(attr(a, "label", "Strength"))}</span><b data-strength-word>–</b></div>`
    + `<div class="strength-track" aria-hidden="true"><i data-strength-fill></i></div></div>`);
  define("lrdl-spotlight", (a, kids) => `<div class="spotlight" data-spotlight style="--tone:var(--${esc(attr(a, "tone", "sun"))})">`
    + `${a.innerHTML.trim() ? kids : (attr(a, "text") ? `<p>${esc(attr(a, "text"))}</p>` : "")}</div>`);
  define("lrdl-magnetic", (a, kids) => `<span class="magnetic" data-magnetic data-pull="${Number(attr(a, "pull")) || 0.25}">`
    + `${a.innerHTML.trim() ? kids : (attr(a, "text") ? `<button class="btn" type="button">${esc(attr(a, "text"))}</button>` : "")}</span>`);
  define("lrdl-scramble", (a) => `<span class="scramble" data-scramble="${esc(attr(a, "text"))}" data-speed="${esc(attr(a, "speed", "normal"))}">`
    + `<span class="sr-only">${esc(attr(a, "text"))}</span>`
    + `<span aria-hidden="true" data-scramble-out>${esc(attr(a, "text"))}</span></span>`);
  define("lrdl-draglist", (a) => `<ol class="draglist" data-draglist aria-label="${esc(attr(a, "label", "Reorderable list"))}">`
    + many(attr(a, "items")).map((x, i) => `<li class="dl-item">`
      + `<span class="dl-grip" aria-hidden="true">⠿</span><span class="dl-text">${esc(x)}</span>`
      + `<span class="dl-btns"><button class="dl-up" type="button" aria-label="Move up"${i === 0 ? " disabled" : ""}>↑</button>`
      + `<button class="dl-down" type="button" aria-label="Move down">↓</button></span></li>`).join("")
    + `</ol>`);
  define("lrdl-signature", (a) => `<div class="sig">`
    + `<div class="sig-head"><span>${esc(attr(a, "label", "Sign here"))}</span>`
    + `<button class="btn ghost" type="button" data-sig-clear>${esc(attr(a, "clear", "Clear"))}</button></div>`
    + `<canvas class="sig-canvas" data-sig-canvas tabindex="0" role="img" aria-label="${esc(attr(a, "label", "Signature pad"))}"></canvas>`
    + `<input type="hidden" name="${esc(attr(a, "name", "signature"))}" data-sig-value>`
    + `</div>`);
  define("lrdl-beforeafter", (a) => {
    const label = attr(a, "label", "Before and after");
    return `<figure class="ba" style="--ar:${esc(attr(a, "ratio", "16 / 9"))}">`
      + `<div class="ba-stage" data-ba>`
      + `<img class="ba-img ba-before" src="${esc(attr(a, "before"))}" alt="${esc(attr(a, "beforeAlt", "Before"))}" loading="lazy">`
      + `<img class="ba-img ba-after" src="${esc(attr(a, "after"))}" alt="${esc(attr(a, "afterAlt", "After"))}" loading="lazy">`
      + `<span class="ba-handle" aria-hidden="true"></span>`
      + `<input class="ba-range" type="range" min="0" max="100" value="${Number(attr(a, "value")) || 50}" aria-label="${esc(label)}">`
      + `</div>`
      + `${attr(a, "caption") ? `<figcaption>${esc(attr(a, "caption"))}</figcaption>` : ""}</figure>`;
  });
  define("lrdl-flipcard", (a, kids) => `<button class="flip" type="button" data-flip aria-pressed="false">`
    + `<span class="flip-in">`
    + `<span class="flip-face flip-front">${attr(a, "title") ? `<b>${esc(attr(a, "title"))}</b>` : ""}${attr(a, "text") ? `<span>${esc(attr(a, "text"))}</span>` : ""}</span>`
    + `<span class="flip-face flip-back">${attr(a, "back") ? esc(attr(a, "back")) : (a.innerHTML.trim() ? kids : "")}</span>`
    + `</span></button>`);
  define("lrdl-model", (a) => {
    const srcs = String(attr(a, "src")).split("|").map((x) => x.trim()).filter(Boolean);
    const src = srcs[0] || "";
    return `<figure class="model" data-model data-src="${esc(src)}" data-srcs="${esc(srcs.join("|"))}" style="--ar:${esc(attr(a, "ratio", "4 / 3"))}${attr(a, "height") ? `;--h:${esc(attr(a, "height"))}` : ""}">`
      + `<div class="model-stage" data-model-stage>`
      + `<canvas data-model-canvas tabindex="0" role="img" aria-label="${esc(attr(a, "alt", "3D model"))}"></canvas>`
      + `<p class="model-note" data-model-note>Loading model…</p>`
      + `<div class="model-tools">`
      + `<button class="model-btn" type="button" data-model-zoomout aria-label="Zoom out" title="Zoom out">−</button>`
      + `<button class="model-btn" type="button" data-model-zoomin aria-label="Zoom in" title="Zoom in">+</button>`
      + `<button class="model-btn" type="button" data-model-spin aria-pressed="false" aria-label="Auto-rotate" title="Auto-rotate">↻</button>`
      + `<button class="model-btn" type="button" data-model-iso aria-label="Three-quarter view" title="Three-quarter view">◆</button>`
      + `<button class="model-btn" type="button" data-model-wire aria-pressed="false" aria-label="Wireframe" title="Wireframe">▦</button>`
      + `<button class="model-btn" type="button" data-model-full aria-pressed="false" aria-label="Full screen" title="Full screen">⛶</button>`
      + `${src ? `<a class="model-btn" href="${esc(src)}" download aria-label="Download the model file" title="Download STL">↓</a>` : ""}`
      + `</div>`
      + (srcs.length > 1
        ? `<div class="model-pager"><button class="model-btn" type="button" data-model-prev aria-label="Previous model">&#8249;</button>`
          + `<span class="model-count" data-model-count aria-live="polite">1 / ${srcs.length}</span>`
          + `<button class="model-btn" type="button" data-model-next aria-label="Next model">&#8250;</button></div>`
        : "")
      + `</div>${attr(a, "caption") ? `<figcaption class="model-cap">${esc(attr(a, "caption"))}</figcaption>` : ""}</figure>`;
  });
  define("lrdl-file", (a) => {
    const raw = attr(a, "kind", "other"), src = attr(a, "src"), name = attr(a, "name");
    const k = ["image", "audio", "pdf", "text", "video"].includes(raw) ? raw : "other";
    const stage = k === "image"
      ? `<a class="fv-page is-image" href="${esc(src)}" target="_blank" rel="noopener"><img src="${esc(src)}" alt="${esc(name)}" loading="lazy"></a>`
      : k === "audio"
        ? `<div class="fv-page is-audio"><audio controls preload="metadata" src="${esc(src)}"></audio></div>`
        : k === "video"
          ? `<video class="fv-video" controls playsinline preload="metadata" src="${esc(src)}"></video>`
          : (k === "pdf" || k === "text") && attr(a, "thumb")
            ? `<a class="fv-page" href="${esc(src)}" target="_blank" rel="noopener"><img class="fv-thumb" src="${esc(attr(a, "thumb"))}" alt="${esc(name)} page 1" loading="lazy"><span class="fv-page-chip">Page 1</span></a>`
            : `<div class="fv-page is-blank"><span class="fv-mark" aria-hidden="true">${esc(k === "pdf" ? "PDF" : k === "text" ? "TXT" : "◇")}</span><b>${esc(name)}</b>`
              + `${src ? `<a class="btn" href="${esc(src)}" target="_blank" rel="noopener">Open the file</a>` : ""}</div>`;
    return `<div class="file-viewer is-${k}"><div class="fv-top"><span class="fv-kind">${esc(k)}</span><b class="fv-name">${esc(name)}</b>`
      + `${attr(a, "size") ? `<span class="fv-size">${esc(attr(a, "size"))}</span>` : ""}`
      + `${src ? `<a class="fv-open" href="${esc(src)}" target="_blank" rel="noopener">Open</a>` : ""}</div>`
      + `<div class="fv-stage">${stage}</div>${attr(a, "note") ? `<p class="fv-note">${esc(attr(a, "note"))}</p>` : ""}</div>`;
  });

  let barSubId = 0;
  define("lrdl-bar", (a) => {
    const brand = attr(a, "brand", "");
    const rows = pairs(attr(a, "items"));
    // a row that starts with ">" is a child of the row before it
    const groups = [];
    rows.forEach((r) => {
      if (/^>/.test(r[0]) && groups.length) groups[groups.length - 1].children.push([r[0].replace(/^>\s*/, ""), r[1] || "#"]);
      else groups.push({ label: r[0], href: r[1] || "#", now: r[2] === "now", children: [] });
    });
    const items = groups.map((g) => {
      if (!g.children.length) return `<a href="${esc(g.href)}"${g.now ? ' aria-current="page"' : ""}>${esc(g.label)}</a>`;
      const id = "v6-submenu-" + (++barSubId);
      return `<button class="bar-group" type="button" popovertarget="${id}" aria-haspopup="menu">${esc(g.label)}<span aria-hidden="true">▾</span></button>`
        + `<div class="bar-submenu menu" id="${id}" popover role="menu" aria-label="${esc(g.label)}">`
        + `<a href="${esc(g.href)}" role="menuitem"${g.now ? ' aria-current="page"' : ""}>${esc(g.label)}</a>`
        + g.children.map((c) => `<a href="${esc(c[1])}" role="menuitem">${esc(c[0])}</a>`).join("")
        + `</div>`;
    }).join("");
    return `<nav class="bar" data-v6-dock aria-label="${esc(attr(a, "label", "Site"))}">`
      + `<span class="bar-progress" aria-hidden="true"></span>`
      + `<button class="bar-grip" type="button" data-bar-grip aria-label="Move the bar" title="Drag the bar to another edge">⠿</button>`
      + `<button class="bar-mini" type="button" data-bar-mini-open aria-label="Open the bar">◆</button>`
      + (brand ? `<a class="bar-brand" href="${esc(attr(a, "home", "#top"))}">${esc(brand)}</a>` : "")
      + items
      + (rows.length ? `<button class="bar-more" type="button" data-bar-more aria-expanded="false" aria-label="More links">•••</button>` : "")
      + `<button type="button" data-bar-search aria-label="Search links">⌕</button>`
      + `<button type="button" data-open-drawer aria-label="${esc(attr(a, "drawerLabel", "Menu"))}" aria-haspopup="dialog" aria-expanded="false">${esc(attr(a, "drawerText", "Menu"))}</button>`
      + `<button type="button" data-open-settings aria-label="Settings" aria-haspopup="dialog">&#9881;</button>`
      + `<div class="bar-settings" id="v6-settings" popover aria-label="Settings">`
      + `<b>Look</b><div class="cluster" role="group" aria-label="Look">`
      + ["auto", "light", "dark"].map((n) => `<button class="chip" type="button" data-theme-choice="${n}" aria-pressed="false">${n[0].toUpperCase() + n.slice(1)}</button>`).join("")
      + ["default", "blueprint", "newsprint", "forest"].map((n) => `<button class="chip" type="button" data-palette-choice="${n}">${n}</button>`).join("")
      + `</div>`
      + `<b class="settings-sub">Dock edge</b><div class="cluster" role="group" aria-label="Dock edge">`
      + ["bottom", "top", "left", "right"].map((n) => `<button class="chip" type="button" data-edge-choice="${n}" aria-pressed="false">${n[0].toUpperCase() + n.slice(1)}</button>`).join("")
      + `</div>`
      + `<b class="settings-sub">Behaviour</b><div class="cluster" role="group" aria-label="Behaviour">`
      + `<button class="chip" type="button" data-motion-toggle aria-pressed="false">Motion</button>`
      + `<button class="chip" type="button" data-dock-pin aria-pressed="false">Pin</button>`
      + `<button class="chip" type="button" data-dock-lock aria-pressed="false">Lock</button>`
      + `<button class="chip" type="button" data-dock-reset>Reset</button>`
      + `</div></div>`
      + `</nav>`;
  });
  define("lrdl-drawer", (a, kids) => `<dialog class="drawer" id="${esc(attr(a, "id") || "v6-drawer")}" aria-label="${esc(attr(a, "title", "Menu"))}">`
    + `<div class="drawer-head"><b>${esc(attr(a, "title", "Menu"))}</b>`
    + `<button class="drawer-close" type="button" data-close-drawer aria-label="Close">&times;</button></div>`
    + `${has(a, "search") ? `<input class="drawer-search" type="search" placeholder="${esc(attr(a, "placeholder", "Filter links…"))}" aria-label="${esc(attr(a, "searchLabel", "Filter links"))}" data-drawer-search>` : ""}`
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
    // the trigger says whether its dialog is open
    if (trigger) {
      trigger.setAttribute("aria-expanded", "true");
      d.addEventListener("close", () => trigger.setAttribute("aria-expanded", "false"), { once: true });
    }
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
  // the float's far edge is the screen, not the centred column: measure it
  function syncCarBleed() {
    document.querySelectorAll(".car-wrap").forEach((float) => {
      if (!float.isConnected) return;
      const host = float.closest(".wrap") || float.parentElement;
      if (!host) return;
      const r = host.getBoundingClientRect();
      const vw = document.documentElement.clientWidth;
      float.style.setProperty("--edge-bleed", Math.max(0, float.dataset.side === "left" ? r.left : vw - r.right) + "px");
    });
  }
  let carBleedBound = false;
  function bindCarBleed() {
    if (carBleedBound) return;
    carBleedBound = true;
    addEventListener("resize", syncCarBleed, { passive: true });
  }
  // carousels: arrows move a slide, disabled at the ends
  function wireCarousels(root = document) { root.querySelectorAll("[data-v6-carousel]").forEach((car) => {
    if (car.__car) return; car.__car = true;
    const track = car.querySelector(".car-track");
    const prev = car.querySelector("[data-car-prev]"), next = car.querySelector("[data-car-next]");
    if (!track) return;
    // author nodes (a gitem, a custom block) each become one slide
    [...track.children].forEach((ch) => {
      if (ch.classList.contains("car-slide")) return;
      const wrap = document.createElement("div");
      wrap.className = "car-slide is-node";
      ch.replaceWith(wrap);
      wrap.appendChild(ch);
    });
    // a floating carousel reaches the screen edge on its far side, and the
    // measurement is redone whenever the viewport changes
    bindCarBleed();
    syncCarBleed();
    const step = () => { const sl = track.querySelector(".car-slide"); return sl ? sl.getBoundingClientRect().width + 12 : track.clientWidth * 0.8; };
    const sync = () => {
      if (prev) prev.disabled = track.scrollLeft <= 2;
      if (next) next.disabled = track.scrollLeft >= track.scrollWidth - track.clientWidth - 2;
    };
    if (prev) prev.addEventListener("click", () => track.scrollBy({ left: -step(), behavior: "smooth" }));
    if (next) next.addEventListener("click", () => track.scrollBy({ left: step(), behavior: "smooth" }));
    track.addEventListener("scroll", sync, { passive: true });
    sync();
  }); }
  // data grids: the search narrows, a header sorts
  function wireGrids(root = document) { root.querySelectorAll("[data-v6-dg]").forEach((box) => {
    if (box.__dg) return; box.__dg = true;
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
  }); }
  // tabs: give each set unique ids, then keep one selected
  let tabSet = 0;
  function wireTabs(root = document) {
    root.querySelectorAll("[data-v6-tabs]").forEach((box) => {
      if (box.__tabs) return; box.__tabs = true;
      const base = "v6tabs-" + (tabSet++);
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
    const tbtn = e.target.closest && e.target.closest("[data-theme-choice]");
    if (tbtn) {
      const name = tbtn.getAttribute("data-theme-choice");
      if (name === "auto") delete root.dataset.theme; else root.dataset.theme = name;
      document.querySelectorAll("[data-theme-choice]").forEach((b) => b.setAttribute("aria-pressed", String(b.getAttribute("data-theme-choice") === name)));
      try { localStorage.setItem("v6-theme", name); } catch (_) {}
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
    if (chip && !chip.matches("[data-theme-choice], [data-palette-choice], [data-edge-choice]"))
      chip.setAttribute("aria-pressed", String(chip.getAttribute("aria-pressed") !== "true"));
    const sb = e.target.closest && e.target.closest("[data-bar-search]");
    if (sb) {
      const input = document.querySelector(".drawer .drawer-search");
      const d = input && input.closest("dialog");
      if (d && d.showModal) { d.showModal(); setTimeout(() => input.focus(), 80); }
      else { const btn = document.querySelector("[data-open-drawer]"); if (btn) btn.click(); }
      return;
    }
    const t = e.target.closest && e.target.closest("[data-open-drawer], [data-open-dialog], [data-close-drawer]");
    if (!t) return;
    if (t.hasAttribute("data-open-drawer")) open(t.getAttribute("data-drawer") || "v6-drawer", t);
    else if (t.hasAttribute("data-open-dialog")) open(t.getAttribute("data-open-dialog"), t);
    else { const d = t.closest("dialog"); if (d) d.close(); }
  });

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", () => wireAll(), { once: true });
  else setTimeout(() => wireAll(), 0);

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
  // the vendored pdf.js is the ESM build (renamed .js): import it, never a script tag
  const loadPdf = () => (pdfLib = pdfLib || import("/lrdl/vendor/pdfjs/pdf.min.js"))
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
    + `<div class="pdf-stage" data-pdf-stage tabindex="0" role="region" aria-label="${esc(attr(a, "title", "PDF"))} pages"><canvas data-pdf-canvas role="img" aria-label="${esc(attr(a, "title", "PDF"))}"></canvas>`
    + `<p class="pdf-note" data-pdf-note>Loading PDF…</p></div></figure>`);

  define("lrdl-lottie", (a) => `<div class="lottie" data-lottie data-src="${esc(attr(a, "src"))}" style="--size:${esc(attr(a, "size", "96px"))}" role="img" aria-label="${esc(attr(a, "label", "Animation"))}"></div>`);

  function wireMedia(scope = document) {
    scope.querySelectorAll("[data-pdf]").forEach((root) => {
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
    scope.querySelectorAll("[data-lottie]").forEach((box) => {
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

  // ── 3D models: three.js loaded on first use, STL parsed by hand ───────
  let threeLib = null;
  const loadThree = () => (threeLib = threeLib || import("/lrdl/vendor/three/three.module.js"));
  function parseSTL(buf) {
    const dv = new DataView(buf);
    if (buf.byteLength >= 84) {
      const n = dv.getUint32(80, true);
      if (n > 0 && 84 + n * 50 === buf.byteLength) {
        const pos = new Float32Array(n * 9);
        let o = 84, p = 0;
        for (let i = 0; i < n; i++) {
          o += 12;
          for (let v = 0; v < 3; v++) {
            pos[p++] = dv.getFloat32(o, true); pos[p++] = dv.getFloat32(o + 4, true); pos[p++] = dv.getFloat32(o + 8, true);
            o += 12;
          }
          o += 2;
        }
        return pos;
      }
    }
    const text = new TextDecoder().decode(buf);
    const nums = [];
    const re = /vertex\s+(-?\d*\.?\d+(?:[eE][-+]?\d+)?)\s+(-?\d*\.?\d+(?:[eE][-+]?\d+)?)\s+(-?\d*\.?\d+(?:[eE][-+]?\d+)?)/g;
    let m;
    while ((m = re.exec(text))) nums.push(+m[1], +m[2], +m[3]);
    return new Float32Array(nums);
  }
  function wireModels(scope = document) {
    scope.querySelectorAll("[data-model]").forEach((fig) => {
      if (fig.__m) return;
      fig.__m = true;
      const stage = fig.querySelector("[data-model-stage]");
      const canvas = fig.querySelector("[data-model-canvas]");
      const note = fig.querySelector("[data-model-note]");
      const src = fig.dataset.src;
      if (!stage || !canvas) return;
      if (!src) { if (note) note.textContent = "No model file."; return; }
      Promise.all([loadThree(), fetch(src).then((r) => { if (!r.ok) throw new Error("HTTP " + r.status); return r.arrayBuffer(); })])
        .then(([THREE, buf]) => {
          const pos = parseSTL(buf);
          if (!pos.length) throw new Error("empty STL");
          const geo = new THREE.BufferGeometry();
          geo.setAttribute("position", new THREE.BufferAttribute(pos, 3));
          geo.computeVertexNormals();
          geo.center();
          geo.computeBoundingSphere();
          const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true });
          renderer.setPixelRatio(Math.min(2, window.devicePixelRatio || 1));
          const scene = new THREE.Scene();
          const cam = new THREE.PerspectiveCamera(36, 1, 0.01, 1000);
          const dir = new THREE.Vector3(0.55, 0.42, 0.72).normalize();
          const fitCam = (R) => {
            cam.position.copy(dir).multiplyScalar(R * 3.1);
            cam.near = R / 100; cam.far = R * 40;
            cam.updateProjectionMatrix();
            cam.lookAt(0, 0, 0);
          };
          fitCam(geo.boundingSphere.radius || 1);
          scene.add(new THREE.AmbientLight(0xffffff, 1.5));
          const key = new THREE.DirectionalLight(0xffffff, 2.4); key.position.set(3, 5, 4); scene.add(key);
          const rim = new THREE.DirectionalLight(0xffffff, 0.9); rim.position.set(-4, -2, -3); scene.add(rim);
          const read = (v) => getComputedStyle(document.documentElement).getPropertyValue(v).trim() || "#8fe3b1";
          const mat = new THREE.MeshStandardMaterial({ color: new THREE.Color(read("--mint")), roughness: 0.5, metalness: 0.15, flatShading: true });
          const mesh = new THREE.Mesh(geo, mat);
          const group = new THREE.Group();
          group.add(mesh);
          scene.add(group);
          // a model may be several files: the pager swaps the geometry in place
          const srcs = (fig.dataset.srcs || src).split("|").filter(Boolean);
          let at = 0;
          const count = fig.querySelector("[data-model-count]");
          const pager = fig.querySelector(".model-pager");
          const show = (i) => {
            at = (i + srcs.length) % srcs.length;
            return fetch(srcs[at]).then((r) => { if (!r.ok) throw new Error("HTTP " + r.status); return r.arrayBuffer(); }).then((buf) => {
              const pos = parseSTL(buf);
              if (!pos.length) throw new Error("empty STL");
              const g = new THREE.BufferGeometry();
              g.setAttribute("position", new THREE.BufferAttribute(pos, 3));
              g.computeVertexNormals();
              g.center();
              g.computeBoundingSphere();
              mesh.geometry.dispose();
              mesh.geometry = g;
              fitCam(g.boundingSphere.radius || 1);
              if (count) count.textContent = (at + 1) + " / " + srcs.length;
              canvas.setAttribute("aria-label", (fig.querySelector(".model-cap") ? fig.querySelector(".model-cap").textContent : "3D model") + " - " + (at + 1) + " of " + srcs.length);
              draw();
            }).catch(() => { if (note) { note.hidden = false; note.textContent = "This model could not be opened."; } });
          };
          if (pager) {
            const prev = fig.querySelector("[data-model-prev]"), next = fig.querySelector("[data-model-next]");
            if (prev) prev.addEventListener("click", () => show(at - 1));
            if (next) next.addEventListener("click", () => show(at + 1));
          }
          let rx = 0.35, ry = 0.7, spin = false, raf = 0, on = true;
          const draw = () => {
            const w = stage.clientWidth, h = stage.clientHeight;
            if (!w || !h) return;
            renderer.setSize(w, h, false);
            cam.aspect = w / h;
            cam.updateProjectionMatrix();
            group.rotation.set(rx, ry, 0);
            renderer.render(scene, cam);
          };
          const loop = () => { if (!on || !spin) { raf = 0; return; } ry += 0.012; draw(); raf = requestAnimationFrame(loop); };
          const start = () => { if (!raf && spin && on) raf = requestAnimationFrame(loop); };
          if (window.ResizeObserver) new ResizeObserver(draw).observe(stage);
          if ("IntersectionObserver" in window) new IntersectionObserver((es) => es.forEach((e) => { on = e.isIntersecting; if (on) start(); })).observe(stage);
          let drag = null, pinch = 0;
          const live = new Map();
          canvas.addEventListener("pointerdown", (e) => {
            live.set(e.pointerId, [e.clientX, e.clientY]);
            drag = [e.clientX, e.clientY];
            canvas.setPointerCapture(e.pointerId);
          });
          canvas.addEventListener("pointermove", (e) => {
            if (!live.has(e.pointerId)) return;
            live.set(e.pointerId, [e.clientX, e.clientY]);
            if (live.size === 2) {
              const [[x1, y1], [x2, y2]] = [...live.values()];
              const d = Math.hypot(x2 - x1, y2 - y1);
              if (pinch && d > 0) { cam.position.multiplyScalar(pinch / d); draw(); }
              pinch = d;
              return;
            }
            if (!drag) return;
            ry += (e.clientX - drag[0]) * 0.011;
            rx = Math.max(-1.45, Math.min(1.45, rx + (e.clientY - drag[1]) * 0.011));
            drag = [e.clientX, e.clientY];
            draw();
          });
          const stop = (e) => { live.delete(e.pointerId); pinch = 0; drag = null; };
          canvas.addEventListener("pointerup", stop);
          canvas.addEventListener("pointercancel", stop);
          canvas.addEventListener("wheel", (e) => {
            e.preventDefault();
            cam.position.multiplyScalar(e.deltaY > 0 ? 1.08 : 0.92);
            draw();
          }, { passive: false });
          canvas.addEventListener("keydown", (e) => {
            const step = 0.12;
            if (e.key === "ArrowLeft") ry -= step;
            else if (e.key === "ArrowRight") ry += step;
            else if (e.key === "ArrowUp") rx = Math.max(-1.45, rx - step);
            else if (e.key === "ArrowDown") rx = Math.min(1.45, rx + step);
            else return;
            e.preventDefault(); draw();
          });
          const spinBtn = fig.querySelector("[data-model-spin]");
          if (spinBtn) spinBtn.addEventListener("click", () => { spin = !spin; spinBtn.setAttribute("aria-pressed", String(spin)); start(); });
          const isoBtn = fig.querySelector("[data-model-iso]");
          if (isoBtn) isoBtn.addEventListener("click", () => { rx = 0.35; ry = 0.7; draw(); });
          const zoomBy = (f) => { cam.position.multiplyScalar(f); draw(); };
          const zin = fig.querySelector("[data-model-zoomin]");
          if (zin) zin.addEventListener("click", () => zoomBy(0.85));
          const zout = fig.querySelector("[data-model-zoomout]");
          if (zout) zout.addEventListener("click", () => zoomBy(1.18));
          canvas.addEventListener("dblclick", () => zoomBy(0.8));
          const wireBtn = fig.querySelector("[data-model-wire]");
          if (wireBtn) wireBtn.addEventListener("click", () => { mat.wireframe = !mat.wireframe; wireBtn.setAttribute("aria-pressed", String(mat.wireframe)); draw(); });
          const fullBtn = fig.querySelector("[data-model-full]");
          if (fullBtn) fullBtn.addEventListener("click", () => {
            if (document.fullscreenElement) document.exitFullscreen();
            else if (stage.requestFullscreen) stage.requestFullscreen();
          });
          document.addEventListener("fullscreenchange", () => {
            if (fullBtn) fullBtn.setAttribute("aria-pressed", String(document.fullscreenElement === stage));
            setTimeout(draw, 60);
          });
          if (note) note.hidden = true;
          draw();
        })
        .catch((err) => {
          if (note) {
            note.hidden = false;
            note.textContent = /webgl|context/i.test(String(err)) ? "3D is not available in this browser." : "This model could not be opened.";
          }
        });
    });
  }


  // ── marquee: constant speed, no frames while off screen ──────────────
  function wireMarquee(root = document) {
    root.querySelectorAll(".marquee").forEach((m) => {
      if (m.__mq) return;
      m.__mq = true;
      const set = m.querySelector(".mq-set");
      if (!set) return;
      const speed = () => {
        const w = set.scrollWidth;
        const px = m.dataset.speed === "fast" ? 110 : m.dataset.speed === "slow" ? 30 : 62;
        if (w) m.style.setProperty("--mq-dur", Math.max(14, Math.min(80, w / px)).toFixed(1) + "s");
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
  function wireFolds(root = document) {
    root.querySelectorAll("details.fold, details.details-native").forEach((d) => {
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
  function wireBits(root = document) { wireMarquee(root); wireFolds(root); wireFilters(root); wireCmd(root); }
  // one entry point for content that arrives after load
  // menus: a roving focus inside the popover, Escape gives it back
  function wireMenus(root = document) {
    root.querySelectorAll(".menu").forEach((menu) => {
      if (menu.__menu) return; menu.__menu = true;
      const items = () => [...menu.querySelectorAll("a, button")].filter((x) => !x.disabled && x.getClientRects().length);
      menu.addEventListener("toggle", (e) => {
        if (e.newState !== "open") return;
        const first = items()[0];
        if (first) first.focus();
      });
      menu.addEventListener("click", (e) => { if (e.target.closest("a") && menu.hidePopover) menu.hidePopover(); });
      menu.addEventListener("keydown", (e) => {
        const all = items();
        if (!all.length) return;
        const i = all.indexOf(document.activeElement);
        let next = null;
        if (e.key === "ArrowDown") next = all[(i + 1 + all.length) % all.length];
        else if (e.key === "ArrowUp") next = all[(i - 1 + all.length) % all.length];
        else if (e.key === "Home") next = all[0];
        else if (e.key === "End") next = all[all.length - 1];
        else if (e.key === "Escape") {
          if (menu.hidePopover) menu.hidePopover();
          const trigger = menu.id && document.querySelector(`[popovertarget="${menu.id}"]`);
          if (trigger) trigger.focus();
          return;
        }
        if (next) { e.preventDefault(); next.focus(); }
      });
    });
  }
  // new bits: the theme switch, speech, the tilt card, typed text
  function wireNewBits(root = document) {
    wireMenus(root);
    root.querySelectorAll("[data-paletteswitch]").forEach((sw) => {
      if (sw.__ps) return; sw.__ps = true;
      const cur = document.documentElement.dataset.palette || "default";
      sw.querySelectorAll("[data-palette-choice]").forEach((b) => b.setAttribute("aria-pressed", String(b.getAttribute("data-palette-choice") === cur)));
    });
    root.querySelectorAll("[data-drawer-search]").forEach((input) => {
      if (input.__ds) return; input.__ds = true;
      const drawer = input.closest(".drawer");
      const links = () => [...drawer.querySelectorAll("a")];
      input.addEventListener("input", () => {
        const q = input.value.trim().toLowerCase();
        links().forEach((l) => { l.hidden = !!q && !l.textContent.toLowerCase().includes(q); });
      });
    });
    root.querySelectorAll("[data-theme-switch]").forEach((b) => {
      if (b.__ts) return; b.__ts = true;
      const el = document.documentElement;
      const sync = () => b.setAttribute("aria-pressed", String(el.dataset.theme === "dark"));
      sync();
      b.addEventListener("click", () => {
        const dark = el.dataset.theme !== "dark";
        el.dataset.theme = dark ? "dark" : "light";
        try { localStorage.setItem("v6-theme", dark ? "dark" : "light"); } catch (_) {}
        sync();
      });
    });
    root.querySelectorAll("[data-tilt]").forEach((el) => {
      if (el.__tilt) return; el.__tilt = true;
      if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;
      const max = Number(getComputedStyle(el).getPropertyValue("--max")) || 10;
      el.addEventListener("pointermove", (e) => {
        const r = el.getBoundingClientRect();
        const px = (e.clientX - r.left) / r.width - 0.5;
        const py = (e.clientY - r.top) / r.height - 0.5;
        el.style.transform = `perspective(700px) rotateX(${(-py * max).toFixed(2)}deg) rotateY(${(px * max).toFixed(2)}deg)`;
      });
      el.addEventListener("pointerleave", () => { el.style.transform = ""; });
    });
    root.querySelectorAll("[data-ctxmenu]").forEach((zone) => {
      if (zone.__ctx) return; zone.__ctx = true;
      const menu = zone.querySelector(".ctxmenu");
      if (!menu) return;
      const openAt = (x, y) => {
        menu.style.left = Math.max(4, Math.min(innerWidth - 200, x)) + "px";
        menu.style.top = Math.max(4, Math.min(innerHeight - 80, y)) + "px";
        if (menu.showPopover) { try { menu.hidePopover(); } catch (_) {} menu.showPopover(); }
      };
      zone.addEventListener("contextmenu", (e) => { e.preventDefault(); openAt(e.clientX, e.clientY); });
      zone.addEventListener("keydown", (e) => {
        if (e.key === "ContextMenu" || (e.shiftKey && e.key === "F10")) {
          e.preventDefault();
          const r = zone.getBoundingClientRect();
          openAt(r.left + 12, r.top + 12);
        }
      });
      menu.addEventListener("click", (e) => { if (e.target.closest("a") && menu.hidePopover) menu.hidePopover(); });
    });
    root.querySelectorAll("[data-zoom]").forEach((z) => {
      if (z.__zoom) return; z.__zoom = true;
      if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;
      const stage = z.querySelector(".zoom-stage"), lens = z.querySelector(".zoom-lens");
      if (!stage || !lens) return;
      const move = (e) => {
        const r = stage.getBoundingClientRect();
        const x = Math.max(0, Math.min(1, (e.clientX - r.left) / r.width));
        const y = Math.max(0, Math.min(1, (e.clientY - r.top) / r.height));
        lens.style.left = (x * 100).toFixed(1) + "%";
        lens.style.top = (y * 100).toFixed(1) + "%";
        lens.style.backgroundPosition = (x * 100).toFixed(1) + "% " + (y * 100).toFixed(1) + "%";
      };
      stage.addEventListener("pointerenter", (e) => { lens.classList.add("is-on"); move(e); });
      stage.addEventListener("pointermove", move);
      stage.addEventListener("pointerleave", () => lens.classList.remove("is-on"));
    });
    root.querySelectorAll("[data-editor]").forEach((ed) => {
      if (ed.__ed) return; ed.__ed = true;
      const body = ed.querySelector("[data-ed-body]"), val = ed.querySelector("[data-ed-value]");
      const sync = () => { if (val) val.value = body.innerHTML; };
      const states = () => {
        ["bold", "italic", "underline", "insertUnorderedList"].forEach((c) => {
          const b = ed.querySelector(`[data-ed="${c}"]`);
          if (!b) return;
          let on = false;
          try { on = document.queryCommandState(c); } catch (_) {}
          b.setAttribute("aria-pressed", String(on));
        });
      };
      body.addEventListener("input", () => { sync(); states(); });
      // the link field: the selection is stashed while the field has focus
      const linkbar = ed.querySelector("[data-ed-linkbar]");
      const linkinput = ed.querySelector("[data-ed-linkinput]");
      let saved = null;
      const stash = () => {
        const sel = getSelection();
        saved = sel && sel.rangeCount ? sel.getRangeAt(0).cloneRange() : null;
      };
      const restore = () => {
        if (!saved) return;
        const sel = getSelection();
        sel.removeAllRanges();
        sel.addRange(saved);
      };
      const closeLink = () => {
        if (!linkbar) return;
        linkbar.hidden = true;
        if (linkinput) linkinput.value = "";
        body.focus();
      };
      const applyLink = () => {
        const url = linkinput ? linkinput.value.trim() : "";
        if (url) { restore(); document.execCommand("createLink", false, url); }
        states(); sync();
        closeLink();
      };
      ed.querySelectorAll("[data-ed]").forEach((b) => b.addEventListener("click", (e) => {
        e.preventDefault();
        body.focus();
        const cmd = b.getAttribute("data-ed");
        if (cmd === "link") {
          stash();
          if (linkbar) { linkbar.hidden = false; if (linkinput) linkinput.focus(); }
          return;
        }
        document.execCommand(cmd);
        states(); sync();
      }));
      if (linkinput) linkinput.addEventListener("keydown", (e) => {
        if (e.key === "Enter") { e.preventDefault(); applyLink(); }
        else if (e.key === "Escape") { e.preventDefault(); closeLink(); }
      });
      const linkApply = ed.querySelector("[data-ed-link-apply]");
      if (linkApply) linkApply.addEventListener("click", (e) => { e.preventDefault(); applyLink(); });
      const linkCancel = ed.querySelector("[data-ed-link-cancel]");
      if (linkCancel) linkCancel.addEventListener("click", (e) => { e.preventDefault(); closeLink(); });
      document.addEventListener("selectionchange", () => { if (document.activeElement === body) states(); });
      sync();
    });
    root.querySelectorAll("[data-tour]").forEach((d) => {
      if (d.__tour) return; d.__tour = true;
      let steps = [];
      try { steps = JSON.parse(d.getAttribute("data-steps")) || []; } catch (_) {}
      if (!steps.length) return;
      let at = 0, target = null;
      const paint = () => {
        if (target) target.classList.remove("is-touring");
        const [sel, title, text] = steps[at] || [];
        target = sel ? document.querySelector(sel) : null;
        if (target) {
          target.classList.add("is-touring");
          try { target.scrollIntoView({ block: "center", behavior: "smooth" }); } catch (_) { target.scrollIntoView(); }
        }
        d.querySelector("[data-tour-count]").textContent = (at + 1) + " / " + steps.length;
        d.querySelector("[data-tour-title]").textContent = title || "";
        d.querySelector("[data-tour-text]").textContent = text || "";
        d.querySelector("[data-tour-prev]").disabled = at === 0;
        d.querySelector("[data-tour-next]").textContent = at === steps.length - 1 ? "Done" : "Next";
      };
      const trigger = document.querySelector(`[data-tour-open="${d.id}"]`);
      if (trigger) trigger.addEventListener("click", () => { if (!d.open) d.showModal(); paint(); });
      d.addEventListener("click", (e) => {
        if (e.target.closest("[data-tour-next]")) { if (at === steps.length - 1) d.close(); else { at++; paint(); } }
        else if (e.target.closest("[data-tour-prev]")) { at = Math.max(0, at - 1); paint(); }
      });
      d.addEventListener("close", () => {
        if (target) target.classList.remove("is-touring");
        target = null; at = 0;
      });
    });
    root.querySelectorAll("[data-range]").forEach((box) => {
      if (box.__rng) return; box.__rng = true;
      const a1 = box.querySelector("[data-range-a]"), b1 = box.querySelector("[data-range-b]");
      const fill = box.querySelector("[data-range-fill]"), out = box.querySelector("[data-range-out]");
      if (!a1 || !b1) return;
      const min = Number(a1.min) || 0, max = Number(a1.max) || 100;
      const draw = () => {
        const lo = Math.min(Number(a1.value), Number(b1.value)), hi = Math.max(Number(a1.value), Number(b1.value));
        const p1 = (lo - min) / (max - min) * 100, p2 = (hi - min) / (max - min) * 100;
        if (fill) { fill.style.left = p1 + "%"; fill.style.width = (p2 - p1) + "%"; }
        if (out) out.textContent = lo + " – " + hi;
      };
      a1.addEventListener("input", () => { if (Number(a1.value) > Number(b1.value)) b1.value = a1.value; draw(); });
      b1.addEventListener("input", () => { if (Number(b1.value) < Number(a1.value)) a1.value = b1.value; draw(); });
      draw();
    });
    root.querySelectorAll("[data-contrast]").forEach((box) => {
      if (box.__ct) return; box.__ct = true;
      const lum = (hex) => {
        const c = hex.replace("#", "").match(/.{2}/g).map((x) => parseInt(x, 16) / 255)
          .map((v) => v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4));
        return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];
      };
      const ratio = (x, y) => {
        const l1 = lum(x), l2 = lum(y);
        const hi = Math.max(l1, l2), lo = Math.min(l1, l2);
        return (hi + 0.05) / (lo + 0.05);
      };
      const fg = box.querySelector("[data-ct-fg]"), fgt = box.querySelector("[data-ct-fg-text]");
      const bg = box.querySelector("[data-ct-bg]"), bgt = box.querySelector("[data-ct-bg-text]");
      const prev = box.querySelector("[data-ct-preview]"), out = box.querySelector("[data-ct-ratio]");
      const badges = [[box.querySelector("[data-ct-aa]"), 4.5], [box.querySelector("[data-ct-aaa]"), 7], [box.querySelector("[data-ct-aal]"), 3]];
      const draw = () => {
        const f = fg.value, b = bg.value;
        if (prev) { prev.style.setProperty("--fg", f); prev.style.setProperty("--bg", b); }
        if (fgt) fgt.value = f;
        if (bgt) bgt.value = b;
        const r = ratio(f, b);
        if (out) out.textContent = r.toFixed(2) + ":1";
        badges.forEach(([el, min]) => { if (el) el.setAttribute("data-pass", String(r >= min)); });
      };
      [fg, bg].forEach((i2) => i2 && i2.addEventListener("input", draw));
      [[fgt, fg], [bgt, bg]].forEach(([t, i2]) => t && t.addEventListener("input", () => {
        const v = t.value.trim();
        if (/^#[0-9a-f]{6}$/i.test(v)) { i2.value = v; draw(); }
      }));
      draw();
    });
    root.querySelectorAll("[data-tagsinput]").forEach((box) => {
      if (box.__ti) return; box.__ti = true;
      const tags = box.querySelector("[data-ti-tags]"), input = box.querySelector("[data-ti-input]"), val = box.querySelector("[data-ti-value]");
      const sync = () => { if (val) val.value = [...tags.querySelectorAll(".ti-tag")].map((t) => t.firstChild.textContent.trim()).join(";"); };
      const add = (v) => {
        v = v.trim().replace(/[;,]/g, "");
        if (!v || [...tags.querySelectorAll(".ti-tag")].some((t) => t.firstChild.textContent.trim() === v)) return;
        const span = document.createElement("span");
        span.className = "tag ti-tag";
        span.textContent = v;
        const b = document.createElement("button");
        b.type = "button"; b.setAttribute("data-ti-remove", ""); b.setAttribute("aria-label", "Remove " + v); b.textContent = "×";
        span.appendChild(b);
        tags.appendChild(span);
        sync();
      };
      input.addEventListener("keydown", (e) => {
        if (e.key === "Enter" || e.key === ",") { e.preventDefault(); add(input.value); input.value = ""; }
        else if (e.key === "Backspace" && !input.value) {
          const last = tags.lastElementChild;
          if (last) { last.remove(); sync(); }
        }
      });
      box.addEventListener("click", (e) => {
        const rm = e.target.closest("[data-ti-remove]");
        if (rm) { rm.closest(".ti-tag").remove(); sync(); }
      });
    });
    root.querySelectorAll("[data-inlineedit]").forEach((ie) => {
      if (ie.__ie) return; ie.__ie = true;
      const view = ie.querySelector("[data-ie-view]"), edit = ie.querySelector("[data-ie-edit]"), val = ie.querySelector("[data-ie-value]");
      let saved = edit.value;
      const start = () => { saved = edit.value; view.hidden = true; edit.hidden = false; edit.focus(); edit.select(); };
      const done = (save) => {
        if (save) { edit.value = edit.value.trim(); if (view) view.textContent = edit.value; if (val) val.value = edit.value; }
        else edit.value = saved;
        edit.hidden = true; view.hidden = false;
      };
      if (view) view.addEventListener("click", start);
      edit.addEventListener("keydown", (e) => {
        if (e.key === "Enter") { e.preventDefault(); done(true); }
        else if (e.key === "Escape") { e.preventDefault(); done(false); }
      });
      edit.addEventListener("blur", () => { if (!edit.hidden) done(true); });
    });
    root.querySelectorAll("[data-timer]").forEach((t) => {
      if (t.__timer) return; t.__timer = true;
      const out = t.querySelector("[data-timer-out]");
      const btn = t.querySelector("[data-timer-start]");
      const laps = t.querySelector("[data-timer-laps]");
      let start = 0, elapsed = 0, tick = 0, running = false;
      const fmt = (ms) => {
        const m = Math.floor(ms / 60000), sec = Math.floor(ms / 1000) % 60, d = Math.floor(ms / 100) % 10;
        return String(m).padStart(2, "0") + ":" + String(sec).padStart(2, "0") + "." + d;
      };
      const now = () => elapsed + (running ? performance.now() - start : 0);
      const draw = () => { if (out) out.textContent = fmt(now()); };
      const loop = () => { draw(); if (running) tick = requestAnimationFrame(loop); };
      const toggle = () => {
        if (running) { elapsed = now(); running = false; cancelAnimationFrame(tick); }
        else { start = performance.now(); running = true; loop(); }
        if (btn) btn.textContent = running ? "Pause" : "Start";
      };
      if (btn) btn.addEventListener("click", toggle);
      const lap = t.querySelector("[data-timer-lap]");
      if (lap) lap.addEventListener("click", () => {
        if (!laps) return;
        const li = document.createElement("li");
        li.textContent = fmt(now());
        laps.appendChild(li);
      });
      const reset = t.querySelector("[data-timer-reset]");
      if (reset) reset.addEventListener("click", () => {
        running = false; cancelAnimationFrame(tick); elapsed = 0; start = 0;
        if (btn) btn.textContent = "Start";
        if (laps) laps.innerHTML = "";
        draw();
      });
      draw();
    });
    root.querySelectorAll("[data-mask]").forEach((input) => {
      if (input.__mask) return; input.__mask = true;
      const mask = input.getAttribute("data-mask") || "";
      input.addEventListener("input", () => {
        const digits = input.value.replace(/\D/g, "");
        let out = "", di = 0;
        for (const ch of mask) {
          if (di >= digits.length) break;
          if (ch === "#") out += digits[di++];
          else out += ch;
        }
        input.value = out;
      });
    });
    root.querySelectorAll("[data-kanban]").forEach((kb) => {
      if (kb.__kb) return; kb.__kb = true;
      const lists = () => [...kb.querySelectorAll(".kb-list")];
      const count = () => {
        kb.querySelectorAll(".kb-col").forEach((col) => {
          const n = col.querySelectorAll(".kb-card").length;
          const out = col.querySelector("[data-count]");
          if (out) out.textContent = n;
        });
      };
      const move = (card, dir) => {
        const from = card.closest(".kb-list");
        const all = lists();
        const to = all[all.indexOf(from) + dir];
        if (!to) return;
        if (dir < 0) to.appendChild(card); else to.appendChild(card);
        count();
        card.focus();
      };
      kb.addEventListener("click", (e) => {
        const mv = e.target.closest("[data-mv]");
        if (!mv) return;
        move(mv.closest("[data-card]"), Number(mv.getAttribute("data-mv")));
      });
      kb.addEventListener("keydown", (e) => {
        const card = e.target.closest("[data-card]");
        if (!card || e.target.closest("button")) return;
        if (e.key === "ArrowLeft") { e.preventDefault(); move(card, -1); }
        else if (e.key === "ArrowRight") { e.preventDefault(); move(card, 1); }
      });
      let carry = null;
      kb.addEventListener("pointerdown", (e) => {
        const card = e.target.closest("[data-card]");
        if (!card || e.target.closest("button")) return;
        carry = card;
        card.classList.add("is-carrying");
      });
      kb.addEventListener("pointermove", (e) => {
        if (!carry) return;
        const all = lists();
        const r = all.map((l) => l.getBoundingClientRect()).find((b) => e.clientX >= b.left && e.clientX <= b.right && e.clientY >= b.top && e.clientY <= b.bottom);
        if (!r) return;
        const to = all.find((l) => l.getBoundingClientRect() === r);
        if (to && carry.closest(".kb-list") !== to) { to.appendChild(carry); count(); }
      });
      const end = () => { if (carry) carry.classList.remove("is-carrying"); carry = null; };
      kb.addEventListener("pointerup", end);
      kb.addEventListener("pointercancel", end);
      count();
    });
    root.querySelectorAll("[data-calendar]").forEach((cal) => {
      if (cal.__cal) return; cal.__cal = true;
      const body = cal.querySelector("[data-cal-body]"), title = cal.querySelector(".cal-title"), input = cal.querySelector("[data-cal-value]");
      let [y, m] = cal.dataset.month.split("-").map(Number);
      let value = cal.dataset.value || "";
      const pad = (n) => String(n).padStart(2, "0");
      const draw = () => {
        title.textContent = new Date(y, m - 1, 1).toLocaleDateString([], { month: "long", year: "numeric" });
        const first = (new Date(y, m - 1, 1).getDay() + 6) % 7; // Monday first
        const days = new Date(y, m, 0).getDate();
        let cells = "";
        for (let i = 0; i < first; i++) cells += `<td></td>`;
        for (let d = 1; d <= days; d++) {
          const iso = y + "-" + pad(m) + "-" + pad(d);
          cells += `<td><button class="cal-day" type="button" data-date="${iso}" aria-pressed="${String(iso === value)}">${d}</button></td>`;
          if ((first + d) % 7 === 0) cells += `</tr><tr>`;
        }
        body.innerHTML = `<tr>${cells}</tr>`;
      };
      cal.addEventListener("click", (e) => {
        const nav = e.target.closest("[data-cal-prev], [data-cal-next]");
        if (nav) {
          m += nav.hasAttribute("data-cal-next") ? 1 : -1;
          if (m < 1) { m = 12; y--; }
          if (m > 12) { m = 1; y++; }
          draw();
          return;
        }
        const day = e.target.closest("[data-date]");
        if (!day) return;
        value = day.getAttribute("data-date");
        cal.dataset.value = value;
        if (input) input.value = value;
        cal.querySelectorAll("[data-date]").forEach((d) => d.setAttribute("aria-pressed", String(d.getAttribute("data-date") === value)));
      });
      draw();
    });
    root.querySelectorAll("[data-autocomplete]").forEach((ac) => {
      if (ac.__ac) return; ac.__ac = true;
      const input = ac.querySelector(".ac-input"), list = ac.querySelector(".ac-list");
      if (!input || !list) return;
      const opts = () => [...list.children];
      const show = () => { list.hidden = false; input.setAttribute("aria-expanded", "true"); };
      const hide = () => { list.hidden = true; input.setAttribute("aria-expanded", "false"); opts().forEach((o) => o.setAttribute("aria-selected", "false")); };
      const filter = () => {
        const q = input.value.trim().toLowerCase();
        let n = 0;
        opts().forEach((o) => { const hit = !q || o.textContent.toLowerCase().includes(q); o.hidden = !hit; if (hit) n++; });
        if (n) show(); else hide();
      };
      const pick = (o) => {
        input.value = o.textContent;
        opts().forEach((x) => x.setAttribute("aria-selected", String(x === o)));
        hide();
        input.focus();
      };
      input.addEventListener("input", filter);
      input.addEventListener("focus", filter);
      input.addEventListener("keydown", (e) => {
        const vis = opts().filter((o) => !o.hidden);
        if (!vis.length) return;
        const i = vis.indexOf(document.activeElement);
        if (e.key === "ArrowDown") { e.preventDefault(); show(); vis[Math.min(vis.length - 1, i + 1)].focus(); }
        else if (e.key === "ArrowUp") { e.preventDefault(); vis[Math.max(0, i - 1)].focus(); }
        else if (e.key === "Enter") { const sel = vis[i]; if (sel) { e.preventDefault(); pick(sel); } }
        else if (e.key === "Escape") { hide(); }
      });
      opts().forEach((o) => {
        o.addEventListener("click", () => pick(o));
        o.addEventListener("keydown", (e) => { if (e.key === "Enter") { e.preventDefault(); pick(o); } });
      });
      document.addEventListener("click", (e) => { if (!ac.contains(e.target)) hide(); });
    });
    root.querySelectorAll("[data-parallax]").forEach((el) => {
      if (el.__pl) return; el.__pl = true;
      if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;
      el.addEventListener("pointermove", (e) => {
        const r = el.getBoundingClientRect();
        el.style.setProperty("--px", (((e.clientX - r.left) / r.width - 0.5) * 2).toFixed(3));
        el.style.setProperty("--py", (((e.clientY - r.top) / r.height - 0.5) * 2).toFixed(3));
      });
      el.addEventListener("pointerleave", () => { el.style.removeProperty("--px"); el.style.removeProperty("--py"); });
    });
    root.querySelectorAll("[data-resizer]").forEach((rs) => {
      if (rs.__rs) return; rs.__rs = true;
      const handle = rs.querySelector("[data-rs-handle]");
      if (!handle) return;
      const now = () => parseFloat(rs.style.getPropertyValue("--split")) || 40;
      const set = (pct) => {
        pct = Math.max(10, Math.min(90, pct));
        rs.style.setProperty("--split", pct.toFixed(1) + "%");
        handle.setAttribute("aria-valuenow", String(Math.round(pct)));
      };
      let carry = false;
      const move = (cx, cy) => {
        const r = rs.getBoundingClientRect(), hr = handle.getBoundingClientRect();
        set(hr.width >= hr.height ? (cx - r.left) / r.width * 100 : (cy - r.top) / r.height * 100);
      };
      handle.addEventListener("pointerdown", (e) => {
        if (e.button !== undefined && e.button !== 0) return;
        e.preventDefault(); carry = true;
        try { handle.setPointerCapture(e.pointerId); } catch (_) {}
      });
      handle.addEventListener("pointermove", (e) => { if (carry) move(e.clientX, e.clientY); });
      const end = () => { carry = false; };
      handle.addEventListener("pointerup", end);
      handle.addEventListener("pointercancel", end);
      handle.addEventListener("keydown", (e) => {
        const n = now();
        const map = { ArrowLeft: n - 5, ArrowUp: n - 5, ArrowRight: n + 5, ArrowDown: n + 5, Home: 10, End: 90 };
        if (e.key in map) { e.preventDefault(); set(map[e.key]); }
      });
    });
    root.querySelectorAll("[data-colorpick]").forEach((box) => {
      if (box.__cp) return; box.__cp = true;
      const swatch = box.querySelector(".cp-swatch"), text = box.querySelector(".cp-text"), val = box.querySelector("[data-cp-value]");
      const sync = (v) => { if (swatch) swatch.value = v; if (text) text.value = v; if (val) val.value = v; };
      if (swatch) swatch.addEventListener("input", () => sync(swatch.value));
      if (text) text.addEventListener("input", () => { const v = text.value.trim(); if (/^#[0-9a-f]{6}$/i.test(v)) sync(v); });
    });
    root.querySelectorAll("[data-strength]").forEach((box) => {
      if (box.__str) return; box.__str = true;
      const target = document.getElementById(box.getAttribute("data-target"));
      const fill = box.querySelector("[data-strength-fill]"), word = box.querySelector("[data-strength-word]");
      if (!target) return;
      const score = (v) => (v.length >= 8 ? 1 : 0) + (/[a-z]/.test(v) && /[A-Z]/.test(v) ? 1 : 0) + (/\d/.test(v) ? 1 : 0) + (/[^A-Za-z0-9]/.test(v) ? 1 : 0);
      const words = ["–", "Weak", "Fair", "Good", "Strong"];
      target.addEventListener("input", () => {
        const n = score(target.value);
        if (fill) fill.style.width = n * 25 + "%";
        if (word) word.textContent = words[n];
        box.setAttribute("data-level", String(n));
      });
    });
    root.querySelectorAll("[data-spotlight]").forEach((el) => {
      if (el.__spot) return; el.__spot = true;
      el.addEventListener("pointermove", (e) => {
        const r = el.getBoundingClientRect();
        el.style.setProperty("--mx", ((e.clientX - r.left) / r.width * 100).toFixed(1) + "%");
        el.style.setProperty("--my", ((e.clientY - r.top) / r.height * 100).toFixed(1) + "%");
      });
    });
    root.querySelectorAll("[data-magnetic]").forEach((el) => {
      if (el.__mag) return; el.__mag = true;
      if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;
      const pull = Number(el.getAttribute("data-pull")) || 0.25;
      el.addEventListener("pointermove", (e) => {
        const r = el.getBoundingClientRect();
        const dx = (e.clientX - (r.left + r.width / 2)) * pull;
        const dy = (e.clientY - (r.top + r.height / 2)) * pull;
        el.style.transform = `translate(${dx.toFixed(1)}px, ${dy.toFixed(1)}px)`;
      });
      el.addEventListener("pointerleave", () => { el.style.transform = ""; });
    });
    root.querySelectorAll("[data-scramble]").forEach((el) => {
      if (el.__scr) return; el.__scr = true;
      const out = el.querySelector("[data-scramble-out]");
      const text = el.getAttribute("data-scramble") || "";
      const speed = { fast: 18, normal: 32, slow: 60 }[el.getAttribute("data-speed")] || 32;
      if (!out || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
      const glyphs = "▚▞◧◨░▒▓<>/\\[]{}#%&*+=";
      let started = false;
      const run = () => {
        let i = 0;
        const tick = () => {
          out.textContent = text.split("").map((ch, j) => {
            if (ch === " " || j < i) return ch;
            return glyphs[Math.floor(Math.random() * glyphs.length)];
          }).join("");
          i += 1;
          if (i <= text.length) setTimeout(tick, speed);
          else out.textContent = text;
        };
        tick();
      };
      if ("IntersectionObserver" in window) {
        new IntersectionObserver((es, io) => es.forEach((e) => {
          if (e.isIntersecting && !started) { started = true; run(); io.disconnect(); }
        }), { rootMargin: "0px 0px -10%" }).observe(el);
      } else run();
    });
    root.querySelectorAll("[data-draglist]").forEach((dl) => {
      if (dl.__dl) return; dl.__dl = true;
      const sync = () => [...dl.children].forEach((li, i) => {
        const up = li.querySelector(".dl-up"), down = li.querySelector(".dl-down");
        if (up) up.disabled = i === 0;
        if (down) down.disabled = i === dl.children.length - 1;
      });
      const move = (item, dir) => {
        if (dir < 0 && item.previousElementSibling) dl.insertBefore(item, item.previousElementSibling);
        else if (dir > 0 && item.nextElementSibling) dl.insertBefore(item.nextElementSibling, item);
        sync();
      };
      dl.addEventListener("click", (e) => {
        const item = e.target.closest(".dl-item");
        if (!item) return;
        if (e.target.closest(".dl-up")) move(item, -1);
        else if (e.target.closest(".dl-down")) move(item, 1);
      });
      let carry = null;
      dl.addEventListener("pointerdown", (e) => {
        const grip = e.target.closest(".dl-grip");
        if (!grip) return;
        e.preventDefault();
        carry = grip.closest(".dl-item");
        carry.classList.add("is-dragging");
        try { grip.setPointerCapture(e.pointerId); } catch (_) {}
      });
      dl.addEventListener("pointermove", (e) => {
        if (!carry) return;
        const rest = [...dl.children].filter((x) => x !== carry);
        const next = rest.find((x) => {
          const r = x.getBoundingClientRect();
          return e.clientY < r.top + r.height / 2;
        });
        if (next) dl.insertBefore(carry, next); else dl.appendChild(carry);
      });
      const end = () => { if (!carry) return; carry.classList.remove("is-dragging"); carry = null; sync(); };
      dl.addEventListener("pointerup", end);
      dl.addEventListener("pointercancel", end);
      sync();
    });
    root.querySelectorAll("[data-sig-canvas]").forEach((cv) => {
      if (cv.__sig) return; cv.__sig = true;
      const box = cv.closest(".sig");
      const val = box ? box.querySelector("[data-sig-value]") : null;
      const ctx = cv.getContext("2d");
      const fit = () => {
        const r = cv.getBoundingClientRect();
        const dpr = Math.min(2, window.devicePixelRatio || 1);
        const w = Math.max(1, Math.round(r.width * dpr)), h = Math.max(1, Math.round(r.height * dpr));
        if (cv.width === w && cv.height === h) return;
        const prev = cv.width ? cv.toDataURL() : null;
        cv.width = w; cv.height = h;
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
        ctx.lineWidth = 2.2; ctx.lineCap = "round"; ctx.lineJoin = "round";
        ctx.strokeStyle = getComputedStyle(cv).color || "#000";
        if (prev) { const img = new Image(); img.onload = () => ctx.drawImage(img, 0, 0, r.width, r.height); img.src = prev; }
      };
      fit();
      if (window.ResizeObserver) new ResizeObserver(fit).observe(cv);
      let drawing = false, last = null;
      const at = (e) => { const r = cv.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; };
      cv.addEventListener("pointerdown", (e) => {
        if (e.button !== undefined && e.button !== 0) return;
        e.preventDefault();
        drawing = true; last = at(e);
        try { cv.setPointerCapture(e.pointerId); } catch (_) {}
      });
      cv.addEventListener("pointermove", (e) => {
        if (!drawing) return;
        const p = at(e);
        ctx.beginPath(); ctx.moveTo(last[0], last[1]); ctx.lineTo(p[0], p[1]); ctx.stroke();
        last = p;
      });
      const stop = () => { if (!drawing) return; drawing = false; if (val) val.value = cv.toDataURL(); };
      cv.addEventListener("pointerup", stop);
      cv.addEventListener("pointercancel", stop);
      const clr = box && box.querySelector("[data-sig-clear]");
      if (clr) clr.addEventListener("click", () => { ctx.clearRect(0, 0, cv.width, cv.height); if (val) val.value = ""; });
    });
    root.querySelectorAll("[data-ba]").forEach((stage) => {
      if (stage.__ba) return; stage.__ba = true;
      const range = stage.querySelector(".ba-range");
      if (!range) return;
      const set = () => stage.style.setProperty("--pos", range.value + "%");
      range.addEventListener("input", set);
      set();
    });
    root.querySelectorAll("[data-flip]").forEach((b) => {
      if (b.__flip) return; b.__flip = true;
      b.addEventListener("click", () => {
        const on = b.getAttribute("aria-pressed") !== "true";
        b.setAttribute("aria-pressed", String(on));
        b.classList.toggle("is-flipped", on);
      });
    });
    root.querySelectorAll("[data-typing]").forEach((el) => {
      if (el.__ty) return; el.__ty = true;
      const out = el.querySelector("[data-typed]");
      const text = el.getAttribute("data-typing") || "";
      const speed = { fast: 14, normal: 34, slow: 70 }[el.getAttribute("data-speed")] || 34;
      const loop = el.hasAttribute("data-loop");
      if (!out || matchMedia("(prefers-reduced-motion: reduce)").matches) { if (out) out.textContent = text; return; }
      let i = 0, started = false;
      const tick = () => {
        if (i > text.length) {
          if (!loop) return;
          setTimeout(() => { i = 0; tick(); }, 2200);
          return;
        }
        out.textContent = text.slice(0, i++);
        setTimeout(tick, speed + Math.random() * speed * 0.8);
      };
      if ("IntersectionObserver" in window) {
        new IntersectionObserver((es, io) => es.forEach((e) => {
          if (e.isIntersecting && !started) { started = true; tick(); if (!loop) io.disconnect(); }
        }), { rootMargin: "0px 0px -10%" }).observe(el);
      } else tick();
    });
  }
  document.addEventListener("click", (e) => {
    const sp = e.target.closest && e.target.closest("[data-speak]");
    if (!sp) return;
    if (!("speechSynthesis" in window)) { toast("This browser cannot speak"); return; }
    speechSynthesis.cancel();
    speechSynthesis.speak(new SpeechSynthesisUtterance(sp.getAttribute("data-speak") || ""));
  });
  function wireAll(root = document) { wireDock(); wireNewBits(root); wireTabs(root); wireCarousels(root); wireGrids(root); wireMedia(root); wireModels(root); wireBits(root); }


  // ── the floating bar: drag it to any edge, it snaps, hides, stays put ──
  function wireDock() {
    document.querySelectorAll("[data-v6-dock]").forEach((bar) => {
      if (bar.__dock) return;
      bar.__dock = true;
      const KEY = "v6-bar-edge";
      const EDGES = ["bottom", "top", "left", "right"];
      const grip = bar.querySelector("[data-bar-grip]");
      const more = bar.querySelector("[data-bar-more]");

      const setEdge = (edge, save = true) => {
        if (!EDGES.includes(edge)) edge = "bottom";
        bar.dataset.edge = edge;
        if (grip) grip.setAttribute("aria-label", `Move the bar. It is docked ${edge}. Arrow keys move it, Home puts it back at the bottom.`);
        bar.querySelectorAll("[data-edge-choice]").forEach((b) => b.setAttribute("aria-pressed", String(b.getAttribute("data-edge-choice") === edge)));
        if (save) try { localStorage.setItem(KEY, edge); } catch (_) {}
      };
      try { const e = localStorage.getItem(KEY); if (e) setEdge(e, false); } catch (_) {}
      if (!bar.dataset.edge) setEdge("bottom", false);
      const PIN = "v6-bar-pin";
      const setPin = (on, save = true) => {
        bar.toggleAttribute("data-pinned", on);
        bar.querySelectorAll("[data-dock-pin]").forEach((b) => b.setAttribute("aria-pressed", String(on)));
        if (!on) { bar.removeAttribute("data-hidden"); bar.removeAttribute("data-mini"); }
        if (save) try { localStorage.setItem(PIN, on ? "1" : "0"); } catch (_) {}
      };
      try { if (localStorage.getItem(PIN) === "1") setPin(true, false); } catch (_) {}
      const setMotion = (off, save = true) => {
        if (off) document.documentElement.setAttribute("data-motion", "off");
        else document.documentElement.removeAttribute("data-motion");
        bar.querySelectorAll("[data-motion-toggle]").forEach((b) => b.setAttribute("aria-pressed", String(off)));
        if (save) try { localStorage.setItem("v6-motion", off ? "off" : "on"); } catch (_) {}
      };
      try { if (localStorage.getItem("v6-motion") === "off") setMotion(true, false); } catch (_) {}
      const LOCK = "v6-bar-lock";
      const setLock = (on, save = true) => {
        bar.toggleAttribute("data-locked", on);
        if (grip) grip.setAttribute("aria-disabled", String(on));
        bar.querySelectorAll("[data-dock-lock]").forEach((b) => b.setAttribute("aria-pressed", String(on)));
        if (save) try { localStorage.setItem(LOCK, on ? "1" : "0"); } catch (_) {}
      };
      try { if (localStorage.getItem(LOCK) === "1") setLock(true, false); } catch (_) {}
      const rememberTheme = (() => { try { return localStorage.getItem("v6-theme") || "auto"; } catch (_) { return "auto"; } })();
      bar.querySelectorAll("[data-theme-choice]").forEach((b) => b.setAttribute("aria-pressed", String(b.getAttribute("data-theme-choice") === rememberTheme)));

      // the grip carries it: a preview shows the target edge, the drop settles in
      if (grip) {
        let drag = null;
        let lastEdge = bar.dataset.edge;
        const preview = document.createElement("div");
        preview.className = "dock-snap";
        preview.hidden = true;
        document.body.appendChild(preview);
        const nearest = (r) => {
          const cx = r.left + r.width / 2, cy = r.top + r.height / 2;
          const d = { left: cx, right: innerWidth - cx, top: cy, bottom: innerHeight - cy };
          return Object.keys(d).sort((x, y) => d[x] - d[y])[0];
        };
        grip.addEventListener("pointerdown", (e) => {
          if (bar.hasAttribute("data-locked")) return;
          if (e.button !== undefined && e.button !== 0) return;
          e.preventDefault();
          const r = bar.getBoundingClientRect();
          lastEdge = bar.dataset.edge;
          drag = { dx: e.clientX - r.left, dy: e.clientY - r.top };
          try { grip.setPointerCapture(e.pointerId); } catch (_) {}
          bar.classList.add("is-dragging");
          bar.style.left = r.left + "px";
          bar.style.top = r.top + "px";
          bar.style.bottom = "auto";
          preview.hidden = false;
          preview.dataset.snap = nearest(r);
        });
        grip.addEventListener("pointermove", (e) => {
          if (!drag) return;
          const r = bar.getBoundingClientRect();
          bar.style.left = Math.max(4, Math.min(innerWidth - r.width - 4, e.clientX - drag.dx)) + "px";
          bar.style.top = Math.max(4, Math.min(innerHeight - r.height - 4, e.clientY - drag.dy)) + "px";
          preview.dataset.snap = nearest(bar.getBoundingClientRect());
        });
        // FLIP: from where it was let go to where it docks
        const settle = (edge) => {
          const from = bar.getBoundingClientRect();
          bar.classList.remove("is-dragging");
          bar.style.left = bar.style.top = bar.style.bottom = "";
          setEdge(edge);
          preview.hidden = true;
          if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;
          const to = bar.getBoundingClientRect();
          const dx = from.left - to.left, dy = from.top - to.top;
          const sx = from.width / Math.max(1, to.width), sy = from.height / Math.max(1, to.height);
          if (Math.abs(dx) < 2 && Math.abs(dy) < 2 && Math.abs(sx - 1) < 0.02 && Math.abs(sy - 1) < 0.02) return;
          bar.animate([
            { transform: `translate(${dx}px, ${dy}px) scale(${sx}, ${sy})`, transformOrigin: "top left" },
            { transform: "none", transformOrigin: "top left" },
          ], { duration: 320, easing: "cubic-bezier(.2,.9,.25,1)" });
        };
        const drop = () => {
          if (!drag) return;
          drag = null;
          settle(nearest(bar.getBoundingClientRect()));
        };
        const cancel = () => {
          if (!drag) return;
          drag = null;
          settle(lastEdge);
        };
        grip.addEventListener("pointerup", drop);
        grip.addEventListener("pointercancel", cancel);
        // the same carrying, from the keyboard
        grip.addEventListener("keydown", (e) => {
          if (bar.hasAttribute("data-locked")) return;
          const map = { ArrowUp: "top", ArrowDown: "bottom", ArrowLeft: "left", ArrowRight: "right" };
          if (map[e.key]) { e.preventDefault(); setEdge(map[e.key]); }
          else if (e.key === "Home") { e.preventDefault(); setEdge("bottom"); }
          else if (e.key === "Escape" && bar.classList.contains("is-dragging")) { e.preventDefault(); cancel(); }
        });
      }

      // down the page it steps aside; up it comes back - but never while it is
      // being used (hovered, focused, expanded, carried) or a dialog is open
      let last = scrollY;
      const busy = () => bar.hasAttribute("data-pinned") || bar.getAttribute("data-expanded") === "true"
        || bar.classList.contains("is-dragging")
        || bar.matches(":hover")
        || bar.contains(document.activeElement)
        || document.querySelector("dialog[open]")
        || document.querySelector(".bar-settings:popover-open");
      const show = () => { bar.removeAttribute("data-hidden"); };
      const unmini = () => bar.removeAttribute("data-mini");
      const hide = () => { if (!busy()) bar.setAttribute("data-hidden", "true"); };
      const mini = () => { if (!busy()) { bar.setAttribute("data-mini", "true"); bar.removeAttribute("data-hidden"); } };
      const read = () => {
        const max = document.documentElement.scrollHeight - innerHeight;
        const pct = max > 0 ? Math.max(0, Math.min(100, (scrollY / max) * 100)) : 0;
        bar.style.setProperty("--read", pct.toFixed(1) + "%");
      };
      addEventListener("scroll", () => {
        const y = scrollY, dy = y - last; last = y;
        read();
        if (y < 120) { show(); unmini(); return; }
        if (dy > 10) { if (innerWidth <= 560) mini(); else hide(); }
        else if (dy < -10) { unmini(); show(); }
      }, { passive: true });
      addEventListener("resize", read, { passive: true });
      read();
      document.addEventListener("keydown", (e) => {
        if (!(e.metaKey || e.ctrlKey) || (e.key !== "k" && e.key !== "K")) return;
        e.preventDefault();
        const input = document.querySelector(".drawer .drawer-search");
        const d = input && input.closest("dialog");
        if (d && d.showModal) { d.showModal(); setTimeout(() => input.focus(), 80); }
      });
      const miniBtn = bar.querySelector("[data-bar-mini-open]");
      if (miniBtn) miniBtn.addEventListener("click", (e) => { e.stopPropagation(); unmini(); show(); });

      // the links fold out in place; outside click or Escape folds them back
      const expand = (on) => {
        bar.setAttribute("data-expanded", String(on));
        if (more) more.setAttribute("aria-expanded", String(on));
      };
      if (more) more.addEventListener("click", (e) => {
        e.stopPropagation();
        expand(bar.getAttribute("data-expanded") !== "true");
      });
      document.addEventListener("click", (e) => {
        if (bar.getAttribute("data-expanded") === "true" && !bar.contains(e.target)) expand(false);
        const eb = e.target.closest && e.target.closest("[data-edge-choice]");
        if (eb) setEdge(eb.getAttribute("data-edge-choice"));
        if (e.target.closest && e.target.closest("[data-dock-reset]")) {
          setEdge("bottom");
          setPin(false);
          bar.removeAttribute("data-mini");
          bar.removeAttribute("data-hidden");
        }
        const pb = e.target.closest && e.target.closest("[data-dock-pin]");
        if (pb) setPin(!bar.hasAttribute("data-pinned"));
        const mb = e.target.closest && e.target.closest("[data-motion-toggle]");
        if (mb) setMotion(!document.documentElement.hasAttribute("data-motion"));
        const lb = e.target.closest && e.target.closest("[data-dock-lock]");
        if (lb) setLock(!bar.hasAttribute("data-locked"));
      });
      bar.addEventListener("keydown", (e) => {
        if (e.key === "Escape" && bar.getAttribute("data-expanded") === "true") {
          expand(false);
          if (more) more.focus();
        }
      });

      // the link for the section you are reading lights up
      if ("IntersectionObserver" in window) {
        const links = [...bar.querySelectorAll('a[href^="#"]')];
        const targets = new Map();
        links.forEach((l) => {
          const id = l.getAttribute("href").slice(1);
          const host = id && document.getElementById(id);
          if (!host) return;
          const box = host.querySelector(".section, .hero, section") || host;
          targets.set(box, l);
        });
        if (targets.size) {
          // a child link marks its group button too
          const groupFor = (l) => {
            const menu = l.closest(".bar-submenu");
            return menu ? bar.querySelector(`[popovertarget="${menu.id}"]`) : null;
          };
          const io = new IntersectionObserver((es) => es.forEach((e) => {
            const l = targets.get(e.target);
            if (!l) return;
            if (e.isIntersecting) l.setAttribute("aria-current", "page");
            else l.removeAttribute("aria-current");
            const g = groupFor(l);
            if (g) {
              const menu = document.getElementById(g.getAttribute("popovertarget"));
              if (menu && menu.querySelector('a[aria-current="page"]')) g.setAttribute("aria-current", "page");
              else g.removeAttribute("aria-current");
            }
          }), { rootMargin: "-25% 0px -65% 0px" });
          targets.forEach((_l, box) => io.observe(box));
        }
      }
    });
  }
  // little buttons: to the top, dismiss a snackbar, fill the reading progress
  document.addEventListener("click", (e) => {
    const dis = e.target.closest && e.target.closest("[data-dismiss]");
    if (dis) {
      const box = dis.closest(".alert, .banner, .toast, .callout, .tag");
      if (box) {
        if (matchMedia("(prefers-reduced-motion: reduce)").matches) box.remove();
        else {
          const h = box.offsetHeight;
          box.style.overflow = "hidden";
          const anim = box.animate([{ height: h + "px", opacity: 1 }, { height: "0px", opacity: 0 }], { duration: 220, easing: "ease" });
          anim.onfinish = () => box.remove();
          anim.oncancel = () => box.remove();
        }
      }
    }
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

  // copy: clipboard with a quiet fallback, then the button says it worked
  document.addEventListener("click", (e) => {
    const c = e.target.closest && e.target.closest("[data-copy]");
    if (!c) return;
    const text = c.getAttribute("data-copy") || "";
    const done = () => {
      if (c.__orig == null) c.__orig = c.innerHTML;
      c.innerHTML = esc(c.getAttribute("data-copy-done") || "Copied");
      clearTimeout(c.__t); c.__t = setTimeout(() => { c.innerHTML = c.__orig; c.__orig = null; }, 1400);
    };
    if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(text).then(done, done);
    else {
      const t = document.createElement("textarea"); t.value = text; document.body.appendChild(t); t.select();
      try { document.execCommand("copy"); } catch (_) {}
      t.remove(); done();
    }
  });
  // code tabs: one panel at a time, the copy button follows
  document.addEventListener("click", (e) => {
    const tab = e.target.closest && e.target.closest(".ct-tab");
    if (!tab) return;
    const box = tab.closest("[data-codetabs]");
    const tabs = [...box.querySelectorAll(".ct-tab")], panels = [...box.querySelectorAll("[data-ct-panel]")];
    const i = tabs.indexOf(tab);
    tabs.forEach((t, j) => { t.classList.toggle("is-on", j === i); t.setAttribute("aria-selected", String(j === i)); t.tabIndex = j === i ? 0 : -1; });
    panels.forEach((p, j) => { p.hidden = j !== i; });
    const copy = box.querySelector(".ct-copy");
    if (copy) copy.setAttribute("data-copy", panels[i] ? panels[i].textContent : "");
  });
  // the poll: one vote, the bars re-tally
  document.addEventListener("click", (e) => {
    const v = e.target.closest && e.target.closest("[data-poll-vote]");
    if (!v) return;
    const box = v.closest("[data-poll]");
    const picked = box.querySelector("input:checked");
    if (!picked) { toast("Pick an option first"); return; }
    const opts = [...box.querySelectorAll(".poll-opt")];
    const counts = opts.map((o) => Number(o.querySelector("small").textContent) || 0);
    counts[opts.indexOf(picked.closest(".poll-opt"))]++;
    const total = counts.reduce((x, y) => x + y, 0) || 1;
    opts.forEach((o, i) => {
      o.querySelector("small").textContent = counts[i];
      const bar = o.querySelector(".poll-bar i");
      if (bar) bar.style.width = (counts[i] / total * 100).toFixed(1) + "%";
    });
    box.classList.add("is-voted");
    v.disabled = true;
  });
  // popconfirm + savebar + toast buttons
  document.addEventListener("click", (e) => {
    const ok = e.target.closest && e.target.closest("[data-confirm-id]");
    const no = e.target.closest && e.target.closest("[data-cancel]");
    if (ok || no) {
      const id = ok ? ok.getAttribute("data-confirm-id") : no.getAttribute("data-cancel");
      const pop = document.getElementById(id);
      if (pop) { if (pop.hidePopover) pop.hidePopover(); else pop.removeAttribute("open"); }
      if (ok) toast(ok.getAttribute("data-confirm"));
    }
    const s = e.target.closest && e.target.closest("[data-save]");
    const d = e.target.closest && e.target.closest("[data-discard]");
    if (s) { toast("Saved"); const bar = s.closest("[data-savebar]"); if (bar) bar.hidden = true; }
    if (d) { const bar = d.closest("[data-savebar]"); if (bar) bar.hidden = true; }
    const tb = e.target.closest && e.target.closest("[data-toast]");
    if (tb) toast(tb.getAttribute("data-toast"), tb.getAttribute("data-tone") === "ok" ? "" : tb.getAttribute("data-tone"));
  });
  // a filter narrows a target list and counts what is left
  function wireFilters(root = document) {
    root.querySelectorAll("[data-filterbar]").forEach((box) => {
      if (box.__f) return;
      box.__f = true;
      const input = box.querySelector(".filterbar-input"), count = box.querySelector(".filterbar-count"), clear = box.querySelector(".filterbar-clear");
      const target = box.getAttribute("data-target") ? document.querySelector(box.getAttribute("data-target")) : null;
      if (!input || !target) return;
      const items = [...target.children];
      const apply = () => {
        const q = input.value.trim().toLowerCase();
        let shown = 0;
        items.forEach((it) => { const hit = !q || it.textContent.toLowerCase().includes(q); it.hidden = !hit; if (hit) shown++; });
        if (count) count.textContent = q ? shown + " / " + items.length : "";
        if (clear) clear.hidden = !q;
      };
      input.addEventListener("input", apply);
      if (clear) clear.addEventListener("click", () => { input.value = ""; apply(); input.focus(); });
    });
    root.querySelectorAll("[data-filter]").forEach((input) => {
      if (input.__f) return;
      input.__f = true;
      const target = document.querySelector(input.getAttribute("data-filter"));
      if (!target) return;
      const items = [...target.children];
      input.addEventListener("input", () => {
        const q = input.value.trim().toLowerCase();
        items.forEach((it) => { it.hidden = !!q && !it.textContent.toLowerCase().includes(q); });
      });
    });
  }
  // the command list narrows as you type
  function wireCmd(root = document) {
    root.querySelectorAll("[data-cmdlist]").forEach((box) => {
      if (box.__c) return;
      box.__c = true;
      const input = box.querySelector(".cl-input"), rows = [...box.querySelectorAll(".cl-row")], empty = box.querySelector(".cl-empty");
      if (!input) return;
      input.addEventListener("input", () => {
        const q = input.value.trim().toLowerCase();
        let shown = 0;
        rows.forEach((r) => { const hit = !q || r.textContent.toLowerCase().includes(q); r.hidden = !hit; if (hit) shown++; });
        box.querySelectorAll(".cl-group").forEach((g) => { g.hidden = ![...g.querySelectorAll(".cl-row")].some((r) => !r.hidden); });
        if (empty) empty.hidden = shown > 0;
      });
      rows.forEach((r) => r.addEventListener("click", () => r.setAttribute("aria-selected", "true")));
    });
  }
  // a demo form answers instead of navigating
  document.addEventListener("submit", (e) => {
    const f = e.target.closest && e.target.closest("[data-v6-form]");
    if (!f) return;
    e.preventDefault();
    toast(f.getAttribute("data-v6-form") || "Sent");
    f.reset();
  });
  // print, share, celebrate
  document.addEventListener("click", (e) => {
    const pr = e.target.closest && e.target.closest("[data-print]");
    if (pr) { window.print(); return; }
    const sh = e.target.closest && e.target.closest("[data-share]");
    if (sh) {
      const data = { title: sh.getAttribute("data-title") || document.title, url: sh.getAttribute("data-url") || location.href };
      if (navigator.share) navigator.share(data).catch(() => {});
      else if (navigator.clipboard) navigator.clipboard.writeText(data.url).then(() => toast("Link copied"), () => {});
      return;
    }
    const cf = e.target.closest && e.target.closest("[data-confetti]");
    if (cf) burst(cf);
  });
  function burst(from) {
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) { toast("Celebrated"); return; }
    const r = from.getBoundingClientRect();
    const colors = ["var(--sun)", "var(--mint)", "var(--sky)", "var(--accent)"];
    for (let i = 0; i < 18; i++) {
      const p = document.createElement("i");
      p.className = "confetti-bit";
      p.style.setProperty("--x", (r.left + r.width / 2) + "px");
      p.style.setProperty("--y", (r.top + r.height / 2) + "px");
      p.style.setProperty("--dx", (Math.random() * 240 - 120).toFixed(0) + "px");
      p.style.setProperty("--dy", (-Math.random() * 160 - 40).toFixed(0) + "px");
      p.style.setProperty("--r", (Math.random() * 360).toFixed(0) + "deg");
      p.style.setProperty("--c", colors[i % colors.length]);
      p.style.setProperty("--d", (Math.random() * 120).toFixed(0) + "ms");
      document.body.appendChild(p);
      setTimeout(() => p.remove(), 1200);
    }
  }
  // clocks, time-ago and reading time
  const tickTimes = () => {
    document.querySelectorAll("[data-clock]").forEach((el) => {
      const d = new Date(), fmt = el.getAttribute("data-format");
      el.textContent = fmt === "date" ? d.toLocaleDateString() : fmt === "both" ? d.toLocaleString() : d.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
    });
    document.querySelectorAll("[data-timeago]").forEach((el) => {
      const at = el.getAttribute("data-timeago");
      if (!at) return;
      const then = new Date(at.replace(" ", "T")).getTime();
      if (isNaN(then)) return;
      const s = Math.max(0, (Date.now() - then) / 1000);
      el.textContent = s < 60 ? Math.round(s) + "s ago" : s < 3600 ? Math.round(s / 60) + "m ago" : s < 86400 ? Math.round(s / 3600) + "h ago"
        : s < 2592000 ? Math.round(s / 86400) + "d ago" : s < 31536000 ? Math.round(s / 2592000) + "mo ago" : Math.round(s / 31536000) + "y ago";
    });
    document.querySelectorAll("[data-readingtime]").forEach((el) => {
      const target = el.getAttribute("data-target") ? document.querySelector(el.getAttribute("data-target")) : null;
      const words = ((target ? target.textContent : "").trim().match(/\S+/g) || []).length;
      const wpm = Number(el.getAttribute("data-wpm")) || 200;
      el.textContent = (words ? Math.max(1, Math.round(words / wpm)) : "–") + " " + (el.getAttribute("data-label") || "min read");
    });
  };
  tickTimes();
  setInterval(tickTimes, 1000);

  window.LRDLv6 = { version: "6.0.0", tags: defined, toast, wire: (root) => wireAll(root || document) };
})();
