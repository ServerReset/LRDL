/* What the bar, the settings surface and the palette picker share. */
import { html, raw, attrs } from "../core/element.js";
import { icon } from "./parts.js";
import { PREFS, prefs } from "../core/prefs.js";
import { animate, onSize } from "../core/motion.js";
import { roving } from "../core/input.js";

/** droplet(box, find): the ink pill behind the current item. It stretches
    towards its next home, then pulls itself together. Call sync() on change. */
export function droplet(box, find) {
  const drop = box.querySelector(":scope > .lr-bar-drop"); let key = "";
  const sync = (glide = true) => {
    const el = find(); const cs = getComputedStyle(drop);
    if (!el?.offsetWidth) { drop.style.opacity = 0; key = ""; return; }
    const to = [el.offsetLeft, el.offsetWidth]; if (`${to}` === key) return;
    const from = [parseFloat(cs.left) || 0, parseFloat(cs.width) || 0]; const born = !key; key = `${to}`;
    drop.getAnimations().forEach((a) => a.cancel());
    Object.assign(drop.style, { left: `${to[0]}px`, width: `${to[1]}px`, opacity: 1 });
    if (!glide) return;
    if (born) { animate(drop, "pop"); return; }
    const l = Math.min(from[0], to[0]); const r = Math.max(from[0] + from[1], to[0] + to[1]);
    animate(drop, [{ left: `${from[0]}px`, width: `${from[1]}px` }, { left: `${l}px`, width: `${r - l}px`, transform: "scaleY(.8)", offset: .38 }, { left: `${to[0]}px`, width: `${to[1]}px` }], { ms: 380 });
  };
  return { sync, off: onSize(box, () => sync(false)) };
}
/** seg("theme", [["auto","Auto"]…], value, "Theme"): one choice out of a few */
export const seg = (name, options, value, label) => html`<div class="lr-bar-seg" role="radiogroup" aria-label="${label}" data-seg="${name}"><i class="lr-bar-drop" data-decor></i>${options.map(([v, text, aria]) => html`<button type="button" role="radio"${attrs({ "aria-checked": String(v === value), "aria-label": aria, "data-v": v })}>${text}</button>`)}</div>`;

const title = (s) => s[0].toUpperCase() + s.slice(1);
/** seven paint chips; the chosen one opens up */
export const paints = (label = "Palette") => html`<div class="lr-paints" role="radiogroup" aria-label="${label}" data-seg="palette">${PREFS.palette.map((p) => html`<button type="button" class="lr-paint" role="radio" data-palette="${p}" data-theme="${document.documentElement.dataset.theme}" data-v="${p}" aria-checked="${String(p === prefs.get("palette"))}" aria-label="${title(p)}"><span>${title(p)}</span></button>`)}</div>`;

/* [label, icon, pref, on, off] */
const SWITCHES = [["Glass", "droplet", "glass", "full", "solid"], ["Motion", "wind", "motion", "full", "off"], ["Haptics", "vibrate", "haptics", "on", "off"], ["Sound", "volume-2", "sound", "on", "off"], ["Contrast", "contrast", "contrast", "more", "normal"], ["Plain type", "type", "font", "plain", "brand"]];
const line = (label, control) => html`<div class="lr-set-line"><span class="lr-label" aria-hidden="true">${label}</span>${control}</div>`;
export const isDefault = () => Object.entries(prefs.all()).every(([k, v]) => v === PREFS[k][0]);
/** the whole settings page. edge: "top" | "bottom" adds the bar's own row */
export const settingsView = (edge) => html`<div class="lr-set">
  ${paints()}
  ${line("Theme", seg("theme", [["auto", "Auto"], ["light", "Light"], ["dark", "Dark"]], prefs.all().theme, "Theme"))}
  ${line("Text", seg("text", ["sm", "md", "lg", "xl"].map((v, i) => [v, raw(`<span style="font-size:${.82 + i * .2}rem">A</span>`), ["Small", "Normal", "Large", "Largest"][i]]), prefs.get("text"), "Text size"))}
  ${line("Viewing", seg("distance", [["near", "Near"], ["far", "Across the room"]], prefs.get("distance") === "far" ? "far" : "near", "Viewing distance"))}
  ${edge && line("Bar", seg("edge", [["top", "Top"], ["bottom", "Bottom"]], edge, "Bar position"))}
  <div class="lr-toggles">${SWITCHES.map(([label, ic, k, on, off]) => html`<button type="button" class="lr-bar-toggle" role="switch" aria-checked="${String(prefs.get(k) !== off)}" data-feel="toggle" data-flip="${k}|${on}|${off}">${icon(ic)}<span>${label}</span></button>`)}</div>
</div>`;

/** call fn when a preference changes, or the page flips data-theme by itself */
export function onPrefs(c, fn) { c.cleanup(prefs.on(fn)); const mo = new MutationObserver(fn); mo.observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme"] }); c.cleanup(() => mo.disconnect()); }
/** wire every [data-seg] and [data-flip] under c.el. Returns sync(), to call after a render */
export function wirePrefs(c, other = {}) {
  const live = new Map();
  const choose = (b) => { const k = b.closest("[data-seg]").dataset.seg; if (b.getAttribute("aria-checked") !== "true") (other[k] || ((v) => prefs.set(k, v)))(b.dataset.v); };
  c.on(c.el, "click", (e) => {
    const b = e.target.closest("[data-seg] > [role=radio]"); if (b) choose(b);
    const f = e.target.closest("[data-flip]"); if (f) { const [k, on, off] = f.dataset.flip.split("|"); prefs.set(k, f.getAttribute("aria-checked") === "true" ? off : on); }
  });
  const sync = () => {
    for (const [box, w] of live) if (!box.isConnected) { w.stop(); live.delete(box); }
    for (const box of c.$$("[data-seg]")) {
      if (!live.has(box)) { const d = box.querySelector(".lr-bar-drop") && droplet(box, () => box.querySelector("[aria-checked=true]")); const r = roving(box, "[role=radio]", { axis: "x", current: "[aria-checked=true]", onMove: choose }); live.set(box, { d, r, stop() { d?.off(); r(); } }); d?.sync(false); }
      const w = live.get(box); w.d?.sync(); w.r.sync(box.querySelector("[aria-checked=true]"));
    }
  };
  onPrefs(c, () => c.refresh()); c.cleanup(() => live.forEach((w) => w.stop())); sync();
  return sync;
}

const ICONS = { house: "home|start|welcome|overview|intro", info: "about|story", folder: "work|project|portfolio|case", tag: "pric|plan|cost", mail: "contact|mail|hello|touch", users: "team|people|who|crew", "circle-help": "faq|help|question|answer|support", newspaper: "blog|news|journal|post|writing", image: "photo|gallery|picture|look", "chart-column": "number|stat|data|metric|chart|result", "book-open": "doc|guide|read|learn|rule|how", calendar: "event|date|calendar|schedule|when", "map-pin": "map|where|find|visit|location|travel", utensils: "food|menu|eat|recipe|kitchen", "shopping-bag": "shop|store|product|buy", star: "review|feature|best|highlight", music: "music|listen|song|sound", shield: "privacy|security|safe|legal|terms", download: "install|download|get", layers: "component|part|block", "sliders-horizontal": "setting|option|custom" };
/** an icon for a section name, or its first letter when nothing fits */
export const guessIcon = (label) => Object.keys(ICONS).find((k) => new RegExp(`\\b(${ICONS[k]})`, "i").test(label)) || (label[0] || "").toUpperCase();
