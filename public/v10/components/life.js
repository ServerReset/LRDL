/* Life: to-dos, notes, focus, habits, the day ahead and the body keeping up. */
import { define, html, raw, attrs, list, nums, oneOf } from "../core/element.js";
import { btn, ibtn, chip, head, empty, track, icon } from "../kit/parts.js";
import { range } from "../kit/controls.js";
import { linePath, areaPath, polar, scale } from "../kit/chart.js";
import { addDays } from "../kit/dates.js";
import { drag, sortable, clamp, announce, debounce } from "../core/input.js";
import { animate, flip, tween, onSeen, loop, still, confetti } from "../core/motion.js";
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
      <ul class="lr-rows lr-todo-list" aria-label="${c.p.title}">${rows.map((t) => html`<li class="lr-todo" data-key="${t.id}" ${t.done ? raw("data-done") : ""}><span class="lr-todo-bin" tone="bad" aria-hidden="true">${icon("trash-2")}</span><div class="lr-todo-face"><span class="lr-todo-check"${attrs({ tone: PRI[t.pri] })}>${check(t.done, t.label || "Untitled", { act: "done" })}</span>${c.state.edit === t.id ? html`<input class="lr-todo-edit" value="${t.label}" aria-label="Edit task">` : html`<button type="button" class="lr-todo-text" data-act="edit" data-feel="tick"><span class="lr-todo-label">${t.label}</span>${(t.due || t.at) && html`<span class="lr-meta"${attrs({ tone: !t.done && late(t.due) && "bad" })}>${[t.due && dayLabel(t.due), t.at && at(mins(t.at))].filter(Boolean).join(", ")}</span>`}</button>`}${t.subs.length > 0 && btn({ variant: "ghost", size: "sm", cls: "lr-todo-more", label: `${t.subs.filter((s) => s.on).length}/${t.subs.length}`, trail: "chevron-down", act: "more", aria: `${t.subs.filter((s) => s.on).length}/${t.subs.length} steps, ${t.label}` })}${ibtn("trash-2", `Delete ${t.label}`, { size: "sm", act: "bin", cls: "lr-todo-x" })}${ibtn("grip-vertical", `Move ${t.label}`, { size: "sm", cls: "lr-todo-grip", feel: "none" })}</div>${t.subs.length > 0 && c.state.more === t.id && html`<ul class="lr-todo-subs">${t.subs.map((s, i) => html`<li${attrs({ "data-done": s.on })}>${check(s.on, s.t, { act: "sub", i })}<span class="lr-todo-label">${s.t}</span></li>`)}</ul>`}</li>`)}</ul>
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
  const spot = (c, t) => { const n = notes(c).find((x) => x.id === t.closest(".lr-lf-note").dataset.key); const ta = t.closest(".lr-note-line")?.querySelector("textarea") || t; const i = n.lines.findIndex((l) => l.id === ta.dataset.line); return { n, i, l: n.lines[i] }; };
  const caret = (c, id, pos) => { const ta = c.$(`[data-line="${id}"]`); if (!ta) return; ta.focus(); const p = pos < 0 ? ta.value.length : pos; ta.setSelectionRange(p, p); };
  const fit = (ta) => { if (!CSS.supports("field-sizing", "content")) { ta.style.height = "auto"; ta.style.height = `${ta.scrollHeight}px`; } };
  const inkIn = (c) => { for (const n of notes(c)) for (const l of n.lines) { const ta = c.$(`[data-line="${l.id}"]`); if (ta && ta.value !== l.t) ta.value = l.t; if (ta) fit(ta); } };
  const touch = (c, n) => { n.at = Date.now(); keep(c, "input"); };
  define("note", {
    props: { text: "", items: list("text", "tone"), placeholder: "Write it down before it goes", save: "" },
    render: (c) => { const all = notes(c); const wall = c.p.items.length > 0; return html`<div class="lr-lf-notes"${attrs({ "data-wall": wall })}>${all.map((n) => html`<article class="lr-surface lr-lf-note" fill="solid" tone="${n.tone}" data-key="${n.id}" aria-label="Note"><div class="lr-note-lines">${n.lines.map((l, i) => html`<div class="lr-note-line" data-key="${l.id}"${attrs({ "data-done": l.c === true })}>${l.c !== null && check(l.c, l.t || "Item", { act: "tick" })}<textarea rows="1" data-line="${l.id}" aria-label="${i ? `Line ${i + 1}` : "Title"}" placeholder="${!i && n.lines.length === 1 ? c.p.placeholder : ""}" spellcheck="false"></textarea></div>`)}</div><footer class="lr-note-foot"><span class="lr-meta">${n.at ? (c.p.save ? "Saved" : "Edited") : ""}</span>${ibtn("list-todo", "Turn this line into a checklist", { size: "sm", act: "list" })}${ibtn("palette", "Next colour", { size: "sm", act: "tint" })}${wall && ibtn("trash-2", "Delete note", { size: "sm", act: "bin" })}</footer></article>`)}${wall && html`<button type="button" class="lr-note-add" data-act="add" data-key="add" aria-label="New note">${icon("plus")}</button>`}</div>`; },
    on: {
      ...acts({
        tick: (c, t) => { const { n, l } = spot(c, t); l.c = !l.c; touch(c, n); if (n.lines.filter((x) => x.c !== null).every((x) => x.c)) feel("success"); },
        list: (c, t) => { const n = notes(c).find((x) => x.id === t.closest(".lr-lf-note").dataset.key); let l = n.lines.find((x) => x.id === c.state.last); if (!l) { l = n.lines.at(-1); if (n.lines.length === 1 && l.t) n.lines.push(l = line("")); } l.c = l.c === null ? false : null; touch(c, n); caret(c, l.id, -1); },
        tint: (c, t) => { const el = t.closest(".lr-lf-note"); const n = notes(c).find((x) => x.id === el.dataset.key); n.tone = TINT[(TINT.indexOf(n.tone) + 1) % 6]; touch(c, n); animate(el, [{ transform: "rotate(0)" }, { transform: "rotate(-1deg) scale(1.015)" }, { transform: "none" }], { ms: 260 }); },
        bin: (c, t) => { const id = t.closest(".lr-lf-note").dataset.key; flip(c.$$(".lr-lf-note,.lr-note-add"), () => undoable(c, "Note binned", () => { c.state.data = notes(c).filter((x) => x.id !== id); })); },
        add: (c) => { const n = sheet("", TINT[notes(c).length % 6]); flip(c.$$(".lr-lf-note,.lr-note-add"), () => { notes(c).push(n); keep(c); }); animate(c.$(`[data-key="${n.id}"]`), "pop"); caret(c, n.lines[0].id, 0); },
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
    render: (c) => { const s = pomo(c); const [name, tone] = MODE[s.mode]; const on = Boolean(c.state.t?.on); dress(c, tone, "solid"); const r = s.round % c.p.rounds || (s.mode === "long" ? c.p.rounds : 0); return html`<div class="lr-duo"><div class="lr-pomo-dial"${attrs({ "data-on": on })}><svg viewBox="0 0 200 200" aria-hidden="true"><circle class="lr-pomo-plate" cx="100" cy="100" r="97"/>${TICKS}<path class="lr-pomo-pie" d=""/><circle class="lr-pomo-hub" cx="100" cy="100" r="45"/><circle class="lr-pomo-knob" r="9"/></svg><span class="lr-num lr-pomo-time"></span></div><div class="lr-pomo-side"><h3 class="lr-title" size="lg">${name}</h3><span class="lr-pomo-rounds" role="img" aria-label="${r} of ${c.p.rounds} rounds done">${Array.from({ length: clamp(c.p.rounds, 1, 12) }, (_, i) => html`<i${attrs({ "data-on": i < r, "data-now": i === r && s.mode === "focus" })}></i>`)}</span><div class="lr-cluster">${btn({ label: on ? "Pause" : "Start", icon: on ? "pause" : "play", act: "go", tone: "ink", size: "lg" })}${ibtn("skip-forward", `Skip to ${s.mode === "focus" ? "break" : "focus"}`, { act: "skip" })}</div></div></div>`; },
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
      return html`<div class="lr-duo" style="--b: 1.7fr"><div class="lr-agenda-next" aria-live="off"><p class="lr-num">${big}</p><h3 class="lr-title"><em>${small}</em> ${e?.title}</h3>${e && html`<p class="lr-sub">${at(e.a)} to ${at(e.b)}${e.place && `, ${e.place}`}</p>`}</div><div class="lr-agenda-day" style="--from:${from};--hours:${to - from}" role="list" aria-label="${c.p.title}">${Array.from({ length: to - from + 1 }, (_, i) => html`<span class="lr-agenda-hour" style="--a:${i}" aria-hidden="true">${date(new Date(2024, 0, 1, from + i), { hour: "numeric" })}</span>`)}${free.map(([a, b]) => html`<span class="lr-agenda-free" style="--a:${a / 60 - from};--b:${b / 60 - from}"><span>${span(b - a)} free</span></span>`)}${ev.map((x) => html`<div role="listitem" class="lr-agenda-slot" style="--a:${x.a / 60 - from};--b:${x.b / 60 - from};--c:${x.col};--n:${x.n}" data-key="${x.i}"><button type="button" class="lr-agenda-ev" tone="${x.tone || "sky"}" data-act="pick" data-i="${x.i}" aria-pressed="${String(e?.i === x.i)}"${attrs({ "data-past": x.b <= now, "data-short": x.b - x.a < 40 })}><span class="lr-agenda-name">${x.title}</span>${x.b - x.a >= 40 && html`<span class="lr-agenda-at">${at(x.a)}${x.place && `, ${x.place}`}</span>`}</button></div>`)}${now >= from * 60 && now <= to * 60 && html`<i class="lr-agenda-now" tone="bad" style="--a:${now / 60 - from}"></i>`}</div></div>`;
    },
    on: acts({ pick: (c, t) => { const i = +t.dataset.i; c.state.pick = c.state.pick === i ? null : i; c.refresh(); animate(c.$(".lr-agenda-next"), [{ opacity: .3, transform: "translateY(.375rem)" }, { opacity: 1, transform: "none" }], { ms: 260 }); c.emit("pick", c.p.items[i]); } }),
    setup: (c) => { const t = setInterval(() => { if (!document.hidden) c.refresh(); }, 15e3); c.on(document, "visibilitychange", () => !document.hidden && c.refresh()); return () => clearInterval(t); },
  });

  /* ── mood ─────────────────────────────────────────────────────────── */
  const feelings = (c) => book(c, "week", () => [...c.p.week.slice(-6), c.p.value].map((v) => clamp(v, 0, 100)));
  define("mood", {
    host: "lr-surface lr-lf-mood",
    props: { title: "How was today?", value: 70, week: nums([45, 30, 55, 20, 62, 85]), save: "" },
    render: (c) => { const w = feelings(c); const i = c.state.day ?? w.length - 1; const v = w[i]; dress(c, "sun", "solid"); c.el.style.setProperty("--tone", moodTone(v)); const ago = w.length - 1 - i; const ask = html`<h3 class="lr-title">${ago ? html`${ago === 1 ? "Yesterday" : date(addDays(new Date(), -ago), { weekday: "long" })} <em>was</em>` : c.p.title}</h3>`; return html`<div class="lr-duo"><div class="lr-mood-big">${face(v / 100)}</div><div class="lr-mood-pick">${ask}<p class="lr-num">${moodWord(v)}</p><div class="lr-mood-slide" style="--v:${v}"><span class="lr-mood-thumb lr-press"></span></div>${w.length > 1 && html`<div class="lr-mood-week" role="group" aria-label="This week">${w.map((x, j) => { const d = addDays(new Date(), j - w.length + 1); return html`<button type="button" class="lr-mood-day" data-act="day" data-i="${j}" aria-pressed="${String(j === i)}" aria-label="${date(d, { weekday: "long" })}, ${moodWord(x)}" style="--y:${x / 100};--tone:${moodTone(x)}">${face(x / 100)}<span aria-hidden="true">${weekday(d)}</span></button>`; })}</div>`}</div></div>`; },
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
      return html`<div class="lr-duo"><div class="lr-rings-dial"><svg viewBox="-100 -100 200 200" role="img" aria-label="${all.map((x) => `${x.name} ${Math.round((x.v / x.g) * 100)}%`).join(", ")}">${rings}</svg><div class="lr-rings-mid" aria-hidden="true"><span class="lr-num">${p ? Math.round((p.v / p.g) * 100) : `${shut}/${all.length}`}</span><span>${p ? "percent" : "closed"}</span></div></div><div class="lr-rings-keys">${all.map((x, i) => html`<button type="button" class="lr-rings-key" tone="${x.tone}" data-act="pick" data-i="${i}" aria-pressed="${String(s === i)}"><span class="lr-label"><i class="lr-dot"></i>${x.name}</span><span class="lr-rings-val"><span class="lr-num">${num(x.v)}</span> <span>/ ${num(x.g)} ${x.unit}</span></span><span class="lr-meta">${x.v >= x.g ? (x.v > x.g ? `${num(x.v - x.g)} over. Show-off.` : "Closed") : `${num(x.g - x.v)} to go`}</span></button>`)}</div></div>`;
    },
    on: acts({ pick: (c, t) => { const i = +t.dataset.i; c.state.pick = c.state.pick === i ? null : i; c.refresh(); animate(c.$(".lr-rings-mid"), "pop", { ms: 320 }); c.emit("pick", c.p.items[i]); } }),
    setup: (c) => onSeen(c.el, () => c.el.setAttribute("data-in", "")),
  });

  /* ── workout ──────────────────────────────────────────────────────── */
  const PLATES = { kg: [[25, "bad"], [20, "sky"], [15, "sun"], [10, "mint"], [5, "plum"], [2.5, "pink"], [1.25, "teal"]], lb: [[45, "bad"], [35, "sun"], [25, "mint"], [10, "sky"], [5, "plum"], [2.5, "pink"]] };
  const gym = (c) => book(c, "items", () => ({ at: 0, rest: 0, ex: c.p.items.map((x) => ({ name: x.name, sets: clamp(parseInt(x.sets) || 3, 1, 12), r: parseInt(x.reps) || 8, w: parseFloat(x.weight) || 0, log: [] })) }), { daily: true });
  const loaded = (w, bar, unit) => { let side = Math.max(0, (w - bar) / 2); const out = []; for (const [p, tone] of PLATES[unit] || PLATES.kg) while (side >= p - .001 && out.length < 9) { out.push([p, tone]); side -= p; } return out; };
  const like = (kg) => { const [n, what] = [[1, "hamster, fully clothed"], [80, "washing machine"], [450, "grand piano"], [1300, "small car"], [3000, "hippo"], [6000, "elephant"], [12000, "double-decker bus"]].filter(([k]) => kg >= k).at(-1) || [0, "good intention"]; return n ? `About one ${what}` : "Every rep counts"; };
  const rests = (c) => { const ms = c.state.t.left; const on = c.state.t.on; c.el.toggleAttribute("data-resting", on); const t = c.$(".lr-gym-clock"); if (!t) return; t.textContent = clock(Math.ceil(ms / 1000)); c.$(".lr-gym-rest .lr-track")?.style.setProperty("--v", clamp(ms / (c.p.rest * 10), 0, 100)); };
  define("workout", {
    host: "lr-surface lr-gym",
    props: { items: list("name", "sets", "reps", "weight"), rest: 90, bar: 0, unit: oneOf("kg", "lb"), save: "" },
    render: (c) => {
      const g = gym(c); const { unit } = c.p; const bar = c.p.bar || (unit === "kg" ? 20 : 45); const x = g.ex[g.at]; if (!x) return empty({ icon: "dumbbell", title: "Rest day", text: "Nothing planned. Muscles grow on the sofa.", tone: "sky" });
      const done = g.ex.every((e) => e.log.length >= e.sets); const vol = g.ex.reduce((a, e) => a + e.log.reduce((s, l) => s + l.w * l.r, 0), 0); const full = x.log.length >= x.sets; const plates = loaded(x.w, bar, unit); const resting = c.state.t?.on;
      const side = plates.map(([p, tone]) => html`<i tone="${tone}" style="--k:${Math.sqrt(p / plates[0][0]).toFixed(2)}"></i>`);
      const dial = (k, label, v, sub) => html`<div class="lr-gym-dial" role="group" aria-label="${label}">${ibtn("minus", `Less ${label.toLowerCase()}`, { act: "nudge", i: `${k}-`, variant: "solid" })}<p><span class="lr-num">${num(v)}</span> <span class="lr-meta">${sub}</span></p>${ibtn("plus", `More ${label.toLowerCase()}`, { act: "nudge", i: `${k}+`, variant: "solid" })}</div>`;
      return html`<header class="lr-between lr-head lr-gym-head"><h3 class="lr-title" size="lg">${done ? html`Done. <em>Go and eat.</em>` : x.name}</h3>${g.ex.length > 1 && html`<div class="lr-gym-nav">${ibtn("chevron-left", "Previous exercise", { act: "go", i: -1, size: "sm", disabled: !g.at })}<span class="lr-meta">${g.at + 1} of ${g.ex.length}</span>${ibtn("chevron-right", "Next exercise", { act: "go", i: 1, size: "sm", disabled: g.at === g.ex.length - 1 })}</div>`}</header>
      <div class="lr-duo">${done ? html`<div class="lr-gym-sum"><p class="lr-num" size="xl">${num(vol)}</p><p class="lr-title"><em>${unit} moved.</em> ${like(unit === "lb" ? vol * .45 : vol)}.</p></div>` : html`<div class="lr-gym-work">${x.w >= bar ? html`<div class="lr-gym-bar" role="img" aria-label="${plates.length ? `Each side: ${plates.map((p) => p[0]).join(", ")} ${unit}` : "Empty bar"}"><span class="lr-gym-side">${side.toReversed()}</span><b></b><span class="lr-gym-side">${side}</span></div><p class="lr-meta lr-gym-load">${plates.length ? `Per side ${plates.map((p) => p[0]).join(" + ")}` : "Just the bar"}</p>` : ""}<div class="lr-gym-dials">${x.w > 0 && dial("w", "Weight", x.w, unit)}${dial("r", "Reps", x.r, x.r === 1 ? "rep" : "reps")}</div></div>`}
      <div class="lr-gym-log-side"><div class="lr-gym-sets" role="group" aria-label="Sets">${Array.from({ length: Math.max(x.sets, x.log.length) }, (_, i) => { const l = x.log[i]; return html`<button type="button" class="lr-gym-set" data-act="set" data-i="${i}"${attrs({ "data-on": Boolean(l), "data-now": i === x.log.length, disabled: i > x.log.length })} aria-label="${l ? `Set ${i + 1}, ${l.r} reps${l.w ? ` at ${l.w} ${unit}` : ""}, undo` : `Log set ${i + 1}`}" data-feel="none">${l ? html`<b>${l.r}</b>${l.w > 0 && html`<span>${num(l.w)}</span>`}` : html`<b>${i + 1}</b>`}</button>`; })}</div>
      ${!done && html`<div class="lr-gym-foot">${resting ? html`<div class="lr-gym-rest" data-key="rest"><span class="lr-num lr-gym-clock" role="timer"></span>${track(100, { tone: "sky", size: "lg" })}${btn({ label: "+15s", act: "more", size: "sm" })}${btn({ label: "Skip", act: "skip", size: "sm", variant: "ghost" })}</div>` : btn({ label: full ? "Next exercise" : `Log set ${x.log.length + 1}`, trail: full && "arrow-right", act: full ? "on" : "log", tone: "accent", size: "lg", cls: "lr-gym-log", feel: "none" })}</div>`}</div></div>`;
    },
    on: acts({
      nudge: (c, t) => { const g = gym(c); const x = g.ex[g.at]; const d = t.dataset.i[1] === "+" ? 1 : -1; if (t.dataset.i[0] === "r") x.r = clamp(x.r + d, 1, 99); else { const bar = c.p.bar || (c.p.unit === "kg" ? 20 : 45); const s = x.w > bar || (x.w === bar && d > 0) ? (c.p.unit === "kg" ? 2.5 : 5) : 1; x.w = clamp(+(x.w + d * s).toFixed(2), 1, 999); } const was = c.$$(".lr-gym-side i").length; keep(c); if (c.$$(".lr-gym-side i").length !== was) { feel("heavy"); c.$$(".lr-gym-side").forEach((s, i) => animate(i ? s.lastElementChild : s.firstElementChild, [{ opacity: 0, transform: `translateX(${i ? "" : "-"}1.5rem)` }, { opacity: 1, transform: "none" }], { bounce: .35 })); } },
      go: (c, t) => { const g = gym(c); g.at = clamp(g.at + +t.dataset.i, 0, g.ex.length - 1); keep(c); },
      on: (c) => { const g = gym(c); const i = g.ex.findIndex((e) => e.log.length < e.sets); if (i >= 0) g.at = i; feel("select"); keep(c); },
      log: (c) => { const g = gym(c); const x = g.ex[g.at]; x.log.push({ w: x.w, r: x.r }); const done = g.ex.every((e) => e.log.length >= e.sets); if (!done && c.p.rest) c.state.t.start(c.p.rest * 1000); keep(c); rests(c); feel("success"); animate(c.$$(".lr-gym-set[data-on]").at(-1), [{ transform: "scale(.5)" }, { transform: "none" }], { bounce: .5, ms: 480 }); if (done) { confetti(c.el); c.emit("finish", g); } },
      set: (c, t) => { const g = gym(c); const x = g.ex[g.at]; const i = +t.dataset.i; if (i < x.log.length) { c.state.t.stop(); x.log.splice(i, 1); keep(c); rests(c); feel("tap"); } else c.$("[data-act=log]")?.click(); },
      more: (c) => { c.state.t.start(c.state.t.left + 15e3); rests(c); }, skip: (c) => { c.state.t.stop(); c.refresh(); rests(c); },
    }),
    setup: (c) => { c.state.t = countdown({ tick: () => rests(c), done: () => { c.refresh(); rests(c); feel("success"); setTimeout(() => feel("success"), 220); } }); return () => c.state.t.stop(); },
  });

  /* ── sleep ────────────────────────────────────────────────────────── */
  const STAGES = [["awake", "Awake", "rust"], ["rem", "REM", "pink"], ["light", "Light", "sky"], ["deep", "Deep", "ink"]];
  const night = (c) => { let t = 0; const ps = c.p.items.map((x) => { const k = STAGES.findIndex((s) => s[0] === String(x.stage).toLowerCase()); const m = Math.max(0, +x.minutes || 0); const o = { k: k < 0 ? 2 : k, a: t, m }; t += m; return o; }).filter((x) => x.m); const sum = STAGES.map((_, k) => ps.reduce((a, p) => a + (p.k === k ? p.m : 0), 0)); const asleep = t - sum[0]; const near = (v, want) => 1 - Math.min(1, Math.abs(v - want) / want); return { ps, t, sum, asleep, score: c.p.score || (t ? Math.round(clamp(50 * Math.min(1, asleep / 480) + 20 * near(sum[3] / t, .2) + 20 * near(sum[1] / t, .22) + 10 * (asleep / t), 0, 100)) : 0) }; };
  define("sleep", {
    host: "lr-surface lr-sleep",
    props: { items: list("stage", "minutes"), start: "23:00", score: 0 },
    render: (c) => {
      const n = night(c); dress(c, "plum", "solid"); if (!n.t) return empty({ icon: "moon", title: "No sleep recorded", text: "Either the watch was flat or you were up all night.", tone: "plum" });
      const go = mins(c.p.start) ?? 1380; const word = n.score >= 85 ? "Slept like a log" : n.score >= 70 ? "A decent night" : n.score >= 50 ? "Could be worse" : "Coffee first"; const t = c.state.at; const p = t != null && n.ps.find((x) => t < x.a + x.m) || null; const st = p && STAGES[p.k];
      return html`<div class="lr-sleep-sum"><p class="lr-num" size="xl">${n.score}</p><div><h3 class="lr-title">${word}</h3><p class="lr-sub">${span(n.asleep)} asleep</p></div></div>
      <div class="lr-sleep-night"><div class="lr-sleep-chart" dir="ltr">${n.ps.map((x, i) => { const q = n.ps[i - 1]; return html`${q && q.k !== x.k && html`<i class="lr-sleep-link" style="--x:${(x.a / n.t) * 100};--y:${Math.min(q.k, x.k)};--h:${Math.abs(q.k - x.k)}"></i>`}<i class="lr-sleep-bit" tone="${STAGES[x.k][2]}" style="--x:${(x.a / n.t) * 100};--w:${(x.m / n.t) * 100};--y:${x.k}"${attrs({ "data-on": p === x })}></i>`; })}<i class="lr-sleep-scrub" style="--x:${((t ?? 0) / n.t) * 100}"${attrs({ "data-idle": t == null })}></i></div><div class="lr-between lr-sleep-axis" dir="ltr"><span>${at(go)}</span><span class="lr-label">${p ? `${st[1]} at ${at(go + t)}` : ""}</span><span>${at(go + n.t)}</span></div></div>
      <dl class="lr-sleep-sums">${STAGES.map(([, name, tone], k) => html`<div tone="${tone}"${attrs({ "data-dim": p && p.k !== k })}><dt><i class="lr-dot"></i>${name}</dt><dd class="lr-num">${span(n.sum[k])}</dd></div>`)}</dl>`;
    },
    setup: (c) => wireSleep(c), update: (c, ch) => { if (ch.has("items")) { c.state.at = null; c.state.r?.(); wireSleep(c); } },
  });
  function wireSleep(c) { const el = c.$(".lr-sleep-chart"); if (!el) return; c.state.r = range(el, { thumb: c.$(".lr-sleep-scrub"), min: 0, max: () => night(c).t, step: 1, label: "Time of night", get: () => c.state.at ?? 0, set: (v) => { c.state.at = v; c.refresh(); }, text: (v) => { const n = night(c); const p = n.ps.find((x) => v < x.a + x.m) || n.ps.at(-1); return p ? `${at((mins(c.p.start) ?? 1380) + v)}, ${STAGES[p.k][1]}` : ""; } }); return () => c.state.r(); }

  /* ── water: the card is the glass ─────────────────────────────────── */
  const N = 36;
  const litres = (ml) => (ml >= 1000 ? [num(ml / 1000, { maximumFractionDigits: 2 }), "L"] : [num(ml), "ml"]);
  const drunk = (c) => book(c, "goal", () => ({ log: c.p.value ? [c.p.value] : [] }), { daily: true });
  const ml = (c) => drunk(c).log.reduce((a, b) => a + b, 0);
  const pour = (c, n) => { const was = ml(c); drunk(c).log.push(n); keep(c); const s = c.state.sea; for (let i = 0; i < N; i++) s.v[i] -= 46 * Math.exp(-(((i - N * .62) / 3.2) ** 2)); feel("drop"); if (was < c.p.goal && ml(c) >= c.p.goal) { confetti(c.el); feel("success"); announce("Goal reached"); } };
  const wash = (c) => { const { h, y } = c.state.sea; const wet = c.$(".lr-water-wet"); const line = c.$(".lr-water-line"); const pts = h.map((v, i) => [(i / (N - 1)) * 100, clamp(100 - y - v, -3, 103)]); wet.style.clipPath = `polygon(${pts.map((p) => `${p[0].toFixed(2)}% ${p[1].toFixed(2)}%`).join(",")},100% 100%,0 100%)`; line.setAttribute("d", y <= 0 || y >= 100 ? "" : linePath(pts)); };
  const level = (c) => clamp((ml(c) / (c.p.goal || 1)) * 100, 0, 100) * .94;
  define("water", {
    host: "lr-surface lr-water",
    props: { value: 0, goal: 2000, step: 250, big: 500, save: "" },
    render: (c) => { const v = ml(c); const [n, u] = litres(v); const left = c.p.goal - v; const say = html`<p class="lr-num" size="xl">${n}<small>${u}</small></p><p class="lr-title"><em>${left > 0 ? `${litres(left).join(" ")} to go` : left < 0 ? "and then some" : "that will do"}</em></p>`; return html`<div class="lr-water-dry">${say}</div><div class="lr-water-wet" tone="sky" aria-hidden="true" data-decor><div class="lr-water-dry">${say}</div></div><svg class="lr-water-top" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true"><path class="lr-water-line" d=""/></svg><div class="lr-water-acts">${btn({ label: litres(c.p.step).join(" "), icon: "plus", act: "sip", aria: `Add ${litres(c.p.step).join(" ")}`, feel: "none" })}${btn({ label: litres(c.p.big).join(" "), icon: "plus", act: "gulp", aria: `Add ${litres(c.p.big).join(" ")}`, feel: "none" })}${ibtn("undo-2", "Undo last drink", { act: "undo", variant: "solid", disabled: !drunk(c).log.length })}</div>`; },
    on: acts({ sip: (c) => pour(c, c.p.step), gulp: (c) => pour(c, c.p.big), undo: (c) => { drunk(c).log.pop(); keep(c); const s = c.state.sea; for (let i = 0; i < N; i++) s.v[i] += 16 * Math.cos(i / 5); } }),
    setup: (c) => {
      const sea = c.state.sea = { h: Array(N).fill(0), v: Array(N).fill(0), y: level(c), vy: 0 }; if (!still()) for (let i = 0; i < N; i++) sea.v[i] = 22 * Math.sin(i / 6); wash(c);
      let px = null; c.on(c.el, "pointermove", (e) => { const r = c.el.getBoundingClientRect(); const x = ((e.clientX - r.left) / r.width) * (N - 1); if (px !== null) { const i = Math.round(clamp(x, 0, N - 1)); const near = Math.abs((1 - (e.clientY - r.top) / r.height) * 100 - sea.y); if (near < 30) sea.v[i] += clamp((x - px) * 5, -14, 14) * (1 - near / 30); } px = x; }); c.on(c.el, "pointerleave", () => { px = null; });
      let acc = 0;
      return loop(c.el, (dt, t) => { acc = Math.min(.05, acc + dt); while (acc > 0) { acc -= 1 / 120; const { h, v } = sea; const pull = level(c) - sea.y; sea.vy += (pull * 26 - sea.vy * 5.5) / 120; sea.y += sea.vy / 120; for (let i = 0; i < N; i++) { const l = h[i ? i - 1 : 1]; const r = h[i < N - 1 ? i + 1 : N - 2]; v[i] += ((l + r - 2 * h[i]) * 900 - h[i] * 14 - v[i] * 1.5) / 120; } for (let i = 0; i < N; i++) h[i] += v[i] / 120; } const calm = sea.h; sea.h = calm.map((q, i) => q + Math.sin(t * 1.5 + i * .33) * .55 + Math.sin(t * .9 - i * .19) * .4); wash(c); sea.h = calm; });
    },
    update: (c, ch) => { if (ch.has("value")) { c.state.data = { log: c.p.value ? [c.p.value] : [] }; c.refresh(); return; } if (still()) { c.state.sea.y = level(c); wash(c); } },
  });

  /* ── meds ─────────────────────────────────────────────────────────── */
  const doses = (c) => book(c, "items", (was) => ({ left: Object.fromEntries(c.p.items.map((x) => [x.name, was?.left[x.name] ?? (x.left === "" ? null : +x.left)])), took: Object.fromEntries(bits(c.p.taken).map((k) => [k, "yes"])) }), { daily: true });
  const slots = (c) => { const by = new Map(); c.p.items.forEach((x, i) => (bits(x.times).length ? bits(x.times) : ["09:00"]).forEach((t) => { const m = mins(t) ?? 540; if (!by.has(m)) by.set(m, []); by.get(m).push({ ...x, i, key: `${x.name}@${t}`, tone: x.tone || ["rust", "sky", "sun", "mint", "plum"][i % 5] }); })); return [...by].sort((a, b) => a[0] - b[0]); };
  define("meds", {
    host: "lr-surface lr-meds",
    props: { title: "", items: list("name", "dose", "times", "left", "shape", "tone"), taken: "", now: "", save: "" },
    render: (c) => {
      const d = doses(c); const all = slots(c); if (!all.length) return empty({ icon: "pill", title: "Nothing to take", text: "An apple, perhaps.", tone: "mint" });
      const told = new Set(); const now = clockOf(c); const todo = all.map(([m, xs]) => [m, xs.filter((x) => !d.took[x.key])]).filter((x) => x[1].length); const [m0] = todo[0] || []; const wait = m0 - now;
      return html`<h3 class="lr-title" size="lg">${c.p.title || (todo.length ? (wait > 0 ? html`Next in <em>${span(wait)}</em>` : html`Due <em>${wait > -5 ? "now" : `${span(-wait)} ago`}</em>`) : html`All taken. <em>Well done.</em>`)}</h3><div class="lr-meds-slots">${all.map(([m, xs]) => html`<section class="lr-meds-slot" data-key="${m}"${attrs({ "data-next": m === m0 })} aria-label="${at(m)}"><p class="lr-title" size="sm">${at(m)}</p><ul>${xs.map((x) => { const s = d.took[x.key]; const n = d.left[x.name]; return html`<li class="lr-med" data-key="${x.key}"${attrs({ "data-state": s && (s === "skip" ? "skip" : "took") })}><button type="button" class="lr-med-pill" tone="${x.tone}" data-act="take" data-k="${x.key}" aria-pressed="${String(Boolean(s) && s !== "skip")}" aria-label="Take ${x.name}" data-feel="none">${pill(x.shape)}${icon("check")}</button><span class="lr-med-text"><span class="lr-label">${x.name}</span><span class="lr-meta">${s === "skip" ? "Skipped" : s ? (s === "yes" ? "Taken" : `Taken ${at(mins(s))}`) : x.dose}</span></span>${n != null && n <= 7 && !s && !told.has(x.name) && told.add(x.name) ? chip(n ? `${n} left` : "Refill", { tone: n < 4 ? "bad" : "sun" }) : ""}${!s ? ibtn("x", `Skip ${x.name}`, { act: "skip", size: "sm", cls: "lr-med-skip", i: x.key }) : s === "skip" ? ibtn("undo-2", `Undo skip ${x.name}`, { act: "skip", size: "sm", cls: "lr-med-skip", i: x.key }) : ""}</li>`; })}</ul></section>`)}</div>`;
    },
    on: acts({
      take: (c, t) => { const d = doses(c); const k = t.dataset.k; const name = k.slice(0, k.lastIndexOf("@")); const on = d.took[k] && d.took[k] !== "skip"; const n = d.left[name]; if (on) { delete d.took[k]; if (n != null) d.left[name]++; feel("tap"); } else { const m = clockOf(c); d.took[k] = `${String(Math.floor(m / 60) % 24).padStart(2, "0")}:${String(Math.floor(m % 60)).padStart(2, "0")}`; if (n) d.left[name]--; feel("success"); animate(t.firstElementChild, [{ transform: "none" }, { transform: "translateY(-45%) rotate(-22deg) scale(1.25)" }, { transform: "scale(.7)" }, { transform: "none" }], { ms: 520 }); if (d.left[name] === 3) toast({ text: `${name}: three left. Time to refill.`, tone: "sun", icon: "pill" }); } keep(c); },
      skip: (c, t) => { const d = doses(c); const k = t.dataset.i; if (d.took[k]) delete d.took[k]; else d.took[k] = "skip"; keep(c); },
    }),
    setup: (c) => { const t = setInterval(() => !document.hidden && c.refresh(), 3e4); return () => clearInterval(t); },
  });

  /* ── macros ───────────────────────────────────────────────────────── */
  const eaten = (c) => book(c, "items", () => c.p.items.map((x) => ({ id: uid("f"), name: x.name, kcal: +x.kcal || 0, p: +x.protein || 0, c: +x.carbs || 0, f: +x.fat || 0 })), { daily: true });
  const MACRO = [["p", "Protein", "rust", 4], ["c", "Carbs", "sun", 4], ["f", "Fat", "plum", 9]];
  define("macros", {
    host: "lr-surface lr-macros",
    props: { items: list("name", "kcal", "protein", "carbs", "fat"), goal: 2200, protein: 130, carbs: 250, fat: 75, placeholder: "Oats 320 12p 54c 6f", save: "" },
    render: (c) => {
      const d = eaten(c); const sum = (k) => d.reduce((a, x) => a + x[k], 0); const kcal = sum("kcal"); const left = c.p.goal - kcal; const goals = { p: c.p.protein, c: c.p.carbs, f: c.p.fat };
      const energy = MACRO.reduce((a, [k, , , e]) => a + sum(k) * e, 0) || 1; const fill = Math.min(100, (kcal / c.p.goal) * 100);
      return html`<div class="lr-duo"><div class="lr-macros-sum"><p class="lr-num" size="xl" data-n="${Math.abs(left)}">${num(Math.abs(Math.round(left)))}</p><p class="lr-title">kcal <em>${left >= 0 ? "left" : "over, and worth it"}</em></p><div class="lr-macros-bar" aria-hidden="true">${MACRO.map(([k, , tone, e]) => { const w = ((sum(k) * e) / energy) * fill; return w > .5 && html`<i tone="${tone}" data-key="${k}" style="--w:${w.toFixed(2)}"></i>`; })}</div><dl class="lr-macros-split">${MACRO.map(([k, name, tone]) => html`<div tone="${tone}"><dt><i class="lr-dot"></i>${name}</dt><dd><span class="lr-num">${num(Math.round(sum(k)))}</span> <span class="lr-meta">/ ${goals[k]} g</span></dd></div>`)}</dl></div><div class="lr-macros-log">${smart({ placeholder: c.p.placeholder, label: "Add food" })}<ul class="lr-rows">${d.toReversed().map((x) => html`<li class="lr-row lr-food" data-key="${x.id}"><span class="lr-row-text"><span class="lr-label">${x.name}</span><span class="lr-meta">${MACRO.map(([k]) => `${num(x[k])}${k}`).join("  ")}</span></span><span class="lr-row-trail"><span class="lr-label">${num(x.kcal)}</span>${ibtn("x", `Remove ${x.name}`, { act: "bin", size: "sm" })}</span></li>`)}</ul>${!d.length && html`<p class="lr-sub">Nothing logged. The crisps know what they did.</p>`}</div></div>`;
    },
    on: acts({ bin: (c, t) => { const id = t.closest("[data-key]").dataset.key; undoable(c, `Removed ${eaten(c).find((x) => x.id === id).name}`, () => { c.state.data = eaten(c).filter((x) => x.id !== id); }); } }),
    setup: (c) => smartOn(c, readFood, (r) => { if (!r.kcal) { toast({ text: "Add a number, like “Oats 320”", icon: "utensils", tone: "sun" }); return false; } eaten(c).push({ id: uid("f"), name: r.name || "Something", kcal: r.kcal, p: r.p, c: r.c, f: r.f }); flip(c.$$(".lr-food"), () => keep(c)); animate(c.$(".lr-food"), "drop"); feel("drop"); }),
  });

  /* ── pulse ────────────────────────────────────────────────────────── */
  const wave = (p) => [[.18, .025, 9], [.285, .009, -9], [.31, .0105, 74], [.338, .01, -20], [.56, .042, 17]].reduce((a, [m, s, h]) => a + h * Math.exp(-(((p - m) / s) ** 2) / 2), 0);
  const ZONES = [[0, "Resting", "sky"], [.5, "Warming up", "mint"], [.6, "Burning", "sun"], [.7, "Working", "rust"], [.85, "Flat out", "bad"]];
  const S = 560; const HZ = 140;
  define("pulse", {
    host: "lr-surface lr-pulse",
    props: { value: 72, age: 30, live: false, label: "" },
    render: (c) => { const v = clamp(Math.round(c.p.value), 20, 260); const top = 220 - c.p.age; const k = v / top; const z = ZONES.findLastIndex((x) => k >= x[0]); return html`<div class="lr-pulse-now"><span class="lr-pulse-heart" tone="pink">${icon("heart", { fill: true })}</span><p class="lr-num" size="xl">${v}</p><p class="lr-title"><em>${c.p.label || ZONES[z][1].toLowerCase()}</em></p></div><svg class="lr-pulse-trace" tone="pink" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true"><path/><path/></svg>${ibtn(c.state.off ? "play" : "pause", c.state.off ? "Resume trace" : "Pause trace", { act: "hold", size: "sm", cls: "lr-pulse-hold" })}<div class="lr-pulse-zones" role="img" aria-label="${ZONES[z][1]}, ${Math.round(k * 100)}% of maximum">${ZONES.map(([a, , tone], i) => { const b = ZONES[i + 1]?.[0] ?? 1; return html`<i tone="${tone}" style="--w:${i ? (b - a) * 10 : 2.5}"${attrs({ "data-on": i === z })}></i>`; })}</div>`; },
    on: acts({ hold: (c) => { c.state.off = !c.state.off; c.refresh(); } }),
    setup: (c) => {
      const buf = Array(S).fill(0); let head = 0; let ph = 0; let was = 0; let real = c.p.value; let goal = real;
      const draw = (full) => { const [a, b] = c.$$(".lr-pulse-trace path"); const p = (i, j) => buf.slice(i, j).map((y, n) => `${(((i + n) / (S - 1)) * 100).toFixed(2)} ${(78 - y).toFixed(1)}`).join("L"); a.setAttribute("d", full || head < 2 ? (full ? `M${p(0, S)}` : "") : `M${p(0, head)}`); b.setAttribute("d", full || head + 26 >= S ? "" : `M${p(head + 26, S)}`); };
      const flat = () => { const per = (60 / clamp(c.p.value, 20, 260)) * HZ; for (let i = 0; i < S; i++) buf[i] = wave(((i / per) + .1) % 1); draw(true); }; flat(); c.state.flat = flat;
      let acc = 0; c.cleanup(loop(c.el, (dt) => { if (c.state.off) return; acc += dt * HZ; while (acc >= 1) { acc--; ph += clamp(c.p.value, 20, 260) / 60 / HZ; if (ph >= 1) ph -= 1; buf[head] = wave(ph); head = (head + 1) % S; if (was < .3 && ph >= .3) animate(c.$(".lr-pulse-heart"), "bump", { ms: 240 }); was = ph; } draw(); }));
      if (c.p.live) { const t = setInterval(() => { if (document.hidden || c.state.off) return; if (Math.random() < .12) goal = clamp(real + (Math.random() - .5) * 50, 58, 178); real += (goal - real) * .18 + (Math.random() - .5) * 2; c.set({ value: Math.round(real) }); c.emit("change", c.p.value); }, 1500); c.cleanup(() => clearInterval(t)); }
    },
    update: (c) => { if (still()) c.state.flat(); },
  });

  /* ── breathe ──────────────────────────────────────────────────────── */
  const SAY = ["Breathe in", "Hold", "Breathe out", "Hold"];
  const steps = (c) => { const n = c.p.pattern.split(/[^\d.]+/).map(Number).filter((x) => x > 0); const s = n.length === 2 ? [[0, n[0]], [2, n[1]]] : n.length ? n.slice(0, 4).map((x, i) => [i, x]) : [[0, 4], [1, 7], [2, 8]]; return s; };
  const breath = (c) => {
    const s = c.state; const st = steps(c); const round = st.reduce((a, x) => a + x[1], 0); const t = (Date.now() - s.t0) / 1000; const r = Math.floor(t / round); if (r >= c.p.rounds) { rested(c, "done"); feel("success"); c.emit("finish"); return; }
    let left = t - r * round; let i = 0; while (left >= st[i][1]) left -= st[i++][1]; const [kind, len] = st[i]; const count = Math.ceil(len - left); const key = `${r}.${i}`; const orb = c.$(".lr-breathe-orb");
    if (s.key !== key) { s.key = key; orb.style.setProperty("--beat", `${len - left}s`); if (kind === 0) orb.style.setProperty("--k", 1); if (kind === 2) orb.style.setProperty("--k", 0); c.$(".lr-breathe-say").textContent = SAY[kind]; c.$(".lr-breathe-left").textContent = `${c.p.rounds - r} ${c.p.rounds - r === 1 ? "round" : "rounds"} left`; feel(kind === 1 || kind === 3 ? "tap" : "heavy"); s.n = count; } else if (s.n !== count) { s.n = count; if (kind === 0) feel("tick"); }
    c.$(".lr-breathe-n").textContent = count;
  };
  const rested = (c, state) => { const s = c.state; clearInterval(s.iv); if (state === "paused") s.t0 = Date.now() - s.t0; s.mode = state; s.key = ""; const orb = c.$(".lr-breathe-orb"); orb.style.setProperty("--beat", ".6s"); orb.style.setProperty("--k", .8); c.$(".lr-breathe-n").textContent = ""; c.refresh(); };
  define("breathe", {
    host: "lr-surface lr-breathe",
    props: { pattern: "4-7-8", rounds: 4 },
    render: (c) => { const m = c.state.mode; dress(c, "teal", "solid"); const st = steps(c); const secs = st.reduce((a, x) => a + x[1], 0) * c.p.rounds; return html`<button type="button" class="lr-breathe-orb" data-act="go" data-feel="none" aria-label="${m === "on" ? "Pause breathing" : m === "paused" ? "Carry on breathing" : "Start breathing"}"><span class="lr-breathe-bloom" aria-hidden="true">${Array.from({ length: 8 }, (_, i) => html`<i style="--i:${i}"></i>`)}</span><span class="lr-breathe-core" aria-hidden="true"><span class="lr-num lr-breathe-n" data-own></span>${m !== "on" && icon("play", { fill: true })}</span></button><div class="lr-breathe-text"><p class="lr-title" size="lg" role="status"><span class="lr-breathe-say" data-own>${m === "paused" ? "Paused" : m === "done" ? "There you go" : "Breathe"}</span></p><p class="lr-sub lr-breathe-left" data-own>${m === "on" ? "" : `${st.map((x) => x[1]).join("-")} for ${span(Math.max(1, secs / 60))}`}</p></div>`; },
    on: acts({ go: (c) => { const s = c.state; if (s.mode === "on") return rested(c, "paused"); s.t0 = s.mode === "paused" ? Date.now() - s.t0 : Date.now(); s.mode = "on"; c.refresh(); breath(c); s.iv = setInterval(() => breath(c), 100); c.emit("start"); } }),
    setup: (c) => { c.on(document, "visibilitychange", () => { if (document.hidden && c.state.mode === "on") rested(c, "paused"); }); return () => { clearInterval(c.state.iv); c.state.mode = ""; }; },
  });

  /* ── goal: a hill, and where the path is heading ──────────────────── */
  const quest = (c) => book(c, "value", () => { const h = c.p.history.length ? [...c.p.history] : [0]; if (h.at(-1) !== c.p.value) h.push(c.p.value); return { h }; });
  define("goal", {
    host: "lr-surface lr-goal",
    props: { title: "", value: 0, target: 100, unit: "", history: nums([]), since: "", by: "", step: 0, milestones: list("value", "label"), save: "" },
    render: (c) => {
      const { h } = quest(c); const p = c.p; const v = h.at(-1); const unit = /^[A-Z]{3}$/.test(p.unit); const say = (n) => (unit ? money(Math.round(n), p.unit) : `${num(n)}${p.unit && ` ${p.unit}`}`); const now = Date.now(); const since = p.since ? +toDate(p.since) : now - 30 * 864e5; const by = p.by ? +toDate(p.by) : 0; const gained = v - h[0]; const pace = gained / Math.max(1, now - since); const eta = v >= p.target ? now : pace > 0 ? now + (p.target - v) / pace : 0; const end = Math.max(by, Math.min(eta || by || now + 30 * 864e5, now + (now - since) * 4), now + 1); const X = scale(since, end, 0, 100); const lo = Math.min(h[0], ...h); const Y = scale(lo, p.target, 92, 14); const pts = h.map((y, i) => [X(since + ((now - since) * i) / Math.max(1, h.length - 1)), clamp(Y(y), 4, 96)]); const [nx, ny] = pts.at(-1); const ex = eta ? Math.min(100, X(eta)) : 100; const ey = eta ? Y(v + pace * (Math.min(end, eta) - now)) : ny;
      const days = by && eta ? Math.round((by - eta) / 864e5) : 0; const done = v >= p.target; const off = Math.abs(days) < 1 ? "right on time" : `${span0(days)} ${days > 0 ? "early" : "late"}`;
      return html`<div class="lr-duo" style="--b: 1.5fr"><div class="lr-goal-sum">${p.title && html`<h3 class="lr-title">${p.title}</h3>`}<p class="lr-num">${say(v)}</p><p class="lr-title"><em>of ${say(p.target)}</em></p><p class="lr-sub">${done ? "Done. Pick a bigger one." : !eta ? "Moving soon, surely." : html`On pace for ${date(eta, { day: "numeric", month: "long" })}${by ? `, ${off}` : ""}`}</p>${p.step > 0 && !done && btn({ label: say(p.step), icon: "plus", act: "add", tone: "accent", aria: `Add ${say(p.step)}`, feel: "none" })}</div><div class="lr-goal-hill" dir="ltr" role="img" aria-label="${Math.round((v / (p.target || 1)) * 100)}% of the way"><svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true"><path class="lr-goal-path" d="M${nx} ${ny}L${ex} ${ey}"/><path class="lr-goal-fill" d="${areaPath(pts.length > 1 ? pts : [[0, pts[0][1]], [nx, ny]], 101)}"/><path class="lr-goal-line" d="${linePath(pts.length > 1 ? pts : [[0, pts[0][1]], [nx, ny]])}"/></svg>${p.milestones.map((m) => html`<span class="lr-goal-mark" style="--y:${Y(+m.value || 0).toFixed(1)}"${attrs({ "data-on": v >= +m.value })}><span>${m.label || say(m.value)}</span></span>`)}<i class="lr-goal-you" style="--x:${nx};--y:${ny}"></i><span class="lr-goal-flag" style="--x:${done ? nx : ex};--y:${done ? ny : ey}">${icon("flag", { fill: true })}</span>${by > 0 && by < end && days < 0 && html`<i class="lr-goal-by" style="--x:${X(by)}"></i>`}</div></div>`;
    },
    on: acts({ add: (c, t) => { const q = quest(c); const was = q.h.at(-1); const v = +(was + c.p.step).toFixed(4); if (q.touched) q.h[q.h.length - 1] = v; else { q.h.push(v); q.touched = true; } const pass = [...c.p.milestones.filter((m) => was < +m.value && v >= +m.value)].at(-1); keep(c); feel("success"); animate(c.$(".lr-goal-you"), "bump", { ms: 300 }); tween(was, v, (n) => { const el = c.$(".lr-num"); const unit = /^[A-Z]{3}$/.test(c.p.unit); if (el) el.firstChild.nodeValue = unit ? money(Math.round(n), c.p.unit) : `${num(Math.round(n * 100) / 100)}${c.p.unit && ` ${c.p.unit}`}`; }, { ms: 500 }); if (v >= c.p.target && was < c.p.target) confetti(c.$(".lr-goal-flag")); else if (pass) toast({ title: pass.label || "Milestone", text: "Keep walking.", icon: "flag", tone: "mint" }); } }),
  });
  function span0(d) { d = Math.abs(d); return d >= 60 ? `${Math.round(d / 30.4)} months` : d >= 14 ? `${Math.round(d / 7)} weeks` : `${d} ${d === 1 ? "day" : "days"}`; }

  /* ── streak ───────────────────────────────────────────────────────── */
  const run0 = (c) => book(c, "days", () => { const d = [...String(c.p.days).replace(/[^01f]/g, "")]; if (!d.length) d.push("0"); let n = 0; for (let i = d.length - (d.at(-1) === "0" ? 2 : 1); i >= 0 && d[i] !== "0"; i--) n += d[i] === "1"; return { d, n: Math.max(n, c.p.value), ice: c.p.freezes, day: day() }; });
  define("streak", {
    host: "lr-surface lr-streak",
    props: { value: 0, days: "", freezes: 0, best: 0, label: "day streak", action: "Check in", save: "" },
    render: (c) => { const s = run0(c); for (let g = Math.round((toDate(day()) - toDate(s.day)) / 864e5); g > 0; g--) { if (s.d.at(-1) === "0") { if (s.ice) { s.ice--; s.d[s.d.length - 1] = "f"; } else s.n = 0; } s.d.push("0"); } s.day = day(); const today = s.d.at(-1); const lit = today !== "0"; const strip = [...Array(21).fill("0"), ...s.d].slice(-21); dress(c, "sun", "solid"); return html`<div class="lr-streak-fire"${attrs({ "data-lit": lit && s.n > 0 })}><svg viewBox="0 0 120 140" aria-hidden="true"><path class="lr-streak-out" tone="rust" d="M62 6c4 24 44 40 44 80a46 46 0 0 1-92 0c0-19 10-30 17-42 4 9 8 13 14 15-3-22 5-42 17-53Z"/><path class="lr-streak-in" d="M61 62c3 13 23 21 23 42a24 24 0 0 1-48 0c0-10 5-16 9-22 2 5 5 7 8 8-1-12 2-22 8-28Z"/></svg></div><div class="lr-streak-sum"><p class="lr-num" size="xl">${num(s.n)}</p><p class="lr-title">${c.p.label} <em>${Math.max(c.p.best, s.n) > s.n ? `best ${num(c.p.best)}` : s.n ? "your best yet" : "starts now"}</em></p></div><div class="lr-streak-strip" role="img" aria-label="Last three weeks: ${strip.filter((x) => x === "1").length} days done, ${strip.filter((x) => x === "f").length} frozen">${strip.map((x, i) => html`<span data-d="${x}"${attrs({ "data-next": x !== "0" && i < 20 && strip[i + 1] !== "0", "data-today": i === 20 })}><i>${x === "f" ? icon("snowflake") : x === "1" ? icon("check") : ""}</i>${weekday(addDays(new Date(), i - 20))}</span>`)}</div><div class="lr-cluster lr-streak-acts">${btn({ label: today === "1" ? "Done today" : today === "f" ? "Frozen today" : c.p.action, icon: today === "1" ? "check" : today === "f" ? "snowflake" : "flame", act: "in", tone: today === "0" && "ink", disabled: today !== "0", feel: "none" })}${today === "0" && s.ice > 0 && btn({ label: `Freeze (${s.ice} left)`, act: "ice", variant: "ghost", icon: "snowflake" })}</div>`; },
    on: acts({
      in: (c) => { const s = run0(c); s.d[s.d.length - 1] = "1"; s.n++; keep(c); feel("success"); animate(c.$(".lr-streak-fire"), [{ transform: "scale(.7)" }, { transform: "none" }], { bounce: .6, ms: 700 }); animate(c.$(".lr-num"), "rise"); if (s.n % 10 === 0) confetti(c.$(".lr-streak-fire")); },
      ice: (c) => { const s = run0(c); undoable(c, "Today is on ice", () => { s.d[s.d.length - 1] = "f"; s.ice--; }, "snowflake"); },
    }),
  });
};
