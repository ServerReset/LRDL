/* Pointer, keyboard and list behaviour shared by every control. */
import { feel } from "./feel.js";
import { flip } from "./motion.js";
export const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
export const snap = (v, step, min = 0) => { const d = (String(step).split(".")[1] || "").length; return step > 0 ? +(Math.round((v - min) / step) * step + min).toFixed(Math.max(d, (String(min).split(".")[1] || "").length)) : v; };
export const rtl = (el) => getComputedStyle(el).direction === "rtl";

/** drag(el, {start(e)->false to ignore, move({dx,dy,x,y,vx,vy,e}), end(same)}, {axis})
    One pointer, captured, with velocity (px/ms). Sets [data-dragging]. */
export function drag(el, { start, move, end }, { threshold = 3, axis } = {}) {
  let s = null;
  /* the window hears a fast flick that leaves el before capture starts */
  const listen = (fn) => { window[fn]("pointermove", onMove); window[fn]("pointerup", up); window[fn]("pointercancel", up); };
  const down = (e) => {
    if (e.button || s) return;
    if (start?.(e) === false) return;
    s = { id: e.pointerId, x: e.clientX, y: e.clientY, lx: e.clientX, ly: e.clientY, t: e.timeStamp, vx: 0, vy: 0, on: threshold === 0 }; listen("addEventListener");
    if (s.on) { el.setPointerCapture(s.id); el.setAttribute("data-dragging", ""); }
  };
  const info = (e) => ({ dx: e.clientX - s.x, dy: e.clientY - s.y, x: e.clientX, y: e.clientY, vx: s.vx, vy: s.vy, e });
  const onMove = (e) => {
    if (!s || e.pointerId !== s.id) return;
    if (!s.on) {
      const ax = Math.abs(e.clientX - s.x); const ay = Math.abs(e.clientY - s.y);
      if (Math.max(ax, ay) < threshold) return;
      if ((axis === "x" && ay > ax) || (axis === "y" && ax > ay)) { s = null; listen("removeEventListener"); return; }
      s.on = true; el.setPointerCapture(s.id); el.setAttribute("data-dragging", "");
    }
    const dt = Math.max(1, e.timeStamp - s.t);
    s.vx = s.vx * .6 + ((e.clientX - s.lx) / dt) * .4; s.vy = s.vy * .6 + ((e.clientY - s.ly) / dt) * .4;
    s.lx = e.clientX; s.ly = e.clientY; s.t = e.timeStamp;
    move?.(info(e));
  };
  const up = (e) => {
    if (!s || e.pointerId !== s.id) return;
    const was = s; if (e.timeStamp - s.t > 90) { s.vx = 0; s.vy = 0; }
    const i = info(e); s = null; listen("removeEventListener"); el.removeAttribute("data-dragging");
    if (was.on) { if (threshold) el.addEventListener("click", (c) => { c.stopPropagation(); c.preventDefault(); }, { capture: true, once: true, signal: AbortSignal.timeout(60) }); end?.(i); }
  };
  el.addEventListener("pointerdown", down);
  return () => { el.removeEventListener("pointerdown", down); listen("removeEventListener"); };
}

