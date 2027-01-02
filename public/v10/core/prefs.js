/* Reader preferences: one attribute on <html> each, saved, live everywhere. */
const KEY = "lr-prefs";
const root = document.documentElement;
const subs = new Set();
export const PREFS = {
  theme: ["auto", "light", "dark"],
  palette: ["cream", "arcade", "citrus", "reef", "candy", "forest", "mono"],
  text: ["sm", "md", "lg", "xl"],
  font: ["brand", "plain"],
  distance: ["auto", "near", "far"],
  density: ["cozy", "compact"],
  contrast: ["normal", "more"],
  links: ["plain", "underline"],
  motion: ["full", "gentle", "off"],
  glass: ["full", "frost", "solid"],
  haptics: ["on", "off"],
  sound: ["off", "on"],
};
const read = () => { try { return JSON.parse(localStorage.getItem(KEY) || "{}"); } catch { return {}; } };
let state = read();
const media = matchMedia("(prefers-color-scheme: dark)");
const apply = () => {
  for (const k of Object.keys(PREFS)) {
    if (k === "theme") root.dataset.theme = state.theme && state.theme !== "auto" ? state.theme : root.dataset.themeAuthor || (media.matches ? "dark" : "light");
    else if (state[k] && state[k] !== PREFS[k][0]) root.dataset[k] = state[k];
    else if (k in state) delete root.dataset[k];
  }
  subs.forEach((fn) => fn(prefs.all()));
};
export const prefs = {
  options: PREFS,
  get: (k) => state[k] ?? root.dataset[k] ?? PREFS[k]?.[0],
  all: () => Object.fromEntries(Object.keys(PREFS).map((k) => [k, k === "theme" ? state.theme || "auto" : prefs.get(k)])),
  set(k, v) {
    if (!PREFS[k]?.includes(v)) return;
    state = { ...state, [k]: v };
    if (k === "theme" && v === "auto") delete state.theme;
    try { localStorage.setItem(KEY, JSON.stringify(state)); } catch { /* memory only */ }
    const go = () => apply();
    if ((k === "theme" || k === "palette") && document.startViewTransition && root.dataset.motion !== "off" && !matchMedia("(prefers-reduced-motion: reduce)").matches && !document.hidden) document.startViewTransition(go).finished.catch(() => {});
    else go();
  },
  toggle(k) { const o = PREFS[k]; const cur = k === "theme" ? root.dataset.theme : prefs.get(k); prefs.set(k, k === "theme" ? (cur === "dark" ? "light" : "dark") : o[(o.indexOf(cur) + 1) % o.length]); },
  reset() { state = {}; try { localStorage.removeItem(KEY); } catch { /* ignore */ } for (const k of Object.keys(PREFS)) if (k !== "theme") delete root.dataset[k]; apply(); },
  on(fn) { subs.add(fn); return () => subs.delete(fn); },
};
media.addEventListener("change", apply);
addEventListener("storage", (e) => { if (e.key === KEY) { state = read(); apply(); } });
