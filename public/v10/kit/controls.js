/* Behaviours behind interactive components. */
import { drag, clamp, snap, rtl, match } from "../core/input.js";
import { feel } from "../core/feel.js";

/** range(track, {get, set(v, final), min, max, step, thumb, axis, text})
    Turns `thumb` into an ARIA slider driven by pointer on `track` and keys.
    min/max/step may be functions. Used by sliders, seek bars, compare, dials. */
export function range(track, { get, set, min = 0, max = 100, step = 1, thumb, axis = "x", text, label }) {
  const val = (x) => (typeof x === "function" ? x() : x);
  const sync = () => { const v = get(); thumb.setAttribute("aria-valuemin", val(min)); thumb.setAttribute("aria-valuemax", val(max)); thumb.setAttribute("aria-valuenow", v); if (text) thumb.setAttribute("aria-valuetext", text(v)); };
  thumb.setAttribute("role", "slider"); if (!thumb.hasAttribute("tabindex")) thumb.tabIndex = 0; if (label) thumb.setAttribute("aria-label", label); if (axis === "y") thumb.setAttribute("aria-orientation", "vertical"); sync();
  const put = (v, final) => { const lo = val(min); const hi = val(max); v = clamp(snap(v, val(step), lo), lo, hi); const was = get(); if (v !== was) { set(v, final); feel(v === lo || v === hi ? "select" : "tick"); sync(); } else if (final) set(v, true); };
  const at = (e) => { const r = track.getBoundingClientRect(); let k = axis === "y" ? 1 - (e.clientY - r.top) / r.height : (e.clientX - r.left) / r.width; if (axis === "x" && rtl(track)) k = 1 - k; return val(min) + clamp(k, 0, 1) * (val(max) - val(min)); };
  const stop = drag(track, { start: (e) => { if (track.closest("[aria-disabled=true],[data-disabled]")) return false; put(at(e)); thumb.focus({ preventScroll: true }); }, move: ({ e }) => put(at(e)), end: () => put(get(), true) }, { threshold: 0 });
  const key = (e) => {
    if (thumb.getAttribute("aria-disabled") === "true") return;
    const s = val(step) || (val(max) - val(min)) / 100; const big = Math.max(s, (val(max) - val(min)) / 10); const d = rtl(track) && axis === "x" ? -1 : 1;
    const to = { ArrowRight: get() + s * d, ArrowLeft: get() - s * d, ArrowUp: get() + s, ArrowDown: get() - s, PageUp: get() + big, PageDown: get() - big, Home: val(min), End: val(max) }[e.key];
    if (to === undefined) return; e.preventDefault(); put(to, true);
  };
  thumb.addEventListener("keydown", key);
  return Object.assign(() => { stop(); thumb.removeEventListener("keydown", key); }, { sync });
}

/** picker(input, list, {pick(el), close()}) - active-descendant keyboard for
    menus, selects, comboboxes, command palettes. Options are [role=option|menuitem…].
    Focus stays on `input`. Returns {active(el), move(d), reset(), stop()} */
export function picker(input, list, { pick, close, sel = "[role=option],[role=menuitem],[role=menuitemradio],[role=menuitemcheckbox]", typeahead = false } = {}) {
  const all = () => [...list.querySelectorAll(sel)].filter((o) => !o.hidden && o.getAttribute("aria-disabled") !== "true");
  let cur = null; let typed = ""; let t = 0;
  const active = (el, scroll = true) => { cur?.removeAttribute("data-active"); cur = el || null; if (cur) { cur.id ||= `o-${Math.random().toString(36).slice(2, 8)}`; cur.setAttribute("data-active", ""); input.setAttribute("aria-activedescendant", cur.id); if (scroll) cur.scrollIntoView({ block: "nearest" }); } else input.removeAttribute("aria-activedescendant"); };
  const move = (d) => { const o = all(); if (!o.length) return; const i = o.indexOf(cur); active(o[i < 0 ? (d > 0 ? 0 : o.length - 1) : (i + d + o.length) % o.length]); feel("tick"); };
  const key = (e) => {
    const k = e.key;
    if (k === "ArrowDown") { e.preventDefault(); move(1); } else if (k === "ArrowUp") { e.preventDefault(); move(-1); } else if (k === "Home" && typeahead) { e.preventDefault(); active(all()[0]); } else if (k === "End" && typeahead) { e.preventDefault(); active(all().at(-1)); } else if (k === "Enter" || (k === " " && typeahead && !typed)) { if (cur?.isConnected) { e.preventDefault(); pick?.(cur, e); } } else if (k === "Tab") close?.(); else if (typeahead && k.length === 1 && !e.ctrlKey && !e.metaKey) { e.preventDefault(); clearTimeout(t); typed += k; t = setTimeout(() => { typed = ""; }, 600); const hit = all().find((o) => match(typed, o.textContent.trim()) === 100); if (hit) active(hit); }
  };
  const over = (e) => { const o = e.target.closest(sel); if (o && o !== cur && list.contains(o) && o.getAttribute("aria-disabled") !== "true") active(o, false); };
  const click = (e) => { const o = e.target.closest(sel); if (o && list.contains(o) && o.getAttribute("aria-disabled") !== "true") pick?.(o, e); };
  input.addEventListener("keydown", key); list.addEventListener("pointermove", over); list.addEventListener("click", click);
  return { active, move, get current() { return cur; }, reset: () => active(null), stop() { input.removeEventListener("keydown", key); list.removeEventListener("pointermove", over); list.removeEventListener("click", click); } };
}
