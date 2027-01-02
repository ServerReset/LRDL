/* Life: to-dos, notes, focus, habits, the day ahead and the body keeping up. */
import { define, html, raw, attrs, list, nums, oneOf } from "../core/element.js";
import { btn, ibtn, chip, head, empty, track, icon } from "../kit/parts.js";
import { range } from "../kit/controls.js";
import { linePath, areaPath, polar, scale } from "../kit/chart.js";
import { addDays } from "../kit/dates.js";
import { drag, sortable, clamp, announce, debounce } from "../core/input.js";
import { animate, flip, leave, tween, onSeen, loop, still, confetti, unit } from "../core/motion.js";
import { num, money, date, isoDay, toDate, clock } from "../core/format.js";
import { feel } from "../core/feel.js";
import { toast } from "../core/overlay.js";
import { book, keep, undoable, acts, dress, countdown, mins, nowMins, at, span, dayLabel, late, readTask, readFood, smart, smartOn, roam, dial, check, face, moodWord, moodTone, pill, uid } from "../kit/life.js";

const PRI = ["", "sky", "sun", "bad"];
const day = (n = 0) => isoDay(addDays(new Date(), n));
const weekday = (d, w = "narrow") => date(d, { weekday: w });
const bits = (s) => String(s || "").split(",").map((x) => x.trim()).filter(Boolean);

