/* LRDL v9 — Background Component Scaffolding Services.
   Provides schema validation/coercion, a scoped pub/sub event bus,
   rAF read/write layout batching, per-component error boundaries,
   universal form helpers, and accessibility association utilities.
   Attaches: DS.schema, DS.bus, DS.scheduler, DS.errors, DS.form, DS.a11y */

import { esc, list, pairs, has } from "./helpers.js";
import { DS } from "./runtime.js";

/* ═══════════════════════════════════════════════════════════════════════
   1. DS.schema — Attribute Coercion, Defaults & Component Registry Meta
   ═══════════════════════════════════════════════════════════════════════ */
const _registry = new Map();

const coerceField = (raw, def, key, opts) => {
  if (raw === undefined || raw === null) return def.default;
  const type = def.type || "string";
  if (type === "bool" || type === "boolean") {
    if (typeof raw === "boolean") return raw;
    const s = String(raw).trim().toLowerCase();
    if (s === "false" || s === "0" || s === "no" || s === "off") return false;
    return s === "" || s === "true" || s === "1" || s === "yes" || s === "on" || has(opts, key);
  }
  if (type === "number") {
    const n = Number(raw);
    if (!Number.isFinite(n)) return def.default ?? 0;
    return DS.control?.quantize
      ? DS.control.quantize(n, { min: def.min ?? -1e9, max: def.max ?? 1e9, step: def.step ?? 1 })
      : Math.max(def.min ?? -Infinity, Math.min(def.max ?? Infinity, n));
  }
  if (type === "enum") {
    const s = String(raw).trim().toLowerCase();
    const allowed = (def.values || []).map((v) => String(v).toLowerCase());
    return allowed.includes(s) ? s : (def.default ?? allowed[0] ?? "");
  }
  if (type === "list") return Array.isArray(raw) ? raw : list(raw);
  if (type === "pairs") return Array.isArray(raw) ? raw : pairs(raw);
  const str = String(raw);
  return str === "" && def.default !== undefined ? def.default : str;
};

const schemaEngine = {
  resolve(rawAttrs = {}, spec = {}) {
    const out = { ...rawAttrs };
    for (const [key, def] of Object.entries(spec)) {
      const cfg = typeof def === "string" ? { type: def } : def;
      out[key] = coerceField(rawAttrs[key], cfg, key, rawAttrs);
    }
    return out;
  },
  register(name, meta = {}) {
    const key = String(name || "").toLowerCase();
    if (!key) return;
    _registry.set(key, { name: key, ...meta });
  },
  describe(name) {
    return _registry.get(String(name || "").toLowerCase()) || null;
  },
  all() {
    return [..._registry.values()];
  },
};

/* ═══════════════════════════════════════════════════════════════════════
   2. DS.bus — Scoped Pub/Sub Event Bus (supports exact, prefix*, and *)
   ═══════════════════════════════════════════════════════════════════════ */
const _subs = new Map();

const busEngine = {
  on(topic, fn) {
    if (!topic || typeof fn !== "function") return () => {};
    let set = _subs.get(topic);
    if (!set) { set = new Set(); _subs.set(topic, set); }
    set.add(fn);
    return () => {
      set.delete(fn);
      if (!set.size) _subs.delete(topic);
    };
  },
  once(topic, fn) {
    if (typeof fn !== "function") return () => {};
    const off = busEngine.on(topic, (payload, t) => {
      off();
      fn(payload, t);
    });
    return off;
  },
  off(topic, fn) {
    const set = _subs.get(topic);
    if (!set) return;
    set.delete(fn);
    if (!set.size) _subs.delete(topic);
  },
  emit(topic, payload = undefined) {
    if (!topic) return 0;
    let count = 0;
    const callSet = (set) => {
      if (!set) return;
      for (const fn of [...set]) {
        try { fn(payload, topic); count++; } catch (err) { errorsEngine.record(`bus:${topic}`, err); }
      }
    };
    callSet(_subs.get(topic));
    for (const [pat, set] of _subs.entries()) {
      if (pat === "*" && topic !== "*") callSet(set);
      else if (pat.endsWith("*") && pat.length > 1) {
        const prefix = pat.slice(0, -1);
        if (topic.startsWith(prefix)) callSet(set);
      }
    }
    return count;
  },
  bind(el, topic, fn) {
    const off = busEngine.on(topic, fn);
    DS.component?.cleanup?.(el, off);
    return off;
  },
};

/* ═══════════════════════════════════════════════════════════════════════
   3. DS.scheduler — rAF Read/Write Batcher, Idle, Debounce & Throttle
   ═══════════════════════════════════════════════════════════════════════ */
const _reads = [];
const _writes = [];
let _scheduled = false;

