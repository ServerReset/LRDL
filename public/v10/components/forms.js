/* Forms: every control, the form that holds them, and a finished sign-in. */
import { define, html, raw, list, nums, oneOf, attrs } from "../core/element.js";
import { btn, ibtn, icon, tile } from "../kit/parts.js";
import { range as keys, picker } from "../kit/controls.js";
import { control, named, askFor, hidden, commit, hush, sync, many, valueOf, find, options, dropdown, glide, rail, slide, toHex, toHsv, parseColor, parseTime, h12 } from "../kit/forms.js";
import { calendar, calendarKeys, parseDate, limit } from "../kit/forms-dates.js";
import { addDays, addMonths } from "../kit/dates.js";
import { polar } from "../kit/chart.js";
import { drag, clamp, snap, rtl, announce } from "../core/input.js";
import { animate, still, unit } from "../core/motion.js";
import { num, money, date, time, isoDay, bytes } from "../core/format.js";
import { feel } from "../core/feel.js";

const ITEMS = () => list("label", "value", "sub", "icon", "group");
const camel = (s) => s.trim().toLowerCase().replace(/[^\p{L}\p{N}]+(.)?/gu, (_, c) => (c || "").toUpperCase());
/* a value that may be text or an array: attributes give text, scripts either */
const any = { __type: "any", default: "", parse: (v) => v ?? "" };
const pad = (n) => String(n).padStart(2, "0");

