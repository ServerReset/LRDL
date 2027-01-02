/* Play: quizzes, learning, scores and whole games. */
import { define, html, raw, oneOf, list, attrs } from "../core/element.js";
import { btn, ibtn, chip, avatar, row, head, track, tile, empty, media, icon } from "../kit/parts.js";
import { animate, stagger, flip, height, confetti, tween, still, onSeen, onVisible, unit } from "../core/motion.js";
import { drag, roving, clamp, copy, announce, rtl } from "../core/input.js";
import { feel } from "../core/feel.js";
import { icons } from "../core/icons.js";
import { num, clock, hash, TONES, toneOf } from "../core/format.js";
import { wedge } from "../kit/chart.js";
import { rand, chance, shuffle, game, go, plural, ranks, digits, flipDigits, finish, seal, judge, scoreWord, winLine, bestMove, seeds, rounds, at } from "../kit/play.js";
import { playingCard, parseCard, cardName, DECK, SUITS } from "../kit/play-cards.js";

const AGAIN = (label = "Play again", act = "again", o = {}) => btn({ label, act, icon: "rotate-ccw", ...o });
const LETTERS = "ABCDEFGHIJKLMNOPQRSTUVWXYZ";

/* ── helpers ──────────────────────────────────────────────────────── */
const ask = (x) => {
  let o = x.options; const right = new Set();
  if (x.answer != null && Array.isArray(o)) { [x.answer].flat().forEach((a) => right.add(typeof a === "number" ? a : o.indexOf(a))); return { ...x, o, right, kind: right.size > 1 ? "many" : "one" }; }
  if (typeof o === "string") { const t = o.trim(); if (/^(true|false)$/i.test(t)) return { ...x, o: ["True", "False"], right: new Set([/^t/i.test(t) ? 0 : 1]), kind: "one" }; if (t[0] === "=") return { ...x, o: t.slice(1).split("/").map((s) => s.trim()), right, kind: "type" }; o = t.split(/\s*,\s+/); }
  o = o.map((s, i) => { s = String(s); if (s[0] === "*") { right.add(i); return s.slice(1).trim(); } return s; }); if (!right.size) right.add(0);
  return { ...x, o, right, kind: right.size > 1 ? "many" : "one" };
};
const easy = (s) => String(s).normalize("NFD").replace(/\p{M}/gu, "").toLowerCase().replace(/^(the|a|an) /, "").replace(/[^\p{L}\p{N}]/gu, "");
const quizGame = (qs, timed) => ({ qs, i: 0, got: [], pick: new Set(), typed: "", best: 0, run: 0, on: !timed, end: 0 });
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
const deckGame = (cards) => ({ cards, left: cards.map((_, i) => i), out: [], flipped: false });
const turn = (c) => { const g = c.state.g; g.flipped = !g.flipped; c.refresh(); feel("toggle"); announce(g.flipped ? g.cards[g.left[0]].back : g.cards[g.left[0]].front); };
const sort = (c, ok, from = "none") => {
  const g = c.state.g; const el = c.$(".lr-fc-card[data-k='0']"); if (!el) return; const focus = el === document.activeElement;
  const ghost = el.cloneNode(true); for (const a of ["role", "tabindex", "aria-label", "data-k"]) ghost.removeAttribute(a); ghost.inert = true; ghost.setAttribute("aria-hidden", "true"); ghost.dataset.gone = ""; ghost.style.cssText = `--yes:${+ok};--no:${+!ok}`; ghost.__lr = true;
  const i = g.left.shift(); g.out.push({ i, ok }); g.flipped = false; feel(ok ? "success" : "drop"); c.refresh(); c.emit("sort", { card: g.cards[i], known: ok });
  const pile = c.$(".lr-fc-pile"); if (pile && !still()) { pile.append(ghost); animate(ghost, [{ transform: from, opacity: 1 }, { transform: `translate(${ok ? 130 : -130}%, 8%) rotate(${ok ? 24 : -24}deg)`, opacity: 0 }], { ms: 420, bounce: 0 }).finished.finally(() => ghost.remove()); }
  if (focus) c.$(".lr-fc-card[data-k='0']")?.focus({ preventScroll: true });
  if (!g.left.length) { const known = g.out.filter((x) => x.ok).length; animate(c.$(".lr-finish .lr-num"), "pop", { bounce: .5, ms: 600 }); c.$(".lr-finish h3").focus({ preventScroll: true }); if (known === g.cards.length) confetti(c.$(".lr-finish .lr-num")); c.emit("finish", { known, of: g.cards.length }); } else if (c.$(".lr-fc-card[data-k='0']")) announce(g.cards[g.left[0]].front);
};
const nextUp = (g) => { const i = g.all.findIndex((x) => !g.done.has(x.i)); return i < 0 ? g.all.length : i; };
const lessons = (c) => {
  const g = game(c, ["items"], () => { const sections = []; const all = []; for (const x of c.p.items) { if (x.title?.[0] === "#") { sections.push({ title: x.title.slice(1).trim(), items: [] }); continue; } if (!sections.length) sections.push({ title: "", items: [] }); const l = { ...x, i: all.length }; all.push(l); sections.at(-1).items.push(l); } return { sections, all, done: new Set(all.filter((x) => x.state === "done").map((x) => x.i)), mine: null, live: false }; });
  if (c.p.value && g.mine !== c.p.value) { g.done = new Set(g.all.slice(0, c.p.value).map((x) => x.i)); g.mine = c.p.value; g.cur = null; }
  if (g.cur == null) { g.next = nextUp(g); g.cur = Math.min(g.next, g.all.length - 1); }
  return g;
};
const spin = (c, big) => { const m = c.$(".lr-seal"); m.style.transform = ""; feel("toggle"); animate(m, [{ transform: `rotateY(0) scale(${big ? .4 : 1})` }, { transform: `rotateY(${big ? 1080 : 360}deg) scale(1)` }], { ms: big ? 1500 : 1000, bounce: .15 }); const s = c.$(".lr-seal-shine"); s.removeAttribute("data-go"); void s.offsetWidth; s.setAttribute("data-go", ""); };
const levelOf = (xp, base) => { let lv = 1; let left = Math.max(0, xp); while (left >= lv * base && lv < 9999) { left -= lv * base; lv++; } return { lv, left, need: lv * base }; };
const lead = (c, t) => { const s = t.map((x) => x.n); const top = Math.max(...s); const i = s.indexOf(top); const next = Math.max(-Infinity, ...s.filter((_, k) => k !== i)); return c.p.to && top >= c.p.to && (t.length === 1 || top - next >= c.p.by) ? i : -1; };
const champ = (c, g) => (c.p.sets > 1 ? g.t.findIndex((x) => x.sets >= Math.ceil(c.p.sets / 2)) : lead(c, g.t));
const shown = (c, was) => { const g = c.state.g; go(c, ".lr-sb-add:not(:disabled),[data-act=reset]"); c.$$(".lr-sb-team").forEach((el, i) => flipDigits(el.querySelector(".lr-digits"), was[i].n, g.t[i].n)); c.emit("change", { scores: g.t.map((x) => x.n), sets: g.t.map((x) => x.sets) }); };
const bump = (c, i, n) => {
  const g = c.state.g; if (champ(c, g) >= 0) return; const was = g.t; g.past.push(was); g.t = was.map((x, k) => (k === i ? { ...x, n: Math.max(0, x.n + n) } : x));
  const w = lead(c, g.t); if (w >= 0 && c.p.sets > 1) { g.t[w].sets++; if (champ(c, g) < 0) g.t = g.t.map((x) => ({ ...x, n: 0 })); }
  shown(c, was); announce(g.t.map((x) => `${x.name} ${x.n}`).join(", "));
  const win = champ(c, g); if (win >= 0) { const el = c.$$(".lr-sb-team")[win]; confetti(el); feel("success"); animate(el.querySelector(".lr-digits"), "bump", { ms: 500 }); announce(`${g.t[win].name} wins`); c.emit("finish", { winner: g.t[win].name, index: win }); } else if (w >= 0) feel("success");
};
const FACES = [60, 300, 600, 900, 1800, 3600, 7200, 10800, 21600, 43200, 86400];
const faceOf = (s) => FACES.find((f) => f >= s) || s;
const spoken = (s) => [[Math.floor(s / 3600), "hour"], [Math.floor((s % 3600) / 60), "minute"], [Math.round(s % 60), "second"]].filter((x) => x[0]).map((x) => plural(...x)).join(" ") || "0 seconds";
const watch = (ms) => html`${clock(Math.floor(ms / 1000))}<small>.${String(Math.floor((ms % 1000) / 10)).padStart(2, "0")}</small>`;
const setTime = (c, s) => { const g = c.state.g; g.left = s * 1000; if (!g.run) g.total = s; g.face = Math.max(g.face, faceOf(s)); if (g.run) g.at = Date.now() + g.left; c.refresh(); c.emit("change", { seconds: s }); };
const tickTimer = (c) => {
  const g = c.state.g; if (!g.run && !g.over) return; const now = Date.now();
  if (c.p.mode === "stopwatch") { g.ms = now - g.at; c.refresh(); return; }
  const was = Math.ceil(g.left / 1000); g.left = g.at - now; const s = Math.ceil(g.left / 1000); if (s === was && s > 0 && now - c.state.drawn < 240) return; c.state.drawn = now;
  if (g.left <= 0 && !g.over) { g.over = true; g.run = false; c.refresh(); [0, 420, 840].forEach((d) => setTimeout(() => g.over && feel("success"), d)); animate(c.$(".lr-dial-hub .lr-i"), "wiggle", { ms: 900 }); c.emit("finish"); return; }
  if (s !== was && s > 0 && s <= 3) feel("warn"); c.refresh();
};
const AIM = { 1: [0, 0], 6: [0, 180], 2: [0, -90], 5: [0, 90], 3: [-90, 0], 4: [90, 0] }; const LID = { 1: 3, 6: 3, 2: 3, 5: 3, 3: 6, 4: 1 }; const WALL = { 1: 2, 6: 5, 2: 6, 5: 1, 3: 2, 4: 2 };
const PIP = { 1: [4], 2: [2, 6], 3: [2, 4, 6], 4: [0, 2, 6, 8], 5: [0, 2, 4, 6, 8], 6: [0, 2, 3, 5, 6, 8] };
const SOLID = { 4: ["M50 12 90 82H10Z", "", 62], 8: ["M50 6 88 50 50 94 12 50Z", "M12 50h76", 40], 10: ["M50 6 90 46 50 94 10 46Z", "M10 46l40 16 40-16M50 62v32", 38], 12: ["M50 6 92 38 76 88H24L8 38Z", "M50 26 72 42 64 68H36L28 42ZM50 6v20M92 38l-20 4M76 88 64 68M24 88l12-20M8 38l20 4", 52], 20: ["M50 5 89 28V72L50 95 11 72V28Z", "M50 24 74 65H26ZM50 5v19M89 28 50 24 11 28M89 28 74 65l15 7M11 28l15 37-15 7M26 65l24 30 24-30", 53] };
const parseDice = (s) => { const d = []; let plus = 0; for (const [, sign, n, sides] of String(s).replace(/\s/g, "").matchAll(/([+-]?)(\d*)d(\d+|%)/gi)) for (let i = 0; i < Math.min(+n || 1, 24); i++) d.push({ s: sides === "%" ? 100 : Math.max(2, +sides), neg: sign === "-", v: 0, held: false, rx: 0, ry: 0 }); for (const [, x] of String(s).replace(/\s/g, "").matchAll(/([+-]\d+)(?![\dd])/gi)) plus += +x; return { d, plus }; };
const aim = (x) => { const [a, b] = AIM[x.v]; const near = (t, v) => v + 360 * Math.round((t - v) / 360); x.rx = near(x.rx, a); x.ry = near(x.ry, b); };
const card = (x, o = {}) => html`<${raw(o.act ? "button" : "span")}${attrs({ class: "lr-card52", type: o.act && "button", "data-act": o.act, "data-i": o.i, "data-key": o.key, "aria-pressed": o.on == null ? null : String(o.on), "aria-label": o.act ? o.aria || cardName(x) : null, role: o.act ? null : "img", ...(o.act ? {} : { "aria-label": cardName(x) }), style: o.style, disabled: o.disabled })}>${playingCard(x)}</${raw(o.act ? "button" : "span")}>`;
const WORDS = "BREAD CRANE PLANT MUSIC HOUSE LEMON RIVER STONE CLOUD TIGER PIANO SUGAR NIGHT OCEAN PEARL TRAIN WHEAT GLASS HONEY JELLY KNIFE LIGHT MAPLE NURSE OLIVE PAINT QUILT ROBOT SHEEP TOAST UNCLE VOICE WATER ZEBRA ANGLE BEACH CHAIR DANCE EAGLE FLAME".split(" ");
const up = (s) => String(s).normalize("NFC").toUpperCase().replace(/[^\p{L}]/gu, "");
const typeKey = (c, k) => {
  const g = c.state.g; if (g.over || g.busy) return; const rowEl = () => c.$$(".lr-wg-row")[g.rows.length];
  if (k === "Backspace") { g.cur = [...g.cur].slice(0, -1).join(""); c.refresh(); return; }
  if (k !== "Enter") { if ([...g.cur].length >= g.n) return; g.cur += k.toUpperCase(); c.refresh(); animate(rowEl().children[[...g.cur].length - 1], "pop", { ms: 200 }); feel("tick"); return; }
  if ([...g.cur].length < g.n) { animate(rowEl(), "shake", { ms: 340 }); feel("error"); announce("Not enough letters"); return; }
  const r = rowEl(); const word = g.cur; g.rows.push(word); g.cur = ""; go(c, ".lr-wg-end .lr-title"); const m = g.marks.at(-1);
  [...r.children].forEach((el, i) => { animate(el, [{ transform: "rotateX(90deg)" }, { transform: "none" }], { delay: i * 130, ms: 360, bounce: .35 }); if (!still()) setTimeout(() => feel(m[i] === "hit" ? "select" : "tick"), i * 130); });
  announce([...word].map((l, i) => `${l} ${{ hit: "right", near: "elsewhere", miss: "no" }[m[i]]}`).join(", ")); c.emit("change", { guesses: [...g.rows], won: g.won });
  if (g.over) { if (g.won) setTimeout(() => { confetti(r); feel("success"); }, still() ? 0 : g.n * 130); c.emit("finish", { won: g.won, guesses: g.rows.length, word: g.word }); }
};
const X = ["M25 23C40 38 58 60 77 78", "M76 24C60 42 42 58 23 77"]; const O = ["M58 20C30 12 14 42 24 62s42 24 54 2-2-48-32-43"];
const ink = (el, ms = 240, delay = 0) => el && animate(el, [{ strokeDashoffset: 1 }, { strokeDashoffset: 0 }], { ms, delay, bounce: 0, easing: "ease-in-out" });
const put = (c, i) => {
  const g = c.state.g; g.b[i] = g.turn; const m = g.turn; g.turn = m === "x" ? "o" : "x"; c.refresh(); c.$$(".lr-ttt-cell")[i].querySelectorAll("path").forEach((p, k) => ink(p, m === "x" ? 170 : 360, k * 170)); const w = winLine(g.b);
  if (w) { g.score[m]++; c.refresh(); ink(c.$(".lr-ttt-strike"), 380, 340); const lost = c.p.vs !== "friend" && m === "o"; feel(lost ? "error" : "success"); if (!lost) confetti(c.$(".lr-ttt-board")); }
  c.emit("change", { board: [...g.b], winner: w ? m : g.end ? "draw" : "" }); think(c);
};
const think = (c) => { const g = c.state.g; if (c.p.vs === "friend" || g.turn !== "o" || g.end) return; clearTimeout(c.state.t); c.state.t = setTimeout(() => { if (c.state.g !== g || g.turn !== "o" || g.end) return; const free = g.b.flatMap((v, i) => (v ? [] : [i])); const i = c.p.vs === "hard" ? bestMove(g.b, "o") : free[rand(free.length)]; put(c, i); feel("tap"); announce(`Computer plays row ${Math.floor(i / 3) + 1}, column ${(i % 3) + 1}`); }, still() ? 60 : 520); };
const ROUND = (left) => ({ 1: "Final", 2: "Semi-finals", 4: "Quarter-finals" }[left] || `Round of ${left * 2}`);
const SECRET = "Lantern Volcano Pickle Orchestra Passport Glacier Lighthouse Origami Trampoline Beehive Compass Submarine Carnival Snowman Telescope Harvest Cactus Parachute Museum Waterfall".split(" ");
const round = (c, i, right = 0) => { const p = c.p; const word = p.words.length ? p.words[i % p.words.length] : SECRET[(i * 7 + rand(20)) % 20]; const names = p.players; const guesser = names.length ? names[(Math.max(0, names.indexOf(p.guesser)) + i) % names.length] : "The guesser"; const clues = i === 0 ? p.items.map((x) => ({ text: x.clue, by: x.by, off: null })) : []; return { i, right, word, guesser, writers: names.filter((x) => x !== guesser), clues, seen: false, said: "", ok: null, stage: i === 0 && p.value ? p.value : clues.length ? 1 : 0 }; };
const move = (c) => { const s = c.state.g.stage; c.state.v = s; if (c.p.value !== s) { c.set({ value: s }); c.emit("change", { stage: s }); } };
const stage = (c, s) => { const g = c.state.g; g.stage = s; move(c); c.refresh(); c.$(".lr-clue-bar button,.lr-clue-form input")?.focus({ preventScroll: true }); stagger(c.$$(".lr-clue-wall li"), [{ transform: "rotateY(90deg)" }, { transform: "rotateY(0)" }], { step: 90, ms: 380 }); if (s === 1) { const hit = g.clues.flatMap((_, i) => (g.out(i) ? [i] : [])); slam(c, hit, g.clues.length * 90 + 200); announce(hit.length ? `Cancelled: ${hit.map((i) => g.clues[i].text).join(", ")}` : "No clashes"); } };
const slam = (c, which, wait = 0) => which.forEach((i, k) => { const el = c.$$(".lr-clue-wall li")[i]?.querySelector(".lr-stamp"); if (!el) return; const d = wait + k * 160; animate(el, [{ opacity: 0, transform: "rotate(-26deg) scale(2.6)" }, { opacity: 1, transform: "rotate(-9deg) scale(1)" }], { ms: 260, bounce: .3, delay: d }); setTimeout(() => feel("heavy"), still() ? 0 : d + 120); });
const turnWheel = (c, x) => { const g = c.state.g; const at01 = (r) => (((-r % 360) + 360) % 360) / 360; const slice = (r) => g.s.findIndex((s) => at01(r) < s.b); const ticked = slice(x) !== slice(g.rot); g.rot = x; const d = c.$(".lr-wheel-disc"); if (d) d.style.transform = `rotate(${x}deg)`; if (ticked && c.$(".lr-wheel-pin")) { feel("tick"); animate(c.$(".lr-wheel-pin"), [{ transform: "rotate(-16deg)" }, { transform: "none" }], { ms: 180, bounce: .4 }); } };
const FACESET = ["cherry", "sailboat", "ghost", "cactus", "rocket", "cat", "umbrella", "crown", "leaf", "anchor", "pizza", "snowflake", "key", "bell", "gem", "fish", "moon", "flame"].filter((x) => icons[x]);
const dealMemory = (p) => { const src = p.items.length ? p.items : FACESET.slice(0, clamp(p.pairs, 2, FACESET.length)).map((a) => ({ a, b: "" })); const side = (v, pair, tone) => (icons[v] ? { pair, tone, img: v } : { pair, tone, text: v }); return { n: src.length, cards: shuffle(src.flatMap((x, i) => [side(x.a, i, TONES[i % 7]), side(x.b || x.a, i, TONES[i % 7])])), up: [], seen: new Set(), done: new Set(), turns: 0 }; };

