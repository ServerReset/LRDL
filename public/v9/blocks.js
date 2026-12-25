/* LRDL v9 - the one-line language.
   A page is a list of lines; each line calls a pre-written block, and
   indentation nests. The assembler replaces the source script with the
   rendered blocks. */

import { core } from "./blocks-core.js";
import { more } from "./blocks-more.js";
import { extra } from "./blocks-extra.js";
import { esc, has, list, num, safeHref } from "./helpers.js";
import { DS } from "./runtime.js";
import { extractModifiers, applyModifiers } from "./modifiers.js";

const blocks = {
  ...core,
  ...more,
  ...extra,

  /* an escape hatch for a page's own markup; the owner writes these pages */
  raw: (o, body) => body || o.html || "",
  /* tiny inline pieces so a line can carry its own odds and ends */
  span: (o, body) => `<span${o.cls ? ` class="${esc(o.cls)}"` : ""}>${body || esc(o.text || "")}</span>`,
  inline: (o, body) => body || esc(o.text || ""),
  sep: () => '<span class="sep" aria-hidden="true"></span>',
  separator: () => '<span class="sep" aria-hidden="true"></span>',
  end: () => '<span class="end"></span>',
  masonry: (o, body) => `<div class="masonry"${o.cols ? ` style="--mcols:${num(o.cols, 3, 1, 6)}"` : ""}>${body || ""}</div>`,
  sidenote: (o, body) => `<aside class="sidenote">${body || esc(o.text || "")}</aside>`,
  details: (o, body) => blocks.fold(o, body),
  skip: (o) => `<a class="skip" href="${esc(safeHref(o.href, "#main"))}">${esc(o.text || "Skip to content")}</a>`,
  palette: (o, body) => `<div data-palette="${esc(o.name || "blueprint")}">${body || ""}</div>`,
  bar: (o) => `<lrdl-bar brand="${esc(o.brand || "Site")}"${o.mark ? ` mark="${esc(o.mark)}"` : ""}${o.items ? ` items="${esc(o.items)}"` : ""}></lrdl-bar>`,
  dock: (o) => blocks.bar(o),
  list: (o) => {
    const tag = has(o, "ordered") ? "ol" : "ul";
    return `<${tag}>${list(o.items).map((x) => `<li>${esc(x)}</li>`).join("")}</${tag}>`;
  },
};

/* Consolidate sibling families into single tagged components using version= / variant= */
const _origStat = blocks.stat;
const _origKpi = blocks.kpi;
const _origMetric = blocks.metric;
const _origBignum = blocks.bignum;
blocks.stat = (o, body, kids) => {
  const v = String(o.version || o.variant || "stat").toLowerCase();
  if (v === "kpi" && _origKpi) return _origKpi(o, body, kids);
  if (v === "metric" && _origMetric) return _origMetric(o, body, kids);
  if (v === "bignum" && _origBignum) return _origBignum(o, body, kids);
  return _origStat ? _origStat(o, body, kids) : "";
};

const _origNotice = blocks.notice;
const _origCallout = blocks.callout;
blocks.notice = (o, body, kids) => {
  const v = String(o.version || o.variant || "notice").toLowerCase();
  if (v === "callout" && _origCallout) return _origCallout(o, body, kids);
  if (v === "alert" && _origCallout) return _origCallout({ tone: "rust", ...o }, body, kids);
  if (v === "info" && _origCallout) return _origCallout({ tone: "sky", ...o }, body, kids);
  if (v === "warn" && _origCallout) return _origCallout({ tone: "sun", ...o }, body, kids);
  if (v === "success" && _origCallout) return _origCallout({ tone: "mint", ...o }, body, kids);
  return _origNotice ? _origNotice(o, body, kids) : "";
};

const _origBadge = blocks.badge;
const _origTag = blocks.tag;
const _origChip = blocks.chip;
const _origPill = blocks.pill;
blocks.badge = (o, body, kids) => {
  const v = String(o.version || o.variant || "badge").toLowerCase();
  if (v === "tag" && _origTag) return _origTag(o, body, kids);
  if (v === "chip" && _origChip) return _origChip(o, body, kids);
  if (v === "pill" && _origPill) return _origPill(o, body, kids);
  return _origBadge ? _origBadge(o, body, kids) : "";
};

/* standard reusable box & shadow component */
const BOX_MODES = new Set(["none", "flat", "xs", "sm", "md", "lg", "xl", "soft", "glass"]);
blocks.box = (o, body, kids) => {
  const raw = has(o, "flat") ? "flat" : (has(o, "glass") ? "glass" : String(o.variant || o.shadow || o.version || "md").toLowerCase());
  const v = BOX_MODES.has(raw) ? raw : "md";
  const lift = has(o, "lift") ? " data-box-lift" : "";
  return `<div class="lrdl-box" data-box="${esc(v)}"${lift}>${body || ""}${kids || ""}</div>`;
};

