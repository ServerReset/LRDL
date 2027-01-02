/* The floating glass bar, and the settings it holds. */
import { define, html, attrs, list, oneOf } from "../core/element.js";
import { btn, icon, head } from "../kit/parts.js";
import { droplet, settingsView, paints, onPrefs, wirePrefs, isDefault, guessIcon } from "../kit/bar.js";
import { prefs } from "../core/prefs.js";
import { store } from "../core/store.js";
import { animate, flip, onSize, still, unit } from "../core/motion.js";
import { roving, match, debounce, clamp } from "../core/input.js";
import { feel } from "../core/feel.js";
import { glass } from "../core/glass.js";

const root = document.documentElement;
const EDGE = "save:bar-edge";
/* watch-sized: brand and one menu button, settings live inside the menu */
const tiny = matchMedia("(max-width: 300px), (max-height: 300px)");
const slug = (s) => s.toLowerCase().normalize("NFD").replace(/[^\p{L}\p{N}]+/gu, "-").replace(/^-|-$/g, "") || "section";
const named = (el, label) => { if (!el.id) { let id = slug(label); for (let n = 2; document.getElementById(id); n++) id = `${slug(label)}-${n}`; el.id = id; } return `#${el.id}`; };
const byHash = (href) => (href?.[0] === "#" && href.length > 1 ? document.getElementById(decodeURIComponent(href.slice(1))) : null);
const resetBtn = () => !isDefault() && btn({ label: "Reset", variant: "ghost", size: "sm", act: "reset" });

/* page order: sections with their authored headings underneath */
function sections() {
  const out = [];
  for (const el of document.querySelectorAll("main section[id], main lr-section, [data-nav]")) {
    if (el.closest("lr-bar") || el.hidden) continue;
    const label = el.dataset.nav || el.getAttribute("nav") || el.nav || (el.localName === "lr-section" ? el.title || el.getAttribute("title") : "") || el.querySelector("h1,h2,h3")?.textContent.trim() || (el.id ? el.id.replace(/-/g, " ") : "");
    if (!label) continue;
    const parent = out.findLast((o) => o.el.contains(el)); const it = { el, label, href: named(el, label), subs: [] };
    if (parent) { parent.subs.push(it); continue; }
    it.icon = el.getAttribute("icon") || el.dataset.icon || guessIcon(label);
    for (const h of el.querySelectorAll("h3,h4")) if (!h.matches(".lr-title") && !h.closest(".lr-surface,[data-nav] [data-nav],section section")) it.subs.push({ el: h, label: h.textContent.trim(), href: named(h, h.textContent.trim()) });
    out.push(it);
  }
  return out;
}

const page = (title, trail, body) => html`<div class="lr-bar-page">${head({ title, level: 2, trail })}${body}</div>`;
const hit = (q, text) => { const i = q ? text.toLowerCase().indexOf(q.toLowerCase()) : -1; return i < 0 ? text : html`${text.slice(0, i)}<mark>${text.slice(i, i + q.length)}</mark>${text.slice(i + q.length)}`; };
const contents = (s) => {
  const q = s.q.trim(); const ok = (t) => !q || match(q, t) >= 50; const many = s.links.reduce((n, l) => n + 1 + l.subs.length, 0) > 7;
  const found = s.links.map((l, i) => ({ ...l, n: i + 1, kept: l.subs.filter((x) => ok(x.label) || ok(l.label)), ok: ok(l.label) })).filter((l) => l.ok || l.kept.length);
  return html`${many && html`<label class="lr-control lr-bar-find">${icon("search")}<input type="search" placeholder="Find a section" aria-label="Find a section" autocomplete="off" value=""></label>`}
    ${found.length ? html`<nav class="lr-bar-toc" aria-label="Contents">${found.map((l) => html`<div data-key="${l.href}"><a class="lr-bar-chapter"${attrs({ href: l.href, "aria-current": l.n === s.active + 1 && "true" })}><i aria-hidden="true">${l.n}</i><span>${hit(q, l.label)}</span></a>${l.kept.map((x) => html`<a class="lr-option" href="${x.href}"><span>${hit(q, x.label)}</span></a>`)}</div>`)}</nav>` : html`<p class="lr-sub" role="status">Nothing here is called “${q}”.</p>`}
    <div class="lr-bar-more">${btn({ label: "Settings", icon: "settings-2", variant: "soft", tone: "ink", act: "settings" })}</div>`;
};