export default () => {
  /* ── learning ─────────────────────────────────────────────────────── */

  /* "Question|Mars, *Jupiter, Venus|Why" · two stars: pick all · "true" · "=Canberra/canberra act": typed */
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
          <div class="lr-quiz-foot" data-key="${a ? "after" : "before"}">${a ? html`<div class="lr-quiz-why" role="status"><p class="lr-label">${a.ok ? (g.run > 2 ? `${g.run} in a row. Showing off.` : "Right") : a.late ? "Out of time" : "Not quite"}</p>${q.why && html`<p class="lr-sub">${q.why}</p>`}</div>${btn({ label: g.i === n - 1 ? "See results" : "Next", trail: "arrow-right", tone: "ink", act: "next", cls: "lr-go" })}` : q.kind !== "one" && html`<p class="lr-sub">${q.kind === "many" ? "Pick every one that applies." : ""}</p>${btn({ label: "Check", tone: "ink", act: "check", disabled: q.kind === "many" && !g.pick.size })}`}</div>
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

  /* drag right: known. drag left: again. Space turns the card */
  define("flashcards", {
    props: { title: "", items: list("front", "back", "hint"), tone: "sky" },
    render: (c) => {
      const g = game(c, ["items"], () => deckGame(c.p.items)); const n = g.cards.length; if (!n) return html`<div class="lr-surface">${empty({ icon: "layers", title: c.p.title || "No cards yet", tone: c.p.tone })}</div>`;
      const again = g.out.filter((x) => !x.ok); const known = g.out.length - again.length;
      if (!g.left.length) return html`<div class="lr-surface">${finish({ num: known, of: n, title: again.length ? `${plural(again.length, "card")} to go over` : "You know the lot", text: again.length ? "Repetition is the whole trick, sadly." : "Come back tomorrow and prove it.", acts: html`${again.length > 0 && btn({ label: again.length === 1 ? "Go over that one" : `Go over those ${again.length}`, tone: "accent", act: "missed" })}${AGAIN("Start over")}` })}</div>`;
      return html`<div class="lr-fc" data-key="fc">${c.p.title && head({ title: c.p.title, trail: html`<span class="lr-label lr-tab">${g.out.length + 1} of ${n}</span>` })}
        <div class="lr-fc-pile">${g.left.slice(0, 3).map((i, k) => html`<div class="lr-fc-card" data-key="${i}" data-k="${k}"${attrs({ role: k ? null : "button", tabindex: k ? null : "0", "aria-hidden": k ? "true" : null, "data-flip": !k && g.flipped })} data-feel="none"><div class="lr-fc-in"><div class="lr-fc-face lr-surface"${attrs({ "aria-hidden": !k && g.flipped && "true" })}><p class="lr-title"${attrs({ "data-long": g.cards[i].front.length > 26 })}>${g.cards[i].front}</p>${g.cards[i].hint && html`<p class="lr-sub">${g.cards[i].hint}</p>`}</div><div class="lr-fc-face lr-fc-back lr-surface"${attrs({ "aria-hidden": (k || !g.flipped) && "true" })} tone="${c.p.tone}" fill="solid"><p class="lr-title"${attrs({ "data-long": g.cards[i].back.length > 26 })}>${g.cards[i].back}</p></div></div><span class="lr-stamp" data-side="no" tone="bad" aria-hidden="true">Again</span><span class="lr-stamp" data-side="yes" tone="mint" aria-hidden="true">Got it</span></div>`)}</div>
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
      const tag = p.step ? "button" : "div"; const plus = p.step ? html`<span class="lr-sr">, add ${p.step}</span>` : ""; const act = (x) => (p.step ? attrs({ type: "button", "data-act": "add", "data-i": x.i }) : "");
      return html`${head({ title: p.title })}<div class="lr-lb"><ol class="lr-podium" role="list"${attrs({ hidden: !pod })}>${all.slice(0, pod).map((x, i) => html`<li data-key="p${x.i}" data-r="${x.r}" data-at="${i}"${hit(x)}><${raw(tag)} class="lr-podium-in"${act(x)}>${avatar(x.name, { src: x.src, size: "lg", deco: true })}<span class="lr-label lr-podium-name">${x.name}</span><span class="lr-podium-step" tone="${["sun", "sky", "rust"][x.r - 1] || "rust"}" fill="solid"><b class="lr-num">${x.r}</b><span class="lr-label lr-tab">${num(x.score)}${p.unit && html` <span>${p.unit}</span>`}</span></span>${plus}</${raw(tag)}></li>`)}</ol>
        ${rest.length > 0 && html`<ol class="lr-rows lr-lb-rest" role="list">${keep.map((x, i) => html`<li data-key="r${x.i}"${attrs({ "data-gap": i > 0 && all.indexOf(x) - all.indexOf(keep[i - 1]) > 1 })}${hit(x)}><${raw(tag)} class="lr-row"${act(x)}><b class="lr-lb-r lr-num">${x.r}</b>${avatar(x.name, { src: x.src, size: "sm", deco: true })}<span class="lr-row-text"><span class="lr-label">${x.name}</span></span><span class="lr-row-trail lr-tab lr-label">${num(x.score)}</span>${plus}</${raw(tag)}></li>`)}${(cut || g.open) && html`<li data-key="more">${btn({ label: g.open ? "Show fewer" : `Show all ${all.length}`, variant: "ghost", size: "sm", act: "more" })}</li>`}</ol>`}</div>`;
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
    props: { title: "First light", text: "", icon: "trophy", tone: "sun", value: 1, max: 1, locked: false, date: "" },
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

  /* level n to n+1 costs n × base */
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

  /* ── kit for the table ────────────────────────────────────────────── */

  /* twist the dial to set it, press the middle to go */
  define("timer", {
    host: "lr-surface",
    props: { label: "", seconds: 300, mode: oneOf("countdown", "stopwatch"), tone: "rust", running: false },
    render: (c) => {
      const p = c.p; const sw = p.mode === "stopwatch"; const g = game(c, ["seconds", "mode"], () => ({ total: p.seconds, left: p.seconds * 1000, ms: 0, run: false, over: false, laps: [], face: faceOf(p.seconds) }));
      const k = sw ? (g.ms / 60000) % 1 : g.left / 1000 / g.face; const lapOf = (i) => g.laps[i] - (g.laps[i - 1] || 0); const t = g.laps.map((_, i) => lapOf(i)); const lo = Math.min(...t); const hi = Math.max(...t);
      const say = g.over ? "Time is up" : sw ? "" : "left";
      return html`<div class="lr-timer" tone="${p.tone}" data-state="${g.over ? "over" : g.run ? "run" : "idle"}"><div class="lr-dial" style="--k:${Math.max(0, k).toFixed(4)}"><svg viewBox="0 0 200 200" aria-hidden="true"><circle class="lr-dial-face" cx="100" cy="100" r="96"/>${sw ? "" : html`<circle class="lr-dial-wedge" cx="100" cy="100" r="40" pathLength="100"/>`}${Array.from({ length: 60 }, (_, i) => html`<path class="lr-dial-tick"${attrs({ "data-big": i % 5 === 0 })} d="M100 ${i % 5 ? 11 : 10}V${i % 5 ? 15 : 20}" transform="rotate(${i * 6} 100 100)"/>`)}</svg>${sw ? html`<i class="lr-dial-hand" aria-hidden="true"></i>` : html`<span class="lr-dial-arm"><span class="lr-dial-thumb" role="slider" tabindex="0" aria-label="${p.label || "Timer"} length" aria-valuemin="0" aria-valuemax="${g.face}" aria-valuenow="${Math.round(g.left / 1000)}" aria-valuetext="${spoken(g.left / 1000)}"></span></span>`}<button type="button" class="lr-dial-hub" data-act="go" data-feel="toggle" aria-label="${g.over ? "Stop" : g.run ? "Pause" : "Start"}">${icon(g.over ? "bell-ring" : g.run ? "pause" : "play", { fill: !g.over })}</button></div>
        <div class="lr-timer-read">${p.label && html`<h3 class="lr-title">${p.label}</h3>`}<p class="lr-num lr-timer-n" role="timer">${sw ? watch(g.ms) : html`${g.over && "+"}${clock(g.over ? -g.left / 1000 : Math.ceil(g.left / 1000))}`}</p>${g.over && html`<p class="lr-label" role="status">${say}</p>`}<div class="lr-cluster">${sw ? btn({ label: "Lap", icon: "flag", act: "lap", disabled: !g.run }) : btn({ label: "1 min", icon: "plus", act: "more", aria: "Add a minute" })}${btn({ label: "Reset", variant: "ghost", icon: "rotate-ccw", act: "reset", disabled: sw ? !g.ms && !g.run : !g.run && !g.over && g.left === g.total * 1000 })}</div></div>
        ${g.laps.length > 0 && html`<ol class="lr-rows lr-laps" role="list">${t.map((x, i) => html`<li data-key="${i}" class="lr-row"><span class="lr-label">Lap ${i + 1}</span><span class="lr-laps-bar">${track((x / hi) * 100, { size: "sm", tone: t.length > 1 && x === lo ? "mint" : t.length > 1 && x === hi ? "bad" : "ink" })}</span><span class="lr-label lr-tab">${watch(x)}${t.length > 1 && (x === lo || x === hi) ? html`<span class="lr-sr">, ${x === lo ? "fastest" : "slowest"}</span>` : ""}</span></li>`).reverse()}</ol>`}</div>`;
    },
    on: {
      "click [data-act=go]": (e, t, c) => { const g = c.state.g; if (g.over) return c.el.reset(); return g.run ? c.el.pause() : c.el.start(); },
      "click [data-act=reset]": (e, t, c) => c.el.reset(),
      "click [data-act=more]": (e, t, c) => { const g = c.state.g; if (g.over) { g.over = false; g.left = 0; g.run = false; } setTime(c, g.left / 1000 + 60); if (!g.run) c.el.start(); },
      "click [data-act=lap]": (e, t, c) => { const g = c.state.g; g.laps.push(g.ms); c.refresh(); animate(c.$(".lr-laps li"), "drop", { ms: 320 }); c.emit("lap", { lap: g.laps.length, ms: g.ms }); },
      "keydown .lr-dial-thumb": (e, t, c) => { const g = c.state.g; const s = g.left / 1000; const st = g.face <= 300 ? 5 : g.face <= 900 ? 30 : 60; const d = rtl(c.el) ? -1 : 1; const to = { ArrowUp: s + st, ArrowDown: s - st, ArrowRight: s + st * d, ArrowLeft: s - st * d, PageUp: s + st * 5, PageDown: s - st * 5, Home: st, End: g.face }[e.key]; if (to === undefined) return; e.preventDefault(); setTime(c, clamp(Math.round(to / st) * st, st, g.face)); feel("tick"); },
    },
    setup: (c) => {
      let was = 0; const turn01 = (e) => { const r = c.$(".lr-dial").getBoundingClientRect(); return ((Math.atan2(e.clientX - r.left - r.width / 2, r.top + r.height / 2 - e.clientY) / (2 * Math.PI)) + 1) % 1; };
      const offDrag = drag(c.el, { start: (e) => { if (c.p.mode === "stopwatch" || c.state.g.over || !e.target.closest(".lr-dial") || e.target.closest(".lr-dial-hub")) return false; const r = c.$(".lr-dial").getBoundingClientRect(); if (Math.hypot(e.clientX - r.left - r.width / 2, e.clientY - r.top - r.height / 2) > r.width / 2) return false; was = Math.min(1, c.state.g.left / 1000 / c.state.g.face); return undefined; }, move: ({ e }) => { let k = turn01(e); if (was > .75 && k < .25) k = 1; else if (was < .25 && k > .75) k = 0; was = k; const g = c.state.g; const st = g.face / 60; const s = Math.max(st, Math.round(k * 60) * st); if (s !== Math.round(g.left / 1000)) { setTime(c, s); feel("tick"); } } });
      const stop = setInterval(() => tickTimer(c), 50); if (c.p.running) c.el.start(); return () => { offDrag(); clearInterval(stop); };
    },
    methods: {
      start(c) { const g = c.state.g; if (g.run || (c.p.mode !== "stopwatch" && g.left <= 0)) return; g.run = true; g.at = Date.now() + (c.p.mode === "stopwatch" ? -g.ms : g.left); c.refresh(); c.emit("start"); },
      pause(c) { const g = c.state.g; if (!g.run) return; tickTimer(c); g.run = false; c.refresh(); c.emit("pause"); },
      reset(c) { const g = c.state.g; Object.assign(g, { run: false, over: false, ms: 0, laps: [], left: g.total * 1000 }); go(c, ".lr-dial-hub"); c.emit("reset"); },
    },
  });

  /* dice="2d6 + d20 + 3" · tap one to hold it */
  define("dice", {
    host: "lr-surface",
    props: { label: "", dice: "2d6", tone: "mint", value: 0 },
    render: (c) => {
      const p = c.p; const g = game(c, ["dice"], () => { const x = parseDice(p.dice); if (!x.d.length) x.d = parseDice("d6").d; for (const y of x.d) { y.v = rand(y.s) + 1; if (y.s === 6) aim(y); } return x; });
      const sum = g.d.reduce((t, x) => t + (x.neg ? -x.v : x.v), g.plus); g.sum = sum; const one = g.d.length === 1 && !g.plus; const held = g.d.filter((x) => x.held).length;
      return html`<div class="lr-dice"><div class="lr-dice-tray" tone="${p.tone}" fill="solid" style="--n:${clamp(g.d.length, 2, 6)}">${g.d.map((x, i) => html`<button type="button" class="lr-die" data-act="hold" data-i="${i}" data-feel="toggle" aria-pressed="${String(x.held)}" aria-label="d${x.s} showing ${x.v}${x.held ? ", held" : ""}"><span class="lr-die-hop">${x.s === 6 ? html`<span class="lr-die-tilt"><span class="lr-die-cube" style="transform:rotateX(${x.rx}deg) rotateY(${x.ry}deg)">${[1, 2, 3, 4, 5, 6].map((f) => html`<span class="lr-die-face" data-f="${f}"${attrs({ "data-lit": LID[x.v] === f ? "top" : WALL[x.v] === f ? "side" : null })}>${PIP[f].map((k) => html`<i style="grid-area:${Math.floor(k / 3) + 1}/${(k % 3) + 1}"></i>`)}</span>`)}</span></span>` : html`<svg class="lr-die-solid" viewBox="0 0 100 100" aria-hidden="true"><path class="lr-die-body" d="${(SOLID[x.s] || SOLID[10])[0]}"/><path class="lr-die-edge" d="${(SOLID[x.s] || SOLID[10])[1]}"/><text x="50" y="${(SOLID[x.s] || SOLID[10])[2]}" text-anchor="middle" dominant-baseline="central" font-size="${x.v > 99 ? 20 : x.s === 20 || x.s === 12 ? 24 : 28}">${x.v}</text></svg>`}</span><span class="lr-die-held" aria-hidden="true">${icon("lock")}</span></button>`)}</div>
        <div class="lr-dice-foot"><div><p class="lr-num lr-dice-sum" aria-hidden="true">${sum}</p>${!one && html`<p class="lr-sub lr-tab">${g.d.map((x, i) => `${x.neg ? "− " : i ? "+ " : ""}${x.v}`).join(" ")}${g.plus ? ` ${g.plus < 0 ? "−" : "+"} ${Math.abs(g.plus)}` : ""}</p>`}</div>${btn({ label: held ? `Roll ${g.d.length - held}` : p.label || "Roll", icon: "dice-5", size: "lg", tone: "ink", act: "roll", disabled: held === g.d.length, feel: "none" })}</div></div>`;
    },
    on: { "click [data-act=roll]": (e, t, c) => c.el.roll(), "click [data-act=hold]": (e, t, c) => { const x = c.state.g.d[t.dataset.i]; x.held = !x.held; c.refresh(); } },
    methods: {
      async roll(c) {
        const g = c.state.g; if (g.busy) return; g.busy = true; feel("heavy"); const live = g.d.map((x, i) => [x, i]).filter(([x]) => !x.held); const from = live.map(([x]) => [x.rx, x.ry]);
        for (const [x] of live) { x.v = rand(x.s) + 1; if (x.s === 6) { x.rx += 360 * (2 + rand(2)) * (rand(2) ? 1 : -1); x.ry += 360 * (1 + rand(3)); aim(x); } }
        const old = g.sum; c.refresh(); const sumEl = c.$(".lr-dice-sum"); if (!still()) sumEl.textContent = old;
        const u = unit(); const all = live.map(([x, i], k) => {
          const b = c.$$(".lr-die")[i]; const ms = 820 + chance() * 380; const delay = k * Math.min(50, 300 / live.length); const sx = (chance() - .5) * 90 * u; const spinTo = (chance() - .5) * 8;
          animate(b.querySelector(".lr-die-hop"), [{ transform: `translate(${sx}px,${26 * u}px) rotate(0)`, offset: 0 }, { transform: `translate(${sx * .5}px,${-66 * u}px)`, offset: .3, easing: "ease-in" }, { transform: `translate(${sx * .2}px,0)`, offset: .58, easing: "ease-out" }, { transform: `translate(${sx * .1}px,${-18 * u}px)`, offset: .72, easing: "ease-in" }, { transform: `rotate(${spinTo}deg)`, offset: .86 }, { transform: "none", offset: 1 }], { ms, delay, easing: "ease-out" });
          setTimeout(() => feel("tick"), delay + ms * .58);
          const inner = b.querySelector(".lr-die-cube,.lr-die-solid");
          return animate(inner, x.s === 6 ? [{ transform: `rotateX(${from[k][0]}deg) rotateY(${from[k][1]}deg)` }, { transform: inner.style.transform }] : [{ transform: `rotate(${(k % 2 ? -1 : 1) * 900}deg) scale(.8)` }, { transform: "none" }], { ms, delay, easing: "cubic-bezier(.2,.7,.25,1)" }).finished.catch(() => {});
        });
        await Promise.all(all); g.busy = false; if (!c.el.isConnected) return; sumEl.textContent = g.sum; animate(sumEl, "bump", { ms: 340 }); feel("drop"); announce(`Rolled ${g.sum}`); c.set({ value: g.sum }); c.emit("change", { sum: g.sum, dice: g.d.map((x) => x.v) });
      },
    },
  });

  /* cards="AS KH 10D" or a fresh deal. deck: show all 52 */
  define("hand", {
    props: { label: "", cards: "", deal: 7, pick: 0, deck: false, tone: "mint" },
    render: (c) => {
      const p = c.p; if (p.deck) return html`<div class="lr-deck" role="group" aria-label="${p.label || "Full deck"}">${SUITS.map((s) => html`<div class="lr-deck-suit">${DECK.filter((x) => x.at(-1) === s).map((x, i) => card(x, { style: `--i:${i}` }))}</div>`)}</div>`;
      const g = game(c, ["cards", "deal"], () => { const mine = p.cards.split(/[\s,;]+/).map(parseCard).filter(Boolean); const rest = shuffle(DECK.filter((x) => !mine.includes(x))); const hand = mine.length ? [...new Set(mine)] : rest.splice(0, clamp(p.deal, 0, 20)); return { hand, rest, pile: [], on: new Set() }; }); const n = g.hand.length; const k = g.on.size;
      return html`<div class="lr-hand" tone="${p.tone}"><div class="lr-hand-table lr-surface" tone="${p.tone}" fill="solid"><div class="lr-hand-slot">${g.rest.length ? card("?", { act: "draw", aria: `Draw a card, ${g.rest.length} left` }) : html`<span class="lr-card52" data-empty></span>`}</div><div class="lr-hand-slot lr-hand-pile" role="group" aria-label="${g.pile.length ? `Played: ${g.pile.at(-1).map(cardName).join(", ")}` : "Nothing played"}">${g.pile.length ? g.pile.slice(-3).map((set, s, all) => set.map((x, i) => card(x, { key: `p${x}`, style: `--i:${i - (set.length - 1) / 2};--r:${((hash(x) % 13) - 6)}deg;--old:${all.length - 1 - s}` }))) : html`<span class="lr-card52" data-empty></span>`}</div></div>
        <div class="lr-hand-fan" role="group" aria-label="${p.label || "Your hand"}" style="--n:${n}">${n ? g.hand.map((x, i) => card(x, { act: "sel", i, key: x, on: g.on.has(x), style: `--i:${i};--t:${n > 1 ? (i / (n - 1) - .5).toFixed(3) : 0}` })) : html`<p class="lr-title">Out of cards. <em>Is that good?</em></p>`}</div>
        <div class="lr-hand-foot">${btn({ label: k > 1 ? `Play ${k} cards` : "Play", tone: "ink", act: "play", disabled: !k })}${btn({ label: "Sort", variant: "ghost", icon: "arrow-up-down", act: "sort", disabled: n < 2 })}${btn({ label: "Deal again", variant: "ghost", icon: "shuffle", act: "redeal" })}</div></div>`;
    },
    on: {
      "click [data-act=sel]": (e, t, c) => { const g = c.state.g; const x = g.hand[t.dataset.i]; if (!g.on.delete(x)) { if (c.p.pick && g.on.size >= c.p.pick) g.on.delete([...g.on][0]); g.on.add(x); } c.refresh(); c.emit("change", { selected: [...g.on] }); },
      "click [data-act=play]": (e, t, c) => { const g = c.state.g; const set = g.hand.filter((x) => g.on.has(x)); if (!set.length) return; const from = set.map((x) => c.$(`[data-key="${x}"]`).getBoundingClientRect()); flip(c.$$(".lr-hand-fan .lr-card52"), () => { g.hand = g.hand.filter((x) => !g.on.has(x)); g.on.clear(); g.pile.push(set); go(c, ".lr-hand-fan button,[data-act=draw]"); }); set.forEach((x, i) => { const el = c.$(`[data-key="p${x}"]`); const r = el.getBoundingClientRect(); animate(el, [{ transform: `translate(${from[i].left - r.left}px,${from[i].top - r.top}px) scale(${from[i].width / r.width || 1})` }, { transform: getComputedStyle(el).transform }], { ms: 460, bounce: .12 }); }); feel("drop"); announce(`Played ${set.map(cardName).join(", ")}`); c.emit("play", { cards: set, left: g.hand.length }); },
      "click [data-act=draw]": (e, t, c) => { const g = c.state.g; const from = t.getBoundingClientRect(); const x = g.rest.pop(); flip(c.$$(".lr-hand-fan .lr-card52"), () => { g.hand.push(x); go(c, ".lr-hand-fan button"); }); const el = c.$(`[data-key="${x}"]`); const r = el.getBoundingClientRect(); animate(el, [{ transform: `translate(${from.left - r.left}px,${from.top - r.top}px) rotateY(180deg)` }, { transform: getComputedStyle(el).transform }], { ms: 480, bounce: .1 }); announce(cardName(x)); c.emit("draw", { card: x }); },
      "click [data-act=sort]": (e, t, c) => { const g = c.state.g; flip(c.$$(".lr-hand-fan .lr-card52"), () => { g.hand.sort((a, b) => DECK.indexOf(a) - DECK.indexOf(b)); c.refresh(); }, { ms: 460 }); },
      "click [data-act=redeal]": (e, t, c) => { const n = c.state.g.hand.length + c.state.g.pile.flat().length; const d = shuffle(DECK); const h = clamp(c.p.cards ? n : c.p.deal, 1, 20); c.state.g = { hand: d.splice(0, h), rest: d, pile: [], on: new Set() }; c.refresh(); stagger(c.$$(".lr-hand-fan .lr-card52"), [{ opacity: 0, transform: "translateY(-60%) rotate(-12deg)" }, { opacity: 1 }], { step: 50, ms: 420 }); },
    },
    setup: (c) => { if (!c.p.deck) return roving(c.el, ".lr-hand-fan button", { axis: "x" }); return undefined; },
  });

  /* ── whole games ──────────────────────────────────────────────────── */

  define("word-grid", {
    host: "lr-surface",
    props: { title: "", word: "", tries: 6, value: "" },
    render: (c) => {
      const p = c.p; const g = game(c, ["word", "value"], () => { const word = up(p.word) || WORDS[Math.floor(Date.now() / 864e5) % WORDS.length]; return { word, n: [...word].length, rows: p.value.split(/[,;\s]+/).map(up).filter((w) => [...w].length === [...word].length).slice(0, p.tries), cur: "" }; });
      const won = g.rows.includes(g.word); const over = won || g.rows.length >= p.tries; const marks = g.rows.map((r) => scoreWord(r, g.word)); const best = {}; const order = ["miss", "near", "hit"]; g.rows.forEach((r, i) => [...r].forEach((l, j) => { if (order.indexOf(marks[i][j]) > order.indexOf(best[l] ?? "")) best[l] = marks[i][j]; })); Object.assign(g, { won, over, marks });
      const NAME = { hit: "right", near: "elsewhere", miss: "not in it" };
      return html`<div class="lr-wg"><div class="lr-wg-play">${p.title && html`<h3 class="lr-title">${p.title}</h3>`}<div class="lr-wg-board" role="group" aria-label="${g.n} letters, ${plural(p.tries - g.rows.length, "guess", "guesses")} left" tabindex="0" style="--n:${g.n};--t:${p.tries}">${Array.from({ length: p.tries }, (_, r) => { const w = [...(g.rows[r] ?? (r === g.rows.length ? g.cur : ""))]; const m = marks[r]; return html`<div class="lr-wg-row"${attrs({ role: "img", "aria-label": m ? w.map((l, i) => `${l} ${NAME[m[i]]}`).join(", ") : w.length ? w.join(" ") : `Guess ${r + 1}, empty` })}>${Array.from({ length: g.n }, (_, i) => html`<span class="lr-wg-cell"${attrs({ "data-s": m?.[i], "data-in": !m && Boolean(w[i]) })}><b>${w[i] || ""}</b></span>`)}</div>`; })}</div></div>
        <div class="lr-wg-side">${over ? html`<div class="lr-wg-end"><p class="lr-title" size="lg" tabindex="-1">${won ? ["Genius, or a cheat", "Magnificent", "Sharp", "Solid", "Cutting it fine", "Phew"][g.rows.length - 1] || "Got there" : html`It was <em>${g.word[0] + g.word.slice(1).toLowerCase()}</em>`}</p><div class="lr-cluster">${btn({ label: "Share", icon: "share-2", tone: "accent", act: "share" })}${AGAIN("New word")}</div></div>` : html`<div class="lr-wg-keys">${["QWERTYUIOP", "ASDFGHJKL", "+ZXCVBNM-"].map((r) => html`<div class="lr-wg-kr">${[...r].map((k) => (k === "+" ? html`<button type="button" class="lr-wg-key" data-wide data-key="+" data-k="Enter">Enter</button>` : k === "-" ? html`<button type="button" class="lr-wg-key" data-wide data-key="-" data-k="Backspace" aria-label="Delete">${icon("x")}</button>` : html`<button type="button" class="lr-wg-key" data-key="${k}" data-k="${k}"${attrs({ "data-s": best[k], "aria-label": best[k] ? `${k}, ${NAME[best[k]]}` : null })}>${k}</button>`))}</div>`)}</div>`}</div></div>`;
    },
    on: {
      "click .lr-wg-key": (e, t, c) => typeKey(c, t.dataset.k),
      keydown: (e, t, c) => { if (e.ctrlKey || e.metaKey || e.altKey || c.state.g.over) return; if (e.target.closest("button") && (e.key === "Enter" || e.key === " ")) return; if (e.key === "Enter" || e.key === "Backspace" || /^\p{L}$/u.test(e.key)) { e.preventDefault(); typeKey(c, e.key); } },
      "click [data-act=again]": (e, t, c) => { const g = c.state.g; let w; do w = WORDS[rand(WORDS.length)]; while (w === g.word); c.state.g = { word: w, n: 5, rows: [], cur: "" }; c.refresh(); c.$(".lr-wg-board").focus({ preventScroll: true }); },
      "click [data-act=share]": async (e, t, c) => { const g = c.state.g; const ok = await copy(`${c.p.title || "Word"} ${g.won ? g.rows.length : "X"}/${c.p.tries}\n\n${g.marks.map((m) => m.map((s) => ({ hit: "🟩", near: "🟡", miss: "⬛" }[s])).join("")).join("\n")}`); if (ok) { t.querySelector("span").textContent = "Copied"; announce("Result copied"); } },
    },
  });

  define("tictactoe", {
    host: "lr-surface",
    props: { vs: oneOf("hard", "easy", "friend"), x: "", o: "", tone: "sky" },
    reflect: ["vs"],
    render: (c) => {
      const p = c.p; const g = game(c, ["vs"], () => ({ b: Array(9).fill(""), turn: "x", first: "x", score: { x: 0, o: 0 } })); const w = winLine(g.b); const end = w || g.b.every(Boolean); const solo = p.vs !== "friend"; const name = { x: p.x || (solo ? "You" : "Crosses"), o: p.o || (solo ? "Computer" : "Noughts") }; g.end = end;
      const mark = (m) => html`<svg class="lr-ttt-mark" data-m="${m}" viewBox="0 0 100 100" aria-hidden="true">${(m === "x" ? X : O).map((d) => html`<path pathLength="1" d="${d}"/>`)}</svg>`; const mid = (i) => [50 + (i % 3) * 100, 50 + Math.floor(i / 3) * 100];
      const side = (m) => html`<div class="lr-ttt-side"${attrs({ "data-now": !end && g.turn === m, "data-won": w && g.b[w[0]] === m })}>${mark(m)}<span class="lr-label">${name[m]}</span><b class="lr-num">${g.score[m]}</b></div>`;
      return html`<div class="lr-ttt" tone="${p.tone}"><div class="lr-ttt-board" role="group" aria-label="Noughts and crosses"><svg class="lr-ttt-lines" viewBox="0 0 300 300" aria-hidden="true"><path d="M101 12C98 90 103 200 100 288M200 14C203 110 197 190 201 287M12 100C100 103 200 97 288 101M13 201C110 198 190 203 287 199"/>${w && html`<path class="lr-ttt-strike" pathLength="1" d="M${mid(w[0])}L${mid(w[2])}"/>`}</svg>${g.b.map((m, i) => html`<button type="button" class="lr-ttt-cell" data-act="put" data-i="${i}" aria-label="Row ${Math.floor(i / 3) + 1}, column ${(i % 3) + 1}: ${m ? { x: "cross", o: "nought" }[m] : "empty"}"${attrs({ "aria-disabled": m || end ? "true" : null })}>${m && mark(m)}</button>`)}</div>
        <div class="lr-ttt-info">${side("x")}${side("o")}<p class="lr-title" role="status">${w ? (solo ? (g.b[w[0]] === "x" ? "You win" : "You lose. It happens.") : `${name[g.b[w[0]]]} win${/s$/.test(name[g.b[w[0]]]) ? "" : "s"}`) : end ? "A draw" : solo ? (g.turn === "x" ? "Your move" : "Thinking") : `${name[g.turn]} to play`}</p><div class="lr-cluster">${btn({ label: end ? "Next round" : "Start over", tone: end ? "ink" : "", act: "again" })}<select class="lr-ttt-vs" aria-label="Opponent">${[["friend", "A friend"], ["easy", "Easy computer"], ["hard", "Unbeatable computer"]].map(([v, l]) => html`<option value="${v}"${attrs({ selected: v === p.vs })}>${l}</option>`)}</select></div></div></div>`;
    },
    on: {
      "click [data-act=put]": (e, t, c) => { const g = c.state.g; if (t.getAttribute("aria-disabled") || (c.p.vs !== "friend" && g.turn === "o")) { animate(t, "shake", { ms: 260 }); return; } put(c, +t.dataset.i); },
      "click [data-act=again]": (e, t, c) => { const g = c.state.g; if (g.end) g.first = g.first === "x" ? "o" : "x"; g.b = Array(9).fill(""); g.turn = g.first; c.refresh(); think(c); },
      "change .lr-ttt-vs": (e, t, c) => { e.stopPropagation(); c.set({ vs: t.value }); },
    },
    setup: (c) => {
      const box = c.el; const key = (e) => { const t = e.target.closest(".lr-ttt-cell"); const d = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -3, ArrowDown: 3 }[e.key]; if (!t || !d) return; e.preventDefault(); const i = +t.dataset.i; const j = Math.abs(d) === 1 ? Math.floor(i / 3) * 3 + (((i % 3) + d * (rtl(box) ? -1 : 1) + 3) % 3) : (i + d + 9) % 9; c.$$(".lr-ttt-cell")[j].focus(); }; c.on(c.el, "keydown", key);
    },
  });

  /* items in seed order, "Name|wins so far". Click a name to send it through */
  define("bracket", {
    host: "lr-surface",
    props: { title: "", items: list("name", "wins"), tone: "sun", value: "" },
    render: (c) => {
      const p = c.p; const t = p.items.slice(0, 64); if (t.length < 2) return html`${head({ title: p.title })}${empty({ icon: "swords", title: "It takes two", text: "Add another team to draw the bracket." })}`;
      const g = game(c, ["items"], () => { const size = 2 ** Math.ceil(Math.log2(t.length)); const slots = seeds(size).map((s) => (s < t.length ? s : null)); const picks = {}; const left = t.map((x) => +x.wins || 0); for (let k = Math.log2(size); k > 0; k--) for (const ms of rounds(slots, picks)) for (const m of ms) if (!m.bye && m.a != null && m.b != null && m.win == null && (left[m.a] || left[m.b])) { const w = left[m.a] >= left[m.b] ? m.a : m.b; picks[m.key] = w; left[w]--; } return { slots, picks }; });
      const rs = rounds(g.slots, g.picks); const K = rs.length; const fin = rs[K - 1][0]; g.rs = rs;
      const team = (m, i) => html`<button type="button" class="lr-bk-team" data-act="win" data-m="${m.key}" data-i="${i ?? ""}"${attrs({ "data-win": i != null && m.win === i, "data-out": m.win != null && m.win !== i, tone: p.tone, disabled: m.a == null || m.b == null || i == null, "aria-pressed": i != null && m.a != null && m.b != null ? String(m.win === i) : null })}><span class="lr-bk-seed lr-tab">${i == null ? "" : i + 1}</span><span class="lr-ellip">${i == null ? raw('<span class="lr-sr">To be decided</span>') : t[i].name}</span>${i != null && m.win === i ? icon("check") : ""}</button>`;
      const match = (m, r) => html`<div class="lr-bk-match" data-key="${m.key}"${attrs({ "data-bye": m.bye, "data-done": m.win != null, "data-in": r > 0 && (m.a != null || m.b != null), "data-r": r || "0" })}><div class="lr-bk-box" role="group" aria-label="${ROUND(rs[r].length)}">${m.bye ? html`<p class="lr-bk-team" data-pass><span class="lr-bk-seed lr-tab">${m.win + 1}</span><span class="lr-ellip">${t[m.win].name}</span><span class="lr-meta">bye</span></p>` : html`${team(m, m.a)}${team(m, m.b)}`}</div></div>`;
      const win = fin.win != null ? t[fin.win] : null;
      return html`${head({ title: p.title })}<div class="lr-bk-scroll" tabindex="0" role="region" aria-label="${p.title || "Bracket"}, scrolls sideways"><div class="lr-bk" style="--k:${K};--half:${Math.max(1, rs[0].length / 2)}">${rs.slice(0, -1).flatMap((ms, r) => { const h = ms.length / 2; return [html`<p class="lr-meta lr-bk-h" style="--c:${r + 1};--m:${2 * K - r - 1}" data-key="h${r}">${ROUND(ms.length)}</p>`, html`<p class="lr-meta lr-bk-h" data-mirror aria-hidden="true" style="--c:${r + 1};--m:${2 * K - r - 1}" data-key="hm${r}">${ROUND(ms.length)}</p>`, html`<div class="lr-bk-round" data-side="a" style="--c:${r + 1}" data-key="a${r}">${ms.slice(0, h).map((m) => match(m, r))}</div>`, html`<div class="lr-bk-round" data-side="b" style="--c:${r + 1};--m:${2 * K - r - 1}" data-key="b${r}">${ms.slice(h).map((m) => match(m, r))}</div>`]; })}<p class="lr-meta lr-bk-h" style="--c:${K}" data-key="hf">Final</p><div class="lr-bk-final" style="--c:${K}" data-key="f"><div class="lr-bk-champ" tone="${p.tone}"${attrs({ fill: win && "solid" })}>${icon("trophy")}<b class="lr-title" size="lg">${win ? win.name : "Champion"}</b></div>${match(fin, K - 1)}</div></div></div>`;
    },
    on: {
      "click [data-act=win]": (e, t, c) => {
        const g = c.state.g; const key = t.dataset.m; const i = +t.dataset.i; const was = g.picks[key]; if (was === i) delete g.picks[key]; else g.picks[key] = i; let [r, m] = key.split(".").map(Number);
        while (was != null && ++r < g.rs.length) { m = Math.floor(m / 2); if (g.picks[`${r}.${m}`] === was) delete g.picks[`${r}.${m}`]; }
        c.refresh(); const fin = g.rs.at(-1)[0]; const name = fin.win != null ? c.p.items[fin.win].name : ""; c.p.value = name; const [r0, m0] = key.split(".").map(Number); const next = c.$(`[data-key="${r0 + 1}.${Math.floor(m0 / 2)}"]`);
        if (was !== i) { if (next) { animate(next.querySelectorAll(".lr-bk-team")[m0 % 2], "slide", { ms: 360 }); const box = c.$(".lr-bk-scroll"); const a = box.getBoundingClientRect(); const b = next.getBoundingClientRect(); if (b.right > a.right || b.left < a.left) box.scrollBy({ left: b.right > a.right ? b.right - a.right : b.left - a.left, behavior: still() ? "auto" : "smooth" }); } else { confetti(c.$(".lr-bk-champ")); feel("success"); animate(c.$(".lr-bk-champ"), "pop", { bounce: .5, ms: 560 }); announce(`${name} wins it`); } }
        c.emit("change", { round: r0, match: m0, winner: c.p.items[i].name, champion: name });
      },
    },
  });

  /* one secret word, one guesser, everybody else gets one clue. Matching clues cancel */
  define("clues", {
    props: { words: list(), players: list(), guesser: "", items: list("clue", "by"), value: 0, tone: "plum" },
    reflect: ["value"],
    render: (c) => {
      const p = c.p; const g = game(c, ["words", "players", "items"], () => round(c, 0)); if (c.state.v !== p.value && p.value !== g.stage && c.state.v !== undefined) g.stage = clamp(p.value, 0, 3); c.state.v = p.value; const st = g.stage; const total = p.words.length; const open = !g.writers.length; const who = open ? `Player ${g.clues.length + 1}` : g.writers[g.clues.length]; const verdict = judge(g.clues.map((x) => x.text), g.word); const out = (i) => g.clues[i].off ?? Boolean(verdict[i]); const good = g.clues.filter((_, i) => !out(i)).length; g.out = out; g.who = who;
      if (g.done) return html`<div class="lr-surface">${finish({ num: g.right, of: total, title: g.right === total ? "Telepathy, clearly" : g.right > total / 2 ? "Good table, this" : "You should talk more", text: "", acts: AGAIN("Play again") })}</div>`;
      const show = (st === 0 && g.seen) || st === 1 || st === 3;
      const bar = {
        0: !g.seen ? html`<p class="lr-title">Pass it to ${who}</p><p class="lr-sub">${g.guesser === "The guesser" ? "Guesser, look away." : `${g.guesser}, look away.`}</p><div class="lr-cluster">${btn({ label: open ? "Show me the word" : `I am ${who}`, icon: "eye", act: "peek", size: "lg" })}${open && g.clues.length > 1 ? btn({ label: "That is everyone", variant: "ghost", act: "stage", i: 1 }) : ""}</div>` : "",
        1: html`<p class="lr-title">${good === g.clues.length ? "No clashes" : good ? `${plural(good, "clue")} left standing` : "They all cancelled out"}</p><p class="lr-sub">Tap a clue to strike or save it.</p>${btn({ label: `Hand over to ${g.guesser === "The guesser" ? "the guesser" : g.guesser}`, trail: "arrow-right", act: "stage", i: 2, size: "lg" })}`,
        2: html`<form class="lr-clue-form" data-key="guess"><label class="lr-title" for="${c.id("g")}">${g.guesser === "The guesser" ? "One guess" : `${g.guesser}, one guess`}</label><div class="lr-clue-entry"><div class="lr-control" size="lg"><input id="${c.id("g")}" autocomplete="off" autocapitalize="off" spellcheck="false"></div>${btn({ label: "Guess", type: "submit", size: "lg" })}</div></form>`,
        3: html`<p class="lr-title">${g.ok ? "Got it in one" : g.said ? html`Not <em>${g.said}</em>, sadly` : "Passed"}</p><div class="lr-cluster">${btn({ label: total && g.i + 1 >= total ? "Final score" : "Next word", trail: "arrow-right", act: "round", size: "lg" })}<span class="lr-label lr-tab">${g.right} of ${g.i + 1} so far</span></div>`,
      }[st];
      return html`<div class="lr-clues" data-stage="${st}"><div class="lr-clue-word lr-surface" tone="${st === 3 ? (g.ok ? "mint" : "bad") : p.tone}" fill="solid"><p class="lr-display" data-key="${show ? "w" : "h"}${g.i}"${attrs({ "aria-label": show ? g.word : "The word is hidden", role: show ? null : "img", style: `--len:${Math.max(4, [...g.word].length)}` })}>${show ? g.word : html`<span class="lr-clue-mask" aria-hidden="true">${[1, 2, 3, 4, 5].map(() => raw("<i></i>"))}</span>`}</p>
        ${st === 0 && g.seen ? html`<form class="lr-clue-form" data-key="clue${g.clues.length}"><label class="lr-title" for="${c.id("c")}">${who}, one word</label><div class="lr-clue-entry"><div class="lr-control" size="lg"><input id="${c.id("c")}" autocomplete="off" autocapitalize="off" spellcheck="false" maxlength="24"></div>${btn({ label: "Hide it", type: "submit", size: "lg" })}</div><p class="lr-sub" role="alert">${g.warn}</p></form>` : html`<div class="lr-clue-bar" data-key="bar${st}">${bar}</div>`}</div>
        <ul class="lr-clue-wall" role="list">${g.clues.map((x, i) => { const off = out(i); const back = st === 0 || (st === 2 && off); return html`<li data-key="${g.i}.${i}" style="--a:${((hash(x.by + i) % 5) - 2) * .7}deg"><${raw(st === 1 ? "button" : "div")} class="${st === 1 ? "lr-clue lr-press" : "lr-clue"}"${attrs({ type: st === 1 && "button", "data-act": st === 1 && "strike", "data-i": i, "aria-pressed": st === 1 ? String(off) : null, "data-off": off && !back, "data-back": back })}>${back ? html`<span class="lr-clue-back">${icon(st === 0 ? "check" : "x")}</span><span class="lr-meta">${st === 0 ? x.by : "Cancelled"}</span>` : html`<b class="lr-title" size="lg">${x.text}</b><span class="lr-meta">${x.by}</span>${off && html`<span class="lr-stamp" tone="bad">${x.off == null && verdict[i] === "word" ? "Cheating" : x.off == null ? "Same" : "Out"}</span>`}`}</${raw(st === 1 ? "button" : "div")}></li>`; })}${st === 0 && !open && g.writers.slice(g.clues.length).map((n) => html`<li data-key="w${n}"><div class="lr-clue" data-wait><span class="lr-meta">${n}</span></div></li>`)}</ul></div>`;
    },
    on: {
      "click [data-act=peek]": (e, t, c) => { const g = c.state.g; g.seen = true; g.warn = ""; c.refresh(); c.$("input").focus({ preventScroll: true }); },
      "click [data-act=stage]": (e, t, c) => stage(c, +t.dataset.i),
      "click [data-act=strike]": (e, t, c) => { const g = c.state.g; const i = +t.dataset.i; g.clues[i].off = !g.out(i); c.refresh(); if (g.clues[i].off) slam(c, [i]); },
      "click [data-act=round]": (e, t, c) => { const g = c.state.g; const n = g.i + 1; c.emit("round", { word: g.word, guess: g.said, right: g.ok }); if (c.p.words.length && n >= c.p.words.length) { g.done = true; c.refresh(); c.$(".lr-finish h3").focus({ preventScroll: true }); animate(c.$(".lr-finish .lr-num"), "pop", { bounce: .5, ms: 620 }); if (g.right > n / 2) confetti(c.$(".lr-finish .lr-num")); c.emit("finish", { right: g.right, of: n }); return; } c.state.g = round(c, n, g.right); c.state.g.stage = 0; move(c); go(c, "[data-act=peek]"); c.$("[data-act=peek]").focus({ preventScroll: true }); },
      "click [data-act=again]": (e, t, c) => { c.state.g = { ...round(c, 0), clues: [], stage: 0 }; move(c); go(c, "[data-act=peek]"); },
      "change input": (e) => e.stopPropagation(),
      "submit .lr-clue-form": (e, t, c) => {
        e.preventDefault(); const g = c.state.g; const v = t.querySelector("input").value.trim(); const nope = (m) => { animate(t.querySelector(".lr-control"), "shake", { ms: 320 }); feel("error"); if (m) { g.warn = m; c.refresh(); } };
        if (g.stage === 2) { if (!v) return nope(); g.said = v; g.ok = judge([v], g.word)[0] === "word"; if (g.ok) g.right++; stage(c, 3); animate(c.$(".lr-display"), "pop", { bounce: .5, ms: 620 }); if (g.ok) confetti(c.$(".lr-display")); feel(g.ok ? "success" : "error"); return undefined; }
        if (!v) return nope(); if (/\s/.test(v)) return nope("One word. That is the whole game."); g.warn = ""; g.clues.push({ text: v, by: g.who, off: null }); g.seen = false; c.emit("clue", { by: g.who, clue: v });
        if (g.writers.length && g.clues.length >= g.writers.length) stage(c, 1); else { c.refresh(); animate(c.$$(".lr-clue-wall li")[g.clues.length - 1], "pop"); c.$("[data-act=peek]").focus({ preventScroll: true }); } return undefined;
      },
    },
  });

  /* "Label|weight|tone". Flick it or press the middle; the odds are the slices */
  define("wheel", {
    host: "lr-surface",
    props: { label: "", items: list("label", "weight", "tone"), value: "" },
    render: (c) => {
      const it = c.p.items.length ? c.p.items : [{ label: "Yes" }, { label: "No" }, { label: "Maybe" }, { label: "Ask again" }]; const g = game(c, ["items"], () => ({ rot: 0, won: -1 })); const w = it.map((x) => Math.max(0, x.weight === "" || x.weight == null ? 1 : +x.weight || 0)); const sum = w.reduce((a, b) => a + b, 0) || 1; let a = 0; const n = it.length;
      g.s = it.map((x, i) => { const s = { label: x.label, a, b: a + w[i] / sum, tone: x.tone || TONES[(i % TONES.length + (i === n - 1 && n % TONES.length === 1 && n > 1 ? 3 : 0)) % TONES.length] }; a = s.b; return s; }); const won = g.s[g.won];
      return html`<div class="lr-wheel"><div class="lr-wheel-box"><svg class="lr-wheel-disc" viewBox="-102 -102 204 204" aria-hidden="true" data-own style="transform:rotate(${g.rot}deg)">${g.s.map((s) => { const arc = (s.b - s.a) * 2 * Math.PI * 62; const l = [...s.label]; const fs = Math.min(13, arc * .62, Math.max(7.5, 62 / (l.length * .54))); const room = Math.max(1, Math.floor(63 / (fs * .54))); const mid = ((s.a + s.b) / 2) * 360 - 90; const over = mid > 90; const t = l.length > room ? `${l.slice(0, room - 1).join("")}…` : s.label; return html`<path class="lr-wheel-slice" tone="${s.tone}" d="${s.b > s.a ? wedge(0, 0, 0, 97, s.a, s.b) : ""}"/>${fs > 4 && html`<text x="${over ? -90 : 90}" y="0" text-anchor="${over ? "start" : "end"}" dominant-baseline="central" font-size="${fs.toFixed(1)}" transform="rotate(${over ? mid + 180 : mid})">${t}</text>`}`; })}<circle class="lr-wheel-rim" r="97"/></svg><i class="lr-wheel-pin" aria-hidden="true"></i><button type="button" class="lr-wheel-hub" data-act="spin" data-feel="heavy" aria-label="Spin the wheel: ${g.s.slice(0, 12).map((x) => x.label).join(", ")}">Spin</button></div>
        <div class="lr-wheel-say">${c.p.label && html`<p class="lr-sub">${c.p.label}</p>`}<p class="lr-title" size="lg" role="status">${won ? won.label : g.busy ? html`<em>Round it goes</em>` : html`<em>Give it a spin</em>`}</p></div></div>`;
    },
    on: { "click [data-act=spin]": (e, t, c) => c.el.spin() },
    setup: (c) => {
      const ang = (e) => { const r = c.$(".lr-wheel-box").getBoundingClientRect(); return Math.atan2(e.clientY - r.top - r.height / 2, e.clientX - r.left - r.width / 2) * 180 / Math.PI; }; let last = 0; let v = 0; let t = 0;
      return drag(c.el, { start: (e) => { if (!e.target.closest(".lr-wheel-disc") || c.state.g.busy) return false; last = ang(e); v = 0; t = e.timeStamp; return undefined; }, move: ({ e }) => { const a = ang(e); let d = a - last; if (d > 180) d -= 360; if (d < -180) d += 360; v = v * .5 + (d / Math.max(1, e.timeStamp - t)) * .5; last = a; t = e.timeStamp; turnWheel(c, c.state.g.rot + d); }, end: ({ e }) => { if (e.timeStamp - t < 90 && Math.abs(v) > .15) c.el.spin(v); } });
    },
    methods: {
      spin(c, v = 1.4) {
        const g = c.state.g; if (g.busy) return; const r = chance(); let i = g.s.findIndex((s) => r < s.b); if (i < 0) i = g.s.length - 1; const s = g.s[i]; const hit = (s.a + (s.b - s.a) * (.12 + chance() * .76)) * 360; const dir = Math.sign(v) || 1; const turns = clamp(Math.round(Math.abs(v) * 4), 3, 9); const base = ((-hit - g.rot) % 360 + 360) % 360; const to = g.rot + (dir > 0 ? base + 360 * turns : base - 360 * (turns + 1));
        g.busy = true; g.won = -1; c.refresh(); tween(g.rot, to, (x) => { turnWheel(c, x); if (x !== to) return; g.rot = ((to % 360) + 360) % 360; g.busy = false; g.won = i; c.p.value = s.label; c.refresh(); animate(c.$(".lr-wheel-say .lr-title"), "pop", { bounce: .5, ms: 520 }); confetti(c.$(".lr-wheel-pin"), { count: 26 }); feel("success"); c.emit("change", { label: s.label, index: i }); }, { ms: 2600 + turns * 260 });
      },
    },
  });

  /* items: icon names, words, or "Japan|Tokyo" pairs */
  define("memory", {
    props: { title: "", items: list("a", "b"), pairs: 8, tone: "sky" },
    render: (c) => {
      const p = c.p; const g = game(c, ["items", "pairs"], () => dealMemory(p)); const n = g.cards.length; const best = (lo) => { let k = lo; while (k > 2 && n % k) k--; return k; }; const won = g.done.size === g.n; const cols = best(n <= 6 ? 3 : n <= 20 ? 4 : n <= 30 ? 5 : 6); const wide = (() => { for (const k of [Math.ceil(Math.sqrt(n * 2.2)), 0, 1, -1, 2, -2, 3]) { const x = k > 3 ? k : Math.ceil(Math.sqrt(n * 2.2)) + k; if (x > 1 && n % x === 0) return x; } return Math.ceil(Math.sqrt(n * 2)); })();
      return html`<div class="lr-mem"><div class="lr-between lr-mem-top"><p class="lr-title">${won ? `All ${g.n}, in ${plural(g.turns, "turn")}` : p.title || "Find the pairs"}</p>${won ? AGAIN("Deal again", "again", { tone: "ink", size: "sm" }) : html`<span class="lr-label lr-tab">${plural(g.turns, "turn")}</span>`}</div><div class="lr-mem-grid" tone="${p.tone}" role="group" aria-label="${n} cards" style="--c:${cols};--w:${wide}">${g.cards.map((x, i) => { const face = g.up.includes(i) || g.done.has(x.pair); const said = x.img ? x.img.replace(/-/g, " ") : x.text; return html`<button type="button" class="lr-mem-card" data-act="flip" data-i="${i}" data-feel="none"${attrs({ "data-up": face, "data-done": g.done.has(x.pair), "aria-label": `Card ${i + 1}, ${face ? said : "face down"}${g.done.has(x.pair) ? ", matched" : ""}` })}><span class="lr-mem-in"><span class="lr-mem-back"></span><span class="lr-mem-face" tone="${x.tone}">${face || g.seen.has(i) ? (x.img ? icon(x.img) : html`<b class="lr-title">${x.text}</b>`) : ""}</span></span></button>`; })}</div></div>`;
    },
    on: {
      "click [data-act=again]": (e, t, c) => { c.state.g = dealMemory(c.p); c.refresh(); stagger(c.$$(".lr-mem-card"), "pop", { step: 30, max: 24 }); c.$(".lr-mem-card").focus({ preventScroll: true }); },
      "click [data-act=flip]": (e, t, c) => {
        const g = c.state.g; const i = +t.dataset.i; const x = g.cards[i]; if (g.up.includes(i) || g.done.has(x.pair)) return; if (g.up.length === 2) { clearTimeout(g.t); g.up = []; } g.up.push(i); g.seen.add(i); feel("toggle"); const [a, b] = g.up; if (g.up.length === 2) g.turns++;
        if (g.up.length === 2 && g.cards[a].pair === g.cards[b].pair) { g.done.add(x.pair); g.up = []; c.refresh(); setTimeout(() => { for (const k of [a, b]) animate(c.$$(".lr-mem-card")[k], "bump", { ms: 360 }); feel("success"); }, still() ? 0 : 260); announce("A pair"); c.emit("match", { pair: x.pair }); if (g.done.size === g.n) { setTimeout(() => confetti(c.$(".lr-mem-grid")), 400); announce(`All found in ${g.turns} turns`); c.$("[data-act=again]")?.focus({ preventScroll: true }); c.emit("finish", { turns: g.turns }); } return; }
        c.refresh(); if (g.up.length === 2) g.t = setTimeout(() => { g.up = []; c.refresh(); feel("drop"); }, 1100);
      },
      keydown: (e, t, c) => { const b = e.target.closest(".lr-mem-card"); if (!b) return; const all = c.$$(".lr-mem-card"); const cols = getComputedStyle(c.$(".lr-mem-grid")).gridTemplateColumns.split(" ").length; const f = rtl(c.el) ? -1 : 1; const d = { ArrowRight: f, ArrowLeft: -f, ArrowDown: cols, ArrowUp: -cols }[e.key]; if (!d) return; const j = all[all.indexOf(b) + d]; if (j) { e.preventDefault(); j.focus(); } },
    },
  });

  define("phases", {
    props: { label: "", items: list("label", "icon"), value: 0, tone: "sun" },
    reflect: ["value"],
    render: (c) => { const it = c.p.items.length ? c.p.items : ["Write", "Check", "Guess", "Score"].map((label) => ({ label })); const v = clamp(c.p.value, 0, it.length); return html`${c.p.label && html`<p class="lr-label lr-ph-label">${c.p.label}</p>`}<ol class="lr-ph" role="list" tone="${c.p.tone}">${it.map((x, i) => html`<li${attrs({ "data-s": i < v ? "done" : i === v ? "now" : "next" })}><button type="button" class="lr-ph-step" data-i="${i}"${attrs({ "aria-current": i === v ? "step" : null, "aria-label": `${x.label}${i < v ? ", done" : ""}` })}>${i < v ? icon("check") : x.icon ? icon(x.icon) : html`<b class="lr-tab">${i + 1}</b>`}<span>${x.label}</span></button></li>`)}</ol>`; },
    on: { "click .lr-ph-step": (e, t, c) => { c.set({ value: +t.dataset.i }); c.emit("change", { value: c.p.value }); } },
    setup: (c) => roving(c.el, ".lr-ph-step", { axis: "x", current: "[aria-current]" }),
    update: (c, ch) => { if (!ch.has("value")) return; const el = c.$("[aria-current]"); if (!el) return; animate(el, "bump", { ms: 300 }); const box = c.$(".lr-ph"); const r = el.getBoundingClientRect(); const b = box.getBoundingClientRect(); if (r.left < b.left || r.right > b.right) box.scrollBy({ left: r.left - b.left - 8, behavior: still() ? "auto" : "smooth" }); },
    methods: { next: (c) => { c.set({ value: c.p.value + 1 }); c.emit("change", { value: c.p.value }); } },
  });
};
