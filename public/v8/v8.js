/* LRDL v8 - one line per element, blocks that already exist, and a bar that
   dodges. A page is a list of lines; each line calls a shared block. */

const v8esc = (v) => String(v ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const v8pairs = (v) => String(v ?? "").split(";").map((r) => r.split("|").map((c) => c.trim())).filter((r) => r.length && r[0] !== "");

/* ── the blocks: pre-written, each one line in a page ──────────────────── */
const blocks = {
  hero: (o, body) => `<header class="block-hero">`
    + `${o.kicker ? `<span class="kicker">${v8esc(o.kicker)}</span>` : ""}`
    + `<h1 class="h1 display">${v8esc(o.title || "")}</h1>`
    + `${o.lead ? `<p class="lead">${v8esc(o.lead)}</p>` : ""}${body || ""}</header>`,
  section: (o, body) => `<section class="section"${o.id ? ` id="${v8esc(o.id)}"` : ""}>`
    + `${o.title || o.lead ? `<header class="section-head">${o.title ? `<h2 class="h2">${v8esc(o.title)}</h2>` : ""}${o.lead ? `<p class="lead">${v8esc(o.lead)}</p>` : ""}</header>` : ""}`
    + `${body || ""}</section>`,
  grid: (o, body) => `<div class="grid"${o.cols ? ` style="--cols:${Number(o.cols) || 3}"` : ""}>${body || ""}</div>`,
  stack: (o, body) => `<div class="stack">${body || ""}</div>`,
  cluster: (o, body) => `<div class="cluster">${body || ""}</div>`,
  panel: (o, body) => `<article class="panel"><h3 class="h3">${v8esc(o.title || "")}</h3>`
    + `${o.text ? `<p class="text">${v8esc(o.text)}</p>` : ""}${body || ""}</article>`,
  callout: (o, body) => `<div class="callout" role="note"${o.tone ? ` data-tone="${v8esc(o.tone)}"` : ""}>`
    + `<b>${v8esc(o.title || "")}</b>${o.text ? `<p>${v8esc(o.text)}</p>` : ""}${body || ""}</div>`,
  quote: (o) => `<blockquote class="quote">${v8esc(o.text || "")}${o.cite ? `<cite>${v8esc(o.cite)}</cite>` : ""}</blockquote>`,
  text: (o) => `<p class="text">${v8esc(o.text || "")}</p>`,
  btn: (o) => `<a class="btn" href="${v8esc(o.href || "#")}">${v8esc(o.text || "Action")}</a>`,
  tag: (o) => `<span class="tag">${v8esc(o.text || "")}</span>`,
  stat: (o) => `<div class="stat"><b>${v8esc(o.value || "")}</b><span>${v8esc(o.label || "")}</span></div>`,
  code: (o) => `<pre class="block-code" tabindex="0"><code>${v8esc(o.text || "")}</code></pre>`,
  list: (o) => `<ul class="block-list">${String(o.items || "").split(/\s*[;|]\s*/).filter(Boolean).map((x) => `<li>${v8esc(x)}</li>`).join("")}</ul>`,
  cta: (o, body) => `<div class="block-cta"><div><b class="h2">${v8esc(o.title || "")}</b>${o.text ? `<p class="lead">${v8esc(o.text)}</p>` : ""}</div>${body || ""}</div>`,
  split: (o, body) => `<div class="block-split"${o.ratio ? ` style="--split:${v8esc(o.ratio)}"` : ""}>${body || ""}</div>`,
  media: (o) => `<figure class="block-media"><span class="bm-frame" style="--tint:${v8esc(o.tint || "var(--sky)")}">${v8esc(o.mark || "✦")}</span>${o.caption ? `<figcaption>${v8esc(o.caption)}</figcaption>` : ""}</figure>`,
  footer: (o) => `<footer class="block-footer"><span>${v8esc(o.brand || "")}</span><small>${v8esc(o.note || "")}</small></footer>`,
  accordion: (o) => `<div class="block-accordion">${v8pairs(o.items || "").map(([q, r]) => `<details class="fold"><summary>${v8esc(q)}</summary><div class="fold-body"><p>${v8esc(r || "")}</p></div></details>`).join("")}</div>`,
  steps: (o) => `<ol class="block-steps">${String(o.items || "").split(/\s*[;|]\s*/).filter(Boolean).map((x) => `<li>${v8esc(x)}</li>`).join("")}</ol>`,
  timeline: (o) => `<ul class="block-timeline">${v8pairs(o.items || "").map(([x, w2]) => `<li><b>${v8esc(x)}</b>${w2 ? `<time>${v8esc(w2)}</time>` : ""}</li>`).join("")}</ul>`,
  table: (o) => {
    const head = String(o.head || "").split(/\s*[;|]\s*/).filter(Boolean);
    return `<div class="block-table-wrap" tabindex="0"><table class="table${o.stack ? " stack" : ""}"><thead><tr>${head.map((h) => `<th scope="col">${v8esc(h)}</th>`).join("")}</tr></thead><tbody>${v8pairs(o.rows || "").map((r) => `<tr>${r.map((c, j) => `<td${o.stack ? ` data-label="${v8esc(head[j] || "")}"` : ""}>${v8esc(c)}</td>`).join("")}</tr>`).join("")}</tbody></table></div>`;
  },
  field: (o) => `<label class="field"><span>${v8esc(o.label || "Field")}</span><input class="input" type="${v8esc(o.type || "text")}" name="${v8esc(o.name || "")}" placeholder="${v8esc(o.placeholder || "")}"${o.hint ? ` aria-describedby="${v8esc(o.name || "f")}-hint"` : ""}>${o.hint ? `<small class="field-hint" id="${v8esc(o.name || "f")}-hint">${v8esc(o.hint)}</small>` : ""}</label>`,
  check: (o) => `<label class="check-row"><input type="checkbox"${o.checked !== undefined ? " checked" : ""}><span>${v8esc(o.label || "")}</span></label>`,
  kbd: (o) => `<kbd class="kbd">${v8esc(o.text || "")}</kbd>`,
  badge: (o) => `<span class="badge">${v8esc(o.text || "")}</span>`,
  avatar: (o) => `<span class="avatar-wrap"><span class="avatar" title="${v8esc(o.name || "")}">${v8esc((o.name || "?").slice(0, 1).toUpperCase())}</span>${o.status ? `<i class="avatar-dot" data-status="${v8esc(o.status)}" aria-hidden="true"></i>` : ""}</span>`,
  progress: (o) => `<div class="progress" role="progressbar" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${Math.max(0, Math.min(100, Number(o.value) || 0))}" aria-label="${v8esc(o.label || "Progress")}"><span style="--v:${Math.max(0, Math.min(100, Number(o.value) || 0))}%"></span></div>`,
  alert: (o) => `<div class="alert" role="status"><b>${v8esc(o.title || "")}</b><span>${v8esc(o.text || "")}</span>${o.action ? `<a class="alert-act" href="${v8esc(o.href || "#")}">${v8esc(o.action)}</a>` : ""}${o.closable !== undefined ? `<button class="alert-x" type="button" aria-label="Dismiss" data-alert-x>&times;</button>` : ""}</div>`,
  datagrid: (o) => {
    const head = String(o.head || "").split(/\s*[;|]\s*/).filter(Boolean);
    return `<div class="dg" data-datagrid><table class="table"><thead><tr>${head.map((h, i) => `<th scope="col"><button type="button" class="dg-sort" data-col="${i}">${v8esc(h)}<span aria-hidden="true">↕</span></button></th>`).join("")}</tr></thead><tbody>${v8pairs(o.rows || "").map((r) => `<tr>${r.map((c) => `<td>${v8esc(c)}</td>`).join("")}</tr>`).join("")}</tbody></table></div>`;
  },
  "code-tabs": (o) => {
    const id = "v8-ct-" + Math.random().toString(36).slice(2, 7);
    const rows = v8pairs(o.items || "");
    return `<div class="v8-codetabs" data-tabs><div class="v8-tablist" role="tablist" aria-label="Code">${rows.map(([t], i) => `<button class="v8-tab" type="button" role="tab" id="${id}-t${i}" aria-controls="${id}-p${i}" aria-selected="${i === 0}" tabindex="${i === 0 ? 0 : -1}">${v8esc(t)}</button>`).join("")}</div>${rows.map(([t, code], i) => `<div class="v8-tabpanel" role="tabpanel" id="${id}-p${i}" aria-labelledby="${id}-t${i}"${i === 0 ? "" : " hidden"}><pre class="block-code" tabindex="0"><code>${v8esc(code || "")}</code></pre></div>`).join("")}</div>`;
  },
  file: (o) => `<div class="file-row"><span class="file-ico" aria-hidden="true">${v8esc(o.kind || "◇")}</span><div><b>${v8esc(o.name || "file.txt")}</b><small>${v8esc(o.size || "")}</small></div>${o.href ? `<a class="file-open" href="${v8esc(o.href)}">Open</a>` : ""}</div>`,
  "form-row": (o, body) => `<div class="form-row">${body || ""}</div>`,
  "notice-list": (o) => `<div class="stack">${v8pairs(o.items || "").map(([t, d]) => `<div class="notice"><b>${v8esc(t)}</b><span>${v8esc(d || "")}</span></div>`).join("")}</div>`,
  "hero-actions": (o) => `<div class="cluster">${v8pairs(o.items || "").map(([t, h]) => `<a class="btn" href="${v8esc(h || "#")}">${v8esc(t)}</a>`).join("")}</div>`,
  fieldset: (o, body) => `<fieldset class="fieldset">${o.legend ? `<legend>${v8esc(o.legend)}</legend>` : ""}${body || ""}</fieldset>`,
  "submit-row": (o) => `<div class="cluster submit-row"><button class="btn" type="submit">${v8esc(o.submit || "Save")}</button>${o.cancel ? `<button class="btn ghost" type="button">${v8esc(o.cancel)}</button>` : ""}</div>`,
  "error-summary": (o) => `<div class="error-summary" role="alert" tabindex="-1"><b>${v8esc(o.title || "There is a problem")}</b><ul>${String(o.items || "").split(/\s*[;|]\s*/).filter(Boolean).map((x) => `<li><a href="#">${v8esc(x)}</a></li>`).join("")}</ul></div>`,
  "input-group": (o) => `<label class="field"><span>${v8esc(o.label || "Site")}</span><span class="input-addon">${o.prefix ? `<span class="addon">${v8esc(o.prefix)}</span>` : ""}<input class="input" type="${v8esc(o.type || "text")}" name="${v8esc(o.name || "")}" placeholder="${v8esc(o.placeholder || "")}">${o.suffix ? `<span class="addon">${v8esc(o.suffix)}</span>` : ""}</span></label>`,
  date: (o) => `<label class="field"><span>${v8esc(o.label || "Date")}</span><input class="input" type="date" name="${v8esc(o.name || "")}" value="${v8esc(o.value || "")}"></label>`,
  "range-input": (o) => `<label class="field"><span>${v8esc(o.label || "Value")}: ${Number(o.value) || 50}</span><input class="slider" type="range" min="${Number(o.min) || 0}" max="${Number(o.max) || 100}" value="${Number(o.value) || 50}" name="${v8esc(o.name || "")}"></label>`,
  details: (o, body) => `<details class="fold"><summary>${v8esc(o.title || "More")}</summary><div class="fold-body">${body || `<p>${v8esc(o.text || "")}</p>`}</div></details>`,
  "link-list": (o) => `<ul class="link-list">${v8pairs(o.items || "").map(([l, h]) => `<li><a href="${v8esc(h || "#")}">${v8esc(l)}<i aria-hidden="true">→</i></a></li>`).join("")}</ul>`,
  note: (o) => `<p class="margin-note">${v8esc(o.text || "")}</p>`,
  pullquote: (o) => `<figure class="pullquote"><blockquote>${v8esc(o.text || "")}</blockquote>${o.cite ? `<figcaption>${v8esc(o.cite)}</figcaption>` : ""}</figure>`,
  byline: (o) => `<p class="byline"><span class="avatar" aria-hidden="true">${v8esc((o.name || "?").slice(0, 1).toUpperCase())}</span><b>${v8esc(o.name || "")}</b><span>${v8esc(o.note || "")}</span></p>`,
  glow: (o) => `<div class="block-glow" style="--tone:${v8esc(o.tone || "var(--sun)")}" aria-hidden="true"></div>`,
  "audio-player": (o) => `<div class="player-audio" data-audio-player><button type="button" data-ap-toggle aria-label="Play">\u25b6</button><input type="range" min="0" max="100" value="0" aria-label="Seek" data-ap-seek><span class="time" data-ap-time>0:00</span><audio preload="metadata" src="${v8esc(o.src || "/test/media/tone.wav")}" data-ap-audio></audio></div>`,
  image: (o) => `<figure class="image">${o.src ? `<img src="${v8esc(o.src)}" alt="${v8esc(o.alt || "")}" loading="lazy" style="--ar:${v8esc(o.ratio || "16 / 9")}">` : `<span class="image-frame" style="--ar:${v8esc(o.ratio || "4 / 3")};--tint:${v8esc(o.tint || "var(--mint)")}">${v8esc(o.mark || "\u2726")}</span>`}${o.caption ? `<figcaption>${v8esc(o.caption)}</figcaption>` : ""}</figure>`,
  time: (o) => `<time class="time"${o.datetime ? ` datetime="${v8esc(o.datetime)}"` : ""}>${v8esc(o.text || "14:32")}</time>`,
  "toast-region": (o, body) => `<div class="toast-region" role="region" aria-label="${v8esc(o.label || "Notifications")}">${body || ""}</div>`,
  container: (o, body) => `<div class="op-container" style="--w:${v8esc(o.width || "1120px")}">${body || ""}</div>`,
  pad: (o) => `<div style="height:${v8esc(o.size || "24px")}" aria-hidden="true"></div>`,
  imposter: (o, body) => `<div class="op-imposter">${body || ""}</div>`,
  cover: (o, body) => `<div class="op-cover" style="--min:${v8esc(o.min || "60vh")}">${body || ""}</div>`,
  flow: (o, body) => `<div class="op-flow" style="--gap:${v8esc(o.gap || "var(--s4)")}">${body || ""}</div>`,
  switcher: (o, body) => `<div class="op-switcher" style="--each:${v8esc(o.each || "280px")}">${body || ""}</div>`,
  faq: (o) => `<div class="block-accordion">${v8pairs(o.items || "").map(([q, r]) => `<details class="fold"><summary>${v8esc(q)}</summary><div class="fold-body"><p>${v8esc(r || "")}</p></div></details>`).join("")}</div>`,
  "hero-media": (o) => `<header class="hero-media"><div><span class="kicker">${v8esc(o.kicker || "")}</span><h1 class="h1 display">${v8esc(o.title || "")}</h1><p class="lead">${v8esc(o.lead || "")}</p></div><div class="hm-figure" style="--tint:${v8esc(o.tint || "var(--sky)")}" aria-hidden="true">${v8esc(o.mark || "✦")}</div></header>`,
  "footer-cols": (o) => `<footer class="footer-cols">${v8pairs(o.items || "").map(([t, l]) => `<div><b>${v8esc(t)}</b>${String(l || "").split(",").filter(Boolean).map((x) => `<a href="#">${v8esc(x)}</a>`).join("")}</div>`).join("")}</footer>`,
  "loading-row": (o) => `<div class="loading-row" aria-hidden="true">${Array.from({ length: Number(o.rows) || 3 }, () => `<span class="skeleton" style="--w:100%;--h:12px"></span>`).join("")}</div>`,
  "error-inline": (o) => `<p class="error-inline" role="alert"><b aria-hidden="true">!</b>${v8esc(o.text || "Something went wrong.")}</p>`,
  row: (o) => `<div class="row-item">${o.icon ? `<span class="row-ico" aria-hidden="true">${v8esc(o.icon)}</span>` : ""}<div><b>${v8esc(o.label || "")}</b>${o.sub ? `<small>${v8esc(o.sub)}</small>` : ""}</div>${o.trail ? `<span class="row-trail">${v8esc(o.trail)}</span>` : ""}</div>`,
  "link-row": (o) => `<a class="link-row" href="${v8esc(o.href || "#")}"><span>${v8esc(o.text || "A link")}</span><i aria-hidden="true">→</i></a>`,
  notice: (o) => `<div class="notice" role="status"><b>${v8esc(o.title || "")}</b><span>${v8esc(o.text || "")}</span></div>`,
  price: (o) => `<div class="price-line"><b>${v8esc(o.value || "")}</b><small>${v8esc(o.per || "")}</small>${o.note ? `<span>${v8esc(o.note)}</span>` : ""}</div>`,
  "progress-ring": (o) => {
    const pc = Math.max(0, Math.min(100, Number(o.value) || 0));
    const size = Number(o.size) || 72;
    return `<div class="progress-ring" role="img" aria-label="${v8esc(o.label || "Progress")}: ${pc}%" style="--size:${size}px"><svg viewBox="0 0 36 36" aria-hidden="true"><circle cx="18" cy="18" r="15.5"/><circle class="fg" cx="18" cy="18" r="15.5" stroke-dasharray="${(pc * 0.974).toFixed(1)} 100"/></svg><b>${pc}%</b></div>`;
  },
  post: (o) => `<article class="post-card">${o.kicker ? `<span class="kicker">${v8esc(o.kicker)}</span>` : ""}<h3 class="h3">${v8esc(o.title || "")}</h3><p class="text">${v8esc(o.text || "")}</p><small>${v8esc(o.meta || "")}</small></article>`,
  changelog: (o) => `<ol class="changelog">${v8pairs(o.items || "").map(([v2, d]) => `<li><b>${v8esc(v2)}</b><span>${v8esc(d)}</span></li>`).join("")}</ol>`,
  "section-head": (o) => `<header class="section-head">${o.kicker ? `<span class="kicker">${v8esc(o.kicker)}</span>` : ""}<h2 class="h2">${v8esc(o.title || "")}</h2>${o.lead ? `<p class="lead">${v8esc(o.lead)}</p>` : ""}</header>`,
  eyebrow: (o) => `<p class="eyebrow">${v8esc(o.text || "")}</p>`,
  lead: (o) => `<p class="lead">${v8esc(o.text || "")}</p>`,
  prose: (o, body) => `<div class="prose">${body || `<p>${v8esc(o.text || "")}</p>`}</div>`,
  center: (o, body) => `<div class="op-center" style="--max:${v8esc(o.max || "68ch")}">${body || ""}</div>`,
  bleed: (o, body) => `<div class="op-bleed">${body || ""}</div>`,
  sidebar: (o, body) => `<div class="op-sidebar" style="--side:${v8esc(o.side || "260px")}">${body || ""}</div>`,
  feature: (o) => `<div class="feature"><span class="feature-ico" aria-hidden="true">${v8esc(o.icon || "✦")}</span><b>${v8esc(o.title || "")}</b>${o.text ? `<p>${v8esc(o.text)}</p>` : ""}</div>`,
  metric: (o) => `<div class="metric"><small>${v8esc(o.label || "")}</small><b>${v8esc(o.value || "")}</b>${o.delta ? `<span class="delta" data-dir="${v8esc(o.dir || "up")}">${o.dir === "down" ? "↓" : "↑"} ${v8esc(o.delta)}</span>` : ""}</div>`,
  progresslist: (o) => `<div class="progresslist">${v8pairs(o.items || "").map(([l, v2]) => {
    const pc = Math.max(0, Math.min(100, Number(v2) || 0));
    return `<div><span>${v8esc(l)}</span><div class="progress"><span style="--v:${pc}%"></span></div><b>${pc}%</b></div>`;
  }).join("")}</div>`,
  legend: (o) => `<div class="legend">${v8pairs(o.items || "").map(([l, c]) => `<span><i class="dot" style="--c:${v8esc(c || "var(--mint)")}" aria-hidden="true"></i>${v8esc(l)}</span>`).join("")}</div>`,
  comment: (o) => `<div class="comment"><span class="avatar" aria-hidden="true">${v8esc((o.name || "?").slice(0, 1).toUpperCase())}</span><div><b>${v8esc(o.name || "")}</b><p>${v8esc(o.text || "")}</p><small>${v8esc(o.when || "")}</small></div></div>`,
  chat: (o) => `<div class="chat">${v8pairs(o.items || "").map(([who, msg]) => `<div class="bubble" data-who="${v8esc(who.toLowerCase() === "me" ? "me" : "them")}"><b>${v8esc(who)}</b><span>${v8esc(msg)}</span></div>`).join("")}</div>`,
  tooltip: (o) => `<span class="tip" tabindex="0" data-tip="${v8esc(o.tip || "The tip.")}">${v8esc(o.text || "Hover me")}</span>`,
  segmented: (o) => {
    const id = "v8-seg-" + Math.random().toString(36).slice(2, 7);
    return `<div class="segmented" role="radiogroup" aria-label="${v8esc(o.label || "View")}">`
      + String(o.items || "Grid;List").split(/\s*[;|]\s*/).filter(Boolean).map((x, i) => `<label><input type="radio" name="${id}"${i === 0 ? " checked" : ""}><span>${v8esc(x)}</span></label>`).join("")
      + `</div>`;
  },
  sticker: (o) => `<div class="sticker" style="--rot:${v8esc(o.rotate || "-1.4deg")}"><b>${v8esc(o.title || "A sticker")}</b>${o.text ? `<p>${v8esc(o.text)}</p>` : ""}</div>`,
  ribbon: (o) => `<div class="ribbon-wrap"><span class="ribbon">${v8esc(o.text || "New")}</span><div class="ribbon-body">${v8esc(o.body || "A card with a corner ribbon.")}</div></div>`,
  notification: (o) => `<button class="bell" type="button" aria-label="${v8esc(o.label || "Notifications")}${o.count ? `: ${v8esc(o.count)} unread` : ""}">`
    + `<span aria-hidden="true">⌁&nbsp;⌂</span>` + (o.count ? `<b class="bell-count" aria-hidden="true">${v8esc(o.count)}</b>` : "") + `</button>`,
  presence: (o) => `<div class="presence"><span class="avatar" aria-hidden="true">${v8esc((o.name || "?").slice(0, 1).toUpperCase())}</span>`
    + `<div><b>${v8esc(o.name || "")}</b><span class="status"${o.state ? ` data-state="${v8esc(o.state)}"` : ""}><i aria-hidden="true"></i>${v8esc(o.note || "Online")}</span></div></div>`,
  anchor: (o) => `<a class="anchor" href="#${v8esc(o.id || "top")}" aria-label="${v8esc(o.label || "Link to this section")}">#</a>`,
  "code-inline": (o) => `<code class="code-inline">${v8esc(o.text || "lrdl.js")}</code>`,
  "card-link": (o) => `<a class="card-link" href="${v8esc(o.href || "#")}"><b>${v8esc(o.title || "A linked card")}</b>`
    + `${o.text ? `<span>${v8esc(o.text)}</span>` : ""}<i aria-hidden="true">→</i></a>`,
  compare: (o) => `<div class="compare" data-compare style="--ar:${v8esc(o.ratio || "16 / 9")}">`
    + `<img class="cmp-before" src="${v8esc(o.before || "/test/media/photo-1.png")}" alt="${v8esc(o.beforeAlt || "Before")}" loading="lazy">`
    + `<img class="cmp-after" src="${v8esc(o.after || "/test/media/photo-2.png")}" alt="${v8esc(o.afterAlt || "After")}" loading="lazy">`
    + `<span class="cmp-handle" aria-hidden="true"></span>`
    + `<input class="cmp-range" type="range" min="0" max="100" value="50" aria-label="${v8esc(o.label || "Compare")}">`
    + `</div>`,
  signature: (o) => `<div class="sig"><div class="sig-head"><span>${v8esc(o.label || "Signature")}</span><button class="btn ghost" type="button" data-sig-clear>Clear</button></div><canvas class="sig-canvas" width="600" height="180" aria-label="${v8esc(o.label || "Signature pad")}" tabindex="0"></canvas></div>`,
  magnetic: (o) => `<button class="btn magnetic" type="button" data-magnetic>${v8esc(o.text || "Magnetic")}</button>`,
  scramble: (o) => `<span class="scramble" data-scramble="${v8esc(o.text || "Assembled.")}" aria-label="${v8esc(o.text || "Assembled.")}">${v8esc(o.text || "Assembled.")}</span>`,
  team: (o) => `<div class="team">${v8pairs(o.items || "").map(([n, r]) => `<div class="member"><span class="avatar" aria-hidden="true">${v8esc(n.slice(0, 1).toUpperCase())}</span><b>${v8esc(n)}</b>${r ? `<span>${v8esc(r)}</span>` : ""}</div>`).join("")}</div>`,
  themeswitch: (o) => `<div class="themeswitch" role="group" aria-label="${v8esc(o.label || "Theme")}"><button type="button" data-theme-set="light" aria-pressed="false">${v8esc(o.sun || "\u2600")}</button><button type="button" data-theme-set="dark" aria-pressed="false">${v8esc(o.moon || "\u263e")}</button><button type="button" data-theme-set="auto" aria-pressed="true">Auto</button></div>`,
  typing: (o) => `<span class="typing" role="status" aria-label="${v8esc(o.label || "Typing")}"><i></i><i></i><i></i></span>`,
  tilt: (o, body) => `<div class="tilt" data-tilt>${body || `<b>${v8esc(o.title || "")}</b>${o.text ? `<p>${v8esc(o.text)}</p>` : ""}`}</div>`,
  snackbar: (o) => `<div class="snackbar" role="status"><span>${v8esc(o.text || "")}</span>${o.action ? `<button type="button">${v8esc(o.action)}</button>` : ""}</div>`,
  spotlight: (o, body) => `<div class="spotlight" data-spotlight style="--tone:${v8esc(o.tone || "var(--sun)")}"><div class="spot-inner">${body || `<b>${v8esc(o.title || "")}</b>${o.text ? `<p>${v8esc(o.text)}</p>` : ""}`}</div></div>`,
  lottie: (o) => `<div class="lottie" style="--size:${v8esc(o.size || "96px")}" role="img" aria-label="${v8esc(o.label || "Animated mark")}"><svg viewBox="0 0 100 100" aria-hidden="true"><circle class="lt-ring" cx="50" cy="50" r="36"/><path class="lt-star" d="M50 22 58 42 78 50 58 58 50 78 42 58 22 50 42 42Z"/></svg></div>`,
  logo: (o) => `<a class="logo" href="${v8esc(o.href || "#top")}"><span class="logo-mark" aria-hidden="true">${v8esc(o.mark || "\u25c6")}</span>${v8esc(o.text || "LRDL")}</a>`,
  tabbar: (o) => `<nav class="tabbar" aria-label="${v8esc(o.label || "Views")}">${v8pairs(o.items || "").map(([l, h], i) => `<a href="${v8esc(h || "#")}"${i === (Number(o.current) || 0) ? ' aria-current="page"' : ""}>${v8esc(l)}</a>`).join("")}</nav>`,
  splitbtn: (o) => {
    const id = "v8-split-" + Math.random().toString(36).slice(2, 7);
    return `<span class="splitbtn"><button class="btn split-main" type="button">${v8esc(o.text || "Save")}</button><button class="btn split-toggle" type="button" popovertarget="${id}" aria-label="${v8esc(o.label || "More options")}" aria-haspopup="menu">\u25be</button></span>`
      + `<div class="menu split-menu" id="${id}" popover role="menu" aria-label="${v8esc(o.label || "More options")}">${v8pairs(o.items || "").map(([l, h]) => `<a role="menuitem" href="${v8esc(h || "#")}">${v8esc(l)}</a>`).join("")}</div>`;
  },
  waveform: (o) => {
    const vals = String(o.values || "3,5,8,4,9,6,7,5,8,3,6,9,4,7,5,8").split(",").map(Number);
    const hi = Math.max(1, ...vals);
    const played = Number(o.played) || 5;
    return `<div class="waveform" role="img" aria-label="${v8esc(o.label || "Waveform")}">${vals.map((n, i) => `<i style="--h:${(n / hi * 100).toFixed(0)}%"${i < played ? ' class="is-on"' : ""}></i>`).join("")}</div>`;
  },
  zoom: (o) => `<figure class="zoom"><div class="zoom-stage" tabindex="0" data-zoom data-src="${v8esc(o.src || "/test/media/photo-2.png")}"><img src="${v8esc(o.src || "/test/media/photo-2.png")}" alt="${v8esc(o.alt || "A photo to zoom")}" loading="lazy"><span class="zoom-lens" aria-hidden="true"></span></div>${o.caption ? `<figcaption>${v8esc(o.caption)}</figcaption>` : ""}</figure>`,
  timer: (o) => `<div class="timer" data-timer><span class="timer-display" role="timer">${v8esc(o.time || "00:00.0")}</span><div class="cluster"><button class="btn" type="button" data-timer-go>Start</button><button class="btn ghost" type="button" data-timer-lap>Lap</button><button class="btn ghost" type="button" data-timer-reset>Reset</button></div><ol class="timer-laps"></ol></div>`,
  tour: (o) => {
    const id = "v8-tour-" + Math.random().toString(36).slice(2, 7);
    return `<button class="btn" type="button" popovertarget="${id}">${v8esc(o.text || "Take the tour")}</button>`
      + `<div class="tour v8-pop" id="${id}" popover role="dialog" aria-label="${v8esc(o.title || "Tour")}"><header class="tour-head"><b>${v8esc(o.title || "A tour")}</b><span class="tour-count">${v8esc(o.count || "1 / 3")}</span></header><p class="tour-text">${v8esc(o.body || "")}</p><div class="cluster tour-actions"><button class="btn ghost" type="button" popovertarget="${id}" popovertargetaction="hide">${v8esc(o.skip || "Skip")}</button><button class="btn" type="button" popovertarget="${id}" popovertargetaction="hide">${v8esc(o.next || "Next")}</button></div></div>`;
  },
  statuspage: (o) => `<div class="statuspage">${v8pairs(o.items || "").map(([n, st]) => {
    const k = String(st || "").toLowerCase();
    const state = k.includes("down") || k.includes("out") ? "down" : k.includes("slow") || k.includes("degraded") ? "slow" : "up";
    return `<div class="status-row" data-state="${state}"><i aria-hidden="true"></i><span>${v8esc(n)}</span><span class="status">${v8esc(st || "")}</span></div>`;
  }).join("")}</div>`,
  strength: (o) => {
    const pc = Math.max(0, Math.min(100, Number(o.value) || 60));
    const label = o.label || (pc < 34 ? "Weak" : pc < 67 ? "Fair" : "Strong");
    return `<div class="strength"><div class="strength-head"><span>${v8esc(o.title || "Password strength")}</span><b>${v8esc(label)}</b></div><div class="strength-track" role="meter" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${pc}" aria-label="${v8esc(o.title || "Strength")}"><i style="--v:${pc}%"></i></div></div>`;
  },
  tagsinput: (o) => `<div class="tagsinput" data-tagsinput><span class="ti-tags">${String(o.items || "").split(/\s*[;|]\s*/).filter(Boolean).map((x) => `<span class="ti-tag">${v8esc(x)}<button type="button" class="ti-x" aria-label="Remove ${v8esc(x)}" data-ti-x>&times;</button></span>`).join("")}</span><input class="ti-input" type="text" placeholder="${v8esc(o.placeholder || "Add a tag…")}" aria-label="${v8esc(o.label || "Tags")}"></div>`,
  help: (o) => `<p class="help"><i aria-hidden="true">i</i><span>${v8esc(o.text || "")}</span></p>`,
  "inline-edit": (o) => `<div class="ie-edit" data-inline-edit><span class="ie-text" tabindex="0" role="textbox" aria-label="${v8esc(o.label || "Edit")}">${v8esc(o.text || "Click to edit")}</span></div>`,
  gantt: (o) => `<table class="gantt">${o.caption ? `<caption>${v8esc(o.caption)}</caption>` : ""}<tbody>${v8pairs(o.items || "").map(([task, span]) => {
    const parts = String(span || "").split("-").map(Number);
    const st = Math.max(0, Math.min(100, parts[0] || 0));
    const len = Math.max(2, Math.min(100 - st, parts[1] || 20));
    return `<tr><th scope="row">${v8esc(task)}</th><td><span class="g-track"><i style="--s:${st}%;--l:${len}%"></i></span></td></tr>`;
  }).join("")}</tbody></table>`,
  group: (o, body) => `<section class="group">${o.title ? `<header class="group-head"><h3 class="h3">${v8esc(o.title)}</h3><span class="group-rule" aria-hidden="true"></span>${o.meta ? `<span class="meta">${v8esc(o.meta)}</span>` : ""}</header>` : ""}${body || ""}</section>`,
  quadrant: (o) => `<figure class="quadrant"><div class="quad-grid" role="img" aria-label="${v8esc(o.label || "Quadrant")}">${v8pairs(o.items || "").map(([n, pos]) => {
    const [x, y] = String(pos || "50,50").split(",").map(Number);
    return `<span class="q-dot" style="--x:${Math.max(0, Math.min(100, x || 50))}%;--y:${Math.max(0, Math.min(100, y || 50))}%" title="${v8esc(n)}"></span>`;
  }).join("")}${o.x ? `<span class="q-axis q-x" aria-hidden="true">${v8esc(o.x)}</span>` : ""}${o.y ? `<span class="q-axis q-y" aria-hidden="true">${v8esc(o.y)}</span>` : ""}</div>${o.caption ? `<figcaption>${v8esc(o.caption)}</figcaption>` : ""}</figure>`,
  flip: (o) => `<button class="flip" type="button" data-flip aria-label="${v8esc(o.label || "Flip the card")}"><span class="flip-in"><span class="flip-face flip-front"><b>${v8esc(o.front || "The front")}</b><span>${v8esc(o.frontText || "Press to turn it over.")}</span></span><span class="flip-face flip-back">${v8esc(o.back || "The back")}</span></span></button>`,
  funnel: (o) => `<div class="funnel">${v8pairs(o.items || "").map(([l, n], i) => {
    const v = Math.max(0, Math.min(100, Number(n) || 0));
    return `<div class="fn-row"><span class="fn-label">${v8esc(l)}</span><span class="fn-bar"><i style="--v:${v}%;--i:${i}"></i></span><span class="fn-n">${v8esc(n)}</span></div>`;
  }).join("")}</div>`,
  filelist: (o) => `<div class="filelist">${v8pairs(o.items || "").map(([n, sz]) => `<div class="file-row"><span class="file-ico" aria-hidden="true">${v8esc((n.split(".").pop() || "?").slice(0, 3).toUpperCase())}</span><span>${v8esc(n)}</span><small>${v8esc(sz || "")}</small></div>`).join("")}</div>`,
  filterbar: (o) => `<div class="filterbar" data-filterbar><input class="filterbar-input" type="search" placeholder="${v8esc(o.placeholder || "Filter…")}" aria-label="${v8esc(o.label || "Filter")}"><span class="filterbar-count" data-count aria-live="polite">${String(o.items || "").split(/\s*[;|]\s*/).filter(Boolean).length}</span><button class="btn filterbar-clear" type="button" data-clear hidden>Clear</button></div><ul class="filter-list">${String(o.items || "").split(/\s*[;|]\s*/).filter(Boolean).map((x) => `<li class="filter-item">${v8esc(x)}</li>`).join("")}</ul>`,
  fab: (o) => `<button class="fab inline" type="button" aria-label="${v8esc(o.label || "New")}">${v8esc(o.icon || "+")}</button>`,
  "file-viewer": (o) => `<div class="file-viewer"><div class="fv-top"><span class="fv-kind">${v8esc(o.kind || "TXT")}</span><span class="fv-name">${v8esc(o.name || "notes.txt")}</span><span class="fv-size">${v8esc(o.size || "")}</span></div><div class="fv-body">${o.text ? `<pre class="fv-code" tabindex="0"><code>${v8esc(o.text)}</code></pre>` : `<p class="fv-empty">${v8esc(o.empty || "Nothing to show.")}</p>`}</div></div>`,
  comments: (o) => `<div class="comments">${v8pairs(o.items || "").map(([n, t]) => `<div class="comment"><span class="avatar" aria-hidden="true">${v8esc(n.slice(0, 1).toUpperCase())}</span><div class="comment-body"><b>${v8esc(n)}</b><p>${v8esc(t)}</p></div></div>`).join("")}</div>`,
  diffstat: (o) => {
    const a = Math.max(0, Number(o.added) || 0);
    const d = Math.max(0, Number(o.deleted) || 0);
    return `<div class="diffstat"><span class="ds-label">${v8esc(o.label || "Diff")}</span><span class="ds-bar" aria-hidden="true"><i class="ds-add" style="flex:${a}"></i><i class="ds-del" style="flex:${d}"></i></span><span class="ds-n">+${a} \u2212${d}</span></div>`;
  },
  checkgroup: (o) => `<div class="checkgroup" role="group" aria-label="${v8esc(o.label || "Choose")}">${String(o.items || "").split(/\s*[;|]\s*/).filter(Boolean).map((x, i) => `<label class="check-row"><input type="checkbox"${i === 0 ? " checked" : ""}><span>${v8esc(x)}</span></label>`).join("")}</div>`,
  eq: (o) => `<span class="eq" role="img" aria-label="${v8esc(o.label || "Playing")}">${Array.from({ length: Math.max(1, Number(o.bars) || 5) }, () => "<i></i>").join("")}</span>`,
  event: (o) => `<div class="event"><span class="event-date"><b>${v8esc(o.day || "14")}</b><small>${v8esc(o.month || "DEC")}</small></span><div class="event-body"><b>${v8esc(o.title || "")}</b>${o.text ? `<p>${v8esc(o.text)}</p>` : ""}</div></div>`,
  editor: (o) => `<div class="editor"><div class="ed-toolbar" role="toolbar" aria-label="Format"><button class="ed-btn" type="button" data-cmd="bold" aria-label="Bold"><b>B</b></button><button class="ed-btn" type="button" data-cmd="italic" aria-label="Italic"><i>I</i></button><button class="ed-btn" type="button" data-cmd="underline" aria-label="Underline"><u>U</u></button><button class="ed-btn" type="button" data-cmd="insertUnorderedList" aria-label="List">•</button></div><div class="ed-body" contenteditable="true" role="textbox" aria-multiline="true" aria-label="${v8esc(o.label || "Editor")}">${o.text ? `<p>${v8esc(o.text)}</p>` : "<p>Write here.</p>"}</div></div>`,
  confetti: (o) => `<div class="confetti" aria-hidden="true">${Array.from({ length: Math.max(1, Number(o.bits) || 12) }, (_, i) => `<i style="--x:${(i * 37) % 100}%;--c:${["var(--mint)", "var(--sun)", "var(--sky)", "var(--accent)"][i % 4]};--d:${(i % 5) * 60}ms;--r:${(i * 47) % 360}deg"></i>`).join("")}</div>`,
  drawer: (o) => {
    const id = "v8-drw-" + Math.random().toString(36).slice(2, 7);
    return `<button class="btn" type="button" popovertarget="${id}">${v8esc(o.text || "Open the drawer")}</button>`
      + `<div class="drawer" id="${id}" popover role="dialog" aria-label="${v8esc(o.title || "Drawer")}"><header class="drawer-head"><b>${v8esc(o.title || "Drawer")}</b><button class="drawer-close" type="button" popovertarget="${id}" popovertargetaction="hide" aria-label="Close">&times;</button></header>`
      + `<input class="drawer-search" type="search" placeholder="${v8esc(o.placeholder || "Filter…")}" aria-label="Filter">`
      + `<ul class="drawer-list">${String(o.items || "").split(/\s*[;|]\s*/).filter(Boolean).map((x) => `<li><a href="#">${v8esc(x)}</a></li>`).join("")}</ul></div>`;
  },
  draglist: (o) => `<ul class="draglist" data-draglist>${String(o.items || "").split(/\s*[;|]\s*/).filter(Boolean).map((x) => `<li class="dl-item" draggable="true"><span class="dl-grip" aria-hidden="true">⠿</span><span class="dl-text">${v8esc(x)}</span></li>`).join("")}</ul>`,
  ctxmenu: (o) => {
    const id = "v8-ctx-" + Math.random().toString(36).slice(2, 7);
    return `<div class="ctx-zone" tabindex="0" data-ctx-zone="${id}">${v8esc(o.text || "Right-click for a menu")}</div>`
      + `<div class="menu ctxmenu" id="${id}" popover role="menu" aria-label="Context menu">${v8pairs(o.items || "").map(([l, h]) => `<a role="menuitem" href="${v8esc(h || "#")}">${v8esc(l)}</a>`).join("")}</div>`;
  },
  countdown: (o) => `<div class="countdown" role="timer">${v8esc(o.time || "02:14:36")}</div>`,
  counter: (o) => `<span class="counter">${v8esc(o.value || "0")}${o.label ? `<small>${v8esc(o.label)}</small>` : ""}</span>`,
  colorpick: (o) => `<div class="colorpick" data-colorpick><div class="cp-row"><input class="cp-swatch" type="color" value="${v8esc(o.value || "#2fb27a")}" aria-label="${v8esc(o.label || "Colour")}"><input class="input cp-text" type="text" value="${v8esc(o.value || "#2fb27a")}" aria-label="${v8esc(o.label || "Colour")} value"></div></div>`,
  colors: (o) => `<div class="colors">${v8pairs(o.items || "").map(([n, v2]) => `<div class="color"><i style="--c:${v8esc(v2 || "var(--mint)")}"></i><b>${v8esc(n)}</b><span>${v8esc(v2 || "")}</span></div>`).join("")}</div>`,
  contrast: (o) => {
    const ok = (x) => /^#[0-9a-fA-F]{6}$/.test(String(x || ""));
    const bg = ok(o.bg) ? o.bg : "#14110d";
    const fg = ok(o.fg) ? o.fg : "#fbf6ec";
    const lum = (hex) => {
      const n = [0, 2, 4].map((i) => parseInt(hex.slice(1 + i, 3 + i), 16) / 255)
        .map((x) => (x <= 0.03928 ? x / 12.92 : Math.pow((x + 0.055) / 1.055, 2.4)));
      return 0.2126 * n[0] + 0.7152 * n[1] + 0.0722 * n[2];
    };
    const a = lum(bg), b = lum(fg);
    const ratio = ((Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05)).toFixed(2);
    return `<div class="contrast"><div class="ct-preview" style="--bg:${v8esc(bg)};--fg:${v8esc(fg)}"><b>Aa</b><span>The quick brown fox</span><small>jumps over the lazy dog</small></div><div class="ct-row"><span class="badge">${ratio}:1</span><span class="caption">${Number(ratio) >= 4.5 ? "AA text" : "below AA"}</span></div></div>`;
  },
  contact: (o) => `<div class="contact">${v8pairs(o.items || "").map(([k, v2]) => `<div class="contact-row"><b>${v8esc(k)}</b><span>${v8esc(v2 || "")}</span></div>`).join("")}</div>`,
  savebar: (o) => `<div class="savebar"><span>${v8esc(o.text || "Unsaved changes")}</span><div class="cluster"><button class="btn" type="button">${v8esc(o.save || "Save")}</button><button class="btn ghost" type="button">${v8esc(o.discard || "Discard")}</button></div></div>`,
  sidenote: (o, body) => `<div class="sidenote" role="note">${body || v8esc(o.text || "")}</div>`,
  poll: (o) => {
    const id = "v8-poll-" + Math.random().toString(36).slice(2, 7);
    return `<div class="poll" data-poll><b class="poll-q">${v8esc(o.question || "")}</b>`
      + v8pairs(o.options || "").map(([label, pct], i) => `<label class="poll-opt"><input type="radio" name="${id}" value="${i}"><span class="poll-label">${v8esc(label)}</span><small>${v8esc(pct || "")}%</small><span class="poll-bar" aria-hidden="true"><i style="--w:${Math.max(0, Math.min(100, Number(pct) || 0))}%"></i></span></label>`).join("")
      + `<button class="btn" type="button" data-poll-vote>Vote</button></div>`;
  },
  footnotes: (o, body) => `<ol class="footnotes">${body || String(o.items || "").split(/\s*[;|]\s*/).filter(Boolean).map((x) => `<li>${v8esc(x)}</li>`).join("")}</ol>`,
  sticky: (o, body) => `<div class="op-sticky" style="--top:${v8esc(o.top || "16px")}">${body || (o.text ? `<p class="text">${v8esc(o.text)}</p>` : "")}</div>`,
  chipset: (o) => `<div class="chipset" data-chipset>${String(o.items || "").split(/\s*[;|]\s*/).filter(Boolean).map((x, i) => `<button class="chip" type="button"${i === 0 ? ' aria-pressed="true"' : ""}>${v8esc(x)}${o.removable ? `<span class="chip-x" data-chip-x aria-hidden="true">&times;</span>` : ""}</button>`).join("")}</div>`,
  integration: (o) => `<div class="integration"${o.state ? ` data-state="${v8esc(o.state)}"` : ""}><span class="int-ico" aria-hidden="true">${v8esc(o.icon || "◆")}</span><span class="int-text"><b>${v8esc(o.name || "")}</b>${o.note ? `<small>${v8esc(o.note)}</small>` : ""}</span>${o.value ? `<span class="int-val">${v8esc(o.value)}</span>` : ""}${o.href ? `<a class="int-link" href="${v8esc(o.href)}">${v8esc(o.action || "Open")}</a>` : ""}</div>`,
  autocomplete: (o) => {
    const id = "v8-ac-" + Math.random().toString(36).slice(2, 7);
    const items = String(o.items || "").split(/\s*[;|]\s*/).filter(Boolean);
    return `<div class="autocomplete" data-autocomplete><label class="field"><span>${v8esc(o.label || "Search")}</span><input class="input" type="text" placeholder="${v8esc(o.placeholder || "Type to filter…")}" autocomplete="off" role="combobox" aria-expanded="false" aria-controls="${id}" aria-autocomplete="list"></label><ul class="ac-list" id="${id}" role="listbox" hidden>${items.map((x) => `<li class="ac-item" role="option" tabindex="-1">${v8esc(x)}</li>`).join("")}<li class="ac-empty" hidden>No matches</li></ul></div>`;
  },
  biganswer: (o) => `<div class="biganswer"><span class="ba-word">${v8esc(o.word || "10x")}</span><p class="ba-body">${v8esc(o.body || "")}</p></div>`,
  address: (o) => `<address class="address"><b>${v8esc(o.name || "")}</b>${String(o.lines || "").split(/\s*[;|]\s*/).filter(Boolean).map((x) => `<span>${v8esc(x)}</span>`).join("")}</address>`,
  activity: (o) => `<ul class="activity">${v8pairs(o.items || "").map(([t, w], i) => `<li${i === 0 ? ' class="is-now"' : ""}><span>${v8esc(t)}</span>${w ? `<time>${v8esc(w)}</time>` : ""}</li>`).join("")}</ul>`,
  aspect: (o, body) => `<div class="aspect" style="--ar:${v8esc(o.ratio || "16 / 9")};--tint:${v8esc(o.tint || "var(--sky)")}">${body || (o.text ? `<span>${v8esc(o.text)}</span>` : "")}</div>`,
  range: (o) => {
    const min = Number(o.min) || 0;
    const max = Number(o.max) || 100;
    const lo = Math.max(min, Math.min(max, Number(o.low) || 20));
    const hi = Math.max(lo, Math.min(max, Number(o.high) || 70));
    const pct = (x) => ((x - min) / Math.max(1, max - min) * 100).toFixed(1);
    return `<div class="range" data-range data-min="${min}" data-max="${max}"><div class="range-head"><span>${v8esc(o.label || "Range")}</span><b data-range-out>${lo} - ${hi}</b></div><div class="range-track"><span class="range-fill" style="left:${pct(lo)}%;right:${(100 - Number(pct(hi))).toFixed(1)}%"></span><input class="range-in" type="range" min="${min}" max="${max}" value="${lo}" aria-label="${v8esc(o.label || "Range")} low"><input class="range-in" type="range" min="${min}" max="${max}" value="${hi}" aria-label="${v8esc(o.label || "Range")} high"></div></div>`;
  },
  calendar: (o) => {
    const month = Math.min(12, Math.max(1, Number(o.month) || 12));
    const year = Number(o.year) || 2026;
    const first = new Date(year, month - 1, 1);
    const days = new Date(year, month, 0).getDate();
    const pad = first.getDay();
    const name = first.toLocaleString("en-US", { month: "long" });
    const cells = [];
    for (let i = 0; i < pad; i++) cells.push("<td></td>");
    for (let d = 1; d <= days; d++) cells.push(`<td><button class="cal-day" type="button"${Number(o.day) === d ? ' aria-current="date"' : ""}>${d}</button></td>`);
    while (cells.length % 7) cells.push("<td></td>");
    const rows = Array.from({ length: cells.length / 7 }, (_, r) => `<tr>${cells.slice(r * 7, r * 7 + 7).join("")}</tr>`).join("");
    return `<div class="calendar"><header class="cal-head"><button class="cal-nav" type="button" aria-label="Previous month">\u2039</button><b class="cal-title">${v8esc(name)} ${year}</b><button class="cal-nav" type="button" aria-label="Next month">\u203a</button></header><table class="cal-grid"><thead><tr>${["S", "M", "T", "W", "T", "F", "S"].map((d) => `<th scope="col">${d}</th>`).join("")}</tr></thead><tbody>${rows}</tbody></table></div>`;
  },
  chart: (o) => {
    const vals = String(o.values || "3,5,4,8,6,9,7").split(",").map(Number);
    const hi = Math.max(1, ...vals);
    if (o.kind === "bars") {
      return `<svg class="mini-chart" viewBox="0 0 240 90" role="img" aria-label="${v8esc(o.label || "Chart")}">`
        + vals.map((n, i) => `<rect x="${(i * 240 / vals.length + 2).toFixed(1)}" y="${(90 - n / hi * 90).toFixed(1)}" width="${(240 / vals.length - 4).toFixed(1)}" height="${(n / hi * 90).toFixed(1)}"/>`).join("")
        + `</svg>`;
    }
    const pts = vals.map((n, i) => `${(i / Math.max(1, vals.length - 1) * 240).toFixed(1)},${(90 - n / hi * 90).toFixed(1)}`).join(" ");
    return `<svg class="mini-chart" viewBox="0 0 240 90" role="img" aria-label="${v8esc(o.label || "Chart")}"><polyline points="${pts}"/></svg>`;
  },
  command: (o) => `<div class="v8-command" data-command><input class="input" type="search" placeholder="${v8esc(o.placeholder || "Type a command…")}" aria-label="Commands">`
    + `<div class="cmd-list">${v8pairs(o.items || "").map(([l, h]) => `<a class="cmd-item" href="${v8esc(h || "#")}">${v8esc(l)}</a>`).join("")}</div>`
    + `<p class="cmd-empty" hidden>No matches</p></div>`,
  stepper: (o) => `<div class="v8-stepper" data-stepper data-min="${Number(o.min) || 0}" data-max="${Number(o.max) || 99}">`
    + `<button type="button" data-step="-1" aria-label="Less">&minus;</button><output data-value>${Number(o.value) || 1}</output>`
    + `<button type="button" data-step="1" aria-label="More">+</button></div>`,
  copy: (o) => `<div class="v8-copy"><input class="input" readonly value="${v8esc(o.value || "")}" aria-label="${v8esc(o.label || "Value")}">`
    + `<button class="btn" type="button" data-copy="${v8esc(o.value || "")}">${v8esc(o.text || "Copy")}</button></div>`,
  dropzone: (o) => `<label class="v8-dropzone"><input type="file" multiple class="sr-only"><span class="dz-mark" aria-hidden="true">⇪</span>`
    + `<b>${v8esc(o.title || "Drop files here")}</b><span>${v8esc(o.text || "or click to choose")}</span></label>`,
  "rating-input": (o) => `<div class="rating-input" role="radiogroup" aria-label="${v8esc(o.label || "Rating")}">`
    + [1, 2, 3, 4, 5].map((n) => `<label><input type="radio" name="${v8esc(o.name || "rating")}" value="${n}"${n === Number(o.value) ? " checked" : ""}><span aria-hidden="true">★</span><span class="sr-only">${n}</span></label>`).join("")
    + `</div>`,
  figure: (o) => `<figure class="block-media"><span class="bm-frame" style="--tint:${v8esc(o.tint || "var(--mint)")}">${v8esc(o.mark || "✦")}</span>${o.caption ? `<figcaption>${v8esc(o.caption)}</figcaption>` : ""}</figure>`,
  gallery: (o, body) => `<div class="mini-gallery">${body || String(o.items || "").split(/\s*[;|]\s*/).filter(Boolean).map((x) => `<span class="mg-cell">${v8esc(x)}</span>`).join("")}</div>`,
  masonry: (o, body) => `<div class="mini-masonry">${body || ""}</div>`,
  terminal: (o) => `<pre class="block-terminal" tabindex="0"><header aria-hidden="true"><i></i><i></i><i></i></header><code>${v8esc(o.text || "$ echo hello\nhello")}</code></pre>`,
  log: (o) => `<ol class="block-log">${String(o.items || "").split(";").filter(Boolean).map((x) => `<li>${v8esc(x)}</li>`).join("")}</ol>`,
  tree: (o) => `<ul class="block-tree">${String(o.items || "").split(";").filter(Boolean).map((x) => `<li style="--d:${(x.match(/^\s*/) || [""])[0].length}">${v8esc(x.trim())}</li>`).join("")}</ul>`,
  diff: (o) => `<pre class="block-diff" tabindex="0">${String(o.lines || "").split(";").filter(Boolean).map((l) => `<i data-k="${l[0] === "+" ? "add" : l[0] === "-" ? "del" : "same"}">${v8esc(l)}</i>`).join("\n")}</pre>`,
  json: (o) => {
    let pretty = String(o.text || "{}");
    try { pretty = JSON.stringify(JSON.parse(pretty), null, 2); } catch (_) {}
    return `<pre class="block-json" tabindex="0"><code>${v8esc(pretty)}</code></pre>`;
  },
  otp: (o) => `<div class="otp" role="group" aria-label="${v8esc(o.label || "One-time code")}">${Array.from({ length: Number(o.length) || 6 }, (_, i) => `<input inputmode="numeric" maxlength="1" aria-label="Digit ${i + 1}">`).join("")}</div>`,
  search: (o) => `<label class="field"><span class="sr-only">${v8esc(o.label || "Search")}</span><input class="input" type="search" placeholder="${v8esc(o.placeholder || "Search…")}" aria-label="${v8esc(o.label || "Search")}"></label>`,
  avatars: (o) => `<div class="avatar-row">${String(o.names || "").split(/\s*[;|]\s*/).filter(Boolean).map((n) => `<span class="avatar" title="${v8esc(n)}">${v8esc(n.slice(0, 1).toUpperCase())}</span>`).join("")}${o.more ? `<span class="avatar avatar-more" title="${v8esc(o.more)} more">+${v8esc(o.more)}</span>` : ""}</div>`,
  spacer: (o) => `<div class="spacer" style="--size:${v8esc(o.size || "24px")}" aria-hidden="true"></div>`,
  tabs: (o) => {
    const rows = v8pairs(o.items || "");
    const id = "v8-tabs-" + Math.random().toString(36).slice(2, 7);
    return `<div class="v8-tabs" data-tabs>`
      + `<div class="v8-tablist" role="tablist" aria-label="${v8esc(o.label || "Tabs")}">`
      + rows.map(([t], i) => `<button class="v8-tab" type="button" role="tab" id="${id}-t${i}" aria-controls="${id}-p${i}" aria-selected="${i === 0}" tabindex="${i === 0 ? 0 : -1}">${v8esc(t)}</button>`).join("")
      + `</div>`
      + rows.map(([t, b2], i) => `<div class="v8-tabpanel" role="tabpanel" id="${id}-p${i}" aria-labelledby="${id}-t${i}"${i === 0 ? "" : " hidden"}>${v8esc(b2 || "")}</div>`).join("")
      + `</div>`;
  },
  carousel: (o) => {
    const imgs = String(o.images || "/test/media/photo-1.png|/test/media/photo-2.png").split("|").map((x) => x.trim()).filter(Boolean);
    return `<div class="v8-carousel" data-carousel>`
      + `<div class="v8-track" tabindex="0" role="region" aria-label="${v8esc(o.label || "Carousel")}">`
      + imgs.map((src, i) => `<figure class="v8-slide"><img src="${v8esc(src)}" alt="${v8esc(o.alt || "Slide")} ${i + 1}" loading="lazy"></figure>`).join("")
      + `</div>`
      + `<div class="v8-car-nav"><button class="v8-car-btn" type="button" data-prev aria-label="Previous">‹</button>`
      + `<button class="v8-car-btn" type="button" data-next aria-label="Next">›</button></div></div>`;
  },
  menu: (o) => {
    const id = "v8-menu-" + Math.random().toString(36).slice(2, 7);
    return `<button class="btn" type="button" popovertarget="${id}" aria-haspopup="menu">${v8esc(o.text || "Menu")}</button>`
      + `<div class="v8-pop v8-menu" id="${id}" popover role="menu" aria-label="${v8esc(o.text || "Menu")}">`
      + v8pairs(o.items || "").map(([l, h]) => `<a role="menuitem" href="${v8esc(h || "#")}">${v8esc(l)}</a>`).join("")
      + `</div>`;
  },
  pager: (o) => {
    const pages = Math.max(1, Number(o.pages) || 5);
    const page = Math.min(pages, Math.max(1, Number(o.page) || 1));
    return `<nav class="pager" aria-label="${v8esc(o.label || "Pages")}">`
      + `<a class="pager-arrow" href="#"${page === 1 ? ' aria-disabled="true"' : ""} aria-label="Previous page">‹</a>`
      + Array.from({ length: pages }, (_, i) => i + 1).map((n) => `<a href="#"${n === page ? ' aria-current="page"' : ""} aria-label="Page ${n}">${n}</a>`).join("")
      + `<a class="pager-arrow" href="#"${page === pages ? ' aria-disabled="true"' : ""} aria-label="Next page">›</a></nav>`;
  },
  kv: (o) => `<dl class="kv">${v8pairs(o.items || "").map(([t, d]) => `<div><dt>${v8esc(t)}</dt><dd>${v8esc(d || "")}</dd></div>`).join("")}</dl>`,
  link: (o) => `<a class="text-link" href="${v8esc(o.href || "#")}">${v8esc(o.text || "A link")}</a>`,
  icon: (o) => `<span class="icon" aria-hidden="true" style="--size:${v8esc(o.size || "22px")}">${v8esc(o.name || "✦")}</span>`,
  caption: (o) => `<p class="caption">${v8esc(o.text || "")}</p>`,
  spark: (o) => {
    const vals = String(o.values || "3,5,4,8,6,9,7").split(",").map(Number);
    const hi = Math.max(1, ...vals);
    const pts = vals.map((n, i) => `${(i / Math.max(1, vals.length - 1) * 120).toFixed(1)},${(36 - n / hi * 36).toFixed(1)}`).join(" ");
    return `<svg class="spark" viewBox="0 0 120 36" role="img" aria-label="${v8esc(o.label || "Trend")}"><polyline points="${pts}"/></svg>`;
  },
  bars: (o) => {
    const vals = String(o.values || "4,7,5,9,6").split(",").map(Number);
    const hi = Math.max(1, ...vals);
    return `<div class="mini-bars" role="img" aria-label="${v8esc(o.label || "Bars")}">${vals.map((n) => `<i style="--h:${(n / hi * 100).toFixed(0)}%"></i>`).join("")}</div>`;
  },
  donut: (o) => {
    const pc = Math.max(0, Math.min(100, Number(o.value) || 0));
    return `<div class="mini-donut" role="img" aria-label="${v8esc(o.label || "Value")}: ${pc}%"><svg viewBox="0 0 36 36" aria-hidden="true"><circle cx="18" cy="18" r="15.5"/><circle class="fg" cx="18" cy="18" r="15.5" stroke-dasharray="${(pc * 0.974).toFixed(1)} 100"/></svg><b>${pc}%</b></div>`;
  },
  gauge: (o) => {
    const pc = Math.max(0, Math.min(100, Number(o.value) || 0));
    return `<div class="mini-gauge" role="img" aria-label="${v8esc(o.label || "Gauge")}: ${pc}%"><svg viewBox="0 0 100 54" aria-hidden="true"><path d="M6 50 A44 44 0 0 1 94 50" class="track"/><path d="M6 50 A44 44 0 0 1 94 50" class="fill" style="stroke-dasharray:${(pc / 100 * 138).toFixed(1)} 999"/></svg><b>${pc}%</b></div>`;
  },
  heatmap: (o) => {
    const n = Number(o.weeks) || 12;
    let seed = Number(o.seed) || 3;
    const rnd = () => { seed = (seed * 1664525 + 1013904223) % 4294967296; return seed / 4294967296; };
    return `<div class="mini-heat" role="img" aria-label="${v8esc(o.label || "Activity")}">${Array.from({ length: n * 7 }, () => `<i data-l="${Math.floor(rnd() * 4)}"></i>`).join("")}</div>`;
  },
  popover: (o) => {
    const id = "v8-pop-" + Math.random().toString(36).slice(2, 7);
    return `<button class="btn" type="button" popovertarget="${id}">${v8esc(o.text || "Open popover")}</button>`
      + `<div class="v8-pop" id="${id}" popover>${o.title ? `<b>${v8esc(o.title)}</b>` : ""}<p>${v8esc(o.body || "")}</p></div>`;
  },
  dialog: (o) => {
    const id = "v8-dlg-" + Math.random().toString(36).slice(2, 7);
    return `<button class="btn" type="button" data-dlg-open="${id}">${v8esc(o.text || "Open dialog")}</button>`
      + `<dialog class="v8-dialog" id="${id}" aria-label="${v8esc(o.title || "Dialog")}"><h3 class="h3">${v8esc(o.title || "Dialog")}</h3>`
      + `<p class="text">${v8esc(o.body || "")}</p><button class="btn" type="button" data-dlg-close>Close</button></dialog>`;
  },
  toast: (o) => `<div class="toast"${o.tone ? ` data-tone="${v8esc(o.tone)}"` : ""} role="status">${v8esc(o.text || "Saved quietly")}</div>`,
  popconfirm: (o) => {
    const id = "v8-pc-" + Math.random().toString(36).slice(2, 7);
    return `<button class="btn" type="button" popovertarget="${id}">${v8esc(o.text || "Delete")}</button>`
      + `<div class="v8-pop" id="${id}" popover><b>${v8esc(o.title || "Are you sure?")}</b><div class="cluster"><button class="btn" type="button">Yes</button><button class="btn ghost" type="button">No</button></div></div>`;
  },
  status: (o) => `<span class="status"${o.state ? ` data-state="${v8esc(o.state)}"` : ""}><i aria-hidden="true"></i>${v8esc(o.text || "")}</span>`,
  delta: (o) => `<span class="delta" data-dir="${v8esc(o.dir || "up")}">${o.dir === "down" ? "↓" : "↑"} ${v8esc(o.text || "")}</span>`,
  bignum: (o) => `<div class="bignum"><b>${v8esc(o.value || "")}</b><span>${v8esc(o.label || "")}</span></div>`,
  swatches: (o) => `<div class="swatches">${String(o.items || "").split(/\s*[;|]\s*/).filter(Boolean).map((c) => `<span class="swatch" style="--c:${v8esc(c)}" title="${v8esc(c)}"></span>`).join("")}</div>`,
  keys: (o) => `<div class="keys">${v8pairs(o.items || "").map(([k, l]) => `<div class="key-row"><span>${v8esc(l)}</span><span class="key-combo">${String(k).split("+").map((x) => `<kbd class="kbd">${v8esc(x.trim())}</kbd>`).join("")}</span></div>`).join("")}</div>`,
  profile: (o) => `<div class="profile"><span class="avatar" aria-hidden="true">${v8esc((o.name || "?").slice(0, 1).toUpperCase())}</span><div><b>${v8esc(o.name || "")}</b><span>${v8esc(o.role || "")}</span></div></div>`,
  testimonial: (o) => `<figure class="testimonial"><blockquote>${v8esc(o.text || "")}</blockquote><figcaption>- ${v8esc(o.cite || "")}</figcaption></figure>`,
  pricing: (o) => `<div class="pricing"><b>${v8esc(o.title || "Plan")}</b><div class="price">${v8esc(o.price || "")}<small>${v8esc(o.per || "")}</small></div><ul>${String(o.features || "").split(/\s*[;|]\s*/).filter(Boolean).map((x) => `<li>${v8esc(x)}</li>`).join("")}</ul></div>`,
  toolbar: (o, body) => `<div class="toolbar" role="toolbar" aria-label="${v8esc(o.label || "Tools")}">${body || ""}</div>`,
  error: (o) => `<div class="block-error"><b>${v8esc(o.code || "404")}</b><h2 class="h2">${v8esc(o.title || "Not found")}</h2><p>${v8esc(o.text || "")}</p>${o.href ? `<a class="btn" href="${v8esc(o.href)}">${v8esc(o.link || "Go home")}</a>` : ""}</div>`,
  video: (o) => `<figure class="block-media"><video class="bm-video" controls playsinline preload="metadata"${o.poster ? ` poster="${v8esc(o.poster)}"` : ""} src="${v8esc(o.src || "/test/media/clip-1.mp4")}"></video>${o.caption ? `<figcaption>${v8esc(o.caption)}</figcaption>` : ""}</figure>`,
  audio: (o) => `<audio controls preload="metadata" src="${v8esc(o.src || "/test/media/tone.wav")}" aria-label="${v8esc(o.label || "Audio")}"></audio>`,
  embed: (o) => `<figure class="embed" style="--ar:${v8esc(o.ratio || "16 / 9")}"><iframe src="${v8esc(o.src || "about:blank")}" title="${v8esc(o.title || "Embedded content")}" loading="lazy"></iframe>${o.caption ? `<figcaption>${v8esc(o.caption)}</figcaption>` : ""}</figure>`,
  lightbox: (o) => {
    const id = "v8-lb-" + Math.random().toString(36).slice(2, 7);
    return `<button class="btn" type="button" data-lb-open="${id}">${v8esc(o.text || "Open the photo")}</button>`
      + `<dialog class="lb-dialog" id="${id}" aria-label="${v8esc(o.title || "The photo")}">`
      + `<img class="lb-img" src="${v8esc(o.src || "/test/media/photo-1.png")}" alt="${v8esc(o.alt || o.caption || "")}" loading="lazy">`
      + `<div class="lb-bar"><span>${v8esc(o.caption || "")}</span><button class="btn" type="button" data-lb-close>Close</button></div></dialog>`;
  },
  statband: (o) => `<div class="statband">${v8pairs(o.items || "").map(([n, l]) => `<div><b>${v8esc(n)}</b><span>${v8esc(l || "")}</span></div>`).join("")}</div>`,
  form: (o, body) => `<form class="block-form"${o.action ? ` action="${v8esc(o.action)}"` : ""} method="${v8esc(o.method || "get")}">${body || ""}</form>`,
  submit: (o) => `<button class="btn" type="submit">${v8esc(o.text || "Submit")}</button>`,
  textarea: (o) => `<label class="field"><span>${v8esc(o.label || "Message")}</span><textarea rows="${Number(o.rows) || 4}" name="${v8esc(o.name || "")}" placeholder="${v8esc(o.placeholder || "")}">${v8esc(o.value || "")}</textarea></label>`,
  select: (o) => `<label class="field"><span>${v8esc(o.label || "Choose")}</span><select class="input" name="${v8esc(o.name || "")}">${v8pairs(o.options || "").map(([l, v2]) => `<option value="${v8esc(v2 || l)}">${v8esc(l)}</option>`).join("")}</select></label>`,
  switch: (o) => `<label class="switch-row"><input type="checkbox" role="switch"${o.checked !== undefined ? " checked" : ""}><span>${v8esc(o.label || "")}</span></label>`,
  radio: (o) => `<div class="radio-group" role="radiogroup" aria-label="${v8esc(o.label || "Choose one")}">${String(o.items || "").split(/\s*[;|]\s*/).filter(Boolean).map((x, i2) => `<label class="check-row"><input type="radio" name="${v8esc(o.name || "r")}"${i2 === 0 ? " checked" : ""}><span>${v8esc(x)}</span></label>`).join("")}</div>`,
  slider: (o) => `<label class="field"><span>${v8esc(o.label || "Value")}</span><input class="slider" type="range" min="${Number(o.min) || 0}" max="${Number(o.max) || 100}" value="${Number(o.value) || 50}" name="${v8esc(o.name || "")}"></label>`,
  spinner: (o) => `<span class="spinner" role="status">${v8esc(o.text || "Loading…")}</span>`,
  skeleton: (o) => `<span class="skeleton" style="--w:${v8esc(o.width || "60%")};--h:${v8esc(o.height || "14px")}" aria-hidden="true"></span>`,
  empty: (o) => `<div class="block-empty"><span class="empty-ico be-mark" aria-hidden="true">${v8esc(o.mark || "∅")}</span><b>${v8esc(o.title || "Nothing here")}</b>${o.text ? `<p>${v8esc(o.text)}</p>` : ""}</div>`,
  kpi: (o) => `<div class="kpi"><small>${v8esc(o.label || "")}</small><b>${v8esc(o.value || "")}</b>${o.note ? `<span>${v8esc(o.note)}</span>` : ""}</div>`,
  banner: (o) => `<div class="banner" role="status"><span>${v8esc(o.text || "")}</span>${o.action ? `<a class="banner-act" href="${v8esc(o.href || "#")}">${v8esc(o.action)}</a>` : ""}</div>`,
  heading: (o) => {
    const h = Math.min(6, Math.max(1, Number(o.level) || 2));
    return `<h${h} class="h${h === 1 ? "1" : h === 2 ? "2" : "3"}">${v8esc(o.text || "")}</h${h}>`;
  },
  divider: (o) => `<div class="divider" role="separator">${o.label ? `<span>${v8esc(o.label)}</span>` : ""}</div>`,
  chips: (o) => `<div class="cluster">${String(o.items || "").split(/\s*[;|]\s*/).filter(Boolean).map((x) => `<span class="tag">${v8esc(x)}</span>`).join("")}</div>`,
  rating: (o) => {
    const v = Math.max(0, Math.min(5, Number(o.value) || 0));
    return `<span class="rating" role="img" aria-label="${v} of 5">${[1, 2, 3, 4, 5].map((n) => `<span${n <= v ? ' class="on"' : ""}>★</span>`).join("")}</span>`;
  },
  meter: (o) => {
    const v = Math.max(0, Math.min(100, Number(o.value) || 0));
    return `<div class="meter-row"><span>${v8esc(o.label || "")}</span><div class="progress"><span style="--v:${v}%"></span></div><b>${v}%</b></div>`;
  },
  columns: (o, body) => `<div class="block-columns">${body || `<p>${v8esc(o.text || "")}</p>`}</div>`,
  aside: (o, body) => `<div class="block-aside" role="note"><b>${v8esc(o.title || "")}</b>${o.text ? `<p>${v8esc(o.text)}</p>` : body || ""}</div>`,
  mark: (o) => `<p class="text"><mark>${v8esc(o.text || "")}</mark></p>`,
  actions: (o, body) => `<div class="cluster block-actions">${body || ""}</div>`,
  picture: (o) => `<figure class="block-media"><img class="bm-img" src="${v8esc(o.src || "/test/media/photo-1.png")}" alt="${v8esc(o.alt || "")}" loading="lazy">${o.caption ? `<figcaption>${v8esc(o.caption)}</figcaption>` : ""}</figure>`,
  toc: (o) => `<nav class="block-toc" data-toc aria-label="${v8esc(o.label || "On this page")}"><h2 class="h3">${v8esc(o.label || "On this page")}</h2><ol></ol></nav>`,
  breadcrumb: (o) => `<nav class="crumbs" aria-label="Breadcrumb">${String(o.items || "").split(/\s*[;|]\s*/).filter(Boolean).map((x, i2, all) => i2 === all.length - 1 ? `<span aria-current="page">${v8esc(x)}</span>` : `<a href="#">${v8esc(x)}</a><i aria-hidden="true">/</i>`).join("")}</nav>`,
};

/* ── the one-line language: name key="value" … , nested by indentation ── */
const parseLine = (raw) => {
  const line = raw.trim();
  if (!line || line.startsWith("#")) return null;
  const name = (line.match(/^[a-z][a-z0-9-]*/i) || [null])[0];
  if (!name) return null;
  const attrs = {};
  const re = /([a-z-]+)=(?:"([^"]*)"|'([^']*)'|(\S+))/gi;
  let m;
  while ((m = re.exec(line))) attrs[m[1].toLowerCase()] = m[2] ?? m[3] ?? m[4] ?? "";
  return { name: name.toLowerCase(), attrs, children: [] };
};

