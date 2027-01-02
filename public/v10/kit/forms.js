/* What every form control shares: label and message wiring, validation, the
   value contract, dropdowns, option lists, sliding thumbs and pill sliders. */
import { define, html, attrs, cx } from "../core/element.js";
import { field, icon } from "./parts.js";
import { range } from "./controls.js";
import { openPanel } from "../core/overlay.js";
import { drag, clamp, snap, rtl, match } from "../core/input.js";
import { onSize, unit } from "../core/motion.js";
import { feel } from "../core/feel.js";

/* ── control.define(): define() plus label, hint, error, required, disabled, name ──
   body(c)      markup under the label          side(c)  small text beside the label
   ask          what a required, empty control says
   problem(c)   message when filled in wrongly   blank(c) is it empty?
   read(c)      what a form collects             target   what focus() focuses   */
const BASE = { label: "", hint: "", error: "", message: "", name: "", required: false, disabled: false, aria: "" };
function defineControl(tag, { props = {}, body, side, ask = "This one needs an answer", problem, blank = (c) => !c.p.value?.length, read = (c) => c.p.value, target = "input,button,[tabindex]", bare, setup, methods = {}, ...rest }) {
  const check = (c) => {
    if (c.p.disabled) return "";
    const empty = blank(c);
    if (empty && !c.p.required) return "";
    const m = empty ? (typeof ask === "function" ? ask(c) : ask) : problem?.(c);
    return m ? c.p.message || m : "";
  };
  define(tag, {
    reflect: ["disabled"],
    props: { ...BASE, ...props },
    render: (c) => field({ id: c.id("in"), label: !bare && c.p.label, hint: !bare && c.p.hint, error: c.p.error, required: c.p.required, side: side?.(c), body: body(c) }),
    setup: (c) => {
      const checked = c.p.checked;
      const redo = (final) => { if (c.p.error || (final && !blank(c))) c.set({ error: check(c) }); };
      c.on(c.el, "input", () => redo(false)); c.on(c.el, "change", () => redo(true));
      /* labels only reach native inputs; send the rest to the real focus target */
      c.on(c.el, "click", (e) => { const l = e.target.closest(".lr-field > .lr-label"); if (l && l.parentNode.parentNode === c.el && !l.control) c.el.focus(); });
      const form = c.el.closest("form"); if (form) c.on(form, "reset", () => c.set({ error: "", ..."checked" in props && { checked } }));
      return setup?.(c);
    },
    methods: {
      /** validate() -> "" or the message now shown */
      validate: (c) => { const error = check(c); c.set({ error }); return error; },
      read,
      focus: (c, o) => { const all = c.$$(target); (all.find((x) => x.tabIndex >= 0 && x.type !== "hidden" && x.offsetParent) || all[0])?.focus(o); },
      ...methods,
    },
    ...rest,
  });
}
export const control = { define: defineControl };
const short = (c) => { const l = c.p.label.trim(); return l && !/\?$/.test(l) && l.split(/\s+/).length <= 3 ? (/^[A-Z][a-z]/.test(l) ? l[0].toLowerCase() + l.slice(1) : l).replace(/^your /, "") : ""; };
/** askFor("Enter")(c) -> "Enter your full name" */
export const askFor = (verb) => (c) => { const l = short(c); return l ? `${verb} your ${l}` : "This one needs an answer"; };
/** names a control for assistive tech. group: the label cannot reach it natively;
    suffix: ids of text inside that is part of the name, like a select's current value */
export const named = (c, { group, fallback = "Value", suffix = "" } = {}) => {
  const id = c.id("in"); const p = c.p;
  return { "aria-labelledby": group && (p.label || suffix) ? cx(p.label ? `${id}-label` : id, suffix && suffix.split(" ").map((x) => `${id}-${x}`)) : null, "aria-label": p.label ? null : p.aria || p.placeholder || fallback, "aria-describedby": cx(p.hint && !p.error && `${id}-hint`, p.error && `${id}-error`), "aria-invalid": p.error && !group ? "true" : null };
};
export const hidden = (c, v = c.p.value) => c.p.name && !c.p.disabled && (Array.isArray(v) ? v : [v]).map((x) => html`<input type="hidden" name="${c.p.name}" value="${x}">`);
/** commit(c, {value}, final): store, then speak like a native control */
export const commit = (c, patch, final = true) => { c.set(patch); c.emit("input"); if (final) c.emit("change"); };
/** typed text inside a panel is private: it must not look like our own input event */
export const hush = (c, el) => { for (const t of ["input", "change"]) c.on(el, t, (e) => e.stopPropagation()); };
/** keep a native input in step with the prop without moving the caret */
export const sync = (c, input, v = c.p.value) => { if (input && input.value !== String(v)) input.value = v; };

