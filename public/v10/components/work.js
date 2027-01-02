/* Work: the queue, the people, the plan, and the meetings about the plan. */
import { define, html, raw, attrs, list, nums } from "../core/element.js";
import { btn, ibtn, chip, avatar, head, empty, icon, track } from "../kit/parts.js";
import { range } from "../kit/controls.js";
import { book, keep, undoable, acts } from "../kit/life.js";
import { menu, dur, who, minutes, land, back, arrowKey } from "../kit/work.js";
import { roving, drag, sortable, match, copy, announce, clamp, rtl } from "../core/input.js";
import { flip, animate, every, onSize, unit, still, confetti } from "../core/motion.js";
import { num, money, date, clock, toneOf, initials } from "../core/format.js";
import { feel } from "../core/feel.js";
import { toast } from "../core/overlay.js";

const split = (s, re = ",") => String(s || "").split(re).map((x) => x.trim()).filter(Boolean);
const quiet = (box) => ({ [`input ${box}`]: (e) => e.stopPropagation(), [`change ${box}`]: (e) => e.stopPropagation() });
const plural = (n, w, ws = `${w}s`) => `${n} ${n === 1 ? w : ws}`;
const byKey = (c, t) => t.closest("[data-key]")?.dataset.key;
/* one roving tab stop over a list that re-renders */
const arrows = (c, sel, axis = "y") => { const r = roving(c.el, sel, { axis, loop: false }); c.cleanup(r); c.state.arrows = r; };
const rearm = (c) => c.state.arrows?.sync(c.el.contains(document.activeElement) ? document.activeElement.closest("button") : null);