/** roving(container, selector, {axis:"x"|"y"|"both", onMove(el), loop}): arrow keys + one tab stop */
export function roving(box, sel, { axis = "both", onMove, loop = true, current } = {}) {
  const items = () => [...box.querySelectorAll(sel)].filter((x) => !x.disabled && x.getAttribute("aria-disabled") !== "true" && x.offsetParent !== null);
  const sync = (active) => { const all = items(); const a = active || (current && all.find((x) => x.matches(current))) || all.find((x) => x.tabIndex === 0) || all[0]; for (const x of box.querySelectorAll(sel)) x.tabIndex = x === a ? 0 : -1; };
  const key = (e) => {
    const t = e.target.closest(sel); if (!t || e.defaultPrevented) return;
    const all = items(); const i = all.indexOf(t); const flipX = rtl(box) ? -1 : 1; let j = null;
    if (axis !== "y" && e.key === "ArrowRight") j = i + flipX; if (axis !== "y" && e.key === "ArrowLeft") j = i - flipX;
    if (axis !== "x" && e.key === "ArrowDown") j = i + 1; if (axis !== "x" && e.key === "ArrowUp") j = i - 1;
    if (e.key === "Home") j = 0; if (e.key === "End") j = all.length - 1;
    if (j === null || !all.length) return;
    e.preventDefault(); j = loop ? (j + all.length) % all.length : clamp(j, 0, all.length - 1);
    sync(all[j]); all[j].focus(); onMove?.(all[j], j);
  };
  const focus = (e) => { const t = e.target.closest(sel); if (t) sync(t); };
  box.addEventListener("keydown", key); box.addEventListener("focusin", focus); sync();
  return Object.assign(() => { box.removeEventListener("keydown", key); box.removeEventListener("focusin", focus); }, { sync });
}

/** sortable(container, itemSel, {handle, group, onDrop({item, from, to, index})})
    Pointer and keyboard (Space to lift, arrows, Space/Escape) reordering. Containers
    sharing a group exchange items. */
const groups = new Map();
export function sortable(box, sel, { handle, group, onDrop } = {}) {
  const set = group ? groups.get(group) || groups.set(group, new Set()).get(group) : new Set(); set.add(box);
  let it = null; let ghost = null; let from = null; let at = 0; let ox = 0; let oy = 0; let lifted = null; let escaped = false;
  const kids = (b) => [...b.querySelectorAll(sel)].filter((x) => x.closest("[data-sortbox]") === b || b === box);
  box.setAttribute("data-sortbox", "");
  const stop = drag(box, {
    start(e) { const t = e.target.closest(sel); if (!t || !box.contains(t) || (handle && !e.target.closest(handle)) || (!handle && e.target.closest("button,a,input,textarea,select,[contenteditable]"))) return false; it = t; from = box; at = kids(box).indexOf(t); const r = t.getBoundingClientRect(); ox = e.clientX - r.left; oy = e.clientY - r.top; },
    move({ x, y }) {
      if (!ghost) { const r = it.getBoundingClientRect(); ghost = it.cloneNode(true); ghost.removeAttribute("id"); ghost.classList.add("lr-ghost"); ghost.setAttribute("aria-hidden", "true"); ghost.inert = true; ghost.style.cssText += `;position:fixed;left:0;top:0;margin:0;width:${r.width}px;height:${r.height}px;z-index:9999;pointer-events:none`; document.body.append(ghost); it.setAttribute("data-lifted", ""); feel("heavy"); }
      ghost.style.transform = `translate(${x - ox}px,${y - oy}px) rotate(1.5deg)`;
      const over = [...set].find((b) => { const r = b.getBoundingClientRect(); return x >= r.left && x <= r.right && y >= r.top - 24 && y <= r.bottom + 24; }) || it.parentElement.closest("[data-sortbox]") || from;
      const sibs = kids(over).filter((k) => k !== it);
      const next = sibs.find((k) => { const r = k.getBoundingClientRect(); return y < r.top + r.height / 2 || (y < r.bottom && x < r.left + r.width / 2); });
      const parent = sibs[0]?.parentElement || over.querySelector("[data-sortlist]") || over;
      if (next ? it.nextElementSibling !== next || it.parentElement !== parent : parent.lastElementChild !== it) { flip([...new Set([...kids(over), ...kids(from)])].filter((k) => k !== it), () => parent.insertBefore(it, next || null), { ms: 260, bounce: .1 }); feel("tick"); }
    },
    end() { ghost?.remove(); ghost = null; if (!it) return; it.removeAttribute("data-lifted"); drop(); },
  }, { threshold: 5 });
  const drop = () => { const to = it.closest("[data-sortbox]"); const index = kids(to).indexOf(it); if (to !== from || index !== at) { feel("drop"); onDrop?.({ item: it, from, to, index, was: at }); } it = null; };
  const key = (e) => {
    const t = e.target.closest(sel); if (!t || (e.target !== t && !(handle && e.target.closest(handle)))) return;
    if (e.key === " " && !lifted) { e.preventDefault(); lifted = it = t; from = box; at = kids(box).indexOf(t); t.setAttribute("data-lifted", ""); feel("heavy"); return; }
    if (!lifted) return;
    const sib = kids(box); const i = sib.indexOf(it);
    if (/Arrow(Up|Left)/.test(e.key) && i > 0) { e.preventDefault(); flip(sib, () => sib[i - 1].before(it)); e.target.focus(); feel("tick"); }
    else if (/Arrow(Down|Right)/.test(e.key) && i < sib.length - 1) { e.preventDefault(); flip(sib, () => sib[i + 1].after(it)); e.target.focus(); feel("tick"); }
    else if (e.key === " " || e.key === "Enter" || e.key === "Escape") { e.preventDefault(); escaped = e.key === "Escape"; it.removeAttribute("data-lifted"); lifted = null; if (escaped) { const o = kids(box).filter((k) => k !== it); (o[at] ? o[at].before(it) : o.at(-1)?.after(it)); it = null; } else drop(); }
  };
  box.addEventListener("keydown", key);
  return () => { stop(); set.delete(box); box.removeEventListener("keydown", key); ghost?.remove(); };
}

