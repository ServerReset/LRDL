/* Play: quizzes, learning, scores and whole games. */
import { define, html, raw, oneOf, list, attrs } from "../core/element.js";
import { btn, ibtn, chip, avatar, row, head, track, tile, empty, media, icon } from "../kit/parts.js";
import { animate, stagger, flip, height, confetti, tween, still, onSeen, onVisible, unit } from "../core/motion.js";
import { drag, roving, clamp, copy, announce, rtl } from "../core/input.js";
import { feel } from "../core/feel.js";
import { num, clock, hash, TONES, toneOf } from "../core/format.js";
import { wedge } from "../kit/chart.js";
import { rand, chance, shuffle, game, go, plural, ranks, digits, flipDigits, finish, seal, judge, scoreWord, winLine, bestMove, seeds, rounds, at } from "../kit/play.js";
import { playingCard, parseCard, cardName, DECK, SUITS } from "../kit/play-cards.js";

const AGAIN = (label = "Play again", act = "again", o = {}) => btn({ label, act, icon: "rotate-ccw", ...o });
const LETTERS = "ABCDEFGHIJKLMNOPQRSTUVWXYZ";

export default () => {
  /* ── learning ─────────────────────────────────────────────────────── */

  /* "Question|Mars, *Jupiter, Venus|Why" · two stars: pick all · "true" · "=Canberra/canberra act": typed */
  const ask = (x) => {
    let o = x.options; const right = new Set();
    if (x.answer != null && Array.isArray(o)) { [x.answer].flat().forEach((a) => right.add(typeof a === "number" ? a : o.indexOf(a))); return { ...x, o, right, kind: right.size > 1 ? "many" : "one" }; }
    if (typeof o === "string") { const t = o.trim(); if (/^(true|false)$/i.test(t)) return { ...x, o: ["True", "False"], right: new Set([/^t/i.test(t) ? 0 : 1]), kind: "one" }; if (t[0] === "=") return { ...x, o: t.slice(1).split("/").map((s) => s.trim()), right, kind: "type" }; o = t.split(/\s*,\s+/); }
    o = o.map((s, i) => { s = String(s); if (s[0] === "*") { right.add(i); return s.slice(1).trim(); } return s; }); if (!right.size) right.add(0);
    return { ...x, o, right, kind: right.size > 1 ? "many" : "one" };
  };
  const easy = (s) => String(s).normalize("NFD").replace(/\p{M}/gu, "").toLowerCase().replace(/^(the|a|an) /, "").replace(/[^\p{L}\p{N}]/gu, "");
  const quizGame = (qs, timed) => ({ qs, i: 0, got: [], pick: new Set(), typed: "", best: 0, run: 0, on: !timed, end: 0 });
  define("quiz", {
    host: "lr-surface",
    props: { title: "", items: list("q", "options", "why", "image"), seconds: 0, tone: "plum" },
    render: (c) => {
      const p = c.p; const g = game(c, ["items"], () => quizGame(c.p.items.map(ask), c.p.seconds > 0)); const n = g.qs.length;
      if (!n) return empty({ icon: "circle-help", title: p.title || "No questions yet", tone: p.tone });
      const right = g.got.filter((x) => x.ok).length;
      if (!g.on) return html`<div class="lr-quiz"><div class="lr-quiz-ask" tone="${p.tone}" fill="solid"><h3 class="lr-title" size="lg">${p.title || "Ready?"}</h3></div><div class="lr-quiz-body"><p class="lr-sub">${plural(n, "question")}, ${p.seconds} seconds each. The clock starts when you do.</p>${btn({ label: "Start", tone: "ink", size: "lg", act: "start" })}</div></div>`;
      if (g.i >= n) {
        const k = right / n; const missed = n - right;
        return finish({ num: right, of: n, title: k === 1 ? "Full marks. Insufferable." : k >= .7 ? "That went well" : k >= .4 ? "Respectable" : "We do not speak of this", text: g.best > 1 ? `Longest streak: ${g.best} in a row.` : "", acts: html`${missed > 0 && missed < n && btn({ label: missed === 1 ? "Retry the one you missed" : `Retry the ${missed} you missed`, tone: "accent", act: "retry" })}${AGAIN("Start over")}`,
          body: html`<ul class="lr-rows lr-quiz-review" role="list">${g.got.map((a, i) => html`<li>${row({ lead: html`<span class="lr-dotmark" tone="${a.ok ? "mint" : "bad"}">${icon(a.ok ? "check" : "x", { label: a.ok ? "Right" : "Wrong" })}</span>`, title: g.qs[i].q, sub: a.ok ? answerOf(g.qs[i]) : `${a.said || "No answer"}. It was ${answerOf(g.qs[i])}.` })}</li>`)}</ul>` });
      }
      const q = g.qs[g.i]; const a = g.got[g.i];
      return html`<div class="lr-quiz" data-key="play">
        <div class="lr-quiz-ask" tone="${a ? (a.ok ? "mint" : "bad") : p.tone}" fill="solid">
          <div class="lr-between"><span class="lr-pips" role="img" aria-label="Question ${g.i + 1} of ${n}, ${right} right">${n <= 20 ? g.qs.map((_, i) => html`<i${attrs({ "data-s": g.got[i] ? (g.got[i].ok ? "ok" : "no") : i === g.i ? "now" : null })}></i>`) : html`<b class="lr-tab">${g.i + 1}/${n}</b>`}</span>${p.seconds > 0 && !a ? html`<b class="lr-quiz-left lr-num lr-tab" role="timer" data-own></b>` : g.run > 1 && html`<span class="lr-label lr-quiz-run">${icon("flame")}${g.run} in a row</span>`}</div>
          ${q.image && html`<div class="lr-quiz-art">${media(q.image === "art" ? "" : q.image, "", { seed: q.q, ar: "16/9" })}</div>`}
          <h3 class="lr-title" size="lg" id="${c.id("q")}">${q.q}</h3>
        </div>
        <div class="lr-quiz-body">
          ${q.kind === "type" ? html`<form class="lr-quiz-type" data-key="t${g.i}"><div class="lr-control" size="lg"><input name="answer" aria-labelledby="${c.id("q")}" autocomplete="off" autocapitalize="off" spellcheck="false" placeholder="Type your answer"${attrs({ readonly: Boolean(a), value: a?.said })}>${a && icon(a.ok ? "check" : "x")}</div>${a && !a.ok && html`<p class="lr-label">${answerOf(q)}</p>`}</form>`
            : html`<div class="lr-quiz-opts" role="group" aria-labelledby="${c.id("q")}" data-key="o${g.i}"${attrs({ "data-short": q.o.every((s) => s.length < 15) })}>${q.o.map((s, i) => { const hit = a && q.right.has(i); const miss = a && !hit && a.pick.has(i); return html`<button type="button" class="lr-quiz-opt lr-press" data-act="pick" data-i="${i}"${attrs({ "aria-disabled": a ? "true" : null, "aria-pressed": q.kind === "many" || a ? String(g.pick.has(i)) : null, tone: hit ? "mint" : miss ? "bad" : null, "data-dim": a && !hit && !miss })}><span class="lr-quiz-key" aria-hidden="true">${hit ? icon("check") : miss ? icon("x") : g.pick.has(i) ? icon("check") : LETTERS[i % 26]}</span><span>${s}</span>${hit && raw('<span class="lr-sr">, right answer</span>')}</button>`; })}</div>`}
          <div class="lr-quiz-foot">${a ? html`<div class="lr-quiz-why" role="status"><p class="lr-label">${a.ok ? (g.run > 2 ? `${g.run} in a row. Showing off.` : "Right") : a.late ? "Out of time" : "Not quite"}</p>${q.why && html`<p class="lr-sub">${q.why}</p>`}</div>${btn({ label: g.i === n - 1 ? "See results" : "Next", trail: "arrow-right", tone: "ink", act: "next", cls: "lr-go" })}` : q.kind !== "one" && html`<p class="lr-sub">${q.kind === "many" ? "Pick every one that applies." : ""}</p>${btn({ label: "Check", tone: "ink", act: "check", disabled: q.kind === "many" && !g.pick.size })}`}</div>
        </div></div>`;
    },
    on: {
      "click [data-act=start]": (e, t, c) => { c.state.g.on = true; go(c, ".lr-quiz-opt,input"); arm(c); },
      "click [data-act=pick]": (e, t, c) => { const g = c.state.g; const i = +t.dataset.i; if (g.got[g.i]) return; if (g.qs[g.i].kind === "one") { g.pick = new Set([i]); settle(c); } else { if (!g.pick.delete(i)) g.pick.add(i); c.refresh(); } },
      "click [data-act=check]": (e, t, c) => settle(c),
      "submit .lr-quiz-type": (e, t, c) => { e.preventDefault(); if (c.state.g.got[c.state.g.i]) next(c); else settle(c); },
      "change input": (e) => e.stopPropagation(),
      "click [data-act=next]": (e, t, c) => next(c),
      "click [data-act=again]": (e, t, c) => { c.state.g = quizGame(c.p.items.map(ask), false); go(c, ".lr-quiz-opt,input"); arm(c); },
      "click [data-act=retry]": (e, t, c) => { const g = c.state.g; c.state.g = quizGame(g.qs.filter((_, i) => !g.got[i].ok), false); go(c, ".lr-quiz-opt,input"); arm(c); },
      keydown: (e, t, c) => { if (e.target.matches("input") || e.ctrlKey || e.metaKey || e.altKey) return; const k = /^[1-9]$/.test(e.key) ? e.key - 1 : /^[a-z]$/i.test(e.key) ? LETTERS.indexOf(e.key.toUpperCase()) : -1; const b = k >= 0 && c.$(`.lr-quiz-opt[data-i="${k}"]`); if (b) { e.preventDefault(); b.click(); } },
    },
    setup: (c) => { roving(c.el, ".lr-quiz-opt"); if (!c.p.seconds) return undefined; const stop = setInterval(() => tickQuiz(c), 200); return () => clearInterval(stop); },
    update: (c) => { c.$$(".lr-quiz-opt").forEach((b) => { b.tabIndex = 0; }); },
  });
  const answerOf = (q) => (q.kind === "type" ? q.o[0] : q.o.filter((_, i) => q.right.has(i)).join(", "));
  const arm = (c) => { const g = c.state.g; if (c.p.seconds > 0) { g.end = Date.now() + c.p.seconds * 1000; tickQuiz(c); } };
  const tickQuiz = (c) => { const g = c.state.g; if (!g?.end || g.got[g.i] || g.i >= g.qs.length) return; const s = Math.ceil((g.end - Date.now()) / 1000); const el = c.$(".lr-quiz-left"); if (el && el.textContent !== String(Math.max(0, s))) { el.textContent = Math.max(0, s); if (s <= 5) { animate(el, "bump", { ms: 260 }); feel("tick"); } } if (s <= 0) settle(c, true); };
  const settle = (c, late) => {
    const g = c.state.g; const q = g.qs[g.i]; const inp = c.$(".lr-quiz-type input"); const said = q.kind === "type" ? inp.value.trim() : q.o.filter((_, i) => g.pick.has(i)).join(", ");
    if (!late && !said) { animate(c.$(".lr-quiz-body"), "shake", { ms: 320 }); inp?.focus(); return; }
    const ok = !late && (q.kind === "type" ? q.o.some((x) => easy(x) === easy(said)) : g.pick.size === q.right.size && [...g.pick].every((i) => q.right.has(i)));
    g.got[g.i] = { ok, said, late, pick: new Set(g.pick) }; g.run = ok ? g.run + 1 : 0; g.best = Math.max(g.best, g.run);
    go(c, ".lr-go"); c.$(".lr-go")?.focus({ preventScroll: true }); feel(ok ? "success" : "error");
    animate(ok ? c.$(".lr-quiz-opt[tone=mint]") : c.$(".lr-quiz-opt[tone=bad]") || c.$(".lr-quiz-foot"), ok ? "bump" : "shake", { ms: 340 }); animate(c.$(".lr-quiz-why"), "rise", { ms: 360 });
    c.emit("answer", { question: q.q, said, right: ok });
  };
  const next = (c) => {
    const g = c.state.g; g.i++; g.pick = new Set(); const over = g.i >= g.qs.length; const right = g.got.filter((x) => x.ok).length;
    c.refresh(); arm(c); (c.$(over ? ".lr-finish h3" : ".lr-quiz-opt,.lr-quiz-type input"))?.focus({ preventScroll: true });
    if (over) { animate(c.$(".lr-finish .lr-num"), "pop", { bounce: .5, ms: 620 }); stagger(c.$$(".lr-quiz-review li"), "rise"); if (right / g.qs.length >= .7) { confetti(c.$(".lr-finish .lr-num")); feel("success"); } c.emit("finish", { right, of: g.qs.length, streak: g.best }); } else { announce(g.qs[g.i].q); animate(c.$(".lr-quiz-ask .lr-title"), "slide"); stagger(c.$$(".lr-quiz-opt,.lr-quiz-type"), "rise", { step: 40 }); }
  };

  /* drag right: known. drag left: again. Space turns the card */
  const deckGame = (cards) => ({ cards, left: cards.map((_, i) => i), out: [], flipped: false });
  define("flashcards", {
    props: { title: "", items: list("front", "back", "hint"), tone: "sky" },
    render: (c) => {
      const g = game(c, ["items"], () => deckGame(c.p.items)); const n = g.cards.length; if (!n) return html`<div class="lr-surface">${empty({ icon: "layers", title: c.p.title || "No cards yet", tone: c.p.tone })}</div>`;
      const again = g.out.filter((x) => !x.ok); const known = g.out.length - again.length;
      if (!g.left.length) return html`<div class="lr-surface">${finish({ num: known, of: n, title: again.length ? `${plural(again.length, "card")} to go over` : "You know the lot", text: again.length ? "Repetition is the whole trick, sadly." : "Come back tomorrow and prove it.", acts: html`${again.length > 0 && btn({ label: again.length === 1 ? "Go over that one" : `Go over those ${again.length}`, tone: "accent", act: "missed" })}${AGAIN("Start over")}` })}</div>`;
      return html`<div class="lr-fc" data-key="fc">${c.p.title && head({ title: c.p.title, trail: html`<span class="lr-label lr-tab">${g.out.length + 1} of ${n}</span>` })}
        <div class="lr-fc-pile">${g.left.slice(0, 3).map((i, k) => html`<div class="lr-fc-card" data-key="${i}" data-k="${k}"${attrs({ role: k ? null : "button", tabindex: k ? null : "0", "aria-hidden": k ? "true" : null, "aria-label": k ? null : g.flipped ? `Answer: ${g.cards[i].back}` : `${g.cards[i].front}. Press space to turn.`, "data-flip": !k && g.flipped })} data-feel="none"><div class="lr-fc-in"><div class="lr-fc-face lr-surface"><p class="lr-title"${attrs({ "data-long": g.cards[i].front.length > 26 })}>${g.cards[i].front}</p>${g.cards[i].hint && html`<p class="lr-sub">${g.cards[i].hint}</p>`}</div><div class="lr-fc-face lr-fc-back lr-surface" tone="${c.p.tone}" fill="solid"><p class="lr-title"${attrs({ "data-long": g.cards[i].back.length > 26 })}>${g.cards[i].back}</p></div></div><span class="lr-stamp" data-side="no" tone="bad" aria-hidden="true">Again</span><span class="lr-stamp" data-side="yes" tone="mint" aria-hidden="true">Got it</span></div>`)}</div>
        <div class="lr-fc-foot">${btn({ label: "Again", act: "no", cls: "lr-fc-no", i: again.length })}${g.out.length > 0 ? ibtn("undo-2", "Undo", { act: "undo" }) : ibtn("refresh-cw", "Turn the card", { act: "turn" })}${btn({ label: "Got it", act: "yes", tone: "mint" })}</div>${track((g.out.length / n) * 100, { tone: c.p.tone, size: "sm", label: "Cards done" })}</div>`;
    },
    on: {
      "click .lr-fc-card[data-k='0']": (e, t, c) => turn(c), "click [data-act=turn]": (e, t, c) => turn(c),
      "click [data-act=yes]": (e, t, c) => sort(c, true), "click [data-act=no]": (e, t, c) => sort(c, false),
      "click [data-act=undo]": (e, t, c) => { const g = c.state.g; const o = g.out.pop(); g.left.unshift(o.i); g.flipped = false; go(c, ".lr-fc-card"); animate(c.$(".lr-fc-card[data-k='0']"), [{ transform: `translateX(${o.ok ? 120 : -120}%) rotate(${o.ok ? 20 : -20}deg)` }, { transform: "none" }], { ms: 420, bounce: .15 }); },
      "click [data-act=again]": (e, t, c) => { c.state.g = deckGame(c.p.items); go(c, ".lr-fc-card"); },
      "click [data-act=missed]": (e, t, c) => { const g = c.state.g; c.state.g = deckGame(g.out.filter((x) => !x.ok).map((x) => g.cards[x.i])); go(c, ".lr-fc-card"); },
      "keydown .lr-fc-card": (e, t, c) => { if (e.key === " " || e.key === "Enter") { e.preventDefault(); turn(c); } else if (e.key === "ArrowRight") { e.preventDefault(); sort(c, true); } else if (e.key === "ArrowLeft") { e.preventDefault(); sort(c, false); } },
    },
    setup: (c) => drag(c.el, {
      start: (e) => { if (!e.target.closest(".lr-fc-card[data-k='0']")) return false; },
      move: ({ dx, dy }) => { const t = c.$(".lr-fc-card[data-k='0']"); if (!t) return; const w = t.offsetWidth; const was = t.dataset.lean; const k = dx / (w * .3); t.style.transform = `translate(${dx}px,${dy * .25}px) rotate(${(dx / w) * 16}deg)`; t.style.setProperty("--yes", clamp(k, 0, 1)); t.style.setProperty("--no", clamp(-k, 0, 1)); t.dataset.lean = k >= 1 ? "yes" : k <= -1 ? "no" : ""; if (t.dataset.lean !== (was || "")) feel("tick"); },
      end: ({ dx, vx }) => { const t = c.$(".lr-fc-card[data-k='0']"); if (!t) return; const w = t.offsetWidth; const throwIt = Math.abs(dx) > w * .3 || (Math.abs(vx) > .55 && Math.sign(vx) === Math.sign(dx)); delete t.dataset.lean; if (throwIt) sort(c, dx > 0, t.style.transform); else { const from = t.style.transform; t.style.cssText = ""; animate(t, [{ transform: from }, { transform: "none" }], { bounce: .4, ms: 480 }); } },
    }, { axis: "x" }),
  });
  const turn = (c) => { const g = c.state.g; g.flipped = !g.flipped; c.refresh(); feel("toggle"); announce(g.flipped ? g.cards[g.left[0]].back : g.cards[g.left[0]].front); };
  const sort = (c, ok, from = "none") => {
    const g = c.state.g; const el = c.$(".lr-fc-card[data-k='0']"); if (!el) return; const focus = el === document.activeElement;
    const ghost = el.cloneNode(true); for (const a of ["role", "tabindex", "aria-label", "data-k"]) ghost.removeAttribute(a); ghost.inert = true; ghost.setAttribute("aria-hidden", "true"); ghost.dataset.gone = ""; ghost.style.cssText = `--yes:${+ok};--no:${+!ok}`; ghost.__lr = true;
    const i = g.left.shift(); g.out.push({ i, ok }); g.flipped = false; feel(ok ? "success" : "drop"); c.refresh(); c.emit("sort", { card: g.cards[i], known: ok });
    const pile = c.$(".lr-fc-pile"); if (pile && !still()) { pile.append(ghost); animate(ghost, [{ transform: from, opacity: 1 }, { transform: `translate(${ok ? 130 : -130}%, 8%) rotate(${ok ? 24 : -24}deg)`, opacity: 0 }], { ms: 420, bounce: 0 }).finished.finally(() => ghost.remove()); }
    if (focus) c.$(".lr-fc-card[data-k='0']")?.focus({ preventScroll: true });
    if (!g.left.length) { const known = g.out.filter((x) => x.ok).length; animate(c.$(".lr-finish .lr-num"), "pop", { bounce: .5, ms: 600 }); c.$(".lr-finish h3").focus({ preventScroll: true }); if (known === g.cards.length) confetti(c.$(".lr-finish .lr-num")); c.emit("finish", { known, of: g.cards.length }); } else if (c.$(".lr-fc-card[data-k='0']")) announce(g.cards[g.left[0]].front);
  };

  /* "#Section" rows start a section. Lessons unlock in order unless open */
  define("course", {
    host: "lr-surface",
    props: { title: "", items: list("title", "length", "state", "href"), value: 0, tone: "mint", open: false },
    reflect: ["value"],
    render: (c) => {
      const p = c.p; const g = lessons(c); const n = g.all.length; if (!n) return empty({ icon: "graduation-cap", title: p.title || "No lessons yet", text: "They will line up here.", tone: p.tone });
      const done = g.done.size; const cur = g.all[g.cur]; const pct = Math.round((done / n) * 100); const all = done === n;
      return html`<div class="lr-course"><div class="lr-course-now" tone="${p.tone}" fill="solid"><p class="lr-num" size="xl">${pct}<small>%</small></p><div class="lr-stack" style="--g:.25rem"><h3 class="lr-title">${p.title || "Course"}</h3><p class="lr-sub">${all ? "Finished. Every last lesson." : `${done} of ${plural(n, "lesson")} done`}</p></div>${!all && html`<div class="lr-course-next"><p class="lr-label">${cur.title}</p>${btn({ label: g.live ? "Mark it done" : done ? "Resume" : "Start", icon: g.live ? "check" : "play", href: !g.live && cur.href, tone: "ink", act: "go" })}</div>`}</div>
        <ol class="lr-course-list" role="list">${g.sections.map((s) => html`<li>${s.title && html`<h4 class="lr-between"><span>${s.title}</span><span class="lr-meta lr-tab">${s.items.filter((x) => g.done.has(x.i)).length}/${s.items.length}</span></h4>`}<ol role="list">${s.items.map((x) => { const ok = g.done.has(x.i); const shut = !ok && x.i !== g.cur && !p.open && (x.state === "locked" || x.i > g.next); return html`<li class="lr-lesson"${attrs({ "data-done": ok })}><button type="button" class="lr-option" data-act="pick" data-i="${x.i}"${attrs({ "aria-current": x.i === g.cur && !all ? "step" : null, "aria-disabled": shut ? "true" : null, tone: p.tone })}><span class="lr-lesson-dot" aria-hidden="true">${icon(ok ? "check" : shut ? "lock" : x.i === g.cur ? "play" : "circle")}</span><span>${x.title}${ok ? raw('<span class="lr-sr">, done</span>') : shut ? raw('<span class="lr-sr">, locked</span>') : ""}</span>${x.length && html`<span class="lr-meta">${x.length}</span>`}</button></li>`; })}</ol></li>`)}</ol></div>`;
    },
    on: {
      "click [data-act=pick]": (e, t, c) => { if (t.getAttribute("aria-disabled") === "true") { animate(t, "shake", { ms: 300 }); feel("warn"); return; } const g = c.state.g; g.cur = +t.dataset.i; g.live = false; c.refresh(); },
      "click [data-act=go]": (e, t, c) => { const g = c.state.g; const was = g.all[g.cur]; if (!g.live) { g.live = true; c.refresh(); c.emit("open", { lesson: was.title, index: g.cur }); return; } g.done.add(g.cur); g.live = false; g.next = nextUp(g); g.cur = Math.min(g.next, g.all.length - 1); g.mine = g.done.size; c.set({ value: g.done.size }); c.refresh(); feel("success"); animate(c.$(".lr-course-now .lr-num"), "bump", { ms: 380 }); animate(c.$(`.lr-option[data-i="${was.i}"] .lr-lesson-dot`), "pop", { bounce: .6 }); c.emit("change", { done: g.done.size, of: g.all.length, lesson: was.title }); if (g.done.size === g.all.length) { confetti(c.$(".lr-course-now .lr-num")); c.$(".lr-option")?.focus({ preventScroll: true }); c.emit("finish"); } },
    },
  });
  const nextUp = (g) => { const i = g.all.findIndex((x) => !g.done.has(x.i)); return i < 0 ? g.all.length : i; };
  const lessons = (c) => {
    const g = game(c, ["items"], () => { const sections = []; const all = []; for (const x of c.p.items) { if (x.title?.[0] === "#") { sections.push({ title: x.title.slice(1).trim(), items: [] }); continue; } if (!sections.length) sections.push({ title: "", items: [] }); const l = { ...x, i: all.length }; all.push(l); sections.at(-1).items.push(l); } return { sections, all, done: new Set(all.filter((x) => x.state === "done").map((x) => x.i)), mine: null, live: false }; });
    if (c.p.value && g.mine !== c.p.value) { g.done = new Set(g.all.slice(0, c.p.value).map((x) => x.i)); g.mine = c.p.value; g.cur = null; }
    if (g.cur == null) { g.next = nextUp(g); g.cur = Math.min(g.next, g.all.length - 1); }
    return g;
  };

  /* ── standing ─────────────────────────────────────────────────────── */

  define("leaderboard", {
    host: "lr-surface",
    props: { title: "", items: list("name", "score", "src"), you: "", unit: "", max: 8, step: 0 },
    render: (c) => {
      const p = c.p; const g = game(c, ["items"], () => ({ s: c.p.items.map((x, i) => ({ ...x, i, score: +x.score || 0 })), open: false }));
      const all = [...g.s].sort((a, b) => b.score - a.score || a.i - b.i); const r = ranks(all.map((x) => x.score)); all.forEach((x, i) => { x.r = r[i]; });
      if (!all.length) return html`${head({ title: p.title })}${empty({ icon: "trophy", title: "Nobody on the board", text: "First place is there for the taking." })}`;
      const pod = all.length > 2 ? 3 : 0; const rest = all.slice(pod); const mine = rest.findIndex((x) => x.name === p.you); const room = Math.max(1, p.max - pod); const cut = !g.open && rest.length > room;
      const keep = rest.filter((_, i) => !cut || (mine < room ? i < room : i < room - 2 || Math.abs(i - mine) < 1)); const hit = (x) => attrs({ "data-you": x.name === p.you && p.you, "aria-current": x.name === p.you && p.you ? "true" : null });
      const tag = p.step ? "button" : "div"; const act = (x) => (p.step ? attrs({ type: "button", "data-act": "add", "data-i": x.i, "aria-label": `${x.name}, ${num(x.score)}, place ${x.r}. Add ${p.step}` }) : "");
      return html`${head({ title: p.title })}<div class="lr-lb"><ol class="lr-podium" role="list"${attrs({ hidden: !pod })}>${all.slice(0, pod).map((x, i) => html`<li data-key="p${x.i}" data-r="${x.r}" data-at="${i}"${hit(x)}><${raw(tag)} class="lr-podium-in"${act(x)}>${avatar(x.name, { src: x.src, size: "lg", deco: true })}<span class="lr-label lr-podium-name">${x.name}</span><span class="lr-podium-step" tone="${["sun", "sky", "rust"][x.r - 1] || "rust"}" fill="solid"><b class="lr-num">${x.r}</b><span class="lr-label lr-tab">${num(x.score)}${p.unit && html` <span>${p.unit}</span>`}</span></span></${raw(tag)}></li>`)}</ol>
        ${rest.length > 0 && html`<ol class="lr-rows lr-lb-rest" role="list">${keep.map((x, i) => html`<li data-key="r${x.i}"${attrs({ "data-gap": i && all.indexOf(x) - all.indexOf(keep[i - 1]) > 1 })}${hit(x)}><${raw(tag)} class="lr-row"${act(x)}><b class="lr-lb-r lr-num">${x.r}</b>${avatar(x.name, { src: x.src, size: "sm", deco: true })}<span class="lr-row-text"><span class="lr-label">${x.name}</span></span><span class="lr-row-trail lr-tab lr-label">${num(x.score)}</span></${raw(tag)}></li>`)}${(cut || g.open) && html`<li data-key="more">${btn({ label: g.open ? "Show fewer" : `Show all ${all.length}`, variant: "ghost", size: "sm", act: "more" })}</li>`}</ol>`}</div>`;
    },
    on: {
      "click [data-act=more]": (e, t, c) => height(c.el, () => { c.state.g.open = !c.state.g.open; c.refresh(); }),
      "click [data-act=add]": (e, t, c) => c.el.add(c.state.g.s[t.dataset.i].name, c.p.step),
    },
    methods: {
      add(c, name, n = 1) {
        const x = c.state.g.s.find((y) => y.name === name); if (!x) return; const was = x.r; const focus = c.el.contains(document.activeElement) ? document.activeElement.dataset.i : null;
        flip(c.$$("[data-key]:not(.lr-digit)"), () => { x.score += n; c.refresh(); }, { bounce: .25, ms: 520 });
        if (focus) c.$(`[data-act=add][data-i="${focus}"]`)?.focus({ preventScroll: true }); if (x.r < was) { feel("success"); announce(`${x.name} moves up to ${x.r}`); } c.emit("change", { name, score: x.score, rank: x.r });
      },
    },
  });

  define("achievement", {
    host: "lr-surface",
    props: { title: "First light", text: "", icon: "trophy", tone: "sun", value: 0, max: 1, locked: false, date: "" },
    reflect: ["value"],
    render: (c) => {
      const p = c.p; const on = !p.locked && p.value >= p.max; const pct = clamp((p.value / (p.max || 1)) * 100, 0, 100); const state = p.locked ? "locked" : on ? "on" : "part";
      return html`<div class="lr-ach" data-state="${state}" tone="${p.tone}"><button type="button" class="lr-ach-medal" data-act="spin" data-feel="none" aria-label="${p.title}: ${p.locked ? "locked" : on ? "unlocked" : `${num(p.value)} of ${num(p.max)}`}"${attrs({ "aria-disabled": on ? null : "true" })}><svg class="lr-ach-tails" viewBox="0 0 100 50" aria-hidden="true"><path d="M30 0 14 40l15-4 9 12L52 8Z"/><path d="M70 0l16 40-15-4-9 12L48 8Z"/></svg>${state === "part" && html`<svg class="lr-ach-ring" viewBox="0 0 100 100" aria-hidden="true"><circle cx="50" cy="50" r="46" pathLength="100"/><circle cx="50" cy="50" r="46" pathLength="100" style="--v:${pct}"/></svg>`}${seal(p.locked ? "lock" : p.icon)}</button>
        <div class="lr-stack lr-ach-text"><h3 class="lr-title">${p.title}</h3>${p.text && html`<p class="lr-sub">${p.text}</p>`}<p class="lr-label lr-tab">${p.locked ? "Locked" : on ? p.date || "Unlocked" : `${num(p.value)} of ${num(p.max)}`}</p></div></div>`;
    },
    on: {
      "click [data-act=spin]": (e, t, c) => { if (t.getAttribute("aria-disabled")) animate(t, "wiggle", { ms: 320 }); else spin(c); },
      "pointermove .lr-ach": (e, t, c) => { if (e.pointerType !== "mouse" || still()) return; const m = c.$(".lr-seal"); const r = m.getBoundingClientRect(); const d = (v, k) => clamp(v / (r.width * 2), -1, 1) * k; m.style.transform = `rotateY(${d(e.clientX - r.left - r.width / 2, 26)}deg) rotateX(${d(r.top + r.height / 2 - e.clientY, 26)}deg)`; },
      pointerleave: (e, t, c) => { if (e.target === c.el) { const m = c.$(".lr-seal"); if (m) m.style.transform = ""; } },
    },
    setup: (c) => { c.state.on = c.$(".lr-ach")?.dataset.state === "on"; },
    update: (c) => { const on = c.$(".lr-ach").dataset.state === "on"; if (on && !c.state.on) { spin(c, true); confetti(c.$(".lr-ach-medal")); feel("success"); announce(`Unlocked: ${c.p.title}`); c.emit("unlock", { title: c.p.title }); } c.state.on = on; },
  });
  const spin = (c, big) => { const m = c.$(".lr-seal"); m.style.transform = ""; feel("toggle"); animate(m, [{ transform: `rotateY(0) scale(${big ? .4 : 1})` }, { transform: `rotateY(${big ? 1080 : 360}deg) scale(1)` }], { ms: big ? 1500 : 1000, bounce: .15 }); const s = c.$(".lr-seal-shine"); s.removeAttribute("data-go"); void s.offsetWidth; s.setAttribute("data-go", ""); };

  /* level n to n+1 costs n × base */
  const levelOf = (xp, base) => { let lv = 1; let left = Math.max(0, xp); while (left >= lv * base && lv < 9999) { left -= lv * base; lv++; } return { lv, left, need: lv * base }; };
  define("xp", {
    host: "lr-surface",
    props: { title: "", value: 0, base: 200, tone: "plum", unit: "XP" },
    reflect: ["value"],
    render: (c) => { const l = levelOf(c.state.shown ?? c.p.value, Math.max(1, c.p.base)); return html`<div class="lr-xp" tone="${c.p.tone}">${seal("", l.lv)}<div class="lr-xp-body"><div class="lr-between"><h3 class="lr-title">${c.p.title || `Level ${l.lv}`}</h3><span class="lr-label lr-tab lr-xp-n">${num(Math.floor(l.left))}<span class="lr-meta"> / ${num(l.need)} ${c.p.unit}</span></span></div>${track((l.left / l.need) * 100, { size: "lg", label: `Level ${l.lv}, progress to level ${l.lv + 1}` })}<p class="lr-sub">${num(Math.ceil(l.need - l.left))} ${c.p.unit} to level ${l.lv + 1}</p></div></div>`; },
    setup: (c) => { c.state.shown = c.p.value; },
    update: (c, ch) => {
      if (!ch.has("value")) return; c.state.stop?.(); const from = c.state.from ?? c.state.shown; const to = c.p.value; let lv = levelOf(from, c.p.base).lv; if (from === to) return; c.$(".lr-xp").dataset.live = "";
      c.state.stop = tween(from, to, (v) => { c.state.shown = c.state.from = v; c.refresh(); const now = levelOf(v, c.p.base).lv; if (now > lv) { lv = now; animate(c.$(".lr-seal"), [{ transform: "scale(1)" }, { transform: "scale(1.28) rotate(14deg)" }, { transform: "none" }], { ms: 460 }); confetti(c.$(".lr-seal"), { count: 26 }); feel("success"); c.emit("levelup", { level: now }); announce(`Level ${now}`); } if (v === to) { c.state.from = undefined; delete c.$(".lr-xp").dataset.live; } }, { ms: 1100 + 200 * (levelOf(to, c.p.base).lv - lv) });
    },
    methods: { gain: (c, n) => c.set({ value: c.p.value + n }) },
  });

  define("scoreboard", {
    host: "lr-surface",
    props: { title: "", items: list("name", "score", "tone", "sets"), to: 0, by: 1, sets: 1, step: 1 },
    render: (c) => {
      const p = c.p; const g = game(c, ["items"], () => { const t = c.p.items.length ? c.p.items : [{ name: "Home" }, { name: "Away" }]; return { t: t.map((x, i) => ({ name: x.name, tone: x.tone || ["sky", "rust", "sun", "mint", "plum", "pink", "teal"][i % 7], n: +x.score || 0, sets: +x.sets || 0 })), past: [] }; });
      const w = champ(c, g); const need = Math.ceil(p.sets / 2);
      return html`${p.title && html`<div class="lr-sb-top"><h3 class="lr-title">${p.title}</h3></div>`}<div class="lr-sb"${attrs({ "data-n": Math.min(3, g.t.length) })}>${g.t.map((x, i) => html`<div class="lr-sb-team" tone="${x.tone}" fill="solid"${attrs({ "data-won": w === i, "data-lost": w >= 0 && w !== i })}><button type="button" class="lr-sb-add" data-act="add" data-i="${i}" aria-label="${x.name}: ${num(x.n)}. Add ${plural(p.step, "point")}"${attrs({ disabled: w >= 0 })}></button><p class="lr-title lr-sb-name">${x.name}</p>${digits(x.n)}<div class="lr-sb-foot">${w === i ? html`<span class="lr-label">${icon("trophy")}Winner</span>` : p.sets > 1 ? html`<span class="lr-sb-sets" role="img" aria-label="${plural(x.sets, "set")} won">${Array.from({ length: need }, (_, k) => html`<i${attrs({ "data-on": k < x.sets })}></i>`)}</span>` : ""}${w < 0 && ibtn("minus", `Take one from ${x.name}`, { act: "sub", i, size: "sm", cls: "lr-sb-sub", disabled: x.n <= 0 })}</div></div>`)}</div>
        <div class="lr-sb-bar"><p class="lr-sub">${w >= 0 ? `${g.t[w].name} wins` : p.to ? `First to ${p.to}${p.by > 1 ? `, by ${p.by}` : ""}${p.sets > 1 ? `. Best of ${p.sets}` : ""}` : "Tap a side to score"}</p><span class="lr-cluster" style="--g:.25rem">${ibtn("undo-2", "Undo", { act: "undo", disabled: !g.past.length })}${ibtn("rotate-ccw", "New game", { act: "reset" })}</span></div>`;
    },
    on: {
      "click [data-act=add]": (e, t, c) => bump(c, +t.dataset.i, c.p.step), "click [data-act=sub]": (e, t, c) => bump(c, +t.dataset.i, -c.p.step),
      "click [data-act=undo]": (e, t, c) => { const g = c.state.g; const was = g.t; g.t = g.past.pop(); shown(c, was); },
      "click [data-act=reset]": (e, t, c) => { const g = c.state.g; const was = g.t; g.past.push(was); g.t = was.map((x) => ({ ...x, n: 0, sets: 0 })); shown(c, was); },
    },
    methods: { score: (c, i, n = 1) => bump(c, i, n) },
  });
  const lead = (c, t) => { const s = t.map((x) => x.n); const top = Math.max(...s); const i = s.indexOf(top); const next = Math.max(-Infinity, ...s.filter((_, k) => k !== i)); return c.p.to && top >= c.p.to && (t.length === 1 || top - next >= c.p.by) ? i : -1; };
  const champ = (c, g) => (c.p.sets > 1 ? g.t.findIndex((x) => x.sets >= Math.ceil(c.p.sets / 2)) : lead(c, g.t));
  const shown = (c, was) => { const g = c.state.g; go(c, ".lr-sb-add:not(:disabled),[data-act=reset]"); c.$$(".lr-sb-team").forEach((el, i) => flipDigits(el.querySelector(".lr-digits"), was[i].n, g.t[i].n)); c.emit("change", { scores: g.t.map((x) => x.n), sets: g.t.map((x) => x.sets) }); };
  const bump = (c, i, n) => {
    const g = c.state.g; if (champ(c, g) >= 0) return; const was = g.t; g.past.push(was); g.t = was.map((x, k) => (k === i ? { ...x, n: Math.max(0, x.n + n) } : x));
    const w = lead(c, g.t); if (w >= 0 && c.p.sets > 1) { g.t[w].sets++; if (champ(c, g) < 0) g.t = g.t.map((x) => ({ ...x, n: 0 })); }
    shown(c, was); announce(g.t.map((x) => `${x.name} ${x.n}`).join(", "));
    const win = champ(c, g); if (win >= 0) { const el = c.$$(".lr-sb-team")[win]; confetti(el); feel("success"); animate(el.querySelector(".lr-digits"), "bump", { ms: 500 }); announce(`${g.t[win].name} wins`); c.emit("finish", { winner: g.t[win].name, index: win }); } else if (w >= 0) feel("success");
  };
PLAY2
};
