/* LRDL v9 - extra blocks. The rest of the catalog: real media engines,
   editors, boards, readers, and the remaining names from the v5/v6 history.
   Merged after the core + extended sets, so an entry here can also refine an
   earlier one (lottie is the real player now). */

import { esc, pairs, list, has, clsx, uid, num } from "./helpers.js";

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
    return `<section class="kb-col" aria-label="${esc(title)}"><header class="kb-head"><span class="kb-title">${esc(title)}</span><span class="kb-count">${bits.length}</span></header>${bits.map((c) => `<div class="kb-card">${esc(c)}</div>`).join("")}</section>`;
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
  nav: (o) => `<nav aria-label="${esc(o.label || "Sections")}"><ul class="nav-list">${pairs(o.items).map(([l, h]) => l === "-" ? `<li class="nav-sep" aria-hidden="true"></li>` : `<li><a href="${esc(h || "#")}"${o.current === l ? ' aria-current="page"' : ""}>${esc(l)}</a></li>`).join("")}</ul></nav>`,
  spy: (o) => `<nav class="spy" aria-label="${esc(o.label || "On this page")}" data-spy>${pairs(o.items).map(([l, h]) => `<a href="${esc(h || "#")}" data-spy-target="${esc((h || "").replace(/^#/, ""))}">${esc(l)}</a>`).join("")}</nav>`,
  scrollprogress: (o) => `<div class="scrollprogress" data-scrollprogress role="progressbar" aria-label="${esc(o.label || "Page progress")}" aria-valuemin="0" aria-valuemax="100" aria-valuenow="0"></div>`,
  backtotop: (o) => `<button class="backtotop" type="button" data-backtotop aria-label="${esc(o.label || "Back to top")}">↑</button>`,

  /* ── reader furniture ─────────────────────────────────────────────── */
  clock: (o) => `<time class="clock" data-clock${o.format ? ` data-format="${esc(o.format)}"` : ""}>--:--</time>`,
  timeago: (o) => `<time class="timeago" data-timeago data-at="${esc(o.at || "")}"${o.at && /^\d+$/.test(o.at) ? ` data-epoch="${esc(o.at)}"` : ""}>${esc(o.text || "just now")}</time>`,
  readingtime: (o) => `<span class="readingtime" data-readingtime data-target="${esc(o.target || "")}" data-wpm="${num(o.wpm, 220, 80, 500)}" data-text="${esc(o.text || "")}">a minute or two</span>`,
  counter: (o) => `<div class="counter"><span data-count="${num(o.value, 0)}">${num(o.value, 0)}</span>${o.label ? `<small>${esc(o.label)}</small>` : ""}</div>`,
  like: (o) => `<button class="like" type="button" data-like aria-pressed="false"><span class="heart" aria-hidden="true">♥</span><span data-like-count>${num(o.count, 0)}</span><span class="sr-only">likes</span></button>`,
  fab: (o) => o.href ? `<a class="fab" href="${esc(o.href)}" aria-label="${esc(o.label || "New")}">${esc(o.icon || "+")}</a>` : `<button class="fab" type="button" aria-label="${esc(o.label || "New")}">${esc(o.icon || "+")}</button>`,
  brandbar: (o) => `<div class="brandbar"><span class="bar-mark" aria-hidden="true">${esc(o.mark || (o.name || "?").slice(0, 1))}</span><b>${esc(o.name || "Site")}${o.accent ? ` <i>${esc(o.accent)}</i>` : ""}</b>${o.actions ? `<span class="brandbar-actions">${pairs(o.actions).map(([l, h]) => `<a class="btn sm ghost" href="${esc(h || "#")}">${esc(l)}</a>`).join("")}</span>` : ""}</div>`,
  actions: (o, body) => `<div class="cluster">${body || pairs(o.items).map(([l, h], i) => `<a class="btn${i ? " ghost" : ""}" href="${esc(h || "#")}">${esc(l)}</a>`).join("")}</div>`,

  /* ── decorative layout ───────────────────────────────────────────── */
  parallax: (o, body) => `<div class="parallax" data-parallax style="--h:${esc(o.height || "220px")}"><div class="pl-layer" data-speed="0.35" aria-hidden="true">${esc(o.back || "✦ ✦ ✦")}</div><div class="pl-layer pl-front" data-speed="-0.2">${body || esc(o.text || "Parallax")}</div></div>`,
  shelf: (o, body) => `<div class="shelf" tabindex="0" role="region" aria-label="${esc(o.label || "Shelf")}">${body || ""}</div>`,
  mask: (o) => `<div class="mask${has(o, "circle") ? " circle" : ""}"><img src="${esc(o.src || "")}" alt="${esc(o.alt || "")}" loading="lazy"></div>`,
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
  photo: (o) => `<figure class="photo"><img src="${esc(o.src || "")}" alt="${esc(o.alt || "")}" loading="lazy" style="--ar:${esc(o.ratio || "4 / 3")}"><figcaption><span>${esc(o.label || "")}</span><span>${esc(o.meta || "")}</span></figcaption></figure>`,
  gitem: (o) => `<figure class="gitem"><img src="${esc(o.src || "")}" alt="${esc(o.alt || "")}" loading="lazy"><figcaption>${esc(o.label || "")}</figcaption></figure>`,
  "gallery-grid": (o) => `<div class="gallery-grid">${pairs(o.items).map(([src, l]) => `<figure class="gitem"><img src="${esc(src)}" alt="${esc(l || "")}" loading="lazy"><figcaption>${esc(l || "")}</figcaption></figure>`).join("")}</div>`,
  file: (o) => files(o),

  /* ── media players ───────────────────────────────────────────────── */
  player: (o) => `<div class="player" data-player><div class="player-top"><span class="player-art" aria-hidden="true">${esc(o.mark || "♪")}</span><span class="player-meta"><b>${esc(o.title || "A song")}</b><span>${esc(o.artist || "An artist")}</span></span></div><div class="progress" aria-hidden="true"><span style="--v:${num(o.progress, 30, 0, 100)}%"></span></div><div class="player-controls"><button type="button" aria-label="Previous">⏮</button><button class="is-main" type="button" data-player-main aria-label="Play">▶</button><button type="button" aria-label="Next">⏭</button></div>${o.src ? `<audio preload="metadata" src="${esc(o.src)}" data-player-audio></audio>` : ""}</div>`,

  /* ── real engines ────────────────────────────────────────────────── */
  pdf: (o) => {
    const title = o.title || "PDF";
    return `<figure class="pdf" data-pdf data-src="${esc(o.src || "")}" data-title="${esc(title)}" style="--h:${esc(o.height || "480px")}"><div class="pdf-bar"><b class="pdf-name">${esc(title)}</b><span class="pdf-count" data-pdf-count aria-live="polite">– / –</span><div class="pdf-tools"><button class="pdf-btn" type="button" data-pdf-prev aria-label="Previous page" disabled>‹</button><button class="pdf-btn" type="button" data-pdf-next aria-label="Next page" disabled>›</button><button class="pdf-btn" type="button" data-pdf-out aria-label="Zoom out">−</button><span class="pdf-scale" data-pdf-scale>100%</span><button class="pdf-btn" type="button" data-pdf-in aria-label="Zoom in">+</button><a class="pdf-btn" href="${esc(o.src || "")}" download aria-label="Download">↓</a></div></div><div class="pdf-stage" data-pdf-stage tabindex="0" role="region" aria-label="${esc(title)} pages"><canvas data-pdf-canvas role="img" aria-label="${esc(title)}"></canvas><p class="pdf-note" data-pdf-note>Loading PDF…</p></div></figure>`;
  },
  model: (o) => {
    const cap = o.caption || "A 3D model";
    return `<figure class="model" data-model data-src="${esc(o.src || "")}" data-srcs="${esc(o.src || "")}" style="--ar:${esc(o.ratio || "4 / 3")}"><div class="model-stage" data-model-stage><canvas data-model-canvas aria-label="${esc(cap)}" tabindex="0"></canvas><p class="model-note" data-model-note>Loading the model…</p></div><div class="model-tools"><button class="model-btn" type="button" data-model-spin aria-pressed="false">Spin</button><button class="model-btn" type="button" data-model-wire aria-pressed="false">Wireframe</button><button class="model-btn" type="button" data-model-reset>Reset</button>${o.download ? `<a class="model-btn" href="${esc(o.src || "")}" download>Download</a>` : ""}</div><figcaption class="model-cap">${esc(cap)}</figcaption></figure>`;
  },
  lottie: (o) => `<div class="lottie-box" data-lottie data-src="${esc(o.src || "/lrdl/lottie/pulse.json")}" style="--size:${esc(o.size || "96px")}" role="img" aria-label="${esc(o.label || "Animation")}"></div>`,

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
  searchbar: (o) => `<form class="input-row" role="search" action="#"><label class="sr-only" for="${uid("sb")}">${esc(o.label || "Search")}</label><input class="input" id="${uid("sb")}" type="search" placeholder="${esc(o.placeholder || "Search…")}" name="${esc(o.name || "q")}"><button class="btn" type="submit">${esc(o.text || "Search")}</button></form>`,
  filterbar: (o) => `<div class="filterbar" data-filterbar><input class="filterbar-input" type="search" placeholder="${esc(o.placeholder || "Filter…")}" aria-label="${esc(o.label || "Filter")}"><span class="filterbar-count" data-count aria-live="polite">${list(o.items).length}</span><button class="btn sm filterbar-clear" type="button" data-clear hidden>Clear</button></div><ul class="filter-list">${list(o.items).map((x) => `<li class="filter-item">${esc(x)}</li>`).join("")}</ul>`,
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
  biganswer: (o) => `<div class="biganswer"><span class="ba-word">${esc(o.word || "10x")}</span><p class="ba-body">${esc(o.body || "")}</p></div>`,

  /* ── tiny actions ───────────────────────────────────────────────── */
  share: (o) => `<button class="btn ghost" type="button" data-share data-title="${esc(o.title || "")}" data-url="${esc(o.url || "")}">${esc(o.text || "Share")}</button>`,
  print: (o) => `<button class="btn ghost" type="button" data-print>${esc(o.text || "Print")}</button>`,
  speak: (o) => `<button class="btn ghost" type="button" data-speak data-text="${esc(o.text || "")}">${esc(o.label || "Read it aloud")}</button>`,
  toastbutton: (o) => `<button class="btn" type="button" data-toast="${esc(o.text || "Saved")}"${o.tone ? ` data-tone="${esc(o.tone)}"` : ""}>${esc(o.label || o.text || "Toast")}</button>`,
  "card-link": (o) => `<a class="card-link" href="${esc(o.href || "#")}"><b>${esc(o.title || "A linked card")}</b>${o.text ? `<span>${esc(o.text)}</span>` : ""}<i aria-hidden="true">→</i></a>`,
  "hero-actions": (o) => `<div class="cluster">${pairs(o.items).map(([t, h], i) => `<a class="btn${i ? " ghost" : ""}" href="${esc(h || "#")}">${esc(t)}</a>`).join("")}</div>`,
  "link-list": (o) => `<ul class="link-list">${pairs(o.items).map(([l, h]) => `<li><a href="${esc(h || "#")}">${esc(l)}<i aria-hidden="true">→</i></a></li>`).join("")}</ul>`,
  note: (o, body) => `<aside class="sidenote">${body || esc(o.text || "")}</aside>`,
  notification: (o) => `<button class="bell" type="button" aria-label="${esc(o.label || "Notifications")}${o.count ? `: ${esc(o.count)} unread` : ""}"><span aria-hidden="true">🔔</span>${o.count ? `<b class="bell-count" aria-hidden="true">${esc(o.count)}</b>` : ""}</button>`,
  presence: (o) => `<div class="presence"><span class="avatar" aria-hidden="true">${esc((o.name || "?").slice(0, 1).toUpperCase())}</span><div><b>${esc(o.name || "")}</b><span class="status"${o.state ? ` data-state="${esc(o.state)}"` : ""}><i aria-hidden="true"></i>${esc(o.note || "Online")}</span></div></div>`,
  price: (o) => `<div class="price-line"><b>${esc(o.value || "")}</b><small>${esc(o.per || "")}</small>${o.note ? `<span>${esc(o.note)}</span>` : ""}</div>`,
};
