/* Civic: out and about, and the public services you queue for. */
import { define, html, raw, attrs, list, nums, oneOf } from "../core/element.js";
import { btn, ibtn, head, empty, icon, avatar, track, field, row } from "../kit/parts.js";
import { animate, stagger, height, leave, every, confetti, still, tween } from "../core/motion.js";
import { announce, match } from "../core/input.js";
import { feel } from "../core/feel.js";
import { toast } from "../core/overlay.js";
import { num, money, date, time, toDate, isoDay, TONES } from "../core/format.js";
import { addDays } from "../kit/dates.js";
import { places, cash } from "../kit/commerce.js";
import { city, draw, W as CW, H as CH } from "../kit/media-map.js";
import { spatial, turn, share, moment, hours } from "../kit/civic.js";

const borrow = (file) => { const h = `components/${file}.css`; if (!document.querySelector(`link[href^="${window.LR.base}${h}"]`)) window.LR.css(h); };
const on = (b) => String(Boolean(b));
const plural = (n, one, many = `${one}s`) => `${num(n)} ${n === 1 ? one : many}`;
const csv = (s) => String(s).split(",").map((x) => x.trim()).filter(Boolean);
const whole = (v) => Math.max(0, Math.round(+v || 0));
const pct = (a, b) => (b > 0 ? Math.min(100, Math.max(0, (a / b) * 100)) : 0);
/* a date written as "+3" (days from today) or ISO */
const dayOf = (s) => (/^[+-]\d+$/.test(s) ? addDays(new Date(), +s) : /^\d{4}-\d\d-\d\d/.test(s) ? toDate(s) : null);
const segmented = (label, items, value, act) => html`<lr-segmented size="sm" aria="${label}" value="${value}" data-k="${act}" items="${JSON.stringify(items.map(([l, v]) => ({ label: l, value: v })))}"></lr-segmented>`;
/* a segmented control inside a component is that component's business */
const segments = (fn) => ({ "input lr-segmented": (e) => e.stopPropagation(), "change lr-segmented": (e, t, c) => { e.stopPropagation(); fn(c, t.dataset.k, t.value); } });
const enter = (c, sel, what = "rise") => stagger(c.$$(sel), what, { step: 35 });