/* declarative pop-up / side-window page registered automatically by <lrdl-bar> */
blocks["bar-page"] = (o, body, kids) => {
  const id = String(o.id || o.name || "page").toLowerCase().replace(/[^a-z0-9_-]/g, "-");
  const label = o.label || o.title || id;
  const search = has(o, "searchable") || has(o, "search") ? " data-searchable" : "";
  const icon = o.icon ? ` data-icon="${esc(o.icon)}"` : "";
  return `<template data-bar-page id="${esc(id)}" data-label="${esc(label)}"${search}${icon}>${body || ""}${kids || ""}</template>`;
};
blocks["popup-page"] = blocks["bar-page"];

/* every historical name keeps working: aliases to the one real block */
const aliases = {
  actions: "cluster", article: "prose", barrow: "meter", beforeafter: "compare",
  bottombar: "brandbar", breadcrumb: "crumbs", button: "btn", codetabs: "code-tabs",
  commandlist: "command", contextmenu: "ctxmenu", dl: "kv", errorpage: "error",
  filter: "filterbar", flipcard: "flip", heat: "heatmap", inlineedit: "inline-edit",
  input: "field", keymap: "keys", keyvalue: "kv", loader: "spinner", modal: "dialog",
  pad: "spacer", pagehead: "page-head", paletteswitch: "palette-switch", radiogroup: "radio",
  "range-input": "range", sectionhead: "section-head", splitbutton: "splitbtn", title: "h2",
  "theme-toggle": "theme-switch", themeswitch: "theme-switch", toggle: "switch", toolsep: "sep",
  alert: ["notice", { version: "alert" }],
  info: ["notice", { version: "info" }],
  warn: ["notice", { version: "warn" }],
  success: ["notice", { version: "success" }],
  "icon-btn": ["btn", { icon: "" }],
  "cta-btn": ["btn", { kind: "primary", size: "lg" }],
  picture: ["media", { version: "image" }],
  img: ["media", { version: "image" }],
  gif: ["media", { version: "gif" }],
  gallery: "media",
  slideshow: "media",
  "side-by-side": ["media", { version: "compare" }],
};
for (const [from, spec] of Object.entries(aliases)) {
  if (blocks[from]) continue;
  if (Array.isArray(spec)) {
    const [to, preset] = spec;
    if (typeof blocks[to] === "function") {
      blocks[from] = (o, body, kids) => blocks[to]({ ...preset, ...o }, body, kids);
    }
  } else if (typeof blocks[spec] === "function") {
    blocks[from] = (...args) => blocks[spec](...args);
  }
}
const typed = (type) => (o, body, kids) => blocks.field({ ...o, type }, body, kids);
blocks.email = blocks.email || typed("email");
blocks.password = blocks.password || typed("password");
blocks.number = blocks.number || typed("number");

/* Render a single block line cleanly for live variant-flag demos */
const renderDemoSpec = (name, attrs, body, kids) => {
  const fn = Object.hasOwn(blocks, name) ? blocks[name] : null;
  if (typeof fn !== "function") return `<div class="unknown" data-block="${esc(name)}">${body}</div>`;
  const { cleanAttrs, mods, hasMods } = extractModifiers(attrs, name);
  const html = fn(cleanAttrs, body, kids);
  return hasMods ? applyModifiers(html, mods, name) : html;
};

const buildDemoBar = (name, attrs, flagsRaw) => {
  const groups = String(flagsRaw || "").split(";").map((g) => g.trim()).filter(Boolean).map((g) => {
    const eq = g.indexOf("=");
    if (eq === -1) return { key: g, vals: ["", "true"] };
    const key = g.slice(0, eq).trim();
    const vals = g.slice(eq + 1).split(",").map((v) => v.trim()).filter(Boolean);
    return { key, vals };
  });
  if (!groups.length) return "";
  const controls = groups.map((g) => {
    const cur = attrs[g.key] ?? g.vals[0];
    const btns = g.vals.map((v) => {
      const label = v === "" ? "off" : v;
      const active = String(cur) === String(v);
      return `<button type="button" class="vdemo-flag" data-vkey="${esc(g.key)}" data-vval="${esc(v)}" aria-pressed="${active}">${esc(label)}</button>`;
    }).join("");
    return `<span class="vdemo-group"><span class="vdemo-label">${esc(g.key)}</span>${btns}</span>`;
  }).join("");
  const snippetAttrs = Object.entries(attrs).filter(([k]) => k !== "demo" && k !== "flags")
    .map(([k, v]) => (v === "" ? k : `${k}="${v}"`)).join(" ");
  const snippet = `${name}${snippetAttrs ? " " + snippetAttrs : ""}`;
  return `<div class="vdemo-bar" role="group" aria-label="Choose version for ${esc(name)}">${controls}<button type="button" class="vdemo-copy" data-vdemo-copy aria-label="Copy LRDL snippet">Copy</button><code class="vdemo-code" data-vdemo-code>${esc(snippet)}</code></div>`;
};

