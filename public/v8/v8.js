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
};

/* ── the dodging bar: it measures itself and moves what does not fit ──── */
class LrdlBar extends HTMLElement {
  connectedCallback() {
    if (this.__built) return;
    this.__built = true;
    const brand = this.getAttribute("brand") || "";
    const items = v8pairs(this.getAttribute("items") || "");
    const menuId = "v8-more-" + Math.random().toString(36).slice(2, 7);
    this.innerHTML = `<nav class="bar" data-bar aria-label="${v8esc(this.getAttribute("label") || "Site")}">`
      + `${brand ? `<a class="bar-brand" href="#top">${v8esc(brand)}</a>` : ""}`
      + `<div class="bar-links" data-links>${items.map(([l, h]) => `<a href="${v8esc(h || "#")}">${v8esc(l)}</a>`).join("")}</div>`
      + `<button class="bar-more" type="button" data-more popovertarget="${menuId}" aria-haspopup="menu" aria-expanded="false" aria-label="More links" hidden>•••</button>`
      + `<div class="menu bar-menu" id="${menuId}" data-menu popover role="menu" aria-label="More links"></div>`
      + `</nav>`;
    this.wire();
  }

  wire() {
    const bar = this.querySelector("[data-bar]");
    const links = this.querySelector("[data-links]");
    const more = this.querySelector("[data-more]");
    const menu = this.querySelector("[data-menu]");
    const all = [...links.children].map((el) => ({ el, href: el.getAttribute("href"), label: el.textContent }));
    let last = -1;
    const fit = () => {
      all.forEach((it) => { if (!it.el.isConnected) links.appendChild(it.el); it.el.hidden = false; });
      // the ••• button's own width counts: reserve it while measuring, or the
      // bar overflows again the moment it appears
      more.hidden = false;
      menu.innerHTML = "";
      let n = 0;
      while (links.scrollWidth > links.clientWidth + 1 && links.children.length > 1) {
        links.lastElementChild.remove();
        n++;
      }
      if (n) {
        menu.innerHTML = all.slice(all.length - n)
          .map((it) => `<a role="menuitem" href="${v8esc(it.href || "#")}">${v8esc(it.label)}</a>`).join("");
      } else more.hidden = true;
      if (n !== last && last >= 0 && !matchMedia("(prefers-reduced-motion: reduce)").matches) {
        bar.animate([{ scale: "0.98" }, { scale: "1" }], { duration: 220, easing: "ease-out" });
        try { if (navigator.vibrate) navigator.vibrate(4); } catch (_) {}
      }
      last = n;
    };
    addEventListener("resize", fit, { passive: true });
    addEventListener("load", fit);
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(fit);
    fit();
    menu.addEventListener("toggle", (e) => more.setAttribute("aria-expanded", String(e.newState === "open")));
    menu.addEventListener("click", (e) => { if (e.target.closest("a") && menu.hidePopover) menu.hidePopover(); });
  }
}

if (!customElements.get("lrdl-bar")) customElements.define("lrdl-bar", LrdlBar);

if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", () => assemble(), { once: true });
else setTimeout(() => assemble(), 0);

window.LRDL8 = { version: "8.0.0", blocks, parse, render, assemble };