const parse = (src) => {
  const root = { name: "root", attrs: {}, children: [] };
  const stack = [{ node: root, indent: -1 }];
  String(src ?? "").split("\n").forEach((line) => {
    const indent = line.match(/^[ \t]*/)[0].replace(/\t/g, "  ").length;
    const node = parseLine(line);
    if (!node) return;
    while (stack.length > 1 && indent <= stack[stack.length - 1].indent) stack.pop();
    stack[stack.length - 1].node.children.push(node);
    stack.push({ node, indent });
  });
  return root;
};

const render = (node) => {
  if (node.name === "root") return node.children.map(render).join("");
  const fn = blocks[node.name];
  const body = node.children.length ? node.children.map(render).join("") : "";
  if (!fn) return `<div class="unknown" data-block="${v8esc(node.name)}">${body}</div>`;
  return fn(node.attrs, body);
};

/* ── assembly: a page of pre-written blocks ───────────────────────────── */
const assemble = (root = document) => {
  root.querySelectorAll('script[type="text/ldl"], [data-ldl]').forEach((src) => {
    if (src.__ldl) return;
    src.__ldl = true;
    const text = src.tagName === "SCRIPT" ? src.textContent : src.innerHTML;
    const html = render(parse(text));
    if (src.tagName === "SCRIPT") src.replaceWith(document.createRange().createContextualFragment(html));
    else src.innerHTML = html;
  });
  root.querySelectorAll("[data-audio-player]").forEach((box) => {
    if (box.__ap) return;
    box.__ap = true;
    const audio = box.querySelector("[data-ap-audio]");
    const btn = box.querySelector("[data-ap-toggle]");
    const seek = box.querySelector("[data-ap-seek]");
    const time = box.querySelector("[data-ap-time]");
    if (!audio || !btn) return;
    const fmt = (t) => {
      if (!isFinite(t)) return "0:00";
      return Math.floor(t / 60) + ":" + String(Math.floor(t % 60)).padStart(2, "0");
    };
    btn.addEventListener("click", () => {
      if (audio.paused) {
        const pr = audio.play();
        if (pr && pr.catch) pr.catch(() => {});
      } else audio.pause();
    });
    audio.addEventListener("play", () => { btn.textContent = "\u275a\u275a"; btn.setAttribute("aria-label", "Pause"); });
    audio.addEventListener("pause", () => { btn.textContent = "\u25b6"; btn.setAttribute("aria-label", "Play"); });
    audio.addEventListener("timeupdate", () => {
      if (time) time.textContent = fmt(audio.currentTime);
      if (seek && audio.duration) seek.value = String(audio.currentTime / audio.duration * 100);
    });
    if (seek) seek.addEventListener("input", () => { if (audio.duration) audio.currentTime = seek.value / 100 * audio.duration; });
  });
  root.querySelectorAll(".sig-canvas").forEach((cv) => {
    if (cv.__sg) return;
    cv.__sg = true;
    const ctx = cv.getContext("2d");
    if (!ctx) return;
    ctx.lineWidth = 2.5;
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    ctx.strokeStyle = getComputedStyle(cv).color || "#111";
    let on = false;
    const pt = (e) => {
      const r = cv.getBoundingClientRect();
      return [(e.clientX - r.left) * cv.width / r.width, (e.clientY - r.top) * cv.height / r.height];
    };
    cv.addEventListener("pointerdown", (e) => {
      on = true;
      try { cv.setPointerCapture(e.pointerId); } catch (_) {}
      const p = pt(e);
      ctx.beginPath();
      ctx.moveTo(p[0], p[1]);
    });
    cv.addEventListener("pointermove", (e) => {
      if (!on) return;
      const p = pt(e);
      ctx.lineTo(p[0], p[1]);
      ctx.stroke();
    });
    const stop = () => { on = false; };
    cv.addEventListener("pointerup", stop);
    cv.addEventListener("pointercancel", stop);
    const box = cv.closest(".sig");
    const clr = box ? box.querySelector("[data-sig-clear]") : null;
    if (clr) clr.addEventListener("click", () => ctx.clearRect(0, 0, cv.width, cv.height));
  });
  root.querySelectorAll("[data-magnetic]").forEach((b) => {
    if (b.__mg) return;
    b.__mg = true;
    b.addEventListener("pointermove", (e) => {
      const r = b.getBoundingClientRect();
      const dx = (e.clientX - (r.left + r.width / 2)) / r.width * 10;
      const dy = (e.clientY - (r.top + r.height / 2)) / r.height * 10;
      b.style.transform = `translate(${dx.toFixed(1)}px, ${dy.toFixed(1)}px)`;
    });
    b.addEventListener("pointerleave", () => { b.style.transform = ""; });
  });
  root.querySelectorAll("[data-scramble]").forEach((el) => {
    if (el.__sc) return;
    el.__sc = true;
    const final = el.getAttribute("data-scramble") || el.textContent;
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const chars = "!<>-_/[]{}-=+*^?#";
    let frame = 0;
    const total = Math.max(8, final.length * 2);
    const iv = setInterval(() => {
      frame++;
      el.textContent = final.split("").map((ch, i) => (ch === " " ? " " : i < frame / 2 ? ch : chars[Math.floor(Math.random() * chars.length)])).join("");
      if (frame >= total) { clearInterval(iv); el.textContent = final; }
    }, 40);
  });
  root.querySelectorAll("[data-theme-set]").forEach((b) => {
    const box = b.closest(".themeswitch");
    if (!box || box.__ts) return;
    box.__ts = true;
    const sync = () => {
      const cur = document.documentElement.dataset.theme || "auto";
      box.querySelectorAll("[data-theme-set]").forEach((x) => x.setAttribute("aria-pressed", String(x.getAttribute("data-theme-set") === cur)));
    };
    box.addEventListener("click", (e) => {
      const x = e.target.closest("[data-theme-set]");
      if (!x) return;
      const name = x.getAttribute("data-theme-set");
      if (name === "auto") delete document.documentElement.dataset.theme;
      else document.documentElement.dataset.theme = name;
      sync();
    });
    sync();
  });
  root.querySelectorAll("[data-tilt]").forEach((box) => {
    if (box.__tl) return;
    box.__tl = true;
    box.addEventListener("pointermove", (e) => {
      const r = box.getBoundingClientRect();
      const px = (e.clientX - r.left) / r.width - 0.5;
      const py = (e.clientY - r.top) / r.height - 0.5;
      box.style.transform = `perspective(600px) rotateX(${(-py * 10).toFixed(2)}deg) rotateY(${(px * 10).toFixed(2)}deg)`;
    });
    box.addEventListener("pointerleave", () => { box.style.transform = ""; });
  });
  root.querySelectorAll("[data-spotlight]").forEach((box) => {
    if (box.__sp) return;
    box.__sp = true;
    box.addEventListener("pointermove", (e) => {
      const r = box.getBoundingClientRect();
      box.style.setProperty("--mx", (e.clientX - r.left) + "px");
      box.style.setProperty("--my", (e.clientY - r.top) + "px");
      box.classList.add("is-lit");
    });
    box.addEventListener("pointerleave", () => box.classList.remove("is-lit"));
  });
  root.querySelectorAll("[data-zoom]").forEach((st) => {
    if (st.__zm) return;
    st.__zm = true;
    const img = st.querySelector("img");
    const lens = st.querySelector(".zoom-lens");
    if (!img || !lens) return;
    lens.style.backgroundImage = `url("${st.getAttribute("data-src") || img.src}")`;
    st.addEventListener("pointermove", (e) => {
      const r = st.getBoundingClientRect();
      const x = e.clientX - r.left;
      const y = e.clientY - r.top;
      const lw = lens.offsetWidth || 130;
      const lh = lens.offsetHeight || 130;
      lens.style.left = x + "px";
      lens.style.top = y + "px";
      lens.style.backgroundSize = r.width * 2 + "px " + r.height * 2 + "px";
      lens.style.backgroundPosition = `${lw / 2 - x * 2}px ${lh / 2 - y * 2}px`;
      lens.style.opacity = "1";
    });
    st.addEventListener("pointerleave", () => { lens.style.opacity = "0"; });
  });
  root.querySelectorAll("[data-timer]").forEach((box) => {
    if (box.__tm) return;
    box.__tm = true;
    const disp = box.querySelector(".timer-display");
    const laps = box.querySelector(".timer-laps");
    const go = box.querySelector("[data-timer-go]");
    let t = 0;
    let iv = null;
    const fmt = (ms) => {
      const m = Math.floor(ms / 60000);
      const sec = Math.floor((ms % 60000) / 1000);
      const d = Math.floor((ms % 1000) / 100);
      return String(m).padStart(2, "0") + ":" + String(sec).padStart(2, "0") + "." + d;
    };
    box.addEventListener("click", (e) => {
      if (e.target.closest("[data-timer-go]") && go) {
        if (iv) { clearInterval(iv); iv = null; go.textContent = "Start"; }
        else {
          const at = Date.now() - t;
          iv = setInterval(() => { t = Date.now() - at; if (disp) disp.textContent = fmt(t); }, 100);
          go.textContent = "Pause";
        }
      }
      if (e.target.closest("[data-timer-lap]") && laps && disp) {
        const li = document.createElement("li");
        li.textContent = disp.textContent;
        laps.prepend(li);
      }
      if (e.target.closest("[data-timer-reset]")) {
        if (iv) { clearInterval(iv); iv = null; }
        t = 0;
        if (disp) disp.textContent = fmt(0);
        if (laps) laps.innerHTML = "";
        if (go) go.textContent = "Start";
      }
    });
  });
  root.querySelectorAll("[data-tagsinput]").forEach((box) => {
    if (box.__ti) return;
    box.__ti = true;
    const tags = box.querySelector(".ti-tags");
    const input = box.querySelector(".ti-input");
    if (!tags || !input) return;
    const add = (v) => {
      const t = String(v || "").trim();
      if (!t) return;
      const tag = document.createElement("span");
      tag.className = "ti-tag";
      tag.textContent = t;
      const x = document.createElement("button");
      x.type = "button";
      x.className = "ti-x";
      x.setAttribute("aria-label", "Remove " + t);
      x.setAttribute("data-ti-x", "");
      x.textContent = "\u00d7";
      tag.appendChild(x);
      tags.appendChild(tag);
    };
    input.addEventListener("keydown", (e) => {
      if (e.key === "Enter" && input.value.trim()) {
        e.preventDefault();
        add(input.value);
        input.value = "";
      } else if (e.key === "Backspace" && !input.value && tags.lastElementChild) {
        tags.lastElementChild.remove();
      }
    });
    tags.addEventListener("click", (e) => {
      const x = e.target.closest("[data-ti-x]");
      if (!x) return;
      const tag = x.closest(".ti-tag");
      if (tag) tag.remove();
    });
  });
  root.querySelectorAll("[data-inline-edit]").forEach((box) => {
    if (box.__ie) return;
    box.__ie = true;
    const t = box.querySelector(".ie-text");
    if (!t) return;
    const start = () => { if (t.isContentEditable) return; t.contentEditable = "true"; t.focus(); };
    const stop = () => { if (!t.isContentEditable) return; t.contentEditable = "false"; };
    t.addEventListener("click", start);
    t.addEventListener("focus", start);
    t.addEventListener("blur", stop);
    t.addEventListener("keydown", (e) => {
      if (e.key === "Enter") { e.preventDefault(); t.blur(); }
      else if (e.key === "Escape") { e.preventDefault(); t.blur(); }
    });
  });
  root.querySelectorAll("[data-flip]").forEach((b) => {
    if (b.__fl) return;
    b.__fl = true;
    b.addEventListener("click", () => b.classList.toggle("is-flipped"));
  });
  root.querySelectorAll("[data-filterbar]").forEach((box) => {
    if (box.__fb) return;
    box.__fb = true;
    const input = box.querySelector(".filterbar-input");
    const count = box.querySelector("[data-count]");
    const clear = box.querySelector("[data-clear]");
    const list = box.nextElementSibling;
    if (!input || !list) return;
    const items = [...list.querySelectorAll(".filter-item")];
    const run = () => {
      const q = input.value.trim().toLowerCase();
      let n = 0;
      items.forEach((it) => { const hit = !q || it.textContent.toLowerCase().includes(q); it.hidden = !hit; if (hit) n++; });
      if (count) count.textContent = n;
      if (clear) clear.hidden = !q;
    };
    input.addEventListener("input", run);
    if (clear) clear.addEventListener("click", () => { input.value = ""; run(); input.focus(); });
  });
  root.querySelectorAll(".editor").forEach((box) => {
    if (box.__ed) return;
    box.__ed = true;
    const body = box.querySelector(".ed-body");
    box.querySelectorAll("[data-cmd]").forEach((b) => b.addEventListener("click", () => {
      if (!body) return;
      body.focus();
      const cmd = b.getAttribute("data-cmd");
      if (document.execCommand) {
        try { document.execCommand(cmd, false, null); } catch (_) {}
      }
    }));
  });
  root.querySelectorAll("[data-draglist]").forEach((list) => {
    if (list.__dl) return;
    list.__dl = true;
    let from = null;
    list.addEventListener("dragstart", (e) => {
      const li = e.target.closest(".dl-item");
      if (!li) return;
      from = li;
      li.classList.add("is-dragging");
      if (e.dataTransfer) { e.dataTransfer.effectAllowed = "move"; try { e.dataTransfer.setData("text/plain", ""); } catch (_) {} }
    });
    list.addEventListener("dragend", () => {
      if (from) from.classList.remove("is-dragging");
      from = null;
    });
    list.addEventListener("dragover", (e) => {
      e.preventDefault();
      const to = e.target.closest(".dl-item");
      if (!to || !from || to === from) return;
      const r = to.getBoundingClientRect();
      list.insertBefore(from, e.clientY > r.top + r.height / 2 ? to.nextSibling : to);
    });
  });
  root.querySelectorAll("[data-ctx-zone]").forEach((zone) => {
    if (zone.__cz) return;
    zone.__cz = true;
    const menu = document.getElementById(zone.getAttribute("data-ctx-zone"));
    if (!menu) return;
    const openAt = (x, y) => {
      menu.style.left = Math.max(8, Math.min(x, innerWidth - 200)) + "px";
      menu.style.top = Math.max(8, Math.min(y, innerHeight - 160)) + "px";
      if (menu.showPopover) menu.showPopover();
    };
    zone.addEventListener("contextmenu", (e) => { e.preventDefault(); openAt(e.clientX, e.clientY); });
    zone.addEventListener("keydown", (e) => {
      if (e.key === "ContextMenu" || (e.shiftKey && e.key === "F10")) {
        e.preventDefault();
        const r = zone.getBoundingClientRect();
        openAt(r.left + 12, r.top + 12);
      }
    });
  });
  root.querySelectorAll("[data-colorpick]").forEach((box) => {
    if (box.__cp) return;
    box.__cp = true;
    const sw = box.querySelector(".cp-swatch");
    const txt = box.querySelector(".cp-text");
    if (!sw || !txt) return;
    sw.addEventListener("input", () => { txt.value = sw.value; });
    txt.addEventListener("change", () => { if (/^#[0-9a-f]{6}$/i.test(txt.value)) sw.value = txt.value; });
  });
  root.querySelectorAll("[data-poll]").forEach((box) => {
    if (box.__pl) return;
    box.__pl = true;
    const btn = box.querySelector("[data-poll-vote]");
    if (!btn) return;
    btn.addEventListener("click", () => {
      box.classList.add("is-voted");
      box.querySelectorAll("input").forEach((i) => { i.disabled = true; });
      btn.disabled = true;
    });
  });
  root.querySelectorAll("[data-chipset]").forEach((box) => {
    if (box.__cs) return;
    box.__cs = true;
    box.addEventListener("click", (e) => {
      const chip = e.target.closest(".chip");
      if (!chip) return;
      if (e.target.closest("[data-chip-x]")) { chip.remove(); return; }
      chip.setAttribute("aria-pressed", chip.getAttribute("aria-pressed") === "true" ? "false" : "true");
    });
  });
  root.querySelectorAll("[data-autocomplete]").forEach((box) => {
    if (box.__ac) return;
    box.__ac = true;
    const input = box.querySelector("input");
    const list = box.querySelector(".ac-list");
    const items = [...list.querySelectorAll(".ac-item")];
    const empty = list.querySelector(".ac-empty");
    const show = (on) => { list.hidden = !on; input.setAttribute("aria-expanded", String(on)); };
    const filt = () => {
      const q = input.value.trim().toLowerCase();
      let n = 0;
      items.forEach((it) => { const hit = !q || it.textContent.toLowerCase().includes(q); it.hidden = !hit; if (hit) n++; });
      if (empty) empty.hidden = n > 0;
      show(n > 0 && document.activeElement === input);
    };
    input.addEventListener("input", filt);
    input.addEventListener("focus", filt);
    input.addEventListener("keydown", (e) => { if (e.key === "Escape") { show(false); input.blur(); } });
    list.addEventListener("mousedown", (e) => e.preventDefault());
    list.addEventListener("click", (e) => {
      const it = e.target.closest(".ac-item");
      if (!it) return;
      input.value = it.textContent;
      filt();
      input.focus();
    });
    input.addEventListener("blur", () => setTimeout(() => show(false), 120));
  });
  root.querySelectorAll("[data-range]").forEach((box) => {
    if (box.__rg) return;
    box.__rg = true;
    const ins = [...box.querySelectorAll(".range-in")];
    const fill = box.querySelector(".range-fill");
    const out = box.querySelector("[data-range-out]");
    const min = Number(box.getAttribute("data-min")) || 0;
    const max = Number(box.getAttribute("data-max")) || 100;
    const sync = (moved) => {
      let lo = Number(ins[0].value);
      let hi = Number(ins[1].value);
      if (lo > hi) {
        if (moved === 0) lo = hi;
        else hi = lo;
        ins[0].value = lo;
        ins[1].value = hi;
      }
      const p = (x) => (x - min) / Math.max(1, max - min) * 100;
      fill.style.left = p(lo) + "%";
      fill.style.right = (100 - p(hi)) + "%";
      out.textContent = lo + " - " + hi;
    };
    ins.forEach((el, i) => el.addEventListener("input", () => sync(i)));
  });
  root.querySelectorAll("[data-alert-x]").forEach((b) => {
    if (b.__ax) return;
    b.__ax = true;
    b.addEventListener("click", () => { const a = b.closest(".alert"); if (a) a.remove(); });
  });
  root.querySelectorAll("[data-compare]").forEach((box) => {
    if (box.__cmp) return;
    box.__cmp = true;
    const range = box.querySelector("input[type=range]");
    if (!range) return;
    const set = () => box.style.setProperty("--pos", range.value + "%");
    range.addEventListener("input", set);
    set();
  });
  root.querySelectorAll("[data-command]").forEach((box) => {
    if (box.__cmd) return;
    box.__cmd = true;
    const input = box.querySelector("input");
    const items = [...box.querySelectorAll(".cmd-item")];
    const empty = box.querySelector(".cmd-empty");
    input.addEventListener("input", () => {
      const q = input.value.trim().toLowerCase();
      let n = 0;
      items.forEach((it) => { const hit = !q || it.textContent.toLowerCase().includes(q); it.hidden = !hit; if (hit) n++; });
      if (empty) empty.hidden = n > 0;
    });
  });
  root.querySelectorAll("[data-stepper]").forEach((box) => {
    if (box.__st) return;
    box.__st = true;
    const out = box.querySelector("[data-value]");
    const min = Number(box.getAttribute("data-min")) || 0;
    const max = Number(box.getAttribute("data-max")) || 99;
    box.addEventListener("click", (e) => {
      const b = e.target.closest("[data-step]");
      if (!b) return;
      const n = Math.max(min, Math.min(max, (Number(out.textContent) || 0) + Number(b.getAttribute("data-step"))));
      out.textContent = n;
    });
  });
  root.querySelectorAll("[data-copy]").forEach((b) => {
    if (b.__cp) return;
    b.__cp = true;
    b.addEventListener("click", () => {
      const v = b.getAttribute("data-copy") || "";
      const done = () => {
        const old = b.textContent;
        b.textContent = "Copied";
        setTimeout(() => { b.textContent = old; }, 1200);
      };
      if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(v).then(done, done);
      else done();
    });
  });
  root.querySelectorAll("[data-tabs]").forEach((box) => {
    if (box.__tabs) return;
    box.__tabs = true;
    const tabs = [...box.querySelectorAll('[role="tab"]')];
    const panes = [...box.querySelectorAll('[role="tabpanel"]')];
    const pick = (i, focus) => {
      tabs.forEach((t, j) => { t.setAttribute("aria-selected", String(j === i)); t.tabIndex = j === i ? 0 : -1; });
      panes.forEach((p2, j) => { p2.hidden = j !== i; });
      if (focus && tabs[i]) tabs[i].focus();
    };
    tabs.forEach((t, i) => t.addEventListener("click", () => pick(i)));
    box.querySelector(".v8-tablist").addEventListener("keydown", (e) => {
      const i = tabs.indexOf(document.activeElement);
      if (e.key !== "ArrowRight" && e.key !== "ArrowLeft" && e.key !== "Home" && e.key !== "End") return;
      e.preventDefault();
      const n = e.key === "ArrowRight" ? (i + 1) % tabs.length : e.key === "ArrowLeft" ? (i - 1 + tabs.length) % tabs.length : e.key === "Home" ? 0 : tabs.length - 1;
      pick(n, true);
    });
  });
  root.querySelectorAll("[data-carousel]").forEach((box) => {
    if (box.__car) return;
    box.__car = true;
    const track = box.querySelector(".v8-track");
    const prev = box.querySelector("[data-prev]"), next = box.querySelector("[data-next]");
    const slide = () => (track.firstElementChild ? track.firstElementChild.getBoundingClientRect().width + 12 : 300);
    if (prev) prev.addEventListener("click", () => track.scrollBy({ left: -slide(), behavior: "smooth" }));
    if (next) next.addEventListener("click", () => track.scrollBy({ left: slide(), behavior: "smooth" }));
  });
  root.querySelectorAll("[data-dlg-open]").forEach((b) => {
    if (b.__dg) return;
    b.__dg = true;
    b.addEventListener("click", () => {
      const d = document.getElementById(b.getAttribute("data-dlg-open"));
      if (d && d.showModal) d.showModal();
    });
  });
  root.querySelectorAll("[data-dlg-close]").forEach((b) => {
    if (b.__dg) return;
    b.__dg = true;
    b.addEventListener("click", () => { const d = b.closest("dialog"); if (d) d.close(); });
  });
  root.querySelectorAll("[data-lb-open]").forEach((b) => {
    if (b.__lb) return;
    b.__lb = true;
    b.addEventListener("click", () => {
      const d = document.getElementById(b.getAttribute("data-lb-open"));
      if (d && d.showModal) d.showModal();
    });
  });
  root.querySelectorAll("[data-lb-close]").forEach((b) => {
    if (b.__lb) return;
    b.__lb = true;
    b.addEventListener("click", () => { const d = b.closest("dialog"); if (d) d.close(); });
  });
  document.dispatchEvent(new CustomEvent("lrdl8:assembled"));
  // the toc reads the page it ended up in
  root.querySelectorAll("[data-toc]").forEach((nav) => {
    if (nav.__toc) return;
    nav.__toc = true;
    const ol = nav.querySelector("ol");
    if (!ol) return;
    document.querySelectorAll("main section[id]").forEach((sec) => {
      const h = sec.querySelector("h1, h2, h3");
      const li = document.createElement("li");
      li.innerHTML = `<a href="#${v8esc(sec.id)}">${v8esc(sec.getAttribute("data-title") || (h ? h.textContent.trim() : sec.id))}</a>`;
      ol.appendChild(li);
    });
    // the current section by position - correct at the ends, where a
    // middle-band observer can never reach the last section
    const secs = [...document.querySelectorAll("main section[id]")];
    const linksTo = new Map();
    ol.querySelectorAll("a").forEach((a) => linksTo.set(a.getAttribute("href").slice(1), a));
    let ticking = false;
    const update = () => {
      ticking = false;
      let cur = null;
      secs.forEach((sec) => { if (sec.getBoundingClientRect().top <= innerHeight * 0.4) cur = sec.id; });
      if (secs.length && scrollY + innerHeight >= document.documentElement.scrollHeight - 2) cur = secs[secs.length - 1].id;
      linksTo.forEach((a, id) => { if (id === cur) a.setAttribute("aria-current", "page"); else a.removeAttribute("aria-current"); });
    };
    addEventListener("scroll", () => {
      if (ticking) return;
      ticking = true;
      requestAnimationFrame(update);
    }, { passive: true });
    update();
  });
};

/* ── the dodging bar: it measures itself and moves what does not fit ──── */
class LrdlBar extends HTMLElement {
  connectedCallback() {
    if (this.__built) return;
    this.__built = true;
    // the items: a row that starts with ">" is a child of the row before it
    this.items = [];
    v8pairs(this.getAttribute("items") || "").forEach(([l, h]) => {
      const depth = (l.match(/^>+/) || [""])[0].length;
      const node = { label: l.replace(/^>+\s*/, ""), href: h || "#", children: [], el: null, sub: null };
      if (!depth) { this.items.push(node); return; }
      let parent = this.items[this.items.length - 1];
      for (let k = 1; k < depth && parent; k++) parent = parent.children.length ? parent.children[parent.children.length - 1] : null;
      if (parent) parent.children.push(node);
    });
    this.build();
    this.wire();
  }

  build() {
    const brand = this.getAttribute("brand") || "";
    const uid = "v8-bar-" + Math.random().toString(36).slice(2, 7);
    this.menuId = uid + "-menu";
    this.settingsId = uid + "-set";
    const chip = (attr, n) => '<button class="bar-set-chip" type="button" ' + attr + '="' + n + '" aria-pressed="false">' + n + '</button>';
    this.innerHTML = `<nav class="bar" data-bar data-edge="bottom" aria-label="${v8esc(this.getAttribute("label") || "Site")}">`
      + `<span class="bar-progress" aria-hidden="true"></span>`
      + `<button class="bar-grip" type="button" data-grip aria-label="Move the bar. Arrow keys move it, Home puts it back.">⠿</button>`
      + `${brand ? `<a class="bar-brand" href="#top">${v8esc(brand)}</a>` : ""}`
      + `<div class="bar-links" data-links></div>`
      + `<button class="bar-more" type="button" data-more popovertarget="${this.menuId}" aria-haspopup="menu" aria-controls="${this.menuId}" aria-expanded="false" aria-label="More links" hidden>•••</button>`
      + `<button class="bar-btn" type="button" popovertarget="${this.settingsId}" aria-haspopup="dialog" aria-label="Bar settings">⚙</button>`
      + `<div class="bar-menu" id="${this.menuId}" data-menu popover aria-label="More links"><div class="bar-menu-list" data-menu-list role="menu" aria-label="More links"></div></div>`
      + `<div class="bar-settings" id="${this.settingsId}" popover aria-label="Bar settings"><b>Bar settings</b>`
      + `<div class="bar-set-group"><span class="bar-set-label">Edge</span><div class="bar-set-chips">${["bottom", "top", "left", "right"].map((n) => chip("data-edge-choice", n)).join("")}</div></div>`
      + `<div class="bar-set-group"><span class="bar-set-label">Theme</span><div class="bar-set-chips">${["auto", "light", "dark"].map((n) => chip("data-theme-choice", n)).join("")}</div></div>`
      + `<div class="bar-set-group"><span class="bar-set-label">Size</span><div class="bar-set-chips"><button class="bar-set-chip" type="button" data-mini-choice aria-pressed="false">Mini</button></div></div>`
      + `</div></nav>`;
  }

  wire() {
    const bar = this.querySelector("[data-bar]");
    const links = this.querySelector("[data-links]");
    const more = this.querySelector("[data-more]");
    const menu = this.querySelector("[data-menu]");
    const list = this.querySelector("[data-menu-list]");
    const calm = () => matchMedia("(prefers-reduced-motion: reduce)").matches;
    const buzz = (ms) => { try { if (navigator.vibrate) navigator.vibrate(ms); } catch (_) {} };
    const store = (k, v) => {
      try {
        if (v === undefined) return localStorage.getItem(k);
        if (v === null) localStorage.removeItem(k);
        else localStorage.setItem(k, v);
      } catch (_) {}
      return null;
    };

    // ── the links ─────────────────────────────────────────────────────
    const subHtml = (nodes) => nodes.map((c) => c.children.length
      ? `<div class="bar-subgroup" role="group" aria-label="${v8esc(c.label)}"><b>${v8esc(c.label)}</b><a role="menuitem" href="${v8esc(c.href)}">${v8esc(c.label)}</a>${subHtml(c.children)}</div>`
      : `<a role="menuitem" href="${v8esc(c.href)}">${v8esc(c.label)}</a>`).join("");
    this.items.forEach((it, i) => {
      if (!it.children.length) {
        const a = document.createElement("a");
        a.href = it.href;
        a.textContent = it.label;
        links.appendChild(a);
        it.el = a;
        return;
      }
      const subId = menu.id + "-g" + i;
      const b = document.createElement("button");
      b.type = "button";
      b.className = "bar-group";
      b.setAttribute("popovertarget", subId);
      b.setAttribute("aria-haspopup", "menu");
      b.setAttribute("aria-expanded", "false");
      b.innerHTML = `${v8esc(it.label)}<span aria-hidden="true">▾</span>`;
      links.appendChild(b);
      const sub = document.createElement("div");
      sub.className = "bar-menu bar-submenu";
      sub.id = subId;
      sub.setAttribute("popover", "");
      sub.setAttribute("role", "menu");
      sub.setAttribute("aria-label", it.label);
      sub.innerHTML = `<a role="menuitem" href="${v8esc(it.href)}">${v8esc(it.label)}</a>` + subHtml(it.children);
      sub.addEventListener("toggle", (e) => b.setAttribute("aria-expanded", String(e.newState === "open")));
      bar.appendChild(sub);
      it.el = b;
      it.sub = sub;
    });

    // ── the edge: drag it by the grip, arrow it, or pick it in settings ──
    const setEdge = (edge, save) => {
      bar.dataset.edge = edge;
      document.documentElement.dataset.barEdge = edge;
      document.documentElement.style.setProperty("--bar-w", bar.getBoundingClientRect().width + "px");
      document.documentElement.style.setProperty("--bar-h", bar.getBoundingClientRect().height + "px");
      this.querySelectorAll("[data-edge-choice]").forEach((x) => x.setAttribute("aria-pressed", String(x.getAttribute("data-edge-choice") === edge)));
      if (save !== false) store("v8-bar-edge", edge);
      requestAnimationFrame(() => fit());
    };
    setEdge(store("v8-bar-edge") || "bottom", false);
    const grip = this.querySelector("[data-grip]");
    if (grip) {
      let drag = null;
      const clear = () => { bar.style.left = bar.style.top = bar.style.right = bar.style.bottom = bar.style.translate = ""; };
      grip.addEventListener("pointerdown", (e) => {
        if (e.button !== undefined && e.button !== 0) return;
        e.preventDefault();
        const r = bar.getBoundingClientRect();
        drag = { dx: e.clientX - r.left, dy: e.clientY - r.top, w: r.width, h: r.height };
        try { grip.setPointerCapture(e.pointerId); } catch (_) {}
        bar.classList.add("is-dragging");
        bar.style.left = r.left + "px";
        bar.style.top = r.top + "px";
        bar.style.right = "auto";
        bar.style.bottom = "auto";
        bar.style.translate = "none";
      });
      grip.addEventListener("pointermove", (e) => {
        if (!drag) return;
        bar.style.left = Math.max(4, Math.min(innerWidth - drag.w - 4, e.clientX - drag.dx)) + "px";
        bar.style.top = Math.max(4, Math.min(innerHeight - drag.h - 4, e.clientY - drag.dy)) + "px";
      });
      const drop = () => {
        if (!drag) return;
        const r = bar.getBoundingClientRect();
        const cx = r.left + r.width / 2;
        const cy = r.top + r.height / 2;
        const d = { left: cx, right: innerWidth - cx, top: cy, bottom: innerHeight - cy };
        const edge = Object.keys(d).sort((a, b2) => d[a] - d[b2])[0];
        drag = null;
        bar.classList.remove("is-dragging");
        clear();
        setEdge(edge);
        buzz(10);
      };
      grip.addEventListener("pointerup", drop);
      grip.addEventListener("pointercancel", () => { drag = null; bar.classList.remove("is-dragging"); clear(); });
      grip.addEventListener("keydown", (e) => {
        const map = { ArrowUp: "top", ArrowDown: "bottom", ArrowLeft: "left", ArrowRight: "right" };
        if (map[e.key]) { e.preventDefault(); setEdge(map[e.key]); }
        else if (e.key === "Home") { e.preventDefault(); setEdge("bottom"); }
      });
    }
    this.querySelectorAll("[data-edge-choice]").forEach((x) => x.addEventListener("click", () => setEdge(x.getAttribute("data-edge-choice"))));

    // ── the theme and the mini state ─────────────────────────────────
    const syncTheme = () => this.querySelectorAll("[data-theme-choice]").forEach((x) => x.setAttribute("aria-pressed", String(x.getAttribute("data-theme-choice") === (document.documentElement.dataset.theme || "auto"))));
    this.querySelectorAll("[data-theme-choice]").forEach((x) => x.addEventListener("click", () => {
      const name = x.getAttribute("data-theme-choice");
      if (name === "auto") delete document.documentElement.dataset.theme;
      else document.documentElement.dataset.theme = name;
      syncTheme();
    }));
    syncTheme();
    const mini = this.querySelector("[data-mini-choice]");
    const setMini = (on) => {
      if (on) bar.setAttribute("data-mini", ""); else bar.removeAttribute("data-mini");
      if (mini) mini.setAttribute("aria-pressed", String(on));
      store("v8-bar-mini", on ? "1" : null);
    };
    if (mini) mini.addEventListener("click", () => setMini(!bar.hasAttribute("data-mini")));
    setMini(store("v8-bar-mini") === "1");

    // ── the section you are reading ──────────────────────────────────
    let current = null;
    const mark = () => {
      this.items.forEach((it) => {
        if (!it.el) return;
        if (it.href === "#" + current) it.el.setAttribute("aria-current", "page");
        else it.el.removeAttribute("aria-current");
      });
      list.querySelectorAll("a").forEach((a) => {
        if (a.getAttribute("href") === "#" + current) a.setAttribute("aria-current", "page");
        else a.removeAttribute("aria-current");
      });
    };

    // ── the dodge: what does not fit goes into the ••• ──────────────
    let last = -1;
    const fit = () => {
      bar.querySelectorAll(".bar-submenu:popover-open").forEach((pp) => { try { pp.hidePopover(); } catch (_) {} });
      // a rebuild must not lose what you were searching for
      const oldSearch = list.querySelector("[data-menu-search]");
      const keep = oldSearch ? { q: oldSearch.value, on: document.activeElement === oldSearch } : null;
      this.items.forEach((it) => {
        if (!it.el.isConnected) links.appendChild(it.el);
        if (it.sub && !it.sub.isConnected) bar.appendChild(it.sub);
        it.el.hidden = false;
      });
      // the ••• button's own width counts while measuring
      more.hidden = false;
      list.innerHTML = "";
      let n = 0;
      while (links.scrollWidth > links.clientWidth + 1 && links.children.length > 1) {
        const leaver = links.lastElementChild;
        const from = leaver.getBoundingClientRect();
        const stays = [...links.children].filter((c) => c !== leaver).map((c) => ({ c, r: c.getBoundingClientRect() }));
        leaver.remove();
        n++;
        if (calm()) continue;
        // the leaver flies into the ••• ...
        const to = more.getBoundingClientRect();
        const ghost = leaver.cloneNode(true);
        ghost.setAttribute("aria-hidden", "true");
        ghost.style.cssText = `position:fixed;left:${from.left}px;top:${from.top}px;margin:0;pointer-events:none;z-index:73;`;
        document.body.appendChild(ghost);
        const tx = Math.max(2 - from.left, Math.min(to.left + to.width / 2 - (from.left + from.width / 2), innerWidth - 2 - from.right));
        const ty = to.top + to.height / 2 - (from.top + from.height / 2);
        ghost.animate([
          { transform: "none", opacity: 1 },
          { transform: `translate(${tx}px, ${ty}px) scale(0.2)`, opacity: 0 },
        ], { duration: 280, easing: "cubic-bezier(.3,.7,.3,1)" }).onfinish = () => ghost.remove();
        // ... and the rest slide over
        stays.forEach(({ c, r }) => {
          const now = c.getBoundingClientRect();
          const dx = r.left - now.left;
          if (Math.abs(dx) > 1) c.animate([{ transform: `translateX(${dx}px)` }, { transform: "none" }], { duration: 220, easing: "cubic-bezier(.2,.9,.25,1)" });
        });
      }
      more.setAttribute("aria-label", n ? `More links (${n})` : "More links");
      if (n) {
        const dodged = this.items.slice(this.items.length - n);
        const entries = dodged.reduce((acc, it) => acc + 1 + it.children.length, 0);
        list.innerHTML = (entries >= 4 ? `<input class="bar-menu-search" type="search" placeholder="Find a link…" aria-label="Find a link" data-menu-search>` : "")
          + dodged.map((it) => it.children.length
            ? `<div class="bar-menu-group"><b>${v8esc(it.label)}</b>`
              + `<a role="menuitem" href="${v8esc(it.href)}">${v8esc(it.label)}</a>`
              + subHtml(it.children) + `</div>`
            : `<a role="menuitem" href="${v8esc(it.href || "#")}">${v8esc(it.label)}</a>`).join("");
        const search = list.querySelector("[data-menu-search]");
        if (search && keep && keep.q) {
          search.value = keep.q;
          search.dispatchEvent(new Event("input"));
          if (keep.on) search.focus();
        }
        if (search) search.addEventListener("input", () => {
          const q = search.value.trim().toLowerCase();
          list.querySelectorAll("a").forEach((a) => { a.hidden = !!q && !a.textContent.toLowerCase().includes(q); });
          list.querySelectorAll(".bar-menu-group").forEach((g) => {
            g.hidden = ![...g.querySelectorAll("a")].some((a) => !a.hidden);
          });
          const any = [...list.querySelectorAll("a")].some((a) => !a.hidden);
          let empty = list.querySelector(".bar-menu-empty");
          if (!any && !empty) {
            empty = document.createElement("p");
            empty.className = "bar-menu-empty";
            empty.textContent = "No links match.";
            list.appendChild(empty);
          } else if (any && empty) empty.remove();
        });
      } else more.hidden = true;
      if (!n && menu.matches(":popover-open")) menu.hidePopover();
      mark();
      if (n !== last && last >= 0 && !calm()) {
        bar.animate([{ scale: "0.98" }, { scale: "1" }], { duration: 220, easing: "ease-out" });
        buzz(4);
      }
      last = n;
    };

    // ── reading progress, and the bar steps aside while you read down ──
    let lastY = scrollY;
    addEventListener("scroll", () => {
      const max = document.documentElement.scrollHeight - innerHeight;
      bar.style.setProperty("--read", (max > 0 ? Math.max(0, Math.min(100, scrollY / max * 100)) : 0).toFixed(1) + "%");
      const y = scrollY;
      const dy = y - lastY;
      lastY = y;
      if (menu.matches(":popover-open") || bar.matches(":hover") || bar.contains(document.activeElement)) return;
      if (y < 120) bar.removeAttribute("data-hidden");
      else if (dy > 12) {
        bar.setAttribute("data-hidden", "");
        bar.querySelectorAll("[popover]:popover-open").forEach((pp) => { try { pp.hidePopover(); } catch (_) {} });
      } else if (dy < -12) bar.removeAttribute("data-hidden");
    }, { passive: true });

    addEventListener("resize", fit, { passive: true });
    addEventListener("load", fit);
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(fit);
    fit();

    // ── the spy: the page may still be assembling ───────────────────
    const setupSpy = () => {
      if (this.__spy) return;
      const secs = [];
      this.items.forEach((it) => {
        const id = (it.href || "").replace(/^#/, "");
        const sec = id && document.getElementById(id);
        if (sec && secs.indexOf(sec) < 0) secs.push(sec);
      });
      if (!secs.length) return;
      this.__spy = true;
      let ticking = false;
      const update = () => {
        ticking = false;
        let cur = null;
        secs.forEach((sec) => { if (sec.getBoundingClientRect().top <= innerHeight * 0.4) cur = sec.id; });
        if (scrollY + innerHeight >= document.documentElement.scrollHeight - 2) cur = secs[secs.length - 1].id;
        current = cur;
        mark();
      };
      addEventListener("scroll", () => {
        if (ticking) return;
        ticking = true;
        requestAnimationFrame(update);
      }, { passive: true });
      update();
    };
    document.addEventListener("lrdl8:assembled", setupSpy, { once: true });
    setTimeout(setupSpy, 0);

    // ── the overflow menu: focus in, arrows, Escape, focus back ─────
    let picked = false;
    menu.addEventListener("toggle", (e) => {
      more.setAttribute("aria-expanded", String(e.newState === "open"));
      if (e.newState === "open") {
        const first = menu.querySelector("a");
        if (first) first.focus();
      } else if (!picked && menu.contains(document.activeElement)) {
        more.focus();
      }
      picked = false;
    });
    menu.addEventListener("keydown", (e) => {
      const items = [...menu.querySelectorAll("a")].filter((a) => !a.hidden);
      const i = items.indexOf(document.activeElement);
      if (e.key === "ArrowDown") { e.preventDefault(); items[Math.min(items.length - 1, i + 1)].focus(); }
      else if (e.key === "ArrowUp") { e.preventDefault(); items[Math.max(0, i - 1)].focus(); }
      else if (e.key === "Escape") { e.preventDefault(); if (menu.hidePopover) menu.hidePopover(); more.focus(); }
    });
    menu.addEventListener("click", (e) => {
      if (!e.target.closest("a") || !menu.hidePopover) return;
      picked = true;
      menu.hidePopover();
    });
  }
}

if (!customElements.get("lrdl-bar")) customElements.define("lrdl-bar", LrdlBar);

if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", () => assemble(), { once: true });
else setTimeout(() => assemble(), 0);

window.LRDL8 = { version: "8.0.0", blocks, parse, render, assemble };
Object.assign(blocks,{marquee:(o)=>{const set=String(o.text||"one import|no build step|the page writes itself").split("|");const one=set.map((x)=>`<span>${v8esc(x)}</span>`).join("");return `<div class="mq" aria-hidden="true"><div class="mq-track"><div class="mq-set">${one}</div><div class="mq-set">${one}</div></div></div>`;},band:(o,body)=>`<div class="band"><b>${v8esc(o.text||"")}</b>${o.sub?`<span>${v8esc(o.sub)}</span>`:""}${body||""}</div>`});
Object.assign(blocks,{kanban:(o)=>{const cols=String(o.columns||"To do,A,B;Doing,C;Done,D").split(";").filter(Boolean);return `<div class="kanban" tabindex="0" aria-label="Kanban board">${cols.map((col)=>{const pr=col.split(",").map((x)=>x.trim()).filter(Boolean);const t=pr[0]||"";const cs=pr.slice(1);return `<div class="kb-col"><header class="kb-head"><b class="kb-title">${v8esc(t)}</b><span class="kb-count">${cs.length}</span></header><div class="kb-list">${cs.map((c2)=>`<div class="kb-card">${v8esc(c2)}</div>`).join("")}</div></div>`;}).join("")}</div>`;}});
Object.assign(blocks,{masthead:(o)=>`<p class="masthead"><span class="masthead-dot" aria-hidden="true"></span>${v8esc(o.text||"")}</p>`});
Object.assign(blocks,{modal:(o)=>{const id="v8-mdl-"+Math.random().toString(36).slice(2,7);return `<button class="btn" type="button" data-dlg-open="${id}">${v8esc(o.text||"Open the modal")}</button><dialog class="v8-dialog modal" id="${id}" aria-label="${v8esc(o.title||"Modal")}"><header class="modal-head"><h3 class="h3">${v8esc(o.title||"Modal")}</h3><button class="modal-x" type="button" data-dlg-close aria-label="Close">&times;</button></header><div class="modal-body">${o.body?`<p class="text">${v8esc(o.body)}</p>`:""}${o.field?`<label class="field"><span>${v8esc(o.field)}</span><input class="input" type="text"></label>`:""}</div><footer class="modal-foot"><button class="btn ghost" type="button" data-dlg-close>Cancel</button><button class="btn" type="button" data-dlg-close>${v8esc(o.ok||"Save")}</button></footer></dialog>`;}});
Object.assign(blocks,{pdf:(o)=>{const pages=Number(o.pages)||3;return `<figure class="pdf"><header class="pdf-bar"><span class="pdf-name">${v8esc(o.name||"document.pdf")}</span><span class="pdf-nav"><button class="pdf-btn" type="button" aria-label="Previous page">‹</button><span class="pdf-page">1 / ${pages}</span><button class="pdf-btn" type="button" aria-label="Next page">›</button></span></header><div class="pdf-stage" role="region" aria-label="${v8esc(o.name||"Document")}"><div class="pdf-sheet"><span class="pdf-line" style="--w:82%"></span><span class="pdf-line" style="--w:94%"></span><span class="pdf-line" style="--w:70%"></span><span class="pdf-line" style="--w:88%"></span><span class="pdf-line" style="--w:55%"></span></div></div></figure>`;}});
Object.assign(blocks,{model:(o)=>`<figure class="model"><div class="model-stage" role="img" aria-label="${v8esc(o.label||"A 3D mark")}"><div class="model-cube"><span class="m-face" data-f="front">${v8esc(o.mark||"◆")}</span><span class="m-face" data-f="right">${v8esc(o.mark||"◆")}</span><span class="m-face" data-f="back">${v8esc(o.mark||"◆")}</span><span class="m-face" data-f="left">${v8esc(o.mark||"◆")}</span></div></div>${o.caption?`<figcaption>${v8esc(o.caption)}</figcaption>`:""}</figure>`});
Object.assign(blocks,{resizer:(o)=>`<div class="resizer" data-resizer style="--split:${v8esc(o.split||"40%")}"><div class="rs-pane rs-a"><b>${v8esc(o.a||"The source")}</b><span>${v8esc(o.aText||"Drag the handle.")}</span></div><button class="rs-handle" type="button" data-rs-handle aria-label="Resize"></button><div class="rs-pane rs-b"><b>${v8esc(o.b||"The result")}</b><span>${v8esc(o.bText||"Drag the handle.")}</span></div></div>`});
Object.assign(blocks,{newsletter:(o)=>`<div class="newsletter"><b>${v8esc(o.title||"Stay in the loop")}</b><p>${v8esc(o.text||"One line, occasionally.")}</p><form class="nl-row"><label class="field"><span>Email</span><input class="input" type="email" placeholder="you@example.com"></label><button class="btn" type="submit">${v8esc(o.action||"Subscribe")}</button></form></div>`});
Object.assign(blocks,{readingtime:(o)=>`<span class="readingtime"><span aria-hidden="true">&#9719;</span>${v8esc(o.minutes||"4")} min read</span>`});
(() => {
  const wire = (root = document) => {
    root.querySelectorAll("[data-resizer]").forEach((box) => {
      if (box.__rs) return;
      box.__rs = true;
      const h = box.querySelector("[data-rs-handle]");
      if (!h) return;
      let drag = false;
      const set = (x) => {
        const r = box.getBoundingClientRect();
        box.style.setProperty("--split", Math.max(12, Math.min(88, (x - r.left) / r.width * 100)).toFixed(1) + "%");
      };
      h.addEventListener("pointerdown", (e) => { drag = true; try { h.setPointerCapture(e.pointerId); } catch (_) {} });
      h.addEventListener("pointermove", (e) => { if (drag) set(e.clientX); });
      h.addEventListener("pointerup", () => { drag = false; });
      h.addEventListener("pointercancel", () => { drag = false; });
      h.addEventListener("keydown", (e) => {
        const cur = parseFloat(box.style.getPropertyValue("--split")) || 40;
        if (e.key === "ArrowLeft") { e.preventDefault(); box.style.setProperty("--split", Math.max(12, cur - 4) + "%"); }
        if (e.key === "ArrowRight") { e.preventDefault(); box.style.setProperty("--split", Math.min(88, cur + 4) + "%"); }
      });
    });
    root.querySelectorAll(".nl-row").forEach((f) => {
      if (f.__nl) return;
      f.__nl = true;
      f.addEventListener("submit", (e) => e.preventDefault());
    });
  };
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", () => wire(), { once: true });
  else setTimeout(() => wire(), 0);
})();
Object.assign(blocks,{shelf:(o,body)=>`<div class="shelf" tabindex="0" aria-label="Shelf">${body||String(o.items||"").split(/;|\\|/).filter(Boolean).map((x)=>`<div class="shelf-item">${v8esc(x)}</div>`).join("")}</div>`});
Object.assign(blocks,{searchbar:(o)=>`<div class="searchbar" role="search"><input class="input" type="search" placeholder="${v8esc(o.placeholder||"Search…")}" aria-label="${v8esc(o.label||"Search")}"><button class="btn" type="button">${v8esc(o.action||"Go")}</button></div>`});
Object.assign(blocks,{scrollprogress:(o)=>`<div class="scrollprogress" role="progressbar" aria-label="${v8esc(o.label||"Page progress")}" aria-valuemin="0" aria-valuemax="100" aria-valuenow="0"><i></i></div>`});
(()=>{const s=()=>{const m=document.documentElement.scrollHeight-innerHeight;const p=m>0?scrollY/m*100:0;document.querySelectorAll(".scrollprogress").forEach(b=>{const i=b.querySelector("i");if(i)i.style.width=p.toFixed(1)+"%";b.setAttribute("aria-valuenow",String(Math.round(p)))});};addEventListener("scroll",s,{passive:true});s();})();
(()=>{const sync=()=>document.querySelectorAll("[data-palette-set]").forEach(b=>b.setAttribute("aria-pressed",String(b.getAttribute("data-palette-set")===(document.documentElement.dataset.palette||"default"))));document.addEventListener("click",e=>{const b=e.target.closest("[data-palette-set]");if(!b)return;const n=b.getAttribute("data-palette-set");if(n==="default")delete document.documentElement.dataset.palette;else document.documentElement.dataset.palette=n;sync();});sync();})();
Object.assign(blocks,{pagehead:(o,body)=>`<header class="pagehead"><div class="ph-main"><b>${v8esc(o.title||"")}</b>${o.meta?`<span>${v8esc(o.meta)}</span>`:""}</div>${body||""}</header>`});
Object.assign(blocks,{loader:(o)=>`<span class="loader" role="status"><i aria-hidden="true"></i>${v8esc(o.text||"Loading…")}</span>`});
Object.assign(blocks,{paletteswitch:()=>`<div class="paletteswitch" role="group" aria-label="Palette">${["default","blueprint","newsprint","forest"].map((n)=>`<button type="button" data-palette-set="${n}" aria-pressed="false">${n}</button>`).join("")}</div>`});
Object.assign(blocks,{photogrid:(o,body)=>`<div class="photogrid">${body||String(o.items||"").split(";").filter(Boolean).map((x)=>`<span class="pg-cell">${v8esc(x)}</span>`).join("")}</div>`});
Object.assign(blocks,{photogrid:(o,body)=>`<div class="photogrid">${body||String(o.items||"").split(";").filter(Boolean).map((x)=>`<span class="pg-cell">${v8esc(x)}</span>`).join("")}</div>`});
Object.assign(blocks,{dot:(o)=>`<span class="dot" style="--dot:${v8esc(o.color||"var(--mint)")}"></span>`});
Object.assign(blocks,{palette:(o)=>`<div class="palette">${v8pairs(o.items||"").map(([n])=>`<span class="pal-item">${v8esc(n)}</span>`).join("")}</div>`});
Object.assign(blocks,{parallax:(o)=>`<div class="parallax" data-parallax="${v8esc(o.speed||"0.2")}"><span class="px-mark">${v8esc(o.mark||"◈")}</span></div>`});
(()=>{const s=()=>document.querySelectorAll("[data-parallax]").forEach((e)=>{const r=e.getBoundingClientRect();const m=(r.top+r.height/2-innerHeight/2)/innerHeight;const sp=Number(e.getAttribute("data-parallax"))||0.2;const k=e.querySelector(".px-mark");if(k)k.style.transform="translateY("+(-m*sp*160).toFixed(1)+"px)"});addEventListener("scroll",s,{passive:true});s();})();
(()=>{const s=()=>document.querySelectorAll("[data-parallax]").forEach((e)=>{const r=e.getBoundingClientRect();const m=(r.top+r.height/2-innerHeight/2)/innerHeight;const sp=Number(e.getAttribute("data-parallax"))||0.2;const k=e.querySelector(".px-mark");if(k)k.style.transform="translateY("+(-m*sp*160).toFixed(1)+"px)"});addEventListener("scroll",s,{passive:true});s();})();
(()=>{const s=()=>document.querySelectorAll("[data-parallax]").forEach(e=>{const k=e.querySelector(".px-mark");if(k)k.style.transform="translateY("+(-(e.getBoundingClientRect().top+80-innerHeight/2)*0.15).toFixed(0)+"px)"});addEventListener("scroll",s,{passive:true});s()})();
(()=>{const s=()=>document.querySelectorAll("[data-parallax] .px-mark").forEach((k)=>{k.style.transform="translateY("+(-(scrollY/8)%40).toFixed(0)+"px)"});addEventListener("scroll",s,{passive:true});s()})();
