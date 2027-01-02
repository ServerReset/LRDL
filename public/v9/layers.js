/* LRDL v9 — 3-Layer Architecture Facade & Single-Line End-Use API.
   Layer 1 (services):  shared jank engines — haptics, sound, resize, animation,
                        floating bar, theme, storage, scheduler, contrast, errors, a11y.
   Layer 2 (components): thin declarative wrappers over Layer 1 services.
   Layer 3 (entry):      one-line import (lrdl.js + lrdl.css) + one-line component use
                        via LDL markup OR LRDL.mount(name, target, attrs). */

import { DS } from "./runtime.js";
import { blocks, render as renderBlock, assemble } from "./blocks.js";

const LAYERS = Object.freeze({
  layer1: Object.freeze({
    role: "Shared service engines (haptics, sounds, resize, animation, floating bar, theme, storage, contrast, scheduler, errors, a11y)",
    modules: [
      "helpers.js",
      "runtime.js",
      "engine.js",
      "anim.js",
      "resources.js",
      "backend.js",
      "scaffold.js",
      "standards.js",
      "blocks.js",
      "contrast.js",
      "bar.js",
      "kit.js",
      "modifiers.js",
    ],
  }),
  layer2: Object.freeze({
    role: "Thin declarative component wrappers composing Layer 1 services",
    modules: [
      "components.js",
      "components-nav.js",
      "components-forms.js",
      "components-data.js",
      "components-app.js",
      "components-extra.js",
      "components-patterns.js",
      "components-workflow.js",
      "components-flair.js",
      "components-game.js",
      "components-flows.js",
      "components-heroes.js",
      "components-catalog.js",
    ],
  }),
  layer3: Object.freeze({
    role: "Single-line import and single-line component usage",
    entry: ["lrdl.css", "lrdl.js", "layers.js"],
  }),
});

/* Unified Layer 1 service namespace */
const services = {
  get standards() { return DS.std; },
  get haptic() { return DS.haptic; },
  get sound() { return DS.sound || DS.haptic; },
  get resize() { return DS.resize; },
  get anim() { return DS.anim; },
  get ui() { return DS.ui; },
  get res() { return DS.res; },
  get theme() { return DS.theme; },
  get store() { return DS.store; },
  get control() { return DS.control; },
  get guard() { return DS.guard; },
  get bus() { return DS.bus; },
  get scheduler() { return DS.scheduler; },
  get errors() { return DS.errors; },
  get a11y() { return DS.a11y; },
  get form() { return DS.form; },
  get toast() { return DS.toast; },
  get copy() { return DS.copy; },
  get fx() { return DS.fx; },
  get interact() { return DS.interact; },
  get text() { return DS.text; },
  get bar() { return document.querySelector("lrdl-bar"); },
};

/* Layer 3 single-line helpers */
const render = (name, attrs = {}, children = []) => {
  if (!blocks[name]) {
    DS.errors?.record?.("LRDL.render", new Error(`Unknown block: ${name}`));
    return "";
  }
  return renderBlock({ name, attrs, children });
};

const mount = (name, target, attrs = {}, { append = false } = {}) => {
  const el = typeof target === "string" ? document.querySelector(target) : target;
  if (!el) return null;
  const html = render(name, attrs);
  if (!html) return null;
  const frag = document.createRange().createContextualFragment(html);
  const first = frag.firstElementChild;
  if (!append) el.innerHTML = "";
  el.appendChild(frag);
  DS.wire(el);
  return first;
};

const list = (domain = null) => {
  const cat = window.LRDL_CATALOG || [];
  return domain ? cat.filter((c) => c.domain === domain) : [...cat];
};

const LRDL = Object.freeze({
  get version() { return window.LRDL_VERSION || "10.x"; },
  layers: LAYERS,
  services,
  get standards() { return DS.std; },
  render,
  mount,
  assemble,
  define: DS.component.define,
  list,
  has: (name) => Boolean(blocks[name]),
  count: () => Object.keys(blocks).length,
});

window.LRDL_LAYERS = LAYERS;
window.LRDL = LRDL;
DS.services = services;

export { LRDL, LAYERS, services };
