/* LRDL v9 - extra blocks. The rest of the catalog: real media engines,
   editors, boards, readers, and the remaining names from the v5/v6 history.
   Merged after the core + extended sets, so an entry here can also refine an
   earlier one (lottie is the real player now). */

import { esc, pairs, list, has, clsx, uid, num, safeHref } from "./helpers.js";

const richTitle = (text, em) => {
  const t = String(text ?? "");
  if (!em) return esc(t);
  const i = t.indexOf(em);
  if (i < 0) return esc(t);
  return esc(t.slice(0, i)) + `<em>${esc(em)}</em>` + esc(t.slice(i + em.length));
};

const vz = (v) => (v ? esc(v) : "");
const files = (o) => {
  const rows = pairs(o.items);
  return `<div class="filelist">${rows.map(([n, s]) => `<div class="file-row"><span class="file-ico" aria-hidden="true">${esc((n.split(".").pop() || "?").slice(0, 3).toUpperCase())}</span><span>${esc(n)}</span><small>${esc(s || "")}</small>${o.href ? `<a class="file-open" href="${esc(o.href)}">Open</a>` : ""}</div>`).join("")}</div>`;
};

/* a tiny markdown renderer: headings, lists, quotes, code, bold, italic, links */
const mdRender = (src) => {
  const inline = (t) => esc(t)
    .replace(/`([^`]+)`/g, "<code>$1</code>")
    .replace(/\*\*([^*]+)\*\*/g, "<strong>$1</strong>")
    .replace(/\*([^*]+)\*/g, "<em>$1</em>")
    .replace(/\[([^\]]+)\]\(([^)]+)\)/g, (m, l, u) => `<a href="${esc(u)}">${l}</a>`);
  const out = [];
  let inList = false, inQuote = false;
  const shut = () => {
    if (inList) { out.push("</ul>"); inList = false; }
    if (inQuote) { out.push("</blockquote>"); inQuote = false; }
  };
  for (const raw of String(src || "").replace(/\\n/g, "\n").split("\n")) {
    const line = raw.trim();
    if (!line) { shut(); continue; }
    let m;
    if ((m = line.match(/^(#{1,3})\s+(.*)$/))) { shut(); const n = Math.min(4, m[1].length + 1); out.push(`<h${n}>${inline(m[2])}</h${n}>`); }
    else if ((m = line.match(/^[-*]\s+(.*)$/))) { if (!inList) { shut(); out.push("<ul>"); inList = true; } out.push(`<li>${inline(m[1])}</li>`); }
    else if ((m = line.match(/^>\s?(.*)$/))) { if (!inQuote) { shut(); out.push("<blockquote>"); inQuote = true; } out.push(`<p>${inline(m[1])}</p>`); }
    else { shut(); out.push(`<p>${inline(line)}</p>`); }
  }
  shut();
  return out.join("");
};

export const extra = {
  /* ── code, editors ─────────────────────────────────────────────────── */
  code: (o) => `<div class="codeblock"><div class="code-bar"><span class="code-lang">${esc(o.lang || "code")}</span><button class="code-copy" type="button" data-copy="${esc(o.text || "")}">Copy</button></div><pre tabindex="0"><code>${esc(String(o.text || "").replace(/\\n/g, "\n"))}</code></pre></div>`,
  copycode: (o) => extra.code(o),
  editor: (o) => `<div class="editor"><div class="ed-toolbar" role="toolbar" aria-label="Format"><button class="ed-btn" type="button" data-cmd="bold" aria-label="Bold"><b>B</b></button><button class="ed-btn" type="button" data-cmd="italic" aria-label="Italic"><i>I</i></button><button class="ed-btn" type="button" data-cmd="underline" aria-label="Underline"><u>U</u></button><button class="ed-btn" type="button" data-cmd="insertUnorderedList" aria-label="List">•</button><button class="ed-btn" type="button" data-cmd="formatBlock" data-arg="h3" aria-label="Heading">H</button></div><div class="ed-body" contenteditable="true" role="textbox" aria-multiline="true" aria-label="${esc(o.label || "Editor")}">${o.text ? `<p>${esc(o.text)}</p>` : "<p>Write here.</p>"}</div></div>`,
  "inline-edit": (o) => `<div class="ie-edit" data-inline-edit><span class="ie-text" tabindex="0" role="textbox" aria-label="${esc(o.label || "Edit")}">${esc(o.text || "Click to edit")}</span></div>`,

  /* ── compare, kanban, resizer ──────────────────────────────────────── */
  compare: (o) => `<div class="compare" data-compare style="--ar:${esc(o.ratio || "16 / 9")}"><img class="cmp-before" src="${esc(o.before || "")}" alt="${esc(o.beforeAlt || "Before")}" loading="lazy"><img class="cmp-after" src="${esc(o.after || "")}" alt="${esc(o.afterAlt || "After")}" loading="lazy"><span class="cmp-handle" aria-hidden="true"></span><input class="cmp-range" type="range" min="0" max="100" value="50" aria-label="${esc(o.label || "Compare before and after")}"></div>`,
  kanban: (o) => `<div class="kanban" tabindex="0" role="region" aria-label="${esc(o.label || "Board")}">${String(o.items || "").split(";").filter(Boolean).map((col) => {
    const bits = col.split(">").map((x) => x.trim()).filter(Boolean);
    const title = bits.shift() || "Column";
    const cid = `kb-${uid("c")}`;
    return `<section class="kb-col" aria-labelledby="${cid}"><header class="kb-head"><h3 class="kb-title" id="${cid}">${esc(title)}</h3><span class="kb-count">${bits.length}</span></header>${bits.map((c) => `<div class="kb-card">${esc(c)}</div>`).join("")}</section>`;
  }).join("")}</div>`,
  resizer: (o, body, kids = []) => `<div class="resizer" data-resizer><div class="rs-pane">${kids[0] || esc(o.a || "The left pane")}</div><div class="rs-handle" role="separator" aria-orientation="vertical" aria-label="${esc(o.label || "Resize")}" aria-valuemin="15" aria-valuemax="85" aria-valuenow="50" tabindex="0"></div><div class="rs-pane">${kids[1] || esc(o.b || "The right pane")}</div></div>`,

  /* ── status ────────────────────────────────────────────────────────── */
  integration: (o) => `<div class="integration"${o.state ? ` data-state="${esc(o.state)}"` : ""}><span class="int-ico" aria-hidden="true">${esc(o.icon || "◆")}</span><span class="int-text"><b>${esc(o.name || "")}</b>${o.note ? `<small>${esc(o.note)}</small>` : ""}</span>${o.value ? `<span class="int-val">${esc(o.value)}</span>` : ""}${o.href ? `<a class="int-link" href="${esc(o.href)}">${esc(o.action || "Open")}</a>` : ""}</div>`,
  statuspage: (o) => `<div class="statuspage">${pairs(o.items).map(([n, st]) => {
    const k = String(st || "").toLowerCase();
    const state = /down|out|fail/.test(k) ? "down" : /slow|degraded|warn/.test(k) ? "slow" : "up";
    return `<div class="status-row" data-state="${state}"><i aria-hidden="true"></i><span>${esc(n)}</span><span class="status">${esc(st || "")}</span></div>`;
  }).join("")}</div>`,

  /* ── navigation ───────────────────────────────────────────────────── */
  nav: (o) => `<nav aria-label="${esc(o.label || "Sections")}"><ul class="nav-list">${pairs(o.items).map(([l, h]) => l === "-" ? `<li class="nav-sep" aria-hidden="true"></li>` : `<li><a href="${esc(safeHref(h || "#"))}"${o.current === l ? ' aria-current="page"' : ""}>${esc(l)}</a></li>`).join("")}</ul></nav>`,
  spy: (o) => `<nav class="spy" aria-label="${esc(o.label || "On this page")}" data-spy>${pairs(o.items).map(([l, h]) => `<a href="${esc(safeHref(h || "#"))}" data-spy-target="${esc((h || "").replace(/^#/, ""))}">${esc(l)}</a>`).join("")}</nav>`,
  scrollprogress: (o) => `<div class="scrollprogress" data-scrollprogress role="progressbar" aria-label="${esc(o.label || "Page progress")}" aria-valuemin="0" aria-valuemax="100" aria-valuenow="0"></div>`,
  backtotop: (o) => `<button class="backtotop" type="button" data-backtotop aria-label="${esc(o.label || "Back to top")}">↑</button>`,

  /* ── reader furniture ─────────────────────────────────────────────── */
  clock: (o) => `<time class="clock" data-clock${o.format ? ` data-format="${esc(o.format)}"` : ""}>--:--</time>`,
  timeago: (o) => `<time class="timeago" data-timeago${o.at ? ` data-at="${esc(o.at)}"` : ""}${o.at && /^\d+$/.test(o.at) ? ` data-epoch="${esc(o.at)}"` : ""} datetime="${esc(o.at || new Date().toISOString())}">${esc(o.text || "just now")}</time>`,
  readingtime: (o) => `<span class="readingtime" data-readingtime data-target="${esc(o.target || "")}" data-wpm="${num(o.wpm, 220, 80, 500)}" data-text="${esc(o.text || "")}">a minute or two</span>`,
  counter: (o) => `<div class="counter"><span data-count="${num(o.value, 0)}">${num(o.value, 0)}</span>${o.label ? `<small>${esc(o.label)}</small>` : ""}</div>`,
  like: (o) => `<button class="like" type="button" data-like aria-pressed="false"><span class="heart" aria-hidden="true">♥</span><span data-like-count aria-live="polite">${num(o.count, 0)}</span><span class="sr-only">likes</span></button>`,
  fab: (o) => o.href ? `<a class="fab" href="${esc(o.href)}" aria-label="${esc(o.label || "New")}">${esc(o.icon || "+")}</a>` : `<button class="fab" type="button" aria-label="${esc(o.label || "New")}">${esc(o.icon || "+")}</button>`,
  brandbar: (o) => `<div class="brandbar"><span class="bar-mark" aria-hidden="true">${esc(o.mark || (o.name || "?").slice(0, 1))}</span><b>${esc(o.name || "Site")}${o.accent ? ` <i>${esc(o.accent)}</i>` : ""}</b>${o.actions ? `<span class="brandbar-actions">${pairs(o.actions).map(([l, h]) => `<a class="btn sm ghost" href="${esc(h || "#")}">${esc(l)}</a>`).join("")}</span>` : ""}</div>`,
  actions: (o, body) => `<div class="cluster">${body || pairs(o.items).map(([l, h], i) => `<a class="btn${i ? " ghost" : ""}" href="${esc(h || "#")}">${esc(l)}</a>`).join("")}</div>`,

  /* ── decorative layout ───────────────────────────────────────────── */
  parallax: (o, body) => `<div class="parallax" data-parallax style="--h:${esc(o.height || "220px")}"><div class="pl-layer" data-speed="0.35" aria-hidden="true">${esc(o.back || "✦ ✦ ✦")}</div><div class="pl-layer pl-front" data-speed="-0.2">${body || esc(o.text || "Parallax")}</div></div>`,
  shelf: (o, body) => `<div class="shelf" tabindex="0" role="region" aria-label="${esc(o.label || "Shelf")}">${body || ""}</div>`,
  mask: (o) => `<div class="mask${has(o, "circle") ? " circle" : ""}">${o.src ? `<img src="${esc(o.src)}" alt="${esc(o.alt || "")}" loading="lazy">` : `<span class="image-frame" style="--ar:1 / 1" aria-hidden="true">✦</span>`}</div>`,
  imposter: (o, body) => `<div class="imposter" style="--min:${esc(o.min || "60vh")}">${body || ""}</div>`,
  container: (o, body) => `<div class="center" style="--max:${esc(o.width || "1120px")}">${body || ""}</div>`,
  reveal: (o, body) => `<div class="rise">${body || esc(o.text || "")}</div>`,
  block: (o, body) => `<div class="block-surface">${o.title ? `<b>${esc(o.title)}</b>` : ""}${o.text ? `<p>${esc(o.text)}</p>` : ""}${body || ""}</div>`,
  masthead: (o) => `<p class="masthead"><span class="dot" aria-hidden="true"></span><span class="masthead-parts">${(o.parts ? list(o.parts) : [o.label || ""]).map((x) => `<span>${esc(x)}</span>`).join("")}</span></p>`,
  icon: (o) => `<span class="icon" aria-hidden="true" style="font-size:${esc(o.size || "22px")}">${esc(o.name || "✦")}</span>`,

  /* ── cards and photo pieces ──────────────────────────────────────── */
  cards: (o) => `<div class="grid">${pairs(o.items).map(([t, b]) => `<div class="panel"><h3 class="h3">${esc(t)}</h3><p class="text">${esc(b || "")}</p></div>`).join("")}</div>`,
  features: (o) => `<div class="grid">${pairs(o.items).map(([t, b]) => `<div class="feature"><span class="feature-ico" aria-hidden="true">✦</span><b>${esc(t)}</b>${b ? `<p>${esc(b)}</p>` : ""}</div>`).join("")}</div>`,
  events: (o) => `<div>${pairs(o.items).map(([d, t]) => `<div class="event"><span class="event-date"><b>${esc(String(d).split(" ")[0] || "14")}</b><small>${esc(String(d).split(" ")[1] || "DEC")}</small></span><div class="event-body"><b>${esc(t || "")}</b></div></div>`).join("")}</div>`,
  postlist: (o) => `<div class="grid">${pairs(o.items).map(([t, b, m]) => `<article class="post-card"><h3 class="h3">${esc(t)}</h3><p>${esc(b || "")}</p><small>${esc(m || "")}</small></article>`).join("")}</div>`,
  photo: (o) => `<figure class="photo">${o.src ? `<img src="${esc(o.src)}" alt="${esc(o.alt || "")}" loading="lazy" style="--ar:${/^[\d.\s/]+$/.test(o.ratio || "") ? o.ratio : "4 / 3"}">` : `<span class="image-frame" style="--ar:4 / 3" aria-hidden="true">✦</span>`}<figcaption><span>${esc(o.label || "")}</span><span>${esc(o.meta || "")}</span></figcaption></figure>`,
  gitem: (o) => `<figure class="gitem">${o.src ? `<img src="${esc(o.src)}" alt="${esc(o.alt || "")}" loading="lazy">` : `<span class="image-frame" style="--ar:1 / 1" aria-hidden="true">✦</span>`}<figcaption>${esc(o.label || "")}</figcaption></figure>`,
  "gallery-grid": (o) => `<div class="gallery-grid">${pairs(o.items).filter(([src]) => src).map(([src, l]) => `<figure class="gitem"><img src="${esc(src)}" alt="${esc(l || "")}" loading="lazy"><figcaption>${esc(l || "")}</figcaption></figure>`).join("")}</div>`,
  file: (o) => files(o),

  /* ── media players ───────────────────────────────────────────────── */
  player: (o) => `<div class="player" data-player><div class="player-top"><span class="player-art" aria-hidden="true">${esc(o.mark || "♪")}</span><span class="player-meta"><b>${esc(o.title || "A song")}</b><span>${esc(o.artist || "An artist")}</span></span></div><div class="progress" aria-hidden="true"><span style="--v:${num(o.progress, 30, 0, 100)}%"></span></div><div class="player-controls"><button type="button" aria-label="Previous">⏮</button><button class="is-main" type="button" data-player-main aria-label="Play">▶</button><button type="button" aria-label="Next">⏭</button></div>${o.src ? `<audio preload="metadata" src="${esc(o.src)}" data-player-audio></audio>` : ""}</div>`,

  /* ── real engines ────────────────────────────────────────────────── */
  pdf: (o) => {
    const title = o.title || "PDF";
    const h = /^\d+(px|rem|vh)$/.test(o.height || "") ? o.height : "480px";
    return `<figure class="pdf" data-pdf data-src="${esc(o.src || "")}" data-title="${esc(title)}" style="--h:${h}"><div class="pdf-bar"><b class="pdf-name">${esc(title)}</b><span class="pdf-count" data-pdf-count aria-live="polite">– / –</span><div class="pdf-tools"><button class="pdf-btn" type="button" data-pdf-prev aria-label="Previous page" disabled>‹</button><button class="pdf-btn" type="button" data-pdf-next aria-label="Next page" disabled>›</button><button class="pdf-btn" type="button" data-pdf-out aria-label="Zoom out" disabled>−</button><span class="pdf-scale" data-pdf-scale>100%</span><button class="pdf-btn" type="button" data-pdf-in aria-label="Zoom in" disabled>+</button>${o.src ? `<a class="pdf-btn" href="${esc(o.src)}" download aria-label="Download">↓</a>` : ""}</div></div><div class="pdf-stage" data-pdf-stage tabindex="0" role="region" aria-label="${esc(title)} pages"><canvas data-pdf-canvas role="img" aria-label="${esc(title)}"></canvas><p class="pdf-note" data-pdf-note role="status">Loading PDF…</p></div></figure>`;
  },
  model: (o) => {
    const cap = o.caption || "A 3D model";
    return `<figure class="model" data-model data-src="${esc(o.src || "")}" data-srcs="${esc(o.src || "")}" style="--ar:${esc(o.ratio || "4 / 3")}"><div class="model-stage" data-model-stage><canvas data-model-canvas aria-label="${esc(cap)}" tabindex="0"></canvas><p class="model-note" data-model-note>Loading the model…</p></div><div class="model-tools"><button class="model-btn" type="button" data-model-spin aria-pressed="false">Spin</button><button class="model-btn" type="button" data-model-wire aria-pressed="false">Wireframe</button><button class="model-btn" type="button" data-model-reset>Reset</button>${o.download ? `<a class="model-btn" href="${esc(o.src || "")}" download>Download</a>` : ""}</div><figcaption class="model-cap">${esc(cap)}</figcaption></figure>`;
  },
  lottie: (o) => {
    const size = /^\d+(\.\d+)?(px|rem|em|%)$/.test(o.size || "") ? o.size : "96px";
    return `<div class="lottie-box" data-lottie data-src="${esc(o.src || "/lrdl/lottie/pulse.json")}" style="--size:${size}" role="img" aria-label="${esc(o.label || "Animation")}" aria-busy="true"></div>`;
  },

  /* ── forms and pickers ───────────────────────────────────────────── */
  signin: (o) => `<form class="signin" action="#" method="post"><h3 class="h3">${esc(o.title || "Sign in")}</h3><p>${esc(o.text || "")}</p><label class="field"><span>Email</span><input class="input" type="email" name="email" autocomplete="username" placeholder="you@example.com"></label><label class="field"><span>Password</span><input class="input" type="password" name="password" autocomplete="current-password"></label><button class="btn wide" type="submit">${esc(o.button || "Sign in")}</button>${o.note ? `<p class="caption">${esc(o.note)}</p>` : ""}</form>`,
  strength: (o) => {
    const v = num(o.value, 60, 0, 100);
    const label = o.label || (v < 34 ? "Weak" : v < 67 ? "Fair" : "Strong");
    return `<div class="strength"><div class="strength-head"><span>${esc(o.title || "Password strength")}</span><b>${esc(label)}</b></div><div class="strength-track" role="meter" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${v}" aria-label="${esc(o.title || "Strength")}"><i style="--v:${v}%"></i></div></div>`;
  },
  colorpick: (o) => `<div class="colorpick" data-colorpick><input class="cp-swatch" type="color" value="${esc(o.value || "#e2552b")}" aria-label="${esc(o.label || "Colour")}"><input class="input cp-text" type="text" value="${esc(o.value || "#e2552b")}" aria-label="${esc(o.label || "Colour")} value"></div>`,
  "palette-chips": (o) => `<div class="palette-chips">${pairs(o.items).map(([n, c]) => `<span class="pal-chip"><i style="--c:${esc(c)}" aria-hidden="true"></i>${esc(n)}</span>`).join("")}</div>`,
  "palette-switch": (o) => {
    const names = [["default", "Cream", "#fbf6ec"], ["blueprint", "Blueprint", "#eef4fb"], ["newsprint", "Newsprint", "#f4f1e8"], ["forest", "Forest", "#f2f7ee"]];
    return `<div class="palette-chips" role="group" aria-label="${esc(o.label || "Palette")}">${names.map(([id, l, c]) => `<button class="pal-chip" type="button" data-palette-set="${id}" aria-pressed="false"><i style="--c:${c}" aria-hidden="true"></i>${l}</button>`).join("")}</div>`;
  },
  searchbar: (o) => {
    const id = uid("sb");
    return `<form class="input-row" role="search" action="#"><label class="sr-only" for="${id}">${esc(o.label || "Search")}</label><input class="input" id="${id}" type="search" placeholder="${esc(o.placeholder || "Search…")}" name="${esc(o.name || "q")}"><button class="btn" type="submit">${esc(o.text || "Search")}</button></form>`;
  },
  filterbar: (o) => `<div class="filterbar" data-filterbar><input class="filterbar-input" type="search" placeholder="${esc(o.placeholder || "Filter…")}" aria-label="${esc(o.label || "Filter")}"><span class="filterbar-count" data-count aria-live="polite">${list(o.items).length}</span><button class="btn sm filterbar-clear" type="button" data-clear hidden>Clear</button></div><ul class="filter-list">${list(o.items).map((x) => `<li class="filter-item">${esc(x)}</li>`).join("")}<li class="filter-item filter-empty" hidden>No matches.</li></ul>`,
  draglist: (o) => `<ul class="draglist" data-draglist aria-label="${esc(o.label || "Reorderable list")}">${list(o.items).map((x) => `<li class="dl-item" draggable="true"><span class="dl-grip" aria-hidden="true">⠿</span><span class="dl-text">${esc(x)}</span></li>`).join("")}</ul>`,

  /* ── small pieces ───────────────────────────────────────────────── */
  step: (o) => `<div class="step"><span class="step-n" aria-hidden="true">${esc(o.num || "01")}</span><div>${o.title ? `<b>${esc(o.title)}</b>` : ""}${o.text ? `<p>${esc(o.text)}</p>` : ""}</div></div>`,
  titem: (o) => `<li${has(o, "now") ? ' class="is-now"' : ""}><b>${esc(o.title || "")}</b>${o.when ? `<time>${esc(o.when)}</time>` : ""}</li>`,
  msg: (o) => `<div class="msg"><span class="avatar sm" aria-hidden="true">${esc((o.name || "?").slice(0, 1).toUpperCase())}</span><div class="msg-body"><b>${esc(o.name || "")}</b><p>${esc(o.text || "")}</p></div></div>`,
  comment: (o) => `<div class="comment"><span class="avatar" aria-hidden="true">${esc((o.name || "?").slice(0, 1).toUpperCase())}</span><div class="comment-body"><b>${esc(o.name || "")}</b><p>${esc(o.text || "")}</p></div></div>`,
  chip: (o) => `<span class="chip">${esc(o.text || "Chip")}</span>`,
  tab: (o) => `<div class="tablist" role="tablist" aria-label="${esc(o.label || "Tabs")}"><button class="tab" type="button" role="tab" aria-selected="${has(o, "active")}">${esc(o.title || o.text || "Tab")}</button></div>`,
  tabpanel: (o, body) => `<div class="tabpanel" role="tabpanel" aria-label="${esc(o.label || "")}">${body || esc(o.text || "")}</div>`,
  theme: (o, body) => `<div data-theme="${esc(o.name || "dark")}"${o.palette ? ` data-palette="${esc(o.palette)}"` : ""}>${body || ""}</div>`,
  "rating-summary": (o) => {
    const v = num(o.value, 0, 0, 5);
    return `<div class="rating-summary"><span class="avg">${v.toFixed(1)}</span><span class="rating" role="img" aria-label="${v} of 5">${[1, 2, 3, 4, 5].map((n) => `<span${n <= Math.round(v) ? ' class="on"' : ""}>★</span>`).join("")}</span><small>${esc(o.text || "")}</small></div>`;
  },
  biganswer: (o) => `<div class="biganswer"><span class="ba-word">${esc(o.word ?? "10x")}</span><p class="ba-body">${esc(o.body || "")}</p></div>`,

  /* ── tiny actions ───────────────────────────────────────────────── */
  share: (o) => `<button class="btn ghost" type="button" data-share data-title="${esc(o.title || "")}" data-url="${esc(o.url || "")}">${esc(o.text || "Share")}</button>`,
  print: (o) => `<button class="btn ghost" type="button" data-print>${esc(o.text || "Print")}</button>`,
  speak: (o) => `<button class="btn ghost" type="button" data-speak data-text="${esc(o.text || "")}">${esc(o.label || "Read it aloud")}</button>`,
  toastbutton: (o) => `<button class="btn" type="button" data-toast="${esc(o.text || "Saved")}"${o.tone ? ` data-tone="${esc(o.tone)}"` : ""}>${esc(o.label || o.text || "Toast")}</button>`,
  "card-link": (o) => `<a class="card-link" href="${esc(safeHref(o.href || "#"))}"><b>${esc(o.title || "A linked card")}</b>${o.text ? `<span>${esc(o.text)}</span>` : ""}<i aria-hidden="true">→</i></a>`,
  "hero-actions": (o) => `<div class="cluster">${pairs(o.items).map(([t, h], i) => `<a class="btn${i ? " ghost" : ""}" href="${esc(safeHref(h || "#"))}">${esc(t)}</a>`).join("")}</div>`,
  "link-list": (o) => `<ul class="link-list">${pairs(o.items).map(([l, h]) => `<li><a href="${esc(safeHref(h || "#"))}">${esc(l)}<i aria-hidden="true">→</i></a></li>`).join("")}</ul>`,
  note: (o, body) => `<aside class="sidenote">${body || esc(o.text || "")}</aside>`,
  notification: (o) => `<button class="bell" type="button" aria-label="${esc(o.label || "Notifications")}${o.count ? `: ${esc(o.count)} unread` : ""}"><span aria-hidden="true">🔔</span>${o.count ? `<b class="bell-count" aria-hidden="true">${esc(o.count)}</b>` : ""}</button>`,
  presence: (o) => `<div class="presence"><span class="avatar" aria-hidden="true">${esc((o.name || "?").slice(0, 1).toUpperCase())}</span><div><b>${esc(o.name || "")}</b><span class="status"${o.state ? ` data-state="${esc(o.state)}"` : ""}><i aria-hidden="true"></i>${esc(o.note || (o.state === "off" ? "Offline" : o.state === "away" ? "Away" : "Online"))}</span></div></div>`,
  price: (o) => `<div class="price-line"><b>${esc(o.value || "")}</b><small>${esc(o.per || "")}</small>${o.note ? `<span>${esc(o.note)}</span>` : ""}</div>`,

  /* ── a second wave ─────────────────────────────────────────────────── */
  chart: (o) => {
    const kind = String(o.kind || "line").toLowerCase();
    if (kind === "pie") return extra.pie(o);
    if (kind === "area") return extra.area(o);
    const vals = String(o.values || "3,5,4,8,6,9,7").split(",").map((n) => { const x = Number(n); return Number.isFinite(x) ? x : 0; });
    const hi = Math.max(1, ...vals);
    if (kind === "bars") {
      return `<svg class="mini-chart" viewBox="0 0 240 90" role="img" aria-label="${esc(o.label || "Chart")}">${vals.map((n, i) => `<rect x="${(i * 240 / vals.length + 2).toFixed(1)}" y="${(90 - n / hi * 90).toFixed(1)}" width="${(240 / vals.length - 4).toFixed(1)}" height="${(n / hi * 90).toFixed(1)}"/>`).join("")}</svg>`;
    }
    const pts = vals.map((n, i) => `${(i / Math.max(1, vals.length - 1) * 240).toFixed(1)},${(90 - n / hi * 90).toFixed(1)}`).join(" ");
    return `<svg class="mini-chart" viewBox="0 0 240 90" role="img" aria-label="${esc(o.label || "Chart")}"><polyline points="${pts}"/></svg>`;
  },
  pie: (o) => {
    const vals = String(o.values || "3,5,4,8").split(",").map((n) => Math.max(0, Number(n) || 0));
    const total = vals.reduce((a, b) => a + b, 0) || 1;
    const colours = ["var(--rust)", "var(--sun)", "var(--sky)", "var(--mint)", "var(--plum)"];
    let a0 = -Math.PI / 2;
    const slices = vals.map((v, i) => {
      const share = v / total;
      const a1 = a0 + share * Math.PI * 2;
      const colour = colours[i % colours.length];
      let shape;
      if (share >= 0.9999) {
        shape = `<circle cx="50" cy="50" r="40" fill="${colour}" stroke="var(--ink)" stroke-width="1.5"/>`;
      } else {
        const large = a1 - a0 > Math.PI ? 1 : 0;
        const x0 = 50 + 40 * Math.cos(a0), y0 = 50 + 40 * Math.sin(a0);
        const x1 = 50 + 40 * Math.cos(a1), y1 = 50 + 40 * Math.sin(a1);
        shape = `<path d="M50 50 L${x0.toFixed(2)} ${y0.toFixed(2)} A40 40 0 ${large} 1 ${x1.toFixed(2)} ${y1.toFixed(2)} Z" fill="${colour}" stroke="var(--ink)" stroke-width="1.5"/>`;
      }
      a0 = a1;
      return shape;
    }).join("");
    return `<figure class="pie-fig"><svg class="pie" viewBox="0 0 100 100" role="img" aria-label="${esc(o.label || "Pie chart")}">${slices}<circle cx="50" cy="50" r="17" fill="var(--paper)" stroke="var(--ink)" stroke-width="1.5"/></svg>${o.label ? `<figcaption>${esc(o.label)}</figcaption>` : ""}</figure>`;
  },
  area: (o) => {
    const vals = String(o.values || "3,5,4,8,6,9,7").split(",").map((n) => { const x = Number(n); return Number.isFinite(x) ? x : 0; });
    const hi = Math.max(1, ...vals);
    const pts = vals.map((n, i) => [i / Math.max(1, vals.length - 1) * 240, 90 - (n / hi) * 90]);
    const line = pts.map((p) => p.map((v) => v.toFixed(1)).join(",")).join(" ");
    const fill = `M0,90 ${pts.map((p) => `L${p[0].toFixed(1)},${p[1].toFixed(1)}`).join(" ")} L240,90 Z`;
    return `<svg class="mini-chart area-chart" viewBox="0 0 240 90" role="img" aria-label="${esc(o.label || "Area chart")}"><path d="${fill}"/><polyline points="${line}"/></svg>`;
  },
  map: (o) => `<figure class="map-fig"><div class="map" role="img" aria-label="${esc(o.label || "Map")}${pairs(o.items).length ? `: ${pairs(o.items).map(([n]) => n).join(", ")}` : ""}">${pairs(o.items).map(([n, pos]) => {
    const [x, y] = String(pos || "50,50").split(",").map(Number);
    return `<span class="map-pin" style="--x:${num(x, 50, 0, 100)}%;--y:${num(y, 50, 0, 100)}%"></span><span class="map-label" style="--x:${num(x, 50, 0, 100)}%;--y:${num(y, 50, 0, 100)}%">${esc(n)}</span>`;
  }).join("")}</div>${o.caption ? `<figcaption>${esc(o.caption)}</figcaption>` : ""}</figure>`,
  cookie: (o) => `<div class="cookie${has(o, "inline") ? " inline" : ""}" data-cookie role="${has(o, "inline") ? "region" : "dialog"}" aria-label="${esc(o.label || "Cookies")}"><b class="h3">${esc(o.title || "A biscuit?")}</b><p>${esc(o.text || "")}</p><div class="cookie-actions"><button class="btn sm" type="button" data-cookie-ok>${esc(o.accept || "Fine")}</button><button class="btn ghost sm" type="button" data-cookie-no>${esc(o.reject || "No thanks")}</button></div></div>`,
  "logo-cloud": (o) => `<div class="logo-cloud" role="list" aria-label="${esc(o.label || "Trusted by")}">${list(o.items).map((x) => `<span role="listitem">${esc(x)}</span>`).join("")}</div>`,
  "hover-card": (o) => {
    const id = uid("hc");
    return `<span class="hovercard"><button class="hovercard-trigger" type="button" aria-describedby="${id}">${esc(o.text || "Hover me")}</button><span class="hovercard-body" id="${id}" role="tooltip">${o.title ? `<b>${esc(o.title)}</b><br>` : ""}${esc(o.body || "")}</span></span>`;
  },
  ticket: (o) => `<div class="ticket"><div class="ticket-main"><span class="kicker">${esc(o.kicker || "Admit one")}</span><div class="h3">${esc(o.title || "")}</div><p class="meta">${esc(o.meta || "")}</p></div><div class="ticket-stub"><b>${esc(o.stub || "№ 001")}</b><small>${esc(o.stubNote || "")}</small></div></div>`,
  invoice: (o) => `<div class="invoice"><div class="invoice-head"><div><b>${esc(o.from || "Lord Reset")}</b><p class="meta">${esc(o.fromNote || "")}</p></div><div class="right"><div class="h3">${esc(o.title || "Invoice")}</div><p class="meta">${esc(o.number || "#001")} · ${esc(o.date || "")}</p></div></div><table class="table"><thead><tr><th scope="col">Item</th><th scope="col">Qty</th><th scope="col" class="right">Amount</th></tr></thead><tbody>${pairs(o.items).map(([n, q, a]) => `<tr><td>${esc(n)}</td><td>${esc(q || "1")}</td><td class="right">${esc(a || "")}</td></tr>`).join("")}</tbody></table><div class="invoice-total"><span>Total</span><span>${esc(o.total || "")}</span></div></div>`,
  transfer: (o) => `<div class="transfer" data-transfer><div class="transfer-list" role="group" aria-label="${esc(o.leftLabel || "Available")}">${list(o.items).map((x) => `<label><input type="checkbox" value="${esc(x)}"${o.name ? ` name="${esc(o.name)}"` : ""} aria-checked="false"><span>${esc(x)}</span></label>`).join("")}</div><div class="transfer-mid"><button type="button" data-transfer-add aria-label="Move selected to ${esc(o.rightLabel || "Chosen")}">→</button><button type="button" data-transfer-remove aria-label="Move selected to ${esc(o.leftLabel || "Available")}">←</button></div><div class="transfer-list" role="group" aria-label="${esc(o.rightLabel || "Chosen")}">${list(o.chosen).map((x) => `<label><input type="checkbox" value="${esc(x)}"${o.name ? ` name="${esc(o.name)}"` : ""}><span>${esc(x)}</span></label>`).join("")}</div><p class="sr-only" role="status" data-transfer-status></p></div>`,
  daterange: (o) => `<div class="daterange"><label class="field"><span>${esc(o.from || "From")}</span><input class="input" type="date" name="${esc(o.name || "from")}"></label><label class="field"><span>${esc(o.to || "To")}</span><input class="input" type="date" name="${esc((o.name || "from") + "-to")}"></label></div>`,
  ticker: (o) => {
    const items = pairs(o.items).map(([k, v]) => `<span class="ticker-item"><b>${esc(k)}</b> ${esc(v || "")}</span>`).join("");
    return `<div class="ticker" aria-label="${esc(o.label || "Ticker")}"><div class="ticker-track">${items}${items}</div></div>`;
  },

  /* ── specimens: the system, shown to itself ──────────────────────── */
  "font-specimen": (o) => {
    const fam = { serif: "var(--serif)", sans: "var(--sans)", mono: "var(--mono)" }[o.family] || "var(--serif)";
    return `<div class="font-specimen"><p class="fs-name">${esc(o.name || "Fraunces")}</p>${[12, 18, 28, 40].map((n) => `<p class="fs-line" style="font-size:${n}px;font-family:${fam};font-weight:${n > 30 ? 800 : 400}">${esc(o.text || "The quick brown fox jumps over the lazy dog")}</p>`).join("")}</div>`;
  },
  "type-scale": () => `<div class="token-table">${[["display", "72px", "Fraunces 800"], ["h1", "48px", "Fraunces 800"], ["h2", "34px", "Fraunces 700"], ["h3", "26px", "Fraunces 650"], ["lead", "22px", "Roboto Flex"], ["text", "18px", "Roboto Flex"], ["meta", "14px", "Roboto Flex"]].map(([n, s, f]) => `<div class="token-row"><code>${n}</code><span style="font-size:min(${s}, 10vw)">Aa</span><span>${s} · ${f}</span></div>`).join("")}</div>`,
  "shadow-spec": () => `<div class="shadow-grid">${["xs", "s", "", "l", "xl"].map((k) => `<div class="shadow-tile" style="box-shadow:var(--shadow${k ? `-${k}` : ""})">--shadow${k ? `-${k}` : ""}</div>`).join("")}</div>`,
  "radius-spec": () => `<div class="radius-grid">${["--r0", "--r1", "--r2", "--r3", "--r4", "--r5", "--r6", "--pill"].map((t) => `<div class="radius-tile" style="--r:var(${t})">${t.replace("--", "")}</div>`).join("")}</div>`,
  "spacing-spec": () => `<div class="spacing-grid">${[1, 2, 3, 4, 5, 6, 7, 8, 9].map((n) => `<div class="spacing-row"><span style="width:34px">s${n}</span><span class="spacing-bar" style="--w:var(--s${n})"></span><span>var(--s${n})</span></div>`).join("")}</div>`,
  "token-table": (o) => `<div class="token-table">${pairs(o.items).map(([n, v]) => {
    const safe = String(v || "").replace(/[;}]/g, "");
    return `<div class="token-row"><code>${esc(n)}</code><span>${esc(v || "")}</span>${/^(#|var\(|rgb)/.test(safe) ? `<span class="token-swatch" style="--c:${esc(safe)}"></span>` : ""}</div>`;
  }).join("")}</div>`,
  "palette-ramp": () => `<div class="palette-ramp">${["--rust", "--sun", "--sky", "--mint", "--plum"].map((t) => `<div class="ramp-row"><code>${t}</code>${[20, 45, 70, 100].map((p) => `<span class="ramp-cell" style="--c:color-mix(in srgb, var(${t}) ${p}%, var(--paper))" title="${p}%"></span>`).join("")}</div>`).join("")}</div>`,
  "world-clock": (o) => `<div class="world-clock">${pairs(o.items).map(([city, tz]) => `<div class="wc-row"><span>${esc(city)}</span><time data-clock data-tz="${esc(tz || "")}">--:--</time></div>`).join("")}</div>`,
  receipt: (o) => `<div class="receipt"><div class="receipt-head"><b>${esc(o.title || "RECEIPT")}</b><span>${esc(o.meta || "")}</span></div><div class="receipt-rule"></div>${pairs(o.items).map(([n, p]) => `<div class="receipt-row"><span>${esc(n)}</span><span>${esc(p || "")}</span></div>`).join("")}<div class="receipt-rule"></div><div class="receipt-total"><span>Total</span><span>${esc(o.total || "")}</span></div><p class="receipt-row" style="margin:8px 0 0"><span>${esc(o.note || "Thank you")}</span></p></div>`,
  stamp: (o) => `<span class="stamp"${o.tone ? ` data-tone="${esc(o.tone)}"` : ""}>${esc(o.text || "Approved")}</span>`,
  markdown: (o, body) => `<div class="md">${body || mdRender(o.text || "")}</div>`,
  "motion-demo": (o) => `<div class="motion-demo"><div class="motion-box" tabindex="0">${esc(o.text || "Hover me")}</div><p class="meta">${esc(o.note || "One spring for the whole system: hover to lift, press to settle.")}</p></div>`,

  /* ── more patterns (keep growing) ─────────────────────────────────── */
  feature: (o) => {
    const icons = { star: "★", shield: "🛡", bolt: "⚡", check: "✓", heart: "♥", info: "i" };
    const ic = icons[o.icon] || o.icon || "★";
    return `<div class="feature"${o.tone ? ` data-tone="${esc(o.tone)}"` : ""}><span class="feature-icon" aria-hidden="true">${esc(ic)}</span><div><p class="feature-title">${esc(o.title || "Feature")}</p><p class="meta">${esc(o.text || "")}</p></div></div>`;
  },
  testimonial: (o) => {
    const nm = String(o.name || "A").trim();
    const ini = nm.split(/\s+/).slice(0, 2).map((w) => w[0] || "").join("").toUpperCase() || "A";
    return `<figure class="testimonial"><blockquote>“${esc(o.quote || "")}”</blockquote><figcaption><span class="avatar"${o.tone ? ` data-tone="${esc(o.tone)}"` : ""} aria-hidden="true">${esc(ini)}</span><div><b>${esc(nm)}</b><span class="meta">${esc(o.role || "")}</span></div></figcaption></figure>`;
  },
  cta: (o) => `<div class="cta-band"${o.tone ? ` data-tone="${esc(o.tone)}"` : ""}><div><p class="kicker">${esc(o.kicker || "Ready?")}</p><p class="h2">${esc(o.title || "")}</p>${o.text ? `<p class="meta">${esc(o.text)}</p>` : ""}</div>${o.href ? `<a class="btn primary" href="${esc(safeHref(o.href))}">${esc(o.label || "Go")}</a>` : `<button class="btn primary" type="button">${esc(o.label || "Go")}</button>`}</div>`,
  numlist: (o) => `<ol class="numlist">${pairs(o.items).map(([n, t]) => `<li><span class="numlist-n">${esc(n)}</span><span>${esc(t || n)}</span></li>`).join("")}</ol>`,
  iconlist: (o) => {
    const icons = { star: "★", shield: "🛡", bolt: "⚡", check: "✓", heart: "♥", info: "i", dot: "•" };
    return `<ul class="iconlist">${pairs(o.items).map(([ic, t]) => `<li><span class="iconlist-ic" aria-hidden="true">${esc(icons[ic] || ic || "•")}</span><span>${esc(t || "")}</span></li>`).join("")}</ul>`;
  },
  "logo-cloud": (o) => `<div class="logo-cloud" aria-label="${esc(o.label || "Logos")}">${list(o.items).map((n) => `<span class="logo-pill">${esc(n)}</span>`).join("")}</div>`,
  price: (o) => `<div class="price-card"${o.tone ? ` data-tone="${esc(o.tone)}"` : ""}>${o.tag ? `<span class="tag" data-tone="sun">${esc(o.tag)}</span>` : ""}<p class="price-name">${esc(o.name || "Plan")}</p><p class="price-val"><b>${esc(o.price || "$0")}</b><span>${esc(o.per || "/mo")}</span></p><p class="meta">${esc(o.text || "")}</p>${o.href ? `<a class="btn${o.primary ? " primary" : ""}" href="${esc(o.href)}">${esc(o.label || "Choose")}</a>` : ""}</div>`,
  spoiler: (o) => `<details class="spoiler"${has(o, "open") ? " open" : ""}><summary class="spoiler-sum">${esc(o.label || "Reveal")}</summary><div class="spoiler-body">${o.text ? `<p>${esc(o.text)}</p>` : ""}${o.html || ""}</div></details>`,
  sidenav: (o) => `<nav class="sidenav" aria-label="${esc(o.label || "Section")}">${o.title ? `<p class="sidenav-title">${esc(o.title)}</p>` : ""}<ul>${pairs(o.items).map(([l, h], i) => `<li><a href="${esc(safeHref(h || "#"))}"${i === 0 && has(o, "current") ? ` aria-current="page"` : ""}>${esc(l)}</a></li>`).join("")}</ul></nav>`,
  breadcrumb: (o) => {
    const items = pairs(o.items);
    return `<nav class="breadcrumb" aria-label="${esc(o.label || "Breadcrumb")}"><ol>${items.map(([l, h], i) => `<li>${i === items.length - 1 ? `<span aria-current="page">${esc(l)}</span>` : `<a href="${esc(safeHref(h || "#"))}">${esc(l)}</a>`}</li>`).join("")}</ol></nav>`;
  },
  pagination: (o) => {
    const total = Math.max(1, Math.floor(num(o.pages, 5)));
    const cur = Math.min(total, Math.max(1, Math.floor(num(o.page, 1))));
    const href = (n) => `#${esc(o.prefix || "page")}-${n}`;
    const nums = [];
    for (let i = 1; i <= total && i <= 7; i++) nums.push(i);
    return `<nav class="pagination" aria-label="${esc(o.label || "Pagination")}"><a class="page-link${cur <= 1 ? " is-disabled" : ""}" href="${cur > 1 ? href(cur - 1) : "#"}" aria-label="Previous page"${cur <= 1 ? ` aria-disabled="true" tabindex="-1"` : ""}>←</a>${nums.map((n) => `<a class="page-link${n === cur ? " is-current" : ""}" href="${href(n)}"${n === cur ? ` aria-current="page"` : ""}>${n}</a>`).join("")}<a class="page-link${cur >= total ? " is-disabled" : ""}" href="${cur < total ? href(cur + 1) : "#"}" aria-label="Next page"${cur >= total ? ` aria-disabled="true" tabindex="-1"` : ""}>→</a></nav>`;
  },
};
