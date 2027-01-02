/* Frames that hold other things: the app shell, split panes and desktop windows. */
import { html, attrs, list, oneOf } from "../core/element.js";
import { icon, empty } from "./parts.js";
import { tool, toolbar, bars, choose } from "./tools.js";
import { drag, clamp, roving, rtl } from "../core/input.js";
import { onSize, unit, animate, still } from "../core/motion.js";
import { glass } from "../core/glass.js";
import { store } from "../core/store.js";
import { feel } from "../core/feel.js";

const slug = (s) => String(s).trim().toLowerCase().replace(/[^\p{L}\p{N}]+/gu, "-").replace(/^-|-$/g, "");

/* ── app shell ──────────────────────────────────────────────────────── */
const MODES = [["watch", 17], ["phone", 40], ["rail", 62], ["side", 92], ["wide", Infinity]];
const links = (c) => c.p.nav.filter((n) => n.label[0] !== "#");
const now = (c) => links(c).find((n) => slug(n.label) === slug(c.p.value)) || links(c)[0] || { label: c.p.value };
const go = (c, label, from) => {
  const was = now(c); c.set({ value: label }); c.refresh(); const is = now(c); if (is === was) { c.$(".lr-shell-main").scrollTo({ top: 0, behavior: still() ? "auto" : "smooth" }); return; }
  if (c.state.app && from !== "pop") history.pushState({ lrView: slug(label) }, "", `#${slug(label)}`);
  c.emit("change", { view: label });
};
const views = (c) => {
  const box = c.$(".lr-shell-main"); if (!box) return; const on = slug(now(c).label); let hit = false; const named = c.nodes("").filter((n) => n.nodeType === 1 && n.hasAttribute("view"));
  for (const n of named) { const show = slug(n.getAttribute("view")) === on; hit ||= show; if (n.hidden === show) { n.hidden = !show; if (show && c.state.shown) animate(n, [{ opacity: 0, transform: `translateY(${1.25 * unit()}rem)`.replace("rem", "px") }, { opacity: 1, transform: "none" }], { bounce: .12, ms: 340 }); } }
  c.$(".lr-shell-none").hidden = hit || !named.length; if (c.state.shown !== on) { box.scrollTop = 0; c.state.shown = on; }
};
export const appShell = {
  props: { nav: list("label", "icon", "href", "badge"), brand: "", icon: "", value: "", height: 560, aside: "" },
  render: (c) => {
    const cur = now(c); const ls = links(c); const over = ls.length > 5; let i = -1;
    return html`<nav class="lr-shell-nav" aria-label="${c.p.brand || "Main"}"${attrs({ "data-over": over })}>${c.p.brand && html`<p class="lr-title lr-shell-brand" size="sm">${c.p.icon && html`<span class="lr-tile" size="sm" aria-hidden="true">${icon(c.p.icon)}</span>`}<span>${c.p.brand}</span></p>`}
      <div class="lr-shell-links">${c.p.nav.map((n) => { if (n.label[0] === "#") return html`<p class="lr-meta">${n.label.slice(1).trim()}</p>`; i++; return html`<a${attrs({ class: "lr-option", href: n.href || `#${slug(n.label)}`, "data-view": n.label, "aria-current": n === cur && "page", "data-far": over && i > 3 })}>${icon(n.icon || "circle")}<span>${n.label}</span>${n.badge && html`<b class="lr-shell-n" tone="accent">${n.badge}</b>`}</a>`; })}${over && html`<button type="button"${attrs({ class: "lr-option lr-shell-more", "aria-haspopup": "menu", "data-on": ls.indexOf(cur) > 3 })}>${icon("ellipsis")}<span>More</span></button>`}</div>${c.slot("foot", "lr-shell-foot")}</nav>
      <header class="lr-shell-head"><button type="button" class="lr-shell-jump" aria-haspopup="menu"><h2 class="lr-title" size="lg">${cur.label}</h2>${icon("chevrons-up-down")}</button><h2 class="lr-title lr-shell-h" size="lg">${cur.label}</h2>${c.slot("actions", "lr-cluster lr-shell-acts")}${c.has("aside") && tool("panel-right", c.p.aside || "Details", "aside", { cls: "lr-shell-side-btn", size: "md" })}</header>
      <div class="lr-shell-main" tabindex="0" role="region" aria-label="${cur.label || "Content"}">${c.slot("", "lr-shell-view")}<div class="lr-shell-none" hidden>${empty({ icon: cur.icon || "inbox", title: `Nothing in ${cur.label} yet`, text: "When there is, it lands here." })}</div>${!c.has() && html`<div class="lr-shell-blank">${empty({ icon: cur.icon || "layout-dashboard", title: cur.label || "An empty app", text: "Put anything inside. It fits itself to the screen." })}</div>`}</div>
      ${c.has("aside") && html`<aside class="lr-shell-aside" aria-label="${c.p.aside || "Details"}"><header class="lr-between"><h3 class="lr-title" size="sm">${c.p.aside || "Details"}</h3>${tool("x", "Close", "aside", { cls: "lr-shell-side-btn" })}</header>${c.slot("aside", "lr-shell-aside-in")}</aside>`}`;
  },
  on: {
    "click [data-view]": (e, t, c) => { if (e.metaKey || e.ctrlKey) return; if (/^(https?:|\/)/.test(t.getAttribute("href"))) return; e.preventDefault(); go(c, t.dataset.view); },
    "click .lr-shell-more": (e, t, c) => choose(t, links(c).slice(4).map((n) => ({ label: n.label, icon: n.icon, note: n.badge, on: n === now(c), run: () => go(c, n.label) })), { label: "More", side: "top", align: "end" }),
    "click .lr-shell-jump": (e, t, c) => choose(t, links(c).map((n) => ({ label: n.label, icon: n.icon, note: n.badge, on: n === now(c), run: () => go(c, n.label) })), { label: "Go to" }),
    "click [data-act=aside]": (e, t, c) => { const on = c.el.toggleAttribute("data-aside"); const a = c.$(".lr-shell-aside"); if (on) { animate(a, [{ transform: `translateX(${rtl(c.el) ? -104 : 104}%)` }, { transform: "none" }], { bounce: .08, ms: 420 }); a.querySelector("button").focus(); } else c.$(".lr-shell-head .lr-shell-side-btn").focus(); feel(on ? "open" : "close"); },
    keydown: (e, t, c) => { if (e.key === "Escape" && c.el.hasAttribute("data-aside")) { c.el.removeAttribute("data-aside"); c.$(".lr-shell-head .lr-shell-side-btn").focus(); } },
  },
  setup: (c) => {
    c.state.app = c.el.parentElement === document.body; c.el.toggleAttribute("data-app", c.state.app); c.el.style.setProperty("--tall", `${c.p.height / 16}rem`);
    if (c.state.app) { const hash = () => links(c).find((n) => slug(n.label) === decodeURIComponent(location.hash.slice(1))); if (hash()) c.set({ value: hash().label }); c.on(window, "popstate", () => go(c, (hash() || links(c)[0])?.label || "", "pop")); }
    const nav = c.$(".lr-shell-nav"); const aside = c.$(".lr-shell-aside"); let off = null; let offA = null;
    c.cleanup(roving(c.$(".lr-shell-links"), ".lr-option", { current: "[aria-current]" }));
    c.cleanup(onSize(c.el, (w, h) => { const rem = w / unit() / 16; const mode = h / unit() / 16 < 17 && rem < 40 ? "watch" : MODES.find((m) => rem < m[1])[0]; if (c.el.dataset.mode === mode) return; c.el.dataset.mode = mode; c.el.removeAttribute("data-aside"); off?.(); off = mode === "phone" ? glass(nav) : null; offA?.(); offA = aside && mode !== "wide" ? glass(aside) : null; }));
    c.cleanup(() => { off?.(); offA?.(); }); views(c);
  },
  update: views,
  methods: { go },
};