export default () => {
  /* ── ticket queue ─────────────────────────────────────────────────── */
  const PRI = { low: ["Low", ""], normal: ["Normal", "sky"], high: ["High", "sun"], urgent: ["Urgent", "bad"] };
  const tickets = (c) => book(c, "items", () => c.p.items.map((x, i) => ({
    id: `t${i}`, title: x.title || "No subject", from: x.from || "Someone", pri: PRI[x.priority] ? x.priority : "normal", who: x.who || "", done: false,
    due: x.sla === "" ? null : Date.now() + (+x.sla || 0) * 60000, thread: x.body ? [{ from: x.from || "Someone", text: x.body }] : [],
  })));
  const left = (t) => (t.due == null ? null : (t.due - Date.now()) / 60000);
  const sla = (t) => { if (t.done) return { text: "Done", tone: "mint" }; const m = left(t); return m == null ? { text: "No SLA", tone: "" } : m < 0 ? { text: `${dur(m)} late`, tone: "bad" } : { text: dur(m), tone: m < 60 ? "sun" : "" }; };
  const face = (ms) => { const s = Math.floor(Math.abs(ms) / 1000); return s >= 360000 ? dur(s / 60) : `${Math.floor(s / 3600)}:${String(Math.floor(s / 60) % 60).padStart(2, "0")}:${String(s % 60).padStart(2, "0")}`; };
  const queue = (c) => [...tickets(c)].filter((t) => (c.state.tab === "done") === t.done).sort((a, b) => (a.due ?? 9e15) - (b.due ?? 9e15));
  const openT = (c) => tickets(c).find((t) => t.id === c.state.open) || queue(c)[0];
  define("ticket-queue", {
    host: "lr-surface",
    props: { title: "Helpdesk", items: list("title", "from", "priority", "sla", "who", "body"), agents: "", me: "You" },
    render: (c) => {
      const all = tickets(c); const q = queue(c); const t = openT(c); const open = all.filter((x) => !x.done); const late = open.filter((x) => left(x) < 0 && x.due != null).length;
      return html`${head({ title: html`${c.p.title}${all.length ? html` <em>${late ? `${late} overdue` : open.length ? "on time" : "clear"}</em>` : ""}`, trail: all.some((x) => x.done) && html`<div class="lr-cluster" style="--g:.375rem" role="group" aria-label="Show">${["open", "done"].map((k) => chip(k === "open" ? `Open ${open.length}` : `Done ${all.length - open.length}`, { button: true, pressed: (c.state.tab === "done") === (k === "done"), act: "tab", i: k }))}</div>` })}
      ${!all.length ? empty({ title: "No tickets", text: "Either all is well, or the form is broken.", tone: "mint" }) : html`<div class="lr-wk-md lr-wk-tq"${attrs({ "data-open": Boolean(c.state.open) })}>
        <ul class="lr-rows lr-wk-md-list" aria-label="Tickets">${q.map((x) => { const s = sla(x); return html`<li data-key="${x.id}"><button type="button" class="lr-row lr-wk-tq-row" data-act="open"${attrs({ "aria-current": x === t ? "true" : null })}><i class="lr-dot" tone="${PRI[x.pri][1] || "ink"}" role="img" aria-label="${PRI[x.pri][0]} priority"></i><span class="lr-row-text"><span class="lr-label">${x.title}</span><span class="lr-meta">${x.from}${x.who ? `, ${x.who === c.p.me ? "yours" : `with ${who(x.who)}`}` : ", unassigned"}</span></span><span class="lr-row-trail lr-wk-tq-sla"${attrs({ tone: s.tone })}>${s.text}</span></button></li>`; })}${!q.length && html`<li data-key="none">${empty({ icon: "check-check", title: c.state.tab === "done" ? "Nothing solved yet" : "Queue clear", tone: "mint" })}</li>`}</ul>
        ${t && html`<article class="lr-wk-md-detail" data-key="${t.id}" aria-label="${t.title}">
          <div class="lr-wk-tq-clock"${attrs({ tone: sla(t).tone || "ink", "data-late": !t.done && left(t) < 0 })}>${back("Back to the queue")}<span class="lr-num">${t.done ? "Solved" : t.due == null ? "Whenever" : face(t.due - Date.now())}</span><span class="lr-meta">${t.done ? "" : t.due == null ? "no deadline" : left(t) < 0 ? "past the promise" : "to first answer"}</span></div>
          <h4 class="lr-title" tabindex="-1">${t.title}</h4>
          <div class="lr-cluster" style="--g:.375rem">${btn({ label: t.who || "Assign", icon: t.who ? "" : "user-plus", size: "sm", act: "assign", popup: "menu", aria: `Assigned to ${t.who || "nobody"}` })}${btn({ label: PRI[t.pri][0], size: "sm", tone: PRI[t.pri][1], act: "pri", popup: "menu", aria: `Priority ${PRI[t.pri][0]}` })}${btn({ label: t.done ? "Reopen" : "Resolve", icon: t.done ? "undo-2" : "check", size: "sm", tone: t.done ? "" : "mint", act: "resolve" })}</div>
          <ol class="lr-wk-tq-thread" aria-label="Conversation">${t.thread.map((m, i) => html`<li data-key="m${i}"${attrs({ "data-mine": Boolean(m.mine) })}><span class="lr-meta">${m.from}</span><p>${m.text}</p></li>`)}</ol>
          <form class="lr-control lr-wk-tq-reply" data-act="none"><input data-own placeholder="Reply to ${who(t.from)}" aria-label="Reply to ${t.from}" autocomplete="off">${ibtn("send", "Send reply", { type: "submit", size: "sm", variant: "solid", tone: "ink" })}</form>
        </article>`}
      </div>`}`;
    },
    on: {
      ...acts({
        tab: (c, t) => { c.state.tab = t.dataset.i; c.state.open = ""; c.refresh(); },
        open: (c, t) => { c.state.open = byKey(c, t); c.refresh(); land(c, ".lr-wk-md-detail h4"); c.emit("select", { id: c.state.open, title: openT(c).title }); },
        back: (c) => { const id = c.state.open; c.state.open = ""; c.refresh(); land(c, `[data-key="${id}"] button`); },
        assign: (c, t) => { const x = openT(c); const names = split(c.p.agents, ";"); if (!names.includes(c.p.me)) names.unshift(c.p.me); menu(c, t, "Assign to", [...names.map((n) => ({ id: n, label: n, note: `${tickets(c).filter((y) => !y.done && y.who === n).length} open`, on: x.who === n })), { id: "", label: "Nobody", on: !x.who }], (n) => { x.who = n; c.state.open &&= x.id; keep(c); announce(n ? `Assigned to ${n}` : "Unassigned"); }); },
        pri: (c, t) => { const x = openT(c); menu(c, t, "Priority", Object.entries(PRI).reverse().map(([id, [label]]) => ({ id, label, on: x.pri === id })), (p) => { x.pri = p; keep(c); }); },
        resolve: (c) => {
          const x = openT(c); const id = x.id;
          if (x.done) { x.done = false; c.state.tab = "open"; c.state.open &&= id; keep(c); return; }
          feel("success"); undoable(c, `Resolved “${x.title}”`, () => { x.done = true; c.state.open = ""; }, "check"); c.emit("resolve", { id, title: x.title });
        },
      }),
      "submit form": (e, t, c) => { e.preventDefault(); const i = t.querySelector("input"); const text = i.value.trim(); if (!text) return animate(t, "shake"); const x = openT(c); x.thread.push({ from: c.p.me, text, mine: true }); x.who ||= c.p.me; x.due = null; c.state.open &&= x.id; i.value = ""; feel("success"); keep(c); const th = c.$(".lr-wk-tq-thread"); animate(th.lastElementChild, "rise"); th.scrollTop = th.scrollHeight; c.emit("reply", { id: x.id, text }); },
      ...quiet("input"),
    },
    setup: (c) => { arrows(c, ".lr-wk-tq-row"); c.cleanup(every(1000, () => { if (tickets(c).some((t) => !t.done && t.due != null)) c.refresh(); })); },
    update: rearm,
  });

  /* ── org chart ────────────────────────────────────────────────────── */
  const raws = (d) => ({ __type: "str", default: d, parse: (v) => v ?? d });
  /* indented lines, "name, role" per line; or name|role|boss records */
  const people = (src) => {
    if (typeof src === "string" && /\n/.test(src.trim())) {
      const stack = []; return src.split("\n").filter((l) => l.trim()).map((l) => { const d = l.length - l.trimStart().length; const [name, ...rest] = l.trim().split(/\s*[|,]\s*/); while (stack.length && stack.at(-1).d >= d) stack.pop(); const n = { name, role: rest.join(", "), boss: stack.at(-1)?.n }; stack.push({ d, n }); return n; });
    }
    const flat = list("name", "role", "boss").parse(src).map((x) => ({ ...x })); const by = new Map(flat.map((x) => [x.name, x]));
    for (const x of flat) x.boss = by.get(x.boss);
    for (const x of flat) for (let p = x.boss, seen = new Set([x]); p; p = p.boss) { if (seen.has(p)) { x.boss = undefined; break; } seen.add(p); }
    return flat;
  };
  const tree = (c) => {
    const src = c.p.items && String(c.p.items).trim() ? c.p.items : c.nodes().map((n) => n.textContent).join("");
    if (c.state.src !== src) {
      c.state.src = src; const all = people(src); all.forEach((x, i) => { x.id = `p${i}`; x.kids = []; });
      for (const x of all) x.boss?.kids.push(x);
      const count = (x) => (x.size = x.kids.reduce((a, k) => a + 1 + count(k), 0));
      c.state.roots = all.filter((x) => !x.boss); c.state.roots.forEach(count); c.state.all = all; c.state.shut = new Set();
    }
    return c.state;
  };
  define("org-chart", {
    host: "lr-surface",
    props: { title: "", items: raws(""), value: "", closed: "" },
    reflect: ["value"],
    render: (c) => {
      const s = tree(c); if (!s.seeded && s.all.length) { s.seeded = true; for (const n of split(c.p.closed, ";")) { const x = s.all.find((y) => y.name === n); if (x) s.shut.add(x.id); } }
      const node = (x, depth) => { const open = x.kids.length && !s.shut.has(x.id); const stack = x.kids.length > 1 && x.kids.every((k) => !k.kids.length);
        return html`<li data-key="${x.id}"><div class="lr-wk-org-node"${attrs({ "data-top": depth === 0 })}><button type="button" class="lr-wk-org-card" data-act="pick"${attrs({ "aria-pressed": String(c.p.value === x.name) })}>${avatar(x.name, { deco: true, size: depth ? "sm" : "md" })}<span class="lr-row-text"><span class="lr-label">${x.name}</span>${x.role && html`<span class="lr-meta">${x.role}</span>`}</span></button>${x.kids.length > 0 && html`<button type="button" class="lr-wk-org-fold lr-hit" data-act="fold" aria-expanded="${String(Boolean(open))}" aria-label="${open ? `Hide ${x.name}'s ${plural(x.size, "report")}` : `Show ${x.name}'s ${plural(x.size, "report")}`}">${open ? icon("minus") : html`<span>+${x.size}</span>`}</button>`}</div>${open ? html`<ul${attrs({ "data-stack": stack })}>${x.kids.map((k) => node(k, depth + 1))}</ul>` : ""}</li>`; };
      return html`${head({ title: c.p.title, trail: c.p.title && s.all.length ? html`<span class="lr-meta">${plural(s.all.length, "person", "people")}</span>` : "" })}${!s.all.length ? empty({ icon: "users", title: "Nobody here", text: "A flat organisation at last.", tone: "sky" }) : html`<div class="lr-wk-org" tabindex="-1"><ul class="lr-wk-org-root" aria-label="${c.p.title || "Organisation"}">${s.roots.map((x) => node(x, 0))}</ul></div>`}`;
    },
    on: {
      ...acts({
        pick: (c, t) => { const x = c.state.all.find((y) => y.id === byKey(c, t)); c.set({ value: c.p.value === x.name ? "" : x.name }); c.emit("select", { name: c.p.value, role: x.role }); },
        fold: (c, t) => { const id = byKey(c, t); const s = c.state.shut; s.has(id) ? s.delete(id) : s.add(id); const els = c.$$(".lr-wk-org-node"); flip(els, () => c.refresh()); const kids = c.$(`[data-key="${id}"] > ul`); if (kids) animate(kids, "pop"); },
      }),
      "keydown .lr-wk-org-card": (e, t, c) => {
        const li = t.closest("li"); const wide = getComputedStyle(t.closest("ul")).display === "flex" && !t.closest("ul").hasAttribute("data-stack");
        const seq = c.$$(".lr-wk-org-card"); const i = seq.indexOf(t); const id = li.dataset.key; const s = c.state.shut; const x = c.state.all.find((y) => y.id === id);
        const card = (el) => el?.querySelector(":scope > .lr-wk-org-node > .lr-wk-org-card"); const dir = arrowKey(c.el, e);
        let to = null;
        if (e.key === "Home") to = seq[0]; else if (e.key === "End") to = seq.at(-1);
        else if (wide && li.parentElement.closest("li")) { if (e.key === "ArrowUp") to = card(li.parentElement.closest("li")); else if (e.key === "ArrowDown") { if (x.kids.length && s.has(id)) li.querySelector(".lr-wk-org-fold").click(); else to = card(li.querySelector(":scope > ul > li")); } else if (dir) to = card(dir > 0 ? li.nextElementSibling : li.previousElementSibling); else return; }
        else if (e.key === "ArrowDown") to = seq[i + 1]; else if (e.key === "ArrowUp") to = seq[i - 1];
        else if (dir > 0) { if (x.kids.length && s.has(id)) li.querySelector(".lr-wk-org-fold").click(); else to = card(li.querySelector(":scope > ul > li")); }
        else if (dir < 0) { if (x.kids.length && !s.has(id)) li.querySelector(".lr-wk-org-fold").click(); else to = card(li.parentElement.closest("li")); }
        else return;
        e.preventDefault(); if (to) { to.focus(); feel("tick"); }
      },
    },
    setup: (c) => {
      const box = () => c.$(".lr-wk-org");
      const centre = () => { const b = box(); if (!b || c.state.panned) return; const r = b.querySelector(".lr-wk-org-card"); if (!r) return; const br = b.getBoundingClientRect(); const rr = r.getBoundingClientRect(); b.scrollLeft += rr.left + rr.width / 2 - (br.left + br.width / 2); };
      c.cleanup(onSize(c.el, () => requestAnimationFrame(centre)));
      let from = 0;
      c.cleanup(drag(c.el, { start: (e) => { const b = box(); if (e.pointerType !== "mouse" || !b?.contains(e.target) || e.target.closest("button") || b.scrollWidth <= b.clientWidth) return false; from = b.scrollLeft; c.state.panned = true; }, move: ({ dx }) => { box().scrollLeft = from - dx; } }));
    },
  });

  /* ── okr ──────────────────────────────────────────────────────────── */
  const MOOD = [["At risk", "bad"], ["Wobbly", "sun"], ["On track", "mint"]];
  const mood = (v) => { const s = String(v).trim().toLowerCase(); if (!s) return 2; if (!Number.isNaN(+s)) return +s >= 7 || (+s <= 1 && +s >= .7) ? 2 : +s >= 4 || (+s < .7 && +s >= .4) ? 1 : 0; return /risk|off|low|bad|red/.test(s) ? 0 : /wob|mid|maybe|amber|med/.test(s) ? 1 : 2; };
  const goals = (c) => book(c, "items", () => { const out = []; c.p.items.forEach((x, i) => { const name = x.goal || out.at(-1)?.name || "Objective"; let g = out.at(-1); if (!g || g.name !== name) out.push(g = { id: `g${i}`, name, krs: [] }); if (x.result) { const from = parseFloat(x.from) || 0; const target = Number.isFinite(parseFloat(x.target)) ? parseFloat(x.target) : 100; g.krs.push({ id: `k${i}`, label: x.result, from, target, now: Number.isFinite(parseFloat(x.now)) ? parseFloat(x.now) : from, unit: x.unit, mood: mood(x.confidence) }); } }); return out; });
  const done = (k) => (k.target === k.from ? +(k.now >= k.target) : clamp((k.now - k.from) / (k.target - k.from), 0, 1));
  const roll = (krs) => (krs.length ? krs.reduce((a, k) => a + done(k), 0) / krs.length : 0);
  const stepOf = (k) => { const s = Math.abs(k.target - k.from); return s <= 2 ? .1 : s <= 200 ? 1 : 10 ** (Math.floor(Math.log10(s)) - 2); };
  const val = (k, v = k.now) => `${num(v, { maximumFractionDigits: 1, notation: Math.abs(v) >= 1e6 ? "compact" : "standard" })}${k.unit ? (k.unit === "%" ? "%" : ` ${k.unit}`) : ""}`;
  define("okr", {
    host: "lr-surface",
    props: { title: "Objectives", items: list("goal", "result", "now", "target", "from", "unit", "confidence") },
    render: (c) => { const g = goals(c); const total = Math.round(100 * roll(g.flatMap((x) => x.krs)));
      return html`${!g.length ? html`${head({ title: c.p.title })}${empty({ icon: "target", title: "No objectives", text: "Bold strategy.", tone: "plum" })}` : html`<header class="lr-wk-okr-head"><span class="lr-num lr-wk-okr-total">${total}<small>%</small></span><h3 class="lr-title">${c.p.title}</h3></header>
      <div class="lr-wk-okr-goals">${g.map((o) => { const pct = Math.round(100 * roll(o.krs)); return html`<section class="lr-wk-okr-goal" data-key="${o.id}" aria-label="${o.name}"><header><h4 class="lr-title" size="sm">${o.name}</h4><span class="lr-num" aria-label="${pct}% done">${pct}<small>%</small></span></header>
        <ul class="lr-rows">${o.krs.map((k) => html`<li class="lr-wk-okr-kr" data-key="${k.id}"><span class="lr-label">${k.label}</span>${chip(MOOD[k.mood][0], { button: true, tone: MOOD[k.mood][1], act: "mood", aria: `Confidence: ${MOOD[k.mood][0]}. Change` })}<span class="lr-wk-okr-slide" data-id="${k.id}"><span class="lr-track" tone="${MOOD[k.mood][1]}" style="--v:${100 * done(k)}"><i></i></span><span class="lr-wk-okr-knob" data-own></span></span><span class="lr-meta lr-tab"><b>${val(k)}</b>${k.target < k.from ? ", target " : " of "}${val(k, k.target)}</span></li>`)}</ul></section>`; })}</div>`}`; },
    on: acts({ mood: (c, t) => { const k = goals(c).flatMap((g) => g.krs).find((x) => x.id === byKey(c, t)); k.mood = (k.mood + 2) % 3; keep(c); announce(MOOD[k.mood][0]); } }),
    setup: (c) => { c.state.wired = new WeakSet(); wireOkr(c); },
    update: (c) => wireOkr(c),
  });
  function wireOkr(c) {
    for (const s of c.$$(".lr-wk-okr-slide")) {
      const find = () => goals(c).flatMap((g) => g.krs).find((x) => x.id === s.dataset.id); const k = find(); if (!k) continue;
      const knob = s.querySelector(".lr-wk-okr-knob"); knob.style.setProperty("--v", 100 * done(k)); knob.setAttribute("aria-valuetext", `${val(k)} of ${val(k, k.target)}`);
      if (c.state.wired.has(s)) continue; c.state.wired.add(s);
      const down = () => find().target < find().from;
      /* a target below the start runs the scale the other way, so the knob still moves right for progress */
      c.cleanup(range(s, { label: k.label, thumb: knob, min: () => (down() ? -find().from : find().from), max: () => (down() ? -find().target : find().target), step: () => stepOf(find()), get: () => (down() ? -find().now : find().now), set: (v, final) => { const x = find(); x.now = down() ? -v : v; final ? keep(c) : (c.refresh(), c.emit("input", c.state.data)); }, text: (v) => `${val(find(), Math.abs(v))} of ${val(find(), find().target)}` }));
    }
  }

  /* ── timesheet ────────────────────────────────────────────────────── */
  const sheet = (c) => book(c, "items", () => c.p.items.map((x, i) => { const h = split(x.hours, ","); return { id: `r${i}`, project: x.project || "Untitled", tone: x.tone || toneOf(x.project), m: days(c).map((_, d) => minutes(h[d] ?? "") || 0) }; }));
  const days = (c) => { const d = split(c.p.days, ";"); return d.length ? d : ["Mon", "Tue", "Wed", "Thu", "Fri"]; };
  const today = (c) => { const i = days(c).findIndex((d) => d.toLowerCase().startsWith(date(new Date(), { weekday: "short" }).toLowerCase().slice(0, 2))); return i < 0 ? 0 : i; };
  const hm = (m) => (m ? `${Math.floor(m / 60)}:${String(Math.round(m) % 60).padStart(2, "0")}` : "");
  const sum = (a) => a.reduce((x, y) => x + y, 0);
  const running = (c) => (c.state.run ? Math.floor((Date.now() - c.state.run.at) / 1000) : 0);
  const stopTimer = (c) => { const r = c.state.run; if (!r) return; const row = sheet(c).find((x) => x.id === r.id); const add = Math.round(running(c) / 60); c.state.run = null; if (row) row.m[r.day] += add; keep(c); announce(`Added ${dur(add)} to ${row?.project}`); };
  define("timesheet", {
    host: "lr-surface",
    props: { title: "This week", items: list("project", "hours", "tone"), days: "", target: 40 },
    render: (c) => {
      const d = days(c); const rows = sheet(c); const sel = c.state.day ?? today(c); const cols = d.map((_, i) => sum(rows.map((r) => r.m[i]))); const total = sum(cols); const goal = c.p.target * 60; const per = goal / d.length || 480; const top = Math.max(per, ...cols, 1); const run = c.state.run && rows.find((r) => r.id === c.state.run.id);
      return html`<header class="lr-wk-ts-head"><div><h3 class="lr-title">${c.p.title}</h3><p class="lr-sub">${run ? html`<b class="lr-tab" data-live>${clock(running(c))}</b> on ${run.project}` : total >= goal && goal ? "Target met. Go home." : goal ? `${dur(goal - total)} to go` : ""}</p></div><p class="lr-wk-ts-total"><span class="lr-num">${hm(total) || "0:00"}</span>${goal > 0 && html`<span class="lr-meta">of ${num(c.p.target)}h</span>`}</p></header>
      ${!rows.length ? empty({ icon: "timer", title: "No projects", text: "Add items to start the clock on something.", tone: "sky" }) : html`<div class="lr-wk-ts-days" role="group" aria-label="Day">${d.map((n, i) => html`<button type="button" class="lr-wk-ts-day" data-act="day" data-i="${i}" aria-pressed="${String(i === sel)}"><span>${n}</span><b class="lr-tab">${hm(cols[i]) || "0"}</b></button>`)}</div>
      <table class="lr-wk-ts"><thead><tr><th scope="col"><span class="lr-sr">Project</span></th>${d.map((n, i) => html`<th scope="col"${attrs({ "data-sel": i === sel, "data-today": i === today(c) })}>${n}</th>`)}<th scope="col" class="lr-wk-ts-sum">Total</th></tr></thead>
      <tbody>${rows.map((r) => html`<tr data-key="${r.id}" tone="${r.tone}"${attrs({ "data-run": c.state.run?.id === r.id })}><th scope="row"><span class="lr-wk-ts-name"><button type="button" class="lr-wk-ts-play lr-hit" data-act="timer" aria-label="${c.state.run?.id === r.id ? "Stop" : "Start"} timer for ${r.project}" aria-pressed="${String(c.state.run?.id === r.id)}">${icon(c.state.run?.id === r.id ? "pause" : "play", { fill: true })}</button><span>${r.project}</span></span></th>${r.m.map((m, i) => html`<td${attrs({ "data-sel": i === sel })}><input class="lr-wk-ts-in" inputmode="decimal" autocomplete="off" data-r="${r.id}" data-d="${i}" value="${hm(m)}" placeholder="–" aria-label="${r.project}, ${d[i]}"></td>`)}<td class="lr-wk-ts-sum">${hm(sum(r.m)) || "0:00"}</td></tr>`)}</tbody>
      <tfoot><tr><th scope="row"><span class="lr-sr">Daily total</span></th>${cols.map((m, i) => html`<td${attrs({ "data-sel": i === sel, "data-over": m > per })}><span class="lr-wk-ts-bar" aria-hidden="true"><i style="--v:${(100 * m) / top}"></i></span><span class="lr-tab">${hm(m) || "0:00"}</span></td>`)}<td class="lr-wk-ts-sum"></td></tr></tfoot></table>`}`;
    },
    on: {
      ...acts({
        day: (c, t) => { c.state.day = +t.dataset.i; c.refresh(); },
        timer: (c, t) => { const id = byKey(c, t); const was = c.state.run?.id; stopTimer(c); if (was !== id) { c.state.run = { id, at: Date.now(), day: c.state.day ?? today(c) }; feel("toggle"); } c.refresh(); },
      }),
      "change .lr-wk-ts-in": (e, t, c) => { e.stopPropagation(); const row = sheet(c).find((r) => r.id === t.dataset.r); const m = minutes(t.value); const d = +t.dataset.d; if (m == null || m > 1440) { t.value = hm(row.m[d]); animate(t, "shake"); feel("warn"); return; } row.m[d] = m; t.value = hm(m); keep(c); },
      "input .lr-wk-ts-in": (e) => e.stopPropagation(),
      "focusin .lr-wk-ts-in": (e, t) => t.select(),
      "keydown .lr-wk-ts-in": (e, t, c) => {
        const all = c.$$(".lr-wk-ts-in").filter((x) => x.offsetParent); const n = all.filter((x) => x.dataset.r === t.dataset.r).length; const i = all.indexOf(t);
        const edge = (end) => t.selectionStart === (end ? t.value.length : 0) || (t.selectionStart === 0 && t.selectionEnd === t.value.length);
        const dir = arrowKey(c.el, e);
        const step = e.key === "ArrowUp" ? -n : e.key === "ArrowDown" || e.key === "Enter" ? n : dir && edge(e.key === "ArrowRight") ? dir : 0;
        if (e.key === "Escape") { t.value = t.getAttribute("value") || ""; t.select(); return; }
        if (!step) return; e.preventDefault(); const to = all[i + step]; if (to) to.focus(); else { t.blur(); t.focus(); }
      },
    },
    setup: (c) => { c.cleanup(every(250, () => { if (c.state.run) c.refresh(); })); },
    update: (c) => { const r = sheet(c); for (const i of c.$$(".lr-wk-ts-in")) { const m = r.find((x) => x.id === i.dataset.r)?.m[i.dataset.d]; if (i !== document.activeElement || c.state.run) i.value = hm(m); } },
  });

  /* ── roster ───────────────────────────────────────────────────────── */
  const roster = (c) => {
    const shifts = c.p.shifts.length ? c.p.shifts : [{ name: "Day", hours: "", need: 1 }];
    const d = split(c.p.days, ";"); const week = d.length ? d : ["Mon", "Tue", "Wed", "Thu", "Fri"];
    const data = book(c, "items", () => { const m = {}; for (const x of c.p.items) m[`${x.day}/${x.shift || shifts[0].name}`] = split(x.who); return m; });
    const names = split(c.p.people, ";"); for (const v of Object.values(data)) for (const n of v) if (!names.includes(n)) names.push(n);
    return { shifts, week, data, names };
  };
  const clashes = ({ shifts, week, data }) => { const out = new Map(); week.forEach((d, i) => { shifts.forEach((s, j) => { for (const n of data[`${d}/${s.name}`] || []) { if (shifts.some((o, k) => k !== j && data[`${d}/${o.name}`]?.includes(n))) out.set(`${d}/${s.name}/${n}`, "Twice in one day"); else if (shifts.length > 1 && j === 0 && i > 0 && data[`${week[i - 1]}/${shifts.at(-1).name}`]?.includes(n)) out.set(`${d}/${s.name}/${n}`, `${shifts[0].name} straight after ${shifts.at(-1).name.toLowerCase()}`); } }); }); return out; };
  const short = (r) => r.week.flatMap((d) => r.shifts.map((s) => Math.max(0, (+s.need || 1) - (r.data[`${d}/${s.name}`]?.length || 0)))).reduce((a, b) => a + b, 0);
  const assign = (c, key, name, on) => { const r = roster(c); const had = r.data[key] || []; const is = on ?? !had.includes(name); if (is === had.includes(name)) return; r.data[key] = is ? [...had, name] : had.filter((x) => x !== name); feel(is ? "drop" : "tick"); keep(c); const [d, s] = key.split("/"); announce(`${name} ${is ? "added to" : "removed from"} ${s}, ${d}`); };
  define("roster", {
    host: "lr-surface",
    props: { title: "Rota", items: list("day", "shift", "who"), shifts: list("name", "hours", "need"), people: "", days: "" },
    render: (c) => {
      const r = roster(c); const bad = clashes(r); const open = short(r); const pick = c.state.pick;
      if (!r.names.length) return html`${head({ title: c.p.title })}${empty({ icon: "users", title: "No one to roster", text: "Give it some people.", tone: "sky" })}`;
      return html`<header class="lr-wk-ro-head"><h3 class="lr-title">${c.p.title}</h3><p class="lr-wk-ro-score" role="status"><span class="lr-num"${attrs({ tone: open ? "bad" : "mint" })}>${open}</span> <span class="lr-meta">${open === 1 ? "gap" : "gaps"}${bad.size ? `, ${plural(bad.size, "clash", "clashes")}` : ""}</span></p></header>
      <div class="lr-wk-ro-people" role="group" aria-label="People. Pick one, then tap shifts; or drag onto a shift">${r.names.map((n) => { const count = Object.values(r.data).filter((v) => v.includes(n)).length; return html`<button type="button" class="lr-wk-ro-person" data-act="pick" data-name="${n}" data-key="${n}" aria-pressed="${String(pick === n)}">${avatar(n, { size: "xs", deco: true })}<span>${who(n)}</span><b class="lr-tab">${count}</b></button>`; })}</div>
      <div class="lr-wk-ro" style="--n:${r.week.length};--s:${r.shifts.length}" role="group" aria-label="Shifts">
        <div class="lr-wk-ro-gutter" aria-hidden="true"><span></span>${r.shifts.map((s) => html`<span><b>${s.name}</b><small>${s.hours}</small></span>`)}</div>
        ${r.week.map((d) => html`<div class="lr-wk-ro-day" data-key="${d}"><h4>${d}</h4>${r.shifts.map((s) => { const key = `${d}/${s.name}`; const on = r.data[key] || []; const need = Math.max(0, (+s.need || 1) - on.length); const why = on.map((n) => bad.get(`${key}/${n}`) && `${n}: ${bad.get(`${key}/${n}`)}`).filter(Boolean);
          return html`<button type="button" class="lr-wk-ro-cell" data-act="cell" data-cell="${key}"${attrs({ "data-short": need > 0, "data-clash": why.length > 0, "data-has": pick ? on.includes(pick) : null, title: why.join(". ") || null })}><span class="lr-sr">${d} ${s.name}: </span><span class="lr-wk-ro-shift" aria-hidden="true">${s.name}</span><span class="lr-wk-ro-who">${on.map((n) => html`<span class="lr-wk-ro-tag" tone="${toneOf(n)}" data-key="${n}"${attrs({ "data-bad": bad.has(`${key}/${n}`) })}>${bad.has(`${key}/${n}`) ? icon("triangle-alert") : ""}<span>${who(n)}</span></span>`)}${need > 0 && html`<span class="lr-wk-ro-gap" data-key="gap">${need > 1 ? `${need} open` : "Open"}</span>`}</span>${why.length > 0 && html`<span class="lr-sr">. ${why.join(". ")}</span>`}</button>`; })}</div>`)}
      </div>`;
    },
    on: {
      ...acts({
        pick: (c, t) => { c.state.pick = c.state.pick === t.dataset.name ? "" : t.dataset.name; c.refresh(); },
        cell: (c, t) => { const key = t.dataset.cell; if (c.state.pick) return assign(c, key, c.state.pick); cellMenu(c, t); },
      }),
      "keydown .lr-wk-ro-cell": (e, t, c) => {
        const cells = c.$$(".lr-wk-ro-cell"); const r = roster(c); const S = r.shifts.length; const i = cells.indexOf(t); const stacked = getComputedStyle(c.$(".lr-wk-ro")).gridAutoFlow.startsWith("row"); const dir = arrowKey(c.el, e);
        const step = dir ? dir * (stacked ? 1 : S) : { ArrowUp: stacked ? -S : -1, ArrowDown: stacked ? S : 1 }[e.key];
        if (step) { e.preventDefault(); const to = cells[i + step]; if (to) { for (const x of cells) x.tabIndex = x === to ? 0 : -1; to.focus(); feel("tick"); } return; }
        if (e.key === "Delete" || e.key === "Backspace") { e.preventDefault(); const on = r.data[t.dataset.cell]; if (on?.length) assign(c, t.dataset.cell, on.at(-1), false); }
      },
    },
    setup: (c) => {
      let ghost = null; let name = ""; let over = null;
      const aim = (x, y) => { const cell = document.elementFromPoint(x, y)?.closest(".lr-wk-ro-cell"); const next = cell && c.el.contains(cell) ? cell : null; if (next !== over) { over?.removeAttribute("data-over"); next?.setAttribute("data-over", ""); over = next; if (next) feel("tick"); } };
      c.cleanup(drag(c.el, {
        start: (e) => { const p = e.target.closest(".lr-wk-ro-person,.lr-wk-ro-tag"); if (!p || e.pointerType !== "mouse" && p.matches(".lr-wk-ro-tag")) return false; name = p.dataset.name || p.dataset.key; },
        move: ({ x, y }) => { if (!ghost) { ghost = document.createElement("span"); ghost.className = "lr-wk-ro-ghost lr-wk-ro-tag"; ghost.setAttribute("tone", toneOf(name)); ghost.setAttribute("aria-hidden", "true"); ghost.textContent = who(name); document.body.append(ghost); } ghost.style.translate = `${x}px ${y}px`; aim(x, y); },
        end: () => { ghost?.remove(); ghost = null; const to = over; over?.removeAttribute("data-over"); over = null; if (to) assign(c, to.dataset.cell, name, true); },
      }, { threshold: 6 }));
      c.cleanup(() => ghost?.remove());
    },
    update: (c) => { const cells = c.$$(".lr-wk-ro-cell"); const keepOne = cells.find((x) => x === document.activeElement) || cells.find((x) => x.tabIndex === 0) || cells[0]; for (const x of cells) x.tabIndex = x === keepOne ? 0 : -1; },
  });
  function cellMenu(c, t) {
    const r = roster(c); const key = t.dataset.cell; const [d] = key.split("/"); const on = r.data[key] || [];
    menu(c, t, `Who works ${d}`, r.names.map((n) => { const other = r.shifts.find((s) => `${d}/${s.name}` !== key && r.data[`${d}/${s.name}`]?.includes(n)); return { id: n, label: n, note: other ? `on ${other.name.toLowerCase()}` : "", on: on.includes(n) }; }), (n) => assign(c, key, n));
  }

  /* ── approvals ────────────────────────────────────────────────────── */
  const reqs = (c) => book(c, "items", () => c.p.items.map((x, i) => ({ id: `a${i}`, who: x.who || "Someone", what: x.what || "A request", amount: x.amount === "" ? null : +String(x.amount).replace(/[^\d.-]/g, ""), why: x.why, when: x.when, state: "", reason: "" })));
  const cash = (c, v) => (v == null || Number.isNaN(v) ? "" : money(v, c.p.currency));
  const waiting = (c) => reqs(c).filter((x) => !x.state);
  const decide = (c, ids, yes, reason = "") => {
    const hit = waiting(c).filter((x) => ids.includes(x.id)); if (!hit.length) return;
    undoable(c, hit.length > 1 ? `${yes ? "Approved" : "Declined"} ${hit.length} requests` : `${yes ? "Approved" : "Declined"}: ${hit[0].what}`, () => { for (const x of reqs(c)) if (ids.includes(x.id) && !x.state) { x.state = yes ? "yes" : "no"; x.reason = reason; } c.state.sel.clear(); c.state.no = null; c.state.focus = ""; }, yes ? "check" : "x");
    feel(yes ? "success" : "warn"); for (const x of hit) c.emit("decide", { id: x.id, who: x.who, what: x.what, approved: yes, reason });
    const card = c.$(".lr-wk-ap-card"); if (card) animate(card, "rise"); land(c, ".lr-wk-ap-card [data-act=yes]");
  };
  const NO = ["Over budget", "Needs detail", "Not this quarter"];
  define("approvals", {
    host: "lr-surface",
    props: { title: "Approvals", items: list("who", "what", "amount", "why", "when"), currency: "USD", reasons: "" },
    render: (c) => {
      const sel = (c.state.sel ||= new Set()); const all = reqs(c); const q = waiting(c); const t = q.find((x) => x.id === c.state.focus) || q[0]; const yes = all.filter((x) => x.state === "yes"); const no = all.filter((x) => x.state === "no");
      const reasons = split(c.p.reasons, ";"); const bulk = c.state.no === "bulk";
      const panel = (ids) => html`<form class="lr-wk-ap-no" data-ids="${ids}"><div class="lr-cluster" style="--g:.375rem" role="group" aria-label="Quick reasons">${(reasons.length ? reasons : NO).map((r) => chip(r, { button: true, act: "reason", i: r }))}</div><div class="lr-control"><input data-own placeholder="Why not?" aria-label="Reason for declining" autocomplete="off"></div><div class="lr-cluster" style="--g:.5rem">${btn({ label: "Decline", tone: "bad", size: "sm", type: "submit" })}${btn({ label: "Keep it", variant: "ghost", size: "sm", act: "cancel" })}</div></form>`;
      return html`${head({ title: html`${c.p.title}${q.length ? html` <em>${q.length} waiting</em>` : ""}`, trail: (yes.length || no.length) && q.length ? html`<span class="lr-meta">${yes.length} yes, ${no.length} no</span>` : "" })}
      ${!t ? html`<div class="lr-wk-ap-clear"><span class="lr-num" size="xl">0</span><p class="lr-title">${all.length ? html`All decided. <em>Go outside.</em>` : html`Nothing to approve. <em>Suspicious.</em>`}</p>${all.length > 0 && html`<p class="lr-sub">${yes.length} approved${yes.some((x) => x.amount) ? ` (${cash(c, sum(yes.map((x) => x.amount || 0)))})` : ""}, ${no.length} declined.</p>`}</div>` : html`<div class="lr-wk-ap">
        <article class="lr-wk-ap-card" tone="${toneOf(t.who)}" data-key="${t.id}" aria-label="${t.what}">
          <p class="lr-wk-ap-from">${avatar(t.who, { size: "sm", deco: true })}<span><b>${t.who}</b>${t.when && html` <span class="lr-meta">${t.when}</span>`}</span></p>
          ${t.amount != null && html`<p class="lr-num lr-wk-ap-amount"${attrs({ "data-long": cash(c, t.amount).length > 7 })}>${cash(c, t.amount)}</p>`}
          <h4 class="lr-title">${t.what}</h4>${t.why && html`<p class="lr-wk-ap-why">${t.why}</p>`}
          ${c.state.no === t.id ? panel(t.id) : html`<div class="lr-wk-ap-acts">${btn({ label: "Approve", icon: "check", tone: "mint", act: "yes" })}${btn({ label: "Decline", icon: "x", act: "no" })}</div>`}
        </article>
        ${q.length > 1 && html`<div class="lr-wk-ap-side"><ul class="lr-rows" aria-label="Waiting">${q.map((x) => html`<li class="lr-wk-ap-row" data-key="${x.id}"><button type="button" class="lr-wk-ap-tick lr-hit" role="checkbox" aria-checked="${String(sel.has(x.id))}" aria-label="Select ${x.what}" data-act="tick">${sel.has(x.id) ? icon("check") : ""}</button><button type="button" class="lr-row" data-act="focus"${attrs({ "aria-current": x === t ? "true" : null })}><span class="lr-row-text"><span class="lr-label">${x.what}</span><span class="lr-meta">${x.who}</span></span><span class="lr-row-trail lr-tab">${cash(c, x.amount)}</span></button></li>`)}</ul>
          ${bulk && sel.size ? panel([...sel].join()) : html`<div class="lr-wk-ap-bulk">${sel.size ? html`${btn({ label: `Approve ${sel.size}`, tone: "mint", size: "sm", act: "yesall" })}${btn({ label: "Decline", size: "sm", act: "noall" })}` : btn({ label: "Select all", variant: "ghost", size: "sm", act: "all" })}</div>`}</div>`}
      </div>`}`;
    },
    on: {
      ...acts({
        yes: (c, t) => decide(c, [t.closest(".lr-wk-ap-card").dataset.key], true),
        no: (c, t) => { c.state.no = t.closest(".lr-wk-ap-card").dataset.key; c.refresh(); animate(c.$(".lr-wk-ap-no"), "rise"); land(c, ".lr-wk-ap-no input"); },
        cancel: (c) => { c.state.no = null; c.refresh(); land(c, ".lr-wk-ap-card [data-act=no], [data-act=noall]"); },
        reason: (c, t) => { const i = t.closest("form").querySelector("input"); i.value = t.dataset.i; i.focus(); },
        focus: (c, t) => { c.state.focus = byKey(c, t); c.state.no = null; c.refresh(); animate(c.$(".lr-wk-ap-card"), "pop"); },
        tick: (c, t) => { const id = byKey(c, t); c.state.sel.has(id) ? c.state.sel.delete(id) : c.state.sel.add(id); if (c.state.no === "bulk") c.state.no = null; c.refresh(); },
        all: (c) => { for (const x of waiting(c)) c.state.sel.add(x.id); c.refresh(); },
        yesall: (c) => decide(c, [...c.state.sel], true),
        noall: (c) => { c.state.no = "bulk"; c.refresh(); land(c, ".lr-wk-ap-no input"); },
      }),
      "submit .lr-wk-ap-no": (e, t, c) => { e.preventDefault(); const i = t.querySelector("input"); const why = i.value.trim(); if (!why) { animate(t.querySelector(".lr-control"), "shake"); i.focus(); feel("warn"); return; } i.value = ""; decide(c, t.dataset.ids.split(","), false, why); },
      "keydown .lr-wk-ap-no": (e, t, c) => { if (e.key === "Escape") { e.stopPropagation(); c.state.no = null; c.refresh(); } },
      ...quiet("input"),
    },
    setup: (c) => arrows(c, ".lr-wk-ap-row .lr-row"),
    update: rearm,
  });

  /* ── contacts ─────────────────────────────────────────────────────── */
  const book_ = (c) => book(c, "items", () => c.p.items.map((x, i) => ({ id: `c${i}`, name: x.name || "Unnamed", role: x.role, email: x.email, phone: x.phone, group: x.group, star: /^(1|true|yes|star|\*)$/i.test(x.star) })).sort((a, b) => a.name.localeCompare(b.name)));
  const found = (c) => { const q = c.state.q || ""; return book_(c).filter((x) => !q || [x.name, x.role, x.group, x.email, x.phone].some((f) => f && match(q, f) > 10)); };
  const groups = (c, rows) => { const out = new Map(); const q = c.state.q; const stars = q ? [] : rows.filter((x) => x.star); if (stars.length) out.set("Starred", stars); for (const x of rows) { if (stars.includes(x)) continue; const g = c.p.by === "group" ? x.group || "Everyone else" : (x.name[0] || "#").toUpperCase(); (out.get(g) || out.set(g, []).get(g)).push(x); } if (c.p.by === "group") return [...out].sort((a, b) => (b[0] === "Starred") - (a[0] === "Starred")); return [...out]; };
  define("contacts", {
    host: "lr-surface",
    props: { title: "People", items: list("name", "role", "email", "phone", "group", "star"), by: "", value: "" },
    reflect: ["value"],
    render: (c) => {
      const all = book_(c); const rows = found(c); const t = all.find((x) => x.name === c.p.value) || rows[0];
      return html`${head({ title: html`${c.p.title}${all.length ? html` <em>${all.length}</em>` : ""}` })}
      ${!all.length ? empty({ icon: "users", title: "No contacts", text: "Peaceful.", tone: "sky" }) : html`<div class="lr-wk-md lr-wk-co"${attrs({ "data-open": Boolean(c.state.open) })}>
        <div class="lr-wk-md-list"><label class="lr-control lr-wk-co-search">${icon("search")}<input type="search" data-own placeholder="Search" aria-label="Search contacts" autocomplete="off"></label>
          <div class="lr-wk-co-groups">${groups(c, rows).map(([g, xs]) => html`<section data-key="${g}" aria-label="${g}"><h4>${g === "Starred" ? icon("star", { fill: true }) : ""}<span>${g}</span></h4><ul class="lr-rows">${xs.map((x) => html`<li data-key="${x.id}"><button type="button" class="lr-row lr-wk-co-row" data-act="open"${attrs({ "aria-current": x === t ? "true" : null })}>${avatar(x.name, { size: "sm", deco: true })}<span class="lr-row-text"><span class="lr-label">${x.name}</span>${x.role && html`<span class="lr-meta">${x.role}</span>`}</span></button></li>`)}</ul></section>`)}${!rows.length && empty({ icon: "search", title: "Nobody by that name", tone: "sun" })}</div></div>
        ${t && html`<article class="lr-surface lr-wk-md-detail lr-wk-co-card" fill="solid" tone="${toneOf(t.name)}" data-key="${t.id}" aria-label="${t.name}">
          <div class="lr-wk-co-top">${back("Back to the list")}<span></span><button type="button" class="lr-btn lr-ibtn lr-press" data-act="star" aria-pressed="${String(t.star)}" aria-label="Star ${t.name}">${icon("star", { fill: t.star })}</button></div>
          <span class="lr-wk-co-mono" aria-hidden="true">${initials(t.name)}</span>
          <h4 class="lr-title" size="lg" tabindex="-1">${t.name}</h4>${(t.role || t.group) && html`<p class="lr-sub">${[t.role, t.group].filter(Boolean).join(", ")}</p>`}
          <div class="lr-wk-co-acts">${t.phone && btn({ label: "Call", icon: "phone", href: `tel:${t.phone.replace(/[^\d+]/g, "")}` })}${t.email && btn({ label: "Email", icon: "mail", href: `mailto:${t.email}` })}</div>
          <dl class="lr-wk-co-facts">${[["Phone", t.phone], ["Email", t.email]].filter(([, v]) => v).map(([k, v]) => html`<div data-key="${k}"><dt class="lr-sr">${k}</dt><dd><span>${v}</span>${ibtn("copy", `Copy ${k.toLowerCase()}`, { act: "copy", i: v, size: "sm" })}</dd></div>`)}</dl>
        </article>`}
      </div>`}`;
    },
    on: {
      ...acts({
        open: (c, t) => { const x = book_(c).find((y) => y.id === byKey(c, t)); c.state.open = true; c.set({ value: x.name }); c.refresh(); animate(c.$(".lr-wk-co-mono"), "pop"); if (!c.$(".lr-wk-md-list").offsetParent) land(c, ".lr-wk-md-detail h4"); c.emit("select", { name: x.name }); },
        back: (c) => { c.state.open = false; c.refresh(); land(c, ".lr-wk-co-row[aria-current]"); },
        star: (c, t) => { const x = book_(c).find((y) => y.id === byKey(c, t)); const els = c.$$(".lr-wk-co-groups li"); c.set({ value: x.name }); flip(els, () => { x.star = !x.star; keep(c); }); feel(x.star ? "success" : "tick"); },
        copy: async (c, t) => { if (await copy(t.dataset.i)) toast({ text: "Copied", icon: "check", ms: 1800 }); },
      }),
      "input .lr-wk-co-search input": (e, t, c) => { e.stopPropagation(); c.state.q = t.value.trim(); c.refresh(); },
      "change .lr-wk-co-search input": (e) => e.stopPropagation(),
      "keydown .lr-wk-co-search input": (e, t, c) => { if (e.key === "ArrowDown") { e.preventDefault(); c.$(".lr-wk-co-row")?.focus(); } if (e.key === "Enter") { e.preventDefault(); c.$(".lr-wk-co-row")?.click(); } },
    },
    setup: (c) => arrows(c, ".lr-wk-co-row"),
    update: rearm,
  });

  /* ── meeting ──────────────────────────────────────────────────────── */
  const agenda = (c) => book(c, "items", () => c.p.items.map((x, i) => ({ id: `m${i}`, topic: x.topic || "Untitled", mins: Math.max(0, parseFloat(x.minutes)) || 5, who: x.who, note: "", spent: 0, actions: [] })));
  const spent = (c, x) => x.spent + (c.state.run === x.id ? (Date.now() - c.state.since) / 1000 : 0);
  const park = (c) => { const x = agenda(c).find((y) => y.id === c.state.run); if (x) x.spent = spent(c, x); c.state.run = null; };
  const go = (c, id) => { park(c); c.state.run = id; c.state.since = Date.now(); c.state.now = id; };
  const minutesText = (c) => [c.p.title, "", ...agenda(c).flatMap((x) => [`${x.topic} (${clock(spent(c, x))} of ${x.mins}m)`, ...(x.note.trim() ? [`  ${x.note.trim().replace(/\n/g, "\n  ")}`] : []), ...x.actions.map((a) => `  [${a.done ? "x" : " "}] ${a.text}${a.who ? ` (${a.who})` : ""}`)])].join("\n");
  define("meeting", {
    host: "lr-surface",
    props: { title: "Meeting", items: list("topic", "minutes", "who") },
    render: (c) => {
      const a = agenda(c); if (!a.length) return html`${head({ title: c.p.title })}${empty({ icon: "calendar-check", title: "No agenda", text: "Then it could have been an email.", tone: "sun" })}`;
      const cur = a.find((x) => x.id === c.state.now) || a[0]; const i = a.indexOf(cur); const used = spent(c, cur); const over = used > cur.mins * 60; const on = c.state.run === cur.id;
      const total = sum(a.map((x) => x.mins)); const drift = sum(a.map((x) => Math.max(0, spent(c, x) - x.mins * 60)));
      return html`<header class="lr-wk-mt-head"><h3 class="lr-title">${c.p.title}</h3><p class="lr-meta lr-tab">${total} min${drift >= 60 ? html`, <b tone="bad">${Math.floor(drift / 60)} over</b>` : ""}</p></header>
      <div class="lr-wk-mt-bar" aria-hidden="true">${a.map((x) => html`<span data-key="${x.id}"${attrs({ "data-now": x === cur, "data-over": spent(c, x) > x.mins * 60 })} style="--w:${x.mins};--v:${Math.min(100, (100 * spent(c, x)) / (x.mins * 60))}"><i></i></span>`)}</div>
      <div class="lr-wk-mt">
        <section class="lr-wk-mt-now" aria-label="Current item"${attrs({ tone: over ? "bad" : "sun", "data-over": over })}>
          <p class="lr-wk-mt-topic"><b>${cur.topic}</b>${cur.who && html`<span>${cur.who}</span>`}</p>
          <p class="lr-num lr-wk-mt-clock" role="timer" aria-label="${over ? "Over by" : "Left"}">${over ? "+" : ""}${clock(over ? used - cur.mins * 60 : Math.ceil(cur.mins * 60 - used))}</p>
          <div class="lr-cluster" style="--g:.5rem">${btn({ label: on ? "Pause" : used ? "Resume" : "Start", icon: on ? "pause" : "play", tone: "ink", act: "play" })}${i < a.length - 1 ? btn({ label: "Next", trail: "skip-forward", act: "next" }) : btn({ label: "Copy notes", icon: "copy", act: "copy" })}</div>
        </section>
        <ol class="lr-rows lr-wk-mt-list" aria-label="Agenda">${a.map((x) => html`<li data-key="${x.id}"><button type="button" class="lr-row lr-wk-mt-item" data-act="pick"${attrs({ "aria-current": x === cur ? "step" : null, "data-done": x.spent > 0 && c.state.run !== x.id && x !== cur })}><span class="lr-row-text"><span class="lr-label">${x.topic}</span>${(x.who || x.actions.length > 0) && html`<span class="lr-meta">${[x.who, x.actions.length && plural(x.actions.length, "action")].filter(Boolean).join(", ")}</span>`}</span><span class="lr-row-trail lr-meta">${spent(c, x) >= 1 ? `${clock(spent(c, x))} / ` : ""}${x.mins}m</span></button></li>`)}</ol>
        <section class="lr-wk-mt-notes" aria-label="Notes and actions">
          <div class="lr-control"><textarea data-own data-id="${cur.id}" rows="3" placeholder="Notes on ${cur.topic.toLowerCase()}" aria-label="Notes"></textarea></div>
          <ul class="lr-wk-mt-acts" aria-label="Action items">${a.flatMap((x) => x.actions.map((act) => html`<li data-key="${act.id}"${attrs({ "data-done": act.done })}><button type="button" class="lr-wk-ap-tick lr-hit" role="checkbox" aria-checked="${String(act.done)}" aria-label="${act.text}" data-act="tick" data-i="${act.id}">${act.done ? icon("check") : ""}</button><span>${act.text}</span>${act.who && chip(act.who, { tone: toneOf(act.who) })}</li>`))}</ul>
          <form class="lr-control lr-wk-mt-add">${icon("plus")}<input data-own placeholder="Action item @name" aria-label="Add an action item. Use @name to assign it" autocomplete="off"></form>
        </section>
      </div>`;
    },
    on: {
      ...acts({
        play: (c) => { const a = agenda(c); const cur = a.find((x) => x.id === c.state.now) || a[0]; c.state.run === cur.id ? park(c) : go(c, cur.id); feel("toggle"); c.refresh(); },
        next: (c) => { const a = agenda(c); const i = Math.max(0, a.findIndex((x) => x.id === (c.state.now || a[0].id))); const n = a[i + 1]; if (!n) return; const was = c.state.run; park(c); c.state.now = n.id; if (was) go(c, n.id); c.refresh(); animate(c.$(".lr-wk-mt-now"), "slide"); c.emit("step", { topic: n.topic }); },
        pick: (c, t) => { const id = byKey(c, t); const was = c.state.run; park(c); c.state.now = id; if (was) go(c, id); c.refresh(); },
        tick: (c, t) => { const x = agenda(c).flatMap((y) => y.actions).find((y) => y.id === t.dataset.i); x.done = !x.done; keep(c); },
        copy: async (c) => { if (await copy(minutesText(c))) toast({ text: "Notes copied", icon: "check" }); c.emit("done", { text: minutesText(c), items: agenda(c) }); },
      }),
      "input textarea": (e, t, c) => { e.stopPropagation(); const x = agenda(c).find((y) => y.id === t.dataset.id); if (x) x.note = t.value; },
      "change textarea": (e, t, c) => { e.stopPropagation(); keep(c); },
      "submit .lr-wk-mt-add": (e, t, c) => { e.preventDefault(); const i = t.querySelector("input"); let text = i.value.trim(); const m = text.match(/(^|\s)@([\p{L}\d_-]+)/u); if (m) text = text.replace(m[0], "").trim(); if (!text) return animate(t, "shake"); const a = agenda(c); const x = a.find((y) => y.id === c.state.now) || a[0]; x.actions.push({ id: `${x.id}-${x.actions.length}`, text, who: m?.[2] || "", done: false }); i.value = ""; feel("drop"); keep(c); const li = c.$(`.lr-wk-mt-acts [data-key="${x.actions.at(-1).id}"]`); animate(li, "rise"); },
      ...quiet("input"),
    },
    setup: (c) => c.cleanup(every(500, () => { if (c.state.run) c.refresh(); })),
    update: (c) => { const t = c.$("textarea"); if (!t) return; const x = agenda(c).find((y) => y.id === t.dataset.id); if (x && t !== document.activeElement && t.value !== x.note) t.value = x.note; if (x && t.dataset.for !== x.id) { t.dataset.for = x.id; t.value = x.note; } },
  });

  /* ── deals ────────────────────────────────────────────────────────── */
  const STAGES = "Lead|0.1; Qualified|0.3; Proposal|0.6; Won|1";
  const HUES = ["sky", "plum", "sun", "mint", "rust", "pink", "teal"];
  const stages = (c) => { const s = list("name", "p").parse(c.p.stages || STAGES); return s.map((x, i) => { const p = parseFloat(x.p); return { name: x.name, p: Number.isFinite(p) ? (p > 1 ? p / 100 : p) : (i + 1) / s.length, tone: i === s.length - 1 ? "mint" : HUES[i % 3] }; }); };
  const deals = (c) => book(c, "items", () => { const s = stages(c); return c.p.items.map((x, i) => ({ id: `d${i}`, name: x.name || "Unnamed deal", value: +String(x.value).replace(/[^\d.-]/g, "") || 0, stage: s.find((y) => y.name === x.stage)?.name || s[0].name, who: x.who })); });
  const short_ = (c, v) => money(v, c.p.currency, { notation: "compact", maximumFractionDigits: 1, minimumFractionDigits: 0 });
  const move = (c, id, stage, before) => {
    const d = deals(c); const x = d.find((y) => y.id === id); const s = stages(c); if (!x || !s.some((y) => y.name === stage)) return;
    const was = x.stage; const els = c.$$(".lr-wk-dl-card");
    flip(els, () => { d.splice(d.indexOf(x), 1); x.stage = stage; const at = before ? d.findIndex((y) => y.id === before) : -1; at < 0 ? d.push(x) : d.splice(at, 0, x); keep(c); });
    if (was === stage) return;
    announce(`${x.name} moved to ${stage}`); c.emit("move", { id, name: x.name, from: was, to: stage }); if (stage === s.at(-1).name) { confetti(c.$(`[data-key="${id}"]`)); feel("success"); }
  };
  define("deals", {
    host: "lr-surface",
    props: { title: "Pipeline", items: list("name", "value", "stage", "who"), stages: "", currency: "USD" },
    render: (c) => {
      const s = stages(c); const d = deals(c); const of = (n) => d.filter((x) => x.stage === n); const total = (n) => sum(of(n).map((x) => x.value)); const weighted = sum(s.map((x) => total(x.name) * x.p)); const all = sum(d.map((x) => x.value));
      return html`<header class="lr-wk-dl-head"><h3 class="lr-title">${c.p.title}</h3><p class="lr-wk-dl-big"><span class="lr-num">${short_(c, weighted)}</span><span class="lr-meta">weighted, of ${short_(c, all)} open and won</span></p></header>
      <div class="lr-wk-dl-bar" role="img" aria-label="${s.map((x) => `${x.name} ${cash(c, total(x.name))}`).join(", ")}">${s.map((x) => html`<i tone="${x.tone}" data-key="${x.name}" style="--w:${all ? total(x.name) / all : 0}"></i>`)}</div>
      <div class="lr-wk-dl">${s.map((x) => html`<section class="lr-wk-dl-col" data-key="${x.name}" data-stage="${x.name}" aria-label="${x.name}"><header><i class="lr-dot" tone="${x.tone}"></i><h4>${x.name}</h4><span class="lr-meta">${num(x.p * 100)}%</span><b class="lr-tab">${short_(c, total(x.name))}</b></header><ul data-sortlist>${of(x.name).map((y) => html`<li class="lr-wk-dl-item" data-key="${y.id}"><button type="button" class="lr-wk-dl-card" data-act="card" aria-haspopup="menu" aria-keyshortcuts="Shift+ArrowLeft Shift+ArrowRight"><span class="lr-num">${short_(c, y.value)}</span><span class="lr-label">${y.name}</span>${y.who && avatar(y.who, { size: "xs", deco: true })}<span class="lr-sr">, ${x.name}${y.who ? `, ${y.who}` : ""}</span></button></li>`)}</ul></section>`)}</div>
      ${!d.length ? html`<p class="lr-sub lr-wk-dl-none">No deals yet. The funnel is more of a hole.</p>` : ""}`;
    },
    on: {
      ...acts({
        card: (c, t) => { const id = byKey(c, t); const x = deals(c).find((y) => y.id === id); menu(c, t, `Move ${x.name}`, [...stages(c).map((s) => ({ id: s.name, label: s.name, on: s.name === x.stage })), { id: "__drop", label: "Lost it" }], (v) => { if (v === "__drop") return undoable(c, `Dropped ${x.name}`, () => { c.state.data = deals(c).filter((y) => y.id !== id); }); move(c, id, v); c.$(`[data-key="${id}"] button`)?.focus(); }); },
      }),
      "keydown .lr-wk-dl-card": (e, t, c) => {
        const id = byKey(c, t); const names = stages(c).map((s) => s.name); const col = t.closest(".lr-wk-dl-col"); const i = names.indexOf(col.dataset.stage); const dir = arrowKey(c.el, e);
        const cards = [...col.querySelectorAll(".lr-wk-dl-card")]; const j = cards.indexOf(t);
        const stacked = getComputedStyle(c.$(".lr-wk-dl")).gridAutoFlow.startsWith("row");
        const hop = dir || (e.shiftKey && stacked ? { ArrowUp: -1, ArrowDown: 1 }[e.key] : 0);
        if (hop && e.shiftKey) { e.preventDefault(); const to = names[i + hop]; if (to) { move(c, id, to); c.$(`[data-key="${id}"] button`).focus(); feel("drop"); } return; }
        let to = null;
        if (e.key === "ArrowDown") to = cards[j + 1] || (stacked && c.$$(".lr-wk-dl-card")[c.$$(".lr-wk-dl-card").indexOf(t) + 1]);
        else if (e.key === "ArrowUp") to = cards[j - 1] || (stacked && c.$$(".lr-wk-dl-card")[c.$$(".lr-wk-dl-card").indexOf(t) - 1]);
        else if (dir) { for (let k = i + dir; k >= 0 && k < names.length && !to; k += dir) { const o = [...c.$$(".lr-wk-dl-col")[k].querySelectorAll(".lr-wk-dl-card")]; to = o[Math.min(j, o.length - 1)]; } }
        else return;
        e.preventDefault(); if (to) { for (const x of c.$$(".lr-wk-dl-card")) x.tabIndex = x === to ? 0 : -1; to.focus(); feel("tick"); }
      },
    },
    setup: (c) => {
      let dragFrom = null; let over = null;
      const cols = () => c.$$(".lr-wk-dl-col");
      const hit = (x, y) => cols().find((k) => { const r = k.getBoundingClientRect(); return x >= r.left && x <= r.right && y >= r.top && y <= r.bottom; });
      let ghost = null; let ox = 0; let oy = 0;
      c.cleanup(drag(c.el, {
        start: (e) => { dragFrom = e.target.closest(".lr-wk-dl-item"); if (!dragFrom || e.pointerType !== "mouse") return false; const r = dragFrom.getBoundingClientRect(); ox = e.clientX - r.left; oy = e.clientY - r.top; },
        move: ({ x, y }) => {
          if (!ghost) { const r = dragFrom.getBoundingClientRect(); ghost = dragFrom.firstElementChild.cloneNode(true); ghost.classList.add("lr-ghost", "lr-wk-dl-ghost"); ghost.setAttribute("aria-hidden", "true"); ghost.inert = true; ghost.style.width = `${r.width}px`; document.body.append(ghost); dragFrom.setAttribute("data-lifted", ""); feel("heavy"); }
          ghost.style.translate = `${x - ox}px ${y - oy}px`;
          const k = hit(x, y); if (k !== over) { over?.removeAttribute("data-over"); over = k; k?.setAttribute("data-over", ""); feel("tick"); }
        },
        end: ({ x, y }) => { ghost?.remove(); ghost = null; dragFrom.removeAttribute("data-lifted"); over?.removeAttribute("data-over"); if (over) { const before = [...over.querySelectorAll(".lr-wk-dl-item")].find((k) => { const r = k.getBoundingClientRect(); return k !== dragFrom && y < r.top + r.height / 2; }); move(c, dragFrom.dataset.key, over.dataset.stage, before?.dataset.key); feel("drop"); } over = null; },
      }, { threshold: 6 }));
      c.cleanup(() => ghost?.remove());
    },
    update: (c) => { const a = c.$$(".lr-wk-dl-card"); const one = a.find((x) => x === document.activeElement) || a.find((x) => x.tabIndex === 0) || a[0]; for (const x of a) x.tabIndex = x === one ? 0 : -1; },
  });

  /* ── sprint ───────────────────────────────────────────────────────── */
  const sprintData = (p) => {
    const len = Math.max(1, Math.round(p.length)); const burned = p.burned.slice(0, len); const total = p.total || sum(burned);
    let left = total; let scope = total; const days = [{ left, scope, add: 0, did: 0 }];
    burned.forEach((b, i) => { const add = p.added[i] || 0; scope += add; left = Math.max(0, left + add - b); days.push({ left, scope, add, did: b }); });
    const now = burned.length; const pace = now ? sum(burned) / now : 0; const ideal = (d) => total * (1 - d / len);
    return { len, total, days, now, pace, ideal, left, scope, behind: Math.round(left - ideal(now)), finish: left === 0 ? now : pace > 0 ? now + Math.ceil(left / pace) : null, grown: scope - total };
  };
  define("sprint", {
    host: "lr-surface",
    props: { title: "Sprint", total: 0, length: 10, burned: nums(), added: nums(), unit: "points" },
    render: (c) => {
      const s = sprintData(c.p); const daysLeft = s.len - s.now;
      if (!s.total) return html`${head({ title: c.p.title })}${empty({ icon: "trending-down", title: "No sprint yet", text: "Give it a total and what burned each day.", tone: "sky" })}`;
      const verdict = s.left === 0 ? ["Done. Early, even.", "mint"] : !s.now ? ["Not started", ""] : s.behind <= 0 ? [s.behind === 0 ? "Dead on the line" : `${-s.behind} ahead`, "mint"] : [`${s.behind} behind`, s.behind > s.total * .15 ? "bad" : "sun"];
      return html`<header class="lr-wk-sp-head"><p class="lr-wk-sp-days"><span class="lr-num">${daysLeft}</span><span>${daysLeft === 1 ? "day left" : "days left"}</span></p><div class="lr-wk-sp-say"><h3 class="lr-title">${c.p.title}</h3>${chip(verdict[0], { tone: verdict[1] })}</div></header>
      <div class="lr-wk-sp-plot" data-own></div>
      <dl class="lr-wk-sp-facts"><div><dt>Left</dt><dd>${num(s.left)}</dd></div><div${attrs({ tone: s.grown > 0 ? "rust" : null })}><dt>Scope change</dt><dd>${s.grown > 0 ? "+" : ""}${num(s.grown)}</dd></div><div><dt>Lands</dt><dd>${s.finish == null ? "Never" : `Day ${s.finish}`}${s.finish > s.len ? html` <small>of ${s.len}</small>` : ""}</dd></div></dl>`;
    },
    setup: (c) => {
      c.cleanup(onSize(c.el, () => plot(c)));
    },
    update: (c) => plot(c, true),
  });
  function plot(c, force) {
    const box = c.$(".lr-wk-sp-plot"); if (!box) return; const u = unit(); const W = Math.round(box.clientWidth); const H = Math.round(box.clientHeight); if (W < 20 || H < 20) return;
    const s = sprintData(c.p); const key = `${W}x${H}x${u}`; if (!force && c.state.key === key && box.firstChild) return; c.state.key = key;
    const top = Math.max(s.total, ...s.days.map((d) => d.left), 1); const pad = 6 * u; const foot = H > 90 * u ? 18 * u : 0;
    const X = (d) => pad + (d / s.len) * (W - pad * 2); const Y = (v) => pad + (1 - v / top) * (H - pad * 2 - foot);
    const pts = s.days.map((d, i) => [X(i), Y(d.left)]);
    const line = pts.map(([x, y], i) => `${i ? "L" : "M"}${x.toFixed(1)} ${y.toFixed(1)}`).join("");
    const bw = Math.min(10 * u, (W / s.len) * .3);
    const step = Math.max(1, Math.ceil(s.len / Math.max(1, Math.floor(W / (28 * u)))));
    const flip_ = rtl(c.el);
    box.innerHTML = `<svg class="lr-wk-sp-svg" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}"${flip_ ? ' style="scale:-1 1"' : ""} aria-hidden="true">
      <line class="lr-wk-sp-base" x1="${pad}" x2="${W - pad}" y1="${Y(0)}" y2="${Y(0)}"/>
      ${s.days.map((d, i) => (d.add ? `<rect class="lr-wk-sp-add" x="${X(i) - bw / 2}" width="${bw}" y="${Y(Math.abs(d.add))}" height="${Math.max(2, Y(0) - Y(Math.abs(d.add)))}" rx="${bw / 2}"/><text class="lr-wk-sp-plus" x="${X(i)}" y="${Y(Math.abs(d.add)) - 5 * u}"${flip_ ? ` transform="translate(${2 * X(i)} 0) scale(-1 1)"` : ""}>${d.add > 0 ? "+" : ""}${num(d.add)}</text>` : "")).join("")}
      <line class="lr-wk-sp-ideal" x1="${X(0)}" y1="${Y(s.total)}" x2="${X(s.len)}" y2="${Y(0)}"/>
      ${s.now && s.left && s.finish ? `<line class="lr-wk-sp-cast" x1="${X(s.now)}" y1="${Y(s.left)}" x2="${X(Math.min(s.len, s.finish))}" y2="${Y(Math.max(0, s.left - s.pace * (s.len - s.now)))}"/>` : ""}
      ${s.now ? `<path class="lr-wk-sp-area" d="${line}L${pts.at(-1)[0]} ${Y(0)}L${X(0)} ${Y(0)}Z"/><path class="lr-wk-sp-line" d="${line}"/>` : ""}
      <line class="lr-wk-sp-cur" y1="${pad}" y2="${Y(0)}"/><circle class="lr-wk-sp-dot" r="${6 * u}"/></svg>
      ${foot ? `<div class="lr-wk-sp-axis" aria-hidden="true">${Array.from({ length: s.len + 1 }, (_, i) => (i % step ? "" : `<span style="inset-inline-start:${X(i)}px">${i}</span>`)).join("")}</div>` : ""}
      <span class="lr-wk-sp-tip lr-tip" aria-hidden="true"></span><span class="lr-wk-sp-thumb"></span>`;
    const svg = box.querySelector("svg"); const tip = box.querySelector(".lr-wk-sp-tip"); const thumb = box.querySelector(".lr-wk-sp-thumb");
    const show = (i) => {
      const d = s.days[i]; const x = X(i); const cur = svg.querySelector(".lr-wk-sp-cur"); const dot = svg.querySelector(".lr-wk-sp-dot"); cur.setAttribute("x1", x); cur.setAttribute("x2", x); dot.setAttribute("cx", x); dot.setAttribute("cy", Y(d.left));
      tip.textContent = `Day ${i}: ${num(d.left)} left${d.add ? `, ${d.add > 0 ? "+" : ""}${num(d.add)} scope` : ""}`;
      const tx = flip_ ? W - x : x; tip.style.left = `${clamp(tx - tip.offsetWidth / 2, 0, Math.max(0, W - tip.offsetWidth))}px`; tip.style.top = `${Y(d.left) > 52 * u ? Y(d.left) - 40 * u : Y(d.left) + 14 * u}px`;
    };
    c.state.at = clamp(c.state.at ?? s.now, 0, s.now); show(c.state.at);
    c.state.off?.(); const off = range(box, { label: "Burndown by day", thumb, min: 0, max: s.len, step: 1, get: () => c.state.at, set: (v) => { c.state.at = Math.min(v, s.now); show(c.state.at); }, text: (v) => { const d = s.days[Math.min(v, s.now)]; return `Day ${v}, ${d.left} ${c.p.unit} left`; } });
    c.state.off = off; if (!c.state.bound) { c.state.bound = true; c.cleanup(() => { c.state.off?.(); c.state.bound = false; c.state.key = ""; }); }
  }

  /* ── standup ──────────────────────────────────────────────────────── */
  const team = (c) => book(c, "people", () => (split(c.p.people, ";")).map((name, i) => ({ id: `s${i}`, name, secs: 0, done: false, skipped: false })));
  const blockers = (c) => (c.state.blockers ||= split(c.p.blockers, ";").map((b, i) => { const [name, ...t] = b.split("|"); return t.length ? { id: `b${i}`, who: name.trim(), text: t.join("|").trim(), done: false } : { id: `b${i}`, who: "", text: name.trim(), done: false }; }));
  const heard = (c, p) => p.secs + (c.state.run && c.state.now === p.id ? (Date.now() - c.state.since) / 1000 : 0);
  const speaker = (c) => team(c).find((p) => p.id === c.state.now) || team(c).find((p) => !p.done);
  const bank = (c) => { const p = team(c).find((x) => x.id === c.state.now); if (p) p.secs = heard(c, p); c.state.run = false; };
  const floor = (c, p, run) => { bank(c); c.state.now = p?.id || null; c.state.run = Boolean(run && p); c.state.since = Date.now(); };
  define("standup", {
    host: "lr-surface",
    props: { title: "Standup", people: "", seconds: 90, blockers: "" },
    render: (c) => {
      const all = team(c); const cur = speaker(c); const limit = Math.max(5, c.p.seconds); const b = blockers(c);
      if (!all.length) return html`${head({ title: c.p.title })}${empty({ icon: "users", title: "Nobody to stand up", text: "Add people=\"Ada; Grace\".", tone: "sun" })}`;
      const used = cur ? heard(c, cur) : 0; const over = used > limit; const queue = all.filter((p) => p !== cur && !p.done); const did = all.filter((p) => p.done);
      return html`<header class="lr-wk-su-head"><h3 class="lr-title">${c.p.title}</h3><p class="lr-meta lr-tab">${did.length} of ${all.length}, ${clock(sum(all.map((p) => heard(c, p))))}</p></header>
      <div class="lr-wk-su">
        ${cur ? html`<section class="lr-wk-su-now" fill="solid" tone="${over ? "bad" : toneOf(cur.name)}" aria-label="Speaking now">
          <p class="lr-wk-su-name" aria-live="polite">${cur.name}</p>
          <p class="lr-num lr-wk-su-clock" role="timer" aria-label="${over ? "Over by" : "Time left"}">${over ? "+" : ""}${clock(over ? used - limit : Math.ceil(limit - used))}</p>
          <span class="lr-wk-su-fuse" aria-hidden="true" style="--v:${Math.max(0, 100 - (100 * used) / limit)}"><i></i></span>
          <div class="lr-cluster" style="--g:.5rem">${btn({ label: c.state.run ? "Done" : used ? "Resume" : "Start", icon: c.state.run ? "check" : "play", tone: "ink", act: c.state.run ? "next" : "go" })}${c.state.run ? ibtn("pause", "Pause", { act: "pause", variant: "solid" }) : ""}${queue.length ? btn({ label: "Skip", act: "skip" }) : !c.state.run && used ? btn({ label: "Done", icon: "check", act: "next" }) : ""}</div>
        </section>` : html`<section class="lr-wk-su-now lr-wk-su-over" fill="solid" tone="mint" aria-label="Finished"><p class="lr-wk-su-name">Sit down.</p><p class="lr-num lr-wk-su-clock">${clock(sum(all.map((p) => p.secs)))}</p><p>${b.filter((x) => !x.done).length ? `${plural(b.filter((x) => !x.done).length, "blocker")} to chase.` : "Nothing blocked. Suspicious."}</p><div class="lr-cluster">${btn({ label: "Again", icon: "rotate-ccw", act: "again" })}</div></section>`}
        <div class="lr-wk-su-side">
          <ul class="lr-wk-su-queue" aria-label="Order">${[...queue, ...did].map((p, i) => html`<li data-key="${p.id}"${attrs({ "data-done": p.done })}><button type="button" class="lr-wk-su-chip" data-act="jump" title="${p.name}">${avatar(p.name, { size: "sm", deco: true })}<span>${who(p.name)}</span><small class="lr-tab">${p.done ? clock(p.secs) : i === 0 ? "next" : ""}</small></button></li>`)}</ul>
          ${queue.length > 1 ? btn({ label: "Shuffle", icon: "shuffle", variant: "ghost", size: "sm", act: "shuffle" }) : ""}
          <ul class="lr-wk-su-blocks" aria-label="Blockers">${b.map((x) => html`<li data-key="${x.id}"${attrs({ "data-done": x.done })}><button type="button" class="lr-wk-ap-tick lr-hit" role="checkbox" aria-checked="${String(x.done)}" aria-label="Unblocked: ${x.text}" data-act="clear" data-i="${x.id}">${x.done ? icon("check") : ""}</button><span>${x.who && html`<b>${who(x.who)}</b> `}${x.text}</span></li>`)}</ul>
          <form class="lr-control lr-wk-su-add">${icon("flag")}<input data-own placeholder="${cur ? `${who(cur.name)} is blocked by…` : "Anything blocked?"}" aria-label="Add a blocker" autocomplete="off"></form>
        </div>
      </div>`;
    },
    on: {
      ...acts({
        go: (c) => { floor(c, speaker(c), true); feel("success"); c.refresh(); land(c, ".lr-wk-su-now .lr-btn"); },
        pause: (c) => { bank(c); c.refresh(); land(c, ".lr-wk-su-now .lr-btn"); },
        next: (c) => { const p = speaker(c); const was = c.state.run; bank(c); p.done = true; c.state.now = null; const n = team(c).find((x) => !x.done); floor(c, n, was && n); keep(c); animate(c.$(".lr-wk-su-now"), "slide"); land(c, ".lr-wk-su-now .lr-btn"); if (!n) { confetti(c.$(".lr-wk-su-now")); c.emit("done", { people: team(c), blockers: blockers(c) }); } },
        skip: (c) => { const a = team(c); const p = speaker(c); const was = c.state.run; bank(c); a.splice(a.indexOf(p), 1); a.push(p); floor(c, a.find((x) => !x.done), was); keep(c); animate(c.$(".lr-wk-su-now"), "slide"); },
        jump: (c, t) => { const p = team(c).find((x) => x.id === byKey(c, t)); const was = c.state.run; p.done = false; floor(c, p, was); keep(c); animate(c.$(".lr-wk-su-now"), "pop"); },
        shuffle: (c) => { const els = c.$$(".lr-wk-su-queue li"); flip(els, () => { const a = team(c); const cur = speaker(c); const rest = a.filter((p) => !p.done && p !== cur); for (let i = rest.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [rest[i], rest[j]] = [rest[j], rest[i]]; } c.state.data = [...a.filter((p) => p.done), cur, ...rest]; c.state.now = cur.id; keep(c); }); },
        again: (c) => { for (const p of team(c)) { p.done = false; p.secs = 0; } c.state.now = null; keep(c); },
        clear: (c, t) => { const x = blockers(c).find((y) => y.id === t.dataset.i); x.done = !x.done; c.refresh(); },
      }),
      "submit .lr-wk-su-add": (e, t, c) => { e.preventDefault(); const i = t.querySelector("input"); const text = i.value.trim(); if (!text) return animate(t, "shake"); const p = speaker(c); blockers(c).push({ id: `b${blockers(c).length}`, who: p?.name || "", text, done: false }); i.value = ""; feel("drop"); c.refresh(); c.emit("blocker", { who: p?.name || "", text }); },
      ...quiet("input"),
    },
    setup: (c) => c.cleanup(every(250, () => { if (!c.state.run) return; const p = speaker(c); const over = heard(c, p) > Math.max(5, c.p.seconds); if (over && !c.state.warned) { feel("warn"); announce(`${p.name} is over time`); } c.state.warned = over; c.refresh(); })),
  });

  /* ── decision ─────────────────────────────────────────────────────── */
  const options = (c) => book(c, "items", () => c.p.items.map((x, i) => ({ id: `o${i}`, name: x.name || `Option ${i + 1}`, pros: split(x.pros, /\s\/\s/), cons: split(x.cons, /\s\/\s/), votes: Math.max(0, Math.round(+x.votes || 0)) })));
  define("decision", {
    host: "lr-surface",
    props: { title: "Decision", items: list("name", "pros", "cons", "votes"), value: "", by: "", on: "" },
    reflect: ["value"],
    render: (c) => {
      const o = options(c); const total = sum(o.map((x) => x.votes)); const top = Math.max(0, ...o.map((x) => x.votes)); const leaders = o.filter((x) => top && x.votes === top); const win = o.find((x) => x.name === c.p.value); const mine = c.state.mine;
      return html`<header class="lr-wk-de-head"><h3 class="lr-title" size="lg">${c.p.title}</h3><p class="lr-sub">${win ? `Settled${c.p.on ? ` on ${date(c.p.on, { day: "numeric", month: "long" })}` : ""}${c.p.by ? ` by ${c.p.by}` : ""}.` : total ? `${plural(total, "vote")} in.${leaders.length > 1 ? " A tie, naturally." : ""}` : o.length ? "No votes yet." : ""}</p></header>
      ${!o.length ? empty({ icon: "gavel", title: "Nothing to decide", text: "Enjoy it while it lasts.", tone: "plum" }) : html`<div class="lr-wk-de"${attrs({ "data-settled": Boolean(win) })}>${o.map((x) => html`<article class="lr-wk-de-opt" data-key="${x.id}"${attrs({ "data-win": x === win, "data-lead": !win && leaders.length === 1 && leaders[0] === x })} aria-label="${x.name}">
          <h4>${x.name}</h4>
          <ul class="lr-wk-de-points">${x.pros.map((p, i) => html`<li data-key="p${i}" data-pro>${icon("plus")}<span><span class="lr-sr">For: </span>${p}</span></li>`)}${x.cons.map((p, i) => html`<li data-key="c${i}" data-con>${icon("minus")}<span><span class="lr-sr">Against: </span>${p}</span></li>`)}</ul>
          <div class="lr-wk-de-foot"><span class="lr-num" aria-label="${plural(x.votes, "vote")}">${x.votes}</span>${track(total ? (100 * x.votes) / total : 0, { size: "sm", tone: "plum" })}${!win && btn({ label: mine === x.id ? "Voted" : "Vote", icon: mine === x.id ? "check" : "", size: "sm", act: "vote", pressed: mine === x.id })}</div>
          ${x === win ? html`<span class="lr-wk-de-stamp" data-key="stamp">Decided</span>` : ""}
        </article>`)}</div>
        <div class="lr-wk-de-end">${win ? btn({ label: "Reopen", icon: "undo-2", variant: "ghost", size: "sm", act: "reopen" }) : btn({ label: leaders.length === 1 ? `Decide: ${leaders[0].name}` : "Decide", icon: "stamp", tone: "ink", act: "decide", disabled: leaders.length !== 1 })}</div>`}`;
    },
    on: acts({
      vote: (c, t) => { const id = byKey(c, t); const o = options(c); const was = o.find((x) => x.id === c.state.mine); if (was) was.votes--; if (c.state.mine === id) c.state.mine = null; else { c.state.mine = id; o.find((x) => x.id === id).votes++; } keep(c); },
      decide: (c) => { const o = options(c); const w = [...o].sort((a, b) => b.votes - a.votes)[0]; c.set({ value: w.name, on: c.p.on || new Date().toISOString().slice(0, 10) }); c.refresh(); const s = c.$(".lr-wk-de-stamp"); animate(s, [{ transform: "scale(2.6) rotate(-24deg)", opacity: 0 }, { transform: "rotate(-9deg)", opacity: 1 }], { bounce: .45, ms: 520 }); setTimeout(() => feel("heavy"), still() ? 0 : 160); c.emit("change", { value: w.name }); land(c, "[data-act=reopen]"); },
      reopen: (c) => { c.set({ value: "", on: "" }); c.refresh(); c.emit("change", { value: "" }); land(c, "[data-act=decide]"); },
    }),
  });
};
