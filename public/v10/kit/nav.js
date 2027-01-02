/* Mechanics shared by navigation and everything that opens: one item grammar,
   menus, tooltips, panes, the gliding indicator and scroll edges. */
import { html, raw, attrs } from "../core/element.js";
import { icon } from "../core/icons.js";
import { openPanel, closePanel, isPanelOpen } from "../core/overlay.js";
import { keyLabel, rtl } from "../core/input.js";
import { onSize, still } from "../core/motion.js";
import { picker } from "./controls.js";

/** one grammar for menus, palettes, sidebars: "label|icon|note|tone|do or href"
    "# Heading"  "-" rule  "> child of the item above"  "[x] check"  "(x) radio"  "~ disabled" */
export const ITEM = ["label", "icon", "note", "tone", "do"];
export function tree(items, path = "") {
  const out = [];
  for (const r of items) {
    let s = String(r.label ?? "").trim(); const deep = s[0] === ">"; if (deep) s = s.slice(1).trim();
    const it = { ...r, kids: [] };
    if (s === "-") it.kind = "rule"; else if (/^#\s/.test(s)) { it.kind = "head"; s = s.slice(2); } else {
      if (s[0] === "~") { it.disabled = true; s = s.slice(1).trim(); }
      const m = s.match(/^([[(])([ x]?)[\])]\s*/); if (m) { it.check = m[1] === "[" ? "checkbox" : "radio"; it.on = m[2] === "x"; s = s.slice(m[0].length); }
    }
    it.label = s; if (/^([/#.]|https?:|mailto:|tel:)/.test(it.do)) { it.href = it.do; it.do = ""; }
    const up = deep && out.at(-1); const into = up && !up.kind ? up.kids : out;
    it.path = `${path}${up && !up.kind ? `${up.path}.` : ""}${into.length}`; into.push(it);
    if (r.items) it.kids = tree(r.items, `${it.path}.`);
  }
  return out;
}
export const at = (t, path) => String(path).split(".").reduce((n, i) => (n.kids || n)[i], t);
export const flat = (t) => t.flatMap((i) => [i, ...flat(i.kids)]);
export const slug = (s) => String(s).trim().toLowerCase().replace(/[^\p{L}\p{N}]+/gu, "-").replace(/^-|-$/g, "");
/** which item a value names: its label, its slug or its number */
export const indexOf = (items, v) => { const i = items.findIndex((x) => x.label === v || slug(x.label) === slug(v)); return v === "" ? 0 : i >= 0 ? i : Math.min(items.length - 1, Math.max(0, parseInt(v, 10) || 0)); };
/** "Delete it? *No undo.*" gives the house italic aside */
export const aside = (s) => String(s).split(/\*([^*]+)\*/).map((x, i) => (i % 2 ? html`<em>${x}</em>` : x));
export const mine = (c, t) => { let x = t?.parentElement; while (x && !x.localName.startsWith("lr-")) x = x.parentElement; return x === c.el; };
export const count = (n, tone) => (n === "" || n == null ? "" : html`<span class="lr-nv-count"${attrs({ tone })}>${n}</span>`);

/* ── menus ──────────────────────────────────────────────────────────── */
export function menu(items, label, id, cls = "") {
  const lead = items.some((i) => i.icon || i.check);
  return html`<div class="lr-nv-pop lr-nv-menu ${cls}" popover="manual" id="${id}"><div class="lr-pop-in" role="menu" tabindex="-1" aria-label="${label || "Menu"}">${items.map((i) => {
    if (i.kind === "rule") return raw("<hr role=\"separator\">"); if (i.kind === "head") return html`<p class="lr-meta lr-menu-head" role="presentation">${i.label}</p>`;
    const tag = raw(i.href && !i.disabled ? "a" : "button"); const role = i.check ? `menuitem${i.check}` : "menuitem";
    return html`<${tag}${attrs({ class: "lr-option", role, tabindex: "-1", type: !i.href && "button", href: !i.disabled && i.href, tone: i.tone, do: !i.disabled && i.do, "data-path": i.path, "aria-disabled": i.disabled && "true", "aria-checked": i.check && String(Boolean(i.on)), "aria-haspopup": i.kids.length > 0 && "menu", "aria-expanded": i.kids.length > 0 && "false" })}>${lead && html`<i class="lr-menu-lead">${i.check ? icon(i.check === "radio" ? "circle-dot" : "check") : i.icon && icon(i.icon)}</i>`}<span>${i.label}</span>${i.kids.length ? html`<i class="lr-flip">${icon("chevron-right")}</i>` : i.note && html`<span class="lr-meta">${keyLabel(i.note).join(/Ctrl|Shift|Alt/.test(keyLabel(i.note)) ? " " : "")}</span>`}</${tag}>`;
  })}</div>${items.filter((i) => i.kids.length).map((i) => menu(i.kids, i.label, `${id}-${i.path.replace(/\./g, "-")}`))}</div>`;
}
/** openMenu(panel, anchor, {pick(path, el), first, …openPanel}) -> close */
export function openMenu(panel, anchor, { pick, first, onClose, ...o }) {
  const list = panel.firstElementChild; let sub = null; let timer = 0; const flipX = rtl(panel) ? "ArrowLeft" : "ArrowRight"; const backX = rtl(panel) ? "ArrowRight" : "ArrowLeft";
  const close = openPanel(panel, anchor, { align: "start", focus: list, ...o, onClose: () => { clearTimeout(timer); shut(); pk.active(null); pk.stop(); off.forEach((f) => f()); onClose?.(); } });
  const shut = () => { sub?.close(false); sub = null; };
  const open = (el, kb) => { if (sub?.el === el) return; shut(); const p = panel.querySelector(`#${CSS.escape(panel.id)}-${el.dataset.path.replace(/\./g, "-")}`); const me = { el }; sub = me; me.close = openMenu(p, el, { side: rtl(panel) ? "left" : "right", gap: 2, quiet: true, first: kb, focus: kb ? undefined : "none", pick: (path, t, keep) => { pick(path, t, keep); if (!keep) close(); }, onClose: () => { if (sub === me) { sub = null; if (isPanelOpen(panel)) list.focus({ preventScroll: true }); } } }); };
  const pk = picker(list, list, { typeahead: true, close: () => close(), pick(el, e) {
    if (e.type === "keydown") { if (el.ariaHasPopup) open(el, true); else el.click(); return; }
    if (el.ariaHasPopup) return open(el);
    const keep = el.role === "menuitemcheckbox" || el.role === "menuitemradio"; pick?.(el.dataset.path, el, keep); if (!keep) close();
  } });
  const listen = (t, type, fn) => { t.addEventListener(type, fn); return () => t.removeEventListener(type, fn); };
  const off = [
    listen(list, "keydown", (e) => { if (e.key === flipX && pk.current?.ariaHasPopup) { e.preventDefault(); open(pk.current, true); } else if (e.key === backX && panel.parentElement.closest(".lr-nv-menu")) { e.preventDefault(); close(); } else if (e.key === "Escape") { e.preventDefault(); e.stopPropagation(); close(); } }),
    listen(list, "pointerover", (e) => { const el = e.target.closest(".lr-option"); if (!el || e.pointerType === "touch") return; clearTimeout(timer); timer = setTimeout(() => { if (!isPanelOpen(panel)) return; if (el.ariaHasPopup) open(el); else shut(); }, sub ? 220 : 90); }),
  ];
  if (first) pk.active(list.querySelector(".lr-option:not([aria-disabled=true])"));
  return close;
}
/** flip a check or radio item in the tree */
export function toggle(t, path) { const i = at(t, path); if (i.check === "checkbox") i.on = !i.on; else { const up = path.includes(".") ? at(t, path.slice(0, path.lastIndexOf("."))).kids : t; for (let k = up.indexOf(i); k >= 0 && !up[k].kind; k--) up[k].on = false; for (let k = up.indexOf(i); k < up.length && !up[k].kind; k++) up[k].on = false; i.on = true; } return i; }

/** opener(c, selector, panel(), open(el, byKeyboard)): a trigger that truly toggles.
    Light dismiss closes the panel on pointerup, before the click arrives. */
export function opener(c, sel, panel, open) {
  let was = false; const hit = (e) => { const t = e.target.closest?.(sel); return t && c.el.contains(t) ? t : null; };
  c.on(c.el, "pointerdown", (e) => { if (hit(e)) was = isPanelOpen(panel()); }, true);
  c.on(c.el, "click", (e) => { const t = hit(e); if (!t) return; const on = e.detail ? was : isPanelOpen(panel()); was = false; if (on) closePanel(panel()); else open(t.matches("button,a") ? t : t.querySelector("button,a[href],[tabindex]") || t, !e.detail); });
  c.on(c.el, "keydown", (e) => { const t = hit(e); if (t && e.key === "ArrowDown" && !isPanelOpen(panel())) { e.preventDefault(); open(t.matches("button,a") ? t : t.querySelector("button,a[href],[tabindex]") || t, true); } });
  c.cleanup(() => { const p = panel(); if (p) closePanel(p); });
}

/* ── press and hold (touch) ─────────────────────────────────────────── */
export function hold(c, fn, ms = 480) { let t = 0; const stop = () => clearTimeout(t); c.on(c.el, "pointerdown", (e) => { stop(); if (e.pointerType !== "mouse") t = setTimeout(() => fn(e), ms); }); for (const k of ["pointerup", "pointercancel", "pointerleave"]) c.on(c.el, k, stop); c.cleanup(stop); }

/* ── tooltip: hover, focus, press and hold. One at a time, warm once shown ── */
let warm = 0; let shown = null;
export function tip(c, sel, make, { side = "top" } = {}) {
  let t = 0; let on = null; const box = Object.assign(document.createElement("div"), { className: "lr-nv-pop lr-hint-pop", role: "tooltip", popover: "manual", id: c.id("tip"), __lr: true }); box.innerHTML = '<div class="lr-pop-in"></div>';
  const hide = () => { clearTimeout(t); if (!on) return; on.removeAttribute("aria-describedby"); on = null; shown = null; warm = Date.now(); closePanel(box); };
  const show = (el) => { const body = make(el); if (!body || on === el || !el.isConnected) return; shown?.(); hide(); if (!box.isConnected) c.el.append(box); box.firstChild.innerHTML = String(body); on = el; shown = hide; const a = el.matches("button,a,input") ? el : el.querySelector("button,a[href],input,[tabindex]") || el; a.setAttribute("aria-describedby", box.id); on = a; openPanel(box, { getBoundingClientRect: () => el.getBoundingClientRect() }, { side, align: "center", manual: true, quiet: true, focus: "none" }); };
  const hit = (e) => e.target.closest?.(sel || "*") && (sel ? e.target.closest(sel) : c.el);
  c.on(c.el, "pointerover", (e) => { const el = hit(e); if (!el || e.pointerType === "touch" || box.contains(e.target)) return; clearTimeout(t); t = setTimeout(show, Date.now() - warm < 400 ? 0 : 380, el); });
  c.on(c.el, "pointerout", (e) => { const el = hit(e); if (el && !el.contains(e.relatedTarget) && e.pointerType !== "touch") hide(); });
  c.on(c.el, "focusin", (e) => { const el = hit(e); if (el && e.target.matches(":focus-visible")) show(el); }); c.on(c.el, "focusout", hide);
  c.on(c.el, "click", (e) => { if (e.detail) hide(); }); c.on(document, "keydown", (e) => { if (e.key === "Escape") hide(); });
  hold(c, (e) => { const el = hit(e); if (el) { show(el); clearTimeout(t); t = setTimeout(hide, 2200); } });
  c.cleanup(() => { hide(); box.remove(); });
  return { show, hide };
}

/* ── glide: one indicator that springs between items. Needs <i class="lr-nv-glide"> ── */
export function glide(c, box, sel) {
  let was = null;
  const sync = (to) => {
    const b = box(); const i = b?.querySelector(":scope > .lr-nv-glide"); if (!i) return; const el = to?.nodeType ? to : b.querySelector(sel); i.toggleAttribute("data-off", !el || !el.offsetParent); if (!el?.offsetParent) return;
    const o = { x: 0, y: 0 }; for (let n = el; n && n !== b; n = n.offsetParent) { o.x += n.offsetLeft; o.y += n.offsetTop; }
    const set = () => { i.style.cssText = `--x:${o.x}px;--y:${o.y}px;--w:${el.offsetWidth}px;--h:${el.offsetHeight}px`; };
    if (was !== i || !to) { i.setAttribute("data-jump", ""); set(); i.offsetWidth; i.removeAttribute("data-jump"); was = i; } else set(); /* eslint-disable-line no-unused-expressions */
  };
  c.cleanup(onSize(c.el, () => sync())); document.fonts?.ready.then(() => c.el.isConnected && sync());
  sync(); return (el) => sync(el === false ? null : el?.nodeType ? el : box()?.querySelector(sel));
}
/** edges(c, scroller()): fade whichever end has more behind it */
export function edges(c, box) {
  const run = () => { const b = box(); if (!b) return; const x = Math.abs(b.scrollLeft); b.toggleAttribute("data-before", x > 2); b.toggleAttribute("data-after", x + b.clientWidth < b.scrollWidth - 2); };
  c.on(c.el, "scroll", run, true); c.cleanup(onSize(c.el, run)); run();
  return (el) => { const b = box(); if (b && el) { const d = el.getBoundingClientRect(); const r = b.getBoundingClientRect(); b.scrollBy({ left: d.left + d.width / 2 - r.left - r.width / 2, behavior: still() ? "auto" : "smooth" }); } run(); };
}