/* ── split panes ────────────────────────────────────────────────────── */
export const panes = {
  props: { split: oneOf("row", "col"), sizes: "", min: 96, height: 0, save: "", handles: true },
  setup: (c) => {
    const box = c.el; const kids = [...box.children]; const n = kids.length; if (!n) { box.innerHTML = '<p class="lr-sub lr-panes-none">Two or more children make a split.</p>'; return; }
    const even = () => { const s = c.p.sizes.split(/[,/\s]+/).filter(Boolean).map(Number); const all = kids.map((_, i) => s[i] || 100 / n); const t = all.reduce((a, b) => a + b); return all.map((x) => (x / t) * 100); };
    const key = c.p.save && `save:panes-${c.p.save}`; let size = key && store.get(key)?.length === n ? [...store.get(key)] : even(); let flip = false; const kept = {};
    const axis = () => (c.p.split === "col" || flip ? "y" : "x"); const nested = box.parentElement.closest("lr-panes"); if (!nested) box.classList.add("lr-surface"); if (c.p.height) box.style.height = `${c.p.height / 16}rem`;
    const bars = kids.slice(1).map((k, i) => { const h = document.createElement("div"); h.className = "lr-panes-bar"; h.tabIndex = 0; h.setAttribute("role", "separator"); h.setAttribute("aria-label", `Resize ${kids[i].getAttribute("label") || `pane ${i + 1}`}`); h.innerHTML = "<i></i>"; k.before(h); return h; });
    kids.forEach((k) => { k.classList.add("lr-pn"); if (k.localName !== "lr-panes" && !k.hasAttribute("tabindex")) { k.tabIndex = 0; k.setAttribute("role", "region"); k.setAttribute("aria-label", k.getAttribute("label") || "Pane"); } });
    const total = () => { const r = box.getBoundingClientRect(); return axis() === "x" ? r.width : r.height; };
    const put = () => { box.dataset.axis = axis(); kids.forEach((k, i) => { k.style.flex = `${size[i]} 1 0px`; k.toggleAttribute("data-shut", size[i] < .5); k.inert = size[i] < .5; }); bars.forEach((b, i) => { b.setAttribute("aria-orientation", axis() === "x" ? "vertical" : "horizontal"); b.setAttribute("aria-valuenow", Math.round((size[i] / (size[i] + size[i + 1])) * 100)); }); };
    /* move boundary i to `a` percent of the pair; under half the minimum it shuts */
    const set = (i, a, done) => { const pair = size[i] + size[i + 1]; const m = Math.min((c.p.min * unit() / total()) * 100, pair / 2); const was = size[i] < .5 || size[i + 1] < .5; a = a < m / 2 ? 0 : pair - a < m / 2 ? pair : clamp(a, m, pair - m); size[i] = a; size[i + 1] = pair - a; if (was !== (a < .5 || pair - a < .5)) feel("toggle"); put(); if (done) { if (key) store.set(key, [...size]); c.emit("change", { sizes: size.map((x) => Math.round(x)) }); } };
    const shut = (i) => { const pair = size[i] + size[i + 1]; if (size[i] < .5 || size[i + 1] < .5) set(i, kept[i] ?? pair / 2, true); else { kept[i] = size[i]; set(i, size[i] <= size[i + 1] ? 0 : pair, true); } };
    bars.forEach((b, i) => {
      let a0 = 0; c.cleanup(drag(b, { start: () => { a0 = size[i]; }, move: ({ dx, dy }) => set(i, a0 + ((axis() === "x" ? dx * (rtl(box) ? -1 : 1) : dy) / total()) * 100), end: () => set(i, size[i], true) }, { threshold: 2 }));
      b.addEventListener("dblclick", () => { size = even(); put(); set(i, size[i], true); });
      b.addEventListener("keydown", (e) => { const d = { ArrowLeft: axis() === "x" && (rtl(box) ? 1 : -1), ArrowRight: axis() === "x" && (rtl(box) ? -1 : 1), ArrowUp: axis() === "y" && -1, ArrowDown: axis() === "y" && 1 }[e.key]; const pair = size[i] + size[i + 1]; if (d) { e.preventDefault(); set(i, size[i] + d * (e.shiftKey ? 10 : 3), true); feel("tick"); } else if (e.key === "Home" || e.key === "End") { e.preventDefault(); set(i, e.key === "End" ? pair : 0, true); } else if (e.key === "Enter") { e.preventDefault(); shut(i); } });
    });
    c.cleanup(onSize(box, (w) => { flip = c.p.split === "row" && w / unit() < 480; put(); })); put(); c.state.shut = shut;
    c.cleanup(() => bars.forEach((b) => b.remove()));
  },
  methods: { toggle: (c, i = 0) => c.state.shut(i) },
};

