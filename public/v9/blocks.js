/* LRDL v9 - the one-line language.
   A page is a list of lines; each line calls a pre-written block, and
   indentation nests. The assembler replaces the source script with the
   rendered blocks. */

import { core } from "./blocks-core.js";
import { more } from "./blocks-more.js";
import { extra } from "./blocks-extra.js";
import { esc, has, list, num, safeHref } from "./helpers.js";
import { DS } from "./runtime.js";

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

/* every historical name keeps working: aliases to the one real block */
const aliases = {
  actions: "cluster", article: "prose", barrow: "meter", beforeafter: "compare",
  bottombar: "brandbar", box: "panel", breadcrumb: "crumbs", button: "btn", codetabs: "code-tabs",
  commandlist: "command", contextmenu: "ctxmenu", dl: "kv", errorpage: "error",
  filter: "filterbar", flipcard: "flip", heat: "heatmap", inlineedit: "inline-edit",
  input: "field", keymap: "keys", keyvalue: "kv", loader: "spinner", media: "figure", modal: "dialog",
  pad: "spacer", pagehead: "page-head", paletteswitch: "palette-switch", radiogroup: "radio",
  "range-input": "range", sectionhead: "section-head", splitbutton: "splitbtn", title: "h2",
  "theme-toggle": "theme-switch", themeswitch: "theme-switch", toggle: "switch", toolsep: "sep",
};
for (const [from, to] of Object.entries(aliases)) {
  if (!blocks[from] && typeof blocks[to] === "function") blocks[from] = (...args) => blocks[to](...args);
}
const typed = (type) => (o, body, kids) => blocks.field({ ...o, type }, body, kids);
blocks.email = blocks.email || typed("email");
blocks.password = blocks.password || typed("password");
blocks.number = blocks.number || typed("number");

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
  return fn(node.attrs, body, kids);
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