const parseLine = (raw) => {
  const line = raw.trim();
  if (!line || line.startsWith("#")) return null;
  const name = (line.match(/^[a-z][a-z0-9-]*/i) || [null])[0];
  if (!name) return null;
  const attrs = {};
  const rest = line.slice(name.length);
  const re = /([a-z][a-z0-9-]*)=(?:"([^"]*)"|'([^']*)'|(\S+))|(?<=\s)([a-z][a-z0-9-]*)(?=\s|$)/gi;
  let m;
  while ((m = re.exec(rest))) {
    if (m[1]) attrs[m[1].toLowerCase()] = m[2] ?? m[3] ?? m[4] ?? "";
    else if (m[5]) attrs[m[5].toLowerCase()] = "";
  }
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
  const fn = Object.hasOwn(blocks, node.name) ? blocks[node.name] : null;
  const kids = node.children.map(render);
  const body = kids.join("");
  if (typeof fn !== "function") return `<div class="unknown" data-block="${esc(node.name)}">${body}</div>`;
  const hasDemo = Object.hasOwn(node.attrs, "demo") && node.attrs.flags;
  if (!hasDemo) return renderDemoSpec(node.name, node.attrs, body, kids);
  const cleanAttrs = { ...node.attrs };
  const flagsRaw = cleanAttrs.flags;
  delete cleanAttrs.demo;
  delete cleanAttrs.flags;
  const rendered = renderDemoSpec(node.name, cleanAttrs, body, kids);
  const bar = buildDemoBar(node.name, cleanAttrs, flagsRaw);
  const cfg = JSON.stringify({ name: node.name, attrs: cleanAttrs, body });
  return `<div class="vdemo" data-vdemo="${esc(cfg)}">${bar}<div class="vdemo-stage" data-vdemo-stage>${rendered}</div></div>`;
};

const wireVariantDemos = (root = document) => {
  root.querySelectorAll("[data-vdemo]").forEach((host) => {
    if (host.__vdemo) return;
    host.__vdemo = true;
    let state;
    try { state = JSON.parse(host.dataset.vdemo || "{}"); } catch { return; }
    const stage = host.querySelector("[data-vdemo-stage]");
    const codeEl = host.querySelector("[data-vdemo-code]");
    const syncCode = () => {
      if (!codeEl) return;
      const parts = Object.entries(state.attrs || {})
        .filter(([, v]) => v !== "" && v !== false && v !== "false")
        .map(([k, v]) => (v === true || v === "true" ? k : `${k}="${v}"`));
      codeEl.textContent = `${state.name}${parts.length ? " " + parts.join(" ") : ""}`;
    };
    host.addEventListener("click", (e) => {
      const copyBtn = e.target.closest("[data-vdemo-copy]");
      if (copyBtn) {
        const txt = codeEl?.textContent || "";
        navigator.clipboard?.writeText(txt).catch(() => {});
        DS.haptic?.("success");
        DS.toast?.({ text: "Snippet copied", tone: "ok", ms: 1400 });
        return;
      }
      const btn = e.target.closest(".vdemo-flag");
      if (!btn || !stage) return;
      const key = btn.dataset.vkey;
      const val = btn.dataset.vval;
      if (val === "") delete state.attrs[key];
      else state.attrs[key] = val;
      host.querySelectorAll(`.vdemo-flag[data-vkey="${CSS.escape(key)}"]`).forEach((b) => {
        b.setAttribute("aria-pressed", String(b === btn));
      });
      const update = () => {
        stage.innerHTML = renderDemoSpec(state.name, state.attrs, state.body || "", []);
        DS.wire(stage);
      };
      if (document.startViewTransition && !matchMedia("(prefers-reduced-motion: reduce)").matches && document.documentElement.dataset.motion !== "off") {
        document.startViewTransition(update);
      } else {
        update();
      }
      DS.haptic?.("select");
      syncCode();
    });
  });
};

const assemble = (root = document) => {
  root.querySelectorAll('script[type="text/ldl"], [data-ldl]').forEach((src) => {
    if (src.__ldl) return;
    src.__ldl = true;
    const text = src.tagName === "SCRIPT" ? src.textContent : src.innerHTML;
    const html = render(parse(text));
    if (src.tagName === "SCRIPT") src.replaceWith(document.createRange().createContextualFragment(html));
    else src.innerHTML = html;
  });
  DS.wire(root);
  wireVariantDemos(root);
};

function register(pack, { override = false } = {}) {
  if (!pack || typeof pack !== "object") return 0;
  let added = 0;
  for (const [k, fn] of Object.entries(pack)) {
    if (typeof fn !== "function") continue;
    if (override || !Object.prototype.hasOwnProperty.call(blocks, k)) {
      blocks[k] = fn;
      added++;
    }
  }
  return added;
}

const LRDL9 = { blocks, parse, render, assemble, aliases, register };
window.LRDL9 = LRDL9;

export { blocks, parse, render, assemble, register, LRDL9 };