/* ── windows: a parent becomes their desk, with a glass dock ────────── */
const desks = new WeakMap(); let z = 1;
function desk(el) {
  if (desks.has(el)) return desks.get(el);
  const d = { el, wins: [], dock: null, undock: null };
  d.top = () => d.wins.filter((w) => !w.el.hidden && !w.el.hasAttribute("data-min")).sort((a, b) => b.el.style.zIndex - a.el.style.zIndex)[0];
  d.draw = () => {
    const show = d.wins.filter((w) => !w.el.hidden); const need = show.length > 1 || show.some((w) => w.el.hasAttribute("data-min")); const top = d.top();
    d.wins.forEach((w) => w.el.toggleAttribute("data-top", w === top)); el.toggleAttribute("data-docked", need);
    if (!need) { d.undock?.(); d.dock?.remove(); d.dock = null; return; }
    if (!d.dock) { d.dock = Object.assign(document.createElement("div"), { className: "lr-tools lr-dock lr-desk-dock", role: "toolbar", ariaLabel: "Windows" }); d.dock.setAttribute("aria-label", "Windows"); el.append(d.dock); d.undock = glass(d.dock); roving(d.dock, "button", { axis: "x" }); d.dock.addEventListener("click", (e) => { const b = e.target.closest("button"); const w = d.wins.find((x) => x.id() === b?.dataset.w); if (!w) return; if (w === d.top() && el.clientWidth / unit() > 640) w.el.minimize(); else w.el.show(); }); }
    d.dock.innerHTML = show.map((w) => html`<button type="button" class="lr-option" data-w="${w.id()}" aria-pressed="${String(w === top)}">${icon(w.p.icon || "panel-top")}<span>${w.p.title || "Untitled"}</span></button>`).join("");
  };
  desks.set(el, d); return d;
}
const SNAPS = { max: [0, 0, 1, 1], left: [0, 0, .5, 1], right: [.5, 0, .5, 1], tl: [0, 0, .5, .5], tr: [.5, 0, .5, .5], bl: [0, .5, .5, .5], br: [.5, .5, .5, .5] };
const place = (c) => { const s = SNAPS[c.p.snap]; const g = c.state.g; const st = c.el.style; c.el.toggleAttribute("data-snap", Boolean(s)); const v = s ? { "--x": s[0], "--y": s[1], "--w": s[2], "--h": s[3] } : { "--x": `${g.x / 16}rem`, "--y": `${g.y / 16}rem`, "--w": `${g.w / 16}rem`, "--h": `${g.h / 16}rem` }; for (const k in v) st.setProperty(k, v[k]); };
const size = (d) => { const u = unit(); return { w: d.el.clientWidth / u, h: d.el.clientHeight / u }; };
/* slide to a snapped or free place from wherever it is now */
const settle = (c, snap) => { const a = c.el.getBoundingClientRect(); if (c.p.snap !== snap) { c.set({ snap }); c.refresh(); c.emit("snap", { snap }); } place(c); const b = c.el.getBoundingClientRect(); animate(c.el, [{ transform: `translate(${a.left - b.left}px,${a.top - b.top}px) scale(${a.width / b.width},${a.height / b.height})`, transformOrigin: "0 0" }, { transform: "none", transformOrigin: "0 0" }], { bounce: .12, ms: 320 }); };
export const win = {
  props: { title: "", icon: "", x: NaN, y: NaN, w: 380, h: 280, snap: "", fixed: false }, reflect: ["snap"],
  render: (c) => html`<div class="lr-win-bar"><button type="button" class="lr-win-title" data-feel="none" aria-label="Move ${c.p.title || "window"}" aria-keyshortcuts="ArrowUp ArrowDown ArrowLeft ArrowRight">${c.p.icon && icon(c.p.icon)}<span class="lr-label lr-ellip">${c.p.title || "Untitled"}</span></button>${tool("minus", "Minimise", "min", { cls: "lr-win-min" })}${tool(c.p.snap === "max" ? "minimize-2" : "maximize-2", c.p.snap === "max" ? "Restore" : "Maximise", "max", { cls: "lr-win-max" })}${tool("x", "Close", "close")}</div><div class="lr-win-in" tabindex="0" role="region" aria-label="${c.p.title || "Window"}">${c.slot("", "lr-win-body") || html`<p class="lr-sub">Nothing open.</p>`}</div>${["n", "e", "s", "w", "nw", "ne", "sw", "se"].map((e) => html`<i class="lr-win-edge" data-e="${e}" aria-hidden="true"></i>`)}`,
  on: {
    "click [data-act=close]": (e, t, c) => { if (c.emit("close")) { const d = c.state.d; animate(c.el, "out", { ms: 160, bounce: 0 }).finished.then(() => { c.el.hidden = true; d.draw(); d.top()?.$(".lr-win-title").focus({ preventScroll: true }); }).catch(() => {}); } },
    "click [data-act=min]": (e, t, c) => c.el.minimize(), "click [data-act=max]": (e, t, c) => settle(c, c.p.snap === "max" ? "" : "max"), "dblclick .lr-win-title": (e, t, c) => settle(c, c.p.snap ? "" : "max"),
    "keydown .lr-win-title": (e, t, c) => {
      const v = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key]; if (!v) return; e.preventDefault(); const g = c.state.g; const s = size(c.state.d);
      if (e.altKey || e.ctrlKey || e.metaKey) { settle(c, v[0] < 0 ? (c.p.snap === "left" ? "" : "left") : v[0] > 0 ? (c.p.snap === "right" ? "" : "right") : v[1] < 0 ? "max" : ""); return; }
      if (c.p.snap) c.set({ snap: "" }); if (e.shiftKey) { g.w = clamp(g.w + v[0] * 16, 200, s.w - g.x); g.h = clamp(g.h + v[1] * 16, 130, s.h - g.y); } else { g.x = clamp(g.x + v[0] * 16, 0, Math.max(0, s.w - g.w)); g.y = clamp(g.y + v[1] * 16, 0, Math.max(0, s.h - g.h)); } place(c); feel("tick");
    },
  },
  setup: (c) => {
    const d = desk(c.el.parentElement); c.state.d = d; const page = d.el === document.body || d.el.localName === "main"; d.el.classList.add(page ? "lr-desk-page" : "lr-desk"); const s = size(d); const i = d.wins.length; d.wins.push(c);
    const w = Math.min(c.p.w, s.w - 24); const h = Math.min(c.p.h, s.h - 24); const g = c.state.g = { w, h, x: Number.isNaN(c.p.x) ? 24 + i * 44 : c.p.x, y: Number.isNaN(c.p.y) ? 24 + i * 40 : c.p.y };
    const keep = () => { const k = size(d); g.w = Math.max(200, Math.min(g.w, k.w - 16)); g.h = Math.max(130, Math.min(g.h, k.h - 16)); g.x = clamp(g.x, 0, Math.max(0, k.w - g.w)); g.y = clamp(g.y, 0, Math.max(0, k.h - g.h)); d.el.toggleAttribute("data-small", k.w < 640); place(c); };
    c.el.setAttribute("role", "group"); c.el.setAttribute("aria-label", c.p.title || "Window"); c.el.style.zIndex = ++z; c.cleanup(onSize(d.el, keep)); c.cleanup(glass(c.$(".lr-win-bar")));
    const front = () => { if (d.top() === c) return; c.el.style.zIndex = ++z; d.draw(); }; c.state.front = front; c.on(c.el, "pointerdown", front); c.on(c.el, "focusin", front);
    const small = () => d.el.hasAttribute("data-small"); let g0; let want = ""; let hint = null;
    const zone = (x, y) => { const r = d.el.getBoundingClientRect(); const u = unit(); const e = 18 * u; const q = (r.height - 0) / 4; const L = x < r.left + e; const R = x > r.right - e; const T = y < r.top + e; if (L || R) return (y < r.top + q ? "t" : y > r.bottom - q ? "b" : "") ? `${y < r.top + q ? "t" : "b"}${L ? "l" : "r"}` : L ? "left" : "right"; return T ? "max" : ""; };
    const ghost = (k) => { if (k === want) return; want = k; if (!k) { hint?.remove(); hint = null; return; } if (!hint) { hint = Object.assign(document.createElement("i"), { className: "lr-desk-hint" }); d.el.append(hint); } const v = SNAPS[k]; ["--x", "--y", "--w", "--h"].forEach((p, j) => hint.style.setProperty(p, v[j])); hint.style.zIndex = z; feel("tick"); };
    c.cleanup(drag(c.$(".lr-win-title"), {
      start: () => { if (small() || c.p.fixed) return false; g0 = null; },
      move: ({ dx, dy, x, y }) => { const u = unit(); if (!g0) { const r = d.el.getBoundingClientRect(); if (c.p.snap) { g.x = (x - dx - r.left) / u - g.w / 2; g.y = (y - dy - r.top) / u - 20; c.set({ snap: "" }); } g0 = { ...g }; feel("heavy"); } const k = size(d); g.x = clamp(g0.x + dx / u, 60 - g.w, k.w - 60); g.y = clamp(g0.y + dy / u, 0, k.h - 44); place(c); ghost(zone(x, y)); },
      end: () => { const k = want; ghost(""); if (k) settle(c, k); else { keep(); c.emit("move", { ...g }); } feel("drop"); },
    }, { threshold: 4 }));
    for (const e of c.$$(".lr-win-edge")) c.cleanup(drag(e, { start: () => { if (small() || c.p.fixed || c.p.snap) return false; g0 = { ...g }; }, move: ({ dx, dy }) => { const k = e.dataset.e; const u = unit(); const q = size(d); dx /= u; dy /= u; if (k.includes("e")) g.w = clamp(g0.w + dx, 200, q.w - g0.x); if (k.includes("s")) g.h = clamp(g0.h + dy, 130, q.h - g0.y); if (k.includes("w")) { g.w = clamp(g0.w - dx, 200, g0.w + g0.x); g.x = g0.x + g0.w - g.w; } if (/^n/.test(k)) { g.h = clamp(g0.h - dy, 130, g0.h + g0.y); g.y = g0.y + g0.h - g.h; } place(c); }, end: () => c.emit("resize", { ...g }) }, { threshold: 0 }));
    place(c); d.draw(); c.cleanup(() => { hint?.remove(); d.wins.splice(d.wins.indexOf(c), 1); d.draw(); });
  },
  update: (c, ch) => { if (ch.has("snap")) place(c); if (ch.has("title") || ch.has("icon")) c.state.d?.draw(); },
  methods: {
    minimize: (c) => { const d = c.state.d; c.el.setAttribute("data-min", ""); d.draw(); feel("close"); d.dock?.querySelector(`[data-w="${c.id()}"]`)?.focus({ preventScroll: true }); },
    show: (c) => { c.el.hidden = false; const back = c.el.hasAttribute("data-min"); c.el.removeAttribute("data-min"); c.el.style.zIndex = ++z; c.state.d.draw(); if (back) animate(c.el, [{ opacity: 0, transform: "translateY(40%) scale(.5)" }, { opacity: 1, transform: "none" }], { bounce: .2, ms: 360 }); c.$(".lr-win-title").focus({ preventScroll: true }); },
  },
};