export default () => {
  /* ── todo ─────────────────────────────────────────────────────────── */
  const tasks = (c) => book(c, "items", () => c.p.items.map((x) => { const r = readTask(`${x.due}`); return { id: uid("t"), label: x.label, due: r.due, at: r.at, pri: clamp(+x.priority || String(x.priority).replace(/[^!]/g, "").length, 0, 3), done: /^(1|true|done|yes|x)$/i.test(x.done), sunk: /^(1|true|done|yes|x)$/i.test(x.done), subs: bits(x.subs).map((s) => ({ t: s.replace(/\*$/, ""), on: s.endsWith("*") })) }; }));
  const ofTask = (c, t) => tasks(c).find((x) => x.id === t.closest("[data-key]").dataset.key);
  const seen = (c) => { const f = c.p.filter; const d = tasks(c).filter((x) => f === "all" || (f === "done") === x.sunk || c.state.edit === x.id); return [...d.filter((x) => !x.sunk), ...d.filter((x) => x.sunk)]; };
  const drop = (c, t) => undoable(c, `Deleted “${t.label.length > 32 ? `${t.label.slice(0, 30)}…` : t.label}”`, () => { c.state.data = tasks(c).filter((x) => x !== t); });
  const settle = (c) => { const rows = c.$$(".lr-todo"); flip(rows, () => { for (const x of tasks(c)) x.sunk = x.done; keep(c); }); };
  define("todo", {
    host: "lr-surface",
    props: { title: "To do", items: list("label", "due", "priority", "done", "subs"), placeholder: "Call mum tomorrow !!", filter: oneOf("all", "open", "done"), save: "" },
    render: (c) => {
      const all = tasks(c); const open = all.filter((x) => !x.done).length; const rows = seen(c);
      return html`${head({ title: html`${c.p.title}${all.length ? html` <em>${open ? `${open} to go` : "all done"}</em>` : ""}`, trail: all.some((x) => x.done) && html`<div class="lr-cluster lr-todo-filter" role="group" aria-label="Show">${["open", "done"].map((f) => chip(f === "open" ? "Open" : "Done", { button: true, pressed: c.p.filter === f, act: "filter", i: f }))}</div>` })}
      ${smart({ placeholder: c.p.placeholder, label: "Add a task" })}
      <ul class="lr-rows lr-todo-list" aria-label="${c.p.title}">${rows.map((t) => html`<li class="lr-todo" data-key="${t.id}" ${t.done ? raw("data-done") : ""}><span class="lr-todo-bin" tone="bad" aria-hidden="true">${icon("trash-2")}</span><div class="lr-todo-face"><span class="lr-todo-check"${attrs({ tone: PRI[t.pri] })}>${check(t.done, t.label || "Untitled", { act: "done" })}</span>${c.state.edit === t.id ? html`<input class="lr-todo-edit" value="${t.label}" aria-label="Edit task">` : html`<button type="button" class="lr-todo-text" data-act="edit" data-feel="tick"><span class="lr-todo-label">${t.label}</span>${(t.due || t.at) && html`<span class="lr-meta"${attrs({ tone: !t.done && late(t.due) && "bad" })}>${[t.due && dayLabel(t.due), t.at && at(mins(t.at))].filter(Boolean).join(", ")}</span>`}</button>`}${t.subs.length > 0 && btn({ variant: "ghost", size: "sm", cls: "lr-todo-more", label: `${t.subs.filter((s) => s.on).length}/${t.subs.length}`, trail: "chevron-down", act: "more", aria: `${t.subs.filter((s) => s.on).length} of ${t.subs.length} steps, ${t.label}` })}${ibtn("trash-2", `Delete ${t.label}`, { size: "sm", act: "bin", cls: "lr-todo-x" })}${ibtn("grip-vertical", `Move ${t.label}`, { size: "sm", cls: "lr-todo-grip", feel: "none" })}</div>${t.subs.length > 0 && c.state.more === t.id && html`<ul class="lr-todo-subs">${t.subs.map((s, i) => html`<li${attrs({ "data-done": s.on })}>${check(s.on, s.t, { act: "sub", i })}<span class="lr-todo-label">${s.t}</span></li>`)}</ul>`}</li>`)}</ul>
      ${!rows.length && empty(all.length ? { icon: "list-filter", title: "Nothing here", tone: "sky" } : { icon: "check-check", title: "Nothing to do", text: "Suspicious. Add something above.", tone: "mint" })}`;
    },
    on: {
      ...acts({
        filter: (c, t) => { const rows = c.$$(".lr-todo"); flip(rows, () => { c.set({ filter: c.p.filter === t.dataset.i ? "all" : t.dataset.i }); c.refresh(); }); },
        done: (c, t) => { const x = ofTask(c, t); x.done = !x.done; if (x.done) x.subs.forEach((s) => { s.on = true; }); keep(c); clearTimeout(c.state.t); c.state.t = setTimeout(() => settle(c), still() ? 0 : 650); if (x.done && tasks(c).every((y) => y.done)) confetti(t); },
        sub: (c, t) => { const x = ofTask(c, t); const s = x.subs[t.dataset.i]; s.on = !s.on; keep(c); },
        more: (c, t) => { const x = ofTask(c, t); c.state.more = c.state.more === x.id ? "" : x.id; c.refresh(); c.$$(".lr-todo-more").forEach((b) => b.setAttribute("aria-expanded", String(b.closest("[data-key]").dataset.key === c.state.more))); c.$$(".lr-todo-subs > li").forEach((li, i) => animate(li, [{ opacity: 0, transform: "translateY(-.5rem)" }, { opacity: 1, transform: "none" }], { ms: 300, delay: i * 30 })); },
        edit: (c, t) => { c.state.edit = ofTask(c, t).id; c.refresh(); c.$(".lr-todo-edit")?.select(); },
        bin: (c, t) => drop(c, ofTask(c, t)),
      }),
      "keydown .lr-todo-edit": (e, t, c) => { if (e.key === "Enter") { e.preventDefault(); t.blur(); } if (e.key === "Escape") { e.stopPropagation(); t.value = ofTask(c, t).label; t.blur(); } },
      "input .lr-todo-edit": (e) => e.stopPropagation(), "change .lr-todo-edit": (e) => e.stopPropagation(),
      "blur .lr-todo-edit": (e, t, c) => { if (!c.state.edit) return; const x = ofTask(c, t); c.state.edit = ""; if (!t.value.trim()) return drop(c, x); if (t.value !== x.label) { const r = readTask(t.value); Object.assign(x, { label: r.label || t.value, ...(r.due && { due: r.due }), ...(r.at && { at: r.at }), ...(r.pri && { pri: r.pri }) }); keep(c); } else c.refresh(); },
    },
    setup: (c) => {
      smartOn(c, readTask, (r, text) => { tasks(c).unshift({ id: uid("t"), label: r.label || text.trim(), due: r.due, at: r.at, pri: r.pri, done: false, sunk: false, subs: [] }); if (c.p.filter === "done") c.set({ filter: "all" }); flip(c.$$(".lr-todo"), () => keep(c)); animate(c.$(".lr-todo"), "drop", { ms: 420 }); feel("drop"); });
      const ul = c.$(".lr-todo-list");
      c.cleanup(sortable(ul, ".lr-todo", { handle: ".lr-todo-grip", onDrop: ({ item, index }) => { const order = c.$$(".lr-todo").map((x) => x.dataset.key); const d = tasks(c); const vis = order.map((id) => d.find((x) => x.id === id)); let i = 0; c.state.data = d.map((x) => (order.includes(x.id) ? vis[i++] : x)); keep(c); announce(`Moved to ${index + 1}`); item.querySelector(".lr-todo-grip").focus({ preventScroll: true }); } }));
      /* swipe a row away, touch only */
      let el; let x = 0; let w = 0; let armed = false; const back = () => getComputedStyle(c.el).direction === "rtl";
      c.cleanup(drag(ul, { start: (e) => { el = e.pointerType === "mouse" || e.target.closest(".lr-todo-grip,input") ? null : e.target.closest(".lr-todo"); if (!el) return false; w = el.offsetWidth; armed = false; }, move: ({ dx }) => { x = back() ? Math.max(0, dx) : Math.min(0, dx); el.firstElementChild.style.opacity = Math.min(1, Math.abs(x) / 40); el.children[1].style.transform = `translateX(${x}px)`; const now = Math.abs(x) > w * .36; if (now !== armed) { armed = now; el.toggleAttribute("data-armed", now); feel("select"); } }, end: async ({ vx }) => { const li = el; const f = li.children[1]; const go = armed || Math.abs(vx) > .7 && Math.abs(x) > 40; if (go) { await animate(f, [{ transform: `translateX(${x}px)` }, { transform: `translateX(${Math.sign(x) * w * 1.1}px)` }], { bounce: 0, ms: 180 }).finished; f.style.visibility = "hidden"; drop(c, ofTask(c, li)); } else { f.style.transform = ""; li.firstElementChild.style.opacity = ""; animate(f, [{ transform: `translateX(${x}px)` }, { transform: "none" }], { bounce: .3 }); } } }, { axis: "x", threshold: 8 }));
      return () => clearTimeout(c.state.t);
    },
  });

  /* ── note ─────────────────────────────────────────────────────────── */
  const TINT = ["sun", "mint", "sky", "pink", "plum", "rust"];
  const line = (s) => { const m = s.match(/^\s*(?:[-*] ?)?\[( |x|)\]\s?(.*)$/i); return { id: uid("l"), t: m ? m[2] : s, c: m ? m[1].toLowerCase() === "x" : null }; };
  const sheet = (text, tone) => ({ id: uid("n"), tone, at: 0, lines: String(text).replace(/\\n/g, "\n").split("\n").map(line) });
  const notes = (c) => book(c, c.p.items.length ? "items" : "text", () => (c.p.items.length ? c.p.items.map((x, i) => sheet(x.text, x.tone || TINT[i % 6])) : [sheet(c.p.text || c.text(), c.el.getAttribute("tone") || "sun")]));
  const spot = (c, t) => { const n = notes(c).find((x) => x.id === t.closest(".lr-note").dataset.key); const ta = t.closest(".lr-note-line")?.querySelector("textarea") || t; const i = n.lines.findIndex((l) => l.id === ta.dataset.line); return { n, i, l: n.lines[i] }; };
  const caret = (c, id, pos) => { const ta = c.$(`[data-line="${id}"]`); if (!ta) return; ta.focus(); const p = pos < 0 ? ta.value.length : pos; ta.setSelectionRange(p, p); };
  const fit = (ta) => { if (!CSS.supports("field-sizing", "content")) { ta.style.height = "auto"; ta.style.height = `${ta.scrollHeight}px`; } };
  const inkIn = (c) => { for (const n of notes(c)) for (const l of n.lines) { const ta = c.$(`[data-line="${l.id}"]`); if (ta && ta.value !== l.t) ta.value = l.t; if (ta) fit(ta); } };
  const touch = (c, n) => { n.at = Date.now(); keep(c, "input"); };
  define("note", {
    props: { text: "", items: list("text", "tone"), placeholder: "Write it down before it goes", save: "" },
    render: (c) => { const all = notes(c); const wall = c.p.items.length > 0; return html`<div class="lr-notes"${attrs({ "data-wall": wall })}>${all.map((n) => html`<article class="lr-surface lr-note" fill="solid" tone="${n.tone}" data-key="${n.id}" aria-label="Note"><div class="lr-note-lines">${n.lines.map((l, i) => html`<div class="lr-note-line" data-key="${l.id}"${attrs({ "data-done": l.c === true })}>${l.c !== null && check(l.c, l.t || "Item", { act: "tick" })}<textarea rows="1" data-line="${l.id}" aria-label="${i ? `Line ${i + 1}` : "Title"}" placeholder="${!i && n.lines.length === 1 ? c.p.placeholder : ""}" spellcheck="false"></textarea></div>`)}</div><footer class="lr-note-foot"><span class="lr-meta">${n.at ? (c.p.save ? "Saved" : "Edited") : ""}</span>${ibtn("list-todo", "Turn this line into a checklist", { size: "sm", act: "list" })}${ibtn("palette", "Next colour", { size: "sm", act: "tint" })}${wall && ibtn("trash-2", "Delete note", { size: "sm", act: "bin" })}</footer></article>`)}${wall && html`<button type="button" class="lr-note-add" data-act="add" data-key="add" aria-label="New note">${icon("plus")}</button>`}</div>`; },
    on: {
      ...acts({
        tick: (c, t) => { const { n, l } = spot(c, t); l.c = !l.c; touch(c, n); if (n.lines.filter((x) => x.c !== null).every((x) => x.c)) feel("success"); },
        list: (c, t) => { const n = notes(c).find((x) => x.id === t.closest(".lr-note").dataset.key); let l = n.lines.find((x) => x.id === c.state.last); if (!l) { l = n.lines.at(-1); if (n.lines.length === 1 && l.t) n.lines.push(l = line("")); } l.c = l.c === null ? false : null; touch(c, n); caret(c, l.id, -1); },
        tint: (c, t) => { const el = t.closest(".lr-note"); const n = notes(c).find((x) => x.id === el.dataset.key); n.tone = TINT[(TINT.indexOf(n.tone) + 1) % 6]; touch(c, n); animate(el, [{ transform: "rotate(0)" }, { transform: "rotate(-1deg) scale(1.015)" }, { transform: "none" }], { ms: 260 }); },
        bin: (c, t) => { const id = t.closest(".lr-note").dataset.key; flip(c.$$(".lr-note,.lr-note-add"), () => undoable(c, "Note binned", () => { c.state.data = notes(c).filter((x) => x.id !== id); })); },
        add: (c) => { const n = sheet("", TINT[notes(c).length % 6]); flip(c.$$(".lr-note,.lr-note-add"), () => { notes(c).push(n); keep(c); }); animate(c.$(`[data-key="${n.id}"]`), "pop"); caret(c, n.lines[0].id, 0); },
      }),
      "focusin textarea": (e, t, c) => { c.state.last = t.dataset.line; },
      "change textarea": (e) => e.stopPropagation(),
      "input textarea": (e, t, c) => {
        e.stopPropagation(); const { n, l, i } = spot(c, t); const box = t.value.match(/^(?:\[\s?\]|[-*]) (.*)$/s);
        if (box && l.c === null) { l.c = false; l.t = box[1]; touch(c, n); caret(c, l.id, 0); feel("select"); return; }
        if (t.value.includes("\n")) { const [a, ...rest] = t.value.split("\n"); l.t = a; const more = rest.map((s) => ({ ...line(s), ...(l.c !== null && { c: false }) })); n.lines.splice(i + 1, 0, ...more); touch(c, n); caret(c, more.at(-1).id, -1); return; }
        l.t = t.value; fit(t); n.at = Date.now(); c.state.save();
      },
      "keydown textarea": (e, t, c) => {
        const { n, l, i } = spot(c, t); const p = t.selectionStart; const none = p === t.selectionEnd;
        if (e.key === "Enter" && !e.isComposing) { e.preventDefault(); if (l.c !== null && !l.t) { l.c = null; touch(c, n); return caret(c, l.id, 0); } const nl = { id: uid("l"), t: t.value.slice(t.selectionEnd), c: l.c === null ? null : false }; l.t = t.value.slice(0, p); n.lines.splice(i + 1, 0, nl); touch(c, n); caret(c, nl.id, 0); } else if (e.key === "Backspace" && none && !p) { if (l.c !== null) { e.preventDefault(); l.c = null; touch(c, n); caret(c, l.id, 0); } else if (i) { e.preventDefault(); const up = n.lines[i - 1]; const at = up.t.length; up.t += l.t; n.lines.splice(i, 1); touch(c, n); caret(c, up.id, at); } } else if (e.key === "ArrowUp" && none && !p && i) { e.preventDefault(); caret(c, n.lines[i - 1].id, -1); } else if (e.key === "ArrowDown" && none && p === t.value.length && n.lines[i + 1]) { e.preventDefault(); caret(c, n.lines[i + 1].id, 0); }
      },
    },
    setup: (c) => { inkIn(c); c.state.save = debounce(() => keep(c, "input"), 400); return () => { c.state.save.cancel(); }; },
    update: inkIn,
  });

  /* ── pomodoro ─────────────────────────────────────────────────────── */
  const MODE = { focus: ["Focus", "rust"], break: ["Break", "mint"], long: ["Long break", "teal"] };
  const pie = (k) => { if (k <= 0) return ""; if (k >= 1) return "M100 22A78 78 0 1 1 99.99 22Z"; const [x, y] = polar(100, 100, 78, k); return `M100 100V22A78 78 0 ${k > .5 ? 1 : 0} 1 ${x.toFixed(2)} ${y.toFixed(2)}Z`; };
  const pomo = (c) => (c.state.p ||= { mode: "focus", round: 0, mins: clamp(c.p.minutes, 1, 60) });
  const TICKS = raw(Array.from({ length: 60 }, (_, i) => { const a = polar(100, 100, i % 5 ? 88 : 85, i / 60); const b = polar(100, 100, 91, i / 60); return `<path class="lr-pomo-tick" d="M${a.map((n) => n.toFixed(1)).join(" ")}L${b.map((n) => n.toFixed(1)).join(" ")}"${i % 5 ? ' opacity=".55"' : ""}/>`; }).join(""));
  const show = (c) => {
    const s = pomo(c); const ms = c.state.t.left; const k = ms / 36e5; const [x, y] = polar(100, 100, 78, k); const d = c.$(".lr-pomo-dial"); const text = clock(Math.ceil(ms / 1000));
    d.querySelector(".lr-pomo-pie").setAttribute("d", pie(k)); d.querySelector(".lr-pomo-knob").setAttribute("transform", `translate(${x.toFixed(2)} ${y.toFixed(2)})`); c.$(".lr-pomo-time").textContent = text;
    if (c.state.t.on) document.title = `${text} ${MODE[s.mode][0]}`; else if (c.state.title) { document.title = c.state.title; c.state.title = ""; }
  };
  const phase = (c, mode, go) => { const s = pomo(c); s.mode = mode; s.mins = { focus: c.p.minutes, break: c.p.rest, long: c.p.long }[mode]; c.state.t.stop(); c.state.t.set(s.mins * 6e4); c.refresh(); if (go) run(c); };
  const run = (c) => { if (!c.state.t.left) c.state.t.set(pomo(c).mins * 6e4); c.state.title ||= document.title; c.state.t.start(); c.refresh(); };
  const hop = (c, go) => { const s = pomo(c); if (s.mode === "focus") { s.round++; phase(c, s.round % c.p.rounds ? "break" : "long", go); } else phase(c, "focus", go); };
  define("pomodoro", {
    host: "lr-surface lr-pomo",
    props: { minutes: 25, rest: 5, long: 15, rounds: 4, auto: false },
    render: (c) => { const s = pomo(c); const [name, tone] = MODE[s.mode]; const on = Boolean(c.state.t?.on); dress(c, c.p.$tone || tone, "solid"); c.el.setAttribute("tone", c.state.worn.tone || tone); const r = s.round % c.p.rounds || (s.mode === "long" ? c.p.rounds : 0); return html`<div class="lr-pomo-dial"${attrs({ "data-on": on })}><svg viewBox="0 0 200 200" aria-hidden="true"><circle class="lr-pomo-plate" cx="100" cy="100" r="97"/>${TICKS}<path class="lr-pomo-pie" d=""/><circle class="lr-pomo-hub" cx="100" cy="100" r="45"/><circle class="lr-pomo-knob" r="9"/></svg><span class="lr-num lr-pomo-time"></span></div><div class="lr-pomo-side"><h3 class="lr-title" size="lg">${name}</h3><span class="lr-pomo-rounds" role="img" aria-label="${r} of ${c.p.rounds} rounds done">${Array.from({ length: clamp(c.p.rounds, 1, 12) }, (_, i) => html`<i${attrs({ "data-on": i < r, "data-now": i === r && s.mode === "focus" })}></i>`)}</span><div class="lr-cluster">${btn({ label: on ? "Pause" : "Start", icon: on ? "pause" : "play", act: "go", tone: "ink", size: "lg" })}${ibtn("skip-forward", `Skip to ${s.mode === "focus" ? "break" : "focus"}`, { act: "skip" })}</div></div>`; },
    on: acts({ go: (c) => { if (c.state.t.on) { c.state.t.stop(); c.refresh(); } else run(c); c.emit(c.state.t.on ? "start" : "pause"); }, skip: (c) => { const on = c.state.t.on; hop(c, on && c.p.auto); } }),
    setup: (c) => {
      c.state.t = countdown({ tick: () => show(c), done: () => { const was = pomo(c).mode; hop(c, c.p.auto); c.emit("finish", { mode: was }); [0, 260, 520].forEach((t) => setTimeout(() => feel("success"), t)); animate(c.$(".lr-pomo-dial"), "wiggle", { ms: 600 }); toast(was === "focus" ? { title: "Time.", text: "Stand up. Look at something far away.", icon: "coffee", tone: "mint" } : { title: "Back to it", icon: "target", tone: "rust" }); } });
      c.state.t.set(pomo(c).mins * 6e4);
      const d = dial(c.$(".lr-pomo-dial"), { min: 1, max: 60, label: "Minutes", text: (v) => `${v} minutes`, get: () => clamp(Math.ceil(c.state.t.left / 6e4), 1, 60), set: (v, f) => { pomo(c).mins = v; c.state.t.set(v * 6e4); show(c); if (f) c.emit("change", v); } });
      c.cleanup(d); show(c);
      return () => { c.state.t.stop(); if (c.state.title) { document.title = c.state.title; c.state.title = ""; } };
    },
    update: (c, ch) => { if (["minutes", "rest", "long"].some((k) => ch.has(k))) phase(c, pomo(c).mode); show(c); },
  });

  /* ── habits ───────────────────────────────────────────────────────── */
  const habits = (c) => book(c, "items", () => c.p.items.map((x, i) => ({ name: x.name, tone: x.tone || ["rust", "sky", "mint", "plum", "sun", "pink", "teal"][i % 7], days: Object.fromEntries([...String(x.history).replace(/[^01]/g, "")].reverse().map((v, j) => [day(-j), v === "1"]).filter((v) => v[1])) })));
  const chain = (days) => { let n = 0; for (let i = days[day()] ? 0 : 1; days[day(-i)]; i++) n++; return n; };
  define("habits", {
    host: "lr-surface",
    props: { title: "Habits", items: list("name", "history", "tone"), view: oneOf("week", "month"), save: "" },
    render: (c) => {
      const all = habits(c); const month = c.p.view === "month"; const n = month ? 35 : 14; const days = Array.from({ length: n }, (_, i) => day(i - n + 1)); const today = all.filter((h) => h.days[day()]).length;
      const cells = (h, i) => html`<div class="lr-habit-days" tone="${h.tone}">${days.map((d, j) => html`<button type="button" class="lr-habit-day" data-act="day" data-i="${i}" data-d="${d}" aria-pressed="${String(Boolean(h.days[d]))}"${attrs({ "data-next": h.days[d] && h.days[days[j + 1]] && (!month || (j + 1) % 7), "data-today": j === n - 1 })} aria-label="${h.name}, ${date(d, { weekday: "long", day: "numeric", month: "long" })}" data-feel="none"></button>`)}</div>`;
      return html`${head({ title: html`${c.p.title}${all.length ? html` <em>${today === all.length ? "done for today" : `${today} of ${all.length} today`}</em>` : ""}`, trail: all.length > 0 && ibtn(month ? "columns-3" : "calendar-days", month ? "Show this week" : "Show five weeks", { act: "view", size: "sm" }) })}${all.length ? html`<div class="lr-habits" data-view="${c.p.view}">${!month && html`<div class="lr-habit lr-habit-heads" aria-hidden="true" data-key="heads"><span class="lr-habit-name"></span><div class="lr-habit-days">${days.map((d, j) => html`<span${attrs({ "data-today": j === n - 1 })}>${weekday(d)}</span>`)}</div></div>`}${all.map((h, i) => html`<div class="lr-habit" data-key="${i}"><div class="lr-habit-name"><span class="lr-label">${h.name}</span><span class="lr-meta">${chain(h.days) ? `${chain(h.days)} in a row` : "Start today"}</span></div>${cells(h, i)}</div>`)}</div>` : empty({ icon: "sprout", title: "No habits yet", text: "Good ones start small.", tone: "mint" })}`;
    },
    on: acts({
      view: (c) => { c.set({ view: c.p.view === "week" ? "month" : "week" }); c.refresh(); animate(c.$(".lr-habits"), "fade", { ms: 260 }); },
      day: (c, t) => { const h = habits(c)[t.dataset.i]; const d = t.dataset.d; const on = !h.days[d]; if (on) h.days[d] = true; else delete h.days[d]; keep(c); feel(on ? "success" : "tap"); animate(t, [{ transform: on ? "scale(.4)" : "scale(1.15)" }, { transform: "none" }], { bounce: .5, ms: 480 }); const n = chain(h.days); if (on && d === day() && n && n % 7 === 0) confetti(t); },
    }),
    setup: (c) => { c.state.r = roam(c.el, ".lr-habit-day", "[data-today]"); return c.state.r; },
    update: (c) => c.state.r.sync(),
  });

  /* ── agenda ───────────────────────────────────────────────────────── */
  const plan = (c) => { const ev = c.p.items.map((x, i) => { const a = mins(x.start); return { ...x, i, a, b: Math.max((a ?? 0) + 15, mins(x.end) ?? (a ?? 0) + 30) }; }).filter((x) => x.a != null).sort((x, y) => x.a - y.a || y.b - x.b); const free = []; let end = 0; let group = []; const close = () => { const cols = []; for (const e of group) { let k = cols.findIndex((t) => t <= e.a); if (k < 0) k = cols.length; cols[k] = e.b; e.col = k; } for (const e of group) e.n = cols.length; group = []; }; for (const e of ev) { if (group.length && e.a >= end) { close(); if (e.a - end >= 30) free.push([end, e.a]); } group.push(e); end = Math.max(end, e.b); } close(); return { ev, free, from: ev.length ? Math.floor(ev[0].a / 60) : 9, to: Math.ceil(end / 60) }; };
  const clockOf = (c) => (c.p.now ? (c.state.t0 ??= Date.now(), (mins(c.p.now) ?? 0) + (Date.now() - c.state.t0) / 6e4) : nowMins());
  define("agenda", {
    host: "lr-surface lr-agenda",
    props: { title: "Today", items: list("title", "start", "end", "tone", "place"), now: "", empty: "Nothing on. Guard it with your life." },
    render: (c) => {
      const { ev, free, from, to } = plan(c); const now = clockOf(c); if (!ev.length) return html`${head({ title: c.p.title })}${empty({ icon: "calendar-check", title: "A clear day", text: c.p.empty, tone: "mint" })}`;
      const next = ev.find((e) => e.a > now) || null; const cur = ev.filter((e) => e.a <= now && e.b > now).at(-1); const e = ev.find((x) => x.i === c.state.pick) || next || cur; const wait = e && Math.ceil(e.a - now);
      const [big, small] = !e ? ["Done", "nothing left today"] : e.b <= now ? [at(e.a), "been and gone"] : wait > 0 ? [span(wait), "until"] : [span(e.b - now), "left of"];
      return html`<div class="lr-agenda-next" aria-live="off"><p class="lr-num">${big}</p><h3 class="lr-title"><em>${small}</em> ${e?.title}</h3>${e && html`<p class="lr-sub">${at(e.a)} to ${at(e.b)}${e.place && `, ${e.place}`}</p>`}</div><div class="lr-agenda-day" style="--from:${from};--hours:${to - from}" role="list" aria-label="${c.p.title}">${Array.from({ length: to - from + 1 }, (_, i) => html`<span class="lr-agenda-hour" style="--a:${i}" aria-hidden="true">${date(new Date(2024, 0, 1, from + i), { hour: "numeric" })}</span>`)}${free.map(([a, b]) => html`<span class="lr-agenda-free" style="--a:${a / 60 - from};--b:${b / 60 - from}">${span(b - a)} free</span>`)}${ev.map((x) => html`<div role="listitem" class="lr-agenda-slot" style="--a:${x.a / 60 - from};--b:${x.b / 60 - from};--c:${x.col};--n:${x.n}" data-key="${x.i}"><button type="button" class="lr-agenda-ev" tone="${x.tone || "sky"}" data-act="pick" data-i="${x.i}" aria-pressed="${String(e?.i === x.i)}"${attrs({ "data-past": x.b <= now, "data-short": x.b - x.a < 40 })}><span class="lr-agenda-name">${x.title}</span>${x.b - x.a >= 40 && html`<span class="lr-agenda-at">${at(x.a)}${x.place && `, ${x.place}`}</span>`}</button></div>`)}${now >= from * 60 && now <= to * 60 && html`<i class="lr-agenda-now" tone="bad" style="--a:${now / 60 - from}"></i>`}</div>`;
    },
    on: acts({ pick: (c, t) => { const i = +t.dataset.i; c.state.pick = c.state.pick === i ? null : i; c.refresh(); animate(c.$(".lr-agenda-next"), [{ opacity: .3, transform: "translateY(.375rem)" }, { opacity: 1, transform: "none" }], { ms: 260 }); c.emit("pick", c.p.items[i]); } }),
    setup: (c) => { const t = setInterval(() => { if (!document.hidden) c.refresh(); }, 15e3); c.on(document, "visibilitychange", () => !document.hidden && c.refresh()); return () => clearInterval(t); },
  });

  /* ── mood ─────────────────────────────────────────────────────────── */
  const feelings = (c) => book(c, "week", () => [...c.p.week.slice(-6), c.p.value].map((v) => clamp(v, 0, 100)));
  define("mood", {
    host: "lr-surface lr-mood",
    props: { title: "How was today?", value: 70, week: nums([45, 30, 55, 20, 62, 85]), save: "" },
    render: (c) => { const w = feelings(c); const i = c.state.day ?? w.length - 1; const v = w[i]; dress(c, "sun", "solid"); c.el.style.setProperty("--tone", moodTone(v)); const ago = w.length - 1 - i; return html`<h3 class="lr-title">${ago ? html`${ago === 1 ? "Yesterday" : date(addDays(new Date(), -ago), { weekday: "long" })} <em>was</em>` : c.p.title}</h3><div class="lr-mood-big">${face(v / 100)}</div><div class="lr-mood-pick"><p class="lr-num">${moodWord(v)}</p><div class="lr-mood-slide" style="--v:${v}"><span class="lr-mood-thumb lr-press"></span></div></div>${w.length > 1 && html`<div class="lr-mood-week" role="group" aria-label="This week">${w.map((x, j) => { const d = addDays(new Date(), j - w.length + 1); return html`<button type="button" class="lr-mood-day" data-act="day" data-i="${j}" aria-pressed="${String(j === i)}" aria-label="${date(d, { weekday: "long" })}, ${moodWord(x)}" style="--y:${x / 100};--tone:${moodTone(x)}">${face(x / 100)}<span aria-hidden="true">${weekday(d)}</span></button>`; })}</div>`}`; },
    on: acts({ day: (c, t) => { c.state.day = +t.dataset.i; c.refresh(); c.state.s.sync(); } }),
    setup: (c) => { const get = () => { const w = feelings(c); return w[c.state.day ?? w.length - 1]; }; c.state.s = range(c.$(".lr-mood-slide"), { thumb: c.$(".lr-mood-thumb"), label: "Mood", get, text: moodWord, step: 1, set: (v, f) => { const w = feelings(c); const i = c.state.day ?? w.length - 1; w[i] = v; if (i === w.length - 1) c.set({ value: v }); if (f) keep(c); else { c.refresh(); c.emit("input", v); } } }); return c.state.s; },
    update: (c, ch) => { if (ch.has("value")) { const w = feelings(c); if (w.at(-1) !== c.p.value) { w[w.length - 1] = clamp(c.p.value, 0, 100); c.refresh(); } c.state.s.sync(); } },
  });

  /* ── rings ────────────────────────────────────────────────────────── */
  define("rings", {
    host: "lr-surface lr-rings",
    props: { items: list("name", "value", "goal", "unit", "tone") },
    render: (c) => {
      const all = c.p.items.slice(0, 4).map((x, i) => ({ ...x, v: +x.value || 0, g: +x.goal || 1, tone: x.tone || ["rust", "mint", "sky", "plum"][i] })); if (!all.length) return empty({ icon: "activity", title: "Nothing moving yet", text: "Your rings start with the first step.", tone: "rust" });
      const s = c.state.pick; const p = all[s]; const shut = all.filter((x) => x.v >= x.g).length; const w = all.length > 3 ? 15 : 19;
      const rings = all.map((x, i) => { const r = 98 - w / 2 - i * (w + 3.5); const k = (x.v / x.g) * 100; const over = k > 100 ? Math.min(100, k - 100) : 0; return html`<g tone="${x.tone}" data-act="pick" data-i="${i}"${attrs({ "data-dim": p && s !== i })}><circle class="lr-rings-bed" r="${r}" stroke-width="${w}"/><circle class="lr-rings-ink" r="${r}" stroke-width="${w}" pathLength="100" style="--v:${Math.min(100, k)}"/><circle class="lr-rings-arc" r="${r}" stroke-width="${w - 4}" pathLength="100" style="--v:${Math.min(100, k)}"/>${over > 1 && html`<circle class="lr-rings-ink" r="${r}" stroke-width="${w}" pathLength="100" style="--v:${over}"/><circle class="lr-rings-arc" data-over r="${r}" stroke-width="${w - 4}" pathLength="100" style="--v:${over}"/>`}</g>`; });
      return html`<div class="lr-rings-dial"><svg viewBox="-100 -100 200 200" role="img" aria-label="${all.map((x) => `${x.name} ${Math.round((x.v / x.g) * 100)}%`).join(", ")}">${rings}</svg><div class="lr-rings-mid" aria-hidden="true"><span class="lr-num">${p ? Math.round((p.v / p.g) * 100) : `${shut}/${all.length}`}</span><span>${p ? "percent" : "closed"}</span></div></div><div class="lr-rings-keys">${all.map((x, i) => html`<button type="button" class="lr-rings-key" tone="${x.tone}" data-act="pick" data-i="${i}" aria-pressed="${String(s === i)}"><span class="lr-label"><i class="lr-dot"></i>${x.name}</span><span class="lr-rings-val"><span class="lr-num">${num(x.v)}</span> <span>/ ${num(x.g)} ${x.unit}</span></span><span class="lr-meta">${x.v >= x.g ? (x.v > x.g ? `${num(x.v - x.g)} over. Show-off.` : "Closed") : `${num(x.g - x.v)} to go`}</span></button>`)}</div>`;
    },
    on: acts({ pick: (c, t) => { const i = +t.dataset.i; c.state.pick = c.state.pick === i ? null : i; c.refresh(); animate(c.$(".lr-rings-mid"), "pop", { ms: 320 }); c.emit("pick", c.p.items[i]); } }),
    setup: (c) => onSeen(c.el, () => c.el.setAttribute("data-in", "")),
  });
