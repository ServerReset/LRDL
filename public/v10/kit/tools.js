/* Mechanics shared by the app-building tools: toolbars, undo, one-off menus. */
import { html, attrs, cx } from "../core/element.js";
import { ibtn, icon } from "./parts.js";
import { openPanel } from "../core/overlay.js";
import { glass } from "../core/glass.js";
import { unit } from "../core/motion.js";
import { roving, keyLabel, drag, clamp, snap, rtl } from "../core/input.js";
import { feel } from "../core/feel.js";
import { picker } from "./controls.js";

export const tool = (ic, aria, act, o = {}) => ibtn(ic, aria, { size: "sm", act, title: aria, ...o });
export const toolbar = (label, body, cls) => html`<div class="${cx("lr-tools", cls)}" role="toolbar" aria-label="${label}">${body}</div>`;
/** glide arrow keys through every toolbar and cut real glass for the floating ones */
export function bars(c) { for (const b of c.$$(".lr-tools")) { c.cleanup(roving(b, "button,[role=slider]", { axis: "x" })); if (b.matches(".lr-dock")) c.cleanup(glass(b)); } }
export const mod = (e) => e.ctrlKey || e.metaKey;

/** past(get, set): undo over cheap snapshots. Call push() after a change. */
export function past(get, set, changed) {
  let now = get(); const back = []; const ahead = [];
  const go = (from, to) => { if (!from.length) return false; to.push(now); now = from.pop(); set(now); feel("tick"); changed?.(); return true; };
  return { push() { const v = get(); if (v === now) return false; back.push(now); if (back.length > 200) back.shift(); now = v; ahead.length = 0; changed?.(); return true; }, undo: () => go(back, ahead), redo: () => go(ahead, back), reset() { now = get(); back.length = ahead.length = 0; changed?.(); }, get back() { return back.length > 0; }, get ahead() { return ahead.length > 0; },
    /** true when the key was an undo or redo */
    key(e) { const k = e.key.toLowerCase(); if (!mod(e) || (k !== "z" && k !== "y")) return false; e.preventDefault(); (k === "y" || e.shiftKey ? this.redo : this.undo)(); return true; } };
}

/** choose(anchor, [{label, icon, note, tone, on, run, disabled} | "-"], {label, pick(i, item)}): a glass menu built for one use */
let last = { anchor: null, at: 0 };
export function choose(anchor, items, { label = "Options", pick, onClose, ...o } = {}) {
  if (anchor.nodeType && last.anchor === anchor && performance.now() - last.at < 250) return () => {};
  const radio = items.some((i) => i.on != null);
  const box = document.createElement("div");
  box.innerHTML = html`<div class="lr-choose" role="menu" tabindex="-1" aria-label="${label}">${items.map((i, k) => (i === "-" ? html`<hr>` : html`<button type="button"${attrs({ class: "lr-option", role: radio ? "menuitemradio" : "menuitem", tabindex: "-1", "data-k": String(k), "aria-checked": radio && String(Boolean(i.on)), "aria-disabled": i.disabled && "true", tone: i.tone })}>${i.icon && icon(i.icon)}<span>${i.label}</span>${i.note && html`<span class="lr-meta">${/\+/.test(i.note) ? keyLabel(i.note).join(" ") : i.note}</span>`}${i.on && icon("check")}</button>`))}</div>`;
  (anchor.closest?.("dialog") || document.body).append(box);
  const list = box.firstChild; const back = anchor.nodeType ? anchor : document.activeElement;
  const close = openPanel(box, anchor, { focus: list, ...o, onClose: () => { pk.stop(); last = { anchor, at: performance.now() }; if (box.contains(document.activeElement)) back?.focus?.({ preventScroll: true }); setTimeout(() => box.remove()); onClose?.(); } });
  const pk = picker(list, list, { typeahead: true, close: () => close(), pick: (el) => { const i = items[el.dataset.k]; feel("select"); close(); i.run?.(); pick?.(+el.dataset.k, i); } });
  pk.active(list.querySelector("[aria-checked=true]") || (anchor.nodeType ? list.querySelector(".lr-option:not([aria-disabled=true])") : null));
  return close;
}
/** save a blob or data URL under a name */
export function download(name, data) { const url = data instanceof Blob ? URL.createObjectURL(data) : data; Object.assign(document.createElement("a"), { href: url, download: name }).click(); if (data instanceof Blob) setTimeout(() => URL.revokeObjectURL(url), 4000); }
/** the computed value of a token, as a canvas can use it */
export const ink = (el, name) => getComputedStyle(el).getPropertyValue(name).trim();
/** onTheme(c, fn): canvases read tokens, so they repaint when the palette changes */
export function onTheme(c, fn) { const m = new MutationObserver(() => requestAnimationFrame(fn)); m.observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme", "data-palette", "style"] }); c.cleanup(() => m.disconnect()); }
/** scrub(el, {get, set(v, final), min, max, step, text}): a number you pull sideways, type-free */
export function scrub(el, { get, set, min, max, step = 1, px = 4, text }) {
  let v0 = 0; const sync = () => { el.setAttribute("aria-valuemin", min); el.setAttribute("aria-valuemax", max); el.setAttribute("aria-valuenow", get()); if (text) el.setAttribute("aria-valuetext", text(get())); }; el.setAttribute("role", "slider"); el.tabIndex = 0;
  const put = (v, final) => { v = clamp(snap(v, step, min), min, max); if (v !== get()) { set(v, final); feel("tick"); } else if (final) set(v, true); sync(); }; sync();
  const off = drag(el, { start: () => { el.focus({ preventScroll: true }); v0 = get(); }, move: ({ dx, dy }) => put(v0 + Math.round((dx * (rtl(el) ? -1 : 1) - dy) / (px * unit())) * step), end: () => put(get(), true) }, { threshold: 0 });
  el.addEventListener("keydown", (e) => { const d = { ArrowUp: 1, ArrowRight: rtl(el) ? -1 : 1, ArrowDown: -1, ArrowLeft: rtl(el) ? 1 : -1, PageUp: 10, PageDown: -10 }[e.key]; const to = d ? get() + d * step : e.key === "Home" ? min : e.key === "End" ? max : null; if (to == null) return; e.preventDefault(); put(to, true); });
  return Object.assign(off, { sync });
}