export default () => {
  define("bar", {
    props: { brand: "", mark: "", href: "#top", items: list("label", "href", "icon"), edge: oneOf("bottom", "top"), inline: false },
    reflect: ["edge"],
    render: (c) => {
      const { p, state: s } = c; s.links ||= []; s.page ||= ""; s.q ||= "";
      const tool = (name, ic, label) => btn({ variant: "ghost", icon: s.open && (s.page === name || (tiny.matches && name === "contents")) ? "x" : ic, aria: label, act: name, popup: "true", cls: `lr-bar-${name}` });
      return html`<div class="lr-bar-glass">
        <div class="lr-bar-row" role="toolbar" aria-label="${p.brand || "Site"}">
          ${(p.brand || p.mark) && html`<a class="lr-bar-brand" href="${p.href}" aria-label="${p.brand || "Home"}"><span class="lr-tile" aria-hidden="true">${icon(p.mark || p.brand[0].toUpperCase())}</span>${p.brand && html`<span class="lr-ellip">${p.brand}</span>`}</a>`}
          <nav class="lr-bar-seg lr-bar-links" aria-label="Sections"><i class="lr-bar-drop" data-decor></i>${s.links.map((l) => html`<a${attrs({ href: l.href, target: l.out && "_blank", rel: l.out && "noopener" })}>${icon(l.icon)}<span>${l.label}</span></a>`)}</nav>
          <div class="lr-bar-tools">${s.links.length > 0 && tool("contents", "list", "Contents")}${tool("settings", "settings-2", "Settings")}</div>
        </div>
        <div class="lr-bar-panel" role="group" tabindex="-1" aria-label="${s.page === "settings" ? "Settings" : "Contents"}"${attrs({ hidden: !s.page })}>${s.page === "settings" ? page("Settings", resetBtn(), settingsView(!p.inline && p.edge)) : s.page && page("Contents", s.left && html`<span class="lr-sub lr-tab">${s.left}</span>`, contents(s))}</div>
      </div>`;
    },
    on: {
      "click [data-act=contents]": (e, t, c) => c.state.toggle("contents", t),
      "click [data-act=settings]": (e, t, c) => c.state.toggle("settings", t),
      "click [data-act=reset]": (e, t, c) => { prefs.reset(); c.$(".lr-bar-panel").focus(); },
      "click a[href]": (e, t, c) => { if (!(e.metaKey || e.ctrlKey || e.shiftKey || t.target)) c.state.go(e, t); },
      "input .lr-bar-find input": (e, t, c) => { c.state.q = t.value; c.refresh(); },
      "keydown .lr-bar-find input": (e, t, c) => { const first = c.$(".lr-bar-toc a"); if (e.key !== "ArrowDown" && e.key !== "Enter") return; e.preventDefault(); if (e.key === "Enter") first?.click(); else first?.focus(); },
    },
    setup(c) {
      const s = c.state; const el = c.el; const box = c.$(".lr-bar-glass"); const nav = c.$(".lr-bar-links"); const row = c.$(".lr-bar-row"); const panel = c.$(".lr-bar-panel");
      let opener = null; let morphing = null; let held = null; let shown = null; let bare = false; let roomy = true; let active = -1;
      const links = () => [...nav.querySelectorAll("a")];
      if (!c.p.inline && store.has(EDGE)) c.set({ edge: store.get(EDGE) });
      c.cleanup(glass(box));
      const drop = droplet(nav, () => links().find((a) => a.hasAttribute("aria-current") && !a.hidden)); c.cleanup(drop.off);
      const rove = roving(row, "a,button", { axis: "x", current: "[aria-current]" }); c.cleanup(rove);
      const prefSync = wirePrefs(c, { edge: (v) => { store.set(EDGE, v); c.set({ edge: v }); } });

      /* which links fit: all with names, or icons around the current one */
      const paint = (glide = true) => {
        const all = links(); const n = shown ?? all.length; const from = clamp(active - Math.floor(n / 2), 0, Math.max(0, all.length - n));
        const change = () => all.forEach((a, i) => { a.hidden = i < from || i >= from + n; a.toggleAttribute("data-bare", bare && !(roomy && i === active)); if (i === active) a.setAttribute("aria-current", "true"); else a.removeAttribute("aria-current"); });
        if (glide && bare) flip(all.filter((a) => !a.hidden), change, { ms: 320, bounce: .1 }); else change();
        drop.sync(glide); if (!row.contains(document.activeElement)) rove.sync(all[active]?.hidden === false ? all[active] : row.querySelector("a:not([hidden]),button"));
      };
      const fit = () => {
        const room = el.clientWidth; if (!room) return;
        box.style.cssText += ";width:max-content;max-width:none"; row.dataset.fit = "full"; shown = null; bare = false; nav.hidden = !links().length;
        links().forEach((a) => { a.hidden = false; a.removeAttribute("data-bare"); });
        if (box.offsetWidth > room) row.dataset.fit = "mark";
        if (box.offsetWidth > room) {
          const slot = nav.offsetHeight + 2; const name = Math.max(...links().map((a) => a.offsetWidth)) + 26 * unit(); const space = room - (box.offsetWidth - nav.offsetWidth); const all = links().length;
          const n = Math.floor((space - name) / slot) + 1; bare = true; roomy = n >= Math.min(3, all); shown = clamp(roomy ? n : Math.floor(space / slot), 0, all);
          /* one or two icons help nobody: show the name instead */
          nav.hidden = shown < Math.min(3, all); row.dataset.fit = nav.hidden ? "full" : "icons"; box.style.width = nav.hidden ? "max-content" : `${room}px`;
        }
        box.style.maxWidth = ""; s.pill = Math.ceil(box.getBoundingClientRect().width); paint(false); if (s.open) box.style.width = `${wide()}px`;
      };
      const wide = () => Math.min(el.clientWidth, Math.max(s.pill, unit() * (s.page === "settings" ? 480 : s.links.length > 8 ? 960 : 620)));
      const tall = () => { const r = el.getBoundingClientRect(); const u = unit(); if (!c.p.inline) return Math.min(640 * u, innerHeight - r.height - 2 * Math.min(r.top, innerHeight - r.bottom) ); const up = r.top; const down = innerHeight - r.bottom; el.toggleAttribute("data-down", up < 420 * u && down > up); return clamp(Math.max(el.hasAttribute("data-down") ? down : up, 0) - 12 * u, 260 * u, 560 * u); };
      const size = () => { panel.style.maxHeight = `${tall()}px`; };

      /* the pill is the panel: one element, measured before and after */
      const morph = async (change, o) => {
        const was = [box.offsetWidth, box.offsetHeight]; morphing?.cancel(); change(); const now = [box.offsetWidth, box.offsetHeight];
        const a = morphing = animate(box, [{ width: `${was[0]}px`, height: `${was[1]}px` }, { width: `${now[0]}px`, height: `${now[1]}px` }], o);
        try { await a.finished; } catch { return false; } return morphing === a;
      };
      const mark = () => c.$$("[aria-haspopup]").forEach((b) => b.setAttribute("aria-expanded", String(Boolean(s.open) && b.dataset.act === s.page)));
      const open = (name, from) => {
        const first = !s.open; s.active = active; opener = row.contains(from) ? from : opener || row.querySelector(`[data-act=${name}]`); feel("open"); s.q = "";
        const words = (document.querySelector("main") || document.body).textContent.split(/\s+/).length; const left = Math.ceil((words / 220) * (1 - s.read));
        s.left = c.p.inline || !s.links.some((l) => l.el) ? "" : s.read > .98 ? "All read" : `${left} min left`;
        panel.getAnimations().forEach((a) => a.cancel());
        morph(() => { s.open = true; s.page = name; c.refresh(); el.setAttribute("data-open", ""); box.style.height = ""; size(); box.style.width = `${wide()}px`; }, { bounce: first ? .24 : .12, ms: first ? 520 : 380 });
        mark(); panel.scrollTop = 0; animate(panel, "fade", { bounce: 0, ms: 260 });
        animate(panel.firstElementChild, [{ transform: `translateY(${c.p.edge === "top" ? "-" : ""}1.6rem) scale(.97)` }, { transform: "none" }], { bounce: .2, ms: 480 });
        const find = c.$(".lr-bar-find input"); (find && !tiny.matches && matchMedia("(hover:hover)").matches ? find : panel).focus({ preventScroll: true });
      };
      const close = async (refocus = true) => {
        if (!s.open) return; s.open = false; feel("close"); el.removeAttribute("data-open"); c.refresh(); mark();
        if (refocus) (opener?.offsetParent ? opener : row.querySelector("button"))?.focus({ preventScroll: true });
        animate(panel, [{ opacity: 1 }, { opacity: 0 }], { bounce: 0, ms: 200, fill: "forwards" });
        if (await morph(() => { box.style.width = `${s.pill}px`; box.style.height = `${row.offsetHeight}px`; }, { bounce: .2, ms: 440 }) && !s.open) { panel.getAnimations().forEach((a) => a.cancel()); s.page = ""; box.style.height = ""; c.refresh(); fit(); }
      };
      s.toggle = (name, from) => (s.open && (s.page === name || (tiny.matches && name === "contents")) ? close() : open(name, from));
      s.close = close;

      const collect = () => {
        const next = c.p.items.length ? c.p.items.map((l) => ({ ...l, icon: l.icon || guessIcon(l.label), el: byHash(l.href), out: /^https?:/.test(l.href) && !l.href.startsWith(location.origin), subs: [] })) : c.p.inline ? [] : sections();
        const key = JSON.stringify(next, (k, v) => (k === "el" ? undefined : v)); const same = key === s.key; s.key = key; s.links = next; if (same) return;
        active = next.some((l) => l.el) ? -1 : c.p.inline ? 0 : next.findIndex((l) => l.href && l.href[0] !== "#" && new URL(l.href, location).pathname === location.pathname);
        c.refresh(); spy(); fit();
      };
      const spy = () => {
        const max = root.scrollHeight - innerHeight; s.read = max > 4 ? clamp(scrollY / max, 0, 1) : 0; el.style.setProperty("--read", c.p.inline ? 0 : s.read);
        const real = s.links.filter((l) => l.el); if (!real.length) return;
        const i = s.links.indexOf(held || (max > 4 && scrollY >= max - 2 ? real.at(-1) : real.findLast((l) => l.el.getBoundingClientRect().top <= innerHeight * .36)));
        if (i !== active) { active = i; paint(); }
      };
      let queued = 0; c.on(window, "scroll", () => { queued ||= requestAnimationFrame(() => { queued = 0; spy(); }); }, { passive: true });
      /* a picked link stays current until the reader scrolls again themselves */
      let landed = false; const land = debounce(() => { landed = true; }, 160); c.on(window, "scroll", () => { if (landed) held = null; else land(); }, { passive: true });
      s.go = (e, a) => {
        const href = a.getAttribute("href"); const to = byHash(href); const i = s.links.findIndex((l) => l.href === href || l.subs.some((x) => x.href === href));
        if (href[0] === "#") e.preventDefault();
        if (href === "#top" || to) {
          held = s.links[i] || null; landed = false; const behavior = still() ? "auto" : "smooth";
          if (to) to.scrollIntoView({ behavior }); else scrollTo({ top: 0, behavior });
          history.replaceState(null, "", to ? href : location.pathname + location.search); land();
        }
        if (i >= 0 && i !== active && (to || !s.links[i].el)) { active = i; paint(); }
        if (s.open) close(false); c.emit("navigate", { href });
      };

      const tell = () => { if (c.p.inline) return; const at = c.p.edge; root.style.setProperty(`--bar-space-${at}`, `calc(${row.offsetHeight + 24 * unit()}px + var(--safe-${at[0]}))`); root.style.setProperty(`--bar-space-${at === "top" ? "bottom" : "top"}`, "0px"); };
      s.after = (changed) => { prefSync(); mark(); if (changed.has("items")) collect(); if (changed.has("brand") || changed.has("mark")) fit(); if (changed.has("edge")) { tell(); animate(box, [{ transform: `translateY(${c.p.edge === "top" ? "-" : ""}6rem)` }, { transform: "none" }], { bounce: .25, ms: 520 }); } };
      c.cleanup(onSize(el, () => { fit(); tell(); if (s.open) size(); })); c.cleanup(prefs.on(() => requestAnimationFrame(() => { fit(); if (s.open) size(); })));
      c.on(window, "resize", () => { spy(); if (s.open) size(); }); c.on(tiny, "change", () => c.refresh()); c.on(document, "pointerdown", (e) => { if (s.open && !el.contains(e.target)) close(false); });
      c.on(document, "keydown", (e) => { if (e.key === "Escape" && s.open && !e.defaultPrevented && !document.querySelector("dialog:modal")) { e.preventDefault(); close(); } });
      const main = document.querySelector("main"); if (!c.p.inline && main) { const mo = new MutationObserver(debounce(collect, 120)); mo.observe(main, { childList: true, subtree: true }); c.cleanup(() => mo.disconnect()); }
      c.cleanup(() => { if (!c.p.inline) for (const k of ["top", "bottom"]) root.style.removeProperty(`--bar-space-${k}`); });
      collect(); fit(); tell(); LR.ready.then(collect); document.fonts.ready.then(fit);
    },
    update: (c, changed) => c.state.after?.(changed),
    methods: { open: (c, name = "contents") => { if (!c.state.open) c.state.toggle(name); }, close: (c) => c.state.close() },
  });

  const wired = { setup: (c) => { c.state.sync = wirePrefs(c); }, update: (c) => c.state.sync?.() };
  define("settings", { ...wired, host: "lr-surface", props: { title: "Settings" }, render: (c) => html`${head({ title: c.p.title, trail: resetBtn() })}${settingsView()}`, on: { "click [data-act=reset]": () => prefs.reset() } });
  define("palettes", { ...wired, props: { label: "Palette" }, render: (c) => paints(c.p.label) });
  define("theme-toggle", {
    inline: true, props: { label: "Dark theme" },
    render: (c) => html`<button type="button" class="lr-sky" role="switch" data-feel="toggle" aria-label="${c.p.label}" aria-checked="${String(root.dataset.theme === "dark")}"><span class="lr-sky-stars"></span><span class="lr-sky-cloud"></span><span class="lr-sky-orb"></span></button>`,
    on: { "click button": () => prefs.toggle("theme") },
    setup: (c) => onPrefs(c, () => { const was = c.$("button").getAttribute("aria-checked"); c.refresh(); if (c.$("button").getAttribute("aria-checked") !== was) c.emit("change", { value: root.dataset.theme }); }),
  });
};
