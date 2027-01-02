/* Core entry: assembles window.LR and runs the tag autoloader. */
import * as element from "./element.js";
import * as feel from "./feel.js";
import * as motion from "./motion.js";
import * as overlay from "./overlay.js";
import * as input from "./input.js";
import * as prefs from "./prefs.js";
import * as glass from "./glass.js";
import * as format from "./format.js";
import { icon, icons } from "./icons.js";
import "./tv.js";
import { runAction } from "./actions.js";
import { FAMILIES } from "../components/manifest.js";

const LR = window.LR;
const loading = new Map();
const tagFamily = new Map();
for (const [family, tags] of Object.entries(FAMILIES)) for (const t of tags) tagFamily.set(`lr-${t}`, family);

/** Load a component family (its JS and CSS) once. */
export function load(family) {
  if (!loading.has(family)) {
    loading.set(family, Promise.all([
      import(`../components/${family}.js${LR.stamp}`),
      LR.css(`components/${family}.css`),
    ]).then(([m]) => m.default()).catch((e) => console.error(`[LRDL] ${family} failed to load`, e)));
  }
  return loading.get(family);
}

const wanted = (node, out) => {
  if (node.nodeType !== 1) return out;
  const check = (el) => { const f = tagFamily.get(el.localName); if (f && !loading.has(f)) out.add(f); };
  check(node);
  if (node.firstElementChild) for (const el of node.getElementsByTagName("*")) check(el);
  return out;
};
const scan = (node) => Promise.all([...wanted(node, new Set())].map(load));

export async function boot() {
  Object.assign(LR, element, feel, motion, overlay, input, format, { prefs: prefs.prefs, glass: glass.glass, icon, icons, load, scan, run: runAction });
  /* LR.make.button({ label: "Go" }) - every tag as a function */
  LR.make = new Proxy(element.make, { get: (_, tag) => (props, ...kids) => element.make(String(tag), props, ...kids) });
  document.body.setAttribute("data-lr", "");
  await scan(document.body);
  /* families can render tags of other families */
  await scan(document.body);
  new MutationObserver((records) => {
    const out = new Set();
    for (const r of records) for (const n of r.addedNodes) wanted(n, out);
    out.forEach(load);
  }).observe(document.documentElement, { childList: true, subtree: true });
  document.dispatchEvent(new CustomEvent("lr:ready"));
  return LR;
}
