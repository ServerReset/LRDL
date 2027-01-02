/* Markup for the shared parts in core/parts.css. Components compose these
   instead of writing their own buttons, rows, avatars or labels. */
import { html, raw, attrs, cx } from "../core/element.js";
import { icon } from "../core/icons.js";
import { initials, toneOf, clock } from "../core/format.js";
import { art } from "./art.js";
export { icon, art };

/** btn({label, icon, trail, tone, variant, size, href, cls, type, act, disabled, aria, data}) */
export function btn(o) {
  const only = !o.label && !o.body; const tag = raw(o.href && !o.disabled ? "a" : "button");
  const at = attrs({ class: cx("lr-btn lr-press", only && "lr-ibtn", o.cls), href: !o.disabled && o.href, target: o.target, rel: o.target === "_blank" && "noopener", type: !o.href && (o.type || "button"), tone: o.tone, size: o.size !== "md" && o.size, variant: o.variant !== "solid" && o.variant, disabled: !o.href && o.disabled, "data-act": o.act, "data-i": o.i, do: o.do, "aria-label": o.aria, "aria-pressed": o.pressed == null ? null : String(o.pressed), "aria-haspopup": o.popup, "aria-expanded": o.popup && "false", "data-feel": o.feel, title: o.title });
  return html`<${tag}${at}>${o.loading ? raw('<i class="lr-spin" aria-hidden="true"></i>') : o.icon && icon(o.icon)}${o.label ? html`<span>${o.label}</span>` : o.body}${o.trail && icon(o.trail)}</${tag}>`;
}
/** ibtn("x", "Close", {…btn}) icon-only button; the label is required */
export const ibtn = (ic, aria, o = {}) => btn({ variant: "ghost", ...o, icon: ic, aria, title: o.title });
/** chip("New", {tone, fill, icon, dot, button, pressed, act}) */
export function chip(label, o = {}) {
  const tag = raw(o.button ? "button" : "span");
  return html`<${tag}${attrs({ class: cx("lr-chip", o.cls), type: o.button && "button", tone: o.tone, fill: o.fill, variant: o.variant, "aria-pressed": o.pressed == null ? null : String(o.pressed), "data-act": o.act, "data-i": o.i, "aria-label": o.aria })}>${o.dot && raw('<i class="lr-dot"></i>')}${o.icon && icon(o.icon)}<span>${label}</span>${o.trail && icon(o.trail)}</${tag}>`;
}
/** tile("house", {tone, size}) icon or emoji or initials in a coloured square */
export const tile = (ic, o = {}) => html`<span${attrs({ class: cx("lr-tile", o.cls), tone: o.tone, size: o.size, "aria-hidden": "true" })}>${icon(ic)}</span>`;
/** avatar("Ada Lovelace", {src, size, status:"online|away|busy|offline", tone}) */
const STATUS = { online: "mint", away: "sun", busy: "bad", offline: "ink" };
export const avatar = (name, o = {}) => html`<span${attrs({ class: "lr-av", size: o.size !== "md" && o.size, tone: o.tone || toneOf(name || "?"), role: o.deco ? null : "img", "aria-label": o.deco ? null : name + (o.status ? `, ${o.status}` : ""), "aria-hidden": o.deco ? "true" : null })}>${o.src ? html`<img src="${o.src}" alt="" loading="lazy">` : initials(name || "?")}${o.status && html`<i class="lr-dot" tone="${STATUS[o.status] || "ink"}"></i>`}</span>`;
/** row({lead, title, sub, trail, href, act, tag}) - lead/trail take markup */
export function row(o) {
  const tag = raw(o.tag || (o.href ? "a" : o.act ? "button" : "div"));
  return html`<${tag}${attrs({ class: cx("lr-row", o.cls), href: o.href, type: o.act && "button", "data-act": o.act, "data-i": o.i, "aria-label": o.aria })}>${o.lead}<span class="lr-row-text"><span class="lr-label">${o.title}</span>${o.sub && html`<span class="lr-meta">${o.sub}</span>`}</span>${o.trail != null && o.trail !== "" && html`<span class="lr-row-trail">${o.trail}</span>`}</${tag}>`;
}
/** head({kicker, title, sub, trail, size}) - the heading block of any surface */
export const head = (o) => (o.title || o.kicker || o.trail ? html`<header class="lr-between lr-head"><div class="lr-stack" style="--g:.25rem">${o.kicker && html`<p class="lr-kicker">${o.kicker}</p>`}${o.title && html`<h${raw(o.level || 3)}${attrs({ class: "lr-title", size: o.size })}>${o.title}</h${raw(o.level || 3)}>`}${o.sub && html`<p class="lr-sub">${o.sub}</p>`}</div>${o.trail && html`<div class="lr-cluster" style="--g:.375rem;flex:none">${o.trail}</div>`}</header>` : "");
/** track(62, {tone, size, label}) progress bar */
export const track = (v, o = {}) => html`<span${attrs({ class: "lr-track", tone: o.tone, size: o.size, role: o.label ? "progressbar" : null, "aria-label": o.label, "aria-valuenow": o.label ? String(Math.round(v)) : null, "aria-valuemin": o.label ? "0" : null, "aria-valuemax": o.label ? "100" : null, style: `--v:${Math.min(100, Math.max(0, +v || 0))}` })}><i></i></span>`;
/** field({id, label, hint, error, required, optional, body, side}) label + control + message */
export const field = (o) => html`<div class="lr-field"${o.error ? raw(" data-invalid") : ""}>${o.label && html`<label class="lr-label" for="${o.id}"${attrs({ id: `${o.id}-label` })}><span>${o.label}${o.required && raw(' <span aria-hidden="true">*</span>')}</span>${o.side}</label>`}${o.body}${o.hint && !o.error && html`<p class="lr-hint" id="${o.id}-hint">${o.hint}</p>`}<p class="lr-error" tone="bad" id="${o.id}-error" role="alert">${o.error && html`${icon("circle-alert")}${o.error}`}</p></div>`;
/** media(src, alt, {seed, ar, cls, kind}) real image, or generated artwork when src is empty */
export const media = (src, alt = "", o = {}) => (src ? html`<img class="${cx("lr-art", o.cls)}" src="${src}" alt="${alt}" loading="lazy" style="--ar:${o.ar || "4/3"}">` : art(o.seed || alt || "lrdl", { ...o, alt }));
/** stars(4.5) */
export const stars = (v, { max = 5, label } = {}) => html`<span class="lr-stars" role="img" aria-label="${label || `${v} out of ${max} stars`}" style="--v:${(Math.min(max, Math.max(0, v)) / max) * 100}%"><span aria-hidden="true">${Array.from({ length: max }, () => icon("star", { fill: true }))}</span><span aria-hidden="true">${Array.from({ length: max }, () => icon("star", { fill: true }))}</span></span>`;
/** empty({icon, title, text, action}) */
export const empty = (o) => html`<div class="lr-empty">${tile(o.icon || "inbox", { size: "lg", tone: o.tone || "sun" })}<p class="lr-title" size="sm">${o.title || "Nothing here yet"}</p>${o.text && html`<p class="lr-sub">${o.text}</p>`}${o.action}</div>`;
export { clock };
