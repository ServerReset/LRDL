/* LRDL v9 (Rebuilt & Consolidated) - the one-line language.
   13 core blocks + media + tool, all with backwards-compatible short aliases. */

import { corePack } from "./v9-core.js";
import { esc } from "./helpers.js";
import { DS } from "./runtime.js";
import { extractModifiers, applyModifiers } from "./modifiers.js";

const blocks = { ...corePack };

/* Single clean alias map: short name -> [baseComponent, presetFlags] or baseComponent */
const aliases = {
  // section
  hero: ["section", { kind: "hero" }],
  palette: ["section", { kind: "palette" }],
  // layout
  stack: ["layout", { kind: "stack" }],
  cluster: ["layout", { kind: "cluster" }],
  actions: ["layout", { kind: "cluster" }],
  split: ["layout", { kind: "split" }],
  grid: ["layout", { kind: "grid" }],
  bento: ["layout", { kind: "bento" }],
  sidebar: ["layout", { kind: "sidebar" }],
  center: ["layout", { kind: "center" }],
  divider: ["layout", { kind: "divider" }],
  sep: ["layout", { kind: "sep" }],
  separator: ["layout", { kind: "sep" }],
  // text & expressive display
  p: ["text", { type: "p" }],
  h2: ["text", { type: "h2" }],
  h3: ["text", { type: "h3" }],
  h4: ["text", { type: "h4" }],
  title: ["text", { type: "h2" }],
  prose: ["text", { type: "prose" }],
  article: ["text", { type: "prose" }],
  span: ["text", { type: "span" }],
  kbd: ["text", { type: "kbd" }],
  inline: ["text", { type: "inline" }],
  raw: ["text", { type: "raw" }],
  poster: ["text", { type: "poster" }],
  display: ["text", { type: "poster" }],
  gradient: ["text", { type: "gradient" }],
  highlight: ["text", { type: "highlight" }],
  wobbly: ["text", { type: "wobbly" }],
  marquee: ["text", { type: "marquee" }],
  typewriter: ["text", { type: "typewriter" }],
  // box & playful surfaces
  panel: ["box", { kind: "panel" }],
  card: ["box", { kind: "card" }],
  notice: ["box", { kind: "notice" }],
  callout: ["box", { kind: "callout" }],
  alert: ["box", { kind: "notice", tone: "rust" }],
  info: ["box", { kind: "notice", tone: "sky" }],
  warn: ["box", { kind: "notice", tone: "sun" }],
  success: ["box", { kind: "notice", tone: "mint" }],
  quote: ["box", { kind: "quote" }],
  stat: ["box", { kind: "stat" }],
  fold: ["box", { kind: "fold" }],
  details: ["box", { kind: "fold" }],
  sticker: ["box", { kind: "sticker" }],
  ticket: ["box", { kind: "ticket" }],
  ribbon: ["box", { kind: "ribbon" }],
  polaroid: ["box", { kind: "polaroid" }],
  stamp: ["box", { kind: "stamp" }],
  "flip-card": ["box", { kind: "flip-card" }],
  checklist: ["box", { kind: "checklist" }],
  reactions: ["box", { kind: "reactions" }],
  timeline: ["box", { kind: "timeline" }],
  // btn & triggers
  button: "btn",
  skip: ["btn", { kind: "skip" }],
  "icon-btn": ["btn", { icon: "" }],
  "cta-btn": ["btn", { kind: "primary", size: "lg" }],
  chunky: ["btn", { kind: "chunky" }],
  confetti: ["btn", { kind: "confetti" }],
  sparkle: ["btn", { kind: "sparkle" }],
  jello: ["btn", { kind: "jello" }],
  magnetic: ["btn", { kind: "magnetic" }],
  // badge & pills
  tag: ["badge", { version: "tag" }],
  chip: ["badge", { version: "chip" }],
  pill: ["badge", { version: "pill" }],
  // meter & gauges
  barrow: "meter",
  radial: ["meter", { version: "radial" }],
  // field & animated sliders
  input: "field",
  switch: ["field", { kind: "switch" }],
  toggle: ["field", { kind: "switch" }],
  segmented: ["field", { kind: "segmented" }],
  stepper: ["field", { kind: "stepper" }],
  rating: ["field", { kind: "rating" }],
  slider: ["field", { kind: "slider" }],
  "wiggly-slider": ["field", { kind: "wiggly-slider" }],
  "emoji-slider": ["field", { kind: "emoji-slider" }],
  "color-slider": ["field", { kind: "color-slider" }],
  "elastic-slider": ["field", { kind: "elastic-slider" }],
  "stepped-slider": ["field", { kind: "stepped-slider" }],
  // list & code
  kv: ["list", { type: "kv" }],
  dl: ["list", { type: "kv" }],
  keyvalue: ["list", { type: "kv" }],
  keys: ["list", { type: "keys" }],
  keymap: ["list", { type: "keys" }],
  terminal: ["code", { version: "terminal" }],
  diff: ["code", { version: "diff" }],
  // bar
  dock: "bar",
  "bar-page": ["bar", { kind: "page" }],
  "popup-page": ["bar", { kind: "page" }],
  // external media aliases
  picture: ["media", { version: "image" }],
  img: ["media", { version: "image" }],
  slideshow: "media",
  "side-by-side": ["media", { version: "compare" }],
};

for (const [from, spec] of Object.entries(aliases)) {
  if (blocks[from]) continue;
  if (Array.isArray(spec)) {
    const [to, preset] = spec;
    blocks[from] = (o, body, kids) => {
      const fn = blocks[to];
      return typeof fn === "function" ? fn({ ...preset, ...o }, body, kids) : "";
    };
  } else {
    blocks[from] = (...args) => {
      const fn = blocks[spec];
      return typeof fn === "function" ? fn(...args) : "";
    };
  }
}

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
        requestAnimationFrame(() => DS.spacing?.refresh?.(document));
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
