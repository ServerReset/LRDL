/* LRDL v9 (Rebuilt) — Lean, unified core component library.
   Every surface uses .lrdl-box / [data-box] from surface.css.
   Every interactive control uses DS.motion, DS.haptic, and kit.js. */

import { esc, has, list, pairs, num, pct, uid, safeHref } from "./helpers.js";
import { DS } from "./runtime.js";
import { wireTabs } from "./kit.js";

const BOX_MODES = new Set(["none", "flat", "xs", "sm", "md", "lg", "xl", "soft", "glass"]);
const boxMode = (o, fb = "md") => {
  if (has(o, "flat")) return "flat";
  if (has(o, "glass")) return "glass";
  const raw = String(o.box || o.shadow || o.variant || fb).toLowerCase();
  return BOX_MODES.has(raw) ? raw : fb;
};

export const corePack = {
  /* ── Layout & Typography ──────────────────────────────────────────── */
  hero: (o, body) => `<header class="hero"${o.id ? ` id="${esc(o.id)}"` : ""}>${o.kicker ? `<span class="hero-kicker">${esc(o.kicker)}</span>` : ""}<h1 class="hero-title">${o.em ? esc(o.title || "").replace(esc(o.em), `<em>${esc(o.em)}</em>`) : esc(o.title || "")}</h1>${o.lead ? `<p class="hero-lead">${esc(o.lead)}</p>` : ""}${body || ""}</header>`,
  section: (o, body) => `<section class="section"${o.id ? ` id="${esc(o.id)}"` : ""}${o.nav ? ` data-nav="${esc(o.nav)}"` : ""}>${o.title ? `<h2 class="h2">${esc(o.title)}</h2>` : ""}${o.lead ? `<p class="lead">${esc(o.lead)}</p>` : ""}${body || ""}</section>`,
  grid: (o, body) => `<div class="grid${o.cols === "2" ? " grid-2" : o.cols === "3" ? " grid-3" : ""}">${body || ""}</div>`,
  stack: (_, body) => `<div class="stack">${body || ""}</div>`,
  split: (_, body) => `<div class="split">${body || ""}</div>`,
  cluster: (_, body) => `<div class="cluster">${body || ""}</div>`,
  divider: () => `<hr class="divider">`,
  h2: (o, body) => `<h2 class="h2"${o.id ? ` id="${esc(o.id)}"` : ""}>${body || esc(o.text || "")}</h2>`,
  h4: (o, body) => `<h4 class="h4"${o.id ? ` id="${esc(o.id)}"` : ""}>${body || esc(o.text || "")}</h4>`,
  h3: (o, body) => `<h3 class="h3"${o.id ? ` id="${esc(o.id)}"` : ""}>${body || esc(o.text || "")}</h3>`,
  p: (o, body) => `<p>${body || esc(o.text || "")}</p>`,
  prose: (o, body) => `<div class="prose">${body || esc(o.text || "")}</div>`,

  /* ── Standard Box / Panel / Card ──────────────────────────────────── */
  box: (o, body) => `<div class="lrdl-box" data-box="${boxMode(o, "md")}"${has(o, "lift") ? " data-box-lift" : ""}>${o.title ? `<h3 class="h3">${esc(o.title)}</h3>` : ""}${o.text ? `<p>${esc(o.text)}</p>` : ""}${body || ""}</div>`,
  panel: (o, body) => corePack.box({ ...o, box: o.box || (has(o, "flat") ? "flat" : "md"), lift: o.lift ?? "" }, body),
  card: (o, body) => corePack.box({ ...o, box: o.box || "sm", lift: "" }, body),

  /* ── Actions & Pills ──────────────────────────────────────────────── */
  btn: (o, body) => {
    const label = body || esc(o.text || o.label || "Action");
    const attrs = `class="btn"${o.kind ? ` data-kind="${esc(o.kind)}"` : ""}${o.size ? ` data-size="${esc(o.size)}"` : ""}`;
    if (o.href) return `<a ${attrs} href="${esc(safeHref(o.href))}">${label}</a>`;
    return `<button type="button" ${attrs}>${label}</button>`;
  },
  badge: (o, body) => `<span class="badge" data-version="${esc(o.version || o.variant || "badge")}"${o.tone ? ` data-tone="${esc(o.tone)}"` : ""}>${body || esc(o.text || o.label || "Badge")}</span>`,
  kbd: (o, body) => `<kbd class="kbd">${body || esc(o.text || "")}</kbd>`,
  keys: (o) => `<div class="stack">${pairs(o.items).map(([k, l]) => `<div class="cluster"><span>${esc(l)}</span><span class="cluster">${k.split("+").map((x) => `<kbd class="kbd">${esc(x.trim())}</kbd>`).join("")}</span></div>`).join("")}</div>`,

  /* ── Feedback: Notice / Stat / Meter ──────────────────────────────── */
  notice: (o, body) => `<div class="lrdl-box notice" data-box="${boxMode(o, "xs")}"${o.tone ? ` data-tone="${esc(o.tone)}"` : ""} role="${o.tone === "rust" ? "alert" : "note"}">${o.title ? `<b>${esc(o.title)}</b>` : ""}<p>${body || esc(o.text || "")}</p></div>`,
  stat: (o) => `<div class="lrdl-box stat" data-box="${boxMode(o, "sm")}"${o.tone ? ` data-tone="${esc(o.tone)}"` : ""}><span class="stat-l">${esc(o.label || "Metric")}</span><span class="stat-v">${esc(o.value || "0")}</span>${o.delta || o.note ? `<span class="stat-d">${esc(o.delta || "")}${o.delta && o.note ? " · " : ""}${esc(o.note || "")}</span>` : ""}</div>`,
  meter: (o) => {
    const max = num(o.max, 100, 1);
    const val = num(o.value, 0, 0, max);
    const p = (val / max).toFixed(3);
    return `<div class="meter"${o.tone ? ` data-tone="${esc(o.tone)}"` : ""}><div class="meter-head"><span>${esc(o.label || "Progress")}</span><span>${esc(o.text || `${Math.round((val / max) * 100)}%`)}</span></div><div class="meter-track" role="progressbar" aria-valuemin="0" aria-valuemax="${max}" aria-valuenow="${val}"><i class="meter-fill" style="--p:${p}"></i></div></div>`;
  },

  /* ── Inputs & Controls ────────────────────────────────────────────── */
  field: (o) => {
    const id = uid("fld");
    const type = o.type || "text";
    if (type === "textarea") return `<div class="field"><label for="${id}">${esc(o.label || "Text")}</label><textarea id="${id}" class="textarea" rows="${num(o.rows, 3, 1, 12)}" placeholder="${esc(o.placeholder || "")}"></textarea></div>`;
    return `<div class="field"><label for="${id}">${esc(o.label || "Field")}</label><input id="${id}" class="input" type="${esc(type)}" placeholder="${esc(o.placeholder || "")}" value="${esc(o.value || "")}"></div>`;
  },
  switch: (o) => `<label class="switch"><input type="checkbox"${has(o, "checked") ? " checked" : ""}><span class="track" aria-hidden="true"></span><span>${esc(o.label || "Toggle")}</span></label>`,
  segmented: (o) => {
    const name = uid("seg");
    const items = list(o.items || "One|Two|Three");
    return `<div class="segmented" role="radiogroup" aria-label="${esc(o.label || "Options")}">${items.map((it, i) => `<label><input type="radio" name="${name}" value="${esc(it)}"${i === 0 ? " checked" : ""}><span>${esc(it)}</span></label>`).join("")}</div>`;
  },
  slider: (o) => {
    const id = uid("sl");
    const min = num(o.min, 0), max = num(o.max, 100), val = num(o.value, 50, min, max);
    return `<div class="slider-field"><div class="meter-head"><label for="${id}">${esc(o.label || "Value")}</label><output>${val}</output></div><input id="${id}" class="slider" type="range" min="${min}" max="${max}" step="${num(o.step, 1, 0.01)}" value="${val}"></div>`;
  },
  stepper: (o) => {
    const min = num(o.min, 0), max = num(o.max, 20), val = num(o.value, 3, min, max);
    return `<div class="stepper" data-stepper data-min="${min}" data-max="${max}"><button type="button" data-step="-1" aria-label="Decrease">−</button><output data-value aria-live="polite">${val}</output><button type="button" data-step="1" aria-label="Increase">+</button></div>`;
  },

  /* ── Structure: Tabs / Fold / Table / Code / List / Quote ─────────── */
  tabs: (o) => {
    const id = uid("tabs");
    const rows = pairs(o.items || "Overview|Clean unified primitives.;Motion|GPU-composited springs.;Haptics|One tactile engine.");
    return `<div class="v9-tabs" data-v9-tabs><div class="v9-tabs-bar" role="tablist">${rows.map(([l], i) => `<button type="button" role="tab" class="v9-tab" id="${id}-t${i}" aria-controls="${id}-p${i}" aria-selected="${i === 0}" tabindex="${i === 0 ? 0 : -1}">${esc(l)}</button>`).join("")}</div>${rows.map(([, c], i) => `<div class="lrdl-box v9-tabpanel" data-box="sm" role="tabpanel" id="${id}-p${i}" aria-labelledby="${id}-t${i}"${i ? " hidden" : ""}><p>${esc(c)}</p></div>`).join("")}</div>`;
  },
  fold: (o, body) => `<details class="lrdl-box fold" data-box="xs"${has(o, "open") ? " open" : ""}><summary>${esc(o.title || "Details")}</summary><div class="fold-body">${body || esc(o.text || "")}</div></details>`,
  table: (o) => {
    const head = list(o.head || "Name|Role|Status");
    const rows = pairs(o.rows || "Box|Surface|Live;Motion|Springs|Live;Haptics|Feedback|Live");
    return `<div class="lrdl-box table-wrap" data-box="sm"><table class="v9-table"><thead><tr>${head.map((h) => `<th>${esc(h)}</th>`).join("")}</tr></thead><tbody>${rows.map((r) => `<tr>${r.map((c) => `<td>${esc(c)}</td>`).join("")}</tr>`).join("")}</tbody></table></div>`;
  },
  code: (o, body) => {
    const kind = String(o.version || o.kind || "code").toLowerCase();
    const raw = body || String(o.text || o.lines || "").replace(/\\n/g, "\n");
    const inner = kind === "diff"
      ? raw.split(/[;\n]/).filter(Boolean).map((l) => `<span class="${l[0] === "+" ? "add" : l[0] === "-" ? "del" : ""}">${esc(l)}</span>`).join("")
      : esc(raw);
    return `<pre class="lrdl-box code-box" data-box="sm" data-kind="${esc(kind)}" tabindex="0"><code>${inner}</code></pre>`;
  },
  list: (o) => `<ul>${list(o.items).map((x) => `<li>${esc(x)}</li>`).join("")}</ul>`,
  kv: (o) => `<dl class="stack">${pairs(o.items).map(([k, v]) => `<div class="cluster"><b>${esc(k)}</b><span>${esc(v)}</span></div>`).join("")}</dl>`,
  quote: (o, body) => `<blockquote class="lrdl-box notice" data-box="xs" data-tone="sun"><p>${body || esc(o.text || "")}</p>${o.by ? `<small>— ${esc(o.by)}</small>` : ""}</blockquote>`,

  /* ── Declarative Pop-up / Side-Window Page ────────────────────────── */
  "bar-page": (o, body) => {
    const id = String(o.id || o.name || "page").toLowerCase().replace(/[^a-z0-9_-]/g, "-");
    return `<template data-bar-page id="${esc(id)}" data-label="${esc(o.label || o.title || id)}"${has(o, "searchable") ? " data-searchable" : ""}>${body || esc(o.text || "")}</template>`;
  },
};

/* Keep friendly aliases minimal and obvious */
corePack.callout = corePack.notice;
corePack.alert = (o, b) => corePack.notice({ tone: "rust", ...o }, b);
corePack.info = (o, b) => corePack.notice({ tone: "sky", ...o }, b);
corePack.warn = (o, b) => corePack.notice({ tone: "sun", ...o }, b);
corePack.success = (o, b) => corePack.notice({ tone: "mint", ...o }, b);
corePack.tag = (o, b) => corePack.badge({ version: "tag", ...o }, b);
corePack.chip = (o, b) => corePack.badge({ version: "chip", ...o }, b);
corePack.pill = (o, b) => corePack.badge({ version: "pill", ...o }, b);
corePack["popup-page"] = corePack["bar-page"];

DS.addWirer((root) => {
  root.querySelectorAll("[data-v9-tabs]").forEach((el) => {
    wireTabs(el, {
      onChange: (_, tab, panel) => {
        if (panel) DS.motion?.pop?.(panel);
        if (tab) DS.haptic?.("select", tab);
      },
    });
  });
});