/* ── options: select, combobox, tags, checks, radios, segmented ─────── */
export const many = (v) => (Array.isArray(v) ? v.map(String) : String(v ?? "").split(/[;,\n]/).map((x) => x.trim()).filter(Boolean));
export const valueOf = (o) => String(o.value !== "" && o.value != null ? o.value : o.label);
export const find = (items, q) => (q ? items.map((o) => [match(q, `${o.label} ${o.sub || ""}`), o]).filter((x) => x[0]).sort((a, b) => b[0] - a[0]).map((x) => x[1]) : items);
const option = (o, on) => html`<div class="lr-option" role="option" aria-selected="${String(on)}" data-value="${valueOf(o)}" data-key="${valueOf(o)}">${o.icon && icon(o.icon)}<span>${o.label}${o.sub && html`<span class="lr-meta">${o.sub}</span>`}</span>${on && icon("check")}</div>`;
export const options = (items, chosen) => {
  const groups = new Map(); for (const o of items) groups.set(o.group || "", [...(groups.get(o.group || "") || []), o]);
  const lines = (l) => l.map((o) => option(o, chosen.includes(valueOf(o))));
  return [...groups].map(([g, l]) => (g ? html`<div role="group" aria-label="${g}" data-key="g-${g}"><p class="lr-meta lr-menu-group" aria-hidden="true">${g}</p>${lines(l)}</div>` : lines(l)));
};

/** dropdown(c, {anchor, panel, trigger, match, focus, onOpen, onClose}) -> {open, close, isOpen}
    A glass panel that belongs to the control: typing in the field keeps it open. */
export function dropdown(c, { anchor, panel, trigger = anchor, match: same, focus = "none", onOpen, onClose }) {
  let shut = null;
  /* on a watch-sized screen there is no room beside the field, so the panel takes the whole screen */
  const where = () => (innerHeight < 300 * unit() ? { left: 0, right: innerWidth, top: 0, bottom: 0, width: innerWidth, height: 0 } : anchor.getBoundingClientRect());
  const close = (refocus = true) => { if (!shut) return; const inside = panel.contains(document.activeElement); const s = shut; shut = null; s(false); if (refocus && inside) trigger.focus({ preventScroll: true }); };
  const open = () => {
    if (shut || c.p.disabled) return;
    onOpen?.();
    shut = openPanel(panel, { getBoundingClientRect: where }, { manual: true, match: same, gap: 6, focus: typeof focus === "function" ? focus() : focus, onClose: () => { shut = null; trigger.setAttribute("aria-expanded", "false"); onClose?.(); } });
    trigger.setAttribute("aria-expanded", "true");
  };
  c.on(document, "pointerdown", (e) => { if (shut && !c.el.contains(e.target)) close(false); });
  c.on(c.el, "focusout", (e) => { if (shut && e.relatedTarget && !c.el.contains(e.relatedTarget)) close(false); });
  c.on(c.el, "keydown", (e) => { if (e.key === "Escape" && shut) { e.preventDefault(); e.stopPropagation(); close(); trigger.focus(); } });
  c.cleanup(() => close(false));
  return { open, close, get isOpen() { return Boolean(shut); } };
}

/** glide(c, box, sel): an .lr-glide inside box springs to whatever matches sel */
export function glide(c, box, sel) {
  const it = box.querySelector(".lr-glide");
  const put = () => { const t = box.querySelector(sel); it.toggleAttribute("data-off", !t); if (!t) return; for (const [k, v] of [["--x", t.offsetLeft], ["--y", t.offsetTop], ["--w", t.offsetWidth], ["--hh", t.offsetHeight]]) it.style.setProperty(k, `${v}px`); if (!it.hasAttribute("data-on")) requestAnimationFrame(() => requestAnimationFrame(() => it.setAttribute("data-on", ""))); };
  c.cleanup(onSize(box, put)); put(); return put;
}

/* ── pill sliders: the thumb carries its own value ────────────────────
   One or two thumbs. Each thumb's inner edge sits exactly on its value, so two
   can meet but never overlap. */
