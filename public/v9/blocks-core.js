/* LRDL v9 - core blocks: layout, type, surfaces, buttons, atoms, forms,
   feedback. Each block is one line in a page and returns real markup. */

import { esc, pairs, list, has, clsx, uid, num, safeHref } from "./helpers.js";

/* italicise one accent word inside otherwise-plain text */
const rich = (text, em) => {
  const t = String(text ?? "");
  if (!em) return esc(t);
  const needle = esc(em);
  const haystack = esc(t);
  const parts = haystack.split(needle);
  if (parts.length < 2) return haystack;
  return parts.join(`<em>${needle}</em>`);
};
const wrapAround = (body, cls = "wrap") => `<div class="${cls}">${body || ""}</div>`;

export const core = {
  /* ── layout ─────────────────────────────────────────────────────────── */
  hero: (o, body) => `<header class="${clsx(o, "hero")}">${wrapAround(
    `${o.kicker || o.eyebrow ? `<p class="eyebrow">${esc(o.kicker || o.eyebrow)}</p>` : ""}`
    + `${o.masthead ? `<p class="masthead"><span class="dot" aria-hidden="true"></span><span>${esc(o.masthead)}</span></p>` : ""}`
    + `${o.title ? `<h1 class="display hero-title">${rich(o.title, o.em)}</h1>` : ""}`
    + `${o.lead ? `<p class="lede">${esc(o.lead)}</p>` : ""}`
    + `${body || ""}`,
  )}</header>`,

  "page-head": (o, body) => `<header class="${clsx(o, "page-head")}">${wrapAround(
    `${o.kicker ? `<p class="eyebrow">${esc(o.kicker)}</p>` : ""}<h1 class="h1">${rich(o.title || "", o.em)}</h1>${o.lead ? `<p class="lead">${esc(o.lead)}</p>` : ""}${body || ""}`,
  )}</header>`,

  section: (o, body) => `<section class="${clsx(o, "section")}"${has(o, "id") ? ` id="${esc(o.id)}"` : ""}${o.nav ? ` data-nav="${esc(o.nav)}"` : ""}>${wrapAround(
    `${o.title || o.lead || o.kicker ? `<header class="section-head">${o.kicker ? `<p class="eyebrow">${esc(o.kicker)}</p>` : ""}${o.title ? `<h2 class="h2">${rich(o.title, o.em)}</h2>` : ""}${o.lead ? `<p class="lead">${esc(o.lead)}</p>` : ""}</header>` : ""}${body || ""}`,
  )}</section>`,

  "section-head": (o) => `<header class="section-head">${o.kicker ? `<p class="eyebrow">${esc(o.kicker)}</p>` : ""}<h2 class="h2">${rich(o.title || "", o.em)}</h2>${o.lead ? `<p class="lead">${esc(o.lead)}</p>` : ""}</header>`,

  group: (o, body) => `<section class="${clsx(o, "group")}">${o.title ? `<header class="group-head"><h3 class="h3">${esc(o.title)}</h3><span class="group-rule" aria-hidden="true"></span>${o.meta ? `<span class="meta">${esc(o.meta)}</span>` : ""}</header>` : ""}${body || ""}</section>`,

  grid: (o, body) => {
    const cols = Number(o.cols);
    const cls = cols >= 2 && cols <= 4 ? `grid-${Math.round(cols)}` : "grid";
    const min = /^\d+(px|rem|em)$/.test(o.min || "") ? o.min : "";
    const style = min ? ` style="--min:${min}"` : "";
    return `<div class="${clsx(o, cls)}"${style}>${body || ""}</div>`;
  },
  stack: (o, body) => {
    const gap = /^\d+(px|rem|em)$/.test(o.gap || "") ? o.gap : "";
    return `<div class="${clsx(o, "stack")}${has(o, "tight") ? " stack-tight" : ""}${has(o, "between") ? " cluster-between" : ""}"${gap ? ` style="--gap:${gap}"` : ""}>${body || ""}</div>`;
  },
  cluster: (o, body) => `<div class="${clsx(o, "cluster")}${has(o, "tight") ? " cluster-tight" : ""}${has(o, "between") ? " cluster-between" : ""}">${body || ""}</div>`,
  split: (o, body) => {
    const ratio = /^[\d.\s/]+$/.test(o.ratio || "") ? o.ratio : "";
    return `<div class="${clsx(o, "split")}"${ratio ? ` style="--split:${ratio}"` : ""}>${body || ""}</div>`;
  },
  sidebar: (o, body) => `<div class="${clsx(o, "sidebar-lay")}${has(o, "flip") ? " sidebar-rev" : ""}"${o.side ? ` style="--side:${esc(o.side)}"` : ""}>${body || ""}</div>`,
  center: (o, body) => {
    const max = /^\d+(px|rem|em|ch|%)$/.test(o.max || "") ? o.max : "68ch";
    return `<div class="${clsx(o, "center")}" style="--max:${max}">${body || ""}</div>`;
  },
  bleed: (o, body) => `<div class="${clsx(o, "bleed")}">${body || ""}</div>`,
  sticky: (o, body) => `<div class="${clsx(o, "sticky")}"${o.top ? ` style="--top:${esc(o.top)}"` : ""}>${body || ""}</div>`,
  aspect: (o, body) => {
    const ratio = /^\d+(\.\d+)?\s*(\/\s*\d+(\.\d+)?)?$/.test(o.ratio || "") ? o.ratio : "16 / 9";
    return `<div class="${clsx(o, "aspect")}" style="--ar:${ratio}">${body || esc(o.text || "")}</div>`;
  },
  spacer: (o) => {
    const size = /^\d+(\.\d+)?(px|rem|em)$/.test(o.size || "") ? o.size : "24px";
    return `<div class="spacer" style="--size:${size}" aria-hidden="true"></div>`;
  },
  columns: (o, body) => `<div class="${clsx(o, "columns")}"${o.cols ? ` style="--cols:${Math.round(num(o.cols, 2, 1, 4))}` : ""}>${body || ""}</div>`,
  switcher: (o, body) => { const each = /^\d+(px|rem|em)$/.test(o.each || "") ? o.each : ""; return `<div class="${clsx(o, "switcher")}"${each ? ` style="--each:${each}"` : ""}>${body || ""}</div>`; },
  flow: (o, body) => { const gap = /^\d+(px|rem|em)$/.test(o.gap || "") ? o.gap : ""; return `<div class="${clsx(o, "flow")}"${gap ? ` style="--gap:${gap}"` : ""}>${body || ""}</div>`; },
  toolbar: (o, body) => `<div class="${clsx(o, "toolbar")}" role="group" aria-label="${esc(o.label || "Tools")}">${body || ""}</div>`,
  scroller: (o, body) => `<div class="${clsx(o, "scroller")}" tabindex="0" aria-label="${esc(o.label || "Scrollable content")}">${body || ""}</div>`,
  cover: (o, body) => { const min = /^\d+(px|rem|em|vh)$/.test(o.min || "") ? o.min : "60vh"; return `<div class="${clsx(o, "cover")}" style="--min:${min}">${body || ""}</div>`; },

  /* ── type ───────────────────────────────────────────────────────────── */
  display: (o) => (o.text ? `<${o.as === "h1" ? "h1" : "p"} class="display">${rich(o.text, o.em)}</${o.as === "h1" ? "h1" : "p"}>` : ""),
  h1: (o) => (o.text || o.title ? `<h1 class="h1">${rich(o.text || o.title, o.em)}</h1>` : ""),
  h2: (o) => (o.text || o.title ? `<h2 class="h2">${rich(o.text || o.title, o.em)}</h2>` : ""),
  h3: (o) => (o.text || o.title ? `<h3 class="h3">${esc(o.text || o.title)}</h3>` : ""),
  heading: (o) => {
    const n = num(o.level, 2, 1, 6);
    return `<h${n} class="h${n}">${rich(o.text || "", o.em)}</h${n}>`;
  },
  text: (o) => `<p class="${clsx(o, "text")}">${rich(o.text || "", o.em)}</p>`,
  lead: (o) => `<p class="${clsx(o, "lead")}">${rich(o.text || "", o.em)}</p>`,
  lede: (o) => `<p class="${clsx(o, "lede")}">${rich(o.text || "", o.em)}</p>`,
  eyebrow: (o) => `<p class="eyebrow">${esc(o.text || "")}</p>`,
  kicker: (o) => `<p class="kicker">${esc(o.text || "")}</p>`,
  meta: (o) => `<p class="meta">${esc(o.text || "")}</p>`,
  caption: (o) => `<p class="caption">${esc(o.text || "")}</p>`,
  mark: (o) => `<p><mark>${esc(o.text || "")}</mark></p>`,
  quote: (o) => `<blockquote class="quote">${rich(o.text || "", o.em)}${o.cite ? `<cite>${esc(o.cite)}</cite>` : ""}</blockquote>`,
  pullquote: (o) => `<figure class="pullquote"><blockquote>${rich(o.text || "", o.em)}</blockquote>${o.cite ? `<figcaption>${esc(o.cite)}</figcaption>` : ""}</figure>`,
  byline: (o) => `<p class="meta" style="display:flex;align-items:center;gap:10px"><span class="avatar sm" aria-hidden="true">${esc((o.name || "?").slice(0, 1).toUpperCase())}</span><b>${esc(o.name || "")}</b><span>${esc(o.note || "")}</span></p>`,
  "code-inline": (o) => `<code>${esc(o.text || "")}</code>`,
  kbd: (o) => `<kbd class="kbd">${esc(o.text || "")}</kbd>`,
  anchor: (o) => `<a class="anchor" href="#${esc(o.id || "top")}" aria-label="${esc(o.label || "Permalink to this section")}">#</a>`,
  time: (o) => `<time class="time"${o.datetime ? ` datetime="${esc(o.datetime)}"` : ""}>${esc(o.text || "14:32")}</time>`,
  address: (o) => {
    const parts = [o.name ? `<b>${esc(o.name)}</b>` : "", ...list(o.lines).map(esc)].filter(Boolean);
    return `<address class="meta">${parts.join("<br>")}</address>`;
  },
  footnotes: (o, body) => `<ol class="meta footnotes" aria-label="Footnotes" style="max-width:60ch">${body || list(o.items).map((x, i) => `<li id="fn-${i + 1}">${esc(x)} <a href="#fnref-${i + 1}" aria-label="Back to the reference">↩</a></li>`).join("")}</ol>`,
  divider: (o) => `<div class="divider${has(o, "start") ? " start" : ""}${has(o, "subtle") ? " subtle" : ""}${has(o, "vertical") ? " vertical" : ""}" role="separator">${o.label ? `<span>${esc(o.label)}</span>` : ""}</div>`,
  prose: (o, body) => `<div class="prose">${body || `<p>${esc(o.text || "")}</p>`}</div>`,

  row: (o) => `<div class="${clsx(o, "row-item")}">${o.icon ? `<span class="row-ico" aria-hidden="true">${esc(o.icon)}</span>` : ""}<div><b>${esc(o.label || "")}</b>${o.sub ? `<small>${esc(o.sub)}</small>` : ""}</div>${o.trail ? `<span class="row-trail">${esc(o.trail)}</span>` : ""}</div>`,
  "link-row": (o) => `<a class="link-row" href="${esc(o.href || "#")}"><span>${esc(o.text || "A link")}</span><i aria-hidden="true">→</i></a>`,

  /* ── surfaces ───────────────────────────────────────────────────────── */
  panel: (o, body) => `<article class="${clsx(o, "panel")}${has(o, "flat") ? " flat" : ""}${has(o, "tint") ? " tint" : ""}"${o.id ? ` id="${esc(o.id)}"` : ""}>`
    + `${o.title || o.kicker || o.actions ? `<div class="panel-title"><div>${o.kicker ? `<p class="eyebrow">${esc(o.kicker)}</p>` : ""}${o.title ? `<h3 class="h3">${esc(o.title)}</h3>` : ""}</div>${o.actions ? `<div class="panel-actions">${pairs(o.actions).map(([l, h]) => `<a class="btn sm ghost" href="${esc(h || "#")}">${esc(l)}</a>`).join("")}</div>` : ""}</div>` : ""}`
    + `${o.text ? `<p class="text">${esc(o.text)}</p>` : ""}${body || ""}</article>`,
  card: (o, body) => { const lvl = num(o.level, 3, 2, 6); return `<div class="${clsx(o, "card")}">${o.title ? `<h${lvl} class="h${lvl === 2 ? "2" : lvl === 3 ? "3" : lvl}">${esc(o.title)}</h${lvl}>` : ""}${o.text ? `<p class="text">${esc(o.text)}</p>` : ""}${body || ""}</div>`; },
  sticker: (o, body) => {
    const rot = /^-?\d+(\.\d+)?(deg|turn|rad)$/.test(o.rotate || "") ? o.rotate : "-1deg";
    return `<div class="${clsx(o, "sticker")}"${o.tone ? ` data-tone="${esc(o.tone)}"` : ""}${o.rotate ? ` style="--rot:${rot}"` : ""}>${o.num ? `<span class="num">${esc(o.num)}</span>` : ""}${o.title ? `<h3 class="h3">${esc(o.title)}</h3>` : ""}${o.text ? `<p>${esc(o.text)}</p>` : ""}${body || ""}</div>`;
  },
  callout: (o, body) => `<div class="${clsx(o, "callout")}" role="note"${o.tone ? ` data-tone="${esc(o.tone)}"` : ""}>${o.title ? `<b>${esc(o.title)}</b>` : ""}${o.text ? `<p>${esc(o.text)}</p>` : ""}${body || ""}</div>`,
  aside: (o, body) => `<aside class="${clsx(o, "aside")}">${o.title ? `<h2 class="h2">${rich(o.title, o.em)}</h2>` : ""}${o.text ? `<p>${esc(o.text)}</p>` : ""}${body || ""}</aside>`,
  toc: (o) => `<nav class="toc" aria-label="${esc(o.label || "On this page")}"><h3 class="h3">${esc(o.label || "On this page")}</h3><ol>${pairs(o.items).map(([l, h]) => `<li><a href="${esc(safeHref(h || "#"))}">${esc(l)}</a></li>`).join("")}</ol></nav>`,
  banner: (o) => `<div class="banner"><span>${esc(o.text || "")}</span>${o.action ? `<a class="banner-act" href="${esc(safeHref(o.href || "#"))}">${esc(o.action)}</a>` : ""}</div>`,
  ribbon: (o) => `<div class="ribbon-wrap"><span class="ribbon">${esc(o.text || "New")}</span><div>${esc(o.body || "A card with a corner ribbon.")}</div></div>`,

  /* ── buttons + links ────────────────────────────────────────────────── */
  btn: (o) => {
    const cls = `btn${o.kind ? ` ${esc(o.kind)}` : ""}${o.size ? ` ${esc(o.size)}` : ""}${has(o, "wide") ? " wide" : ""}`;
    const label = `${esc(o.text || "Action")}${o.arrow ? ` <span aria-hidden="true">→</span>` : ""}`;
    return o.href ? `<a class="${cls}" href="${esc(safeHref(o.href))}">${label}</a>` : `<button class="${cls}" type="${esc(o.type || "button")}">${label}</button>`;
  },
  buttons: (o) => `<div class="cluster">${pairs(o.items).map(([l, h], i) => `<a class="btn${i ? " ghost" : ""}" href="${esc(safeHref(h))}">${esc(l)}</a>`).join("")}</div>`,
  link: (o) => `<a class="text-link" href="${esc(o.href || "#")}">${esc(o.text || "A link")}</a>`,
  links: (o) => `<div class="cluster">${pairs(o.items).map(([l, h]) => `<a class="pill" href="${esc(safeHref(h))}">${esc(l)}</a>`).join("")}</div>`,
  pill: (o) => `<a class="pill" href="${esc(safeHref(o.href))}">${esc(o.text || "Pill")}</a>`,
  tag: (o) => `<span class="tag"${o.tone ? ` data-tone="${esc(o.tone)}"` : ""}>${esc(o.text || "Tag")}</span>`,
  tags: (o) => `<div class="cluster">${pairs(o.items).map(([t, tone]) => `<span class="tag"${tone ? ` data-tone="${esc(tone)}"` : ""}>${esc(t)}</span>`).join("")}</div>`,
  badge: (o) => `<span class="badge"${o.tone ? ` data-tone="${esc(o.tone)}"` : ""}>${has(o, "dot") ? `<span class="dot" aria-hidden="true"></span>` : ""}${esc(o.text || "Badge")}</span>`,
  avatar: (o) => {
    const color = /^(?:#[0-9a-fA-F]{3,8}|var\(--[a-z0-9-]+\)|(?:rgb|hsl)a?\([0-9.,% \/\-]+\)|[a-zA-Z]{2,20})$/.test(String(o.color || "")) ? String(o.color) : "var(--sun)";
    const nm = String(o.name || "?").trim() || "?";
    return `<span class="avatar ${esc(o.size || "")}" style="--av:${esc(color)}" role="img" aria-label="${esc(nm)}" title="${esc(nm)}">${esc(nm.slice(0, 1).toUpperCase())}</span>`;
  },
  avatars: (o) => `<div class="avatar-row" role="group" aria-label="${esc(o.label || "People")}">${list(o.names).map((n) => `<span class="avatar" role="img" aria-label="${esc(n)}" title="${esc(n)}">${esc(n.slice(0, 1).toUpperCase())}</span>`).join("")}${o.more ? `<span class="avatar avatar-more" role="img" aria-label="${esc(o.more)} more" title="${esc(o.more)} more">+${esc(o.more)}</span>` : ""}</div>`,
  chips: (o) => `<div class="cluster">${list(o.items).map((x) => `<span class="tag">${esc(x)}</span>`).join("")}</div>`,
  chipset: (o) => `<div class="cluster" data-chipset>${list(o.items).map((x, i) => `<button class="chip" type="button" aria-pressed="${i === 0}">${esc(x)}${has(o, "removable") ? `<span class="chip-x" aria-hidden="true">×</span>` : ""}</button>`).join("")}</div>`,

  /* ── forms ──────────────────────────────────────────────────────────── */
  field: (o) => {
    const id = uid("f");
    return `<label class="field"><span>${esc(o.label || "Field")}${has(o, "required") ? " *" : ""}</span>`
      + `<input class="input" type="${esc(o.type || "text")}"${o.name ? ` name="${esc(o.name)}"` : ""}${o.value ? ` value="${esc(o.value)}"` : ""} placeholder="${esc(o.placeholder || "")}"${o.autocomplete ? ` autocomplete="${esc(o.autocomplete)}"` : ""}${o.hint ? ` aria-describedby="${id}-hint"` : ""}${has(o, "required") ? " required" : ""}>`
      + `${o.hint ? `<small class="field-hint" id="${id}-hint">${esc(o.hint)}</small>` : ""}</label>`;
  },
  "input-group": (o) => `<label class="field"><span>${esc(o.label || "Value")}</span><span class="input-group">${o.prefix ? `<span class="addon">${esc(o.prefix)}</span>` : ""}<input type="${esc(o.type || "text")}"${o.name ? ` name="${esc(o.name)}"` : ""} placeholder="${esc(o.placeholder || "")}">${o.suffix ? `<span class="addon">${esc(o.suffix)}</span>` : ""}</span></label>`,
  textarea: (o) => {
    const id = uid("ta");
    return `<label class="field"><span>${esc(o.label || "Message")}</span><textarea rows="${num(o.rows, 4, 2, 20)}"${o.name ? ` name="${esc(o.name)}"` : ""}${o.autocomplete ? ` autocomplete="${esc(o.autocomplete)}"` : ""}${has(o, "required") ? " required" : ""} placeholder="${esc(o.placeholder || "")}"${o.hint ? ` aria-describedby="${id}-hint"` : ""}>${esc(o.value || "")}</textarea>${o.hint ? `<small class="field-hint" id="${id}-hint">${esc(o.hint)}</small>` : ""}</label>`;
  },
  select: (o) => {
    const opts = pairs(o.options);
    const chosen = Math.max(0, opts.findIndex(([, v]) => v === o.value));
    const id = uid("sel");
    const initial = opts[chosen] ? (opts[chosen][1] ?? opts[chosen][0]) : "";
    return `<div class="field"><span id="${id}-l">${esc(o.label || "Choose")}</span><div class="select" data-select>`
      + `<button class="select-btn" type="button" aria-haspopup="listbox" aria-expanded="false" aria-labelledby="${id}-l" aria-controls="${id}-m">${esc(opts[chosen]?.[0] || "Choose")}</button>`
      + `<ul class="select-menu" id="${id}-m" role="listbox" aria-labelledby="${id}-l" hidden>${opts.map(([l, v], i) => `<li class="select-opt" role="option" data-value="${esc(v ?? l)}" data-label="${esc(l)}" aria-selected="${i === chosen}" tabindex="-1">${esc(l)}</li>`).join("")}</ul>`
      + `<input type="hidden" data-select-input value="${esc(initial)}"${o.name ? ` name="${esc(o.name)}"` : ""}></div></div>`;
  },
  slider: (o) => {
    const id = uid("sl");
    const min = num(o.min, 0); const max = Math.max(min, num(o.max, 100));
    const v = num(o.value, 50, min, max);
    return `<div class="slider-field"><div class="slider-head"><label for="${id}">${esc(o.label || "Value")}</label><output for="${id}" data-slider-out>${v}</output></div>`
      + `<input class="slider" id="${id}" type="range" min="${min}" max="${max}" value="${v}"${o.name ? ` name="${esc(o.name)}"` : ""}>`
      + `${o.ticks ? `<div class="slider-ticks">${list(o.ticks).map((t) => `<span>${esc(t)}</span>`).join("")}</div>` : ""}</div>`;
  },
  range: (o) => {
    const id = uid("rg");
    const min = num(o.min, 0); const max = Math.max(min, num(o.max, 100));
    const lo = num(o.low, 20, min, max), hi = num(o.high, 70, lo, max);
    const p = (x) => (((x - min) / Math.max(1, max - min)) * 100).toFixed(1);
    return `<div class="slider-field" role="group" aria-labelledby="${id}-l"><div class="slider-head"><span id="${id}-l">${esc(o.label || "Range")}</span><output data-range-out>${lo} - ${hi}</output></div>`
      + `<div class="range-dual" data-range data-min="${min}" data-max="${max}">`
      + `<span class="progress range-progress" aria-hidden="true"><span data-range-fill style="margin-left:${p(lo)}%;width:${(Number(p(hi)) - Number(p(lo))).toFixed(1)}%"></span></span>`
      + `<input class="range-in" type="range" min="${min}" max="${max}" value="${lo}" aria-label="${esc(o.label || "Range")} low" data-range-lo>`
      + `<input class="range-in" type="range" min="${min}" max="${max}" value="${hi}" aria-label="${esc(o.label || "Range")} high" data-range-hi>`
      + `</div></div>`;
  },
  check: (o) => `<label class="check-row"><input type="checkbox"${has(o, "checked") ? " checked" : ""}${o.name ? ` name="${esc(o.name)}"` : ""}><span>${esc(o.label || "")}</span></label>`,
  checkgroup: (o) => `<div class="stack stack-tight" role="group" aria-label="${esc(o.label || "Choose")}">${list(o.items).map((x) => `<label class="check-row"><input type="checkbox"${o.name ? ` name="${esc(o.name)}"` : ""}><span>${esc(x)}</span></label>`).join("")}</div>`,
  radio: (o) => {
    const name = o.name || uid("rg");
    return `<div class="stack stack-tight" role="radiogroup" aria-label="${esc(o.label || "Choose one")}">${list(o.items).map((x, i) => `<label class="radio-row"><input type="radio" name="${esc(name)}"${i === 0 ? " checked" : ""}><span>${esc(x)}</span></label>`).join("")}</div>`;
  },
  switch: (o) => `<label class="switch-row"><span>${esc(o.label || "")}${o.hint ? `<small class="field-hint" style="display:block">${esc(o.hint)}</small>` : ""}</span><span class="switch"><input type="checkbox" role="switch"${has(o, "checked") ? " checked" : ""}${o.name ? ` name="${esc(o.name)}"` : ""} aria-label="${esc(o.label || "Toggle")}"><span class="track" aria-hidden="true"></span></span></label>`,
  segmented: (o) => {
    const items = list(o.items);
    const chosen = num(o.value, 1, 1, Math.max(1, items.length)) - 1;
    const id = uid("sg");
    return `<div class="segmented${has(o, "cards") ? " cards" : ""}" role="radiogroup" aria-label="${esc(o.label || "View")}">${items.map((x, i) => `<label><input type="radio" name="${esc(o.name || id)}"${i === chosen ? " checked" : ""}><span>${esc(x)}</span></label>`).join("")}</div>`;
  },
  stepper: (o) => {
    const id = uid("stp");
    return `<div class="stack stack-tight"><span class="field-label" id="${id}-l">${esc(o.label || "Amount")}</span><div class="stepper" data-stepper data-min="${num(o.min, 0)}" data-max="${num(o.max, 99)}" role="group" aria-labelledby="${id}-l"><button type="button" data-step="-1" aria-label="Less">−</button><output data-value aria-live="polite">${num(o.value, 1)}</output><button type="button" data-step="1" aria-label="More">+</button>${o.name ? `<input type="hidden" name="${esc(o.name)}" value="${num(o.value, 1)}" data-stepper-input>` : ""}</div></div>`;
  },
  otp: (o) => `<div class="stack stack-tight"><span class="field-label">${esc(o.label || "One-time code")}</span><div class="otp" role="group" aria-label="${esc(o.label || "One-time code")}">${Array.from({ length: num(o.length, 6, 4, 8) }, (_, i) => `<input inputmode="numeric" maxlength="1"${o.name ? ` name="${esc(o.name)}"` : ""} aria-label="Digit ${i + 1}" autocomplete="${i === 0 ? "one-time-code" : "off"}">`).join("")}</div></div>`,
  search: (o) => `<label class="field"><span class="sr-only">${esc(o.label || "Search")}</span><input class="input" type="search"${o.name ? ` name="${esc(o.name)}"` : " name=\"q\""}${o.value ? ` value="${esc(o.value)}"` : ""} placeholder="${esc(o.placeholder || "Search…")}" autocomplete="off"${has(o, "required") ? " required" : ""} aria-label="${esc(o.label || "Search")}"></label>`,
  form: (o, body) => `<form class="${clsx(o, "block-form")}"${o.action ? ` action="${esc(o.action)}"` : ""} method="${esc(o.method || "get")}">${body || ""}</form>`,
  submit: (o) => `<button class="btn" type="submit">${esc(o.text || "Submit")}</button>`,
  "submit-row": (o) => `<div class="cluster submit-row"><button class="btn" type="submit">${esc(o.submit || "Save")}</button>${o.cancel ? `<button class="btn ghost" type="button">${esc(o.cancel)}</button>` : ""}</div>`,
  fieldset: (o, body) => `<fieldset class="fieldset">${o.legend ? `<legend>${esc(o.legend)}</legend>` : ""}${body || ""}</fieldset>`,
  "form-row": (o, body) => `<div class="form-row">${body || ""}</div>`,
  dropzone: (o) => `<label class="dropzone"><input type="file" multiple class="sr-only"${o.name ? ` name="${esc(o.name)}"` : ""}><span class="dz-mark" aria-hidden="true">⇪</span><b>${esc(o.title || "Drop files here")}</b><span>${esc(o.text || "or click to choose")}</span></label>`,
  tagsinput: (o) => {
    const id = uid("ti");
    const items = Array.isArray(o.items) ? o.items : list(o.items);
    return `<div class="stack stack-tight"><label class="field-label" for="${id}">${esc(o.label || "Tags")}</label><div class="tagsinput" data-tagsinput><span class="ti-tags" aria-live="polite">${items.map((x) => `<span class="ti-tag">${esc(x)}<button type="button" class="ti-x" aria-label="Remove ${esc(x)}" data-ti-x>×</button></span>`).join("")}</span><input class="ti-input" id="${id}" type="text" placeholder="${esc(o.placeholder || "Add a tag…")}"></div></div>`;
  },
  "rating-input": (o) => {
    const name = o.name || uid("rt");
    return `<div class="rating-input" role="radiogroup" aria-label="${esc(o.label || "Rating")}">${[1, 2, 3, 4, 5].map((n) => `<label><input type="radio" name="${esc(name)}" value="${n}"${n === num(o.value, 0) ? " checked" : ""}><span aria-hidden="true">★</span><span class="sr-only">${n} of 5</span></label>`).join("")}</div>`;
  },
  rating: (o) => {
    const v = num(o.value, 0, 0, 5);
    return `<span class="rating" role="img" aria-label="${v} of 5">${[1, 2, 3, 4, 5].map((n) => `<span${n <= v ? ' class="on"' : ""}>★</span>`).join("")}</span>`;
  },
  date: (o) => `<label class="field"><span>${esc(o.label || "Date")}</span><input class="input" type="date"${o.name ? ` name="${esc(o.name)}"` : ""}${o.value ? ` value="${esc(o.value)}"` : ""}${o.min ? ` min="${esc(o.min)}"` : ""}${o.max ? ` max="${esc(o.max)}"` : ""} autocomplete="${esc(o.autocomplete || "bday")}"></label>`,
  copy: (o) => `<div class="input-row"><input class="input" readonly value="${esc(o.value || "")}" aria-label="${esc(o.label || "Value")}"><button class="btn" type="button" data-copy="${esc(o.value || "")}">${esc(o.text || "Copy")}</button></div>`,
  copyfield: (o) => `<div class="field"><span>${esc(o.label || "Value")}</span><div class="input-row"><input class="input" readonly value="${esc(o.value || "")}" aria-label="${esc(o.label || "Value")}"><button class="btn ghost" type="button" data-copy="${esc(o.value || "")}">Copy</button></div></div>`,

  "error-summary": (o) => `<div class="error-summary" role="alert" tabindex="-1"><b>${esc(o.title || "There is a problem")}</b><ul>${list(o.items).map((x) => `<li><a href="#">${esc(x)}</a></li>`).join("")}</ul></div>`,
  "error-inline": (o) => `<p class="error-inline" role="alert"><b aria-hidden="true">!</b>${esc(o.text || "Something went wrong.")}</p>`,
  help: (o) => `<p class="meta" style="display:flex;gap:8px;align-items:baseline"><b aria-hidden="true" style="display:inline-grid;place-items:center;width:18px;height:18px;border-radius:50%;background:var(--sky);border:2px solid var(--ink);font-size:11px;flex:none">i</b><span>${esc(o.text || "")}</span></p>`,
  savebar: (o) => `<div class="savebar" role="region" aria-label="Unsaved changes"><span>${esc(o.text || "Unsaved changes")}</span><div class="cluster"><button class="btn" type="button">${esc(o.save || "Save")}</button><button class="btn ghost" type="button">${esc(o.discard || "Discard")}</button></div></div>`,

  /* ── feedback ───────────────────────────────────────────────────────── */
  alert: (o) => {
    const bad = o.tone === "bad";
    const closable = has(o, "closable") && !/^(false|0|no)$/i.test(String(o.closable));
    return `<div class="alert" role="${bad ? "alert" : "status"}"${bad ? ` aria-live="assertive"` : ""} aria-atomic="true"${o.tone ? ` data-tone="${esc(o.tone)}"` : ""}>${o.title ? `<b>${esc(o.title)}</b>` : ""}${o.text ? `<span>${esc(o.text)}</span>` : ""}${o.action ? (o.href ? `<a class="alert-act" href="${esc(safeHref(o.href))}">${esc(o.action)}</a>` : `<button class="alert-act" type="button">${esc(o.action)}</button>`) : ""}${closable ? `<button class="alert-x" type="button" aria-label="Dismiss" data-alert-x>×</button>` : ""}</div>`;
  },
  notice: (o) => `<div class="notice" role="note"><b>${esc(o.title || "")}</b><span>${esc(o.text || "")}</span></div>`,
  "notice-list": (o) => `<div class="stack stack-tight">${pairs(o.items).map(([t, d]) => `<div class="notice"><b>${esc(t)}</b><span>${esc(d || "")}</span></div>`).join("")}</div>`,
  toast: (o) => `<div class="toast"${o.tone ? ` data-tone="${esc(o.tone)}"` : ""} role="status">${esc(o.text || "Saved quietly")}</div>`,
  "toast-region": (o, body) => `<div class="toast-region" role="region" aria-label="${esc(o.label || "Notifications")}">${body || ""}</div>`,
  snackbar: (o) => `<div class="snackbar" role="status"><span>${esc(o.text || "")}</span>${o.action ? `<button type="button">${esc(o.action)}</button>` : ""}</div>`,
  status: (o) => `<span class="status"${o.state ? ` data-state="${esc(o.state)}"` : ""}><i aria-hidden="true"></i>${esc(o.text || o.state || "status")}</span>`,
  dot: (o) => `<span class="dot" style="--c:${esc(o.color || "var(--mint)")}"${o.label ? ` title="${esc(o.label)}"` : ""}></span>`,
  progress: (o) => {
    const v = num(o.value, 0, 0, 100);
    return `<div class="${clsx(o, "progress")}${has(o, "big") ? " big" : ""}" role="progressbar" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${v}" aria-label="${esc(o.label || "Progress")}"${o.tone ? ` data-tone="${esc(o.tone)}"` : ""}><span style="--v:${v}%"></span></div>`;
  },
  "progress-ring": (o) => {
    const v = num(o.value, 0, 0, 100);
    return `<div class="progress-ring" role="img" aria-label="${esc(o.label || "Progress")}: ${v}%" style="width:${num(o.size, 96, 48, 200)}px;height:${num(o.size, 96, 48, 200)}px"><svg viewBox="0 0 36 36" aria-hidden="true"><circle cx="18" cy="18" r="15.5"/><circle class="fg" cx="18" cy="18" r="15.5" stroke-dasharray="${(v * 0.974).toFixed(1)} 100"/></svg><b>${v}%</b></div>`;
  },
  meter: (o) => `<div class="meter-row"><span>${esc(o.label || "")}</span><div class="progress" role="progressbar" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${num(o.value, 0, 0, 100)}" aria-label="${esc(o.label || "Meter")}"><span style="--v:${num(o.value, 0, 0, 100)}%"></span></div><b>${num(o.value, 0, 0, 100)}%</b></div>`,
  progresslist: (o) => `<div class="progresslist">${pairs(o.items).map(([l, v]) => {
    const p = num(v, 0, 0, 100);
    return `<div><span>${esc(l)}</span><div class="progress" role="progressbar" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${p}" aria-label="${esc(l)}"><span style="--v:${p}%"></span></div><b>${p}%</b></div>`;
  }).join("")}</div>`,
  spinner: (o) => `<span class="${clsx(o, "spinner")}" role="status">${esc(o.text || "Loading…")}</span>`,
  skeleton: (o) => {
    const cssLen = (v, d) => {
      const s = String(v ?? d);
      return /^-?(?:\d+(?:\.\d+)?|\.\d+)(?:px|%|rem|em|vh|vw)?$/.test(s) ? s : d;
    };
    return `<div class="skeleton" style="--w:${cssLen(o.width, "60%")};--h:${cssLen(o.height, "14px")}" aria-hidden="true"></div>`;
  },
  "loading-row": (o) => `<div class="loading-row" role="status" aria-label="${esc(o.label || "Loading")}">${Array.from({ length: num(o.rows, 3, 1, 8) }, () => `<span class="skeleton" style="--w:100%;--h:12px"></span>`).join("")}</div>`,
  empty: (o) => `<div class="empty"><span class="empty-ico" aria-hidden="true">${esc(o.mark || "∅")}</span><h3 class="h3">${esc(o.title || "Nothing here")}</h3>${o.text ? `<p>${esc(o.text)}</p>` : ""}${o.action ? (o.href ? `<a class="btn sm" href="${esc(safeHref(o.href))}">${esc(o.action)}</a>` : `<button class="btn sm" type="button">${esc(o.action)}</button>`) : ""}</div>`,
};
