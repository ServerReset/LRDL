/* LRDL v9 - extended blocks: data, media, overlays, navigation, page
   patterns and the playful pieces. */

import { esc, pairs, list, has, clsx, uid, num, safeHref } from "./helpers.js";

/* reject CSS injection primitives in inline custom-property values */
const safeCss = (v, fallback = "") => {
  const s = String(v ?? "").trim();
  if (!s) return fallback;
  if (/[;{}<>\\"\r\n\u0000-\u001f]|(?:url|expression)\s*\(/i.test(s)) return fallback;
  return s;
};

export const more = {
  /* ── data ───────────────────────────────────────────────────────────── */
  table: (o) => {
    const head = list(o.head);
    return `<div class="table-wrap" tabindex="0" role="region" aria-label="${esc(o.label || o.caption || "Table")}"><table class="table${has(o, "stack") ? " stack" : ""}">${o.caption ? `<caption>${esc(o.caption)}</caption>` : ""}<thead><tr>${head.map((h) => `<th scope="col">${esc(h)}</th>`).join("")}</tr></thead><tbody>${pairs(o.rows).map((r) => `<tr>${r.map((c, j) => `<td${has(o, "stack") ? ` data-label="${esc(head[j] || "")}"` : ""}>${esc(c)}</td>`).join("")}</tr>`).join("")}</tbody></table></div>`;
  },
  datagrid: (o) => {
    const head = list(o.head);
    return `<div class="dg" data-datagrid><div class="table-wrap" tabindex="0" role="region" aria-label="${esc(o.label || o.caption || "Data table")}"><table class="table"${o.label || o.caption ? ` aria-label="${esc(o.label || o.caption)}"` : ""}><thead><tr>${head.map((h, i) => `<th scope="col"><button class="dg-sort" type="button" data-col="${i}">${esc(h)} <span aria-hidden="true">↕</span></button></th>`).join("")}</tr></thead><tbody>${pairs(o.rows).map((r) => `<tr>${r.map((c) => `<td>${esc(c)}</td>`).join("")}</tr>`).join("")}</tbody></table></div></div>`;
  },
  kv: (o) => `<dl class="kv">${String(o.items || "").split(";").map((r) => r.split("|").slice(0, 2).map((c) => c.trim())).filter((r) => r.length && r[0]).map(([t, d]) => `<div><dt>${esc(t)}</dt><dd>${esc(d || "")}</dd></div>`).join("")}</dl>`,
  stat: (o) => `<div class="stat"${o.tone ? ` data-tone="${esc(o.tone)}"` : ""}><b${has(o, "count") && /^\d+$/.test(o.value || "") ? ` data-count="${Number(o.value)}"` : ""}>${esc(o.value || "")}</b><span>${esc(o.label || "")}</span></div>`,
  stats: (o) => `<div class="stats">${pairs(o.items).map(([v, l], i) => `<div class="stat"${["", "sun", "mint", "sky"][i % 4] ? ` data-tone="${["", "sun", "mint", "sky"][i % 4]}"` : ""}><b>${esc(v)}</b><span>${esc(l || "")}</span></div>`).join("")}</div>`,
  statband: (o) => `<div class="statband">${pairs(o.items).map(([n, l]) => `<div><b>${esc(n)}</b><span>${esc(l || "")}</span></div>`).join("")}</div>`,
  bignum: (o) => `<div class="bignum"><b${has(o, "count") && /^\d+(\.\d+)?$/.test(o.value || "") ? ` data-count="${Number(o.value)}"` : ""}>${esc(o.value || "")}</b><span>${esc(o.label || "")}</span></div>`,
  kpi: (o) => `<div class="kpi"><small>${esc(o.label || "")}</small><b>${esc(o.value || "")}</b>${o.note ? `<span>${esc(o.note)}</span>` : ""}</div>`,
  metric: (o) => `<div class="metric"><small>${esc(o.label || "")}</small><b>${esc(o.value || "")}</b>${o.delta ? `<span class="delta" data-dir="${esc(o.dir || "up")}">${o.dir === "down" ? "↓" : "↑"} ${esc(o.delta)}</span>` : ""}</div>`,
  metrics: (o, body) => `<div class="metrics">${body || pairs(o.items).map(([v, l]) => `<div class="metric"><b>${esc(v)}</b><small>${esc(l || "")}</small></div>`).join("")}</div>`,
  delta: (o) => `<span class="delta" data-dir="${esc(o.dir || "up")}">${o.dir === "down" ? "↓" : "↑"} ${esc(o.text || "")}</span>`,
  spark: (o) => {
    const vals = String(o.values || "3,5,4,8,6,9,7").split(",").map((n) => { const x = Number(n); return Number.isFinite(x) ? x : 0; });
    const hi = Math.max(1, ...vals);
    const pts = vals.map((n, i) => `${(i / Math.max(1, vals.length - 1) * 120).toFixed(1)},${(36 - n / hi * 36).toFixed(1)}`).join(" ");
    return `<svg class="spark" viewBox="0 0 120 36" role="img" aria-label="${esc(o.label || "Trend")}"><polyline points="${pts}"/></svg>`;
  },
  bars: (o) => {
    const vals = String(o.values || "4,7,5,9,6").split(",").map((n) => { const x = Number(n); return Number.isFinite(x) ? x : 0; });
    const hi = Math.max(1, ...vals);
    return `<div class="mini-bars" role="img" aria-label="${esc(o.label || "Bars")}">${vals.map((n) => `<i style="--h:${(n / hi * 100).toFixed(0)}%"></i>`).join("")}</div>`;
  },
  donut: (o) => {
    const v = num(o.value, 0, 0, 100);
    return `<div class="mini-donut" role="img" aria-label="${esc(o.label || "Value")}: ${v}%"><svg viewBox="0 0 36 36" aria-hidden="true"><circle cx="18" cy="18" r="15.5"/><circle class="fg" cx="18" cy="18" r="15.5" stroke-dasharray="${(v * 0.974).toFixed(1)} 100"/></svg><b>${v}%</b></div>`;
  },
  gauge: (o) => {
    const v = num(o.value, 0, 0, 100);
    return `<div class="mini-gauge" role="img" aria-label="${esc(o.label || "Gauge")}: ${v}%"><svg viewBox="0 0 100 54" aria-hidden="true"><path d="M6 50 A44 44 0 0 1 94 50" class="track"/><path d="M6 50 A44 44 0 0 1 94 50" class="fill" stroke-dasharray="${(v / 100 * 138).toFixed(1)} 999"/></svg><b>${v}%</b></div>`;
  },
  heatmap: (o) => {
    const weeks = num(o.weeks, 12, 4, 30);
    let seed = num(o.seed, 3, 1, 9999);
    const rnd = () => { seed = (seed * 1664525 + 1013904223) % 4294967296; return seed / 4294967296; };
    return `<div class="mini-heat" role="img" aria-label="${esc(o.label || "Activity")}">${Array.from({ length: weeks * 7 }, () => `<i style="--l:${Math.floor(rnd() * 4)}"></i>`).join("")}</div>`;
  },
  legend: (o) => `<ul class="legend" role="list">${pairs(o.items).map(([l, c]) => `<li><i class="dot" style="--c:${esc(safeCss(c, "var(--mint)"))}" aria-hidden="true"></i>${esc(l)}</li>`).join("")}</ul>`,
  funnel: (o) => {
    const rows = pairs(o.items).map(([l, n]) => [l, Number(n) || 0]);
    const top = Math.max(1, ...rows.map((r) => r[1]));
    return `<div class="funnel">${rows.map(([l, n], i) => {
      const v = (n / top * 100).toFixed(1);
      return `<div class="fn-row"><span>${esc(l)}</span><span class="fn-bar"><i style="--v:${v}%;--i:${i}"></i></span><span class="fn-n">${esc(n)}</span></div>`;
    }).join("")}</div>`;
  },
  gantt: (o) => `<table class="gantt">${o.caption ? `<caption class="meta" style="text-align:left;margin-bottom:8px">${esc(o.caption)}</caption>` : ""}<tbody>${pairs(o.items).map(([task, span]) => {
    const [s, len] = String(span || "").split("-").map(Number);
    const st = num(s, 0, 0, 100), l = num(len, 20, 2, 100 - st);
    return `<tr><th scope="row">${esc(task)}</th><td><span class="g-track"><i style="--s:${st}%;--l:${l}%"></i></span></td></tr>`;
  }).join("")}</tbody></table>`,
  quadrant: (o) => `<figure class="quadrant"><div class="quad-grid" role="img" aria-label="${esc(o.label || "Quadrant")}${pairs(o.items).length ? `: ${pairs(o.items).map(([n, pos]) => `${n} (${pos || "50,50"})`).join(", ")}` : ""}">${pairs(o.items).map(([n, pos]) => {
    const [x, y] = String(pos || "50,50").split(",").map(Number);
    return `<span class="q-dot" style="--x:${num(x, 50, 0, 100)}%;--y:${num(y, 50, 0, 100)}%" title="${esc(n)}"></span>`;
  }).join("")}${o.x ? `<span class="q-axis q-x" aria-hidden="true">${esc(o.x)}</span>` : ""}${o.y ? `<span class="q-axis q-y" aria-hidden="true">${esc(o.y)}</span>` : ""}</div>${o.caption ? `<figcaption>${esc(o.caption)}</figcaption>` : ""}</figure>`,
  colors: (o) => `<div class="colors">${pairs(o.items).map(([n, v]) => `<div class="color"><i style="--c:${esc(safeCss(v, "transparent"))}"></i><b>${esc(n)}</b><span>${esc(v)}</span></div>`).join("")}</div>`,
  swatches: (o) => `<div class="swatches">${list(o.items).map((c) => `<span class="swatch" style="--c:${esc(safeCss(c, "transparent"))}" title="${esc(c)}" role="img" aria-label="${esc(c)}"></span>`).join("")}</div>`,
  contrast: (o) => {
    const bg = /^#[0-9a-f]{6}$/i.test(o.bg || "") ? o.bg : "#14110d";
    const fg = /^#[0-9a-f]{6}$/i.test(o.fg || "") ? o.fg : "#fbf6ec";
    const lum = (hex) => {
      const c = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255).map((x) => (x <= 0.03928 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4));
      return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];
    };
    const ratio = ((Math.max(lum(bg), lum(fg)) + 0.05) / (Math.min(lum(bg), lum(fg)) + 0.05)).toFixed(2);
    return `<div class="contrast"><div class="ct-preview" style="--bg:${esc(bg)};--fg:${esc(fg)}"><b>Aa</b><span>The quick brown fox</span><small>jumps over the lazy dog</small></div><div class="ct-row"><span class="badge">${ratio}:1</span><span class="caption">${Number(ratio) >= 4.5 ? "AA text" : "below AA"}</span></div></div>`;
  },
  keys: (o) => `<div class="keys">${pairs(o.items).map(([k, l]) => `<div class="key-row"><span>${esc(l)}</span><span class="key-combo">${String(k).split("+").filter(Boolean).map((x) => `<kbd class="kbd">${esc(x.trim())}</kbd>`).join("")}</span></div>`).join("")}</div>`,
  diff: (o) => `<pre class="block-diff" tabindex="0" aria-label="${esc(o.label || "Diff")}">${String(o.lines || "").split(";").filter(Boolean).map((l) => `<i data-k="${l[0] === "+" ? "add" : l[0] === "-" ? "del" : "same"}">${esc(l)}</i>`).join("")}</pre>`,
  diffstat: (o) => {
    const a = Math.max(0, Number(o.added) || 0), d = Math.max(0, Number(o.deleted) || 0);
    return `<div class="diffstat"><span class="meta">${esc(o.label || "Diff")}</span><span class="ds-bar" aria-hidden="true"><i class="ds-add" style="flex:${a}"></i><i class="ds-del" style="flex:${d}"></i></span><span class="ds-n">+${a} −${d}</span></div>`;
  },
  json: (o) => {
    let pretty = String(o.text || "{}");
    try { pretty = JSON.stringify(JSON.parse(pretty), null, 2); } catch { /* keep it raw */ }
    return `<pre class="block-json" tabindex="0"><code>${esc(pretty)}</code></pre>`;
  },
  terminal: (o) => `<pre class="block-terminal" tabindex="0" aria-label="${esc(o.label || "Terminal")}"><header aria-hidden="true"><i></i><i></i><i></i></header><code>${esc(String(o.text || "$ echo hello\\nhello").replace(/\\n/g, "\n"))}</code></pre>`,
  log: (o) => `<ol class="block-log" role="log" aria-label="${esc(o.label || "Log")}">${String(o.items || "").split(";").filter(Boolean).map((x) => `<li>${esc(x)}</li>`).join("")}</ol>`,
  tree: (o) => `<ul class="block-tree" tabindex="0" aria-label="${esc(o.label || "Tree")}">${String(o.items || "").split(";").filter(Boolean).map((x) => `<li style="--d:${(x.match(/^\s*/) || [""])[0].length}">${esc(x.trim())}</li>`).join("")}</ul>`,
  activity: (o) => `<ul class="activity" role="list">${pairs(o.items).map(([t, w], i) => `<li${i === 0 ? ' class="is-now"' : ""}><span>${esc(t)}</span>${w ? `<time>${esc(w)}</time>` : ""}</li>`).join("")}</ul>`,
  timeline: (o, body) => `<ul class="timeline">${body || pairs(o.items).map(([t, w], i) => `<li${i === 0 ? ' class="is-now"' : ""}><b>${esc(t)}</b>${w ? `<time>${esc(w)}</time>` : ""}</li>`).join("")}</ul>`,
  steps: (o) => `<ol class="block-steps" role="list">${list(o.items).map((x) => `<li>${esc(x)}</li>`).join("")}</ol>`,
  changelog: (o) => `<ol class="changelog" role="list">${pairs(o.items).map(([v, d]) => `<li><b>${esc(v)}</b><span>${esc(d)}</span></li>`).join("")}</ol>`,
  countdown: (o) => {
    const to = Date.parse(o.to || "");
    return `<div class="countdown" role="timer"${Number.isFinite(to) ? ` data-countdown data-to="${esc(o.to)}"` : ""}>${Number.isFinite(to) ? esc(o.time || "00:00:00") : "—"}</div>`;
  },
  calendar: (o) => {
    const month = num(o.month, 12, 1, 12), year = num(o.year, 2026, 1970, 2100);
    const first = new Date(year, month - 1, 1);
    const days = new Date(year, month, 0).getDate();
    const pad = first.getDay();
    const cells = [];
    for (let i = 0; i < pad; i++) cells.push("<td></td>");
    for (let d = 1; d <= days; d++) cells.push(`<td><button class="cal-day" type="button"${num(o.day, 0) === d ? ' aria-current="date"' : ""}>${d}</button></td>`);
    while (cells.length % 7) cells.push("<td></td>");
    const rows = Array.from({ length: cells.length / 7 }, (_, r) => `<tr>${cells.slice(r * 7, r * 7 + 7).join("")}</tr>`).join("");
    return `<div class="calendar"><header class="cal-head"><button class="cal-nav" type="button" aria-label="Previous month">‹</button><b class="cal-title">${esc(first.toLocaleString("en-US", { month: "long" }))} ${year}</b><button class="cal-nav" type="button" aria-label="Next month">›</button></header><table class="cal-grid"><thead><tr>${["S", "M", "T", "W", "T", "F", "S"].map((d, i) => `<th scope="col" aria-label="${["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"][i]}">${d}</th>`).join("")}</tr></thead><tbody>${rows}</tbody></table></div>`;
  },
  poll: (o) => {
    const id = uid("poll");
    return `<div class="poll" data-poll role="group" aria-label="${esc(o.question || "Poll")}"><b class="poll-q">${esc(o.question || "")}</b>${pairs(o.options).map(([l, p], i) => `<label class="poll-opt"><input type="radio" name="${id}" value="${i}"><span class="poll-label">${esc(l)}</span><small>${esc(p || "")}%</small><span class="poll-bar" aria-hidden="true"><i style="--w:${num(p, 0, 0, 100)}%"></i></span></label>`).join("")}<button class="btn" type="button" data-poll-vote>Vote</button></div>`;
  },
  filelist: (o) => `<div class="filelist">${pairs(o.items).map(([n, s]) => `<div class="file-row"><span class="file-ico" aria-hidden="true">${esc((n.split(".").pop() || "?").slice(0, 3).toUpperCase())}</span><span>${esc(n)}</span><small>${esc(s || "")}</small></div>`).join("")}</div>`,
  chart: (o) => more.spark(o),

  /* ── media ──────────────────────────────────────────────────────────── */
  image: (o) => {
    const ratio = /^[\d.\s/]+$/.test(o.ratio || "") ? o.ratio : "auto";
    const tint = safeCss(o.tint, "var(--mint)");
    return `<figure class="image">${o.src ? `<img src="${esc(o.src)}" alt="${esc(o.alt || "")}" loading="lazy" style="--ar:${ratio}">` : `<span class="image-frame" style="--ar:${ratio === "auto" ? "4 / 3" : ratio};--tint:${esc(tint)}" aria-hidden="true">${esc(o.mark || "✦")}</span>`}${o.caption ? `<figcaption>${esc(o.caption)}</figcaption>` : ""}</figure>`;
  },
  picture: (o) => more.image(o),
  figure: (o) => more.image({ ...o, tint: o.tint || "var(--sky)" }),
  video: (o) => `<figure class="block-media"><video class="bm-video" controls playsinline preload="metadata"${o.poster ? ` poster="${esc(o.poster)}"` : ""} src="${esc(o.src || "")}"${o.caption ? ` aria-label="${esc(o.caption)}"` : ""}></video>${o.caption ? `<figcaption>${esc(o.caption)}</figcaption>` : ""}</figure>`,
  audio: (o) => `<audio controls preload="metadata" src="${esc(o.src || "")}" aria-label="${esc(o.label || "Audio")}"></audio>`,
  "audio-player": (o) => `<div class="player-audio" data-audio-player><button type="button" data-ap-toggle aria-label="Play">▶</button><input type="range" min="0" max="100" value="0" aria-label="Seek" data-ap-seek><span class="time" data-ap-time>0:00</span><audio preload="metadata" src="${esc(o.src || "")}" data-ap-audio></audio></div>`,
  carousel: (o) => {
    const imgs = String(o.images || "").split("|").map((x) => x.trim()).filter(Boolean);
    if (!imgs.length) return "";
    return `<div class="carousel" data-carousel><div class="car-track" tabindex="0" role="region" aria-label="${esc(o.label || "Carousel")}">${imgs.map((src, i) => `<figure class="car-slide"><img src="${esc(src)}" alt="${esc(o.alt || "Slide")} ${i + 1}" loading="lazy"></figure>`).join("")}</div><div class="car-nav"><button class="car-btn" type="button" data-prev aria-label="Previous">‹</button><button class="car-btn" type="button" data-next aria-label="Next">›</button></div></div>`;
  },
  gallery: (o, body) => `<div class="mini-gallery">${body || list(o.items).map((x) => `<span class="mg-cell">${esc(x)}</span>`).join("")}</div>`,
  embed: (o) => `<figure class="embed"><iframe src="${esc(safeHref(o.src || "about:blank"))}" title="${esc(o.title || "Embedded content")}" loading="lazy" sandbox="${esc(o.sandbox || "allow-scripts allow-popups")}"></iframe>${o.caption ? `<figcaption>${esc(o.caption)}</figcaption>` : ""}</figure>`,
  "file-viewer": (o) => `<div class="file-viewer"><div class="fv-top"><span class="fv-kind">${esc(o.kind || "TXT")}</span><span class="fv-name" title="${esc(o.name || "notes.txt")}">${esc(o.name || "notes.txt")}</span><span class="fv-size">${esc(o.size || "")}</span></div><div class="fv-body">${o.text ? `<pre class="fv-code" tabindex="0" role="region" aria-label="${esc(o.name || "File contents")}"><code>${esc(o.text)}</code></pre>` : `<p class="fv-empty">${esc(o.empty || "Nothing to show.")}</p>`}</div></div>`,
  waveform: (o) => {
    const vals = String(o.values || "3,5,8,4,9,6,7,5,8,3,6,9,4,7,5,8").split(",").map((n) => { const x = Number(n); return Number.isFinite(x) ? x : 0; });
    const hi = Math.max(1, ...vals), played = num(o.played, 5, 0, vals.length);
    return `<div class="waveform" role="img" aria-label="${esc(o.label || "Waveform")}">${vals.map((n, i) => `<i style="--h:${(n / hi * 100).toFixed(0)}%"${i < played ? ' class="is-on"' : ""}></i>`).join("")}</div>`;
  },
  zoom: (o) => `<figure class="zoom"><div class="zoom-stage" tabindex="0" data-zoom data-src="${esc(o.src || "")}"><img src="${esc(o.src || "")}" alt="${esc(o.alt || "A photo to zoom")}" loading="lazy"><span class="zoom-lens" aria-hidden="true"></span></div>${o.caption ? `<figcaption>${esc(o.caption)}</figcaption>` : ""}</figure>`,

  /* ── overlays ───────────────────────────────────────────────────────── */
  dialog: (o) => {
    const id = uid("dlg");
    return `<button class="btn" type="button" data-dlg-open="${id}">${esc(o.text || "Open dialog")}</button><dialog class="v9-dialog" id="${id}" aria-labelledby="${id}-t"><h3 class="h3" id="${id}-t">${esc(o.title || "Dialog")}</h3><p>${esc(o.body || "")}</p><div class="dialog-actions"><button class="btn" type="button" data-dlg-close>Close</button></div></dialog>`;
  },
  drawer: (o) => {
    const id = uid("drw");
    return `<button class="btn" type="button" popovertarget="${id}">${esc(o.text || "Open drawer")}</button><div class="drawer" id="${id}" popover role="dialog" aria-label="${esc(o.title || "Drawer")}"><header class="drawer-head"><b>${esc(o.title || "Drawer")}</b><button class="drawer-close" type="button" popovertarget="${id}" popovertargetaction="hide" aria-label="Close">×</button></header><input class="input drawer-search" type="search" placeholder="${esc(o.placeholder || "Filter…")}" aria-label="Filter"><ul class="drawer-list">${list(o.items).map((x) => `<li><a href="#">${esc(x)}</a></li>`).join("")}</ul></div>`;
  },
  popover: (o) => {
    const id = uid("pop");
    return `<button class="btn" type="button" popovertarget="${id}">${esc(o.text || "Open popover")}</button><div class="v9-pop" id="${id}" popover>${o.title ? `<b>${esc(o.title)}</b>` : ""}<p>${esc(o.body || "")}</p></div>`;
  },
  menu: (o) => {
    const id = uid("menu");
    return `<button class="btn" type="button" popovertarget="${id}" aria-haspopup="menu">${esc(o.text || "Menu")}</button><div class="v9-pop menu" id="${id}" popover role="menu" aria-label="${esc(o.text || "Menu")}">${pairs(o.items).map(([l, h]) => `<a role="menuitem" href="${esc(safeHref(h))}">${esc(l)}</a>`).join("")}</div>`;
  },
  lightbox: (o) => {
    const id = uid("lb");
    return `<button class="btn" type="button" data-lb-open="${id}">${esc(o.text || "Open the photo")}</button><dialog class="lb-dialog" id="${id}" aria-label="${esc(o.title || "The photo")}"><img class="lb-img" src="${esc(o.src || "")}" alt="${esc(o.alt || o.caption || "")}" loading="lazy"><div class="lb-bar"><span>${esc(o.caption || "")}</span><button class="btn" type="button" data-lb-close>Close</button></div></dialog>`;
  },
  tooltip: (o) => `<span class="tip" tabindex="0" data-tip="${esc(o.tip || "The tip.")}">${esc(o.text || "Hover me")}</span>`,
  tabs: (o, body, kids = []) => {
    const id = uid("tabs");
    const rows = pairs(o.items);
    const panels = rows.some((r) => r[1]) ? rows.map(([, b]) => esc(b || "")) : kids;
    if (!panels.length) return "";
    const names = rows.map(([t]) => t);
    return `<div class="tabs" data-tabs><div class="tablist" role="tablist" aria-label="${esc(o.label || "Tabs")}">${panels.map((_, i) => `<button class="tab" type="button" role="tab" id="${id}-t${i}" aria-controls="${id}-p${i}" aria-selected="${i === 0}" tabindex="${i === 0 ? 0 : -1}">${esc(names[i] || `Tab ${i + 1}`)}</button>`).join("")}</div>${panels.map((p, i) => `<div class="tabpanel" role="tabpanel" tabindex="0" id="${id}-p${i}" aria-labelledby="${id}-t${i}"${i ? " hidden" : ""}>${p}</div>`).join("")}</div>`;
  },
  "code-tabs": (o) => {
    const id = uid("ct");
    const rows = pairs(o.items);
    return `<div class="tabs v9-codetabs" data-tabs><div class="tablist" role="tablist" aria-label="${esc(o.label || "Code")}">${rows.map(([t], i) => `<button class="tab" type="button" role="tab" id="${id}-t${i}" aria-controls="${id}-p${i}" aria-selected="${i === 0}" tabindex="${i === 0 ? 0 : -1}">${esc(t)}</button>`).join("")}</div>${rows.map(([, code], i) => `<div class="tabpanel" role="tabpanel" tabindex="0" id="${id}-p${i}" aria-labelledby="${id}-t${i}"${i ? " hidden" : ""}><pre class="block-code" tabindex="0"><code>${esc(code || "")}</code></pre></div>`).join("")}</div>`;
  },
  fold: (o, body) => `<details class="fold"${has(o, "open") && o.open !== "false" ? " open" : ""}><summary>${esc(o.title || "More")}</summary><div class="fold-body">${body || `<p>${esc(o.text || "")}</p>`}</div></details>`,
  accordion: (o, body) => `<div class="block-accordion">${body || pairs(o.items).map(([q, a]) => `<details class="fold"><summary>${esc(q)}</summary><div class="fold-body"><p>${esc(a || "")}</p></div></details>`).join("")}</div>`,
  faq: (o, body) => more.accordion(o, body),
  tour: (o) => {
    const id = uid("tour");
    return `<button class="btn" type="button" popovertarget="${id}">${esc(o.text || "Take the tour")}</button><div class="v9-pop tour" id="${id}" popover role="dialog" aria-label="${esc(o.title || "Tour")}"><header class="tour-head"><b>${esc(o.title || "A tour")}</b><span class="tour-count">${esc(o.count || "1 / 3")}</span></header><p>${esc(o.body || "")}</p><div class="cluster tour-actions"><button class="btn ghost sm" type="button" popovertarget="${id}" popovertargetaction="hide">${esc(o.skip || "Skip")}</button><button class="btn sm" type="button" popovertarget="${id}" popovertargetaction="hide">${esc(o.next || "Next")}</button></div></div>`;
  },
  command: (o) => `<div class="command" data-command><input class="input" type="search" placeholder="${esc(o.placeholder || "Type a command…")}" aria-label="Commands"><div class="cmd-list">${pairs(o.items).map(([l, h]) => `<a class="cmd-item" href="${esc(safeHref(h))}">${esc(l)}</a>`).join("")}</div><p class="cmd-empty" hidden>No matches</p></div>`,
  autocomplete: (o) => {
    const id = uid("ac");
    const items = list(o.items);
    return `<div class="autocomplete" data-autocomplete><label class="field"><span>${esc(o.label || "Search")}</span><input class="input" type="text" placeholder="${esc(o.placeholder || "Type to filter…")}" autocomplete="off" role="combobox" aria-expanded="false" aria-controls="${id}" aria-autocomplete="list"></label><ul class="ac-list" id="${id}" role="listbox" hidden>${items.map((x) => `<li class="ac-item" role="option" tabindex="-1">${esc(x)}</li>`).join("")}<li class="ac-empty" hidden>No matches</li></ul></div>`;
  },
  ctxmenu: (o) => {
    const id = uid("ctx");
    return `<div class="notice" tabindex="0" data-ctx-zone="${id}" style="cursor:context-menu">${esc(o.text || "Right-click for a menu")}</div><div class="v9-pop menu ctxmenu" id="${id}" popover role="menu" aria-label="Context menu">${pairs(o.items).map(([l, h]) => `<a role="menuitem" href="${esc(safeHref(h))}">${esc(l)}</a>`).join("")}</div>`;
  },
  popconfirm: (o) => {
    const id = uid("pc");
    return `<button class="btn" type="button" popovertarget="${id}">${esc(o.text || "Delete")}</button><div class="v9-pop" id="${id}" popover><b>${esc(o.title || "Are you sure?")}</b><div class="cluster" style="margin-top:10px"><button class="btn sm" type="button" popovertarget="${id}" popovertargetaction="hide">Yes</button><button class="btn ghost sm" type="button" popovertarget="${id}" popovertargetaction="hide">No</button></div></div>`;
  },
  splitbtn: (o) => {
    const id = uid("split");
    return `<span class="splitbtn"><button class="btn" type="button">${esc(o.text || "Save")}</button><button class="btn" type="button" popovertarget="${id}" aria-label="${esc(o.label || "More options")}" aria-haspopup="menu">▾</button></span><div class="v9-pop menu" id="${id}" popover role="menu" aria-label="${esc(o.label || "More options")}">${pairs(o.items).map(([l, h]) => `<a role="menuitem" href="${esc(safeHref(h))}">${esc(l)}</a>`).join("")}</div>`;
  },

  /* ── navigation ─────────────────────────────────────────────────────── */
  crumbs: (o) => `<nav aria-label="Breadcrumb"><ol class="crumbs">${list(o.items).map((x, i, all) => i === all.length - 1 ? `<li><span aria-current="page">${esc(x)}</span></li>` : `<li><a href="#">${esc(x)}</a><i aria-hidden="true">/</i></li>`).join("")}</ol></nav>`,
  pager: (o) => {
    const pages = num(o.pages, 5, 1, 20), page = num(o.page, 1, 1, pages);
    const arrow = (dir, label, dead) => dead
      ? `<span class="pager-arrow" aria-disabled="true" aria-label="${label}">${dir}</span>`
      : `<a class="pager-arrow" href="#" aria-label="${label}">${dir}</a>`;
    return `<nav class="pager" aria-label="${esc(o.label || "Pages")}">${arrow("‹", "Previous page", page === 1)}${Array.from({ length: pages }, (_, i) => i + 1).map((n) => `<a href="#"${n === page ? ' aria-current="page"' : ""} aria-label="Page ${n}">${n}</a>`).join("")}${arrow("›", "Next page", page === pages)}</nav>`;
  },
  tabbar: (o) => `<nav class="tabbar" aria-label="${esc(o.label || "Views")}">${pairs(o.items).map(([l, h], i) => `<a href="${esc(safeHref(h))}"${i === num(o.current, 0) ? ' aria-current="page"' : ""}>${esc(l)}</a>`).join("")}</nav>`,
  logo: (o) => `<a class="logo" href="${esc(safeHref(o.href, "#top"))}"><span class="logo-mark" aria-hidden="true">${esc(o.mark || "◆")}</span>${esc(o.text || "LRDL")}</a>`,
  footer: (o) => `<footer class="footer"><div class="wrap"><div>${esc(o.brand || "")}</div><small class="meta">${esc(o.note || "")}</small></div></footer>`,
  "footer-cols": (o) => `<div class="footer-cols">${pairs(o.items).map(([t, l]) => `<div><b>${esc(t)}</b>${String(l || "").split(",").filter(Boolean).map((x) => `<a href="#">${esc(x)}</a>`).join("")}</div>`).join("")}</div>`,

  /* ── patterns ───────────────────────────────────────────────────────── */
  post: (o) => `<article class="post-card">${o.kicker ? `<span class="kicker">${esc(o.kicker)}</span>` : ""}${o.title ? `<h3 class="h3">${esc(o.title)}</h3>` : ""}${o.text ? `<p>${esc(o.text)}</p>` : ""}${o.meta ? `<small>${esc(o.meta)}</small>` : ""}</article>`,
  pricing: (o) => `<div class="pricing${has(o, "featured") ? " is-featured" : ""}"><b>${esc(o.title || "Plan")}</b><div class="price">${esc(o.price || "")}<small>${esc(o.per || "")}</small></div><ul>${list(o.features).map((x) => `<li>${esc(x)}</li>`).join("")}</ul>${o.action ? `<a class="btn" href="${esc(safeHref(o.href))}">${esc(o.action)}</a>` : ""}</div>`,
  profile: (o) => {
    const color = /^(?:#[0-9a-fA-F]{3,8}|var\(--[a-z0-9-]+\)|(?:rgb|hsl)a?\([0-9.,% \/\-]+\)|[a-zA-Z]{2,20})$/.test(String(o.color || "")) ? String(o.color) : "var(--sky)";
    const nm = String(o.name || "?").trim() || "?";
    return `<div class="profile"><span class="avatar lg" aria-hidden="true" style="--av:${esc(color)}">${esc(nm.slice(0, 1).toUpperCase())}</span><div><b>${esc(nm)}</b><span>${esc(o.role || "")}</span></div></div>`;
  },
  testimonial: (o) => `<figure class="testimonial"><blockquote>${esc(o.text || "")}</blockquote>${o.cite ? `<figcaption>— ${esc(o.cite)}</figcaption>` : ""}</figure>`,
  team: (o) => `<div class="team">${pairs(o.items).map(([n, r]) => `<div class="member"><span class="avatar" aria-hidden="true">${esc(n.slice(0, 1).toUpperCase())}</span><b>${esc(n)}</b>${r ? `<span>${esc(r)}</span>` : ""}</div>`).join("")}</div>`,
  contact: (o) => `<div class="contact">${pairs(o.items).map(([k, v]) => `<div class="contact-row"><b>${esc(k)}</b><span>${esc(v || "")}</span></div>`).join("")}</div>`,
  newsletter: (o) => {
    const id = uid("nl");
    return `<div class="newsletter"><h3 class="h3">${esc(o.title || "Stay posted")}</h3><p>${esc(o.text || "")}</p><form class="nl-row" action="${esc(safeHref(o.action))}" method="post"><label class="sr-only" for="${id}">${esc(o.label || "Email")}</label><input class="input" type="email" id="${id}" name="email" autocomplete="email" placeholder="${esc(o.placeholder || "you@example.com")}"><button class="btn" type="submit">${esc(o.button || "Subscribe")}</button></form></div>`;
  },
  cta: (o, body) => `<div class="block-cta"><div>${o.title ? `<h2 class="h2">${esc(o.title)}</h2>` : ""}${o.text ? `<p class="lead">${esc(o.text)}</p>` : ""}</div>${body || (o.action ? `<a class="btn" href="${esc(safeHref(o.href))}">${esc(o.action)}</a>` : "")}</div>`,
  feature: (o) => `<div class="feature"><span class="feature-ico" aria-hidden="true">${esc(o.icon || "✦")}</span><b>${esc(o.title || "")}</b>${o.text ? `<p>${esc(o.text)}</p>` : ""}</div>`,
  event: (o) => `<div class="event"><span class="event-date"><b>${esc(o.day || "14")}</b><small>${esc(o.month || "DEC")}</small></span><div class="event-body"><b>${esc(o.title || "")}</b>${o.text ? `<p>${esc(o.text)}</p>` : ""}</div></div>`,
  comments: (o) => `<ol class="comments" role="list">${pairs(o.items).map(([n, t]) => `<li class="comment"><span class="avatar" aria-hidden="true">${esc(n.slice(0, 1).toUpperCase())}</span><div class="comment-body"><b>${esc(n)}</b><p>${esc(t)}</p></div></li>`).join("")}</ol>`,
  chat: (o) => `<div class="chat" role="log" aria-label="${esc(o.label || "Chat")}">${pairs(o.items).map(([who, msg]) => `<div class="bubble" data-who="${esc(who.toLowerCase() === "me" ? "me" : "them")}"><b>${esc(who)}</b><span>${esc(msg)}</span></div>`).join("")}</div>`,
  "hero-media": (o) => `<header class="hero-media"><div>${o.kicker ? `<p class="eyebrow">${esc(o.kicker)}</p>` : ""}<h1 class="h1">${richTitle(o.title, o.em)}</h1>${o.lead ? `<p class="lead">${esc(o.lead)}</p>` : ""}</div><div class="hm-figure" style="--hm-tint:${esc(safeCss(o.tint, "var(--sky)"))}" aria-hidden="true">${esc(o.mark || "✦")}</div></header>`,
  error: (o) => `<div class="block-error"><b>${esc(o.code || "404")}</b><h2 class="h2">${esc(o.title || "Not found")}</h2><p>${esc(o.text || "")}</p>${o.href ? `<a class="btn" href="${esc(safeHref(o.href))}">${esc(o.link || "Go home")}</a>` : ""}</div>`,
  marquee: (o) => {
    const words = list(o.text || "one|two|three");
    const half = words.map((w, i) => `<span${i % 2 ? ' class="alt"' : ""}>${esc(w)}</span>`).join("");
    return `<div class="marquee" aria-hidden="true"><div class="marquee-track">${half}${half}</div></div>`;
  },

  /* ── playful ────────────────────────────────────────────────────────── */
  flip: (o) => `<button class="flip" type="button" data-flip aria-pressed="false" aria-label="${esc(o.label || "Flip the card")}"><span class="flip-in"><span class="flip-face flip-front"><b>${esc(o.front || "The front")}</b><span>${esc(o.frontText || "Press to turn it over.")}</span></span><span class="flip-face flip-back">${esc(o.back || "The back")}</span></span></button>`,
  timer: (o) => `<div class="timer" data-timer><span class="timer-display" role="timer">${esc(o.time || "00:00.0")}</span><div class="cluster"><button class="btn" type="button" data-timer-go>Start</button><button class="btn ghost" type="button" data-timer-lap>Lap</button><button class="btn ghost" type="button" data-timer-reset>Reset</button></div><ol class="timer-laps"></ol></div>`,
  signature: (o) => `<div class="sig"><div class="sig-head"><span>${esc(o.label || "Signature")}</span><button class="btn ghost sm" type="button" data-sig-clear>Clear</button></div><canvas class="sig-canvas" width="600" height="180" aria-label="${esc(o.label || "Signature pad")}" tabindex="0"></canvas></div>`,
  "theme-switch": (o) => `<div class="themeswitch" role="group" aria-label="${esc(o.label || "Theme")}"><button type="button" data-theme-set="light" aria-pressed="false" aria-label="Light theme">${esc(o.sun || "☀")}</button><button type="button" data-theme-set="dark" aria-pressed="false" aria-label="Dark theme">${esc(o.moon || "☾")}</button><button type="button" data-theme-set="auto" aria-pressed="true" aria-label="Auto theme">Auto</button></div>`,
  typing: (o) => `<span class="typing" role="status" aria-label="${esc(o.label || "Typing")}"><i></i><i></i><i></i></span>`,
  eq: (o) => `<span class="eq" role="img" aria-label="${esc(o.label || "Playing")}">${Array.from({ length: num(o.bars, 5, 1, 8) }, () => "<i></i>").join("")}</span>`,
  lottie: (o) => `<div class="lottie" style="--size:${esc(safeCss(o.size, "96px"))}" role="img" aria-label="${esc(o.label || "Animated mark")}"><svg viewBox="0 0 100 100" aria-hidden="true"><circle class="lt-ring" cx="50" cy="50" r="36"/><path class="lt-star" d="M50 22 58 42 78 50 58 58 50 78 42 58 22 50 42 42Z"/></svg></div>`,
  magnetic: (o) => `<button class="btn magnetic" type="button" data-magnetic>${esc(o.text || "Magnetic")}</button>`,
  scramble: (o) => `<span class="scramble" data-scramble="${esc(o.text || "Assembled.")}" aria-label="${esc(o.text || "Assembled.")}">${esc(o.text || "Assembled.")}</span>`,
  tilt: (o, body) => `<div class="tilt" data-tilt>${body || `<b>${esc(o.title || "")}</b>${o.text ? `<p>${esc(o.text)}</p>` : ""}`}</div>`,
  spotlight: (o, body) => `<div class="spotlight" data-spotlight style="--tone:${esc(safeCss(o.tone, "var(--sun)"))}"><div class="spot-inner">${body || `<${o.title ? "h3" : "p"} class="h3">${esc(o.title || "")}</${o.title ? "h3" : "p"}>${o.text ? `<p>${esc(o.text)}</p>` : ""}`}</div></div>`,
  confetti: (o) => `<div class="confetti" aria-hidden="true">${Array.from({ length: num(o.bits, 12, 1, 40) }, (_, i) => `<i style="--x:${(i * 37) % 100}%;--c:${["var(--mint)", "var(--sun)", "var(--sky)", "var(--rust)"][i % 4]};--d:${(i % 5) * 60}ms;--r:${(i * 47) % 360}deg"></i>`).join("")}</div>`,
  glow: (o) => `<div class="block-glow" style="--tone:${esc(safeCss(o.tone, "var(--sun)"))}" aria-hidden="true"></div>`,
};

/* a tiny local copy so blocks-more has no dependency on blocks-core */
const escTitle = (t) => String(t ?? "");
const richTitle = (text, em) => {
  const t = escTitle(text);
  if (!em) return esc(t);
  const i = t.indexOf(em);
  if (i < 0) return esc(t);
  return esc(t.slice(0, i)) + `<em>${esc(em)}</em>` + esc(t.slice(i + em.length));
};