const flushFrame = () => {
  _scheduled = false;
  while (_reads.length) {
    const fn = _reads.shift();
    try { fn(); } catch (err) { errorsEngine.record("scheduler:read", err); }
  }
  while (_writes.length) {
    const fn = _writes.shift();
    try { fn(); } catch (err) { errorsEngine.record("scheduler:write", err); }
  }
  if (_reads.length || _writes.length) ensureFlush();
};

const ensureFlush = () => {
  if (_scheduled) return;
  _scheduled = true;
  if (typeof requestAnimationFrame === "function") requestAnimationFrame(flushFrame);
  else setTimeout(flushFrame, 16);
};

const schedulerEngine = {
  read(fn) {
    if (typeof fn !== "function") return;
    _reads.push(fn);
    ensureFlush();
  },
  write(fn) {
    if (typeof fn !== "function") return;
    _writes.push(fn);
    ensureFlush();
  },
  idle(fn, timeout = 350) {
    if (typeof fn !== "function") return () => {};
    if (typeof requestIdleCallback === "function") {
      const id = requestIdleCallback(fn, { timeout });
      return () => cancelIdleCallback(id);
    }
    const id = setTimeout(fn, Math.min(timeout, 120));
    return () => clearTimeout(id);
  },
  debounce(fn, ms = 120) {
    let t = 0;
    const wrapped = (...args) => {
      clearTimeout(t);
      t = setTimeout(() => fn(...args), ms);
    };
    wrapped.cancel = () => { clearTimeout(t); t = 0; };
    return wrapped;
  },
  throttle(fn, ms = 100) {
    let last = 0, t = 0;
    const wrapped = (...args) => {
      const now = performance.now();
      const rem = ms - (now - last);
      if (rem <= 0) {
        clearTimeout(t); t = 0;
        last = now;
        fn(...args);
      } else if (!t) {
        t = setTimeout(() => { t = 0; last = performance.now(); fn(...args); }, rem);
      }
    };
    wrapped.cancel = () => { clearTimeout(t); t = 0; };
    return wrapped;
  },
  every(el, ms, fn, { active = true } = {}) {
    if (typeof fn !== "function") return { stop: () => {}, pause: () => {}, resume: () => {} };
    let iv = 0;
    let paused = !active;
    const stop = () => {
      if (iv) { clearInterval(iv); iv = 0; }
      if (typeof document !== "undefined") document.removeEventListener("visibilitychange", onVis);
    };
    const tick = () => {
      if (el && !el.isConnected) { stop(); return; }
      if (typeof document !== "undefined" && document.hidden) return;
      try { fn(); } catch (err) { errorsEngine.record("scheduler:every", err); }
    };
    const onVis = () => {
      if (!paused && !document.hidden && !iv) iv = setInterval(tick, ms);
      else if (document.hidden && iv) { clearInterval(iv); iv = 0; }
    };
    const resume = () => {
      paused = false;
      if (!iv && (typeof document === "undefined" || !document.hidden)) iv = setInterval(tick, ms);
    };
    const pause = () => {
      paused = true;
      if (iv) { clearInterval(iv); iv = 0; }
    };
    if (typeof document !== "undefined") document.addEventListener("visibilitychange", onVis);
    if (!paused) resume();
    if (el) DS.component?.cleanup?.(el, stop);
    return { stop, pause, resume };
  },
};

/* ═══════════════════════════════════════════════════════════════════════
   4. DS.errors — Per-Component Error Boundary & Diagnostic Log
   ═══════════════════════════════════════════════════════════════════════ */
const _errorLog = [];
const MAX_ERRORS = 40;

const errorsEngine = {
  record(source, err) {
    const entry = {
      source: String(source || "unknown"),
      message: String(err?.message || err),
      time: Date.now(),
    };
    _errorLog.push(entry);
    if (_errorLog.length > MAX_ERRORS) _errorLog.shift();
    if (typeof console !== "undefined") console.warn(`[LRDL:${entry.source}]`, err);
    return entry;
  },
  boundary(source, fn, fallbackHtml = null) {
    try {
      return fn();
    } catch (err) {
      const entry = errorsEngine.record(source, err);
      if (fallbackHtml !== null) return fallbackHtml;
      return `<div class="lrdl-box lrdl-error-boundary" data-box="flat" role="alert"><b>${esc(entry.source)}</b><span>${esc(entry.message)}</span></div>`;
    }
  },
  list() {
    return [..._errorLog];
  },
  clear() {
    _errorLog.length = 0;
  },
};

/* ═══════════════════════════════════════════════════════════════════════
   5. DS.a11y — ID Generation, ARIA Association & Live Announcements
   ═══════════════════════════════════════════════════════════════════════ */
let _idSeq = 0;

