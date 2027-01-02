/* Travel: getting there, staying there, and knowing if it is open. */
import { define, html, raw, attrs, list, oneOf } from "../core/element.js";
import { btn, ibtn, avatar, head, empty, media, icon } from "../kit/parts.js";
import { range, picker } from "../kit/controls.js";
import { roving, sortable, drag, clamp, match, rtl, announce } from "../core/input.js";
import { openPanel, closePanel, openModal, toast } from "../core/overlay.js";
import { animate, stagger, height, loop, every, onSize, still, unit, confetti } from "../core/motion.js";
import { feel } from "../core/feel.js";
import { num, money, date, time, isoDay, toDate, toneOf } from "../core/format.js";
import { addDays } from "../kit/dates.js";
import { calendar, calendarKeys } from "../kit/forms-dates.js";
import { city, draw, W as CW, H as CH } from "../kit/media-map.js";
import { minutes, span, lasts, wall, face, HERE, zoneOk, zoneName, zoned, unzoned, week, ranges, saveIcs, barcode, matrix, stubs, EDGE, when } from "../kit/travel.js";
import { SKIES, skyOf, hill, land, sunAt, phase, curve } from "../kit/travel-sky.js";

/* calendar and map looks belong to their own families */
const borrow = (...files) => files.forEach((f) => { const h = `${window.LR.base}components/${f}.css`; if (![...document.styleSheets].some((s) => s.href?.startsWith(h)) && !document.querySelector(`link[href^="${h}"]`)) window.LR.css(`components/${f}.css`); });
const on = (b) => String(Boolean(b));
const plural = (n, one, many = `${one}s`) => `${num(n)} ${n === 1 ? one : many}`;
const words = (s) => String(s).split(",").map((x) => x.trim()).filter(Boolean);
/* radio groups: arrows move and choose */
const radios = (c, box, pick) => { const r = roving(c.$(box), "[role=radio]", { current: "[aria-checked=true]", onMove: (el) => pick(el) }); c.state.sync = () => r.sync(); return r; };
const pair = (s) => { const [a, ...b] = String(s).split("|"); return { code: a.trim(), name: b.join("|").trim() }; };
/* calendar keys expect the calendar to live in a float; here it may not */
const monthIn = (c, sel, state, opts) => calendarKeys({ state, p: opts.limits, refresh: c.refresh, on: c.on, $: (q) => (q === ".lr-pop" ? c.$(sel) : c.$(sel).querySelector(q)), $$: (q) => [...c.$(sel).querySelectorAll(q)] }, opts);