/** match(query, text) -> score (0 = no match); fuzzy, accent-insensitive */
const norm = (s) => String(s).normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();
export function match(q, text) { q = norm(q).trim(); text = norm(text); if (!q) return 1; const i = text.indexOf(q); if (i === 0) return 100; if (i > 0) return /\W/.test(text[i - 1]) ? 80 : 50; let p = -1; for (const ch of q) { p = text.indexOf(ch, p + 1); if (p < 0) return 0; } return q.length > 2 ? 10 : 0; }
export const debounce = (fn, ms = 150) => { let t; return Object.assign((...a) => { clearTimeout(t); t = setTimeout(fn, ms, ...a); }, { cancel: () => clearTimeout(t) }); };

/** shortcut("mod+k", fn). "mod" is Cmd on Apple, Ctrl elsewhere */
const isMac = /Mac|iP/.test(navigator.platform);
export function shortcut(combo, fn) {
  const ks = combo.toLowerCase().split("+"); const main = ks.at(-1);
  const h = (e) => { const mod = ks.includes("mod"); if (e.key.toLowerCase() !== main || mod !== (isMac ? e.metaKey : e.ctrlKey) || ks.includes("shift") !== e.shiftKey) return; if (!mod && e.target.closest?.("input,textarea,select,[contenteditable]")) return; e.preventDefault(); fn(e); };
  addEventListener("keydown", h); return () => removeEventListener("keydown", h);
}
export const keyLabel = (combo) => combo.split("+").map((k) => ({ mod: isMac ? "⌘" : "Ctrl", shift: isMac ? "⇧" : "Shift", alt: isMac ? "⌥" : "Alt", enter: "↵", escape: "Esc", up: "↑", down: "↓", left: "←", right: "→" }[k.toLowerCase()] || (k.length === 1 ? k.toUpperCase() : k)));

export async function copy(text) {
  try { await navigator.clipboard.writeText(text); } catch {
    const t = Object.assign(document.createElement("textarea"), { value: text }); t.style.cssText = "position:fixed;opacity:0"; document.body.append(t); t.select();
    let ok = false; try { ok = document.execCommand("copy"); } catch { /* no clipboard */ } t.remove(); if (!ok) return false;
  }
  feel("success"); return true;
}
/** announce(text): polite screen-reader message */
let region;
export function announce(text) { region ||= document.body.appendChild(Object.assign(document.createElement("div"), { className: "lr-sr", ariaLive: "polite" })); region.textContent = ""; setTimeout(() => { region.textContent = text; }, 60); }