export default () => {
  /* ── departures: a station board that can be read from the far wall ─── */
  const KINDS = { rail: ["Trains", "train-front"], tram: ["Trams", "tram-front"], bus: ["Buses", "bus"], ferry: ["Boats", "ship"] };
  const board = (c) => {
    const s = c.state; const now = c.p.now ? moment(c.p.now, s.base) : Date.now();
    return { now, rows: c.p.items.map((d, i) => { const due = moment(d.time, s.base); const late = /^\+?\d+$/.test(d.status) ? whole(d.status) : 0; const off = /cancel/i.test(d.status); const left = Math.round((due + late * 6e4 - now) / 6e4); return { ...d, i, due, late, off, left, key: `${d.time} ${d.to}` }; })
      .filter((d) => d.left >= 0 && (c.p.filter === "all" || d.kind === c.p.filter) && (!c.p.platform || d.platform === c.p.platform)).sort((a, b) => a.due - b.due) };
  };
  const flaps = (t) => html`<span class="lr-cv-dep-flaps" aria-hidden="true" dir="ltr">${[...time(t, { hour: "2-digit", minute: "2-digit", hourCycle: "h23" })].map((ch, i) => (/\d/.test(ch) ? html`<i data-key="${i}${ch}">${ch}</i>` : html`<b data-key="${i}">${ch}</b>`))}</span>`;
  define("departures", {
    host: "lr-surface lr-cv-dep",
    props: { station: "", items: list("time", "to", "platform", "status", "via", "kind"), filter: "all", platform: "", now: "", max: 12, value: "" },
    render: (c) => {
      const p = c.p; c.state.base ||= Math.floor(Date.now() / 6e4) * 6e4; const { now, rows } = board(c); const kinds = [...new Set(p.items.map((d) => d.kind).filter((k) => KINDS[k]))];
      return html`<header class="lr-cv-dep-top"><h3 class="lr-cv-dep-name">${p.station || "Departures"}</h3><p class="lr-cv-dep-now lr-num">${time(now, { hour: "2-digit", minute: "2-digit", hourCycle: "h23" })}</p>${kinds.length > 1 && segmented("Show", [["All", "all"], ...kinds.map((k) => [KINDS[k][0], k])], p.filter, "filter")}</header>
      ${rows.length ? html`<ol class="lr-cv-dep-list" role="list">${rows.slice(0, p.max).map((d) => { const open = p.value === d.key; return html`<li data-key="${d.key}" class="lr-cv-dep-item"${attrs({ "data-off": d.off, "data-late": d.late > 0, "data-soon": !d.off && d.left < 2 })}>
        <button type="button" class="lr-cv-dep-row" data-act="row" data-v="${d.key}" aria-expanded="${on(open)}">
        <span class="lr-cv-dep-time">${flaps(d.due)}<span class="lr-sr">${time(d.due)}, </span></span>
        <span class="lr-cv-dep-where"><span class="lr-cv-dep-to">${d.to}</span><span class="lr-cv-dep-state">${d.off ? "Cancelled" : d.late ? html`Now ${time(d.due + d.late * 6e4, { hour: "2-digit", minute: "2-digit", hourCycle: "h23" })}<span class="lr-cv-dep-more">, ${d.late} min late</span>` : d.left < 2 ? "Boarding" : html`<span class="lr-cv-dep-via">${d.via ? `via ${csv(d.via).join(", ")}` : "On time"}</span>`}</span></span>
        <span class="lr-cv-dep-left" aria-hidden="true">${d.off ? "" : html`<b class="lr-num">${d.left > 59 ? Math.floor(d.left / 60) : d.left}</b><small>${d.left > 59 ? "hr" : "min"}</small>`}</span>
        <span class="lr-sr">${d.platform ? ", platform " : ""}</span><span class="lr-cv-dep-plat">${d.platform || raw('<i aria-hidden="true">-</i>')}</span></button>
        ${open && html`<p class="lr-cv-dep-calls">${d.off ? "This one is not coming. The next one is just below, with our apologies." : html`${icon(KINDS[d.kind]?.[1] || "route")}<span>Calling at ${[...csv(d.via), d.to].join(", ")}.</span>`}</p>`}</li>`; })}</ol>`
        : html`<p class="lr-cv-dep-none">Nothing else is leaving. <em>Go on, sit down.</em></p>`}`;
    },
    on: {
      "click [data-act=row]": (e, t, c) => { c.set({ value: c.p.value === t.dataset.v ? "" : t.dataset.v }); feel("select"); c.emit("change", { value: c.p.value }); },
      ...segments((c, k, v) => { c.set({ filter: v }); c.state.turn = true; c.emit("filter", { filter: v }); }),
    },
    setup: (c) => {
      c.el.dataset.theme = "dark"; const sync = spatial(c, ".lr-cv-dep-row"); c.state.sync = sync; sync();
      turn(c.$$(".lr-cv-dep-flaps i"));
      c.cleanup(every(5000, () => { if (!c.p.now) c.refresh(); }));
    },
    update: (c) => {
      c.state.sync?.();
      const seen = c.state.seen || new Map(); const next = new Map();
      for (const li of c.$$(".lr-cv-dep-item")) { const text = li.querySelector(".lr-cv-dep-where").textContent.replace(/\d+ min/, ""); next.set(li.dataset.key, text); if (c.state.turn || (seen.has(li.dataset.key) && seen.get(li.dataset.key) !== text)) turn(li.querySelectorAll(".lr-cv-dep-to, .lr-cv-dep-state, .lr-cv-dep-flaps i")); }
      c.state.turn = false; c.state.seen = next;
    },
  });

  /* ── parking: pick a bay off the map, then watch the meter ──────────── */
  const CAR = (tone) => html`<svg class="lr-cv-park-car" viewBox="0 0 40 68" aria-hidden="true" tone="${tone}"><rect x="5" y="3" width="30" height="62" rx="13" class="lr-cv-park-body"/><path d="M10 22q10-6 20 0l-2.5 8h-15Z M11 50h18l2 6q-11 4-22 0Z" class="lr-cv-park-glass"/><path d="M5 24H1.5 M35 24h3.5"/></svg>`;
  const lot = (s) => String(s).split(/[;/]/).map((r) => [...r.replace(/\s/g, "")]).filter((r) => r.length);
  const span = (m) => { const h = Math.floor(m / 60); return [h && `${h} h`, (m % 60 || !h) && `${m % 60} min`].filter(Boolean).join(" "); };
  const ticking = (ms) => { const s = Math.max(0, Math.ceil(ms / 1000)); return `${Math.floor(s / 3600)}:${String(Math.floor((s % 3600) / 60)).padStart(2, "0")}:${String(s % 60).padStart(2, "0")}`; };
  define("parking", {
    host: "lr-surface lr-cv-park",
    props: { name: "", bays: "", rate: 0, currency: "USD", value: "", mins: 60, left: 0, step: 30, max: 240 },
    render: (c) => {
      const p = c.p; const s = c.state; const rows = lot(p.bays);
      if (!rows.length) return empty({ icon: "parking-circle", tone: "sky", title: "No car park to show", text: "Give it some bays and it paints them." });
      const free = rows.flat().filter((k) => !/x/i.test(k)).length; const cost = (m) => cash((p.rate * m) / 60, p.currency);
      if (p.left > 0 && !s.until) { s.until = Date.now() + p.left * 6e4; s.bought = Math.max(p.left, p.mins); }
      const running = Boolean(s.until); const rest = running ? s.until - Date.now() : 0; const low = running && rest < 6e5;
      return html`<div class="lr-cv-park-in"><div class="lr-cv-park-lot" data-running="${on(running)}"><header class="lr-cv-park-head"><h3 class="lr-title">${p.name || "Car park"}</h3><p class="lr-meta">${free ? `${plural(free, "bay")} free` : "Full to the brim"}</p></header>
        <div class="lr-cv-park-map" dir="ltr" role="group" aria-label="Bays">${rows.map((r, y) => html`${y % 2 === 1 && html`<i class="lr-cv-park-lane" aria-hidden="true"></i>`}<div class="lr-cv-park-row" style="--n:${Math.max(...rows.map((x) => x.length))}">${r.map((k, x) => { const id = `${String.fromCharCode(65 + y)}${x + 1}`; const taken = /x/i.test(k); const mine = p.value === id; const kind = /e/i.test(k) ? "charger" : /a/i.test(k) ? "step-free" : ""; return html`<button type="button" class="lr-cv-park-bay" data-act="bay" data-id="${id}" data-key="${id}" aria-disabled="${on(taken || (running && !mine))}" aria-pressed="${on(mine)}" aria-label="Bay ${id}${kind && `, ${kind}`}${taken ? ", taken" : mine ? ", yours" : ", free"}"${attrs({ "data-taken": taken })}>${taken || mine ? CAR(mine ? "accent" : ["sky", "mint", "plum", "teal", "sun"][(x * 7 + y * 3) % 5]) : html`<span>${kind === "charger" ? icon("zap") : kind === "step-free" ? icon("accessibility") : ""}<b>${id}</b></span>`}</button>`; })}</div>`)}</div></div>
      <div class="lr-cv-park-pay" data-low="${on(low)}">${running ? html`<p class="lr-label">Bay ${p.value || "A1"}, ${rest > 0 ? "time left" : "time is up"}</p><p class="lr-num lr-cv-park-clock" role="timer" aria-live="off">${ticking(rest)}</p>${track(pct(rest, s.bought * 6e4), { tone: low ? "bad" : "mint", label: "Time left" })}<p class="lr-meta">${rest > 0 ? `Until ${time(s.until)}` : "The warden is very prompt."}</p><div class="lr-cv-park-acts">${btn({ label: `Add ${span(p.step)}${p.rate ? `, ${cost(p.step)}` : ""}`, icon: "plus", tone: "accent", act: "extend" })}${btn({ label: "Leave", variant: "ghost", act: "end" })}</div>`
        : p.value ? html`<p class="lr-label">Bay ${p.value}</p><div class="lr-cv-park-dial">${ibtn("minus", "Less time", { act: "less", variant: "solid", disabled: p.mins <= p.step })}<output class="lr-num">${span(p.mins)}</output>${ibtn("plus", "More time", { act: "more", variant: "solid", disabled: p.mins >= p.max })}</div><p class="lr-meta">Until ${time(Date.now() + p.mins * 6e4)}</p><div class="lr-cv-park-acts">${btn({ label: p.rate ? `Pay ${cost(p.mins)}` : "Start parking", tone: "accent", size: "lg", act: "pay" })}</div>`
        : html`<p class="lr-num lr-cv-park-price">${p.rate ? cash(p.rate, p.currency, "trim") : "Free"}</p><p class="lr-sub">${p.rate ? "an hour. " : ""}${free ? html`<em>Pick a bay.</em>` : html`<em>Try the street.</em>`}</p>`}</div></div>`;
    },
    on: {
      "click [data-act=bay]": (e, t, c) => { if (t.getAttribute("aria-disabled") === "true") { animate(t, "shake", { ms: 300 }); feel("warn"); return; } c.set({ value: c.p.value === t.dataset.id ? "" : t.dataset.id }); feel("select"); c.emit("change", { value: c.p.value }); },
      "click [data-act=less]": (e, t, c) => c.set({ mins: Math.max(c.p.step, c.p.mins - c.p.step) }),
      "click [data-act=more]": (e, t, c) => c.set({ mins: Math.min(c.p.max, c.p.mins + c.p.step) }),
      "click [data-act=pay]": (e, t, c) => { c.state.until = Date.now() + c.p.mins * 6e4; c.state.bought = c.p.mins; c.refresh(); feel("success"); c.$("[data-act=extend]").focus(); c.emit("pay", { bay: c.p.value, mins: c.p.mins, price: +((c.p.rate * c.p.mins) / 60).toFixed(2) }); },
      "click [data-act=extend]": (e, t, c) => { const m = c.p.step; c.state.until = Math.max(Date.now(), c.state.until) + m * 6e4; c.state.bought = Math.ceil((c.state.until - Date.now()) / 6e4); c.refresh(); animate(c.$(".lr-cv-park-clock"), "bump"); feel("success"); c.emit("extend", { mins: m, price: +((c.p.rate * m) / 60).toFixed(2) }); },
      "click [data-act=end]": (e, t, c) => { const bay = c.p.value; c.state.until = 0; c.set({ left: 0, value: "" }); c.refresh(); c.emit("end", { bay }); },
    },
    setup: (c) => { c.state.sync = spatial(c, ".lr-cv-park-bay", { current: "[aria-pressed=true]" }); c.state.sync(); c.cleanup(every(1000, () => { if (c.state.until) c.refresh(); })); },
    update: (c) => c.state.sync?.(),
  });

  /* ── parcel: where it is, and the truth about when ──────────────────── */
  const STAGES = [["Ordered", "receipt"], ["Posted", "package"], ["Sorting", "warehouse"], ["Out today", "truck"], ["Delivered", "house"]];
  const STAGE_NOTE = ["Waiting for a first scan.", "On its way out of the shop.", "Going round a depot.", "In a van, somewhere near you.", "It is on your side of the door."];
  const eta = (x) => {
    const stage = Math.min(4, whole(x.stage)); const d = dayOf(x.eta); const late = whole(x.late);
    if (stage === 4) return { head: "Delivered", tail: d ? date(d, { weekday: "long" }) : "", late };
    if (!d) return { head: stage ? "On the way" : "Not moving yet", tail: "", late };
    const days = Math.round((toDate(isoDay(d)) - toDate(isoDay(new Date()))) / 864e5);
    return { head: days < 0 ? "Overdue" : `Arrives ${days === 0 ? "today" : days === 1 ? "tomorrow" : days < 7 ? date(d, { weekday: "long" }) : date(d, { day: "numeric", month: "long" })}`, tail: late ? `${plural(late, "day")} late` : "", late };
  };
  define("parcel", {
    host: "lr-surface lr-cv-pcl",
    props: { items: list("number", "what", "stage", "eta", "late", "note"), value: "" },
    render: (c) => {
      const p = c.p; const x = p.items.find((i) => i.number === p.value) || p.items[0]; const rest = p.items.filter((i) => i !== x); const t = x && eta(x); const stage = x ? Math.min(4, whole(x.stage)) : 0;
      return html`${x ? html`<div class="lr-cv-pcl-now"><p class="lr-cv-pcl-what"><span class="lr-label">${x.what || "Parcel"}</span> <span class="lr-meta lr-mono">${x.number}</span></p>
        <h3 class="lr-cv-pcl-when">${t.head}${t.tail && html` <em${attrs({ "data-late": t.late > 0 && stage < 4 })}>${t.tail}</em>`}</h3><p class="lr-sub">${x.note || STAGE_NOTE[stage]}</p>
        <ol class="lr-cv-pcl-way" aria-label="Progress" style="--at:${stage}">${STAGES.map(([name, ic], i) => html`<li data-is="${i < stage ? "done" : i === stage ? "here" : "next"}"${attrs({ "aria-current": i === stage && "step" })}><span class="lr-cv-pcl-dot" aria-hidden="true">${icon(i < stage ? "check" : ic)}</span><span class="lr-cv-pcl-name">${name}</span></li>`)}</ol></div>`
      : html`<div class="lr-cv-pcl-now"><h3 class="lr-cv-pcl-when">Nothing on the way</h3><p class="lr-sub">Paste a tracking number and we will keep an eye on it.</p></div>`}
      ${rest.length > 0 && html`<ul class="lr-rows lr-cv-pcl-rest" role="list" aria-label="Other parcels">${rest.map((i) => { const e = eta(i); return html`<li data-key="${i.number}">${row({ act: "pick", i: i.number, title: i.what || i.number, sub: `${e.head}${e.tail && `, ${e.tail}`}`, trail: icon("chevron-right") })}</li>`; })}</ul>`}
      <form class="lr-cv-pcl-add" novalidate>${field({ id: c.id("no"), error: c.state.error, body: html`<span class="lr-control"><input id="${c.id("no")}" name="number" placeholder="Tracking number" aria-label="Tracking number" autocomplete="off" spellcheck="false"${attrs({ "aria-invalid": c.state.error && "true" })}></span>` })}${btn({ label: "Track", type: "submit", tone: "accent" })}</form>`;
    },
    on: {
      "click [data-act=pick]": (e, t, c) => { c.set({ value: t.dataset.i }); feel("select"); enter(c, ".lr-cv-pcl-now > *"); c.$(".lr-cv-pcl-add input").focus({ preventScroll: true }); c.emit("change", { value: t.dataset.i }); },
      "input input": (e) => e.stopPropagation(), "change input": (e) => e.stopPropagation(),
      "submit form": (e, t, c) => {
        e.preventDefault(); const input = t.elements.number; const no = input.value.replace(/\s+/g, "").toUpperCase();
        if (!/^[A-Z0-9-]{6,}$/.test(no)) { c.state.error = no ? "That is too short to be a tracking number." : "Type a number first."; c.refresh(); input.focus(); animate(t, "shake", { ms: 320 }); feel("error"); return; }
        c.state.error = ""; input.value = ""; const known = c.p.items.some((i) => i.number === no);
        c.set({ items: known ? c.p.items : [...c.p.items, { number: no, what: "New parcel", stage: 0 }], value: no }); c.refresh(); feel("success"); enter(c, ".lr-cv-pcl-now > *"); if (!known) c.emit("add", { number: no }); c.emit("change", { value: no });
      },
    },
  });

  /* ── donate: a goal, an amount, and what the amount actually does ───── */
  define("donate", {
    host: "lr-surface lr-cv-don",
    props: { title: "", text: "", goal: 0, raised: 0, amounts: nums([5, 15, 30, 75]), currency: "USD", value: 0, every: oneOf("once", "monthly"), impact: list("amount", "does"), done: false },
    render: (c) => {
      const p = c.p; if (!p.value && !c.state.other) p.value = p.amounts[1] ?? p.amounts[0] ?? 10;
      const m = (v) => money(v, p.currency); const does = [...p.impact].sort((a, b) => a.amount - b.amount).filter((i) => +i.amount <= p.value).at(-1);
      return html`<div class="lr-cv-don-in"><div class="lr-cv-don-why"><h3 class="lr-cv-don-title">${p.title || "Chip in"}</h3>${p.text && html`<p class="lr-sub">${p.text}</p>`}
        ${p.goal > 0 && html`<div class="lr-cv-don-goal"><p><strong class="lr-num"><span class="lr-cv-don-raised" data-own>${m(p.raised)}</span></strong> <span class="lr-cv-don-of">${p.raised >= p.goal ? html`<em>we made it,</em> goal ${m(p.goal)}` : html`<em>of</em> ${m(p.goal)}`}</span></p>${track(pct(p.raised, p.goal), { size: "lg", tone: p.raised >= p.goal ? "mint" : "sun", label: "Raised so far" })}</div>`}</div>
      <div class="lr-cv-don-give">${p.done ? html`<div class="lr-cv-don-thanks" role="status"><p class="lr-cv-don-title">Thank you.</p><p class="lr-sub">${m(p.value)}${p.every === "monthly" ? " a month" : ""} is in. ${does ? `That is ${does.does}.` : ""}</p>${btn({ label: "Give again", variant: "soft", act: "again" })}</div>`
        : html`${segmented("How often", [["Once", "once"], ["Monthly", "monthly"]], p.every, "every")}
        <div class="lr-cv-don-amounts" role="radiogroup" aria-label="Amount">${p.amounts.map((a) => html`<button type="button" role="radio" class="lr-cv-don-amt lr-press" data-act="amt" data-v="${a}" aria-checked="${on(!c.state.other && a === p.value)}">${m(a)}</button>`)}</div>
        <label class="lr-control lr-cv-don-other"><span>Other</span><input inputmode="decimal" aria-label="Another amount in ${p.currency}" placeholder="${m(50)}" autocomplete="off"></label>
        <p class="lr-cv-don-does" aria-live="polite">${p.value > 0 ? (does ? html`<b>${m(p.value)}</b> <em>is ${does.does}.</em>` : html`<em>Every bit counts.</em>`) : html`<em>Any amount you like.</em>`}</p>
        ${btn({ label: p.value > 0 ? `Give ${m(p.value)}${p.every === "monthly" ? " a month" : ""}` : "Give", icon: "heart", tone: "accent", size: "lg", act: "give", disabled: !(p.value > 0) })}`}</div></div>`;
    },
    on: {
      "click [data-act=amt]": (e, t, c) => { c.state.other = false; const i = c.$(".lr-cv-don-other input"); if (i) i.value = ""; c.set({ value: +t.dataset.v }); c.refresh(); feel("select"); c.emit("change", { value: +t.dataset.v, every: c.p.every }); },
      "keydown [data-act=amt]": (e, t, c) => { const d = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key]; if (!d) return; const all = c.$$("[data-act=amt]"); const next = all[all.indexOf(t) + d * (e.key.match(/Left|Right/) && getComputedStyle(t).direction === "rtl" ? -1 : 1)]; if (!next) return; e.preventDefault(); next.focus(); next.click(); },
      "input .lr-cv-don-other input": (e, t, c) => { e.stopPropagation(); const v = Math.max(0, Math.min(1e9, parseFloat(t.value.replace(",", ".")) || 0)); c.state.other = t.value !== ""; c.set({ value: v }); c.emit("change", { value: v, every: c.p.every }); },
      "change .lr-cv-don-other input": (e) => e.stopPropagation(),
      "click [data-act=give]": (e, t, c) => { const v = c.p.value; if (!(v > 0)) return; const from = c.p.raised; c.set({ raised: from + v, done: true }); c.refresh(); feel("success"); confetti(c.$(".lr-cv-don-give")); const el = c.$(".lr-cv-don-raised"); if (el) tween(from, from + v, (x) => { el.textContent = money(Math.round(x), c.p.currency); }); enter(c, ".lr-cv-don-thanks > *"); c.$("[data-act=again]").focus({ preventScroll: true }); c.emit("give", { value: v, every: c.p.every }); },
      "click [data-act=again]": (e, t, c) => { c.set({ done: false }); c.refresh(); c.$("[data-act=give]").focus(); },
      ...segments((c, k, v) => { c.set({ every: v }); c.emit("change", { value: c.p.value, every: v }); }),
    },
    update: (c, ch) => { if (ch.has("raised") && !c.p.done) { const el = c.$(".lr-cv-don-raised"); if (el) el.textContent = money(c.p.raised, c.p.currency); } },
  });

  /* ── petition: the number is the point ──────────────────────────────── */
  define("petition", {
    host: "lr-surface lr-cv-pet",
    props: { title: "", to: "", text: "", count: 0, goal: 0, milestones: list("at", "then"), signers: list("name", "note"), value: "" },
    render: (c) => {
      const p = c.p; const marks = p.milestones.map((m) => ({ at: whole(m.at), then: m.then })).sort((a, b) => a.at - b.at); const goal = p.goal || marks.find((m) => m.at > p.count)?.at || marks.at(-1)?.at || 0; const next = marks.find((m) => m.at > p.count);
      const signed = c.state.signed;
      return html`<div class="lr-cv-pet-in"><div class="lr-cv-pet-case">${p.to && html`<p class="lr-meta">To ${p.to}</p>`}<h3 class="lr-cv-pet-title">${p.title || "A petition"}</h3>${p.text && html`<p class="lr-sub">${p.text}</p>`}
        <p class="lr-cv-pet-count"><strong class="lr-num"><span data-own class="lr-cv-pet-n">${num(p.count)}</span></strong> <span>${p.count === 1 ? "signature" : "signatures"}</span></p>
        ${goal > 0 && html`<div class="lr-cv-pet-bar">${track(pct(p.count, goal), { size: "lg", tone: p.count >= goal ? "mint" : "accent", label: "Toward the goal" })}</div><p class="lr-meta">${p.count >= goal ? "The goal is met. Keep them coming." : `${num(goal - p.count)} to go to ${num(goal)}`}</p>`}
        ${marks.length > 0 && html`<ol class="lr-cv-pet-marks" role="list">${marks.map((m) => html`<li data-is="${p.count >= m.at ? "done" : m === next ? "next" : "later"}"><span class="lr-cv-pet-tick" aria-hidden="true">${p.count >= m.at && icon("check")}</span><b class="lr-tab">${num(m.at)}</b> <span>${m.then}</span><span class="lr-sr">${p.count >= m.at ? ", reached" : ""}</span></li>`)}</ol>`}</div>
      <div class="lr-cv-pet-sign">${signed ? html`<div class="lr-cv-pet-done" role="status"><p class="lr-cv-pet-title">You are number <em>${num(c.state.no)}.</em></p><p class="lr-sub">Thank you, ${p.value}. Now bother a neighbour.</p>${btn({ label: "Copy the link", icon: "link", act: "share" })}</div>`
        : html`<form novalidate>${field({ id: c.id("n"), label: "Your name", error: c.state.error, body: html`<span class="lr-control"><input id="${c.id("n")}" name="who" autocomplete="name"${attrs({ "aria-invalid": c.state.error && "true" })}></span>` })}${field({ id: c.id("w"), label: "Why it matters to you (optional)", body: html`<span class="lr-control"><textarea id="${c.id("w")}" name="why" rows="2"></textarea></span>` })}${btn({ label: "Sign it", icon: "signature", tone: "accent", size: "lg", type: "submit" })}</form>`}
        ${p.signers.length > 0 && html`<ul class="lr-cv-pet-voices" role="list" aria-label="Latest signatures">${p.signers.slice(0, 3).map((s) => html`<li data-key="${s.name}${s.note}">${avatar(s.name, { size: "sm", deco: true })}<p><b>${s.name}</b>${s.note && html` <span>${s.note}</span>`}</p></li>`)}</ul>`}</div></div>`;
    },
    on: {
      "submit form": (e, t, c) => {
        e.preventDefault(); const who = t.elements.who.value.trim(); const why = t.elements.why.value.trim();
        if (who.length < 2) { c.state.error = "A name, please. Pencil it in."; c.refresh(); t.elements.who.focus(); animate(t, "shake", { ms: 320 }); feel("error"); return; }
        const from = c.p.count; c.state.error = ""; c.state.signed = true; c.state.no = from + 1; c.set({ count: from + 1, value: who, signers: [{ name: who, note: why }, ...c.p.signers] }); c.refresh(); feel("success"); confetti(c.$(".lr-cv-pet-sign")); animate(c.$(".lr-cv-pet-count strong"), "bump", { ms: 500 }); enter(c, ".lr-cv-pet-done > *"); c.$("[data-act=share]").focus({ preventScroll: true }); c.emit("sign", { name: who, why }); c.emit("change", { value: who });
      },
      "input input": (e) => e.stopPropagation(), "change input": (e) => e.stopPropagation(), "input textarea": (e) => e.stopPropagation(), "change textarea": (e) => e.stopPropagation(),
      "click [data-act=share]": (e, t, c) => { navigator.clipboard?.writeText(location.href).catch(() => {}); toast("Link copied", { tone: "mint" }); c.emit("share"); },
    },
    update: (c, ch) => { if (ch.has("count")) { const el = c.$(".lr-cv-pet-n"); if (el) el.textContent = num(c.p.count); } },
  });

  /* ── volunteer: places you can fill, and the ones you already have ──── */
  define("volunteer", {
    host: "lr-surface lr-cv-vol",
    props: { title: "", items: list("day", "time", "role", "places", "who"), value: "", me: "You" },
    render: (c) => {
      const p = c.p; if (!p.items.length) return empty({ icon: "hand-coins", tone: "mint", title: "No shifts going", text: "Everything is covered, for once." });
      const mine = new Set(csv(p.value));
      const all = p.items.map((s, i) => { const [a, b] = hours(s.time); const who = csv(s.who); const id = `${s.day} ${s.time} ${s.role}`; return { ...s, i, id, a, b, who, cap: Math.max(1, whole(s.places) || 1), mine: mine.has(id) }; });
      const held = all.filter((s) => s.mine); const days = [...new Set(all.map((s) => s.day))]; const total = held.reduce((n, s) => n + s.b - s.a, 0) / 60;
      return html`${head({ title: p.title || "Lend a hand", trail: html`<p class="lr-cv-vol-tally" role="status">${held.length ? html`<b class="lr-num">${num(total)}</b> <span>${total === 1 ? "hour" : "hours"} <em>yours</em></span>` : html`<em>Pick a shift</em>`}</p>` })}
      <div class="lr-cv-vol-days">${days.map((day) => { const d = dayOf(day); return html`<section class="lr-cv-vol-day" data-key="${day}" aria-label="${d ? date(d, { weekday: "long", day: "numeric", month: "long" }) : day}"><h4>${d ? html`${date(d, { weekday: "long" })} <em>${date(d, { day: "numeric", month: "short" })}</em>` : day}</h4>${all.filter((s) => s.day === day).sort((x, y) => x.a - y.a).map((s) => {
        const n = s.who.length + (s.mine ? 1 : 0); const full = !s.mine && n >= s.cap; const clash = !s.mine && held.find((h) => h.day === s.day && h.a < s.b && s.a < h.b);
        const note = s.mine ? "You are in" : clash ? `Clashes with ${clash.role}` : full ? "Full" : `${plural(s.cap - n, "place")} left`;
        return html`<button type="button" class="lr-cv-vol-shift lr-press" data-key="${s.id}" data-act="shift" data-i="${s.i}" aria-pressed="${on(s.mine)}" aria-disabled="${on(full || clash)}"${attrs({ tone: s.mine ? "mint" : null, fill: s.mine ? "solid" : null, "data-full": full, "data-clash": Boolean(clash) })}>
          <span class="lr-cv-vol-time lr-tab" dir="ltr">${s.time}</span><span class="lr-cv-vol-role">${s.role}</span>
          <span class="lr-cv-vol-seats" aria-hidden="true">${Array.from({ length: Math.min(s.cap, 8) }, (_, k) => (k < s.who.length ? avatar(s.who[k], { size: "xs", deco: true }) : s.mine && k === s.who.length ? html`<i class="lr-cv-vol-me">${icon("check")}</i>` : html`<i></i>`))}${s.cap > 8 && html`<small>+${s.cap - 8}</small>`}</span>
          <span class="lr-cv-vol-note">${note}</span></button>`; })}</section>`; })}</div>`;
    },
    on: {
      "click [data-act=shift]": (e, t, c) => {
        const s = c.p.items[t.dataset.i]; const id = `${s.day} ${s.time} ${s.role}`;
        if (t.getAttribute("aria-disabled") === "true") { animate(t, "shake", { ms: 320 }); feel("warn"); announce(`${s.role}: ${t.querySelector(".lr-cv-vol-note").textContent}`); return; }
        const set = new Set(csv(c.p.value)); const joined = !set.delete(id); if (joined) set.add(id);
        c.set({ value: [...set].join(",") }); c.refresh(); if (joined) { feel("success"); animate(t.querySelector(".lr-cv-vol-me"), "pop", { bounce: .5 }); } else feel("select"); c.emit("change", { value: c.p.value, shift: s, joined });
      },
    },
    setup: (c) => { c.state.sync = spatial(c, ".lr-cv-vol-shift"); c.state.sync(); },
    update: (c) => c.state.sync?.(),
  });

  /* ── library: a catalogue of covers, and your own pile with dates ───── */
  const LOAN = 21;
  define("library", {
    host: "lr-surface lr-cv-lib",
    props: { name: "", items: list("title", "author", "free", "copies", "due", "queue"), view: oneOf("find", "mine"), query: "" },
    render: (c) => {
      const p = c.p; if (!p.items.length) return empty({ icon: "library", tone: "plum", title: "The shelves are empty", text: "Somebody borrowed everything." });
      const held = c.state.held ||= new Set(); const books = p.items.map((b, i) => ({ ...b, i, free: whole(b.free), queue: whole(b.queue), held: held.has(b.title), out: b.due !== "" ? Math.round((toDate(isoDay(dayOf(b.due) || new Date())) - toDate(isoDay(new Date()))) / 864e5) : null }));
      const mine = books.filter((b) => b.out !== null || b.held).sort((a, b) => (a.out ?? 999) - (b.out ?? 999)); const hits = p.query ? books.map((b) => [match(p.query, `${b.title} ${b.author}`), b]).filter((x) => x[0] > 10).sort((a, b) => b[0] - a[0]).map((x) => x[1]) : books; const shown = p.view === "mine" ? mine : hits;
      const book = (b) => {
        const mineNow = p.view === "mine"; const loan = b.out !== null;
        const state = loan ? (b.out < 0 ? `${plural(-b.out, "day")} overdue` : b.out === 0 ? "Due today" : `Due in ${plural(b.out, "day")}`) : b.held ? `You are ${b.queue ? `number ${b.queue} in line` : "next"}` : b.free ? (b.free === 1 ? "1 copy in" : `${num(b.free)} copies in`) : b.queue ? `${plural(b.queue, "person", "people")} waiting` : "All out";
        const act = loan ? (mineNow ? ["Renew", "renew"] : null) : b.held ? ["Cancel hold", "unhold"] : b.free ? ["Borrow", "borrow"] : ["Place hold", "hold"];
        return html`<li class="lr-cv-lib-book" data-key="${b.title}"><div class="lr-cv-lib-cover" data-motif="${b.i % 3}" tone="${TONES[(b.i * 3) % TONES.length]}" fill="solid" aria-hidden="true"><span class="lr-cv-lib-cover-title">${b.title}</span><span class="lr-cv-lib-cover-by">${b.author}</span></div>
          <div class="lr-cv-lib-text"><h4 class="lr-label">${b.title}</h4><p class="lr-meta lr-cv-lib-by">${b.author}</p><p class="lr-cv-lib-state" data-is="${loan ? (b.out < 3 ? "due" : "loan") : b.free ? "in" : "out"}">${state}</p>
          ${act ? btn({ label: act[0], size: "sm", act: act[1], i: b.i, tone: act[1] === "borrow" ? "mint" : "", aria: `${act[0]} ${b.title}` }) : html`<p class="lr-meta">With you</p>`}</div></li>`;
      };
      return html`<header class="lr-cv-lib-head"><h3 class="lr-title">${p.name || "Library"}</h3>${segmented("Shelf", [["Catalogue", "find"], [mine.length ? `Yours (${mine.length})` : "Yours", "mine"]], p.view, "view")}</header>
      ${p.view === "find" && html`<label class="lr-control lr-cv-lib-find">${icon("search")}<input type="search" value="${p.query}" placeholder="Title or author" aria-label="Search the catalogue" autocomplete="off"></label>`}
      ${shown.length ? html`<ul class="lr-cv-lib-shelf" role="list">${shown.slice(0, 60).map(book)}</ul>` : html`<p class="lr-cv-lib-none">${p.view === "mine" ? html`Nothing on your card. <em>Suspicious.</em>` : html`No book called that. <em>Yet.</em>`}</p>`}<p class="lr-sr" role="status">${p.query && plural(hits.length, "result")}</p>`;
    },
    on: {
      "input .lr-cv-lib-find input": (e, t, c) => { e.stopPropagation(); c.set({ query: t.value }); },
      "change .lr-cv-lib-find input": (e) => e.stopPropagation(),
      "click [data-act=borrow]": (e, t, c) => { const b = c.p.items[t.dataset.i]; const d = isoDay(addDays(new Date(), LOAN)); c.set({ items: c.p.items.map((x) => (x === b ? { ...x, free: whole(x.free) - 1, due: d } : x)) }); c.refresh(); feel("success"); toast(`${b.title} is yours until ${date(d, { day: "numeric", month: "long" })}`, { tone: "mint" }); c.emit("borrow", { title: b.title, due: d }); c.emit("change"); },
      "click [data-act=hold]": (e, t, c) => { const b = c.p.items[t.dataset.i]; c.state.held.add(b.title); c.set({ items: c.p.items.map((x) => (x === b ? { ...x, queue: whole(x.queue) + 1 } : x)) }); c.refresh(); feel("success"); c.emit("hold", { title: b.title, place: whole(b.queue) + 1 }); c.emit("change"); },
      "click [data-act=unhold]": (e, t, c) => { const b = c.p.items[t.dataset.i]; c.state.held.delete(b.title); c.set({ items: c.p.items.map((x) => (x === b ? { ...x, queue: Math.max(0, whole(x.queue) - 1) } : x)) }); c.refresh(); feel("select"); c.emit("change"); },
      "click [data-act=renew]": (e, t, c) => { const b = c.p.items[t.dataset.i]; if (whole(b.queue) > 0) { animate(t, "shake", { ms: 320 }); toast(`Someone is waiting for ${b.title}, so it can't be renewed`, { tone: "sun" }); return; } const d = isoDay(addDays(new Date(), LOAN)); c.set({ items: c.p.items.map((x) => (x === b ? { ...x, due: d } : x)) }); c.refresh(); feel("success"); c.emit("renew", { title: b.title, due: d }); c.emit("change"); },
      ...segments((c, k, v) => { c.set({ view: v }); c.refresh(); enter(c, ".lr-cv-lib-book"); }),
    },
  });

  /* ── floor plan: a room from one string ─────────────────────────────── */
  /* tokens: d desk, 2..12 table for that many, _ gap, =Label; suffix * taken, ! closed */
  const room = (s) => { let t = 0; let d = 0; return String(s).split(";").map((r) => (r.match(/=[^\s=*!]+|[^\s]+/g) || []).map((k) => {
    if (k[0] === "=") return { area: k.slice(1).replace(/_/g, " ") };
    const m = k.match(/^(d|\d+)([*!]?)$/i); if (!m) return { gap: true };
    const desk = /d/i.test(m[1]); const n = desk ? ++d : ++t; return { id: `${desk ? "D" : "T"}${n}`, desk, n, seats: desk ? 1 : Math.min(12, whole(m[1]) || 2), state: m[2] === "*" ? "taken" : m[2] === "!" ? "closed" : "free" };
  })).filter((r) => r.length); };
  const chairs = (n) => html`<i class="lr-cv-plan-chairs" aria-hidden="true">${Array.from({ length: n }, () => raw("<b></b>"))}</i>`;
  define("floor-plan", {
    host: "lr-surface lr-cv-plan",
    props: { title: "", plan: "", value: "", booked: "" },
    render: (c) => {
      const p = c.p; const rows = room(p.plan); const spots = rows.flat().filter((x) => x.id);
      if (!spots.length) return empty({ icon: "armchair", tone: "sun", title: "An empty room", text: "Describe the tables and they appear." });
      const wide = (x) => (x.desk || x.gap ? 1 : x.area ? 2 : Math.max(1, Math.ceil(x.seats / 2) / 1.5)); const cols = Math.max(...rows.map((r) => r.reduce((n, x) => n + wide(x), 0)));
      const booked = new Set(csv(p.booked)); const sel = spots.find((x) => x.id === p.value); const free = spots.filter((x) => x.state === "free" && !booked.has(x.id)).length;
      const name = (x) => `${x.desk ? "Desk" : "Table"} ${x.n}`;
      return html`${head({ title: p.title || "Find a spot", trail: html`<p class="lr-meta">${free} of ${spots.length} free</p>` })}
      <div class="lr-cv-plan-scroll"><div class="lr-cv-plan-room" role="group" aria-label="Floor plan" style="--cols:${cols};--n:${Math.max(...rows.map((r) => r.length))}">${rows.map((r) => html`<div class="lr-cv-plan-row">${r.map((x) => {
        if (x.gap) return html`<i class="lr-cv-plan-gap" aria-hidden="true"></i>`; if (x.area) return html`<span class="lr-cv-plan-area">${x.area}</span>`;
        const mine = booked.has(x.id); const state = mine ? "mine" : x.state; const grow = wide(x);
        return html`<button type="button" class="lr-cv-plan-spot" data-key="${x.id}" data-act="spot" data-id="${x.id}" data-is="${state}" data-kind="${x.desk ? "desk" : x.seats > 4 ? "long" : "round"}" style="--w:${grow}" aria-pressed="${on(p.value === x.id)}" aria-disabled="${on(state === "taken" || state === "closed")}" aria-label="${name(x)}${x.desk ? "" : `, seats ${x.seats}`}, ${state === "mine" ? "booked by you" : state}">${!x.desk && chairs(Math.ceil(x.seats / 2))}<span class="lr-cv-plan-top">${state === "closed" ? icon("x") : mine ? icon("check") : html`<b>${x.n}</b>`}</span>${!x.desk && chairs(Math.floor(x.seats / 2))}${x.desk && html`<i class="lr-cv-plan-seat" aria-hidden="true"></i>`}</button>`; })}</div>`)}</div></div>
      <div class="lr-cv-plan-foot" role="status">${sel ? html`<p><span class="lr-cv-plan-pick">${name(sel)}</span> <em>${sel.desk ? "all to yourself" : `room for ${sel.seats}`}</em></p>${booked.has(sel.id) ? btn({ label: "Cancel booking", act: "cancel" }) : btn({ label: "Book it", tone: "accent", act: "book" })}` : html`<p class="lr-sub">${free ? "Pick any open one." : "Nothing free. Hover hopefully."}</p>`}<ul class="lr-cv-plan-key" role="list" aria-label="Key"><li data-is="free">Free</li><li data-is="taken">Taken</li><li data-is="mine">Yours</li></ul></div>`;
    },
    on: {
      "click [data-act=spot]": (e, t, c) => { if (t.getAttribute("aria-disabled") === "true") { animate(t, "shake", { ms: 300 }); feel("warn"); announce(t.getAttribute("aria-label")); return; } c.set({ value: c.p.value === t.dataset.id ? "" : t.dataset.id }); feel("select"); c.emit("change", { value: c.p.value }); },
      "click [data-act=book]": (e, t, c) => { const id = c.p.value; c.set({ booked: [...csv(c.p.booked), id].join(",") }); c.refresh(); feel("success"); const el = c.$(`[data-id="${id}"]`); animate(el, "bump", { bounce: .5 }); c.$("[data-act=cancel]").focus({ preventScroll: true }); c.emit("book", { id }); },
      "click [data-act=cancel]": (e, t, c) => { const id = c.p.value; c.set({ booked: csv(c.p.booked).filter((x) => x !== id).join(",") }); c.refresh(); c.$("[data-act=book]").focus({ preventScroll: true }); c.emit("cancel", { id }); },
    },
    setup: (c) => { c.state.sync = spatial(c, ".lr-cv-plan-spot", { current: "[aria-pressed=true]" }); c.state.sync(); },
    update: (c) => c.state.sync?.(),
  });

  /* ── kitchen: tickets that go from calm to shouting ─────────────────── */
  const dish = (s) => { const m = s.match(/^(?:(\d+)\s*[x×]?\s+)?(.*?)\s*(?:\((.*)\))?$/); return { n: +(m[1] || 1), what: m[2], how: m[3] || "" }; };
  const mmss = (ms) => { const s = Math.max(0, Math.floor(ms / 1000)); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`; };
  define("kitchen", {
    host: "lr-surface lr-cv-kds",
    props: { title: "", items: list("table", "lines", "age", "note"), late: 10 },
    render: (c) => {
      const p = c.p; const s = c.state; s.born ||= new Map(); s.gone ||= []; s.struck ||= new Set();
      const out = new Set(s.gone); const now = Date.now();
      const live = p.items.map((t, i) => { const key = `${t.table}:${t.lines}`; if (!s.born.has(key)) s.born.set(key, now - (parseFloat(t.age) || 0) * 6e4); return { ...t, i, key, ms: now - s.born.get(key) }; }).filter((t) => !out.has(t.key)).sort((a, b) => b.ms - a.ms);
      const tone = (ms) => (ms >= p.late * 6e4 ? "bad" : ms >= p.late * 3e4 ? "sun" : "mint"); const overdue = live.filter((t) => t.ms >= p.late * 6e4).length;
      return html`<header class="lr-cv-kds-head"><h3 class="lr-title" size="lg">${p.title || "Kitchen"}</h3><p class="lr-cv-kds-sum">${live.length ? html`<b class="lr-num">${live.length}</b> <span>open${overdue ? html`, <em>${overdue} late</em>` : ""}</span>` : ""}</p>${btn({ label: "Recall", icon: "undo-2", act: "recall", disabled: !s.gone.length })}</header>
      ${live.length ? html`<ul class="lr-cv-kds-rail" role="list">${live.map((t) => { const lines = csv(t.lines).map(dish); const done = lines.every((_, k) => s.struck.has(`${t.key}#${k}`)); return html`<li class="lr-cv-kds-ticket" data-key="${t.key}" data-age="${tone(t.ms)}"><div class="lr-cv-kds-top" tone="${tone(t.ms)}" fill="solid"><span class="lr-cv-kds-table">${t.table}</span><span class="lr-num lr-cv-kds-age" role="timer" aria-label="Waiting ${mmss(t.ms)}">${mmss(t.ms)}</span></div>
        <ul class="lr-cv-kds-lines" role="list">${lines.map((l, k) => html`<li><button type="button" class="lr-cv-kds-line" data-act="strike" data-v="${t.key}#${k}" aria-pressed="${on(s.struck.has(`${t.key}#${k}`))}"><b class="lr-tab">${l.n}</b><span>${l.what}${l.how && html`<em>${l.how}</em>`}</span></button></li>`)}</ul>
        ${t.note && html`<p class="lr-cv-kds-note">${icon("triangle-alert")}<span>${t.note}</span></p>`}${btn({ label: "Bump", icon: "check", size: "lg", cls: "lr-cv-kds-bump", tone: done ? "mint" : "", act: "bump", i: t.i, aria: `Bump ${t.table}` })}</li>`; })}</ul>`
        : html`<p class="lr-cv-kds-none">All caught up. <em>Wipe something.</em></p>`}`;
    },
    on: {
      "click [data-act=strike]": (e, t, c) => { const s = c.state.struck; if (!s.delete(t.dataset.v)) s.add(t.dataset.v); feel("select"); c.refresh(); },
      "click [data-act=bump]": async (e, t, c) => {
        const ticket = c.p.items[t.dataset.i]; const key = `${ticket.table}:${ticket.lines}`; const el = t.closest(".lr-cv-kds-ticket"); if (el.dataset.going) return; el.dataset.going = "1"; feel("success");
        const bumps = c.$$(".lr-cv-kds-bump"); const at = bumps.indexOf(t);
        if (!still()) await animate(el, [{ opacity: 1, transform: "none" }, { opacity: 0, transform: "translateY(-2rem) scale(.9)" }], { bounce: 0, ms: 200, fill: "forwards" }).finished.catch(() => {});
        el.getAnimations().forEach((a) => a.cancel()); delete el.dataset.going; c.state.gone.push(key); c.refresh(); const left = c.$$(".lr-cv-kds-bump"); (left[Math.min(at, left.length - 1)] || c.$("[data-act=recall]"))?.focus(); announce(`${ticket.table} bumped`); c.emit("bump", { table: ticket.table, waited: Math.round((Date.now() - c.state.born.get(key)) / 1000) });
      },
      "click [data-act=recall]": (e, t, c) => { const key = c.state.gone.pop(); if (!key) return; c.refresh(); const el = c.$(`.lr-cv-kds-ticket[data-key="${CSS.escape(key)}"]`); if (el) { animate(el, "drop", { bounce: .3 }); el.querySelector(".lr-cv-kds-bump").focus(); } feel("select"); c.emit("recall", { table: key.split(":")[0] }); },
    },
    setup: (c) => { c.el.dataset.theme = "dark"; c.state.sync = spatial(c, ".lr-cv-kds-bump, .lr-cv-kds-line"); c.state.sync(); c.cleanup(every(1000, () => c.refresh())); },
    update: (c) => c.state.sync?.(),
  });

  /* ── queue: a big number on the wall and your ticket in your hand ───── */
  define("queue", {
    host: "lr-surface lr-cv-q",
    props: { name: "", serving: 0, last: 0, letter: "", pace: 3, counter: "", value: 0, staff: false, tone: "" },
    render: (c) => {
      const p = c.p; const tag = (n) => `${p.letter}${p.letter ? String(n).padStart(2, "0") : n}`; const ahead = p.value - p.serving - 1; const last = Math.max(p.last, p.serving, p.value); const turnNow = p.value && p.value === p.serving;
      return html`<div class="lr-cv-q-in"><div class="lr-cv-q-wall" tone="${p.tone || "sun"}" fill="solid"><p class="lr-cv-q-cap">${p.name || "Now serving"}</p><p class="lr-num lr-cv-q-now" aria-live="assertive" aria-label="Now serving ${p.serving ? tag(p.serving) : "nobody"}" style="--len:${Math.max(2, tag(p.serving).length)}"><span data-key="${p.serving}">${tag(p.serving)}</span></p><p class="lr-cv-q-desk">${p.counter ? html`<em>at</em> ${p.counter}` : p.name ? "now serving" : ""}</p></div>
      <div class="lr-cv-q-you">${p.value ? html`<div class="lr-cv-q-stub" role="status"><p class="lr-meta">Your number</p><p class="lr-num">${tag(p.value)}</p><p class="lr-cv-q-wait">${turnNow ? html`<strong>Your turn.</strong> <em>${p.counter ? `Go to ${p.counter}.` : "Up you get."}</em>` : p.value < p.serving ? html`<strong>Gone past.</strong> <em>Take another.</em>` : html`<strong>${ahead ? `${ahead} ahead` : "You are next"}</strong> <em>about ${num(Math.max(1, Math.round((ahead + 1) * p.pace)))} min</em>`}</p></div>${btn({ label: p.value < p.serving ? "Take another" : "Give it up", variant: "ghost", size: "sm", act: p.value < p.serving ? "take" : "leave" })}`
        : html`<p class="lr-cv-q-wait"><strong>${last - p.serving > 0 ? `${last - p.serving} waiting` : "No queue"}</strong> <em>${last - p.serving > 0 ? `about ${num(Math.round((last - p.serving) * p.pace))} min` : "walk right up"}</em></p>${btn({ label: "Take a number", icon: "ticket", tone: "accent", size: "lg", act: "take" })}`}
        ${p.staff && btn({ label: "Call next", icon: "megaphone", act: "next", disabled: p.serving >= last })}</div></div>`;
    },
    on: {
      "click [data-act=take]": (e, t, c) => { const n = Math.max(c.p.last, c.p.serving) + 1; c.set({ value: n, last: n }); c.refresh(); feel("success"); animate(c.$(".lr-cv-q-stub"), [{ opacity: 0, transform: "translateY(-2.5rem)" }, { opacity: 1, transform: "none" }], { bounce: .35, ms: 520 }); c.$("[data-act=leave]")?.focus({ preventScroll: true }); c.emit("take", { number: n }); c.emit("change", { value: n }); },
      "click [data-act=leave]": (e, t, c) => { c.set({ value: 0 }); c.refresh(); c.$("[data-act=take]").focus({ preventScroll: true }); c.emit("change", { value: 0 }); },
      "click [data-act=next]": (e, t, c) => c.el.next(),
    },
    methods: { next: (c) => { const n = c.p.serving + 1; if (n > Math.max(c.p.last, c.p.value)) return false; c.set({ serving: n }); c.refresh(); c.emit("call", { number: n }); return true; } },
    update: (c, ch) => { if (!ch.has("serving")) return; turn(c.$$(".lr-cv-q-now span")); if (c.p.value && c.p.value === c.p.serving) { feel("success"); animate(c.$(".lr-cv-q-stub"), "wiggle", { ms: 600 }); } },
  });

  /* ── chargers: what is free near you, on a map and in a list ────────── */
  define("chargers", {
    host: "lr-surface lr-cv-chg",
    props: { items: list("name", "x", "y", "power", "price", "free", "total", "away"), currency: "USD", speed: oneOf("any", "fast", "rapid"), value: "", seed: "harbour" },
    render: (c) => {
      const p = c.p; if (!p.items.length) return empty({ icon: "plug-zap", tone: "mint", title: "No chargers nearby", text: "Drive gently." });
      const min = { any: 0, fast: 50, rapid: 150 }[p.speed]; const all = p.items.map((s, i) => ({ ...s, i, power: parseFloat(s.power) || 0, free: whole(s.free), total: Math.max(whole(s.total), whole(s.free)) }));
      const shown = all.filter((s) => s.power >= min && (!c.state.open || s.free > 0)); const sel = shown.find((s) => s.name === p.value);
      const price = (s) => (s.price === "" ? "" : +s.price === 0 ? "Free to use" : `${cash(+s.price, p.currency)}/kWh`);
      if (c.state.seed !== p.seed) { c.state.seed = p.seed; c.state.map = String(draw(city(p.seed), [], c.id("m"))).replace('class="lr-map-svg"', `class="lr-map-svg" viewBox="0 0 ${CW} ${CH}" data-lod="0"`); }
      return html`<div class="lr-cv-chg-in"><header class="lr-cv-chg-head">${segmented("Speed", [["Any", "any"], ["50 kW+", "fast"], ["150 kW+", "rapid"]], p.speed, "speed")}<button type="button" class="lr-chip" data-act="open" aria-pressed="${on(c.state.open)}"><span>Free now</span></button></header>
      <div class="lr-cv-chg-map" dir="ltr"><div data-own class="lr-cv-chg-city">${raw(c.state.map)}</div>${shown.map((s) => html`<button type="button" class="lr-cv-chg-pin" data-key="${s.name}" data-act="pick" data-v="${s.name}" aria-pressed="${on(sel === s)}" data-free="${on(s.free)}" style="--x:${Math.min(94, Math.max(6, +s.x || 50))};--y:${Math.min(94, Math.max(14, +s.y || 50))}" aria-label="${s.name}, ${s.free} of ${s.total} free"><span>${s.free}</span></button>`)}<i class="lr-cv-chg-you" aria-hidden="true"></i></div>
      <div class="lr-cv-chg-side">${shown.length ? html`<ul class="lr-cv-chg-list" role="list">${shown.map((s) => html`<li data-key="${s.name}"><button type="button" class="lr-cv-chg-row" data-act="pick" data-v="${s.name}" aria-pressed="${on(sel === s)}">
        <span class="lr-cv-chg-power"><b class="lr-num">${num(s.power)}</b><small>kW</small></span>
        <span class="lr-cv-chg-text"><span class="lr-label">${s.name}</span><span class="lr-meta">${[s.away && `${s.away} km`, price(s)].filter(Boolean).join(", ")}</span></span>
        <span class="lr-cv-chg-free" data-free="${on(s.free)}"><span class="lr-label">${s.free ? html`<b>${s.free}</b> free` : "Full"}</span><span class="lr-cv-chg-pips" aria-hidden="true">${Array.from({ length: Math.min(s.total, 8) }, (_, k) => html`<i${attrs({ "data-on": k < s.free })}></i>`)}</span></span></button>
        ${sel === s && html`<div class="lr-cv-chg-more">${btn({ label: "Directions", icon: "navigation", tone: "accent", size: "sm", act: "go" })}</div>`}</li>`)}</ul>` : html`<p class="lr-sub lr-cv-chg-none">Nothing matches. Slow down, or widen the search.</p>`}</div></div>`;
    },
    on: {
      "click [data-act=pick]": (e, t, c) => { c.set({ value: c.p.value === t.dataset.v && t.classList.contains("lr-cv-chg-row") ? "" : t.dataset.v }); c.refresh(); feel("select"); if (t.classList.contains("lr-cv-chg-pin")) c.$(`.lr-cv-chg-row[data-v="${CSS.escape(c.p.value)}"]`)?.scrollIntoView({ block: "nearest" }); else { const pin = c.$(".lr-cv-chg-pin[aria-pressed=true] span"); if (pin) animate(pin, "bump", { bounce: .5 }); } c.emit("change", { value: c.p.value }); },
      "click [data-act=open]": (e, t, c) => { c.state.open = !c.state.open; c.refresh(); },
      "click [data-act=go]": (e, t, c) => c.emit("go", c.p.items.find((s) => s.name === c.p.value)),
      ...segments((c, k, v) => { c.set({ speed: v }); }),
    },
    setup: (c) => { borrow("media"); c.state.sync = spatial(c, ".lr-cv-chg-row", { current: "[aria-pressed=true]" }); c.state.sync(); c.state.free = new Map(c.p.items.map((s) => [s.name, String(s.free)])); },
    update: (c, ch) => { c.state.sync?.(); if (!ch.has("items")) return; for (const s of c.p.items) if (c.state.free.get(s.name) !== String(s.free)) { const el = c.$(`.lr-cv-chg-row[data-v="${CSS.escape(s.name)}"] .lr-cv-chg-free`); if (el) animate(el, "bump", { ms: 500 }); } c.state.free = new Map(c.p.items.map((s) => [s.name, String(s.free)])); },
  });

  /* ── split bill: everyone pays what they had, to the penny ──────────── */
  const sums = (p) => {
    const k = 10 ** places(p.currency); const people = p.people; const owed = people.map(() => 0); let food = 0;
    p.items.forEach((it, i) => { const price = Math.round((parseFloat(it.price) || 0) * k); const who = csv(it.who); const w = people.map((n) => (!who.length || who.includes(n) ? 1 : 0)); if (!w.some(Boolean)) w.fill(1); food += price; share(price, w, i % (people.length || 1)).forEach((v, j) => { owed[j] += v; }); });
    const tax = Math.round((food * p.tax) / 100); const tip = Math.round((food * p.tip) / 100);
    const extra = share(tax + tip, owed, p.items.length % (people.length || 1));
    return { k, food, tax, tip, total: food + tax + tip, each: owed.map((v, i) => v + extra[i]) };
  };
  define("split-bill", {
    host: "lr-surface lr-cv-sb",
    props: { title: "", items: list("what", "price", "who"), people: list(), tip: 0, tax: 0, currency: "USD" },
    render: (c) => {
      const p = c.p; const s = sums(p); const m = (v) => cash(v / s.k, p.currency);
      const shown = (p.items.length && p.people.length); const tips = [...new Set([0, 10, 12.5, 15, p.tip])].sort((a, b) => a - b);
      return html`<div class="lr-cv-sb-in"><div class="lr-cv-sb-had">${head({ title: p.title || "Split the bill" })}
        ${p.items.length ? html`<ul class="lr-cv-sb-items" role="list">${p.items.map((it, i) => { const who = csv(it.who); return html`<li data-key="${it.what}${i}"><p class="lr-cv-sb-line"><span class="lr-label">${it.what}</span><span class="lr-tab">${m(Math.round((parseFloat(it.price) || 0) * s.k))}</span>${ibtn("x", `Remove ${it.what}`, { act: "drop", i, size: "sm" })}</p>
          ${p.people.length > 0 && html`<div class="lr-cv-sb-who" role="group" aria-label="Who had ${it.what}">${p.people.map((n) => { const had = !who.length || who.includes(n); return html`<button type="button" class="lr-cv-sb-face lr-hit" data-act="had" data-i="${i}" data-v="${n}" aria-pressed="${on(had)}" aria-label="${n}" title="${n}">${avatar(n, { size: "sm", deco: true })}</button>`; })}</div>`}</li>`; })}</ul>` : html`<p class="lr-sub lr-cv-sb-none">Nothing ordered. Cheapest dinner yet.</p>`}
        <form class="lr-cv-sb-add" data-add="item" novalidate><span class="lr-control" size="sm"><input name="what" placeholder="Add a thing" aria-label="Item" autocomplete="off"></span><span class="lr-control lr-cv-sb-price" size="sm"><input name="price" inputmode="decimal" placeholder="Price" aria-label="Price" autocomplete="off"></span>${ibtn("plus", "Add item", { type: "submit", size: "sm", variant: "solid" })}</form></div>
      <div class="lr-cv-sb-owes" tone="sun" fill="solid"><p class="lr-cv-sb-total"><span class="lr-label">Total</span> <strong class="lr-num" style="--len:${Math.max(5, m(s.total).length)}">${m(s.total)}</strong></p>
        ${s.food > 0 && (s.tax || s.tip) ? html`<p class="lr-meta">${[`${m(s.food)} food`, s.tax && `${m(s.tax)} tax`, s.tip && `${m(s.tip)} tip`].filter(Boolean).join(", ")}</p>` : ""}
        <div class="lr-cv-sb-tip"><span class="lr-label" aria-hidden="true">Tip</span>${segmented("Tip", tips.map((t) => [`${num(t)}%`, String(t)]), String(p.tip), "tip")}</div>
        ${p.people.length ? html`<ul class="lr-cv-sb-each" role="list">${p.people.map((n, i) => html`<li data-key="${n}">${avatar(n, { size: "sm", deco: true })}<span class="lr-label">${n}</span><span class="lr-cv-sb-amt lr-num" data-v="${s.each[i]}">${shown ? m(s.each[i]) : m(0)}</span></li>`)}</ul>` : ""}
        <form class="lr-cv-sb-add" data-add="person" novalidate><span class="lr-control" size="sm"><input name="who" placeholder="${p.people.length ? "Add someone" : "Who is eating?"}" aria-label="Name" autocomplete="off"></span>${ibtn("user-plus", "Add person", { type: "submit", size: "sm", variant: "solid" })}</form></div></div>`;
    },
    on: {
      "click [data-act=had]": (e, t, c) => { const i = +t.dataset.i; const it = c.p.items[i]; let who = csv(it.who); if (!who.length) who = [...c.p.people]; who = who.includes(t.dataset.v) ? who.filter((n) => n !== t.dataset.v) : [...who, t.dataset.v]; if (!who.length) { animate(t, "shake", { ms: 300 }); feel("warn"); announce("Somebody has to pay for it"); return; } c.set({ items: c.p.items.map((x, k) => (k === i ? { ...x, who: who.length === c.p.people.length ? "" : who.join(",") } : x)) }); c.refresh(); feel("select"); c.state.tell(); },
      "click [data-act=drop]": async (e, t, c) => { const i = +t.dataset.i; const it = c.p.items[i]; feel("drop"); await height(c.$(".lr-cv-sb-had"), () => { c.set({ items: c.p.items.filter((x) => x !== it) }); c.refresh(); }); (c.$$("[data-act=drop]")[i] || c.$("[name=what]"))?.focus({ preventScroll: true }); c.state.tell(); },
      "submit form": (e, t, c) => {
        e.preventDefault();
        if (t.dataset.add === "person") { const n = t.elements.who.value.replace(/[,;|]/g, " ").trim(); if (!n || c.p.people.includes(n)) { animate(t, "shake", { ms: 300 }); feel("error"); return; } t.reset(); c.set({ people: [...c.p.people, n] }); }
        else { const what = t.elements.what.value.trim(); const price = parseFloat(t.elements.price.value.replace(",", ".")); if (!what || !(price > 0)) { animate(t, "shake", { ms: 300 }); feel("error"); (what ? t.elements.price : t.elements.what).focus(); return; } t.reset(); c.set({ items: [...c.p.items, { what, price, who: "" }] }); t.elements.what.focus(); }
        c.refresh(); feel("success"); c.state.tell();
      },
      "input input": (e) => e.stopPropagation(), "change input": (e) => e.stopPropagation(),
      ...segments((c, k, v) => { c.set({ tip: +v }); c.refresh(); c.state.tell(); }),
    },
    setup: (c) => { c.state.tell = () => { const s = sums(c.p); c.emit("change", { total: s.total / s.k, shares: Object.fromEntries(c.p.people.map((n, i) => [n, s.each[i] / s.k])) }); }; },
  });
};
