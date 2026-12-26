/* LRDL v9 — Scaffolding Block Parser & Registry (blank slate).
   Keeps the one-line LDL parser, live variant-demo harness, modifier hook,
   and register() API ready for fresh components. Only the floating bar
   bridge (`bar` / `bar-page`) is registered by default. */

import { esc, has } from "./helpers.js";
import { DS } from "./runtime.js";
import { extractModifiers, applyModifiers } from "./modifiers.js";

const blocks = {
  bar: (o, body) => {
    if (String(o.kind || "").toLowerCase() === "page") {
      const id = String(o.id || o.name || "page").toLowerCase().replace(/[^a-z0-9_-]/g, "-");
      return `<template data-bar-page id="${esc(id)}" data-label="${esc(o.label || o.title || id)}"${has(o, "searchable") ? " data-searchable" : ""}>${body || esc(o.text || "")}</template>`;
    }
    return `<lrdl-bar brand="${esc(o.brand || "Paperback")}"${o.mark ? ` mark="${esc(o.mark)}"` : ""}${o.items ? ` items="${esc(o.items)}"` : ""}></lrdl-bar>`;
  },
};

const aliases = {
  dock: "bar",
  "bar-page": ["bar", { kind: "page" }],
  "popup-page": ["bar", { kind: "page" }],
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

const renderDemoSpec = (name, attrs, body, kids) => {
  const fn = Object.hasOwn(blocks, name) ? blocks[name] : null;
  if (typeof fn !== "function") return `<div class="unknown" data-block="${esc(name)}">${body}</div>`;
  const { cleanAttrs, mods, hasMods } = extractModifiers(attrs, name);
  const run = () => {
    const html = fn(cleanAttrs, body, kids);
    return hasMods ? applyModifiers(html, mods, name) : html;
  };
  return DS.errors?.boundary ? DS.errors.boundary(`block:${name}`, run) : run();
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
    const name = k.toLowerCase();
    if (!override && Object.hasOwn(blocks, name)) continue;
    blocks[name] = fn;
    added++;
  }
  return added;
}

export { assemble, parse, render, blocks, register };
