/* The component kernel. define() turns {props, render, on, setup, methods}
   into a light-DOM custom element with typed attributes, slots, batched
   re-rendering that keeps focus and state, delegated events and cleanup. */
import { store } from "./store.js";

/* ── templates: auto-escaped unless wrapped in raw()/html`` ─────────── */
class Raw { constructor(s) { this.s = s; } toString() { return this.s; } }
const ESC = { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" };
export const esc = (v) => String(v ?? "").replace(/[&<>"']/g, (c) => ESC[c]);
export const raw = (s) => new Raw(String(s ?? ""));
const print = (v) => (v == null || v === false || v === true ? "" : v instanceof Raw ? v.s : Array.isArray(v) ? v.map(print).join("") : esc(v));
export const html = (parts, ...vals) => new Raw(parts.reduce((out, p, i) => out + p + (i < vals.length ? print(vals[i]) : ""), ""));
/** attrs({href, disabled:true}) -> ` href="…" disabled` (null/false omitted) */
export const attrs = (o) => raw(Object.entries(o).map(([k, v]) => (v == null || v === false || v === "" ? "" : v === true ? ` ${k}` : ` ${k}="${esc(v)}"`)).join(""));
export const cx = (...c) => c.flat().filter(Boolean).join(" ");
let n = 0;
export const uid = (p = "lr") => `${p}-${(++n).toString(36)}`;

/* ── prop types ─────────────────────────────────────────────────────── */
const split = (s, sep) => {
  const out = [""]; 
  for (let i = 0; i < s.length; i++) {
    if (s[i] === "\\" && i + 1 < s.length) { out[out.length - 1] += sep === "|" ? s[++i] : s[i] + s[++i]; continue; }
    if (s[i] === sep) out.push(""); else out[out.length - 1] += s[i];
  }
  return out.map((x) => x.trim());
};
const jsonish = (v) => { try { return JSON.parse(v); } catch { return undefined; } };
/** list("label","href","icon"): items="Home|/|house; Work|/work" or JSON or an array */
export const list = (...fields) => ({
  __type: "list", fields, default: [],
  parse(v) {
    if (typeof v === "string") {
      const t = v.trim();
      if (!t) return [];
      if (t[0] === "[") { const j = jsonish(t); if (j) v = j; }
      if (typeof v === "string") v = split(t, ";").filter((x) => x !== "").map((r) => split(r, "|"));
    }
    if (!Array.isArray(v)) return [];
    if (!fields.length) return v.map((r) => (Array.isArray(r) ? r[0] : r));
    return v.map((r) => {
      if (r && typeof r === "object" && !Array.isArray(r)) return { ...Object.fromEntries(fields.map((f) => [f, ""])), ...r };
      const row = Array.isArray(r) ? r : [r];
      return Object.fromEntries(fields.map((f, i) => [f, row[i] ?? ""]));
    });
  },
});
/** rows(): a grid, `a|b; c|d` -> [["a","b"],["c","d"]] */
export const rows = () => ({ __type: "rows", default: [], parse: (v) => (Array.isArray(v) ? v : String(v || "").trim()[0] === "[" && jsonish(v) || split(String(v || ""), ";").filter(Boolean).map((r) => split(r, "|"))) });
/** nums(): `1,2,3` -> [1,2,3] */
export const nums = (d = []) => ({ __type: "nums", default: d, parse: (v) => (Array.isArray(v) ? v.map(Number) : String(v).split(/[\s,;]+/).filter(Boolean).map(Number)).filter((x) => !Number.isNaN(x)) });
/** oneOf("solid","ghost"): first is the default, unknown values fall back */
export const oneOf = (...opts) => ({ __type: "enum", opts, default: opts[0], parse: (v) => (opts.includes(String(v)) ? String(v) : opts[0]) });
export const json = (d = null) => ({ __type: "json", default: d, parse: (v) => (typeof v === "string" ? jsonish(v) ?? d : v ?? d) });
const typeOf = (d) => {
  if (d && typeof d === "object" && d.parse) return d;
  if (typeof d === "boolean") return { __type: "bool", default: d, parse: (v) => v === true || v === "" || (typeof v === "string" && !/^(false|off|no|0)$/i.test(v)) };
  if (typeof d === "number") return { __type: "num", default: d, parse: (v) => { const x = parseFloat(v); return Number.isFinite(x) ? x : d; } };
  return { __type: "str", default: d ?? "", parse: (v) => String(v ?? "") };
};
const kebab = (s) => s.replace(/[A-Z]/g, (c) => `-${c.toLowerCase()}`);

/* ── rendering: patch the DOM against the last template ─────────────────
   Only what the template changed is touched, so focus, scroll, typed text and
   anything set imperatively (ARIA state, CSS vars, `open`) survive. */
const own = (node, a) => { node.__lr = true; if (node.nodeType === 1) { node.__a = a || Object.fromEntries([...node.attributes].map((x) => [x.name, x.value])); node.__h = node.localName.startsWith("lr-") || node.hasAttribute("data-own") ? node.innerHTML : null; for (const k of node.childNodes) own(k); } };
const same = (a, b) => a.nodeType === b.nodeType && (a.nodeType !== 1 || (a.localName === b.localName && (a.__a?.["data-key"] ?? null) === b.getAttribute("data-key") && (a.__a?.["data-slot"] ?? null) === b.getAttribute("data-slot")));
const patch = (host, next) => {
  /* drop departed keyed nodes first: otherwise their surviving siblings get moved, and moving blurs */
  const stay = new Set([...next.childNodes].map((x) => (x.nodeType === 1 ? x.getAttribute("data-key") : null)));
  for (const x of [...host.childNodes]) if (x.__lr && x.__a?.["data-key"] != null && !stay.has(x.__a["data-key"])) x.remove();
  const old = [...host.childNodes].filter((x) => x.__lr);
  const used = new Set();
  const keyed = new Map(old.filter((x) => x.__a?.["data-key"] != null).map((x) => [x.__a["data-key"], x]));
  let cursor = 0;
  let prev = null;
  for (const want of [...next.childNodes]) {
    let have = null;
    const key = want.nodeType === 1 ? want.getAttribute("data-key") : null;
    if (key != null) { have = keyed.get(key); if (have && !same(have, want)) have = null; } else {
      for (let i = cursor; i < old.length; i++) if (!used.has(old[i]) && same(old[i], want)) { have = old[i]; cursor = i + 1; break; }
    }
    if (!have) { own(want); have = want; } else {
      used.add(have);
      if (want.nodeType !== 1) { if (have.nodeValue !== want.nodeValue) have.nodeValue = want.nodeValue; } else {
        const was = have.__a || {};
        const now = Object.fromEntries([...want.attributes].map((x) => [x.name, x.value]));
        for (const k in was) if (!(k in now)) { have.removeAttribute(k); if (k === "checked") have.checked = false; }
        for (const k in now) if (now[k] !== was[k]) { have.setAttribute(k, now[k]); if (k === "value" && "value" in have) have.value = now[k]; if (k === "checked") have.checked = true; }
        have.__a = now;
        if (have.__h != null) {
          const h = want.innerHTML;
          if (h !== have.__h) { have.__h = h; if (have.setContent) have.setContent([...want.childNodes]); else have.innerHTML = h; }
        } else if (!now.hasOwnProperty("data-slot")) patch(have, want);
      }
    }
    const at = prev ? prev.nextSibling : host.firstChild;
    if (have !== at) host.insertBefore(have, at);
    prev = have;
  }
  for (const o of old) if (!used.has(o) && o.parentNode === host) o.remove();
};

const live = new WeakMap();
/** the context object (c) of a component element */
export const ctxOf = (el) => live.get(el);

/**
 * define("stat", {
 *   props:  { label: "", value: 0, items: list("label","value") },
 *   render: (c) => html`…`,            // omit for CSS-only layout tags
 *   on:     { "click [data-x]": (e, target, c) => … },
 *   setup:  (c) => { … return cleanup },  // once per connection
 *   update: (c, changed) => { … },      // after each re-render (changed:Set)
 *   methods:{ open(c, …args) { … } },
 *   reflect:["open"],                   // props mirrored back to attributes
 *   host:   "lr-surface",               // shared classes the element itself wears
 *   inline: true,                       // sits in a line of text/buttons
 * })
 */
export function define(name, def) {
  const tag = `lr-${name}`;
  if (customElements.get(tag)) return;
  const types = Object.fromEntries(Object.entries(def.props || {}).map(([k, d]) => [k, typeOf(d)]));
  const byAttr = new Map(Object.keys(types).map((k) => [kebab(k), k]));
  const reflect = new Set(def.reflect || []);

  class LrElement extends HTMLElement {
    static observedAttributes = [...byAttr.keys()];
    static meta = { name, props: types, def };
    #p = Object.fromEntries(Object.entries(types).map(([k, t]) => [k, Array.isArray(t.default) ? [...t.default] : t.default]));
    #changed = new Set(); #queued = false; #offs = []; #slots = null; #up = false; #mo = null; #initial; #internal = false;

    constructor() {
      super();
      const el = this;
      const c = {
        el, name, p: this.#p,
        $: (s) => el.querySelector(s), $$: (s) => [...el.querySelectorAll(s)],
        set: (patchObj) => el.#set(patchObj),
        emit: (type, detail, opts) => el.dispatchEvent(new CustomEvent(type, { bubbles: true, cancelable: true, detail, ...opts })),
        on: (t, type, fn, opts) => { t.addEventListener(type, fn, opts); const off = () => t.removeEventListener(type, fn, opts); el.#offs.push(off); return off; },
        cleanup: (fn) => { if (typeof fn === "function") el.#offs.push(fn); return fn; },
        id: (k = "") => (el.__uid ||= uid(name)) + (k && `-${k}`),
        has: (s = "") => Boolean(el.#slots?.[s]?.some((x) => x.nodeType === 1 || x.nodeValue.trim())),
        /* slot("", "class", "tag") -> a real wrapper the children live in; "" when empty */
        slot: (s = "", cls = "", t = "div") => (c.has(s) ? html`<${raw(t)} class="${cls}" data-slot="${s}"></${raw(t)}>` : ""),
        text: () => (el.#slots?.[""] || []).map((x) => x.textContent).join(" ").trim(),
        nodes: (s = "") => el.#slots?.[s] || [],
        refresh: () => el.#flush(),
        state: {},
      };
      live.set(this, c);
    }

    connectedCallback() {
      if (this.#up) return;
      this.#up = true;
      const c = live.get(this);
      /* properties assigned before the class was loaded */
      for (const k of Object.keys(types)) if (Object.hasOwn(this, k)) { const v = this[k]; delete this[k]; this[k] = v; }
      if (this.__props) { const v = this.__props; delete this.__props; this.#set(v, true); }
      if (!this.#initial) this.#initial = { ...this.#p };
      const key = this.getAttribute("bind");
      if (key && "value" in types || key && "checked" in types) {
        const prop = "checked" in types ? "checked" : "value";
        if (store.has(key)) this.#set({ [prop]: store.get(key) }, true); else if (this.hasAttribute(prop)) store.set(key, this.#p[prop]);
        c.cleanup(store.on(key, (v) => { if (v !== this.#p[prop]) this.#set({ [prop]: v }); }));
        const push = () => queueMicrotask(() => store.set(key, this[prop]));
        c.on(this, "change", push); c.on(this, "input", push);
      }
      if (def.host) this.classList.add(...(typeof def.host === "function" ? def.host(c) : def.host).split(" ").filter(Boolean));
      if (def.inline) this.setAttribute("data-inline", "");
      this.#untitle();
      try {
        if (def.render && !this.#slots) this.#capture();
        if (def.render) this.#draw();
        /* One listener per event type, with every target found before any handler
           runs. Otherwise a re-render between two listeners can turn the pressed
           button into a different one and fire its handler too. */
        const wired = new Map();
        for (const [spec, fn] of Object.entries(def.on || {})) {
          const i = spec.indexOf(" ");
          const type = i < 0 ? spec : spec.slice(0, i);
          if (!wired.has(type)) wired.set(type, []);
          wired.get(type).push([i < 0 ? "" : spec.slice(i + 1), fn]);
        }
        for (const [type, rules] of wired) {
          const capture = ["focus", "blur", "scroll", "load", "error", "mouseenter", "mouseleave", "pointerenter", "pointerleave", "play", "pause", "timeupdate", "ended", "toggle", "close", "cancel", "invalid"].includes(type);
          c.on(this, type, (e) => {
            /* ignore events that belong to a nested component's own innards */
            const hits = rules.map(([sel, fn]) => { const t = sel ? e.target.closest?.(sel) : this; return t && (!sel || this.contains(t)) && [t, fn]; }).filter(Boolean);
            for (const [t, fn] of hits) fn(e, t, c);
          }, { capture, passive: type === "touchstart" || type === "wheel" ? false : undefined });
        }
        c.cleanup(def.setup?.(c));
        const form = "value" in types && this.closest("form");
        if (form) c.on(form, "reset", () => this.#set({ value: this.#initial.value }));
      } catch (err) { this.#fail(err); }
      this.setAttribute("data-ready", "");
      this.#changed.clear();
    }
    disconnectedCallback() {
      queueMicrotask(() => {
        if (this.isConnected || !this.#up) return;
        this.#up = false;
        this.#mo?.disconnect(); this.#mo = null;
        for (const f of this.#offs.splice(0).reverse()) { try { f(); } catch (e) { console.error(e); } }
      });
    }
    attributeChangedCallback(attr, was, now) {
      /* only our own write: other attributes still queued at upgrade arrive during it */
      if (this.#internal === attr || was === now) return;
      const k = byAttr.get(attr);
      this.#set({ [k]: now === null ? types[k].default : now });
      if (attr === "title" && this.#up) this.#untitle();
    }
    /* title="…" is our heading prop; leaving it on the host would pop a browser tooltip */
    #untitle() { if ("title" in types && this.hasAttribute("title")) { this.#internal = "title"; this.removeAttribute("title"); this.#internal = false; } }
    #set(obj, quiet) {
      for (const [k, v] of Object.entries(obj)) {
        if (!types[k]) { if (quiet) try { k.startsWith("on") && typeof v === "function" ? this.addEventListener(k.slice(2).toLowerCase(), v) : this.setAttribute(kebab(k), v === true ? "" : v); } catch { /* ignore */ } continue; }
        const next = v === undefined ? types[k].default : types[k].parse(v);
        if (Object.is(next, this.#p[k])) continue;
        this.#p[k] = next;
        this.#changed.add(k);
        if (reflect.has(k)) { this.#internal = kebab(k); if (next === false || next === "" || next == null) this.removeAttribute(kebab(k)); else this.setAttribute(kebab(k), next === true ? "" : next); this.#internal = false; }
      }
      if (this.#up && this.#changed.size && !this.#queued) { this.#queued = true; queueMicrotask(() => { if (this.#queued) this.#flush(); }); }
    }
    #flush() {
      this.#queued = false;
      if (!this.#up) return;
      const changed = new Set(this.#changed);
      this.#changed.clear();
      try { if (def.render) this.#draw(); def.update?.(live.get(this), changed); } catch (err) { this.#fail(err); }
    }
    #capture() {
      this.#slots = { "": [] };
      for (const node of [...this.childNodes]) this.#assign(node, true);
      this.#watch();
    }
    #assign(node, detach) {
      const s = node.nodeType === 1 ? node.getAttribute("slot") || "" : "";
      (this.#slots[s] ||= []).push(node);
      if (detach) node.remove();
    }
    #watch() {
      if (def.ownsChildren === false) return;
      this.#mo = new MutationObserver((rs) => {
        const late = rs.flatMap((r) => [...r.addedNodes]).filter((x) => !x.__lr && x.parentNode === this && (x.nodeType === 1 || x.nodeValue?.trim()));
        if (late.length) { late.forEach((x) => this.#assign(x)); this.#flush(); }
      });
      this.#mo.observe(this, { childList: true });
    }
    #draw() {
      if (!this.#mo) this.#watch();
      const t = document.createElement("template");
      t.innerHTML = print(def.render(live.get(this)));
      patch(this, t.content);
      for (const [s, nodes] of Object.entries(this.#slots)) {
        const home = [...this.querySelectorAll(`[data-slot="${CSS.escape(s)}"]`)].find((h) => h.closest(":not([data-slot])") && h.__lr && closestHost(h) === this);
        if (home) for (const nd of nodes) if (nd.parentNode !== home) { nd.__lr = true; home.append(nd); }
      }
      this.#mo?.takeRecords();
    }
    #fail(err) {
      console.error(`[LRDL] <${tag}>`, err);
      if (!this.querySelector(":scope > .lr-fail")) this.append(Object.assign(document.createElement("span"), { className: "lr-fail", role: "status", textContent: "This part could not load.", __lr: true }));
    }
    /** replace the default-slot children */
    setContent(...nodes) { const c = live.get(this); if (!def.render) { this.replaceChildren(...nodes.flat()); return; } (this.#slots?.[""] || []).forEach((x) => x.remove()); if (this.#slots) this.#slots[""] = nodes.flat().map((x) => (x instanceof Node ? x : document.createTextNode(x))); if (this.#up) c.refresh(); }
  }
  for (const k of Object.keys(types)) {
    if (k in HTMLElement.prototype && !["title", "hidden", "translate"].includes(k)) console.warn(`[LRDL] prop "${k}" on ${tag} shadows an HTMLElement member`);
    Object.defineProperty(LrElement.prototype, k, { configurable: true, get() { return live.get(this).p[k]; }, set(v) { setProp(this, k, v); } });
  }
  const setProp = (el, k, v) => live.get(el).set({ [k]: v });
  for (const [k, fn] of Object.entries(def.methods || {})) LrElement.prototype[k] = function (...a) { return fn(live.get(this), ...a); };
  customElements.define(tag, LrElement);
}
const closestHost = (node) => { let x = node.parentElement; while (x && !x.localName.startsWith("lr-")) x = x.parentElement; return x; };

/** make("button", {label:"Go", onclick}, …children) -> element, loaded or not */
export function make(name, props = {}, ...kids) {
  const el = document.createElement(`lr-${name}`);
  el.append(...kids.flat());
  if (customElements.get(el.localName)) {
    const types = customElements.get(el.localName).meta.props;
    for (const [k, v] of Object.entries(props)) {
      if (k in types) el[k] = v;
      else if (k.startsWith("on") && typeof v === "function") el.addEventListener(k.slice(2).toLowerCase(), v);
      else if (v !== false && v != null) el.setAttribute(kebab(k), v === true ? "" : v);
    }
  } else el.__props = props;
  /* styling hooks are attributes even when built from JS */
  for (const k of ["tone", "size", "variant"]) if (props[k] && !el.hasAttribute(k)) el.setAttribute(k, props[k]);
  return el;
}
