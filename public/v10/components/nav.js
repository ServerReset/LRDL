/* Nav: getting around, and everything that opens on top. */
import { define, html, raw, oneOf, list, nums, attrs } from "../core/element.js";
import { btn, ibtn, track, avatar, icon } from "../kit/parts.js";
import { roving, drag, shortcut, match, rtl, keyLabel, announce, clamp } from "../core/input.js";
import { openPanel, closePanel, isPanelOpen, openModal, place } from "../core/overlay.js";
import { animate, stagger, leave, still, tween, onSize, unit } from "../core/motion.js";
import { glass } from "../core/glass.js";
import { feel } from "../core/feel.js";
import { store } from "../core/store.js";
import { num } from "../core/format.js";
import { picker } from "../kit/controls.js";
import { ITEM, tree, at, flat, slug, indexOf, aside, mine, count, menu, openMenu, toggle, opener, hold, tip, glide, edges } from "../kit/nav.js";

export default () => {
  const quiet = (text) => html`<p class="lr-meta">${text}</p>`;
  const items = () => list(...ITEM);
  const go = (c, value, extra) => { c.set({ value }); c.emit("change", { value, ...extra }); };
  const act = (x) => x && tree([{ icon: "", note: "", tone: "", ...x }])[0];

  /* ── moving between views ─────────────────────────────────────────── */
  const panels = (c) => c.nodes().filter((x) => x.nodeType === 1);
  const tabs = (c) => (c.p.items.length ? c.p.items : panels(c).map((x, i) => ({ label: x.getAttribute("label") || `Part ${i + 1}`, icon: "", note: "" })));
  const showTab = (c, moved) => {
    const i = indexOf(tabs(c), c.p.value); const all = c.$$(":scope > .lr-tabs-bar .lr-tabs-tab");
    panels(c).forEach((x, n) => { x.hidden = n !== i; x.id ||= c.id(`p${n}`); x.setAttribute("role", "tabpanel"); x.setAttribute("aria-labelledby", c.id(`t${n}`)); all[n]?.setAttribute("aria-controls", x.id); if (n === i && moved) animate(x, [{ opacity: 0, transform: `translateX(${moved * (rtl(c.el) ? -1 : 1) * 1.2}rem)` }, { opacity: 1, transform: "none" }], { bounce: .1 }); });
  };
  define("tabs", {
    props: { items: list("label", "icon", "note"), value: "", variant: oneOf("pill", "line", "boxed"), label: "Sections" },
    render: (c) => { const t = tabs(c); const on = indexOf(t, c.p.value); if (!t.length) return quiet("No tabs yet.");
      return html`<div class="lr-tabs-bar lr-edge" data-kind="${c.p.variant}"><div class="lr-tabs-list" role="tablist" aria-label="${c.p.label}"><i class="lr-nv-glide"></i>${t.map((x, i) => html`<button type="button" class="lr-tabs-tab" role="tab" id="${c.id(`t${i}`)}" data-i="${i}" data-feel="select" aria-selected="${String(i === on)}" tabindex="${i === on ? 0 : -1}">${x.icon && icon(x.icon)}<span>${x.label}</span>${count(x.note)}</button>`)}</div></div>${c.slot("", `lr-tabs-body${c.p.variant === "boxed" ? " lr-surface" : ""}`)}`; },
    setup: (c) => { const bar = () => c.$(":scope > .lr-tabs-bar"); if (!bar()) return; c.state.glide = glide(c, () => bar().firstElementChild, "[aria-selected=true]"); c.state.edge = edges(c, bar); c.cleanup(roving(bar(), ".lr-tabs-tab", { axis: "x", onMove: (t) => t.click() })); showTab(c); c.state.i = indexOf(tabs(c), c.p.value); },
    on: { "click .lr-tabs-tab": (e, t, c) => { const i = +t.dataset.i; if (mine(c, t) && i !== indexOf(tabs(c), c.p.value)) go(c, tabs(c)[i].label, { index: i }); } },
    update: (c) => { const i = indexOf(tabs(c), c.p.value); showTab(c, Math.sign(i - c.state.i)); c.state.i = i; c.state.glide?.(); c.state.edge?.(c.$(":scope > .lr-tabs-bar [aria-selected=true]")); },
  });

  /* breadcrumbs fold their middle into a menu when they run out of room */
  define("breadcrumbs", {
    props: { items: list("label", "do", "icon") },
    render: (c) => { const t = tree(c.p.items); if (!t.length) return quiet("You are here."); const cut = Math.min(c.state.cut || 0, Math.max(0, t.length - 2)); const body = (x) => html`${x.icon && icon(x.icon)}<span>${x.label}</span>`;
      return html`<nav aria-label="Breadcrumb"><ol role="list">${t.map((x, i) => (i && i <= cut ? i === 1 && html`<li data-key="more">${ibtn("ellipsis", "Show hidden pages", { size: "sm", cls: "lr-crumb-more", popup: "menu" })}${menu(tree(c.p.items.slice(1, cut + 1)), "Hidden pages", c.id("menu"))}</li>` : html`<li data-key="${i}">${i === t.length - 1 ? html`<span class="lr-crumb" aria-current="page">${body(x)}</span>` : html`<a class="lr-crumb" href="${x.href || "#"}">${body(x)}</a>`}</li>`))}</ol></nav>`; },
    setup: (c) => {
      let wide = []; const set = (cut) => { if (cut !== (c.state.cut || 0)) { c.state.cut = cut; c.refresh(); } };
      const fit = () => { const w = c.el.clientWidth; if (!wide.length) return; let sum = wide.reduce((a, b) => a + b, 0); let cut = 0; if (sum > w) sum += 56 * unit(); while (sum > w && cut < wide.length - 2) sum -= wide[++cut]; set(cut); };
      c.state.measure = () => { set(0); wide = c.$$("ol > li").map((li) => [...li.firstElementChild.children].reduce((s, x) => s + Math.max(x.scrollWidth || x.clientWidth, x.getBoundingClientRect().width), 0) + 34 * unit()); fit(); };
      document.fonts.ready.then(() => { if (!c.el.isConnected) return; c.state.measure(); c.cleanup(onSize(c.el, fit)); });
      opener(c, ".lr-crumb-more", () => c.$(".lr-nv-menu"), (t, first) => openMenu(c.$(".lr-nv-menu"), t, { first }));
    },
    update: (c, ch) => { if (ch.has("items")) c.state.measure(); },
  });

  /* pager: always seven slots, so nothing under the pointer moves */
  const pages = (c) => Math.max(1, Math.ceil(c.p.pages || c.p.total / (c.p.per || 10) || 1));
  const slots = (v, n) => (n <= 7 ? Array.from({ length: n }, (_, i) => i + 1) : v < 5 ? [1, 2, 3, 4, 5, ">", n] : v > n - 4 ? [1, "<", n - 4, n - 3, n - 2, n - 1, n] : [1, "<", v - 1, v, v + 1, ">", n]);
  const turn = (c, v) => { v = clamp(v, 1, pages(c)); if (v === c.p.value) return; go(c, v); c.refresh(); };
  define("pager", {
    props: { value: 1, pages: 0, total: 0, per: 10 },
    render: (c) => { const n = pages(c); const v = clamp(c.p.value, 1, n);
      return html`<nav class="lr-pager" aria-label="Pages">${ibtn("arrow-left", "Previous page", { act: "prev", disabled: v === 1, cls: "lr-flip" })}<div class="lr-pager-nums"><i class="lr-nv-glide"></i>${slots(v, n).map((s, i) => { const jump = typeof s === "string"; return html`<button type="button" class="lr-pager-n" data-key="${jump ? `g${i}` : s}" data-to="${jump ? v + (s === ">" ? 5 : -5) : s}" aria-label="${jump ? `${s === ">" ? "Forward" : "Back"} five pages` : `Page ${s}`}"${s === v ? raw(' aria-current="page"') : ""}>${jump ? html`${icon("ellipsis")}<i class="lr-flip">${icon(s === ">" ? "chevrons-right" : "chevrons-left")}</i>` : num(s)}</button>`; })}</div><p class="lr-pager-now"><strong>${num(v)}</strong> <em>of ${num(n)}</em></p>${ibtn("arrow-right", "Next page", { act: "next", disabled: v === n, cls: "lr-flip" })}</nav>${c.p.total > 0 && html`<p class="lr-meta lr-tab">${num((v - 1) * c.p.per + 1)} to ${num(Math.min(c.p.total, v * c.p.per))} of ${num(c.p.total)}</p>`}`; },
    setup: (c) => { c.state.glide = glide(c, () => c.$(".lr-pager-nums"), "[aria-current]"); },
    on: { "click [data-to]": (e, t, c) => { turn(c, +t.dataset.to); c.$("[aria-current]").focus({ preventScroll: true }); }, "click [data-act=prev]": (e, t, c) => turn(c, c.p.value - 1), "click [data-act=next]": (e, t, c) => turn(c, c.p.value + 1),
      "keydown .lr-pager-n": (e, t, c) => { const d = { ArrowRight: 1, ArrowLeft: -1 }[e.key]; if (!d) return; e.preventDefault(); turn(c, c.p.value + d * (rtl(c.el) ? -1 : 1)); c.$("[aria-current]").focus({ preventScroll: true }); feel("select"); } },
    update: (c) => c.state.glide?.(),
  });

  define("steps", {
    props: { items: list("label", "text"), value: 1, label: "Progress" },
    render: (c) => { const t = c.p.items.length ? c.p.items : ["First", "Then", "Done"].map((label) => ({ label })); const v = clamp(c.p.value, 1, t.length + 1);
      return html`<ol role="list" aria-label="${c.p.label}" style="--n:${t.length}">${t.map((x, i) => { const st = i + 1 < v ? "done" : i + 1 === v ? "now" : "next"; const tag = raw(st === "done" ? "button" : "div"); return html`<li data-state="${st}"><${tag} class="lr-nv-step"${attrs({ type: st === "done" && "button", "data-to": st === "done" && i + 1, "aria-current": st === "now" && "step" })}><span class="lr-step-n" aria-hidden="true">${st === "done" ? icon("check") : i + 1}</span><span class="lr-step-text"><span class="lr-title" size="sm">${x.label}</span>${x.text && html`<span class="lr-sub">${x.text}</span>`}${st === "done" && raw('<span class="lr-sr">, done</span>')}</span></${tag}></li>`; })}</ol>${v <= t.length && html`<p class="lr-steps-now lr-title" size="sm" aria-hidden="true">${t[v - 1].label} <em>${v} of ${t.length}</em></p>`}`; },
    on: { "click [data-to]": (e, t, c) => go(c, +t.dataset.to) },
    methods: { next: (c) => go(c, Math.min(c.p.value + 1, c.p.items.length + 1)), prev: (c) => go(c, Math.max(1, c.p.value - 1)) },
  });

  define("accordion", {
    props: { items: list("title", "text"), multiple: false, open: 0 },
    render: (c) => html`${c.p.items.map((x, i) => html`<details${i + 1 === c.p.open ? raw(" open") : ""}><summary><span>${aside(x.title)}</span></summary><div><p>${x.text}</p></div></details>`)}${c.slot("", "lr-acc-slot")}${!c.p.items.length && !c.has() && quiet("No questions. That was easy.")}`,
    setup: (c) => {
      c.$$("details").filter((d) => d.closest("lr-accordion") === c.el).forEach((d, i) => {
        d.classList.add("lr-acc"); if (!c.p.multiple) d.name = c.id("one"); const s = d.querySelector("summary"); if (!s) return;
        if (!s.querySelector(".lr-acc-plus")) { if (s.firstElementChild?.localName !== "span") { const w = document.createElement("span"); w.append(...s.childNodes); s.append(w); } s.append(Object.assign(document.createElement("i"), { className: "lr-acc-plus" })); }
        if (c.has()) { const b = document.createElement("div"); b.append(...[...d.childNodes].filter((x) => x !== s)); d.append(b); }
        c.on(d, "toggle", () => c.emit("change", { index: i, open: d.open }));
      });
      c.on(c.el, "keydown", (e) => { const all = c.$$("summary"); const i = all.indexOf(e.target); const d = { ArrowDown: 1, ArrowUp: -1 }[e.key]; if (i < 0 || !d) return; e.preventDefault(); all[(i + d + all.length) % all.length].focus(); });
    },
  });

  /* toc reads the page, then follows the heading you are on */
  define("toc", {
    props: { for: "main", title: "On this page", depth: 3 },
    render: (c) => html`<nav aria-label="${c.p.title}"><p class="lr-kicker">${c.p.title}</p>${c.state.found?.length ? html`<div class="lr-toc"><i class="lr-nv-glide"></i>${c.state.found.map((x) => html`<a href="#${x.id}"${x.deep ? raw(" data-deep") : ""}>${x.label}</a>`)}</div>` : quiet("Nothing to skip to.")}</nav>`,
    setup: (c) => {
      let heads = []; let box = null; let raf = 0; let on = -1;
      const spy = () => { raf = 0; if (!heads.length) return; const sc = box || document.scrollingElement; const r = box ? box.getBoundingClientRect() : { top: 0, height: innerHeight }; const line = r.top + Math.min(120 * unit(), r.height * .3); const end = sc.scrollTop > 4 && sc.scrollTop + sc.clientHeight >= sc.scrollHeight - 4; const i = end ? heads.length - 1 : Math.max(0, heads.findLastIndex((h) => h.getBoundingClientRect().top <= line)); if (i === on) return; const first = on < 0; on = i; c.$$(".lr-toc a").forEach((a, n) => (n === i ? a.setAttribute("aria-current", "true") : a.removeAttribute("aria-current"))); c.state.glide(!first); };
      const find = () => { const root = document.querySelector(c.p.for); heads = root ? [...root.querySelectorAll("h1,h2,h3,h4")].filter((h) => +h.localName[1] <= c.p.depth && !h.closest("dialog,[popover],nav") && h.textContent.trim()) : []; const top = Math.min(...heads.map((h) => +h.localName[1])); c.state.found = heads.map((h) => { h.id ||= slug(h.textContent) || c.id("h"); return { label: h.textContent.trim(), id: h.id, deep: +h.localName[1] > top }; }); c.refresh(); box = heads[0]?.parentElement; while (box && !/auto|scroll/.test(getComputedStyle(box).overflowY)) box = box.parentElement; if (box === document.body || box === document.documentElement) box = null; on = -1; spy(); };
      c.state.glide = glide(c, () => c.$(".lr-toc"), "[aria-current]"); find(); c.on(document, "lr:ready", find); c.on(document, "scroll", () => { raf ||= requestAnimationFrame(spy); }, { capture: true, passive: true }); c.state.box = () => box;
    },
    on: { "click .lr-toc a": (e, t, c) => { const h = document.getElementById(decodeURIComponent(t.hash.slice(1))); if (!h) return; e.preventDefault(); const b = c.state.box(); const behavior = still() ? "auto" : "smooth"; if (b) b.scrollTo({ top: b.scrollTop + h.getBoundingClientRect().top - b.getBoundingClientRect().top - 16 * unit(), behavior }); else { h.scrollIntoView({ behavior }); history.replaceState(null, "", t.hash); } h.tabIndex = -1; h.focus({ preventScroll: true }); } },
  });

  /* ── app chrome ───────────────────────────────────────────────────── */
  const sideNav = (c, t, all) => { const on = all[indexOf(all, c.p.value)]; const link = (x, kid) => { const kids = x.kids.length > 0; const open = kids && !c.p.rail && (c.state.open?.[x.path] ?? x.kids.includes(on)); const tag = raw(x.href && !kids ? "a" : "button");
    return html`<${tag}${attrs({ class: "lr-side-item", type: (kids || !x.href) && "button", href: !kids && x.href, do: x.do, "data-path": x.path, "aria-current": (x === on || (c.p.rail && x.kids.includes(on))) && "page", "aria-label": c.p.rail && x.label, "aria-expanded": kids && String(open), disabled: x.disabled && !x.href })}>${!kid && icon(x.icon || "circle")}<span class="lr-ellip">${x.label}</span>${kids ? html`<i class="lr-side-turn">${icon("chevron-down")}</i>` : count(x.note, x.tone)}</${tag}>${open && html`<div class="lr-side-kids">${x.kids.map((k) => link(k, true))}</div>`}`; };
    return html`<nav class="lr-side-nav" aria-label="${c.p.brand || "App"}"><i class="lr-nv-glide"></i>${t.length ? t.map((x) => (x.kind === "head" ? html`<p class="lr-meta lr-side-head"><span>${x.label}</span></p>` : x.kind ? raw("<hr>") : link(x))) : quiet("Nowhere to go yet.")}</nav>`; };
  define("sidebar", {
    props: { brand: "", items: items(), value: "", user: "", rail: false }, reflect: ["rail"],
    render: (c) => { const t = tree(c.p.items); const all = flat(t).filter((x) => !x.kind && !x.kids.length); const narrow = c.state.narrow; const brand = c.p.brand || "Your app";
      const body = html`<div class="lr-side-top"><span class="lr-title lr-ellip">${brand}</span>${narrow ? ibtn("x", "Close menu", { act: "shut" }) : ibtn("panel-left", c.p.rail ? "Expand sidebar" : "Collapse sidebar", { act: "rail", cls: "lr-flip" })}</div>${sideNav(c, t, all)}${c.slot("footer", "lr-side-foot")}${c.p.user && html`<div class="lr-side-user">${avatar(c.p.user, { deco: true, size: "sm" })}<span class="lr-label lr-ellip">${c.p.user}</span></div>`}`;
      return html`${narrow ? html`<header class="lr-side-bar">${ibtn("menu", "Open menu", { act: "open" })}<span class="lr-title" size="sm">${all[indexOf(all, c.p.value)]?.label || brand}</span></header><dialog class="lr-nv-pane lr-side" data-key="sheet" aria-label="${brand}">${body}</dialog>` : html`<aside class="lr-side lr-surface" data-key="aside" aria-label="${brand}">${body}</aside>`}${c.slot("", "lr-side-main")}`; },
    setup: (c) => { const fit = (w) => { const n = c.has() && w < 620 * unit(); if (n !== Boolean(c.state.narrow)) { c.state.narrow = n; c.refresh(); } }; c.state.glide = glide(c, () => c.$(".lr-side-nav"), "[aria-current]"); c.cleanup(onSize(c.el, fit)); fit(c.el.clientWidth); tip(c, ".lr-side-item", (el) => c.p.rail && !c.state.narrow && html`${at(tree(c.p.items), el.dataset.path).label}`, { side: "right" }); },
    on: {
      "click [data-act=rail]": (e, t, c) => { c.set({ rail: !c.p.rail }); c.emit("rail", { rail: c.p.rail }); },
      "click [data-act=open]": (e, t, c) => { openModal(c.$("dialog"), { kind: rtl(c.el) ? "right" : "left" }); c.state.glide(); },
      "click [data-act=shut]": (e, t, c) => c.$("dialog").__close(),
      "click .lr-side-item": (e, t, c) => { if (!mine(c, t)) return; const x = at(tree(c.p.items), t.dataset.path); if (!x.kids.length) { go(c, x.label); c.$("dialog")?.__close?.(); return; } (c.state.open ||= {})[x.path] = c.p.rail || t.ariaExpanded !== "true"; c.set({ rail: false }); c.refresh(); const box = t.nextElementSibling; if (box?.matches(".lr-side-kids")) stagger(box.children, "drop", { step: 25, ms: 260 }); },
    },
    update: (c) => c.state.glide?.(),
  });

  define("navbar", {
    props: { brand: "", icon: "", items: items(), value: "", action: list("label", "do"), sticky: false },
    render: (c) => { const t = tree(c.p.items); const on = c.p.value === "" ? null : t[indexOf(t, c.p.value)]; const a = act(c.p.action[0]); const thin = c.state.thin;
      return html`<div class="lr-navbar"${thin ? raw(" data-thin") : ""}><a class="lr-navbar-brand lr-title" size="sm" href="/">${c.p.icon && icon(c.p.icon)}<span>${c.p.brand || "Your site"}</span></a>${t.length > 0 && !thin && html`<nav class="lr-navbar-links" aria-label="Main"><i class="lr-nv-glide"></i>${t.map((x) => (x.kids.length ? html`<button type="button" class="lr-navbar-link" data-drop="${x.path}" aria-haspopup="menu" aria-expanded="false">${x.label}${icon("chevron-down")}</button>` : html`<a class="lr-navbar-link" href="${x.href || "#"}"${x === on ? raw(' aria-current="page"') : ""}>${x.label}</a>`))}</nav>`}<div class="lr-navbar-end">${c.slot("actions", "lr-cluster")}${a && btn({ label: a.label, href: a.href, do: a.do, tone: "ink", size: "sm" })}${thin && ibtn("menu", "Menu", { cls: "lr-navbar-more", popup: "menu", size: "sm" })}</div></div>${thin ? menu(t, "Main", c.id("all"), "lr-menu-big") : t.filter((x) => x.kids.length).map((x) => menu(x.kids, x.label, c.id(`m${x.path}`)))}`; },
    setup: (c) => {
      const bar = c.$(".lr-navbar"); const by = (t) => c.$(t.dataset.drop ? `#${c.id(`m${t.dataset.drop}`)}` : ".lr-menu-big"); c.cleanup(glass(bar)); c.state.glide = glide(c, () => c.$(".lr-navbar-links"), "[aria-current]");
      let need = 0; const fit = () => { if (!c.state.thin) need = [...bar.children].reduce((s, x) => s + x.scrollWidth, 0) + 64 * unit(); const thin = c.p.items.length > 0 && need > bar.clientWidth; if (thin !== Boolean(c.state.thin)) { c.state.thin = thin; c.refresh(); c.state.glide(false); } }; document.fonts.ready.then(() => { c.cleanup(onSize(c.el, fit)); fit(); });
      c.on(c.el, "pointerover", (e) => { const l = e.target.closest?.(".lr-navbar-link"); if (l) c.state.glide(l); }); c.on(bar, "pointerleave", () => c.state.glide());
      let last = null; c.on(c.el, "pointerdown", (e) => { last = e.target.closest("[data-drop],.lr-navbar-more") || last; }, true); c.on(c.el, "focusin", (e) => { last = e.target.closest("[data-drop],.lr-navbar-more") || last; });
      opener(c, "[data-drop],.lr-navbar-more", () => last && by(last), (t, first) => openMenu(by(t), t, { first, gap: 12, align: t.dataset.drop ? "start" : "end" }));
    },
    update: (c) => c.state.glide?.(),
  });

  const TABBAR = ["Home||house", "Search||search", "You||circle-user"].map((s) => { const [label, , ic] = s.split("|"); return { label, icon: ic, note: "", tone: "", do: "" }; });
  define("tabbar", {
    props: { items: items(), value: "", action: list("label", "icon", "do"), fixed: false, sticky: false },
    render: (c) => { const t = tree(c.p.items.length ? c.p.items : TABBAR); const on = indexOf(t, c.p.value); const a = c.p.action[0]; const mid = a ? Math.ceil(t.length / 2) : t.length;
      const one = (x, i) => { const tag = raw(x.href ? "a" : "button"); return html`<${tag}${attrs({ class: "lr-tabbar-item", href: x.href, type: !x.href && "button", do: x.do, "data-label": x.label, "data-feel": "select", "aria-current": i === on && "page" })}><span class="lr-tabbar-icon">${icon(x.icon || "circle")}${count(x.note, "bad")}</span><span class="lr-ellip">${x.label}</span></${tag}>`; };
      return html`<nav class="lr-tabbar" aria-label="Main"><i class="lr-nv-glide"></i>${t.slice(0, mid).map(one)}${a && btn({ icon: a.icon || "plus", aria: a.label || "Add", tone: "accent", size: "lg", do: a.do, act: "act", cls: "lr-tabbar-act" })}${t.slice(mid).map((x, i) => one(x, i + mid))}</nav>`; },
    setup: (c) => { c.cleanup(glass(c.$(".lr-tabbar"))); c.state.glide = glide(c, () => c.$(".lr-tabbar"), "[aria-current]"); },
    on: { "click .lr-tabbar-item": (e, t, c) => { animate(t.querySelector(".lr-i"), [{ transform: "none" }, { transform: "translateY(-.4rem) scale(1.12)" }, { transform: "translateY(.06rem) scale(.94)" }, { transform: "none" }]); if (!t.hasAttribute("aria-current")) go(c, t.dataset.label); }, "click [data-act=act]": (e, t, c) => c.emit("action") },
    update: (c) => c.state.glide?.(),
  });

  /* ── things that open ─────────────────────────────────────────────── */
  const OPEN = ".lr-open,.lr-open-slot";
  const face = (c, o) => (c.has("trigger") ? c.slot("trigger", "lr-open-slot") : c.p.label || c.p.icon || o.label ? btn({ label: c.p.label || (c.p.icon ? "" : o.label), icon: c.p.icon, aria: !c.p.label && c.p.icon ? o.label || "Open" : null, trail: o.trail, tone: c.p.tone, popup: o.popup, cls: "lr-open" }) : "");
  const NONE = [{ label: "~ Nothing to do" }];
  const picked = (c, more) => (path) => { const i = at(c.state.tree, path); if (i.check) { toggle(c.state.tree, path); c.refresh(); } c.emit("pick", { label: i.label, checked: i.check ? i.on : undefined, item: i, ...more }); };
  const ownMenu = (c) => menu(c.state.tree ||= tree(c.p.items.length ? c.p.items : NONE), c.p.label, c.id("menu"));
  const remenu = (c, ch) => { if (ch.has("items")) { c.state.tree = null; c.refresh(); } };

  define("menu", {
    inline: true, props: { label: "", icon: "", tone: "", items: items(), hotkeys: false },
    render: (c) => html`${face(c, { label: "Menu", trail: c.p.label && "chevron-down", popup: "menu" })}${ownMenu(c)}`,
    setup: (c) => { opener(c, OPEN, () => c.$(".lr-nv-menu"), (t, first) => c.el.show(t, first)); if (c.p.hotkeys) for (const x of flat(c.state.tree)) if (x.note) c.cleanup(shortcut(x.note, () => c.$(`[data-path="${x.path}"]`).click())); },
    update: remenu,
    methods: { show: (c, t, first) => openMenu(c.$(".lr-nv-menu"), t || c.$(OPEN), { first, pick: picked(c) }), hide: (c) => closePanel(c.$(".lr-nv-menu")) },
  });

  define("context-menu", {
    props: { label: "Actions", items: items() },
    render: (c) => html`${c.slot("", "lr-ctx")}${ownMenu(c)}`,
    setup: (c) => {
      const panel = () => c.$(":scope > .lr-nv-menu"); let drop = null;
      const open = (e, first) => { drop?.(false); const t = e.target; const r = t.getBoundingClientRect(); const back = document.activeElement; const out = (ev) => { if (!panel().contains(ev.target)) drop?.(false); };
        drop = openMenu(panel(), e.clientX || e.clientY ? { x: e.clientX, y: e.clientY } : { x: r.left + r.width / 4, y: r.top + r.height / 4 }, { manual: true, gap: 2, first, pick: picked(c, { target: t }), onClose: () => { removeEventListener("pointerdown", out, true); removeEventListener("scroll", out, true); drop = null; if (back?.isConnected) back.focus({ preventScroll: true }); } });
        addEventListener("pointerdown", out, true); addEventListener("scroll", out, { capture: true, passive: true }); };
      c.on(c.el, "contextmenu", (e) => { e.preventDefault(); if (!panel().contains(e.target) && !(e.pointerType === "touch" && drop)) open(e, e.button !== 2); });
      hold(c, (e) => { if (!panel().contains(e.target) && !drop) open(e); }); c.cleanup(() => drop?.(false));
    },
    update: remenu,
  });

  const top = (c, title, x) => html`<header class="lr-pane-top"><h2 class="lr-title" id="${c.id("h")}">${aside(title)}</h2>${x && ibtn("x", "Close", { act: "hide" })}</header>`;
  const dlg = (c) => c.$(":scope > dialog");
  const pane = (c) => { c.on(c.el, "click", (e) => { const t = e.target.closest(`${OPEN},[data-act=hide]`); if (!t || !mine(c, t)) return; if (t.dataset.act) c.el.hide(); else c.el.show(); }); return () => { if (dlg(c)?.open) dlg(c).close(); }; };
  const hide = (c) => dlg(c).__close?.();

  define("dialog", {
    props: { trigger: "", title: "", text: "", confirm: "", cancel: "", tone: "", require: "", keep: false },
    render: (c) => { const p = c.p; const ask = p.confirm || p.cancel || !c.has(); const title = p.title || (c.has() ? "" : "Are you sure?");
      return html`${c.has("trigger") ? c.slot("trigger", "lr-open-slot") : p.trigger && btn({ label: p.trigger, popup: "dialog", cls: "lr-open" })}<dialog class="lr-nv-pane"${attrs({ "aria-labelledby": title && c.id("h"), "aria-label": !title && "Dialog", "aria-describedby": p.text && c.id("d") })}><form class="lr-pane-in">${(title || !ask) && top(c, title, !ask)}<div class="lr-pane-body">${p.text && html`<p class="lr-dlg-text" id="${c.id("d")}">${p.text}</p>`}${c.slot("")}${p.require && html`<div class="lr-field"><label class="lr-label" for="${c.id("r")}"><span>Type <span class="lr-mono">${p.require}</span> to continue</span></label><span class="lr-control"><input id="${c.id("r")}" autocomplete="off" autocapitalize="off" spellcheck="false" autofocus></span></div>`}</div>${ask && html`<footer class="lr-pane-foot">${btn({ label: p.cancel || "Cancel", act: "hide", variant: "ghost" })}${btn({ label: p.confirm || "Yes", type: "submit", tone: p.tone || "ink", disabled: Boolean(p.require) })}</footer>`}</form></dialog>`; },
    setup: (c) => {
      c.on(c.el, "submit", (e) => { const f = dlg(c).firstElementChild; if (e.target !== f) return; e.preventDefault(); if (!c.emit("confirm", Object.fromEntries(new FormData(f)))) return; c.state.ok = true; hide(c); });
      c.on(c.el, "input", (e) => { if (e.target.id !== c.id("r")) return; const b = c.$(".lr-pane-foot [type=submit]"); const ok = e.target.value.trim() === c.p.require; if (ok && b.disabled) { feel("success"); animate(b, "bump", { ms: 260 }); } b.disabled = !ok; }); return pane(c); },
    methods: {
      show(c) { const d = dlg(c); c.state.ok = false; if (c.p.require) { document.getElementById(c.id("r")).value = ""; c.$(".lr-pane-foot [type=submit]").disabled = true; }
        openModal(d, { dismiss: !c.p.keep, onClose: () => { const f = Object.fromEntries(new FormData(d.firstElementChild)); const out = c.state.ok && (Object.keys(f).length ? f : true); c.emit("close", { confirmed: Boolean(out) }, { bubbles: false }); c.state.done?.(out); c.state.done = null; } }); return c.el; },
      hide,
      ask(c) { const loose = !c.el.isConnected; if (loose) document.body.append(c.el); c.el.show(); return new Promise((ok) => { c.state.done = (v) => { ok(v); if (loose) c.el.remove(); }; }); },
    },
  });

  /* sheet: the top edge drags. Snap points are percentages of the screen */
  const settle = (c, i, from) => { const d = dlg(c); const h = d.offsetHeight; const y = Math.max(0, h - innerHeight * c.p.snaps[i] / 100); c.state.at = i; d.style.transform = y > 1 ? `translateY(${y}px)` : ""; d.style.setProperty("--hide", `${y}px`); animate(d, [{ transform: from }, { transform: `translateY(${y}px)` }], { bounce: .12, ms: 440 }); };
  define("sheet", {
    props: { label: "", icon: "", tone: "", title: "", side: oneOf("bottom", "right", "left"), snaps: nums() },
    render: (c) => { const n = c.p.snaps.length; const grip = raw(n > 1 ? "button" : "span"); return html`${face(c, { popup: "dialog" })}<dialog class="lr-nv-pane lr-sheet"${attrs({ style: n && c.p.side === "bottom" && `--tall:${Math.max(...c.p.snaps)}`, "aria-labelledby": c.id("h") })}><div class="lr-pane-in"><div class="lr-sheet-top">${c.p.side === "bottom" && html`<${grip} class="lr-sheet-grip lr-hit"${attrs({ type: n > 1 && "button", "aria-label": n > 1 && "Resize", "data-act": n > 1 && "snap" })}></${grip}>`}${top(c, c.p.title || c.p.label || "Panel", true)}</div><div class="lr-pane-body">${c.slot("")}${!c.has() && quiet("Nothing in here yet.")}</div></div></dialog>`; },
    setup: (c) => {
      const d = dlg(c); const down = c.p.side === "bottom"; const sign = c.p.side === "left" ? -1 : 1; const snaps = () => (down ? c.p.snaps : []); const now = () => getComputedStyle(d).transform; let y0 = 0;
      const snap = (n) => { if (n < 0) c.el.hide(); else if (n < snaps().length) { settle(c, n, now()); feel("select"); } };
      c.on(c.el, "click", (e) => { if (e.target.closest("[data-act=snap]")) snap((c.state.at + 1) % snaps().length); });
      c.on(c.el, "keydown", (e) => { const k = e.target.closest("[data-act=snap]") && { ArrowUp: 1, ArrowDown: -1 }[e.key]; if (k) { e.preventDefault(); snap(c.state.at + k); } });
      c.cleanup(drag(c.$(".lr-sheet-top"), {
        start: (e) => { if (e.target.closest("[data-act=hide]")) return false; y0 = down ? new DOMMatrix(now()).f : 0; },
        move: ({ dx, dy }) => { d.getAnimations().forEach((a) => a.cancel()); let k = down ? y0 + dy : dx * sign; if (k < 0) k = -Math.sqrt(-k) * 1.6; d.style.transform = down ? `translateY(${k}px)` : `translateX(${k * sign}px)`; },
        end: ({ dx, dy, vx, vy }) => {
          const size = down ? d.offsetHeight : d.offsetWidth; const from = d.style.transform; const land = (down ? y0 + dy + vy * 180 : (dx + vx * 180) * sign); const ys = snaps().map((s) => size - innerHeight * s / 100);
          if (land > (ys.length ? ys[0] + (size - ys[0]) / 2 : size * .4)) return c.el.hide(); feel("drop");
          if (ys.length) return settle(c, ys.reduce((b, y, n) => (Math.abs(y - land) < Math.abs(ys[b] - land) ? n : b), 0), from); d.style.transform = ""; animate(d, [{ transform: from }, { transform: "none" }], { bounce: .2 }); },
      }, down ? {} : { axis: "x" })); return pane(c); },
    methods: { show(c) { const d = dlg(c); openModal(d, { kind: c.p.side === "bottom" ? "sheet" : c.p.side, onClose: () => c.emit("close", null, { bubbles: false }) }); if (c.p.snaps.length && c.p.side === "bottom") { d.getAnimations().forEach((a) => a.cancel()); settle(c, 0, "translateY(100%)"); } return c.el; }, hide },
  });

  define("popover", {
    inline: true, props: { label: "", icon: "", tone: "", title: "", side: oneOf("bottom", "top", "left", "right"), align: oneOf("start", "center", "end") },
    render: (c) => html`${face(c, { label: "More", popup: "dialog" })}<div class="lr-nv-pop lr-popover" popover="manual" role="dialog" aria-label="${c.p.title.replace(/\*/g, "") || c.p.label || "More"}"><div class="lr-pop-in">${c.p.title && html`<h2 class="lr-title" size="sm">${aside(c.p.title)}</h2>`}${c.slot("")}${!c.has() && quiet("Nothing in here yet.")}</div></div>`,
    setup: (c) => opener(c, OPEN, () => c.$(":scope > .lr-nv-pop"), (t) => c.el.show(t)),
    methods: { show: (c, t) => { openPanel(c.$(":scope > .lr-nv-pop"), t?.nodeType ? t : c.$(OPEN), { side: c.p.side, align: c.p.align, onClose: () => c.emit("close", null, { bubbles: false }) }); return c.el; }, hide: (c) => closePanel(c.$(":scope > .lr-nv-pop")) },
  });

  define("tooltip", {
    inline: true, props: { text: "", keys: "", side: oneOf("top", "bottom", "left", "right") },
    setup: (c) => { tip(c, "", () => (c.p.text || c.p.keys) && html`<span>${c.p.text}</span>${c.p.keys && html`<span class="lr-hint-keys">${keyLabel(c.p.keys).map((k) => html`<kbd>${k}</kbd>`)}</span>`}`, { side: c.p.side }); },
  });

  /* command: one box that searches everything, nested pages included */
  const spell = (q, s) => { const i = s.toLowerCase().indexOf(q.toLowerCase()); if (!q) return s; if (i >= 0) return html`${s.slice(0, i)}<mark>${s.slice(i, i + q.length)}</mark>${s.slice(i + q.length)}`; let p = 0; return [...s].map((ch) => (p < q.length && ch.toLowerCase() === q[p].toLowerCase() ? (p++, html`<mark>${ch}</mark>`) : ch)); };
  const RECENT = "save:lr-recent";
  const results = (c, t, page, q) => {
    const here = page ? page.kids : t;
    if (q) { const walk = (xs, from) => xs.flatMap((x) => (x.kind || x.disabled ? [] : [{ x, from, s: match(q, x.label) || match(q, `${from} ${x.label}`) / 2 }, ...walk(x.kids, x.label)])); return [{ items: walk(here, "").filter((r) => r.s).sort((a, b) => b.s - a.s).slice(0, 30) }]; }
    const all = flat(t); const recent = page ? [] : (store.get(RECENT) || []).map((l) => all.find((x) => x.label === l)).filter(Boolean).slice(0, 3);
    const out = [{ label: "Recent", items: recent.map((x) => ({ x })) }, { items: [] }]; for (const x of here) if (x.kind === "head") out.push({ label: x.label, items: [] }); else if (!x.kind) out.at(-1).items.push({ x }); return out; };
  const palette = (c) => { const t = tree(c.p.items); const page = c.state.page && at(t, c.state.page); const q = (c.state.q || "").trim(); const gs = results(c, t, page, q).filter((g) => g.items.length);
    return html`<div class="lr-cmd"><div class="lr-cmd-top">${page ? ibtn("arrow-left", `Back from ${page.label}`, { act: "up", size: "sm", cls: "lr-flip" }) : icon("search")}<input type="text" role="combobox" aria-expanded="true" aria-controls="${c.id("list")}" aria-autocomplete="list" aria-label="${c.p.label}" placeholder="${page ? page.label : c.p.label}" autocomplete="off" spellcheck="false"${c.p.inline ? "" : raw(" autofocus")}></div><div class="lr-cmd-list" role="listbox" id="${c.id("list")}" aria-label="Results" tabindex="-1">${gs.map((g, n) => html`<div role="group" aria-label="${g.label || "Results"}">${g.label && html`<p class="lr-meta lr-menu-head" role="presentation">${g.label}</p>`}${g.items.map(({ x, from }) => { const tag = raw(x.href ? "a" : "button"); return html`<${tag}${attrs({ class: "lr-option", role: "option", tabindex: "-1", href: x.href, type: !x.href && "button", do: !x.disabled && x.do, "data-key": `${n}-${x.path}`, "data-path": x.path, "aria-selected": "false", "aria-disabled": x.disabled && "true" })}>${x.icon && icon(x.icon)}<span>${spell(q, x.label)}${from && html` <span class="lr-meta">in ${from}</span>`}</span>${x.kids.length ? html`<i class="lr-flip">${icon("chevron-right")}</i>` : x.note && html`<span class="lr-meta">${keyLabel(x.note).join(" ")}</span>`}</${tag}>`; })}</div>`)}${!gs.length && html`<p class="lr-title lr-cmd-none" size="sm" role="option" aria-disabled="true" aria-selected="false">${q ? html`No “${q}” <em>around here.</em>` : "Nothing to run yet."}</p>`}</div></div>`; };
  define("command", {
    props: { label: "Search or jump to", items: items(), hotkey: "mod+k", inline: false },
    render: (c) => (c.p.inline ? html`<div class="lr-surface lr-cmd-box">${palette(c)}</div>` : html`<button type="button" class="lr-control lr-cmd-open" aria-haspopup="dialog">${icon("search")}<span class="lr-ellip">${c.p.label}</span>${c.p.hotkey && html`<span class="lr-meta">${keyLabel(c.p.hotkey).join(" ")}</span>`}</button><dialog class="lr-nv-pane lr-cmd-pane" aria-label="${c.p.label}">${palette(c)}</dialog>`),
    setup: (c) => {
      const input = c.$("input"); const box = c.$(".lr-cmd-list"); const first = () => { pk.active(c.$(".lr-cmd-list .lr-option:not([aria-disabled=true])"), false); box.scrollTop = 0; };
      const page = c.state.turn = (p, slide = true) => { c.state.page = p; c.state.q = input.value = ""; c.refresh(); first(); if (slide) { animate(box, [{ opacity: 0, transform: `translateX(${p ? 1.2 : -1.2}rem)` }, { opacity: 1, transform: "none" }], { bounce: .1, ms: 280 }); input.focus(); } };
      const pk = picker(input, box, { pick: (el, e) => { if (e.type === "keydown") return el.click(); const x = at(tree(c.p.items), el.dataset.path); if (x.kids.length) return page(x.path); store.set(RECENT, [x.label, ...(store.get(RECENT) || []).filter((l) => l !== x.label)].slice(0, 5)); c.emit("pick", { label: x.label, item: x }); c.el.hide(); } }); c.cleanup(pk.stop);
      c.on(input, "input", (e) => { e.stopPropagation(); c.state.q = input.value; c.refresh(); first(); const n = c.$$(".lr-option").length; announce(n === 1 ? "1 result" : `${n} results`); });
      c.on(input, "change", (e) => e.stopPropagation());
      c.on(input, "keydown", (e) => { if (e.key === "Backspace" && !input.value && c.state.page) { e.preventDefault(); page(null); } });
      c.on(c.el, "click", (e) => { if (e.target.closest(".lr-cmd-open")) c.el.show(); if (e.target.closest("[data-act=up]")) page(null); });
      if (c.p.hotkey && !c.p.inline) c.cleanup(shortcut(c.p.hotkey, () => (dlg(c).open ? c.el.hide() : c.el.show()))); if (c.p.inline) first(); return () => { if (dlg(c)?.open) dlg(c).close(); };
    },
    methods: { show(c) { if (c.p.inline) c.$("input").focus(); else { openModal(dlg(c), { kind: "top" }); c.state.turn(null, false); } return c.el; }, hide: (c) => { if (!c.p.inline) hide(c); } },
  });

  /* tour: a hole in the dark that springs from one thing to the next */
  define("tour", {
    inline: true, props: { label: "", icon: "", tone: "", steps: list("at", "title", "text") },
    render: (c) => { const i = c.state.i || 0; const n = c.p.steps.length; const s = c.p.steps[i] || { title: "", text: "" }; return html`${face(c, { label: "Show me around", popup: "dialog" })}<div class="lr-tour-veil" popover="manual"><i class="lr-tour-hole"></i></div><div class="lr-nv-pop lr-tour" popover="manual" role="dialog" aria-modal="true" aria-labelledby="${c.id("h")}" aria-describedby="${c.id("d")}"><div class="lr-pop-in"><p class="lr-title" id="${c.id("h")}">${aside(s.title)}</p><p class="lr-sub" id="${c.id("d")}">${s.text}</p><div class="lr-between"><span class="lr-meta lr-tab">${i + 1} of ${n}</span><div class="lr-cluster">${btn({ label: i ? "Back" : "Skip", act: i ? "back" : "end", variant: "ghost", size: "sm" })}${btn({ label: i === n - 1 ? "Got it" : "Next", act: "next", tone: "ink", size: "sm" })}</div></div></div></div>`; },
    setup: (c) => {
      const S = c.state; S.i = 0; const card = c.$(".lr-tour"); const veil = c.$(".lr-tour-veil"); let close = null; let back = null; const next = () => c.$("[data-act=next]").focus({ preventScroll: true });
      const target = () => { try { return document.querySelector(c.p.steps[S.i].at); } catch { return null; } }; const rect = () => { const r = target()?.getBoundingClientRect(); const g = 8 * unit(); return r ? new DOMRect(r.left - g, r.top - g, r.width + g * 2, r.height + g * 2) : new DOMRect(innerWidth / 2, innerHeight / 3, 0, 0); };
      const anchor = { getBoundingClientRect: rect }; const opt = { align: "center", gap: 12, manual: true, focus: "none", quiet: true };
      const spot = () => { const r = rect(); const t = target(); const rad = parseFloat(t && getComputedStyle(t.querySelector(":scope > .lr-btn") || t).borderRadius) || 10 * unit(); veil.firstElementChild.style.cssText = `--x:${r.x}px;--y:${r.y}px;--w:${r.width}px;--h:${r.height}px;border-radius:${Math.min(rad + 8 * unit(), r.height / 2)}px`; };
      const bring = () => target()?.scrollIntoView({ block: "center", behavior: "instant" });
      const to = (i) => { const was = card.getBoundingClientRect(); S.i = i; c.refresh(); bring(); spot(); place(card, anchor, opt); const now = card.getBoundingClientRect(); animate(card, [{ transform: `translate(${was.x - now.x}px,${was.y - now.y}px)` }, { transform: "none" }], { bounce: .15 }); next(); feel("select"); c.emit("step", { index: i }); };
      S.start = () => { if (!c.p.steps.length || close) return; back = document.activeElement; S.i = 0; c.refresh(); bring(); veil.showPopover(); spot(); animate(veil, "fade", { ms: 260 }); close = openPanel(card, anchor, { ...opt, onClose: () => { close = null; if (veil.matches(":popover-open")) veil.hidePopover(); back?.focus?.({ preventScroll: true }); } }); next(); };
      S.end = (done) => { if (close) { close(false); c.emit(done ? "done" : "skip"); } }; S.move = (d) => { const n = S.i + d; if (n >= c.p.steps.length) S.end(true); else if (n >= 0) to(n); };
      c.on(window, "scroll", () => close && spot(), { capture: true, passive: true }); c.on(window, "resize", () => close && spot());
      c.on(window, "keydown", (e) => { const d = { ArrowRight: 1, ArrowLeft: -1 }[e.key]; if (!close || !(d || /^(Escape|Tab|ArrowUp|ArrowDown)$/.test(e.key))) return; e.preventDefault(); e.stopPropagation(); if (e.key === "Escape") S.end(); else if (d) S.move(d * (rtl(c.el) ? -1 : 1)); else { const b = [...card.querySelectorAll("button")]; b[(b.indexOf(document.activeElement) + 1) % b.length].focus(); } }, true);
      c.cleanup(() => close?.(false));
    },
    on: { [`click ${OPEN}`]: (e, t, c) => c.state.start(), "click [data-act=next]": (e, t, c) => c.state.move(1), "click [data-act=back]": (e, t, c) => c.state.move(-1), "click [data-act=end]": (e, t, c) => c.state.end() },
    methods: { show: (c) => c.state.start(), hide: (c) => c.state.end() },
  });

  define("fab", {
    inline: true, props: { label: "Create", icon: "plus", tone: "accent", items: items(), fixed: false },
    render: (c) => html`${btn({ icon: c.p.icon, aria: c.p.label, tone: c.p.tone, size: "lg", popup: c.p.items.length > 0 && "menu", cls: "lr-fab" })}<div class="lr-nv-pop lr-fab-pop" popover="manual"><div class="lr-pop-in" role="menu" tabindex="-1" aria-label="${c.p.label}">${tree(c.p.items).map((x) => { const tag = raw(x.href ? "a" : "button"); return html`<${tag}${attrs({ class: "lr-fab-item", role: "menuitem", tabindex: "-1", href: x.href, type: !x.href && "button", do: x.do, "data-label": x.label })}><span>${x.label}</span><span class="lr-tile"${attrs({ tone: x.tone || c.p.tone })} size="sm">${icon(x.icon || c.p.icon)}</span></${tag}>`; })}</div></div>`,
    setup: (c) => { const pop = c.$(".lr-fab-pop"); const box = pop.firstElementChild;
      opener(c, ".lr-fab", () => pop, (t, first) => {
        if (!c.p.items.length) { c.emit("action"); return; } const els = [...box.children].reverse(); let un = [];
        const pk = picker(box, box, { typeahead: true, sel: ".lr-fab-item", close: () => close(), pick: (el, e) => { if (e.type === "keydown") return el.click(); c.emit("pick", { label: el.dataset.label }); close(); } });
        const close = openPanel(pop, t, { side: "top", align: "end", gap: 10, glass: false, focus: box, onClose: () => { pk.active(null); pk.stop(); un.forEach((f) => f()); } });
        un = els.map((x) => glass(x)); els.forEach((x, i) => animate(x, [{ opacity: 0, transform: "translateY(1.5rem) scale(.7)" }, { opacity: 1, transform: "none" }], { bounce: .4, ms: 460, delay: i * 40 })); if (first) pk.active(els[0]);
      }); },
  });

  /* ── status ───────────────────────────────────────────────────────── */
  const MARK = { mint: "check", sun: "triangle-alert", rust: "triangle-alert", bad: "x" };
  define("alert", {
    host: "lr-surface", props: { title: "", text: "", tone: "", icon: "", action: list("label", "do"), dismiss: false },
    render: (c) => { const a = act(c.p.action[0]); return html`<div class="lr-alert" role="${c.p.tone === "bad" ? "alert" : "status"}"><span class="lr-alert-mark">${icon(c.p.icon || MARK[c.p.tone] || "info")}</span><div class="lr-alert-text">${(c.p.title || !(c.p.text || c.has())) && html`<p class="lr-title" size="sm">${aside(c.p.title || "All quiet.")}</p>`}${c.p.text && html`<p class="lr-sub">${c.p.text}</p>`}${c.slot("")}</div>${a && btn({ label: a.label, href: a.href, do: a.do, act: "action", size: "sm" })}${c.p.dismiss && ibtn("x", "Dismiss", { act: "x", size: "sm" })}</div>`; },
    on: { "click [data-act=action]": (e, t, c) => c.emit("action"), "click [data-act=x]": (e, t, c) => c.el.hide() },
    methods: { hide: (c) => c.emit("close") && leave(c.el) },
  });

  const part = (c) => clamp((parseFloat(c.p.value) || 0) / (c.p.max || 100), 0, 1);
  define("progress", {
    props: { value: "", max: 100, label: "", note: "", tone: "", steps: 0 },
    render: (c) => { const p = c.p; const on = p.value !== ""; const v = part(c); const bar = attrs({ class: p.steps && "lr-progress-steps", role: "progressbar", "aria-label": p.label || "Loading", "aria-valuemin": "0", "aria-valuemax": on && "100", "aria-valuenow": on && String(Math.round(v * 100)), "aria-valuetext": !on && "Working", "data-busy": !on });
      return html`${(p.label || on) && html`<div class="lr-progress-top"><div>${p.label && html`<p class="lr-label">${p.label}</p>`}${p.note && html`<p class="lr-meta">${p.note}</p>`}</div>${on && html`<p class="lr-num" aria-hidden="true">${p.steps ? html`${Math.round(v * p.steps)}<em>of ${p.steps}</em>` : html`<span data-own>${Math.round((c.state.v ?? v) * 100)}</span><em>%</em>`}</p>`}</div>`}<div${bar}>${p.steps ? Array.from({ length: p.steps }, (_, i) => track(clamp(v * p.steps - i, 0, 1) * 100)) : track(on ? v * 100 : 34, { size: "lg" })}</div>`; },
    setup: (c) => { c.state.v = part(c); },
    update: (c, ch) => { const n = c.$(".lr-num > [data-own]"); if (!ch.has("value") || !n) return; const v = part(c); c.state.stop?.(); c.state.stop = tween(c.state.v, v, (x) => { c.state.v = x; n.textContent = Math.round(x * 100); }, { ms: 500 }); if (v === 1) { feel("success"); animate(n.parentElement, "bump"); } },
  });

  define("spinner", { inline: true, props: { label: "", size: 28, tone: "" }, render: (c) => html`<span class="lr-morph" role="status" style="--size:${c.p.size / 16}rem"><i></i><span class="${c.p.label ? "lr-morph-label" : "lr-sr"}">${c.p.label || "Loading"}</span></span>` });

  const bar = (w, cls = "") => html`<i class="lr-skel ${cls}" style="--w:${w}%"></i>`; const times = (n, fn) => Array.from({ length: n }, (_, i) => fn(i));
  const SKEL = {
    text: (n) => times(n, (i) => bar(i === n - 1 && n > 1 ? 58 : [96, 88, 93, 71, 90][i % 5])),
    list: (n) => times(n, (i) => html`<div class="lr-skel-row">${bar(0, "lr-skel-dot")}<div>${bar([52, 38, 46][i % 3])}${bar([80, 66, 74][i % 3], "lr-skel-thin")}</div></div>`),
    avatar: () => SKEL.list(1), card: () => html`<div class="lr-surface">${bar(100, "lr-skel-art")}${bar(56, "lr-skel-big")}${SKEL.text(2)}</div>`,
  };
  define("skeleton", {
    props: { kind: oneOf("text", "avatar", "list", "card"), count: 3, done: false }, reflect: ["done"],
    render: (c) => html`${!c.p.done && html`<div class="lr-skels" role="status" data-key="s"><span class="lr-sr">Loading</span>${SKEL[c.p.kind](clamp(c.p.count, 1, 50))}</div>`}${c.slot("", "lr-skel-real")}`,
    update: (c, ch) => { if (ch.has("done") && c.p.done) animate(c.$(".lr-skel-real"), "fade"); },
  });
};
