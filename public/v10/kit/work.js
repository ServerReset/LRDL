/* Shared by the work family: a pick menu, an SLA/timer face, the list-and-detail pane. */
import { html, esc } from "../core/element.js";
import { openPanel } from "../core/overlay.js";
import { roving, rtl } from "../core/input.js";
import { feel } from "../core/feel.js";
import { icon } from "../core/icons.js";

/** menu(c, anchor, "Assign to", [{id,label,note,on}], pick) */
export function menu(c, anchor, label, items, pick) {
  const box = document.createElement("div");
  box.className = "lr-wk-menu"; box.setAttribute("role", "menu"); box.setAttribute("aria-label", label);
  box.innerHTML = items.map((x) => `<button type="button" class="lr-option" role="menuitemcheckbox" aria-checked="${Boolean(x.on)}" data-id="${esc(x.id)}"><span>${esc(x.label)}</span>${x.note ? `<span class="lr-meta">${esc(x.note)}</span>` : ""}${x.on ? icon("check") : ""}</button>`).join("");
  (anchor.closest("dialog") || document.body).append(box);
  const stop = roving(box, ".lr-option", { axis: "y", current: "[aria-checked=true]" });
  const close = openPanel(box, anchor, { focus: box.querySelector(".lr-option[tabindex='0']"), onClose: () => { stop(); setTimeout(() => box.remove(), 0); } });
  box.addEventListener("click", (e) => { const b = e.target.closest(".lr-option"); if (!b) return; close(); feel("select"); pick(b.dataset.id); });
  c.cleanup(() => { close(false); box.remove(); });
  return close;
}
/** dur(-75) -> "1h 15m" (minutes, sign dropped) */
export const dur = (m) => { m = Math.abs(Math.round(m)); const h = Math.floor(m / 60); return h >= 48 ? `${Math.round(h / 24)}d` : h ? `${h}h ${String(m % 60).padStart(2, "0")}m` : `${m}m`; };
export const who = (s) => String(s || "").trim().split(/\s+/)[0];
/** "1:30", "1.5", "90m" -> minutes */
export function minutes(text) {
  const s = String(text ?? "").trim().toLowerCase().replace(",", ".");
  let m = s.match(/^(\d+):([0-5]?\d)$/); if (m) return +m[1] * 60 + +m[2];
  m = s.match(/^(?:(\d*\.?\d+)\s*h)?\s*(?:(\d+)\s*m(?:in)?)?$/); if (m && (m[1] || m[2])) return Math.round((+m[1] || 0) * 60 + (+m[2] || 0));
  return /^\d*\.?\d+$/.test(s) ? Math.round(+s * 60) : s ? null : 0;
}
/** after a list/detail switch, put focus somewhere sensible */
export const land = (c, sel) => requestAnimationFrame(() => { const t = c.$(sel); if (t && t.offsetParent) t.focus({ preventScroll: true }); });
export const back = (label) => html`<button type="button" class="lr-btn lr-ibtn lr-wk-back" variant="ghost" size="sm" data-act="back" aria-label="${label}">${icon("arrow-left")}</button>`;
export const arrowKey = (el, e) => { const d = { ArrowLeft: -1, ArrowRight: 1 }[e.key]; return d ? d * (rtl(el) ? -1 : 1) : 0; };