export default () => {
  /* ── form ─────────────────────────────────────────────────────────── */
  const TAGS = ["select", "combobox", "tags", "checkbox", "switch", "checks", "radios", "segmented", "slider", "range", "stepper", "pin", "date", "daterange", "time", "color", "upload", "rating", "signature", "knob"];
  const build = (f) => {
    const [type, arg = ""] = (f.type || "text").split(/:(.*)/s); const has = (w) => f.flags.split(/\s+/).includes(w); const limits = arg.match(/^(-?[\d.]+)-(-?[\d.]+)$/); const tag = TAGS.includes(type) ? type : "input";
    return html`<lr-${raw(tag)}${attrs({ label: f.label, name: f.name || camel(f.label), type: tag === "input" && type, hint: f.hint, required: has("required"), "data-half": has("half") && true, items: !limits && arg ? arg.split(",").join(";") : null, min: limits?.[1], max: limits?.[2] })}></lr-${raw(tag)}>`;
  };
  const hostOf = (el) => { for (let p = el.parentElement; p; p = p.parentElement) if (p.validate) return p; return null; };
  const controls = (c) => c.$$("form *").filter((el) => el.closest("lr-form") === c.el && !hostOf(el) && (el.validate || (/^(INPUT|SELECT|TEXTAREA)$/.test(el.tagName) && el.type !== "hidden")));
  define("form", {
    host: (c) => (c.p.plain ? "" : "lr-surface"),
    props: { title: "", lead: "", fields: list("label", "type", "flags", "hint", "name"), submit: "", cancel: "", success: "", action: "", tone: "", plain: false },
    render: (c) => { const p = c.p; const s = c.state; const own = c.nodes().some((n) => n.matches?.("[type=submit]") || n.querySelector?.("[type=submit]"));
      return html`<form class="lr-form" novalidate${s.phase === "sent" ? raw(" hidden") : ""}>
        ${(p.title || p.lead) && html`<header class="lr-form-head">${p.title && html`<h3 class="lr-title" size="lg">${p.title}</h3>`}${p.lead && html`<p class="lr-sub">${p.lead}</p>`}</header>`}
        <div class="lr-form-note" role="alert">${s.note && html`<p class="lr-label">${s.note}</p>`}${s.wrong?.length > 1 && html`<ul role="list">${s.wrong.map((w, i) => html`<li><button type="button" data-act="jump" data-i="${i}"${attrs({ "data-fixed": w.fixed })}>${w.label}</button></li>`)}</ul>`}</div>
        ${p.fields.length > 0 && html`<div class="lr-form-grid">${p.fields.map(build)}</div>`}${c.slot("", "lr-form-grid")}
        ${!own && html`<footer class="lr-cluster lr-form-foot">${btn({ type: "submit", label: s.phase === "done" ? "Done" : p.submit || "Send", icon: s.phase === "done" && "check", tone: p.tone || "accent", size: "lg", loading: s.phase === "busy", disabled: s.phase === "busy" })}${p.cancel && btn({ label: p.cancel, variant: "ghost", size: "lg", act: "cancel" })}</footer>`}
      </form><div class="lr-form-done" role="status">${s.phase === "sent" && html`${tile("check", { size: "lg", tone: "mint" })}<p class="lr-title" size="lg">${p.success}</p>${btn({ label: "Start again", variant: "link", act: "again" })}`}</div>`; },
    on: {
      submit: (e, t, c) => { e.preventDefault(); c.el.send(); },
      "click [data-act=jump]": (e, t, c) => c.state.wrong[t.dataset.i]?.el.focus(),
      "click [data-act=cancel]": (e, t, c) => { if (c.emit("cancel")) c.el.reset(); },
      "click [data-act=again]": (e, t, c) => { c.el.reset(); controls(c)[0]?.focus(); },
      reset: (e, t, c) => { Object.assign(c.state, { note: "", wrong: [], phase: "" }); c.refresh(); },
      /* tick items off, but keep the list: collapsing it would slide the button out from under a click */
      change: (e, t, c) => { if (c.state.wrong?.length > 1) queueMicrotask(() => { for (const w of c.state.wrong) w.fixed = w.el.validate ? !w.el.error : w.el.validity.valid; c.refresh(); }); },
    },
    methods: {
      /** data() -> { name: value } with real types */
      data: (c) => { const out = {}; for (const el of controls(c)) if (el.read && el.name && !el.disabled) out[el.name] = el.read(); const mine = new Set(Object.keys(out)); for (const [k, v] of new FormData(c.$("form"))) if (!mine.has(k)) out[k] = k in out ? [].concat(out[k], v) : v; return out; },
      /** fail("Message") or fail({ email: "Already taken" }) */
      fail: (c, why) => { const s = c.state; const by = why && typeof why === "object" ? why : {}; s.phase = ""; s.wrong = controls(c).filter((el) => by[el.name]).map((el) => { el.error = by[el.name]; return { el, label: el.label || el.name }; }); s.note = typeof why === "string" ? why : s.wrong.length === 1 ? "" : "That did not go through"; c.refresh(); feel("error"); s.wrong[0]?.el.focus(); },
      reset: (c) => c.$("form").reset(),
      /* a listener may call event.waitUntil(promise): busy until it settles, and a
         rejection with { fields: { name: "message" } } lands on those fields */
      send: async (c) => {
        const s = c.state; if (s.phase === "busy") return;
        s.wrong = controls(c).filter((el) => (el.validate ? el.validate() : !el.checkValidity())).map((el) => ({ el, label: el.label || el.aria || el.labels?.[0]?.textContent.trim() || el.name || "Field" }));
        s.note = s.wrong.length > 1 ? `${s.wrong.length} things need another look` : ""; c.refresh();
        if (s.wrong.length) { feel("error"); s.wrong[0].el.focus(); animate(c.$(".lr-form-foot"), "shake", { ms: 300 }); return; }
        let wait = null; const ev = new CustomEvent("submit-data", { bubbles: true, cancelable: true, detail: c.el.data() }); ev.waitUntil = (p) => { wait = p; };
        const body = c.p.action && new FormData(c.$("form"));
        if (!c.el.dispatchEvent(ev)) return;
        if (!wait && body) wait = fetch(c.p.action, { method: "POST", body }).then((r) => { if (!r.ok) throw Error("The server said no. Try again in a minute"); });
        if (!wait && c.el.hasAttribute("demo")) wait = new Promise((ok) => setTimeout(ok, 900));
        if (wait) { s.phase = "busy"; c.refresh(); try { await wait; } catch (err) { c.el.fail(err?.fields || "That did not go through. Try again"); return; } }
        s.phase = c.p.success ? "sent" : "done"; c.refresh(); feel("success"); c.emit("done");
        if (c.p.success) animate(c.$(".lr-form-done .lr-tile"), "pop", { bounce: .5, ms: 600 }); else setTimeout(() => { if (s.phase === "done") { s.phase = ""; c.refresh(); } }, 1800);
      },
    },
  });

  /* ── input ────────────────────────────────────────────────────────── */
  const score = (v) => { if (!v) return 0; const pool = [[/[a-z]/, 26], [/[A-Z]/, 26], [/\d/, 10], [/[^a-z\d]/i, 32]].reduce((n, [re, k]) => n + (re.test(v) ? k : 0), 0); const bits = ((new Set(v).size + v.length) / 2) * Math.log2(pool) * (/^(pass|qwer|1234|abcd|letm)/i.test(v) ? .4 : 1); return v.length < 8 || bits < 34 ? 1 : bits < 48 ? 2 : bits < 66 ? 3 : 4; };
  const WORDS = ["Eight characters or more", "Easy to guess. Keep going", "Getting there", "Good", "Strong. Nobody is guessing that"];
  const shape = { email: (v) => (!v.includes("@") ? "An email address needs an @ in it" : !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v) ? "Finish the address, like name@example.com" : ""), url: (v) => (/^(https?:\/\/)?[^\s.]+\.[^\s]{2,}$/.test(v) ? "" : "Web addresses look like example.com"), tel: (v) => (/[^\d\s()+.\-x]/i.test(v) ? "Use digits only" : v.replace(/\D/g, "").length < 7 ? "That number looks too short" : "") };
  const AUTO = { email: "email", tel: "tel", url: "url", password: "current-password" };
  control.define("input", {
    props: { type: oneOf("text", "email", "password", "search", "number", "tel", "url", "textarea"), value: "", placeholder: "", icon: "", suffix: "", min: "", max: "", pattern: "", match: "", autocomplete: "", strength: false },
    ask: askFor("Enter"),
    problem: (c) => { const { type, value: v, min, max, pattern, strength, match } = c.p; const n = v.trim(); const x = +n.replace(/,/g, "");
      if (match) { const o = c.el.closest("form")?.querySelector(`[name="${match}"]`); if (o && o.value !== v) return "These two do not match"; }
      if (type === "number") return Number.isNaN(x) ? "Enter a number" : min !== "" && x < +min ? `Enter ${num(+min)} or more` : max !== "" && x > +max ? `Enter ${num(+max)} or less` : "";
      if (strength && score(v) < 2) return v.length < 8 ? `Use at least 8 characters. ${8 - v.length} to go` : "That one is easy to guess. Make it longer";
      if (min && v.length < +min) return `A little longer please: ${+min - v.length} more characters`;
      if (max && v.length > +max) return `Too long by ${v.length - max}`;
      return shape[type]?.(n) || (pattern && !new RegExp(`^(?:${pattern})$`, "u").test(v) ? "That is not in the right format" : ""); },
    read: (c) => (c.p.type === "number" && c.p.value !== "" ? +c.p.value.replace(/,/g, "") : c.p.value),
    side: (c) => c.p.max !== "" && c.p.type !== "number" && html`<span class="lr-meta lr-tab lr-count" aria-hidden="true"${attrs({ "data-over": c.p.value.length > +c.p.max && true })}>${c.p.value.length}/${c.p.max}</span>`,
    body: (c) => { const p = c.p; const t = p.type; const area = t === "textarea"; const secret = t === "password"; const before = c.el.getAttribute("prefix"); const show = c.state.show; const sc = p.strength && score(p.value);
      const at = attrs({ id: c.id("in"), name: p.name, placeholder: p.placeholder, required: p.required, disabled: p.disabled, autocomplete: p.autocomplete || (secret && (p.strength || p.match) ? "new-password" : AUTO[t]), inputmode: t === "number" && "decimal", ...named(c, { fallback: { search: "Search", email: "Email", password: "Password" }[t] || "Text" }) });
      return html`<div class="lr-control lr-input">${(p.icon || t === "search") && icon(p.icon || "search")}${before && html`<span class="lr-affix">${before}</span>`}${area ? html`<textarea rows="3"${at}></textarea>` : html`<input type="${secret ? (show ? "text" : t) : t === "number" ? "text" : t}"${at}>`}${p.suffix && html`<span class="lr-affix">${p.suffix}</span>`}${secret && ibtn(show ? "eye-off" : "eye", show ? "Hide password" : "Show password", { act: "reveal", size: "sm", disabled: p.disabled })}${t === "search" && p.value && !p.disabled && ibtn("x", "Clear", { act: "clear", size: "sm" })}</div>${p.strength && html`<div class="lr-strength" data-score="${sc}"><span aria-hidden="true"><i></i><i></i><i></i><i></i></span><p class="lr-hint" role="status">${WORDS[sc]}</p></div>`}`; },
    on: {
      "click [data-act=reveal]": (e, t, c) => { c.state.show = !c.state.show; c.refresh(); },
      "click [data-act=clear]": (e, t, c) => { commit(c, { value: "" }); c.el.focus(); },
      "keydown input": (e, t, c) => { if (e.key === "Escape" && c.p.type === "search" && c.p.value) { e.preventDefault(); commit(c, { value: "" }); } },
    },
    setup: (c) => {
      const t = c.$("input,textarea"); sync(c, t); if (t.localName === "input") t.defaultValue = c.p.value; else if (t.form) c.on(t.form, "reset", () => setTimeout(() => sync(c, t)));
      const grow = c.state.grow = () => { if (t.localName === "textarea" && !CSS.supports("field-sizing", "content")) { t.style.height = "auto"; t.style.height = `${t.scrollHeight}px`; } }; grow();
      c.on(c.el, "input", (e) => { if (e.target === t) c.set({ value: t.value }); }, { capture: true });
      const mo = new MutationObserver(() => c.refresh()); mo.observe(c.el, { attributeFilter: ["prefix"] }); return () => mo.disconnect();
    },
    update: (c) => { sync(c, c.$("input,textarea")); c.state.grow(); },
  });

  /* ── select ───────────────────────────────────────────────────────── */
  const chosen = (c) => { if (c.p.multiple && !Array.isArray(c.p.value)) c.p.value = many(c.p.value); return c.p.multiple ? c.p.value : c.p.value === "" ? [] : [String(c.p.value)]; };
  const none = (q) => html`<p class="lr-sub lr-menu-none">${q ? "No matches" : "Nothing to choose from"}</p>`;
  const listbox = (c, body) => html`<div role="listbox" id="${c.id("list")}" aria-label="${c.p.label || c.p.aria || "Options"}"${attrs({ "aria-multiselectable": c.p.multiple && "true" })}>${body}</div>`;
  control.define("select", {
    props: { items: ITEMS(), value: any, placeholder: "", multiple: false, icon: "" },
    ask: "Pick one", target: ".lr-select",
    body: (c) => { const p = c.p; const v = chosen(c); const on = p.items.filter((o) => v.includes(valueOf(o))); const got = find(p.items, c.state.q); const ic = (on.length === 1 && on[0].icon) || p.icon;
      return html`<button type="button" class="lr-control lr-select" role="combobox" aria-haspopup="listbox" aria-expanded="false" aria-controls="${c.id("list")}"${attrs({ id: c.id("in"), disabled: p.disabled, ...named(c, { group: true, suffix: on.length > 1 ? "v n" : "v", fallback: "Choose" }) })}>${ic && icon(ic)}<span class="lr-ellip" id="${c.id("in")}-v"${attrs({ "data-empty": !v.length && true })}>${on.map((o) => o.label).join(", ") || v.join(", ") || p.placeholder || "Choose"}</span>${on.length > 1 && html`<span class="lr-meta lr-tab" aria-hidden="true" id="${c.id("in")}-n">${on.length}</span>`}${icon("chevrons-up-down")}</button>
      <div class="lr-menu" popover="manual">${p.items.length > 8 && html`<div class="lr-menu-find">${icon("search")}<input type="text" role="combobox" aria-expanded="true" aria-controls="${c.id("list")}" aria-label="Filter options" placeholder="Filter" autocomplete="off"></div>`}${listbox(c, options(got, v))}${!got.length && none(c.state.q)}</div>${hidden(c, p.multiple ? v : String(p.value))}`; },
    setup: (c) => {
      const trigger = c.$(".lr-select"); const panel = c.$(".lr-menu"); let list = null; const filter = () => c.$(".lr-menu-find input");
      const pick = (o) => { const v = o.dataset.value; if (c.p.multiple) { commit(c, { value: c.p.value.includes(v) ? c.p.value.filter((x) => x !== v) : [...c.p.value, v] }); return; } const same = String(c.p.value) === v; drop.close(); trigger.focus(); if (!same) commit(c, { value: v }); };
      const drop = dropdown(c, { anchor: trigger, panel, match: true, focus: () => filter() || "none", onOpen: () => { c.state.q = ""; if (filter()) filter().value = ""; c.refresh(); }, onClose: () => { list?.reset(); list?.stop(); list = null; } });
      const open = () => { drop.open(); if (!drop.isOpen) return; list = picker(filter() || trigger, panel, { pick, close: () => drop.close(false), typeahead: !filter() }); list.active(c.$('[role=option][aria-selected="true"]') || c.$("[role=option]")); };
      c.on(trigger, "click", () => (drop.isOpen ? drop.close() : open()));
      c.on(trigger, "keydown", (e) => { if (!drop.isOpen && /^Arrow(Up|Down)$/.test(e.key)) { e.preventDefault(); open(); } });
      hush(c, panel); c.on(panel, "input", (e) => { c.state.q = e.target.value; c.refresh(); list?.active(c.$("[role=option]")); });
    },
  });

  /* ── combobox and tags: one typing field over the same list ───────── */
  const combo = (free) => ({
    props: { items: ITEMS(), value: any, placeholder: "", multiple: free, create: free, icon: "", max: 0 },
    ask: free ? "Add at least one" : "Pick one", target: ".lr-combo input",
    side: (c) => c.p.max > 0 && html`<span class="lr-meta lr-tab lr-count" aria-hidden="true">${chosen(c).length}/${c.p.max}</span>`,
    body: (c) => { const p = c.p; const s = c.state; const v = chosen(c); const q = (s.q || "").trim(); const label = (x) => p.items.find((o) => valueOf(o) === x)?.label || x;
      const got = find(free ? p.items.filter((o) => !v.includes(valueOf(o))) : p.items, q); const fresh = p.create && p.items.length > 0 && q && ![...p.items.map((o) => o.label), ...v].some((x) => x.toLowerCase() === q.toLowerCase());
      s.empty = free && !got.length && !fresh;
      return html`<div class="lr-control lr-combo">${p.icon && icon(p.icon)}${p.multiple && v.map((x, i) => html`<span class="lr-chip" variant="plain" data-key="${x}"${attrs({ "data-armed": s.armed === x && true })}><span>${label(x)}</span><button type="button" data-act="drop" data-i="${i}" tabindex="-1" aria-label="Remove ${label(x)}"${attrs({ disabled: p.disabled })}>${icon("x")}</button></span>`)}<input type="text" role="combobox" autocomplete="off" aria-autocomplete="list" aria-expanded="false" aria-controls="${c.id("list")}"${attrs({ id: c.id("in"), disabled: p.disabled, placeholder: p.multiple && v.length ? "" : p.placeholder || (free ? "Type and press Enter" : "Search"), ...named(c, { fallback: free ? "Tags" : "Search" }) })}>${!free && icon("chevrons-up-down")}</div>
      <div class="lr-menu" popover="manual">${listbox(c, html`${options(got, v)}${fresh && html`<div class="lr-option" role="option" aria-selected="false" data-new data-key="new">${icon("plus")}<span>Add <strong>${q}</strong></span></div>`}`)}${!got.length && !fresh && none(q)}</div>${hidden(c, p.multiple ? v : String(p.value))}`; },
    on: { "click [data-act=drop]": (e, t, c) => { c.state.take(c.p.value[t.dataset.i]); c.el.focus(); } },
    setup: (c) => {
      const s = c.state; const input = c.$(".lr-combo input"); const panel = c.$(".lr-menu"); const box = c.$(".lr-combo");
      const shown = () => (c.p.multiple ? "" : c.p.items.find((o) => valueOf(o) === String(c.p.value))?.label ?? String(c.p.value));
      const settle = () => { s.q = ""; s.armed = null; input.value = shown(); c.refresh(); };
      const add = (v) => { v = v.trim(); if (!v) return; if (!c.p.multiple) { commit(c, { value: v }); return; } if (c.p.value.includes(v)) { animate(c.$(`.lr-chip[data-key="${CSS.escape(v)}"]`), "shake", { ms: 260 }); return; } if (c.p.max && c.p.value.length >= c.p.max) { c.set({ error: `That is all ${c.p.max}. Remove one first` }); feel("warn"); return; } commit(c, { value: [...c.p.value, v] }); };
      s.take = (v) => { commit(c, { value: c.p.value.filter((x) => x !== v) }); announce(`Removed ${v}`); };
      const pick = (o) => { const v = "new" in o.dataset ? s.q : o.dataset.value; if (c.p.multiple && c.p.value.includes(v)) s.take(v); else add(v); settle(); list.reset(); if (!c.p.multiple || s.empty) drop.close(false); input.focus(); };
      const drop = dropdown(c, { anchor: box, panel, trigger: input, match: true, onClose: () => list.reset() });
      const list = picker(input, panel, { pick, close: () => drop.close(false) });
      const open = () => { if (!s.empty) drop.open(); };
      c.on(box, "click", (e) => { if (e.target.closest("button")) return; input.focus(); if (!c.p.multiple) input.select(); open(); });
      hush(c, input); hush(c, panel);
      c.on(input, "input", () => { s.q = input.value; s.armed = null; if (/[,;\n]/.test(s.q) && c.p.create && c.p.multiple) { many(s.q).forEach(add); settle(); drop.close(false); return; } c.refresh(); if (s.empty) drop.close(false); else open(); list.active(s.q ? c.$("[role=option]") : null); });
      c.on(input, "keydown", (e) => {
        if (e.key === "Enter" && !list.current && s.q?.trim()) { e.preventDefault(); if (c.p.create) { add(input.value); settle(); } }
        else if (/^Arrow(Up|Down)$/.test(e.key)) open();
        else if (e.key === "Backspace" && !input.value && c.p.multiple && c.p.value.length) { const last = c.p.value.at(-1); if (s.armed === last) { s.armed = null; s.take(last); } else { s.armed = last; c.refresh(); } }
      });
      c.on(input, "blur", () => queueMicrotask(() => { if (!c.el.isConnected) return; if (free) add(input.value); else if (!c.p.multiple && !input.value && c.p.value !== "") commit(c, { value: "" }); settle(); }));
      input.value = shown(); s.show = () => { if (document.activeElement !== input) input.value = shown(); };
    },
    update: (c, ch) => { if (ch.has("value") || ch.has("items")) c.state.show(); },
  });
  control.define("combobox", combo(false)); control.define("tags", combo(true));

  /* ── ticks: checkbox, switch, checks, radios ──────────────────────── */
  const box = (at, round) => html`<span class="lr-box"${attrs({ "data-round": round && true })}><input${attrs(at)}>${round ? "" : icon("check")}</span>`;
  const words = (label, sub, id) => html`<span class="lr-row-text"><span class="lr-label">${label}</span>${sub && html`<span class="lr-meta"${attrs({ id })}>${sub}</span>`}</span>`;
  const TICK = {
    bare: true, blank: (c) => !c.p.checked, read: (c) => c.p.checked,
    setup: (c) => { const t = c.$("input"); t.defaultChecked = t.checked = c.p.checked; t.indeterminate = Boolean(c.p.mixed); c.on(c.el, "input", (e) => { if (e.target === t) c.set({ checked: t.checked, mixed: false }); }, { capture: true }); },
    update: (c) => { const t = c.$("input"); t.checked = c.p.checked; t.indeterminate = Boolean(c.p.mixed); },
  };
  const tickAt = (c, more) => ({ type: "checkbox", id: c.id("in"), name: c.p.name, value: c.p.value, disabled: c.p.disabled, ...named(c, { fallback: "Tick" }), ...more });
  control.define("checkbox", { ...TICK, props: { checked: false, mixed: false, value: "on" }, ask: "Tick this to continue",
    body: (c) => html`<label class="lr-tick">${box(tickAt(c))}${c.p.label && words(c.p.label, c.p.hint, `${c.id("in")}-hint`)}</label>` });
  control.define("switch", { ...TICK, props: { checked: false, icon: "", value: "on" }, ask: "Switch this on to continue",
    body: (c) => html`<label class="lr-tick">${c.p.icon && icon(c.p.icon)}${c.p.label && words(c.p.label, c.p.hint, `${c.id("in")}-hint`)}<span class="lr-toggle"><input${attrs(tickAt(c, { role: "switch" }))}><i></i></span></label>`,
    setup: (c) => { TICK.setup(c); const t = c.$("input"); c.cleanup(drag(c.$(".lr-toggle"), { start: () => !c.p.disabled, move: ({ dx }) => { if (((rtl(t) ? -dx : dx) > 0) !== t.checked) t.click(); } }, { axis: "x", threshold: 5 })); } });

  const group = (one) => ({
    props: { items: ITEMS(), value: any }, target: "input:checked,input", ask: one ? "Pick one" : "Pick at least one", read: (c) => (one ? c.p.value : many(c.p.value)), blank: (c) => !many(c.p.value).length,
    body: (c) => { const p = c.p; const v = one ? [String(p.value)] : (p.value = many(p.value));
      return html`<div class="lr-choices"${attrs({ role: one ? "radiogroup" : "group", ...named(c, { group: true, fallback: "Options" }) })}>${one && raw('<i class="lr-glide" aria-hidden="true"></i>')}${p.items.map((o) => html`<label class="lr-tick">${o.icon && icon(o.icon)}${words(o.label, o.sub)}${box({ type: one ? "radio" : "checkbox", name: p.name || (one && c.id("g")), value: valueOf(o), checked: v.includes(valueOf(o)), disabled: p.disabled }, one)}</label>`)}${!p.items.length && none()}</div>`; },
    setup: (c) => { c.on(c.el, "input", () => { const on = c.$$("input:checked").map((x) => x.value); c.set({ value: one ? on[0] ?? "" : on }); }, { capture: true }); if (one) c.state.glide = glide(c, c.$(".lr-choices"), ".lr-tick:has(:checked)"); },
    update: (c) => { const v = one ? [String(c.p.value)] : many(c.p.value); for (const x of c.$$("input")) x.checked = v.includes(x.value); c.state.glide?.(); },
  });
  control.define("checks", group(false)); control.define("radios", group(true));

  /* ── segmented ────────────────────────────────────────────────────── */
  control.define("segmented", {
    props: { items: list("label", "value", "icon"), value: "" }, ask: "Pick one", target: "input:checked,input",
    body: (c) => { const p = c.p; if (p.value === "" && p.items.length && !p.required) p.value = valueOf(p.items[0]);
      return html`<div class="lr-seg" role="radiogroup"${attrs(named(c, { group: true, fallback: "Options" }))}><i class="lr-glide" aria-hidden="true"></i>${p.items.map((o) => html`<label>${o.icon && icon(o.icon)}<input type="radio"${attrs({ name: p.name || c.id("g"), value: valueOf(o), checked: valueOf(o) === String(p.value), disabled: p.disabled, "aria-label": !o.label && o.icon })}>${o.label && html`<span>${o.label}</span>`}</label>`)}</div>`; },
    setup: (c) => {
      const s = c.$(".lr-seg"); c.on(c.el, "input", () => c.set({ value: c.$("input:checked")?.value ?? "" }), { capture: true });
      c.state.glide = glide(c, s, "label:has(:checked)");
      /* scrub: slide along the control and the thumb follows */
      c.cleanup(drag(s, { start: () => !c.p.disabled && s.scrollWidth <= s.clientWidth, move: ({ x }) => { const t = c.$$(".lr-seg > label").find((l) => { const r = l.getBoundingClientRect(); return x >= r.left && x <= r.right; })?.querySelector("input"); if (t && !t.checked) t.click(); } }, { axis: "x", threshold: 6 }));
    },
    update: (c) => { for (const x of c.$$("input")) x.checked = x.value === String(c.p.value); c.state.glide(); const s = c.$(".lr-seg"); const t = c.$("label:has(:checked)"); if (t && s.scrollWidth > s.clientWidth) s.scrollTo({ left: t.offsetLeft - (s.clientWidth - t.offsetWidth) / 2, behavior: still() ? "auto" : "smooth" }); },
  });

  /* ── slider and range ─────────────────────────────────────────────── */
  const say = (c) => (v) => (c.p.currency ? money(v, c.p.currency) : `${num(v)}${c.p.unit && (/^[%°]/.test(c.p.unit) ? "" : " ")}${c.p.unit}`);
  const wide = (c) => `calc(${Math.max(...[c.p.min, c.p.max].map((v) => say(c)(v).length), 2)}ch + 1.75rem)`;
  const part = (c) => (c.p.value - c.p.min) / (c.p.max - c.p.min || 1);
  const SCALE = { min: 0, max: 100, step: 1, unit: "", currency: "", tone: "" };
  const face = (k) => html`<svg class="lr-face" viewBox="0 0 24 24" aria-hidden="true"><path d="M8.2 8.6v1.6M15.8 8.6v1.6"/><path d="M6.8 ${15.6 - (k - .5) * 2.4}Q12 ${15.6 + (k - .5) * 9} 17.2 ${15.6 - (k - .5) * 2.4}"/></svg>`;
  const MOODS = ["Awful", "Rough", "Okay", "Good", "Great"]; const mood = (c) => MOODS[Math.round(part(c) * 4)];
  control.define("slider", {
    props: { ...SCALE, value: NaN, marks: list("at", "label"), icon: "", iconEnd: "", mood: false }, blank: () => false, target: ".lr-thumb",
    side: (c) => c.p.mood && html`<span class="lr-mood-word" aria-hidden="true">${mood(c)}</span>`,
    body: (c) => { const p = c.p; p.value = Number.isNaN(p.value) ? snap((p.min + p.max) / 2, p.step, p.min) : clamp(p.value, p.min, p.max);
      return html`<div class="lr-slider">${p.icon && icon(p.icon)}<div>${rail(c, [{ v: p.value, body: p.mood ? face(part(c)) : say(c)(p.value), aria: named(c, { group: true }) }], { width: p.mood ? "2.625rem" : wide(c), cls: p.mood && "lr-mood" })}${p.marks.length > 0 && html`<div class="lr-marks" style="--tw:${wide(c)}" aria-hidden="true">${p.marks.map((m) => html`<span class="lr-meta" style="--at:${(m.at - p.min) / (p.max - p.min || 1)}">${m.label || m.at}</span>`)}</div>`}</div>${p.iconEnd && icon(p.iconEnd)}</div>${hidden(c)}`; },
    setup: (c) => { c.state.sync = slide(c, { get: () => [c.p.value], set: ([v], f) => commit(c, { value: v }, f), text: (v) => (c.p.mood ? mood(c) : say(c)(v)) }); },
    update: (c) => c.state.sync(),
  });
  control.define("range", {
    props: { ...SCALE, value: nums([]), bars: nums() }, blank: () => false, target: ".lr-thumb",
    body: (c) => { const p = c.p; p.value = p.value.length < 2 ? [p.min, p.max] : p.value.slice(0, 2).sort((x, y) => x - y).map((v) => clamp(v, p.min, p.max)); const [a, b] = p.value; const top = Math.max(...p.bars, 1); const name = p.label || p.aria || "Value";
      const above = p.bars.length > 0 && html`<span class="lr-hist" aria-hidden="true">${p.bars.map((h, i) => { const at = p.min + ((i + .5) / p.bars.length) * (p.max - p.min); return html`<i${attrs({ "data-in": at >= a && at <= b && true })} style="height:${Math.max(5, (h / top) * 100)}%"></i>`; })}</span>`;
      return html`${rail(c, [{ v: a, body: say(c)(a), aria: { "aria-label": `${name}, from` } }, { v: b, body: say(c)(b), aria: { "aria-label": `${name}, to` } }], { width: wide(c), above })}${hidden(c)}`; },
    setup: (c) => { c.state.sync = slide(c, { get: () => c.p.value, set: (v, f) => commit(c, { value: v }, f), text: say(c) }); },
    update: (c) => c.state.sync(),
  });

  /* ── stepper ──────────────────────────────────────────────────────── */
  const finite = (v) => (Number.isFinite(v) ? String(v) : null);
  control.define("stepper", {
    props: { value: 0, min: -Infinity, max: Infinity, step: 1, unit: "" }, blank: () => false, target: ".lr-step input",
    body: (c) => { const p = c.p; p.value = clamp(p.value, p.min, p.max); return html`<div class="lr-control lr-step">${ibtn("minus", "Less", { act: "less", disabled: p.disabled || p.value <= p.min })}<span class="lr-step-num"><input type="text" inputmode="decimal" role="spinbutton" autocomplete="off"${attrs({ id: c.id("in"), name: p.name, disabled: p.disabled, "aria-valuenow": String(p.value), "aria-valuemin": finite(p.min), "aria-valuemax": finite(p.max), "aria-valuetext": p.unit && `${p.value} ${p.unit}`, style: `width:${String(p.value).length + .6}ch`, ...named(c, { fallback: "Amount" }) })}>${p.unit && html`<span class="lr-meta">${p.unit}</span>`}</span>${ibtn("plus", "More", { act: "more", disabled: p.disabled || p.value >= p.max })}</div>`; },
    setup: (c) => {
      const input = c.$("input"); input.defaultValue = c.p.value; sync(c, input); let t = 0;
      const to = (v) => { const was = c.p.value; v = clamp(snap(v, c.p.step, Number.isFinite(c.p.min) ? c.p.min : 0), c.p.min, c.p.max); if (v === was) { sync(c, input); animate(input, "shake", { ms: 200 }); return false; } commit(c, { value: v }); sync(c, input); feel(v === c.p.min || v === c.p.max ? "select" : "tick"); animate(input, [{ transform: `translateY(${v > was ? 70 : -70}%)`, opacity: 0 }, { transform: "none", opacity: 1 }], { ms: 260, bounce: .3 }); return true; };
      const by = (b) => (b.dataset.act === "more" ? 1 : -1) * c.p.step; const stop = () => clearTimeout(t); const hold = (d, ms) => { if (to(c.p.value + d)) t = setTimeout(hold, ms, d, Math.max(45, ms * .8)); };
      c.on(c.el, "pointerdown", (e) => { const b = e.target.closest("[data-act]"); if (!b || e.button || b.disabled) return; stop(); const d = by(b); to(c.p.value + d); t = setTimeout(hold, 420, d, 160); });
      for (const k of ["pointerup", "pointercancel"]) c.on(document, k, stop); c.cleanup(stop);
      c.on(c.el, "click", (e) => { const b = e.target.closest("[data-act]"); if (b && !e.detail) to(c.p.value + by(b)); });
      hush(c, input); c.on(input, "change", () => { const v = parseFloat(input.value.replace(/,/g, "")); if (Number.isNaN(v)) sync(c, input); else if (v !== c.p.value) to(v); }); c.on(input, "focus", () => input.select());
      c.on(input, "keydown", (e) => { const d = { ArrowUp: 1, ArrowDown: -1, PageUp: 10, PageDown: -10 }[e.key]; if (d) { e.preventDefault(); to(c.p.value + d * c.p.step); } });
    },
    update: (c, ch) => { if (ch.has("value")) sync(c, c.$("input")); },
  });

  /* ── pin: one real field under drawn cells, so paste and autofill work ── */
  control.define("pin", {
    props: { value: "", digits: 6, letters: false, mask: false },
    ask: (c) => `Enter all ${c.p.digits} ${c.p.letters ? "characters" : "digits"}`, problem: (c) => (c.p.value.length < c.p.digits ? `${c.p.digits - c.p.value.length} more to go` : ""),
    body: (c) => { const p = c.p; return html`<div class="lr-pin" style="--n:${p.digits}"><input type="${p.mask ? "password" : "text"}" autocomplete="one-time-code"${attrs({ id: c.id("in"), name: p.name, inputmode: p.letters ? "text" : "numeric", disabled: p.disabled, ...named(c, { fallback: "Code" }) })}>${Array.from({ length: p.digits }, (_, i) => html`<span class="lr-control" aria-hidden="true"${attrs({ "data-at": i === Math.min(p.value.length, p.digits - 1) && "", "data-full": p.value[i] && true, "data-mid": i === p.digits / 2 && p.digits > 5 && true })}>${p.value[i] ? (p.mask ? raw("<i></i>") : p.value[i]) : ""}</span>`)}</div>`; },
    setup: (c) => {
      const t = c.$("input"); const end = () => t.setSelectionRange(t.value.length, t.value.length); t.defaultValue = c.p.value; sync(c, t);
      c.on(c.el, "input", (e) => { if (e.target !== t) return; const was = c.p.value.length; const v = t.value.replace(c.p.letters ? /[^\p{L}\d]/gu : /\D/g, "").toUpperCase().slice(0, c.p.digits); t.value = v; c.set({ value: v }); if (v.length <= was) return; feel("tick"); c.refresh(); c.$$(".lr-pin > .lr-control").slice(was, v.length).forEach((x, i) => animate(x, "pop", { bounce: .5, ms: 300, delay: i * 30 })); if (v.length === c.p.digits) queueMicrotask(() => { feel("success"); c.emit("complete", { value: v }); }); }, { capture: true });
      c.on(t, "focus", end); c.on(t, "click", end); c.on(t, "keydown", (e) => { if (/^(Arrow|Home)/.test(e.key)) e.preventDefault(); });
    },
    update: (c, ch) => { sync(c, c.$("input")); if (ch.has("error") && c.p.error) animate(c.$(".lr-pin"), "shake", { ms: 300 }); },
  });

  /* ── date, daterange, time: type it or open it ────────────────────── */
  const today = () => isoDay(new Date());
  const typed = (c, at, ic, open) => html`<div class="lr-control lr-typed"><input type="text" autocomplete="off" role="combobox" aria-haspopup="dialog" aria-expanded="false" aria-controls="${c.id("pop")}"${attrs({ id: c.id("in"), disabled: c.p.disabled, ...at })}>${ibtn(ic, open, { act: "open", size: "sm", disabled: c.p.disabled })}</div>`;
  /* read(text) -> value or ""; show() -> text; enter() moves focus into the panel */
  const typing = (c, { read, show, bad, drop, enter, keyboard }) => {
    const t = c.$(".lr-typed input"); hush(c, t); if (!keyboard && matchMedia("(pointer: coarse)").matches) t.inputMode = "none";
    const put = c.state.force = () => { const s = show(); if (t.value !== s) t.value = s; }; c.state.put = () => { if (document.activeElement !== t) put(); }; put();
    const take = () => { const s = t.value.trim(); if (s === show()) return; const v = s && read(s); if (s && !v) { c.set({ error: bad }); feel("warn"); } else { commit(c, { value: v }); put(); } };
    c.on(t, "change", take); c.on(t, "click", () => drop.open());
    c.on(t, "keydown", (e) => { if (e.key === "Enter" && t.value.trim() !== show()) { e.preventDefault(); take(); drop.close(false); } else if (e.key === "ArrowDown") { e.preventDefault(); drop.open(); enter(); } });
    c.on(c.$(".lr-typed [data-act=open]"), "click", () => { if (drop.isOpen) drop.close(); else { drop.open(); enter(); } });
  };
  const focusDay = (c) => c.$(`[data-day="${c.state.cursor}"]`)?.focus({ preventScroll: true });
  const outside = (c, v) => { const lo = limit(c.p.min); const hi = limit(c.p.max); return lo && v < lo ? `Pick ${date(lo)} or later` : hi && v > hi ? `Pick ${date(hi)} or earlier` : ""; };
  const begin = (c, v) => { const s = c.state; s.cursor ||= v || (outside(c, today()) ? limit(c.p.min) || limit(c.p.max) : today()); s.page ||= s.cursor; };
  const SHORT = { weekday: "short", day: "numeric", month: "short", year: "numeric" };
  control.define("date", {
    props: { value: "", min: "", max: "", placeholder: "" }, ask: "Pick a date", problem: (c) => outside(c, c.p.value), target: ".lr-typed input",
    body: (c) => { const s = c.state; const v = c.p.value = limit(c.p.value); begin(c, v);
      return html`${typed(c, { placeholder: c.p.placeholder || "Try next friday", ...named(c, { fallback: "Date" }) }, "calendar", "Open calendar")}<div class="lr-pop" popover="manual" role="dialog" id="${c.id("pop")}" aria-label="Choose a date">${calendar({ cursor: s.cursor, page: s.page, view: s.view, from: v, to: v, min: limit(c.p.min), max: limit(c.p.max) })}</div>${hidden(c)}`; },
    setup: (c) => {
      const t = c.$(".lr-typed input"); const drop = dropdown(c, { anchor: c.$(".lr-control"), trigger: t, panel: c.$(".lr-pop"), onOpen: () => { c.state.view = "days"; if (c.p.value) c.state.cursor = c.state.page = c.p.value; c.refresh(); } });
      calendarKeys(c, { pick: (d) => { commit(c, { value: d }); c.state.force(); drop.close(); t.focus(); } });
      typing(c, { read: parseDate, show: () => (c.p.value ? date(c.p.value, SHORT) : ""), bad: "Try a date like 12 May, or tomorrow", drop, enter: () => focusDay(c) });
    },
    update: (c) => c.state.put(),
  });
  const span = (v) => (Array.isArray(v) ? v : String(v).split(/[/,;]/)).map((x) => limit(String(x).trim())).filter(Boolean).slice(0, 2);
  const PRESETS = { past: (d, m) => [["Last 7 days", addDays(d, -6), d], ["Last 30 days", addDays(d, -29), d], ["This month", m(0), d], ["Last month", m(-1), addDays(m(0), -1)], ["This year", new Date(d.getFullYear(), 0, 1), d]], future: (d, m) => { const sat = addDays(d, (6 - d.getDay() + 7) % 7); return [["This weekend", sat, addDays(sat, 1)], ["Next 7 days", d, addDays(d, 6)], ["Next 30 days", d, addDays(d, 29)], ["Next month", m(1), addDays(m(2), -1)]]; } };
  const fit = () => (innerWidth >= 820 * unit() ? 2 : 1);
  control.define("daterange", {
    props: { value: any, min: "", max: "", presets: oneOf("past", "future", "none"), placeholder: "" }, ask: "Pick a start and an end", blank: (c) => span(c.p.value).length < 2, target: ".lr-dates",
    problem: (c) => span(c.p.value).map((v) => outside(c, v)).find(Boolean) || "", read: (c) => span(c.p.value),
    body: (c) => { const s = c.state; const p = c.p; const v = span(p.value); const [a, b] = s.from ? [s.from, s.over || s.from].sort() : v; begin(c, v[0]); const days = v.length > 1 ? Math.round((new Date(v[1]) - new Date(v[0])) / 864e5) + 1 : 0; const now = new Date();
      const brief = (d) => date(d, { day: "numeric", month: "short", ...(d.slice(0, 4) !== today().slice(0, 4) && { year: "numeric" }) });
      return html`<button type="button" class="lr-control lr-select lr-dates" aria-haspopup="dialog" aria-expanded="false" aria-controls="${c.id("pop")}"${attrs({ id: c.id("in"), disabled: p.disabled, ...named(c, { group: true, suffix: days ? "v n" : "v", fallback: "Dates" }) })}>${icon("calendar-days")}<span class="lr-ellip" id="${c.id("in")}-v"${attrs({ "data-empty": !days && true })}>${days ? html`${brief(v[0])} to ${brief(v[1])}` : p.placeholder || "Pick dates"}</span> ${days > 0 && html`<span class="lr-meta lr-tab" aria-hidden="true" id="${c.id("in")}-n">${days} ${days === 1 ? "day" : "days"}</span>`}</button>
      <div class="lr-pop lr-pop-dates" popover="manual" role="dialog" id="${c.id("pop")}" aria-label="Choose dates">${p.presets !== "none" && html`<div class="lr-presets">${PRESETS[p.presets](now, (n) => new Date(now.getFullYear(), now.getMonth() + n, 1)).map(([l, x, y]) => html`<button type="button" class="lr-option"${attrs({ "aria-current": !s.from && v[0] === isoDay(x) && v[1] === isoDay(y) && "true" })} data-from="${isoDay(x)}" data-to="${isoDay(y)}">${l}</button>`)}</div>`}${calendar({ cursor: s.cursor, page: s.page, view: s.view, from: a, to: b, min: limit(p.min), max: limit(p.max), months: fit() })}</div>${hidden(c, v)}`; },
    setup: (c) => {
      const s = c.state; const t = c.$(".lr-dates"); const panel = c.$(".lr-pop"); const choose = (value) => { s.from = null; commit(c, { value }); drop.close(); t.focus(); };
      const drop = dropdown(c, { anchor: t, panel, onOpen: () => { s.view = "days"; s.from = null; s.page = s.cursor = span(c.p.value)[0] || s.cursor; c.refresh(); }, onClose: () => { s.from = null; c.refresh(); } });
      c.on(t, "click", () => { if (drop.isOpen) drop.close(); else { drop.open(); focusDay(c); } });
      c.on(t, "keydown", (e) => { if (e.key === "ArrowDown") { e.preventDefault(); drop.open(); focusDay(c); } });
      calendarKeys(c, { months: fit, pick: (d) => { if (s.from) { choose([s.from, d].sort()); return; } s.from = s.over = d; c.refresh(); focusDay(c); announce("Now pick the end"); } });
      const over = (e) => { const d = e.target.closest?.("[data-day]")?.dataset.day; if (s.from && d && d !== s.over) { s.over = d; c.refresh(); } };
      c.on(panel, "pointermove", over); c.on(panel, "focusin", over);
      c.on(panel, "click", (e) => { const o = e.target.closest(".lr-presets .lr-option"); if (o) choose([o.dataset.from, o.dataset.to]); });
    },
  });

  const wheel = (key, label, cells, now) => html`<div class="lr-wheel" role="spinbutton" tabindex="0" data-wheel="${key}" aria-label="${label}" aria-valuenow="${cells.indexOf(now)}" aria-valuemin="0" aria-valuemax="${cells.length - 1}" aria-valuetext="${now}">${cells.map((x) => html`<span${attrs({ "data-on": x === now && true })}>${x}</span>`)}</div>`;
  control.define("time", {
    props: { value: "", step: 5, placeholder: "" }, ask: "Pick a time", target: ".lr-typed input",
    body: (c) => { const [h, m] = (c.p.value || "09:00").split(":").map(Number); const half = h12(); const upTo = (n, f) => Array.from({ length: n }, (_, i) => f(i)); const mins = [...new Set([...upTo(Math.ceil(60 / c.p.step), (i) => i * c.p.step), m])].sort((a, b) => a - b).map(pad); const w = c.state.wheels = { h: half ? upTo(12, (i) => String(i || 12)) : upTo(24, pad), m: mins, ...(half && { p: ["AM", "PM"] }) };
      return html`${typed(c, { placeholder: c.p.placeholder || (half ? "9:30 am" : "09:30"), ...named(c, { fallback: "Time" }) }, "clock", "Open time wheel")}<div class="lr-pop lr-wheels" popover="manual" role="dialog" id="${c.id("pop")}" aria-label="Choose a time"><i class="lr-lens" aria-hidden="true"></i>${wheel("h", "Hour", w.h, half ? String(h % 12 || 12) : pad(h))}${wheel("m", "Minute", mins, pad(m))}${half && wheel("p", "AM or PM", w.p, h < 12 ? "AM" : "PM")}</div>${hidden(c)}`; },
    setup: (c) => {
      const ws = c.$$(".lr-wheel"); const panel = c.$(".lr-pop"); let quiet = 0; const ROW = () => ws[0].firstElementChild.offsetHeight; const all = (w) => c.state.wheels[w.dataset.wheel]; const now = (w) => w.getAttribute("aria-valuetext"); const idx = (w) => all(w).indexOf(now(w));
      const park = (smooth) => { quiet = performance.now() + (smooth && !still() ? 450 : 120); for (const w of ws) w.scrollTo({ top: idx(w) * ROW(), behavior: smooth && !still() ? "smooth" : "instant" }); };
      const set = (w, i) => { i = clamp(i, 0, all(w).length - 1); if (i === idx(w)) return false; const g = Object.fromEntries(ws.map((x) => [x.dataset.wheel, now(x)])); g[w.dataset.wheel] = all(w)[i]; feel("tick"); commit(c, { value: `${pad(g.p ? (g.h % 12) + (g.p === "PM" ? 12 : 0) : g.h)}:${g.m}` }); c.refresh(); c.state.force(); return true; };
      const drop = dropdown(c, { anchor: c.$(".lr-control"), trigger: c.$(".lr-typed input"), panel }); const open = () => { if (drop.isOpen) return; drop.open(); if (drop.isOpen) park(); };
      ws.forEach((w, k) => {
        let buf = ""; const step = (i) => { if (set(w, i)) park(true); };
        c.on(w, "scroll", () => { if (performance.now() > quiet) set(w, Math.round(w.scrollTop / ROW())); }, { passive: true });
        c.on(w, "click", (e) => { const i = [...w.children].indexOf(e.target); if (i >= 0) step(i); });
        c.on(w, "keydown", (e) => {
          const d = { ArrowUp: -1, ArrowDown: 1, PageUp: -3, PageDown: 3, Home: -99, End: 99 }[e.key];
          if (d) { e.preventDefault(); step(idx(w) + d); } else if (/^Arrow/.test(e.key)) { e.preventDefault(); ws[k + (e.key === "ArrowRight" ? 1 : -1)]?.focus({ preventScroll: true }); } else if (e.key === "Enter") { e.preventDefault(); drop.close(); }
          else if (/^[\dap]$/i.test(e.key)) { buf = (buf + e.key.toUpperCase()).slice(-2); setTimeout(() => { buf = ""; }, 700); const i = all(w).findIndex((x) => x === buf || x === pad(buf) || x[0] === buf && /[AP]/.test(buf)); if (i >= 0) step(i); }
        });
      });
      typing(c, { read: parseTime, show: () => (c.p.value ? time(`2024-01-01T${c.p.value}`) : ""), bad: "Try a time like 9:30", drop: { open, close: drop.close, get isOpen() { return drop.isOpen; } }, enter: () => ws[0].focus({ preventScroll: true }) });
      c.state.park = () => { if (drop.isOpen && !panel.contains(document.activeElement)) park(); };
    },
    update: (c) => { c.state.put(); c.state.park(); },
  });

  /* ── color ────────────────────────────────────────────────────────── */
  const SWATCHES = ["rust", "sun", "mint", "teal", "sky", "plum", "pink", "ink"];
  control.define("color", {
    props: { value: "", swatches: list() }, ask: "Pick a colour", target: ".lr-typed input",
    body: (c) => { const s = c.state; const v = parseColor(c.p.value); if (v && v !== s.hex) { s.hex = v; const n = toHsv(v); s.hsv = [n[1] && n[2] ? n[0] : s.hsv?.[0] ?? n[0], n[1], n[2]]; } s.hsv ||= [20, .7, .95]; const [h, x, y] = s.hsv;
      const css = getComputedStyle(c.el); const sw = c.p.swatches.length ? c.p.swatches.map(parseColor).filter(Boolean) : SWATCHES.map((t) => parseColor(css.getPropertyValue(`--${t}`)) || "gray");
      return html`<div class="lr-control lr-typed" style="--pick:${v || "transparent"}"><button type="button" class="lr-swatch" data-act="open" aria-label="Open colour picker"${attrs({ disabled: c.p.disabled, "data-none": !v && true })}></button><input type="text" spellcheck="false" autocomplete="off" role="combobox" aria-haspopup="dialog" aria-expanded="false" aria-controls="${c.id("pop")}"${attrs({ id: c.id("in"), placeholder: "Name or hex", disabled: c.p.disabled, ...named(c, { fallback: "Colour" }) })}></div>
      <div class="lr-pop lr-colours" popover="manual" role="dialog" id="${c.id("pop")}" aria-label="Choose a colour" style="--pick:${toHex(h, x, y)};--hue:${toHex(h, 1, 1)}"><div class="lr-area" style="--sx:${x};--sy:${1 - y}"><i role="slider" tabindex="0" aria-label="Shade" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${Math.round(x * 100)}" aria-valuetext="${Math.round(x * 100)}% colour, ${Math.round(y * 100)}% light"></i></div><div class="lr-hue" style="--sx:${h / 360}"><i role="slider" tabindex="0" aria-label="Hue" aria-valuenow="${Math.round(h)}"></i></div><div class="lr-swatches">${sw.map((hex) => html`<button type="button" class="lr-swatch" data-hex="${hex}" aria-label="${hex}" aria-pressed="${String(hex === v)}" style="--pick:${hex}"></button>`)}</div></div>${hidden(c, v)}`; },
    setup: (c) => {
      const s = c.state; const area = c.$(".lr-area"); const pin = area.firstElementChild; const hue = c.$(".lr-hue");
      const put = (hsv, final = false) => { s.hsv = hsv; s.hex = toHex(...hsv); commit(c, { value: s.hex }, final); c.refresh(); s.force(); };
      const at = ({ x, y }) => { const r = area.getBoundingClientRect(); put([s.hsv[0], clamp((x - r.left) / r.width, 0, 1), 1 - clamp((y - r.top) / r.height, 0, 1)]); };
      c.cleanup(drag(area, { start: (e) => { at({ x: e.clientX, y: e.clientY }); pin.focus({ preventScroll: true }); }, move: at, end: () => c.emit("change") }, { threshold: 0 }));
      c.on(pin, "keydown", (e) => { const d = { ArrowRight: [1, 0], ArrowLeft: [-1, 0], ArrowUp: [0, 1], ArrowDown: [0, -1] }[e.key]; if (!d) return; e.preventDefault(); const k = e.shiftKey ? .1 : .02; put([s.hsv[0], clamp(s.hsv[1] + d[0] * k, 0, 1), clamp(s.hsv[2] + d[1] * k, 0, 1)], true); });
      c.cleanup(keys(hue, { thumb: hue.firstElementChild, min: 0, max: 360, step: 1, get: () => Math.round(s.hsv[0]), set: (v, f) => put([v, s.hsv[1], s.hsv[2]], f) }));
      c.on(c.$(".lr-swatches"), "click", (e) => { const h = e.target.closest("[data-hex]")?.dataset.hex; if (h) { commit(c, { value: h }); s.force(); } });
      const drop = dropdown(c, { anchor: c.$(".lr-control"), trigger: c.$(".lr-typed input"), panel: c.$(".lr-pop") });
      typing(c, { read: parseColor, show: () => parseColor(c.p.value).toUpperCase(), bad: "Try a hex code, or a name like teal", drop, keyboard: true, enter: () => pin.focus({ preventScroll: true }) });
    },
    update: (c) => c.state.put(),
  });

  /* ── upload ───────────────────────────────────────────────────────── */
  const KIND = [[/^image/, "image"], [/^audio/, "file-audio"], [/^video/, "file-video"], [/sheet|csv|excel/, "file-spreadsheet"], [/pdf|word|text/, "file-text"], [/zip|tar|compress/, "file-archive"]];
  const size = (s) => { const m = String(s).match(/([\d.]+)\s*(k|m|g)?/i); return m ? m[1] * ({ k: 1e3, m: 1e6, g: 1e9 }[m[2]?.toLowerCase()] || 1) : Infinity; };
  const several = (c) => c.p.multiple || c.p.max > 1;
  const urls = new WeakMap(); const urlOf = (f) => { if (!/^image/.test(f.type)) return ""; if (!urls.has(f)) urls.set(f, URL.createObjectURL(f)); return urls.get(f); };
  control.define("upload", {
    props: { accept: "", multiple: false, max: 0, maxSize: "", value: list() }, ask: "Add a file", target: "input",
    body: (c) => { const p = c.p; const kinds = p.accept.split(",").filter(Boolean).map((a) => ({ "image/*": "Images", "video/*": "Video", "audio/*": "Audio" }[a.trim()] || a.replace(/^.*[./]/, "").toUpperCase())).join(", "); const note = [kinds, p.maxSize && `${kinds ? "up" : "Up"} to ${p.maxSize}`, p.max > 1 && `${p.max} at most`].filter(Boolean).join(", "); const pct = c.state.pct ||= new WeakMap();
      return html`<label class="lr-drop"><input type="file"${attrs({ id: c.id("in"), name: p.name, accept: p.accept, multiple: several(c), disabled: p.disabled, ...named(c, { fallback: "Add a file" }) })}><span class="lr-sheets" aria-hidden="true"><i></i><i></i><i>${icon("arrow-up")}</i></span><span class="lr-row-text"><span class="lr-label">${several(c) ? "Drop files here" : "Drop a file here"} <u>or browse</u></span>${note && html`<span class="lr-meta">${note}</span>`}</span></label>
      ${p.value.length > 0 && html`<ul class="lr-rows lr-files" role="list">${p.value.map((f, i) => { const k = pct.get(f); const going = k < 100; return html`<li class="lr-row" data-key="${f.name}${f.size}"><span class="lr-file">${urlOf(f) ? html`<img src="${urlOf(f)}" alt="">` : icon(KIND.find(([re]) => re.test(f.type))?.[1] || "file")}</span><span class="lr-row-text"><span class="lr-label lr-ellip">${f.name}</span>${going ? html`<span class="lr-track" size="sm" role="progressbar" aria-label="Uploading ${f.name}" aria-valuenow="${Math.round(k)}" aria-valuemin="0" aria-valuemax="100" style="--v:${k}"><i></i></span>` : html`<span class="lr-meta">${bytes(f.size)}</span>`}</span><span class="lr-row-trail">${going && html`<span class="lr-meta">${Math.round(k)}%</span>`}${ibtn("x", `Remove ${f.name}`, { act: "remove", i, size: "sm", disabled: p.disabled })}</span></li>`; })}</ul>`}`; },
    on: { "click [data-act=remove]": async (e, t, c) => { const f = c.p.value[t.dataset.i]; await animate(t.closest("li"), "out", { ms: 180 }).finished.catch(() => {}); c.state.keep(c.p.value.filter((x) => x !== f)); c.el.focus(); } },
    setup: (c) => {
      const s = c.state; const p = c.p; const input = c.$("input"); const zone = c.$(".lr-drop"); let depth = 0;
      s.load = () => { const d = new DataTransfer(); p.value.forEach((f) => f instanceof File && d.items.add(f)); input.files = d.files; };
      s.keep = (value) => { commit(c, { value }); s.load(); c.refresh(); };
      const fits = (f) => !p.accept || p.accept.split(",").some((a) => { a = a.trim().toLowerCase(); return a[0] === "." ? f.name.toLowerCase().endsWith(a) : a.endsWith("/*") ? f.type.startsWith(a.slice(0, -1)) : f.type === a; });
      const add = (files) => {
        const limit_ = p.maxSize ? size(p.maxSize) : Infinity; const no = files.find((f) => !fits(f)); const big = files.find((f) => f.size > limit_); let ok = files.filter((f) => fits(f) && f.size <= limit_ && !p.value.some((x) => x.name === f.name && x.size === f.size));
        const all = several(c) ? [...p.value, ...ok] : ok.slice(0, 1); const over = p.max && all.length > p.max; if (over) all.length = p.max; ok = ok.filter((f) => all.includes(f));
        if (ok.length) { s.keep(all); feel("drop"); } else s.load();
        c.set({ error: no ? `${no.name} is not a type we can take` : big ? `${big.name} is over ${p.maxSize}` : over ? `That is all ${p.max}. Remove one first` : "" });
        if (c.el.hasAttribute("demo")) for (const f of ok) { let v = 0; const go = () => { v = Math.min(100, v + 5 + Math.random() * 14); c.el.progress(f, v); if (v < 100) setTimeout(go, 110); }; go(); }
      };
      hush(c, input); c.on(input, "change", () => { if (input.files.length) add([...input.files]); else s.load(); });
      const lit = (n) => { depth = Math.max(0, n); zone.toggleAttribute("data-over", depth > 0); };
      c.on(zone, "dragenter", (e) => { e.preventDefault(); lit(depth + 1); }); c.on(zone, "dragover", (e) => e.preventDefault()); c.on(zone, "dragleave", () => lit(depth - 1));
      c.on(zone, "drop", (e) => { e.preventDefault(); lit(0); if (!p.disabled) add([...e.dataTransfer.files]); });
      c.on(c.el, "paste", (e) => { const f = [...(e.clipboardData?.files || [])]; if (f.length) add(f); });
    },
    methods: { /** progress(file, 0..100): drive the bar from a real upload */ progress: (c, f, pct) => { c.state.pct.set(f, pct); c.refresh(); } },
  });

  /* ── rating ───────────────────────────────────────────────────────── */
  const RATED = ["", "Poor", "Fair", "Good", "Very good", "Excellent"];
  control.define("rating", {
    props: { value: 0, max: 5, half: false, icon: "star", tone: "" }, ask: "Pick a rating", blank: (c) => !c.p.value, target: ".lr-rate",
    body: (c) => { const p = c.p; const v = c.state.over ?? p.value; return html`<div class="lr-rate-row"><div class="lr-rate" role="slider" tabindex="0" aria-valuenow="${p.value}" aria-disabled="${String(p.disabled)}"${attrs({ tone: p.tone || "sun", id: c.id("in"), ...named(c, { group: true, fallback: "Rating" }) })}><i class="lr-key" hidden></i>${Array.from({ length: p.max }, (_, i) => html`<span style="--f:${clamp(v - i, 0, 1) * 100}%">${icon(p.icon)}<b>${icon(p.icon)}</b></span>`)}</div>${p.max === 5 && html`<span class="lr-rate-word" aria-hidden="true">${RATED[Math.ceil(v)]}</span>`}</div>${hidden(c)}`; },
    setup: (c) => {
      const s = c.state; const el = c.$(".lr-rate"); const step = () => (c.p.half ? .5 : 1); let was = 0;
      const put = (v, final) => { s.over = null; commit(c, { value: v }, final); animate(el.children[Math.ceil(v)], "bump", { ms: 260 }); };
      const r = keys(c.$(".lr-key"), { thumb: el, min: 0, max: () => c.p.max, step, get: () => c.p.value, set: put, text: (v) => (v ? `${v} of ${c.p.max}` : "Not rated") }); c.cleanup(r); s.sync = r.sync;
      const at = (e) => { const b = el.getBoundingClientRect(); let k = (e.clientX - b.left) / b.width; if (rtl(el)) k = 1 - k; return clamp(Math.ceil((k * c.p.max) / step()) * step(), step(), c.p.max); };
      const to = (e) => { const v = at(e); if (v !== c.p.value) { put(v, false); feel("tick"); } };
      c.cleanup(drag(el, { start: (e) => { if (c.p.disabled) return false; was = c.p.value; to(e); el.focus({ preventScroll: true }); }, move: ({ e }) => to(e), end: ({ dx }) => { if (c.p.value !== was) c.emit("change"); else if (Math.abs(dx) < 3 && !c.p.required) put(0, true); } }, { threshold: 0 }));
      const peek = (v) => { if (v !== s.over) { s.over = v; c.refresh(); } };
      c.on(el, "pointermove", (e) => { if (e.pointerType === "mouse" && !e.buttons && !c.p.disabled) peek(at(e)); }); c.on(el, "pointerleave", () => peek(null));
    },
    update: (c) => c.state.sync(),
  });

  /* ── signature: strokes swell when the pen slows down ─────────────── */
  const ink = (pts) => {
    if (pts.length < 3) { const [x, y] = pts[0]; return `M${x - 2} ${y}a2 2 0 1 0 4 0a2 2 0 1 0-4 0`; }
    const L = []; const R = []; pts.forEach(([x, y, w], i) => { const a = pts[Math.max(0, i - 1)]; const b = pts[Math.min(pts.length - 1, i + 1)]; const d = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; const nx = (-(b[1] - a[1]) / d) * w; const ny = ((b[0] - a[0]) / d) * w; L.push([x + nx, y + ny]); R.unshift([x - nx, y - ny]); });
    const p = [...L, ...R]; const f = (n) => n.toFixed(1); return `M${f(p[0][0])} ${f(p[0][1])}${p.slice(1).map((q, i) => { const n = p[i + 2] || p[0]; return `Q${f(q[0])} ${f(q[1])} ${f((q[0] + n[0]) / 2)} ${f((q[1] + n[1]) / 2)}`; }).join("")}Z`;
  };
  control.define("signature", {
    props: { value: "" }, ask: "Sign here to continue", target: ".lr-sign input,.lr-sign-acts button",
    body: (c) => { const s = c.state; const p = c.p; s.ink ||= []; const any = s.ink.length > 0;
      return html`<div class="lr-control lr-sign"${attrs({ "data-typing": s.typing && true, "aria-disabled": p.disabled && "true", role: "group", ...named(c, { group: true, fallback: "Signature" }) })}>${s.typing ? html`<input type="text" placeholder="Type your name" autocomplete="name"${attrs({ id: c.id("in"), disabled: p.disabled, "aria-label": "Type your name" })}>` : html`<svg class="lr-pad"${attrs({ viewBox: s.box || "0 0 1 1" })} aria-hidden="true">${any && html`<path d="${s.ink.map(ink).join("")}"/>`}</svg>`}<div class="lr-sign-acts">${any && html`${ibtn("undo-2", "Undo stroke", { act: "undo", size: "sm" })}${ibtn("eraser", "Clear", { act: "clear", size: "sm" })}`}${btn({ label: s.typing ? "Draw it" : "Type it", variant: "ghost", size: "sm", act: "swap", disabled: p.disabled })}</div></div>${hidden(c)}`; },
    on: {
      "click [data-act=undo]": (e, t, c) => { c.state.ink.pop(); c.state.save(); },
      "click [data-act=clear]": (e, t, c) => { c.state.ink = []; c.state.save(); },
      "click [data-act=swap]": (e, t, c) => { const s = c.state; s.typing = !s.typing; s.ink = []; s.text = ""; s.save(); c.$(".lr-sign input")?.focus(); },
    },
    setup: (c) => {
      const s = c.state; const wrap = c.$(".lr-sign"); let pts = null; let w = 1.6;
      s.save = () => { const body = s.text ? html`<text x="16" y="96" font-size="56" font-style="italic" font-family="Georgia,serif">${s.text}</text>` : s.ink.length ? html`<path d="${s.ink.map(ink).join("")}"/>` : ""; s.mine = true; commit(c, { value: body ? `data:image/svg+xml,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="${s.text ? "0 0 600 140" : s.box}">${body}</svg>`)}` : "" }); c.refresh(); s.mine = false; };
      c.on(wrap, "input", (e) => { e.stopPropagation(); s.text = e.target.value.trim(); s.save(); }); c.on(wrap, "change", (e) => e.stopPropagation());
      const add = (e) => { const m = c.$(".lr-pad").getScreenCTM(); const x = (e.clientX - m.e) / m.a; const y = (e.clientY - m.f) / m.a; const last = pts.at(-1); if (!last) { pts.push([x, y, w, e.timeStamp]); return; } const d = Math.hypot(x - last[0], y - last[1]); if (d < 1.5) return; w += (clamp(3.1 - (d / Math.max(4, e.timeStamp - last[3])) * 1.15, .9, 2.9) - w) * .3; pts.push([last[0] + (x - last[0]) * .75, last[1] + (y - last[1]) * .75, w, e.timeStamp]); };
      c.cleanup(drag(wrap, { start: (e) => { if (c.p.disabled || s.typing || e.target.closest("button")) return false; if (!s.ink.length) { const r = c.$(".lr-pad").getBoundingClientRect(); const u = unit(); s.box = `0 0 ${Math.round(r.width / u)} ${Math.round(r.height / u)}`; c.refresh(); } pts = []; w = 1.6; s.ink.push(pts); add(e); }, move: ({ e }) => { const all = e.getCoalescedEvents?.() || []; (all.length ? all : [e]).forEach(add); c.refresh(); }, end: () => { const n = pts.length; pts.forEach((q, i) => { q[2] *= Math.min(1, (i + 1) / 5, (n - i) / 7); }); s.save(); } }, { threshold: 0 }));
    },
    update: (c, ch) => { const s = c.state; if (ch.has("value") && !c.p.value && !s.mine && (s.ink.length || s.text)) { s.ink = []; s.text = ""; const i = c.$(".lr-sign input"); if (i) i.value = ""; c.refresh(); } },
  });

  /* ── knob ─────────────────────────────────────────────────────────── */
  const SWEEP = .78; const TICKS = 40;
  control.define("knob", {
    props: { ...SCALE, value: 50 }, blank: () => false, target: ".lr-knob",
    body: (c) => { const p = c.p; p.value = clamp(p.value, p.min, p.max); const k = part(c); const turn = (x) => (x - .5) * SWEEP;
      return html`<div class="lr-knob" role="slider" tabindex="0" aria-valuenow="${p.value}"${attrs({ id: c.id("in"), tone: p.tone, "aria-disabled": String(p.disabled), ...named(c, { group: true, fallback: "Level" }) })} style="--turn:${turn(k)}turn"><i class="lr-key" hidden></i><svg class="lr-dial" viewBox="0 0 100 100" aria-hidden="true">${Array.from({ length: TICKS + 1 }, (_, i) => { const t = turn(i / TICKS); const [a, b] = [41.5, 48].map((r) => polar(50, 50, r, t).map((n) => n.toFixed(2)).join(" ")); return html`<path${attrs({ "data-on": i / TICKS <= k + .001 && k > 0 && true })} d="M${a}L${b}"/>`; })}</svg><span class="lr-knob-cap"><i></i></span><span class="lr-num">${say(c)(p.value)}</span></div>${hidden(c)}`; },
    setup: (c) => {
      const el = c.$(".lr-knob"); const first = c.p.value; let acc = 0; let last = 0; let was = 0; let idle = 0;
      const r = keys(c.$(".lr-key"), { thumb: el, min: () => c.p.min, max: () => c.p.max, step: () => c.p.step, get: () => c.p.value, set: (v, f) => commit(c, { value: v }, f), text: (v) => say(c)(v) }); c.cleanup(r); c.state.sync = r.sync;
      const put = (v, final) => { acc = clamp(v, c.p.min, c.p.max); v = clamp(snap(acc, c.p.step, c.p.min), c.p.min, c.p.max); if (v === c.p.value) return; commit(c, { value: v }, final); feel(v === c.p.min || v === c.p.max ? "select" : "tick"); };
      const angle = (x, y) => { const b = el.getBoundingClientRect(); return Math.atan2(y - b.top - b.height / 2, x - b.left - b.width / 2); };
      c.cleanup(drag(el, { start: (e) => { if (c.p.disabled) return false; acc = was = c.p.value; last = angle(e.clientX, e.clientY); el.focus({ preventScroll: true }); }, move: ({ x, y }) => { const a = angle(x, y); const d = Math.atan2(Math.sin(a - last), Math.cos(a - last)); last = a; put(acc + (d / (2 * Math.PI * SWEEP)) * (c.p.max - c.p.min), false); }, end: () => { if (c.p.value !== was) c.emit("change"); } }, { threshold: 0 }));
      c.on(el, "wheel", (e) => { if (c.p.disabled || document.activeElement !== el) return; e.preventDefault(); put(c.p.value - Math.sign(e.deltaY) * c.p.step, false); clearTimeout(idle); idle = setTimeout(() => c.emit("change"), 250); }, { passive: false });
      c.on(el, "dblclick", () => { if (!c.p.disabled) put(first, true); });
    },
    update: (c) => c.state.sync(),
  });

  /* ── login ────────────────────────────────────────────────────────── */
  const email = html`<lr-input label="Email" type="email" name="email" required></lr-input>`;
  const SCREENS = {
    in: { title: ["Welcome back,", "stranger."], submit: "Sign in", fields: html`${email}<lr-input label="Password" type="password" name="password" required></lr-input>`, ask: "New here?", go: "up", link: "Make an account", event: "sign-in" },
    up: { title: ["Make yourself", "at home."], submit: "Create account", fields: html`<lr-input label="Name" name="name" required autocomplete="name"></lr-input>${email}<lr-input label="Password" type="password" name="password" required strength></lr-input>`, ask: "Been here before?", go: "in", link: "Sign in", event: "sign-up" },
    forgot: { title: ["Forgot it?", "It happens."], submit: "Email me a link", fields: email, ask: "Remembered?", go: "in", link: "Sign in", event: "reset-password", success: "Check your email. The link lasts an hour." },
  };
  define("login", {
    host: "lr-surface", reflect: ["screen"],
    props: { screen: oneOf("in", "up", "forgot"), brand: "", providers: list("label", "icon"), passkey: true, tone: "" },
    render: (c) => { const p = c.p; const s = SCREENS[p.screen];
      return html`<div class="lr-login-side" fill="solid" tone="${p.tone || "accent"}">${p.brand && html`<p class="lr-label">${p.brand}</p>`}<h2 class="lr-login-title">${s.title[0]} <em>${s.title[1]}</em></h2></div>
      <div class="lr-login-main"><lr-form plain data-key="${p.screen}" submit="${s.submit}" tone="ink"${attrs({ success: s.success, demo: c.el.hasAttribute("demo") })}>${s.fields}</lr-form>
      ${p.screen !== "forgot" && (p.passkey || p.providers.length > 0) && html`<div class="lr-login-alt">${p.passkey && btn({ label: "Use a passkey", icon: "fingerprint", act: "passkey" })}${p.providers.map((x, i) => btn({ label: x.label, icon: x.icon, aria: `Continue with ${x.label}`, act: "provider", i }))}</div>`}
      <p class="lr-sub lr-login-swap"><span>${s.ask} <button type="button" data-go="${s.go}">${s.link}</button></span>${p.screen === "in" && html`<button type="button" data-go="forgot">Forgot password</button>`}</p></div>`; },
    on: {
      "click [data-go]": (e, t, c) => { c.set({ screen: t.dataset.go }); c.refresh(); animate(c.$(".lr-login-title"), "rise"); animate(c.$("lr-form"), "rise", { ms: 360 }); c.$("lr-form lr-input")?.focus(); },
      "click [data-act=passkey]": (e, t, c) => c.emit("passkey"), "click [data-act=provider]": (e, t, c) => c.emit("provider", c.p.providers[t.dataset.i]),
      "submit-data": (e, t, c) => { const ev = new CustomEvent(SCREENS[c.p.screen].event, { bubbles: true, cancelable: true, detail: e.detail }); ev.waitUntil = e.waitUntil; if (!c.el.dispatchEvent(ev)) e.preventDefault(); },
    },
    methods: { /** fail("Message") or fail({ email: "…" }) */ fail: (c, why) => c.$("lr-form").fail(why) },
  });
};