export const rail = (c, thumbs, { width, above, cls } = {}) => { const { min, max } = c.p; return html`<div class="${cx("lr-rail", cls)}" data-n="${thumbs.length}" aria-disabled="${String(c.p.disabled)}" style="--tw:${width};${thumbs.map((t, i) => `--v${i}:${(clamp(t.v, min, max) - min) / (max - min || 1)}`).join(";")}">${above}<span class="lr-track" aria-hidden="true"><i></i></span>${thumbs.map((t, i) => html`<span class="lr-thumb lr-press" role="slider" tabindex="0" aria-valuenow="${t.v}" data-t="${i}"${attrs({ id: i ? null : c.id("in"), "aria-disabled": String(c.p.disabled), ...t.aria })}>${t.body}</span>`)}<i class="lr-key" hidden></i></div>`; };
export function slide(c, { get, set, text }) {
  const box = c.$(".lr-rail"); const key = c.$(".lr-key"); const thumbs = c.$$(".lr-thumb"); const n = thumbs.length;
  const lim = n > 1 ? [[() => c.p.min, () => get()[1]], [() => get()[0], () => c.p.max]] : [[() => c.p.min, () => c.p.max]];
  const at = (i, v, final) => { const a = [...get()]; a[i] = v; set(a, final); };
  const rs = thumbs.map((thumb, i) => range(key, { thumb, min: lim[i][0], max: lim[i][1], step: () => c.p.step, get: () => get()[i], set: (v, f) => at(i, v, f), text }));
  rs.forEach((r) => c.cleanup(r));
  let i = 0; let off = 0; let was = 0;
  const value = (x) => { const r = box.getBoundingClientRect(); const tw = thumbs[i].offsetWidth; let px = x - off - r.left; if (rtl(box)) px = r.width - px; const { min, max, step } = c.p; const k = (px - tw * (i ? 1.5 : .5)) / (r.width - tw * n); return clamp(snap(min + clamp(k, 0, 1) * (max - min), step, min), lim[i][0](), lim[i][1]()); };
  const move = (x) => { const v = value(x); if (v === get()[i]) return; at(i, v, false); feel(v === c.p.min || v === c.p.max ? "select" : "tick"); };
  c.cleanup(drag(box, { start: (e) => {
    if (c.p.disabled) return false;
    const mid = (t) => { const r = t.getBoundingClientRect(); return r.left + r.width / 2; };
    const held = e.target.closest(".lr-thumb"); i = held ? thumbs.indexOf(held) : n > 1 && Math.abs(mid(thumbs[1]) - e.clientX) < Math.abs(mid(thumbs[0]) - e.clientX) ? 1 : 0;
    off = held ? e.clientX - mid(held) : 0; was = get()[i]; thumbs[i].focus({ preventScroll: true }); thumbs[i].setAttribute("data-held", ""); if (!held) move(e.clientX);
  }, move: ({ x }) => move(x), end: () => { thumbs[i].removeAttribute("data-held"); if (get()[i] !== was) c.emit("change"); } }, { threshold: 0 }));
  return () => rs.forEach((r) => r.sync());
}

/* ── colour maths ───────────────────────────────────────────────────── */
export const toHex = (h, s, v) => { const f = (n) => { const k = (n + h / 60) % 6; return Math.round((v - v * s * Math.max(0, Math.min(k, 4 - k, 1))) * 255).toString(16).padStart(2, "0"); }; return `#${f(5)}${f(3)}${f(1)}`; };
export const toHsv = (hex) => { const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255); const v = Math.max(r, g, b); const d = v - Math.min(r, g, b); const h = d && (v === r ? (g - b) / d : v === g ? 2 + (b - r) / d : 4 + (r - g) / d) * 60; return [(h + 360) % 360, v && d / v, v]; };
/** any CSS colour the browser understands -> #rrggbb, or "" */
let dab;
export const parseColor = (s) => { s = String(s).trim(); if (/^([\da-f]{3}|[\da-f]{6})$/i.test(s)) s = `#${s}`; if (/^#[\da-f]{6}$/i.test(s)) return s.toLowerCase(); if (!s || !CSS.supports("color", s)) return ""; dab ||= document.createElement("canvas").getContext("2d", { willReadFrequently: true }); dab.fillStyle = s; dab.fillRect(0, 0, 1, 1); return `#${[...dab.getImageData(0, 0, 1, 1).data].slice(0, 3).map((x) => x.toString(16).padStart(2, "0")).join("")}`; };

/* ── reading times the way people type them ─────────────────────────── */
export const h12 = () => new Intl.DateTimeFormat(document.documentElement.lang || undefined, { hour: "numeric" }).resolvedOptions().hour12;
/** parseTime("9:30pm" | "930" | "noon") -> "21:30" or "" */
export function parseTime(s) {
  s = s.trim().toLowerCase(); if (s === "noon") return "12:00"; if (s === "midnight") return "00:00";
  const m = s.match(/^(\d{1,2})(?:[:.h\s]?(\d{2}))?\s*(a|p)?\.?m?\.?$/); if (!m) return "";
  let h = +m[1]; const min = +(m[2] || 0); if (m[3]) { if (h > 12) return ""; h = (h % 12) + (m[3] === "p" ? 12 : 0); }
  return h < 24 && min < 60 ? `${String(h).padStart(2, "0")}:${String(min).padStart(2, "0")}` : "";
}