export default () => {
  /* ── flight: the route line is drawn to scale, waiting included ─────── */
  const trip = (p) => {
    let clock = 0; const segs = []; const legs = p.legs.map((l, i) => {
      const out = minutes(l.depart); const inn = minutes(l.arrive); const d = span(l.lasts) || Math.max(0, (inn ?? 0) - (out ?? 0)); const prev = p.legs[i - 1];
      if (prev) { const w = (((out ?? 0) - (minutes(prev.arrive) ?? 0)) % 1440 + 1440) % 1440; segs.push({ wait: w, at: l.from }); clock += w; }
      segs.push({ fly: d }); clock += d; return { ...l, out, inn, d, wait: segs.at(-2)?.wait };
    });
    return { legs, segs, total: clock, a: legs[0], z: legs.at(-1), stops: legs.length - 1, plus: Math.floor((legs.at(-1)?.inn || 0) / 1440) };
  };
  define("flight", {
    host: "lr-surface",
    props: { legs: list("from", "to", "depart", "arrive", "lasts", "carrier", "number", "plane"), cities: list("code", "name"), date: "", fares: list("label", "price", "note"), price: 0, currency: "USD", value: "", tone: "" },
    render: (c) => {
      const p = c.p; if (!p.legs.length) return empty({ icon: "plane", tone: "sky", title: "No flight yet", text: "Add a leg and it takes off." });
      const t = trip(p); const city = (k) => p.cities.find((x) => x.code === k)?.name || ""; const fare = p.fares.find((f) => f.label === p.value); const cost = fare?.price || p.fares[0]?.price || p.price; const stops = t.segs.filter((s) => s.wait);
      const end = (time, code, plus) => html`<div class="lr-flight-end"><p class="lr-num">${face(time ?? 0)}${plus > 0 && html`<sup aria-label="${plus} day later">+${plus}</sup>`}</p><p class="lr-flight-city"><b>${code}</b> <span>${city(code)}</span></p></div>`;
      return html`<div class="lr-two lr-flight-two"><div><p class="lr-between lr-flight-top"><span class="lr-label">${[...new Set(t.legs.map((l) => l.carrier).filter(Boolean))].join(" and ")}</span>${p.date && html`<span class="lr-meta">${date(p.date, { weekday: "short", day: "numeric", month: "short" })}</span>`}</p>
      <div class="lr-flight-route">${end(t.a.out, t.a.from)}<div class="lr-flight-line" aria-hidden="true"><div class="lr-flight-segs">${t.segs.map((s) => html`<i style="flex-grow:${s.fly ?? s.wait}"${attrs({ "data-wait": s.wait != null })}></i>`)}<span class="lr-flight-plane">${icon("plane")}</span></div></div>${end(t.z.inn, t.z.to, t.plus)}</div>
      <button type="button" class="lr-flight-more" data-act="legs" aria-expanded="${on(c.state.open)}"><b>${lasts(t.total)}</b><span>${stops.length ? `${stops.map((s) => `${lasts(s.wait)} in ${city(s.at) || s.at}`).join(", ")}` : "Nonstop"}</span>${icon("chevron-down")}</button>
      <div class="lr-flight-legs">${c.state.open && html`<ol role="list">${t.legs.map((l) => html`${l.wait != null && html`<li class="lr-flight-wait">${lasts(l.wait)} to stretch in ${city(l.from) || l.from}</li>`}<li><p><b class="lr-tab">${wall(l.out ?? 0)}</b> ${city(l.from) || l.from}</p><p class="lr-meta">${[`${l.carrier} ${l.number}`.trim(), l.plane, lasts(l.d)].filter(Boolean).join(", ")}</p><p><b class="lr-tab">${wall(l.inn ?? 0)}</b> ${city(l.to) || l.to}</p></li>`)}</ol>`}</div></div>
      <div class="lr-flight-buy">${p.fares.length > 0 && html`<div class="lr-flight-fares" role="radiogroup" aria-label="Fare">${p.fares.map((f) => html`<button type="button" role="radio" class="lr-pick" aria-checked="${on(f.label === p.value)}" data-act="fare" data-v="${f.label}"><span class="lr-label">${f.label}</span><span class="lr-title">${money(f.price, p.currency)}</span><span class="lr-meta">${f.note}</span></button>`)}</div>`}
      ${(p.fares.length > 0 || p.price > 0) && html`<div class="lr-flight-foot">${btn({ label: c.state.taken ? "Selected" : `Select for ${money(cost, p.currency)}`, icon: c.state.taken ? "check" : "", tone: c.state.taken ? "mint" : p.tone || "accent", act: "select", cls: "lr-grow" })}</div>`}</div></div>`;
    },
    on: {
      "click [data-act=legs]": (e, t, c) => { c.state.open = !c.state.open; height(c.$(".lr-flight-legs"), () => c.refresh()); },
      "click [data-act=fare]": (e, t, c) => { c.state.taken = false; c.set({ value: t.dataset.v }); c.emit("change", { value: t.dataset.v }); },
      "click [data-act=select]": (e, t, c) => { const p = c.p; const f = p.fares.find((x) => x.label === p.value) || p.fares[0]; if (f && !p.value) c.set({ value: f.label }); c.state.taken = true; c.refresh(); feel("success"); const d = rtl(c.el) ? -1 : 1; const go = c.$(".lr-flight-segs").offsetWidth; animate(c.$(".lr-flight-plane"), [{ transform: "none" }, { transform: `translateX(${go * d}px)`, opacity: 1, offset: .5 }, { transform: `translateX(${go * d}px)`, opacity: 0, offset: .51 }, { transform: `translateX(${-d}rem)`, opacity: 0, offset: .52 }, { transform: "none", opacity: 1 }], { ms: 1500 }); c.emit("select", { fare: f?.label || "", price: +(f?.price || p.price) }); },
    },
    setup: (c) => { if (c.$(".lr-flight-fares")) return radios(c, ".lr-flight-fares", (el) => el.click()); },
    update: (c) => c.state.sync?.(),
  });

  /* ── boarding pass: a real IATA string in a real QR, and a stub you tear ─ */
  const bcbp = (p, a, z) => { const pad = (s, n) => String(s).toUpperCase().padEnd(n).slice(0, n); const [last, ...first] = p.name.trim().split(/\s+/).reverse(); const [, air = "", no = ""] = p.flight.replace(/\s/g, "").match(/^([A-Z\d]{2})(\d+)/i) || []; const d = toDate(p.date); const day = Math.ceil((d - new Date(d.getFullYear(), 0, 0)) / 864e5); const [, r = "", s = ""] = p.seat.match(/(\d+)([A-Z])/i) || []; return `M1${pad(`${last || ""}/${first.reverse().join(" ")}`, 20)}E${pad(p.ref, 7)}${pad(a.code, 3)}${pad(z.code, 3)}${pad(air, 3)}${pad(no.padStart(4, "0"), 5)}${String(day).padStart(3, "0")}Y${r.padStart(3, "0")}${s || " "}${pad("0001", 5)}100`; };
  const facts = (o) => html`<dl class="lr-facts">${o.filter(([, v]) => v).map(([k, v, big]) => html`<div${attrs({ "data-big": big })}><dt class="lr-meta">${k}</dt><dd class="${big ? "lr-num" : "lr-label"}">${v}</dd></div>`)}</dl>`;
  define("boarding-pass", {
    props: { name: "", from: "", to: "", flight: "", date: "", boards: "", departs: "", gate: "", seat: "", group: "", ref: "", tone: "sun", boarded: false },
    reflect: ["boarded"],
    render: (c) => {
      const p = c.p; const a = pair(p.from); const z = pair(p.to); const place = (x, side) => html`<div><p class="lr-display">${x.code || "···"}</p><p class="lr-sub">${x.name || side}</p></div>`; const t = (x) => (minutes(x) == null ? x : face(minutes(x)));
      return html`<div class="lr-stubs"><article class="lr-stub lr-pass-main" tone="${p.tone}" fill="solid" aria-label="Boarding pass${p.flight && `, ${p.flight}`}">${EDGE}
        <p class="lr-between lr-pass-top"><span class="lr-label">${p.name || "Unnamed traveller"}</span><span class="lr-meta lr-tab">${[p.flight, p.date && date(p.date, { day: "numeric", month: "short" })].filter(Boolean).join(", ")}</span></p>
        <div class="lr-pass-route">${place(a, "From")}<span class="lr-pass-plane" aria-label="to" role="img">${icon("plane")}</span>${place(z, "To")}</div>
        ${facts([["Gate", p.gate || "TBC", 1], ["Seat", p.seat || "TBC", 1], ["Boards", t(p.boards), 1], ["Departs", t(p.departs)], ["Group", p.group], ["Booking", p.ref]])}</article>
        <aside class="lr-stub lr-pass-stub" aria-label="Stub">${EDGE}${matrix(bcbp(p, a, z), `Boarding code${p.seat && ` for seat ${p.seat}`}`)}<p class="lr-pass-did" role="status">${p.boarded && html`<b>Boarded.</b> Mind the gap.`}</p>${!p.boarded && btn({ label: "Tear to board", size: "sm", act: "tear" })}</aside></div>`;
    },
    on: { "click [data-act=tear]": (e, t, c) => c.state.tear() },
    setup: (c) => {
      const stub = c.$(".lr-pass-stub"); const cut = stubs(c);
      c.state.tear = (from = "none") => { if (c.p.boarded) return; feel("drop"); c.set({ boarded: true }); queueMicrotask(() => animate(stub, [{ transform: from, translate: "0 0", rotate: "0deg" }, { transform: "none" }], { bounce: .35, ms: 620 })); c.emit("board", { seat: c.p.seat }); };
      const stop = drag(stub, { start: (e) => !c.p.boarded && !e.target.closest("button"), move: ({ dx, dy }) => { const pull = Math.hypot(dx, dy); const limit = 90 * unit(); stub.style.transform = `translate(${dx * .45}px,${dy * .45}px) rotate(${clamp(dx / 14, -9, 9)}deg)`; if (pull > limit && !c.state.half) { c.state.half = true; feel("heavy"); } }, end: ({ dx, dy }) => { const was = stub.style.transform; stub.style.transform = ""; c.state.half = false; if (Math.hypot(dx, dy) > 90 * unit()) c.state.tear(was); else animate(stub, [{ transform: was }, { transform: "none" }], { bounce: .5 }); } }, { threshold: 4 });
      return () => { stop(); cut(); };
    },
  });

  /* ── ticket: a poster that leans towards you ─────────────────────────── */
  define("ticket", {
    props: { title: "", em: "", venue: "", start: "", doors: "", place: "", seat: "", code: "", image: "", art: "", tone: "pink", href: "" },
    render: (c) => {
      const p = c.p; const d = p.start && when(p.start); const t = p.title || "Admit one"; const i = p.em ? t.indexOf(p.em) : -1;
      return html`<div class="lr-tick-tilt"><div class="lr-stubs"><article class="lr-stub lr-tick-main" tone="${p.tone}" fill="solid" aria-label="Ticket, ${t}">${EDGE}
        <div class="lr-tick-art">${media(p.image, "", { seed: p.art || t, kind: p.art, tone: p.tone, ar: "auto" })}</div>
        <div class="lr-tick-copy">${d && html`<p class="lr-label">${date(d, { weekday: "long", day: "numeric", month: "long" })}</p>`}<h3 class="lr-display">${i < 0 ? t : html`${t.slice(0, i)}<em>${p.em}</em>${t.slice(i + p.em.length)}`}</h3>${p.venue && html`<p>${p.venue}</p>`}${facts([["Starts", d && face(d.getHours() * 60 + d.getMinutes()), 1], ["Doors", p.doors && wall(minutes(p.doors) ?? 0)], ["Where", p.place], ["Seat", p.seat]])}</div></article>
        <aside class="lr-stub lr-tick-stub" aria-label="Entry code">${EDGE}${barcode(p.code || "ADMIT ONE", `Barcode ${p.code}`)}<p class="lr-mono">${p.code || "ADMIT ONE"}</p></aside></div></div>`;
    },
    on: {
      pointermove: (e, t, c) => { if (e.pointerType === "touch" || still()) return; const r = c.el.getBoundingClientRect(); const s = c.$(".lr-tick-tilt").style; s.setProperty("--rx", `${(.5 - (e.clientY - r.top) / r.height) * 9}deg`); s.setProperty("--ry", `${((e.clientX - r.left) / r.width - .5) * 11}deg`); },
      pointerleave: (e, t, c) => { if (e.target === c.el) { const s = c.$(".lr-tick-tilt").style; s.setProperty("--rx", "0deg"); s.setProperty("--ry", "0deg"); } },
    },
    setup: (c) => stubs(c),
  });

  /* ── seats: one letter per seat, a dot for the aisle ─────────────────── */
  const cabin = (p) => {
    const rows = []; for (const part of p.map.split(";")) { const [, r, n] = part.trim().match(/^([^*]*?)\s*(?:\*\s*(\d+))?$/) || []; if (r !== undefined && part.trim()) for (let i = 0; i < +(n || 1); i++) rows.push([...r.replace(/\s/g, ".")]); }
    const wide = Math.max(0, ...rows.map((r) => r.length)); const names = []; let k = 0; const gap = Array.from({ length: wide }, (_, i) => rows.length && rows.every((r) => r[i] === undefined || r[i] === ".")); for (let i = 0; i < wide; i++) names[i] = gap[i] ? "" : p.letters[k++] || String(k);
    return { rows, names, wide };
  };
  define("seats", {
    host: "lr-surface",
    props: { title: "", map: "", classes: list("key", "label", "price", "tone"), taken: "", value: "", max: 4, start: 1, letters: "ABCDEFGHJKLMNOPQRSTUVWXYZ", kind: oneOf("plane", "cinema", "stage"), currency: "USD", action: "Confirm" },
    render: (c) => {
      const p = c.p; const m = cabin(p); if (!m.rows.length) return empty({ icon: "armchair", tone: "plum", title: "No seats to show", text: "Standing room only, for now." });
      const taken = new Set(words(p.taken)); const mine = words(p.value); const cls = (k) => p.classes.find((x) => x.key === k) || { label: "Seat", price: 0, tone: "sky" }; const aisle = m.names.indexOf(""); const z = c.state.zoom || 1;
      const keys = [...new Set(m.rows.flat().filter((k) => k !== "."))]; c.state.of = (id) => { const r = parseInt(id, 10) - p.start; return m.rows[r]?.[m.names.indexOf(id.replace(/^\d+/, ""))]; }; const sum = mine.reduce((s, id) => s + +(cls(c.state.of(id)).price || 0), 0);
      const mid = (m.wide - 1) / 2;
      return html`<div class="lr-two lr-seats-two" data-kind="${p.kind}"><div class="lr-seats-stage"><div class="lr-seats-view" data-kind="${p.kind}" tabindex="-1" style="--cols:${m.wide};--rows:${m.rows.length};--z:${z}"><div class="lr-seats-hull">${p.kind !== "plane" && html`<p class="lr-seats-front" aria-hidden="true"><span>${p.kind === "cinema" ? "Screen" : "Stage"}</span></p>`}<div class="lr-seats-grid" role="grid" aria-label="${p.title || "Seat map"}" aria-multiselectable="true">${m.rows.map((r, ri) => html`<div role="row" class="lr-seats-row" aria-label="Row ${p.start + ri}">${aisle < 0 && html`<span class="lr-seats-no" aria-hidden="true">${p.start + ri}</span>`}${Array.from({ length: m.wide }, (_, i) => { const k = r[i] ?? "."; const bow = p.kind === "plane" ? null : `--bow:${(((i - mid) / (mid || 1)) ** 2).toFixed(3)}`; if (k === ".") return html`<span class="lr-seats-gap" aria-hidden="true"${attrs({ style: bow })}>${i === aisle && p.start + ri}</span>`; const id = `${p.start + ri}${m.names[i]}`; const q = cls(k); const t = taken.has(id); const s = mine.includes(id); return html`<span role="gridcell" aria-selected="${on(s)}"${attrs({ style: bow })}><button type="button" class="lr-seat" tone="${q.tone || "sky"}" data-id="${id}" data-feel="none" aria-pressed="${on(s)}"${attrs({ "aria-disabled": t && "true" })} tabindex="-1" aria-label="${id}, ${q.label}, ${t ? "taken" : +q.price ? money(q.price, p.currency) : "free"}">${s && m.names[i]}</button></span>`; })}</div>`)}</div></div></div></div>
      <div class="lr-seats-side"><div class="lr-between lr-seats-top"><h3 class="lr-title">${p.title}</h3><div class="lr-seats-zoom">${ibtn("zoom-out", "Zoom out", { act: "out", size: "sm", disabled: z <= 1 })}${ibtn("zoom-in", "Zoom in", { act: "in", size: "sm", disabled: z >= 2.2 })}</div></div><ul class="lr-seats-key" role="list">${keys.map((k) => html`<li><i class="lr-seat" tone="${cls(k).tone || "sky"}"></i><span>${cls(k).label}</span>${+cls(k).price > 0 && html`<b class="lr-tab">${money(cls(k).price, p.currency)}</b>`}</li>`)}${taken.size > 0 && html`<li><i class="lr-seat" aria-disabled="true"></i><span>Taken</span></li>`}</ul>
      <div class="lr-seats-sum"><p aria-live="polite"><span class="lr-num">${mine.length ? mine.join(", ") : "Pick a seat"}</span><span class="lr-sub">${mine.length ? plural(mine.length, "seat") + (mine.length < p.max ? `, room for ${p.max - mine.length} more` : ", that is everyone") : `Up to ${p.max}`}</span></p>${btn({ label: sum ? `${p.action} ${money(sum, p.currency)}` : p.action, tone: "accent", act: "ok", disabled: !mine.length, cls: "lr-grow" })}</div></div></div>`;
    },
    on: {
      "click button.lr-seat": (e, t, c) => { const id = t.dataset.id; if (t.getAttribute("aria-disabled") === "true") { feel("error"); animate(t, "shake", { ms: 260 }); return; } let v = words(c.p.value); const has = v.includes(id); if (has) v = v.filter((x) => x !== id); else v = [...v, id].slice(-Math.max(1, c.p.max)); feel(has ? "tick" : "select"); c.state.at = id; c.set({ value: v.join(",") }); if (!has) animate(t, "bump", { ms: 260 }); c.emit("change", { value: v }); },
      "click [data-act=ok]": (e, t, c) => { feel("success"); c.emit("confirm", { seats: words(c.p.value) }); },
      "click [data-act=in]": (e, t, c) => c.state.scale(1.4), "click [data-act=out]": (e, t, c) => c.state.scale(1 / 1.4),
      focusin: (e, t, c) => { const s = e.target.closest("button.lr-seat"); if (s && s !== c.state.stop) { c.state.at = s.dataset.id; c.state.tab(); } },
      keydown: (e, t, c) => {
        const s = e.target.closest("button.lr-seat"); const d = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key]; if (!s || !(d || e.key === "Home" || e.key === "End")) return; e.preventDefault();
        const all = c.$$("button.lr-seat"); let best = null; if (!d) { const row = [...s.closest("[role=row]").querySelectorAll("button")]; best = e.key === "Home" ? row[0] : row.at(-1); } else { const a = s.getBoundingClientRect(); let cost = Infinity; for (const x of all) { if (x === s) continue; const b = x.getBoundingClientRect(); const dx = b.left - a.left; const dy = b.top - a.top; const ahead = dx * d[0] + dy * d[1]; if (ahead < a.width * .4) continue; const k = ahead + Math.abs(d[0] ? dy : dx) * 3; if (k < cost) { cost = k; best = x; } } }
        if (best) { best.focus({ preventScroll: true }); best.scrollIntoView({ block: "nearest", inline: "nearest" }); feel("tick"); }
      },
    },
    setup: (c) => {
      c.state.tab = () => { const s = c.$(`[data-id="${c.state.at || words(c.p.value)[0] || ""}"]`) || c.$("button.lr-seat:not([aria-disabled])") || c.$("button.lr-seat"); if (c.state.stop && c.state.stop !== s) c.state.stop.tabIndex = -1; if (s) s.tabIndex = 0; c.state.stop = s; }; c.state.tab(); const view = c.$(".lr-seats-view"); if (view && c.p.kind !== "plane") view.scrollLeft = ((view.scrollWidth - view.clientWidth) / 2) * (rtl(view) ? -1 : 1);
      c.state.scale = (k) => { const v = c.$(".lr-seats-view"); const fx = (v.scrollLeft + v.clientWidth / 2) / v.scrollWidth; const fy = (v.scrollTop + v.clientHeight / 2) / v.scrollHeight; c.state.zoom = clamp(+((c.state.zoom || 1) * k).toFixed(2), 1, 2.74); c.refresh(); v.scrollLeft = fx * v.scrollWidth - v.clientWidth / 2; v.scrollTop = fy * v.scrollHeight - v.clientHeight / 2; };
    },
    update: (c) => c.state.tab(),
  });

  /* ── stay ────────────────────────────────────────────────────────────── */
  const HAS = [[/wi-?fi|internet/i, "wifi"], [/kitchen|cook/i, "utensils"], [/pool|beach|lake|sea/i, "waves"], [/park/i, "parking-circle"], [/wash|laundry/i, "washing-machine"], [/air|fan/i, "fan"], [/fire|heat|sauna/i, "flame"], [/desk|work/i, "laptop"], [/pet|dog|cat/i, "paw-print"], [/breakfast/i, "croissant"], [/tv/i, "tv"], [/bath|tub|shower/i, "bath"], [/garden|tree/i, "trees"], [/view|mountain/i, "mountain"], [/gym/i, "dumbbell"], [/charg/i, "plug-zap"], [/bed|sleep/i, "bed-double"], [/coffee/i, "coffee"]];
  define("stay", {
    host: "lr-surface",
    props: { name: "", place: "", price: 0, currency: "USD", nights: 3, fee: 0, rating: 0, reviews: 0, text: "", has: "", images: list("src", "alt"), art: "", saved: false, action: "Reserve" },
    reflect: ["saved"],
    render: (c) => {
      const p = c.p; if (!p.name) return empty({ icon: "bed-double", tone: "teal", title: "Nowhere to sleep yet", text: "Give this place a name." });
      const shots = p.images.length ? p.images : [p.art || "hills", "product", "city", "flower"].map((k, i) => ({ kind: k, seed: `${p.name}${i}` })); const pic = (s, i) => media(s.src, s.alt || `${p.name}, picture ${i + 1}`, { seed: s.seed, kind: s.kind, ar: "4/3" });
      const bill = html`<div class="lr-stay-bill"><div class="lr-between"><span>${money(p.price, p.currency)} × <b class="lr-tab" aria-live="polite">${plural(p.nights, "night")}</b></span><span class="lr-stay-step">${ibtn("minus", "One night fewer", { act: "less", size: "sm", variant: "solid", disabled: p.nights <= 1 })}${ibtn("plus", "One night more", { act: "more", size: "sm", variant: "solid" })}</span></div>${p.fee > 0 && html`<div class="lr-between"><span>Cleaning</span><span class="lr-tab">${money(p.fee, p.currency)}</span></div>`}<div class="lr-between lr-stay-total"><span class="lr-label">Total</span><span class="lr-num">${money(p.price * p.nights + p.fee, p.currency)}</span></div>${btn({ label: p.action, tone: "accent", act: "reserve", cls: "lr-grow" })}</div>`;
      const has = words(p.has).length > 0 && html`<ul class="lr-stay-has" role="list">${words(p.has).map((h) => html`<li>${icon(HAS.find(([re]) => re.test(h))?.[1] || "check")}<span>${h}</span></li>`)}</ul>`; const i = c.state.i || 0;
      return html`<div class="lr-two lr-stay-two"><div class="lr-stay-pics"><div class="lr-stay-strip" tabindex="0" role="group" aria-roledescription="carousel" aria-label="Pictures of ${p.name}">${shots.map((s, n) => html`<div>${pic(s, n)}</div>`)}</div>${btn({ icon: "heart", aria: p.saved ? "Saved" : "Save", act: "save", size: "sm", pressed: p.saved, tone: p.saved ? "pink" : "", cls: "lr-stay-save" })}${shots.length > 1 && html`<div class="lr-stay-nav">${ibtn("chevron-left", "Previous picture", { act: "back", size: "sm", variant: "solid", disabled: i <= 0 })}${ibtn("chevron-right", "Next picture", { act: "next", size: "sm", variant: "solid", disabled: i >= shots.length - 1 })}</div>`}</div>
      <div class="lr-stay-copy"><div class="lr-between lr-stay-name"><div><h3 class="lr-title">${p.name}</h3><p class="lr-sub">${p.place}</p></div>${p.rating > 0 && html`<p class="lr-stay-rate" role="img" aria-label="${p.rating} out of 5${p.reviews ? `, ${p.reviews} reviews` : ""}">${icon("star", { fill: true })}<b>${num(p.rating)}</b></p>`}</div>
        <div class="lr-stay-more">${p.text && html`<p>${p.text}</p>`}${has}</div><div class="lr-stay-full">${bill}</div>
        <div class="lr-between lr-stay-foot"><p><b class="lr-title">${money(p.price, p.currency)}</b> <span class="lr-sub">a night</span></p>${btn({ label: "Look inside", act: "open", popup: "dialog", trail: "arrow-right" })}</div></div></div>
      <dialog class="lr-stay-sheet" aria-label="${p.name}">${c.state.open && html`<div class="lr-stay-wall">${shots.slice(0, 4).map(pic)}</div>${head({ title: p.name, size: "lg", level: 2, sub: [p.place, p.reviews && plural(p.reviews, "review")].filter(Boolean).join(", "), trail: ibtn("x", "Close", { act: "close" }) })}${p.text && html`<p>${p.text}</p>`}${has}${bill}`}</dialog>`;
    },
    on: {
      "click [data-act=save]": (e, t, c) => { c.set({ saved: !c.p.saved }); animate(t, "bump", { ms: 300 }); c.emit("save", { saved: c.p.saved }); },
      "click [data-act=back]": (e, t, c) => c.state.turn(-1), "click [data-act=next]": (e, t, c) => c.state.turn(1),
      "click [data-act=less]": (e, t, c) => { c.set({ nights: c.p.nights - 1 }); c.emit("change", { nights: c.p.nights }); }, "click [data-act=more]": (e, t, c) => { c.set({ nights: c.p.nights + 1 }); c.emit("change", { nights: c.p.nights }); },
      "click [data-act=open]": (e, t, c) => { c.state.open = true; c.refresh(); openModal(c.$("dialog"), { onClose: () => { c.state.open = false; c.refresh(); } }); },
      "click [data-act=close]": (e, t, c) => c.$("dialog").__close?.(),
      "click [data-act=reserve]": (e, t, c) => { feel("success"); c.emit("reserve", { nights: c.p.nights, total: c.p.price * c.p.nights + c.p.fee }); c.$("dialog").__close?.(); },
      "scroll .lr-stay-strip": (e, t, c) => { const i = Math.round(Math.abs(t.scrollLeft) / t.clientWidth); if (i !== (c.state.i || 0)) { c.state.i = i; c.refresh(); } },
    },
    setup: (c) => { c.state.turn = (d) => { const s = c.$(".lr-stay-strip"); s.scrollBy({ left: d * s.clientWidth * (rtl(s) ? -1 : 1), behavior: still() ? "auto" : "smooth" }); }; },
  });

  /* ── itinerary: move one thing and the day re-times itself ───────────── */
  const WAYS = { walk: "footprints", train: "train-front", metro: "tram-front", tram: "tram-front", bus: "bus", taxi: "car", car: "car", bike: "bike", ferry: "ship", boat: "ship", plane: "plane", fly: "plane" };
  const plan = (c) => { const days = new Map(); c.p.items.forEach((x, i) => { const k = x.day || "1"; if (!days.has(k)) days.set(k, []); days.get(k).push({ ...x, id: `s${i}` }); }); return [...days].map(([k, stops]) => ({ k, stops })); };
  const timed = (stops, start) => { let t = start; return stops.map((s, i) => { const way = span(String(s.by).replace(/^\D+/, "")); if (i) t += way; const at = t; t += span(s.lasts) || 60; return { ...s, at, end: t, way }; }); };
  define("itinerary", {
    host: "lr-surface",
    props: { title: "", items: list("day", "title", "lasts", "note", "icon", "by"), from: "", starts: "09:00", value: 0 },
    render: (c) => {
      const p = c.p; const days = c.state.days ||= plan(c); const t0 = minutes(p.starts) ?? 540; if (!days.length) return html`${head({ title: p.title })}${empty({ icon: "map", tone: "teal", title: "Nothing planned", text: "Which is also a plan." })}`;
      const name = (d, i) => (p.from ? { n: date(addDays(p.from, i), { day: "numeric" }), w: date(addDays(p.from, i), { weekday: "short" }), full: date(addDays(p.from, i), { weekday: "long", day: "numeric", month: "long" }) } : { n: i + 1, w: "Day", full: `Day ${i + 1}` }); const on0 = clamp(p.value, 0, days.length - 1);
      return html`${head({ title: p.title })}<div class="lr-trip-tabs lr-scroll" role="tablist" aria-label="Days">${days.map((d, i) => { const n = name(d, i); return html`<button type="button" role="tab" id="${c.id(`t${i}`)}" aria-controls="${c.id(`p${i}`)}" aria-selected="${on(i === on0)}" aria-label="${n.full}" data-i="${i}" tabindex="${i === on0 ? 0 : -1}" data-feel="select"><span class="lr-meta">${n.w}</span><span class="lr-num">${n.n}</span></button>`; })}</div>
      <div class="lr-trip-days">${days.map((d, i) => { const n = name(d, i); const stops = timed(d.stops, t0); return html`<section role="tabpanel" id="${c.id(`p${i}`)}" aria-label="${n.full}" data-key="d${d.k}"${attrs({ "data-on": i === on0 })}><h4 class="lr-trip-day"><span class="lr-num">${n.n}</span> ${n.w}</h4><ol role="list" class="lr-trip-list" >${stops.map((s) => html`<li class="lr-halt" data-key="${s.id}" data-id="${s.id}">${s.by && html`<p class="lr-halt-by">${icon(WAYS[s.by.trim().split(/\s/)[0].toLowerCase()] || "route")}<span>${lasts(s.way)} by ${s.by.replace(/[\d.]+.*/, "").trim().replace(/^walk$/, "foot")}</span></p>`}<div class="lr-halt-body"><span class="lr-tile" size="sm" tone="${toneOf(s.icon || s.title)}" aria-hidden="true">${icon(s.icon || "map-pin")}</span><div class="lr-halt-text"><p class="lr-meta lr-tab">${wall(s.at)} to ${wall(s.end)}</p><p class="lr-label">${s.title}</p>${s.note && html`<p class="lr-sub">${s.note}</p>`}</div>${ibtn("grip-vertical", `Move ${s.title}`, { size: "sm", cls: "lr-halt-grip", feel: "none" })}</div></li>`)}</ol>${stops.length > 0 && html`<p class="lr-trip-end lr-sub">Done by <b>${wall(stops.at(-1).end)}</b></p>`}</section>`; })}</div>`;
    },
    on: { "click [role=tab]": (e, t, c) => { const i = +t.dataset.i; const d = i - c.p.value; if (!d) return; c.set({ value: i }); c.refresh(); stagger(c.$$("[data-on] .lr-halt"), "rise", { step: 40 }); c.emit("change", { value: i }); } },
    setup: (c) => {
      const stop = roving(c.$(".lr-trip-tabs") || c.el, "[role=tab]", { current: "[aria-selected=true]", axis: "x", onMove: (el) => el.click() });
      const offs = c.$$(".lr-trip-list").map((box) => sortable(box, ".lr-halt", { handle: ".lr-halt-grip", group: c.id("g"), onDrop: () => { const all = new Map(c.state.days.flatMap((d) => d.stops).map((s) => [s.id, s])); c.$$(".lr-trip-list").forEach((l, i) => { c.state.days[i].stops = [...l.querySelectorAll(".lr-halt")].map((x) => all.get(x.dataset.id)); }); c.refresh(); announce("Times updated"); c.emit("reorder", { days: c.state.days.map((d) => d.stops.map((s) => s.title)) }); } }));
      return () => { stop(); offs.forEach((f) => f()); };
    },
    update: (c, ch) => { if (ch.has("items")) { c.state.days = null; c.refresh(); } },
  });

  /* ── trip search ─────────────────────────────────────────────────────── */
  const MODES = { flights: { icon: "plane", a: "From", b: "To", go: "Find flights", who: "traveller" }, stays: { icon: "bed-double", b: "Where", go: "Find a bed", who: "guest" }, cars: { icon: "car", b: "Pick up", go: "Find a car", who: "" } };
  define("trip-search", {
    host: "lr-surface",
    props: { mode: oneOf("flights", "stays", "cars"), modes: "flights,stays,cars", from: "", to: "", start: "", end: "", adults: 1, kids: 0, max: 9, places: list("code", "name", "note") },
    render: (c) => {
      const p = c.p; const s = c.state; const m = MODES[p.mode]; const day = (d) => date(d, { weekday: "short", day: "numeric", month: "short" }); const n = p.adults + p.kids;
      const where = (k, label) => html`<div class="lr-find-seg" data-k="${k}"${attrs({ "data-invalid": s.bad === k && "" })}><label class="lr-meta" for="${c.id(k)}">${label}</label><input id="${c.id(k)}" class="lr-title" type="text" role="combobox" autocomplete="off" aria-autocomplete="list" aria-expanded="false" aria-controls="${c.id("list")}" placeholder="Anywhere" value="${p[k]}"${attrs({ "aria-invalid": s.bad === k && "true" })}></div>`;
      const step = (k, label, sub, lo) => html`<div class="lr-row"><span class="lr-row-text"><span class="lr-label">${label}</span><span class="lr-meta">${sub}</span></span><span class="lr-row-trail">${ibtn("minus", `Fewer ${label.toLowerCase()}`, { act: "less", size: "sm", variant: "solid", i: k, disabled: p[k] <= lo })}<b class="lr-find-n lr-tab" aria-live="polite">${p[k]}</b>${ibtn("plus", `More ${label.toLowerCase()}`, { act: "more", size: "sm", variant: "solid", i: k, disabled: n >= p.max })}</span></div>`;
      const q = s.field ? c.$(`#${c.id(s.field)}`)?.value || "" : ""; const typed = s.typing ? q : ""; const hits = p.places.map((x) => ({ x, k: Math.max(match(typed, x.name), match(typed, x.code), match(typed, x.note) * .5) })).filter((h) => h.k > 0).sort((a, b) => b.k - a.k).slice(0, 8).map((h) => h.x);
      return html`${words(p.modes).length > 1 && html`<div class="lr-find-modes" role="radiogroup" aria-label="What are you looking for">${words(p.modes).filter((k) => MODES[k]).map((k) => html`<button type="button" role="radio" class="lr-chip" aria-checked="${on(k === p.mode)}" data-mode="${k}" data-feel="select">${icon(MODES[k].icon)}<span>${k[0].toUpperCase() + k.slice(1)}</span></button>`)}</div>`}
      <form class="lr-find" data-mode="${p.mode}" novalidate>${m.a && where("from", m.a)}${m.a && html`<div class="lr-find-swap">${ibtn("arrow-left-right", "Swap from and to", { act: "swap", variant: "solid" })}</div>`}${where("to", m.b)}
        <button type="button" class="lr-find-seg" data-k="dates" aria-haspopup="dialog" aria-expanded="false"><span class="lr-meta">${p.mode === "stays" ? "Nights" : "When"}</span><span class="lr-title">${p.start ? html`${day(p.start)}${p.end && html` <em>to</em> ${day(p.end)}`}` : "Any day"}</span></button>
        ${m.who && html`<button type="button" class="lr-find-seg" data-k="who" aria-haspopup="dialog" aria-expanded="false"><span class="lr-meta">Who</span><span class="lr-title">${plural(n, m.who)}</span></button>`}
        ${btn({ label: m.go, icon: "search", tone: "accent", size: "lg", type: "submit", cls: "lr-find-go" })}</form>
      <div class="lr-find-list" id="${c.id("list")}" role="listbox" aria-label="Places">${hits.map((x) => html`<div class="lr-option" role="option" data-name="${x.name}" data-key="${x.code}${x.name}"><span><span class="lr-label">${x.name}</span><br><span class="lr-meta">${x.note}</span></span><span class="lr-mono">${x.code}</span></div>`)}${!hits.length && html`<p class="lr-sub lr-find-none">${typed ? `We do not know ${typed}. Go anyway.` : "Type a place."}</p>`}</div>
      <div class="lr-find-cal" role="dialog" aria-label="Dates">${s.cal && calendar({ cursor: s.cursor, page: s.page, view: s.view, from: p.start, to: p.end, min: isoDay(new Date()), months: s.cal })}</div>
      <div class="lr-find-who" role="dialog" aria-label="Who is going">${step("adults", "Adults", "13 and up", 1)}${step("kids", "Children", "Under 13", 0)}</div>`;
    },
    on: {
      "click [data-mode]": (e, t, c) => { if (t.matches("form")) return; c.state.bad = ""; c.set({ mode: t.dataset.mode }); c.refresh(); stagger(c.$$(".lr-find > *"), "fade", { step: 30 }); c.emit("change", { mode: c.p.mode }); },
      "click [data-act=swap]": (e, t, c) => { c.state.turn = (c.state.turn || 0) + 180; t.querySelector("svg").style.rotate = `${c.state.turn}deg`; const a = c.$(`#${c.id("from")}`); const b = c.$(`#${c.id("to")}`); const [x, y] = [a.value, b.value]; c.set({ from: y, to: x }); a.value = y; b.value = x; feel("toggle"); [a, b].forEach((n, i) => animate(n, [{ opacity: 0, transform: `translateX(${i ? -1 : 1}rem)` }, { opacity: 1, transform: "none" }])); },
      "click .lr-find-seg": (e, t, c) => { const k = t.dataset.k; if (k === "who") openPanel(c.$(".lr-find-who"), t); else if (k === "dates") { c.state.cal = innerWidth > 760 * unit() && innerHeight > 420 * unit() ? 2 : 1; c.state.cursor = c.p.start || isoDay(new Date()); c.state.page = c.state.cursor; c.state.view = "days"; c.refresh(); openPanel(c.$(".lr-find-cal"), t, { focus: "none" }); c.$(`.lr-find-cal [data-day="${c.state.cursor}"]`)?.focus(); } else if (e.target !== c.$(`#${c.id(k)}`)) c.$(`#${c.id(k)}`).focus(); },
      "focusin input": (e, t, c) => c.state.suggest(t), "click input": (e, t, c) => c.state.suggest(t),
      "input input": (e, t, c) => { c.state.typing = true; c.state.bad = ""; c.p[c.state.field] = t.value; c.state.suggest(t); c.refresh(); c.state.pick.active(c.$("[role=option]")); },
      "click [data-act=more]": (e, t, c) => c.state.count(t.dataset.i, 1), "click [data-act=less]": (e, t, c) => c.state.count(t.dataset.i, -1),
      submit: (e, t, c) => { e.preventDefault(); const p = c.p; const miss = ["from", "to"].find((k) => c.$(`#${c.id(k)}`) && !p[k].trim()); if (miss) { c.state.bad = miss; c.refresh(); feel("error"); animate(c.$(`[data-k=${miss}]`), "shake", { ms: 320 }); c.$(`#${c.id(miss)}`).focus(); return; } feel("success"); c.emit("search", { mode: p.mode, from: p.from, to: p.to, start: p.start, end: p.end, adults: p.adults, children: p.kids }); },
    },
    setup: (c) => {
      borrow("forms"); const s = c.state; const listBox = c.$(".lr-find-list");
      s.count = (k, d) => { c.set({ [k]: c.p[k] + d }); c.emit("change", { adults: c.p.adults, children: c.p.kids }); };
      const choose = (o) => { const inp = c.$(`#${c.id(s.field)}`); inp.value = o.dataset.name; c.set({ [s.field]: o.dataset.name }); s.typing = false; closePanel(listBox); feel("select"); if (s.field === "from" && !c.p.to) c.$(`#${c.id("to")}`).focus(); };
      s.suggest = (t) => { const k = t.closest("[data-k]").dataset.k; if (s.field !== k) { s.typing = false; closePanel(listBox); s.pick?.stop(); s.field = k; s.pick = picker(t, listBox, { pick: choose, close: () => closePanel(listBox) }); c.refresh(); } if (c.p.places.length) openPanel(listBox, t.closest(".lr-find-seg"), { focus: "none", manual: true, match: true, quiet: true, onClose: () => t.setAttribute("aria-expanded", "false") }); t.setAttribute("aria-expanded", "true"); };
      c.on(c.el, "focusout", (e) => { if (e.target.matches("input") && !listBox.contains(e.relatedTarget)) setTimeout(() => { if (!c.el.querySelector(".lr-find-seg input:focus")) closePanel(listBox); }, 120); });
      c.on(listBox, "pointerdown", (e) => e.preventDefault()); c.on(c.el, "keydown", (e) => { if (e.key === "Escape") closePanel(listBox); });
      monthIn(c, ".lr-find-cal", s, { limits: { min: "today" }, months: () => s.cal, pick: (d) => { const p = c.p; if (!p.start || p.end || d < p.start) c.set({ start: d, end: "" }); else { c.set({ end: d }); setTimeout(() => closePanel(c.$(".lr-find-cal")), 180); c.emit("change", { start: p.start, end: d }); } c.refresh(); c.$(`.lr-find-cal [data-day="${d}"]`)?.focus(); } });
      if (c.$(".lr-find-modes")) return roving(c.$(".lr-find-modes"), "[role=radio]", { current: "[aria-checked=true]", onMove: (el) => el.click() });
    },
  });

  /* ── ride ────────────────────────────────────────────────────────────── */
  const SEC = { arriving: (c) => c.p.eta * 60, riding: (c) => (c.state.miles * 2) / 7 };
  define("ride", {
    host: "lr-surface",
    props: { from: "", to: "", options: list("name", "mins", "price", "seats", "icon"), driver: "", car: "", plate: "", rating: 0, eta: 4, pace: 1, value: "", status: oneOf("choose", "finding", "arriving", "riding", "done"), currency: "USD", seed: "" },
    render: (c) => {
      const p = c.p; const s = c.state; const place = `${p.seed}${p.from}${p.to}`; const key = place + Boolean(s.flat);
      if (s.key !== key) { s.key = key; const m = s.city = city(place || "ride"); const [y0, y1, y2] = s.flat ? [.55, .47, .46] : [.68, .3, .34]; const a = m.corner(CW * .3, CH * y0); const b = m.corner(CW * .72, CH * y1); const d = m.corner(CW * .14, CH * y2); s.trip = m.walk(a, b); s.miles = s.trip.length; s.path = { arriving: m.walk(d, a).ids, riding: s.trip.ids }; }
      const pick = p.options.find((o) => o.name === p.value) || p.options[0]; const left = s.left ?? p.eta * 60; const short = left < 60; const first = p.driver.split(" ")[0] || "Your driver";
      const big = (n, unitName) => html`<p class="lr-ride-eta"><span class="lr-num" size="xl">${n}</span><span class="lr-title"><em>${unitName}</em></span></p>`; const count = (what) => html`<div role="timer" aria-label="${what}, ${short ? `${Math.ceil(left)} seconds` : `${Math.ceil(left / 60)} minutes`}">${big(short ? Math.ceil(left) : Math.ceil(left / 60), `${short ? "sec" : "min"} ${what}`)}</div>`;
      const who = html`<div class="lr-row lr-ride-driver">${avatar(p.driver || "?", { size: "lg", deco: true })}<span class="lr-row-text"><span class="lr-label">${p.driver || "Your driver"}</span><span class="lr-meta">${[p.car, p.rating && `${num(p.rating)} stars`].filter(Boolean).join(", ")}</span></span>${p.plate && html`<span class="lr-row-trail lr-ride-plate lr-mono">${p.plate}</span>`}</div>`;
      const ends = html`<div class="lr-ride-ends"><p><i class="lr-dot" tone="mint"></i><span>${p.from || "Where you are"}</span></p><p><i class="lr-dot" tone="accent"></i><span>${p.to || "Where you are going"}</span></p></div>`;
      const go = (label, act, o = {}) => btn({ label, act, cls: "lr-grow", ...o });
      const panel = { choose: () => html`${ends}${p.options.length ? html`<div class="lr-ride-cars" role="radiogroup" aria-label="Car">${p.options.map((o) => html`<button type="button" role="radio" class="lr-pick lr-ride-car" aria-checked="${on(o === pick)}" data-act="car" data-v="${o.name}">${icon(o.icon || "car")}<span class="lr-row-text"><span class="lr-label">${o.name}</span><span class="lr-meta">${[o.mins && `${o.mins} min away`, o.seats && `seats ${o.seats}`].filter(Boolean).join(", ")}</span></span><span class="lr-title" size="sm">${money(o.price, p.currency, { cents: true })}</span></button>`)}</div>` : ""}${go(pick ? `Request ${pick.name}` : "Request a ride", "request", { tone: "accent" })}`,
        finding: () => html`<div class="lr-ride-find"><i class="lr-spin"></i><p class="lr-title" size="lg">Finding a car. <em>They are not far.</em></p></div>${ends}${go("Cancel", "cancel")}`,
        arriving: () => html`${count("away")}${who}${go("Cancel", "cancel")}`, riding: () => html`${count("to go")}${ends}${who}`,
        done: () => html`<p class="lr-title" size="lg">You have arrived. <em>${first} says bye.</em></p>${ends}<div class="lr-between"><span class="lr-sub">${pick?.name || "Ride"}</span><span class="lr-num">${pick ? money(pick.price, p.currency, { cents: true }) : ""}</span></div>${go("Ride again", "cancel")}` }[p.status];
      return html`<div class="lr-two lr-ride-two"><div class="lr-ride-map" data-go="${p.status}" role="img" aria-label="Map from ${p.from || "here"} to ${p.to || "there"}">${draw(s.city, s.trip.ids, c.id("m"))}<div class="lr-ride-marks" aria-hidden="true"><i class="lr-ride-pin" data-end="a"></i><i class="lr-ride-pin" data-end="b"></i><span class="lr-ride-auto"><svg class="lr-ride-svg" viewBox="-12 -20 24 40"><rect class="lr-ride-body" x="-9" y="-17" width="18" height="34" rx="6.5"/><path class="lr-ride-glass" d="M-6-7q6-4 12 0l-1 5H-5ZM-5 8H5l1 4q-6 2-12 0Z"/></svg></span></div></div><div class="lr-ride-panel" aria-live="off">${panel()}</div></div><p class="lr-sr" aria-live="polite">${{ finding: "Finding a car", arriving: `${first} is on the way`, riding: "On your way", done: "You have arrived" }[p.status]}</p>`;
    },
    on: {
      "click [data-act=car]": (e, t, c) => { c.set({ value: t.dataset.v }); c.emit("change", { value: t.dataset.v }); },
      "click [data-act=request]": (e, t, c) => { c.emit("request", { option: c.p.value || c.p.options[0]?.name || "" }); c.state.to("finding"); },
      "click [data-act=cancel]": (e, t, c) => { c.emit("cancel"); c.state.to("choose"); },
    },
    setup: (c) => {
      borrow("media"); const s = c.state; const map = c.$(".lr-ride-map"); let v = { k: 1, x: 0, y: 0 };
      const lay = () => { const w = map.clientWidth; const h = map.clientHeight; if (!w) return; if (s.flat !== w > h * 2.6) { s.flat = w > h * 2.6; c.refresh(); } const pts = [...s.path.riding, ...s.path.arriving].map((n) => s.city.node[n]); const xs = pts.map((q) => q[0]); const ys = pts.map((q) => q[1]); const x0 = Math.min(...xs); const x1 = Math.max(...xs); const y0 = Math.min(...ys); const y1 = Math.max(...ys); const pad = Math.min(w, h) * .14; const k = Math.max(w / CW, h / CH, Math.min((w - pad * 2) / (x1 - x0), (h - pad * 2) / (y1 - y0))); const keep = (q, lo) => clamp(q, lo, 0); v = { k, x: keep(w / 2 - ((x0 + x1) / 2) * k, w - CW * k), y: keep(h / 2 - ((y0 + y1) / 2) * k, h - CH * k) };
        const svg = c.$(".lr-map-svg"); svg.firstElementChild.setAttribute("transform", `translate(${v.x} ${v.y}) scale(${v.k})`); svg.style.setProperty("--k", v.k / unit()); svg.dataset.lod = v.k / unit() > .62 ? 1 : 0; const put = (el, n) => { const q = s.city.node[n]; el.style.translate = `${q[0] * v.k + v.x}px ${q[1] * v.k + v.y}px`; }; put(c.$("[data-end=a]"), s.trip.ids[0]); put(c.$("[data-end=b]"), s.trip.ids.at(-1)); move(); };
      const along = (ids, k) => { const p = ids.map((n) => s.city.node[n]); const len = p.slice(1).map((q, i) => Math.hypot(q[0] - p[i][0], q[1] - p[i][1])); const all = len.reduce((a, b) => a + b, 0); const at = (d) => { d = clamp(d, 0, all); let i = 0; while (i < len.length - 1 && d > len[i]) d -= len[i++]; const t = d / (len[i] || 1); return [p[i][0] + (p[i + 1][0] - p[i][0]) * t, p[i][1] + (p[i + 1][1] - p[i][1]) * t]; }; const d = all * k; const a = at(d - 14); const b = at(d + 14); return [...at(d), Math.atan2(b[1] - a[1], b[0] - a[0]) * 57.3 + 90]; };
      const move = () => { const st = c.p.status; const ids = s.path[st === "arriving" ? "arriving" : "riding"]; const k = SEC[st] ? 1 - s.left / SEC[st](c) : st === "done" ? 1 : 0; const [x, y, r] = along(ids, k); c.$(".lr-ride-auto").style.transform = `translate(${x * v.k + v.x}px,${y * v.k + v.y}px) rotate(${r}deg)`; map.style.setProperty("--done", st === "riding" ? k : 0); };
      let t0 = 0; s.to = (st) => { c.set({ status: st }); }; s.enter = () => { t0 = Date.now(); s.left = SEC[c.p.status]?.(c); c.refresh(); move(); };
      const tick = () => { const st = c.p.status; const gone = ((Date.now() - t0) / 1000) * c.p.pace; if (st === "finding" && Date.now() - t0 > 1800) s.to("arriving"); if (!SEC[st]) return; const was = s.left; s.left = Math.max(0, SEC[st](c) - gone); if (!s.left) { feel("success"); s.to(st === "arriving" ? "riding" : "done"); c.emit(st === "arriving" ? "arrive" : "done"); } else if (Math.ceil(was) !== Math.ceil(s.left)) c.refresh(); };
      c.cleanup(every(250, () => { tick(); if (still()) move(); })); c.cleanup(loop(c.el, () => { if (SEC[c.p.status]) { const g = ((Date.now() - t0) / 1000) * c.p.pace; s.left = Math.max(.01, SEC[c.p.status](c) - g); move(); } })); c.cleanup(onSize(map, lay)); s.lay = lay; s.enter(); lay();
      c.cleanup(c.on(c.el, "keydown", (e) => { const r = e.target.closest(".lr-ride-car"); const d = { ArrowDown: 1, ArrowRight: 1, ArrowUp: -1, ArrowLeft: -1 }[e.key]; if (!r || !d) return; e.preventDefault(); const all = c.$$(".lr-ride-car"); const n = all[(all.indexOf(r) + d + all.length) % all.length]; n.focus(); n.click(); }));
    },
    update: (c, ch) => { if (ch.has("status")) { c.state.enter(); stagger(c.$$(".lr-ride-panel > *"), "rise", { step: 50 }); } if (ch.has("from") || ch.has("to") || ch.has("seed")) c.state.lay(); },
  });

  /* ── weather: the hill is the temperature, the sun is the clock ──────── */
  define("weather", {
    host: "lr-surface",
    props: { place: "", hours: list("temp", "sky"), days: list("low", "high", "sky"), from: "", hour: -1, sunrise: "06:45", sunset: "19:30", unit: oneOf("c", "f") },
    reflect: ["unit"],
    render: (c) => {
      const p = c.p; const s = c.state; const f = (t) => `${Math.round(p.unit === "f" ? t * 1.8 + 32 : t)}°`; s.h ??= p.hour >= 0 ? clamp(p.hour, 0, 24) : new Date().getHours(); s.d ??= 0;
      const days = p.days.length ? p.days : p.hours.length ? [{ low: Math.min(...p.hours.map((h) => +h.temp)), high: Math.max(...p.hours.map((h) => +h.temp)), sky: p.hours[12]?.sky || p.hours[0].sky }] : []; const day = days[s.d]; const real = s.d === 0 && p.hours.length > 1;
      s.temps = real ? [...p.hours.map((h) => +h.temp), +p.hours.at(-1).temp].slice(0, 25) : day ? curve(+day.low, +day.high) : curve(10, 10); s.skies = real ? p.hours.map((h) => skyOf(h.sky)) : Array(24).fill(day ? skyOf(day.sky) : "partly");
      const n = s.temps.length - 1; const x = (s.h / 24) * n; const i = Math.min(n - 1, Math.floor(x)); const temp = s.temps[i] + (s.temps[i + 1] - s.temps[i]) * (x - i); const sky = s.skies[Math.min(s.skies.length - 1, i)]; const rise = (minutes(p.sunrise) ?? 405) / 60; const set = (minutes(p.sunset) ?? 1170) / 60; const ph = s.ph = phase(s.h, rise, set);
      const call = (k) => (ph === "night" && SKIES[k].night) || SKIES[k].name; let j = i; while (j < s.skies.length && SKIES[s.skies[j]].name === SKIES[sky].name) j++; const next = s.skies[j]; const at = next && wall(Math.round((j / n) * 1440)).replace(/:00/, "");
      const then = !day ? "" : !next ? (s.h > 20 ? "for the night" : "all day") : SKIES[sky].wet && !SKIES[next].wet ? `dry by ${at}` : `${SKIES[next].name.toLowerCase()} by ${at}`; s.say = `${wall(s.h * 60)}, ${f(temp)}, ${call(sky)}`;
      const lo = Math.min(...days.map((d) => +d.low)); const hi = Math.max(...days.map((d) => +d.high)); const w = (d) => addDays(p.from || new Date(), d);
      return html`<div class="lr-two lr-wx-two"><div class="lr-wx-scene" data-phase="${ph}" data-sky="${sky}" style="--cover:${SKIES[sky].cover}"><svg class="lr-scape" data-own aria-hidden="true"></svg>
        <div class="lr-wx-say"><p class="lr-label">${[p.place, s.d ? date(w(s.d), { weekday: "long" }) : ""].filter(Boolean).join(", ") || "Outside"}</p><p class="lr-num lr-wx-temp">${day ? f(temp) : "··"}</p><p class="lr-title">${day ? html`${call(sky)}, <em>${then}</em>` : html`No forecast. <em>Try the window.</em>`}</p></div>
        <div class="lr-wx-thumb"><span>${icon(ph === "night" && sky === "sun" ? "moon" : SKIES[sky].icon)}</span><b class="lr-tab">${wall(s.h * 60).replace(/:00/, "")}</b></div>
        ${day && btn({ label: p.unit === "c" ? "°C" : "°F", size: "sm", act: "unit", cls: "lr-wx-unit", aria: p.unit === "c" ? "°C, switch to Fahrenheit" : "°F, switch to Celsius" })}</div>
      ${days.length > 1 && html`<div class="lr-wx-days" role="radiogroup" aria-label="Day">${days.map((d, k) => { const q = skyOf(d.sky); return html`<button type="button" role="radio" class="lr-wx-day" data-d="${k}" data-feel="select" aria-checked="${on(k === s.d)}" aria-label="${date(w(k), { weekday: "long" })}, ${SKIES[q].name}, ${f(+d.low)} to ${f(+d.high)}"><span class="lr-label">${k ? date(w(k), { weekday: "short" }) : "Today"}</span>${icon(SKIES[q].icon)}<span class="lr-tab">${f(+d.low)}</span><span class="lr-wx-bar"><i style="inset-inline:${((d.low - lo) / (hi - lo || 1)) * 100}% ${((hi - d.high) / (hi - lo || 1)) * 100}%"></i></span><b class="lr-tab">${f(+d.high)}</b></button>`; })}</div>`}</div>`;
    },
    on: {
      "click [data-act=unit]": (e, t, c) => { c.set({ unit: c.p.unit === "c" ? "f" : "c" }); c.emit("change", { unit: c.p.unit }); },
      "click .lr-wx-day": (e, t, c) => { const d = +t.dataset.d; if (d === c.state.d) return; c.state.d = d; c.refresh(); animate(c.$(".lr-wx-say"), "rise", { ms: 360 }); c.emit("day", { index: d }); },
    },
    setup: (c) => {
      const s = c.state; const scene = c.$(".lr-wx-scene"); const svg = c.$(".lr-scape"); const thumb = c.$(".lr-wx-thumb"); let drawn = "";
      s.paint = () => {
        const w = scene.clientWidth; const h = scene.clientHeight; if (!w) return; const key = `${w}|${h}|${s.temps}`;
        if (key !== drawn) { drawn = key; svg.setAttribute("viewBox", `0 0 ${w} ${h}`); svg.innerHTML = land(s.temps, { w, h, u: unit() }); svg.style.setProperty("--fall", `${h}px`); }
        const rise = (minutes(c.p.sunrise) ?? 405) / 60; const set = (minutes(c.p.sunset) ?? 1170) / 60; const [sx, sy] = sunAt(s.h, rise, set, { w, h }); svg.style.setProperty("--sx", `${sx}px`); svg.style.setProperty("--sy", `${sy}px`);
        const { pts } = hill(s.temps, w, h); const n = pts.length - 1; const x = (s.h / 24) * n; const i = Math.min(n - 1, Math.floor(x)); thumb.style.setProperty("--x", `${(s.h / 24) * w}px`); thumb.style.setProperty("--y", `${pts[i][1] + (pts[i + 1][1] - pts[i][1]) * (x - i)}px`); thumb.style.setProperty("--k", s.h / 24);
      };
      c.cleanup(onSize(scene, s.paint)); s.paint(); const sw = c.$(".lr-wx-unit"); if (sw) c.on(sw, "pointerdown", (e) => e.stopPropagation());
      /* time always runs left to right, like the picture */
      const r = range(c.$(".lr-wx-scene"), { get: () => s.h, set: (v, done) => { s.h = v; c.refresh(); c.emit(done ? "change" : "input", { hour: v }); }, min: 0, max: 24, step: .5, thumb, label: "Time of day", text: () => s.say || "" }); s.sync = r.sync; c.cleanup(r);
      const rad = c.$(".lr-wx-days"); if (rad) c.cleanup(roving(rad, "[role=radio]", { current: "[aria-checked=true]", onMove: (el) => el.click() }));
    },
    update: (c, ch) => { if (ch.has("hour") && c.p.hour >= 0) { c.state.h = clamp(c.p.hour, 0, 24); c.refresh(); } c.state.paint?.(); c.state.sync?.(); },
  });

  /* ── event ───────────────────────────────────────────────────────────── */
  const REPLY = [["yes", "Going"], ["maybe", "Maybe"], ["no", "Can't"]];
  define("event", {
    host: "lr-surface",
    props: { title: "", em: "", start: "", end: "", place: "", text: "", people: list("name", "src"), going: 0, room: 0, value: "", tone: "rust" },
    render: (c) => {
      const p = c.p; const a = when(p.start || "+1d 18:00"); const b = p.end ? when(p.end) : new Date(+a + 72e5); c.state.a ??= +a; const from = new Date(c.state.a); const to = new Date(c.state.a + (b - a)); const now = Date.now(); const left = c.state.a - now; const yes = p.value === "yes"; const n = Math.max(p.going, p.people.length) + (yes ? 1 : 0); const full = p.room > 0 && n >= p.room && !yes; const t = p.title || "Something is happening"; const i = p.em ? t.indexOf(p.em) : -1; const over = now > +to;
      const secs = Math.floor(left / 1000); const hh = Math.floor(secs / 3600); const two = (x) => String(x).padStart(2, "0"); const faces = [...(yes ? [{ name: "You", tone: p.tone }] : []), ...p.people];
      const soon = over ? "It happened. You had to be there." : left <= 0 ? "Happening right now" : left < 864e5 ? html`Starts in <b class="lr-tab">${hh ? `${hh}:${two(Math.floor(secs / 60) % 60)}:${two(secs % 60)}` : `${Math.floor(secs / 60)}:${two(secs % 60)}`}</b>` : "";
      return html`<div class="lr-two lr-ev-two"><div class="lr-ev-date" tone="${p.tone}" fill="solid"><time class="lr-sr" datetime="${isoDay(from)}">${date(from, { weekday: "long", day: "numeric", month: "long" })}</time><p class="lr-shout" aria-hidden="true">${date(from, { month: "short" })}</p><p class="lr-num" aria-hidden="true">${from.getDate()}</p><p class="lr-label" aria-hidden="true">${date(from, { weekday: "long" })}</p></div>
      <div class="lr-ev-copy"><h3 class="lr-title" size="lg">${i < 0 ? t : html`${t.slice(0, i)}<em>${p.em}</em>${t.slice(i + p.em.length)}`}</h3><p class="lr-ev-when"><span>${time(from)} to ${time(to)}</span>${p.place && html`<span>${p.place}</span>`}</p>${soon && html`<p class="lr-ev-soon" role="timer">${soon}</p>`}${p.text && html`<p class="lr-sub">${p.text}</p>`}
        ${(faces.length > 0 || p.room > 0) && html`<div class="lr-ev-who"><span class="lr-avatars" aria-hidden="true">${faces.slice(0, 5).map((x) => html`<span data-key="${x.name}">${avatar(x.name, { src: x.src, tone: x.tone, size: "sm", deco: true })}</span>`)}</span><span class="lr-sub" aria-live="polite">${over ? `${num(n)} went` : `${num(n)} going`}${p.room > 0 && !over && `, ${full ? "and that is the lot" : `${num(p.room - n)} left`}`}</span></div>`}
        ${!over && html`<div class="lr-ev-foot"><div class="lr-ev-reply" role="radiogroup" aria-label="Are you going?">${REPLY.map(([v, l]) => html`<button type="button" role="radio" aria-checked="${on(p.value === v)}" data-v="${v}" data-feel="none"${attrs({ disabled: v === "yes" && full })}>${v === "yes" && full ? "Full" : l}</button>`)}</div>${ibtn("calendar-plus", "Add to calendar", { act: "ics", variant: "solid" })}</div>`}</div></div>`;
    },
    on: {
      "click [data-v]": (e, t, c) => { const v = t.dataset.v; if (v === c.p.value) return; c.set({ value: v }); c.refresh(); feel(v === "yes" ? "success" : "select"); if (v === "yes") { confetti(t, { count: 26 }); animate(c.$(".lr-ev-who [data-key=You]"), "pop", { bounce: .5 }); } c.emit("change", { value: v }); },
      "click [data-act=ics]": (e, t, c) => { const a = new Date(c.state.a); const p = c.p; const len = p.end ? when(p.end) - when(p.start) : 72e5; saveIcs({ title: p.title, start: a, end: new Date(+a + len), place: p.place, about: p.text }); toast({ text: "Calendar file saved", tone: "mint" }); c.emit("calendar"); },
    },
    setup: (c) => { const g = c.$(".lr-ev-reply"); if (g) c.cleanup(roving(g, "[role=radio]", { current: "[aria-checked=true]", onMove: (el) => el.click() })); return every(1000, () => { const left = c.state.a - Date.now(); if (left < 864e5 && left > -1728e5) c.refresh(); }); },
    update: (c, ch) => { if (ch.has("start")) { c.state.a = null; c.refresh(); } },
  });

  /* ── booking: their hours, your clock ────────────────────────────────── */
  const SOME = ["Africa/Lagos", "America/Los_Angeles", "America/New_York", "America/Sao_Paulo", "Asia/Dubai", "Asia/Kolkata", "Asia/Singapore", "Asia/Tokyo", "Australia/Sydney", "Europe/Copenhagen", "Europe/London"];
  define("booking", {
    host: "lr-surface",
    props: { title: "", host: "", src: "", mins: 30, hours: list("days", "hours"), busy: "", zone: "", tz: "", value: "", ahead: 60 },
    render: (c) => {
      const p = c.p; const s = c.state; const mine = s.mine ||= zoneOk(p.tz) ? p.tz : HERE; const theirs = zoneOk(p.zone) ? p.zone : mine; const wk = week(p.hours.length ? p.hours : [{ days: "mon-fri", hours: "09:00-17:00" }]); const busy = new Set(words(p.busy).map((b) => b.replace("T", " ")));
      const key = [p.hours.length, p.busy, p.mins, mine, theirs, isoDay(new Date())].join("|");
      if (s.key !== key) { s.key = key; s.open = new Map(); const today = zoned(new Date(), theirs).day; for (let i = 0; i <= p.ahead; i++) { const day = isoDay(addDays(today, i)); for (const [a, b] of wk[toDate(day).getDay()]) for (let m = a; m + p.mins <= b; m += p.mins) { const d = isoDay(addDays(day, Math.floor(m / 1440))); const q = m % 1440; if (busy.has(`${d} ${String(Math.floor(q / 60)).padStart(2, "0")}:${String(q % 60).padStart(2, "0")}`)) continue; const at = unzoned(d, q, theirs); if (at < Date.now() + 36e5) continue; const z = zoned(at, mine); if (!s.open.has(z.day)) s.open.set(z.day, []); s.open.get(z.day).push({ at, min: z.min }); } } s.days = [...s.open.keys()].sort(); if (!s.open.has(s.day)) s.day = p.value ? zoned(new Date(p.value), mine).day : s.days[0]; s.cursor ||= s.day || today; s.page ||= s.cursor; s.view ||= "days"; }
      const slots = s.open.get(s.day) || []; const at = p.value && new Date(p.value); const z = at && zoned(at, mine); const other = (d) => wall(zoned(d, theirs).min); const far = theirs !== mine; const full = (d) => date(d, { weekday: "long", day: "numeric", month: "long" });
      const top = html`<div class="lr-book-who">${p.host && avatar(p.host, { src: p.src, size: "lg", deco: true })}<div><h3 class="lr-title">${p.title || "Pick a time"}</h3><p class="lr-sub">${[lasts(p.mins), p.host && `with ${p.host}`].filter(Boolean).join(" ")}</p></div></div>`;
      if (s.done && z) return html`<div class="lr-book-done" role="status"><p class="lr-sub">${p.title || "Booked"}${p.host && ` with ${p.host}`}</p><p class="lr-display">${face(z.min)}</p><p class="lr-title"><em>${full(z.day)}</em></p>${far && html`<p class="lr-sub">${other(at)} for ${p.host || "them"} in ${zoneName(theirs)}</p>`}<div class="lr-cluster">${btn({ label: "Add to calendar", icon: "calendar-plus", tone: "accent", act: "ics" })}${btn({ label: "Change", act: "redo" })}</div></div>`;
      const zones = [...new Set([mine, theirs, HERE, ...SOME])].sort();
      return html`<div class="lr-two lr-book-two">${top}<div class="lr-book-cal" role="group" aria-label="Day">${calendar({ cursor: s.cursor, page: s.page, view: s.view, from: s.day, min: s.days[0] || isoDay(new Date()), max: s.days.at(-1) })}<label class="lr-book-zone">${icon("globe")}<span class="lr-sr">Your time zone</span><select data-tz>${zones.map((k) => html`<option value="${k}"${attrs({ selected: k === mine })}>${zoneName(k)}</option>`)}</select>${icon("chevron-down")}</label></div>
      <div class="lr-book-times"><p class="lr-label">${s.day ? full(s.day) : "No openings"}</p>${slots.length ? html`<div class="lr-book-slots" role="radiogroup" aria-label="Times on ${full(s.day)}">${slots.map((q) => html`<button type="button" role="radio" class="lr-pick" data-at="${q.at.toISOString()}" aria-checked="${on(at && +at === +q.at)}" data-feel="select"><b class="lr-tab">${wall(q.min)}</b></button>`)}</div>` : html`<p class="lr-sub">Nothing free. Try another day.</p>`}
        <div class="lr-book-foot">${far && html`<p class="lr-sub" aria-live="polite">${at ? `${other(at)} for ${p.host || "them"} in ${zoneName(theirs)}` : `${p.host ? `${p.host} is` : "They are"} on ${zoneName(theirs)} time. You see yours.`}</p>`}${btn({ label: z ? `Book ${wall(z.min)}` : "Pick a time", tone: "accent", act: "book", disabled: !z, cls: "lr-grow" })}</div></div></div>`;
    },
    on: {
      "click [data-at]": (e, t, c) => { c.set({ value: t.dataset.at }); c.emit("change", { value: t.dataset.at }); },
      "change [data-tz]": (e, t, c) => { e.stopPropagation(); c.state.mine = t.value; c.state.day = null; c.state.key = ""; c.refresh(); },
      "click [data-act=book]": (e, t, c) => { c.state.done = true; c.refresh(); feel("success"); confetti(c.$(".lr-display"), { count: 30 }); c.emit("book", { value: c.p.value, mins: c.p.mins }); c.$("[data-act=ics]").focus(); },
      "click [data-act=redo]": (e, t, c) => { c.state.done = false; c.refresh(); c.state.wire(); },
      "click [data-act=ics]": (e, t, c) => { const a = new Date(c.p.value); saveIcs({ title: [c.p.title || "Appointment", c.p.host && `with ${c.p.host}`].filter(Boolean).join(" "), start: a, end: new Date(+a + c.p.mins * 6e4) }); },
      keydown: (e, t, c) => { const b = e.target.closest("[data-at]"); if (!b) return; const all = c.$$("[data-at]"); const cols = getComputedStyle(b.parentElement).gridTemplateColumns.split(" ").length; const x = rtl(b) ? -1 : 1; const d = { ArrowRight: x, ArrowLeft: -x, ArrowDown: cols, ArrowUp: -cols }[e.key]; if (!d) return; e.preventDefault(); all[all.indexOf(b) + d]?.focus(); },
    },
    setup: (c) => {
      borrow("forms"); const s = c.state; s.wire = () => { const box = c.$(".lr-book-cal"); if (!box || box === s.box) return; s.box = box; monthIn(c, ".lr-book-cal", s, { limits: { get min() { return s.days[0]; }, get max() { return s.days.at(-1); } }, pick: (d) => { s.day = d; c.set({ value: "" }); c.refresh(); c.$(`.lr-book-cal [data-day="${d}"]`)?.focus(); stagger(c.$$(".lr-book-slots > *"), "pop", { step: 18, ms: 260 }); } }); s.mark(); };
      s.mark = () => { const all = c.$$("[data-day]"); for (const b of all) { if (!s.open.has(b.dataset.day)) b.setAttribute("aria-disabled", "true"); else b.removeAttribute("aria-disabled"); } const sl = c.$$("[data-at]"); const cur = sl.find((b) => b.getAttribute("aria-checked") === "true") || sl[0]; sl.forEach((b) => { b.tabIndex = b === cur ? 0 : -1; }); }; s.wire();
    },
    update: (c) => c.state.mark?.(),
  });

  /* ── opening hours ───────────────────────────────────────────────────── */
  define("opening-hours", {
    host: "lr-surface",
    props: { name: "", hours: list("days", "hours"), holidays: list("date", "hours", "name"), tz: "", now: "" },
    render: (c) => {
      const p = c.p; if (!p.hours.length) return empty({ icon: "clock", tone: "sun", title: "Hours unknown", text: "Knock and see." });
      const wk = week(p.hours); const z = zoned(p.now ? when(p.now) : new Date(), zoneOk(p.tz) ? p.tz : HERE); const off = new Map(p.holidays.map((h) => [h.date, h])); const day = (i) => isoDay(addDays(z.day, i)); const list0 = (i) => { const h = off.get(day(i)); return h ? ranges(h.hours) : wk[toDate(day(i)).getDay()]; };
      const all = []; for (let i = -1; i < 9; i++) for (const [a, b] of list0(i)) { const q = [a + i * 1440, b + i * 1440]; const last = all.at(-1); if (last && q[0] <= last[1]) last[1] = Math.max(last[1], q[1]); else all.push(q); }
      const cur = all.find(([a, b]) => z.min >= a && z.min < b); const next = all.find(([a]) => a > z.min); const say = (m) => { const d = Math.floor(m / 1440); const t = wall(m % 1440).replace(/:00/, ""); return d === 0 || (d === 1 && m % 1440 < 360) ? t : `${d === 1 ? "tomorrow" : date(day(d), { weekday: "long" })} ${t}`; };
      const left = cur ? cur[1] - z.min : next ? next[0] - z.min : Infinity; const soon = left <= 60; const always = cur && cur[1] - z.min > 7 * 1440; const rows = Array.from({ length: 7 }, (_, i) => ({ i, h: list0(i), off: off.get(day(i)) })); const ends = rows.flatMap((r) => r.h.flat()); const lo = Math.floor(Math.min(...ends, 1440) / 60) * 60; const hi = Math.ceil(Math.max(...ends, lo + 60) / 60) * 60; const X = (m) => clamp(((m - lo) / (hi - lo)) * 100, 0, 100);
      return html`<div class="lr-two lr-open-two"><div class="lr-open-sign" tone="${cur ? (soon ? "sun" : "mint") : "ink"}" fill="solid" role="status">${p.name && html`<p class="lr-label">${p.name}</p>`}<p class="lr-display">${cur ? "Open" : "Closed"}</p><p class="lr-title"><em>${soon ? `${cur ? "closes" : "opens"} in ${plural(Math.max(1, left), "minute")}` : always ? "and never closes" : cur ? `until ${say(cur[1])}` : next ? `until ${say(next[0])}` : "until further notice"}</em></p></div>
      <ul class="lr-open-week" role="list">${rows.map((r) => html`<li${attrs({ "aria-current": r.i === 0 && "date", "data-shut": !r.h.length })}><span class="lr-open-day">${r.i === 0 ? "Today" : date(day(r.i), { weekday: "short" })}${r.off?.name && html`<span class="lr-meta">${r.off.name}</span>`}</span><span class="lr-open-bar" aria-hidden="true">${r.h.map(([a, b]) => html`<i style="inset-inline:${X(a)}% ${100 - X(b)}%"></i>`)}${r.i === 0 && z.min >= lo && z.min <= hi && html`<b style="inset-inline-start:${X(z.min)}%"></b>`}</span><span class="lr-open-time lr-tab">${r.h.length ? r.h.map(([a, b], k) => html`<span>${b - a >= 1440 ? "All day" : `${wall(a)} to ${wall(b % 1440)}`}${k < r.h.length - 1 && raw(" ")}</span>`) : "Closed"}</span></li>`)}</ul></div>`;
    },
    setup: (c) => every(20000, () => c.refresh()),
  });
};
