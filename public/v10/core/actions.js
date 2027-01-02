/* Actions: behaviour without script. Any element can carry do="…":
     do="toast:Saved!|mint"   do="open:#id"      do="close"       do="toggle:#id"
     do="copy:text"           do="theme"         do="palette:reef" do="go:#pricing"
     do="confetti"            do="set:key|value" do="share"        do="print"
   Chain with " then ":  do="copy:abc then toast:Copied" */
import { prefs } from "./prefs.js";
import { toast } from "./overlay.js";
import { confetti, still } from "./motion.js";
import { copy } from "./input.js";
import { store } from "./store.js";

const find = (sel, from) => (sel ? document.querySelector(sel) : from.closest("dialog,[popover],lr-dialog,lr-sheet,lr-popover"));
const verbs = {
  toast: (a) => { const [text, tone = ""] = a.split("|"); toast({ text, tone }); },
  open: (a, el) => { const t = find(a, el); t?.show ? t.show(el) : t?.showModal?.(); },
  close: (a, el) => { const t = find(a, el); t?.__close ? t.__close() : t?.hide ? t.hide() : t?.close?.(); },
  toggle: (a, el) => { const t = find(a, el); if (t?.toggle) t.toggle(el); else if (t) t.hidden = !t.hidden; },
  copy: async (a) => { if (await copy(a)) toast({ text: "Copied", tone: "mint", ms: 1600 }); },
  theme: (a) => (a ? prefs.set("theme", a) : prefs.toggle("theme")),
  palette: (a) => (a ? prefs.set("palette", a) : prefs.toggle("palette")),
  go: (a) => { if (a[0] === "#") document.querySelector(a)?.scrollIntoView({ behavior: still() ? "auto" : "smooth" }); else location.href = a; },
  confetti: (_, el) => confetti(el),
  set: (a) => { const [k, v] = a.split("|"); store.set(k, v); },
  share: async (a) => { const url = a || location.href; if (navigator.share) { try { await navigator.share({ title: document.title, url }); } catch { /* cancelled */ } } else verbs.copy(url); },
  print: () => print(),
  back: () => history.back(),
};
export async function runAction(script, el = document.body) { for (const s of script.split(" then ")) { const i = s.indexOf(":"); const v = (i < 0 ? s : s.slice(0, i)).trim(); if (verbs[v]) await verbs[v](i < 0 ? "" : s.slice(i + 1).trim(), el); else console.warn(`[LRDL] unknown action "${v}"`); } }
document.addEventListener("click", (e) => { const t = e.target.closest?.("[do]"); if (!t || t.disabled || t.matches("[disabled],[loading]") || e.defaultPrevented) return; if (t.localName.startsWith("lr-") && !e.target.closest("button,a,[role=button]") && t.querySelector("button,a")) return; runAction(t.getAttribute("do"), t); });
