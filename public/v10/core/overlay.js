/* Everything that floats: anchored popovers, modal dialogs and toasts.
   Native popover/<dialog> supply the top layer, focus containment and Escape. */
import { glass } from "./glass.js";
import { animate, leave, still, unit } from "./motion.js";
import { feel } from "./feel.js";
import { icon } from "./icons.js";
import { esc } from "./element.js";

/** place(panel, anchor, {side, align, gap, match}): flips, shifts, caps height.
    anchor: element or {x,y}. Logical align (start follows RTL). */
export function place(panel, anchor, { side = "bottom", align = "start", gap = 8, match = false } = {}) {
  const u = unit(); const pad = 8 * u; gap *= u; const vw = document.documentElement.clientWidth; const vh = innerHeight;
  const a = anchor.getBoundingClientRect?.() || { left: anchor.x, right: anchor.x, top: anchor.y, bottom: anchor.y, width: 0, height: 0 };
  Object.assign(panel.style, { position: "fixed", margin: "0", inset: "auto", maxHeight: "", maxWidth: `${vw - pad * 2}px` });
  if (match) panel.style.minWidth = `${Math.min(a.width, vw - pad * 2)}px`;
  let w = panel.offsetWidth; let h = panel.offsetHeight;
  const room = { bottom: vh - a.bottom - gap - pad, top: a.top - gap - pad, right: vw - a.right - gap - pad, left: a.left - gap - pad };
  const opp = { bottom: "top", top: "bottom", left: "right", right: "left" };
  const need = side === "left" || side === "right" ? w : h;
  if (room[side] < need && room[opp[side]] > room[side]) side = opp[side];
  if ((side === "left" || side === "right") && room[side] < w) side = room.bottom >= room.top ? "bottom" : "top";
  const end = (align === "end") !== (getComputedStyle(panel).direction === "rtl" && align !== "center");
  let x; let y;
  if (side === "bottom" || side === "top") {
    if (h > room[side]) { h = Math.max(120, room[side]); panel.style.maxHeight = `${h}px`; }
    y = side === "bottom" ? a.bottom + gap : a.top - gap - h;
    x = align === "center" ? a.left + a.width / 2 - w / 2 : end ? a.right - w : a.left;
  } else { x = side === "right" ? a.right + gap : a.left - gap - w; y = align === "center" ? a.top + a.height / 2 - h / 2 : align === "end" ? a.bottom - h : a.top; }
  x = Math.max(pad, Math.min(x, vw - w - pad)); y = Math.max(pad, Math.min(y, vh - h - pad));
  panel.style.left = `${Math.round(x)}px`; panel.style.top = `${Math.round(y)}px`;
  panel.dataset.side = side;
  const ox = Math.max(0, Math.min(w, a.left + a.width / 2 - x)); const oy = Math.max(0, Math.min(h, a.top + a.height / 2 - y));
  panel.style.setProperty("--ox", `${ox}px`); panel.style.setProperty("--oy", `${oy}px`);
  panel.style.transformOrigin = side === "bottom" ? `${ox}px 0` : side === "top" ? `${ox}px 100%` : side === "right" ? `0 ${oy}px` : `100% ${oy}px`;
}

const openPanels = new Map();
/** openPanel(panel, anchor, opts) - anchored, light-dismiss, glass. Returns close().
    opts: side, align, gap, match, focus ("first"|"none"|el), onClose, manual, quiet */
export function openPanel(panel, anchor, opts = {}) {
  if (openPanels.has(panel)) return openPanels.get(panel);
  const trigger = anchor?.nodeType ? anchor : null;
  panel.popover = opts.manual ? "manual" : "auto";
  panel.classList.add("lr-float");
  const unglass = opts.glass === false ? () => {} : glass(panel);
  panel.showPopover();
  const put = () => { if (trigger && !trigger.isConnected) return close(); place(panel, anchor, opts); };
  put();
  if (!opts.quiet) feel("open");
  trigger?.setAttribute("aria-expanded", "true");
  const enter = animate(panel, [{ opacity: 0, transform: "scale(.94)" }, { opacity: 1, transform: "none" }], { bounce: .22, ms: 300 });
  const onScroll = (e) => { if (!panel.contains(e.target)) put(); };
  addEventListener("scroll", onScroll, { capture: true, passive: true }); addEventListener("resize", put);
  const ro = new ResizeObserver(put); ro.observe(panel);
  const focusIn = opts.focus ?? "first";
  if (focusIn !== "none") (focusIn === "first" ? panel.querySelector("[autofocus],input:not([type=hidden]),button:not([disabled]),a[href],[tabindex='0']") : focusIn)?.focus({ preventScroll: true });
  let done = false;
  const finish = () => {
    if (done) return; done = true;
    openPanels.delete(panel); removeEventListener("scroll", onScroll, true); removeEventListener("resize", put); ro.disconnect(); panel.removeEventListener("toggle", onToggle);
    enter.cancel(); unglass(); trigger?.setAttribute("aria-expanded", "false"); opts.onClose?.();
  };
  const onToggle = (e) => { if (e.target === panel && e.newState === "closed") finish(); };
  panel.addEventListener("toggle", onToggle);
  function close(refocus = true) {
    if (done) return;
    const had = panel.contains(document.activeElement);
    if (panel.isConnected && panel.matches(":popover-open")) panel.hidePopover();
    finish();
    if (refocus && had) trigger?.focus?.({ preventScroll: true });
  }
  openPanels.set(panel, close);
  return close;
}
export const closePanel = (panel) => openPanels.get(panel)?.();
export const isPanelOpen = (panel) => openPanels.has(panel);