const a11yEngine = {
  id(prefix = "lrdl") {
    return `${prefix}-${++_idSeq}`;
  },
  associate(el, targetId, attr = "aria-describedby") {
    if (!el || !targetId) return;
    const cur = (el.getAttribute(attr) || "").split(/\s+/).filter(Boolean);
    if (!cur.includes(targetId)) {
      cur.push(targetId);
      el.setAttribute(attr, cur.join(" "));
    }
  },
  dissociate(el, targetId, attr = "aria-describedby") {
    if (!el || !targetId) return;
    const cur = (el.getAttribute(attr) || "").split(/\s+/).filter((x) => x && x !== targetId);
    if (cur.length) el.setAttribute(attr, cur.join(" "));
    else el.removeAttribute(attr);
  },
  announce(msg, politeness = "polite") {
    const id = politeness === "assertive" ? "v9-live-assertive" : "v9-live";
    let live = document.getElementById(id);
    if (!live) {
      live = document.createElement("div");
      live.id = id;
      live.className = "sr-only";
      live.setAttribute("aria-live", politeness);
      live.setAttribute("aria-atomic", "true");
      document.body.appendChild(live);
    }
    live.textContent = "";
    requestAnimationFrame(() => { live.textContent = String(msg ?? ""); });
  },
};

/* ═══════════════════════════════════════════════════════════════════════
   6. DS.form — Universal Serialization, Validation & Reset Helpers
   ═══════════════════════════════════════════════════════════════════════ */
const formEngine = {
  serialize(formEl) {
    if (!formEl?.querySelectorAll) return {};
    const data = {};
    formEl.querySelectorAll("input, textarea, select, [data-wrap-stepper]").forEach((el) => {
      const key = el.getAttribute("name") || el.dataset.name || el.id;
      if (!key) return;
      if (el.hasAttribute("data-wrap-stepper")) {
        data[key] = Number(el.dataset.value ?? el.querySelector("[data-value]")?.textContent ?? 0);
      } else if (el.type === "checkbox") {
        data[key] = Boolean(el.checked);
      } else if (el.type === "radio") {
        if (el.checked) data[key] = el.value;
      } else {
        data[key] = el.value;
      }
    });
    return data;
  },

  validate(formEl, rules = {}) {
    const values = formEngine.serialize(formEl);
    const errors = {};
    let firstInvalidEl = null;

    formEl?.querySelectorAll("[aria-invalid]").forEach((el) => el.removeAttribute("aria-invalid"));
    formEl?.querySelectorAll("[data-error-for]").forEach((el) => { el.textContent = ""; el.hidden = true; });

    for (const [key, rule] of Object.entries(rules)) {
      const val = values[key];
      const str = String(val ?? "").trim();
      let msg = "";
      if (rule.required && !str) msg = rule.message || `${key} is required`;
      else if (rule.minLength && str.length < rule.minLength) msg = rule.message || `Minimum ${rule.minLength} characters`;
      else if (rule.pattern && !rule.pattern.test(str)) msg = rule.message || `Invalid ${key}`;
      else if (typeof rule.custom === "function") {
        const res = rule.custom(val, values);
        if (typeof res === "string" && res) msg = res;
        else if (res === false) msg = rule.message || `Invalid ${key}`;
      }
      if (msg) {
        errors[key] = msg;
        const fieldEl = formEl?.querySelector(`[name="${CSS.escape(key)}"], #${CSS.escape(key)}, [data-name="${CSS.escape(key)}"]`);
        if (fieldEl) {
          fieldEl.setAttribute("aria-invalid", "true");
          if (!firstInvalidEl) firstInvalidEl = fieldEl;
          const errEl = formEl.querySelector(`[data-error-for="${CSS.escape(key)}"]`);
          if (errEl) {
            if (!errEl.id) errEl.id = a11yEngine.id("err");
            errEl.textContent = msg;
            errEl.hidden = false;
            a11yEngine.associate(fieldEl, errEl.id);
          }
        }
      }
    }

    const valid = Object.keys(errors).length === 0;
    if (!valid && firstInvalidEl) {
      DS.haptic?.("warn", firstInvalidEl);
      DS.motion?.shake?.(firstInvalidEl);
      a11yEngine.announce(Object.values(errors)[0], "assertive");
    }
    return { valid, errors, values, firstInvalid: firstInvalidEl };
  },

  reset(formEl) {
    if (!formEl) return;
    if (typeof formEl.reset === "function") formEl.reset();
    formEl.querySelectorAll("[aria-invalid]").forEach((el) => el.removeAttribute("aria-invalid"));
    formEl.querySelectorAll("[data-error-for]").forEach((el) => { el.textContent = ""; el.hidden = true; });
  },
};

Object.assign(DS, {
  schema: schemaEngine,
  bus: busEngine,
  scheduler: schedulerEngine,
  errors: errorsEngine,
  a11y: a11yEngine,
  form: formEngine,
});

export {
  schemaEngine as schema,
  busEngine as bus,
  schedulerEngine as scheduler,
  errorsEngine as errors,
  a11yEngine as a11y,
  formEngine as form,
};