/** openModal(dialog, {kind:"center"|"sheet"|"left"|"right", onClose, dismiss}) -> close(value) */
const ENTER = { center: "translateY(24px) scale(.95)", sheet: "translateY(100%)", left: "translateX(-104%)", right: "translateX(104%)", top: "translateY(-104%)" };
let locks = 0;
export function openModal(dialog, { kind = "center", onClose, dismiss = true } = {}) {
  if (dialog.open) return dialog.__close;
  const opener = document.activeElement;
  dialog.classList.add("lr-modal"); dialog.dataset.kind = kind;
  const unglass = glass(dialog);
  dialog.showModal(); feel("open");
  if (!locks++) { const root = document.documentElement; root.style.setProperty("--lock", `${innerWidth - root.clientWidth}px`); root.classList.add("lr-locked"); }
  animate(dialog, [{ transform: ENTER[kind], opacity: kind === "center" ? 0 : 1 }, { transform: "none", opacity: 1 }], { bounce: kind === "center" ? .22 : .06, ms: kind === "center" ? 380 : 440 });
  let closing = false;
  const close = async (value = "") => {
    if (closing || !dialog.open) return; closing = true; feel("close"); dialog.setAttribute("data-closing", "");
    if (!still()) await dialog.animate([{ transform: getComputedStyle(dialog).transform === "none" ? "none" : getComputedStyle(dialog).transform, opacity: 1 }, { transform: ENTER[kind], opacity: kind === "center" ? 0 : 1 }], { duration: 190, easing: "cubic-bezier(.4,0,1,1)", fill: "forwards" }).finished.catch(() => {});
    dialog.close(value);
  };
  const cancel = (e) => { if (e.target !== dialog) return; e.preventDefault(); if (dismiss) close(); else animate(dialog, "bump", { ms: 220 }); };
  const backdrop = (e) => { if (e.target !== dialog) return; const r = dialog.getBoundingClientRect(); const out = e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom; if (out && e.detail) { if (dismiss) close(); else animate(dialog, "bump", { ms: 220 }); } };
  const ended = (e) => {
    if (e.target !== dialog) return;
    dialog.removeEventListener("cancel", cancel); dialog.removeEventListener("click", backdrop); dialog.removeEventListener("close", ended);
    dialog.removeAttribute("data-closing"); dialog.getAnimations().forEach((a) => a.cancel()); dialog.style.transform = "";
    if (!--locks) document.documentElement.classList.remove("lr-locked");
    unglass(); delete dialog.__close; opener?.isConnected && opener.focus?.({ preventScroll: true }); onClose?.(dialog.returnValue);
  };
  dialog.addEventListener("cancel", cancel); dialog.addEventListener("click", backdrop); dialog.addEventListener("close", ended);
  dialog.__close = close;
  return close;
}

/** toast("Saved") - toast({text, title, tone, icon, action:{label, run}, ms}) -> dismiss() */
let dock;
const ICONS = { mint: "circle-check", rust: "triangle-alert", bad: "circle-x", sun: "triangle-alert", sky: "info" };
export function toast(input, more = {}) {
  const o = { ms: 4200, tone: "", ...(typeof input === "string" ? { text: input } : input), ...more };
  if (!o.text && !o.title) return () => {};
  if (!dock) { dock = Object.assign(document.createElement("div"), { className: "lr-toasts", popover: "manual" }); dock.setAttribute("role", "region"); dock.setAttribute("aria-label", "Notifications"); document.body.append(dock); }
  /* re-enter the top layer so toasts sit above any open dialog */
  try { if (dock.matches(":popover-open")) dock.hidePopover(); dock.showPopover(); } catch { /* not supported */ }
  while (dock.children.length >= 4) dock.firstElementChild.__drop?.(true);
  const el = document.createElement("div");
  el.className = "lr-toast lr-float"; el.setAttribute("role", o.tone === "bad" || o.tone === "rust" ? "alert" : "status"); if (o.tone) el.setAttribute("tone", o.tone);
  const ic = o.icon || ICONS[o.tone];
  el.innerHTML = `${ic ? `<span class="lr-toast-icon">${icon(ic)}</span>` : ""}<div class="lr-toast-body">${o.title ? `<strong>${esc(o.title)}</strong>` : ""}${o.text ? `<span>${esc(o.text)}</span>` : ""}</div>${o.action ? `<button type="button" class="lr-toast-act">${esc(o.action.label)}</button>` : ""}<button type="button" class="lr-toast-x" aria-label="Dismiss">${icon("x")}</button>`;
  dock.append(el); const unglass = glass(el);
  animate(el, [{ opacity: 0, transform: "translateY(28px) scale(.9)" }, { opacity: 1, transform: "none" }], { bounce: .35, ms: 460 });
  let left = o.ms; let t0; let timer; let gone = false;
  const drop = async (now) => { if (gone) return; gone = true; clearTimeout(timer); unglass(); if (now) el.remove(); else await leave(el); if (!dock.children.length) try { dock.hidePopover(); } catch { /* ignore */ } o.onClose?.(); };
  const go = () => { if (o.ms > 0) { t0 = Date.now(); timer = setTimeout(drop, left); } };
  const hold = () => { clearTimeout(timer); left = Math.max(1200, left - (Date.now() - t0)); };
  el.__drop = drop; el.onpointerenter = hold; el.onpointerleave = go; el.addEventListener("focusin", hold); el.addEventListener("focusout", go);
  el.querySelector(".lr-toast-x").onclick = () => drop();
  const act = el.querySelector(".lr-toast-act"); if (act) act.onclick = () => { o.action.run?.(); drop(); };
  feel({ mint: "success", rust: "warn", sun: "warn", bad: "error" }[o.tone] || "tick");
  go(); return drop;
}
