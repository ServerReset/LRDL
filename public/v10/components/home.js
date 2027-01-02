/* Home: the plants, the pets, the shop, the chores, the week's dinners and the rest of a household. */
import { define, html, raw, attrs, list, oneOf } from "../core/element.js";
import { btn, ibtn, chip, avatar, head, empty, track, icon, art } from "../kit/parts.js";
import { book, keep, undoable, acts, dress, uid } from "../kit/life.js";
import { spark } from "../kit/chart.js";
import { drag, clamp, copy, announce } from "../core/input.js";
import { animate, flip, still, confetti } from "../core/motion.js";
import { openPanel, closePanel, toast } from "../core/overlay.js";
import { num, money, toneOf, hash, date, TONES } from "../core/format.js";
import { feel } from "../core/feel.js";
import * as H from "../kit/home.js";

const bits = (s) => String(s || "").split(",").map((x) => x.trim()).filter(Boolean);
const short = (s) => (s.length > 28 ? `${s.slice(0, 26)}…` : s);
const plural = (n, one, many = `${one}s`) => `${num(n)} ${n === 1 ? one : many}`;
/* a reader for smart fields: takes what each pattern finds, tints it, leaves the rest as the name */
const read = (...rules) => (text) => { let rest = text; const marks = []; const got = rules.map(([re, tone]) => { const m = rest.match(re); if (!m) return null; marks.push([m.index, m.index + m[0].length, tone]); rest = rest.slice(0, m.index) + "\u0000".repeat(m[0].length) + rest.slice(m.index + m[0].length); return m; }); return { marks, got, name: rest.replace(/\0+/g, " ").replace(/\s+/g, " ").trim() }; };
const cap = (s) => s.charAt(0).toUpperCase() + s.slice(1);
const keyOf = (t) => t.closest("[data-key]")?.dataset.key;
const drop = (c, text, fn) => undoable(c, text, fn);
const remover = (label) => ibtn("x", label, { size: "sm", act: "bin", cls: "lr-hm-x" });
const title = (name, aside) => html`${name}${aside ? html` <em>${aside}</em>` : ""}`;

export default () => {
  /* ── plants ───────────────────────────────────────────────────────── */
  const plants = (c) => book(c, "items", () => c.p.items.map((x, i) => ({ id: uid("p"), name: x.name, every: clamp(parseInt(x.every, 10) || 7, 1, 365), last: H.asDay(x.watered), kind: H.PLANT_KINDS.includes(x.kind) ? x.kind : H.PLANT_KINDS[H.PLANT_KINDS.length > 0 ? (hash(x.name) + i) % 4 : 0] })));
  const due = (p) => p.every - H.between(p.last, H.today());
  const thirst = (p) => clamp(1 - (due(p) - 0) / Math.min(3, p.every), 0, 1) * (due(p) < 0 ? 1 : .6);
  const dueWords = (d) => (d < 0 ? `${plural(-d, "day")} late` : d === 0 ? "Water today" : d === 1 ? "Tomorrow" : `In ${d} days`);
  const readPlant = read([/\b(?:every )?(\d+) ?d(?:ays?)?\b/i, "sky"], [/\b(weekly|daily|fortnightly|monthly)\b/i, "sky"], [/\b(cactus|fern|flower|leaf)\b/i, "mint"]);
  const POTS = ["rust", "sun", "sky", "plum", "pink", "teal"];
  define("plants", {
    host: "lr-surface",
    props: { title: "Plants", items: list("name", "every", "watered", "kind"), save: "" },
    render: (c) => {
      const all = plants(c); const dry = all.filter((p) => due(p) <= 0).length;
      return html`${head({ title: title(c.p.title, all.length && (dry ? `${dry} thirsty` : "all happy")), trail: dry > 1 && btn({ label: "Water them all", icon: "droplets", size: "sm", tone: "sky", act: "all" }) })}
      <ul class="lr-hm-sill" aria-label="${c.p.title}">${all.map((p, i) => { const d = due(p); return html`<li data-key="${p.id}"${attrs({ "data-dry": d <= 0, "data-wet": c.state.wet === p.id })}><button type="button" class="lr-hm-sill-pot" data-act="water" data-feel="none" >${H.plant(p.kind, thirst(p), POTS[i % POTS.length])}<span class="lr-label">${p.name}</span><span class="lr-meta lr-hm-sill-due"${attrs({ tone: d < 0 ? "bad" : null })}>${dueWords(d)}</span><span class="lr-sr">, water it</span></button>${remover(`Remove ${p.name}`)}</li>`; })}</ul>
      ${!all.length && empty({ icon: "sprout", title: "No plants yet", text: "Nothing to neglect. Add one below.", tone: "mint" })}
      ${H.addField({ placeholder: "Basil every 2 days", label: "Add a plant" })}`;
    },
    on: {
      ...acts({
        water: (c, t) => { const p = plants(c).find((x) => x.id === keyOf(t)); if (p.last === H.today()) { feel("tick"); animate(t.querySelector(".lr-hm-plant"), "wiggle"); announce(`${p.name} already had a drink today`); return; } c.state.wet = p.id; feel("success"); drop(c, `Watered ${short(p.name)}`, () => { p.last = H.today(); }); clearTimeout(c.state.t); c.state.t = setTimeout(() => { c.state.wet = ""; c.refresh(); }, 1200); },
        all: (c) => { const dry = plants(c).filter((p) => due(p) <= 0); feel("success"); drop(c, `Watered ${plural(dry.length, "plant")}`, () => dry.forEach((p) => { p.last = H.today(); })); },
        bin: (c, t) => { const p = plants(c).find((x) => x.id === keyOf(t)); drop(c, `Removed ${short(p.name)}`, () => { c.state.data = plants(c).filter((x) => x !== p); }); },
      }),
    },
    setup: (c) => {
      H.addOn(c, readPlant, (r, text) => { const [n, word, kind] = r.got; const name = cap(r.name || text.trim()); plants(c).push({ id: uid("p"), name, every: n ? +n[1] : { daily: 1, weekly: 7, fortnightly: 14, monthly: 30 }[word?.[1].toLowerCase()] || 7, last: H.today(), kind: kind?.[1].toLowerCase() || H.PLANT_KINDS[hash(name) % 4] }); keep(c); feel("drop"); });
      c.cleanup(H.rove(c.$(".lr-hm-sill"), ".lr-hm-sill-pot"));
      return () => clearTimeout(c.state.t);
    },
  });

  /* ── pets ─────────────────────────────────────────────────────────── */
  const CARE = [[/walk|run/i, "footprints"], [/pill|med|tablet|drop|flea|worm/i, "pill"], [/litter|cage|hutch|clean/i, "sparkles"], [/water/i, "droplet"], [/brush|groom|bath/i, "bath"], [/play/i, "bone"]];
  const careIcon = (s) => CARE.find(([re]) => re.test(s))?.[1] || "utensils";
  const petTone = ["sun", "sky", "mint", "pink", "plum"];
  const pets = (c) => book(c, "items", (old) => c.p.items.map((x, i) => { const was = old?.find((p) => p.name === x.name); return { id: uid("q"), name: x.name, kind: ["dog", "cat", "rabbit"].includes(x.kind) ? x.kind : "dog", care: (bits(x.care).length ? bits(x.care) : ["Breakfast", "Dinner"]).map((s) => { const [what, time = ""] = s.split("@"); return { what, time, at: "" }; }), weights: was?.weights || String(x.weights).split(/[ ,]+/).map(Number).filter((n) => n > 0), tone: x.tone || petTone[i % 5] }; }), { daily: true });
  const petNow = (c) => { const all = pets(c); return all.find((p) => p.id === c.state.who) || all[0]; };
  const kg = (n) => num(n, { minimumFractionDigits: 1, maximumFractionDigits: 1 });
  define("pets", {
    host: "lr-surface",
    props: { title: "Pets", items: list("name", "kind", "care", "weights", "tone"), unit: "kg", save: "" },
    render: (c) => {
      const all = pets(c); const p = petNow(c);
      if (!p) { dress(c, "sun", "solid"); return html`${empty({ icon: "paw-print", title: "No pets yet", text: "Who is being fed around here?", tone: "ink" })}${H.addField({ placeholder: "Biscuit the dog", label: "Add a pet" })}`; }
      dress(c, p.tone, "solid"); const done = p.care.filter((x) => x.at).length; const left = p.care.length - done; const w = p.weights.at(-1); const diff = w && p.weights.length > 1 ? Math.round((w - p.weights[0]) * 10) / 10 : 0;
      return html`<div class="lr-hm-pets-top">${H.petHead(p.kind, p.care.length ? done / p.care.length : 1)}<div class="lr-hm-pets-name"><h3 class="lr-title" size="lg">${p.name}</h3><p class="lr-sub" role="status">${left ? `${plural(left, "thing")} left today` : "Fed, walked, smug."}</p>${all.length > 1 && html`<div class="lr-cluster lr-hm-pets-who" role="group" aria-label="Which pet">${all.map((x) => chip(x.name, { button: true, pressed: x === p, act: "who", i: x.id }))}</div>`}</div></div>
      <ul class="lr-hm-pets-care" aria-label="Today for ${p.name}">${p.care.map((x, i) => html`<li data-key="${p.id}-${i}"><button type="button" class="lr-press lr-hm-pets-job" data-act="job" data-i="${i}" aria-pressed="${String(Boolean(x.at))}" data-feel="none">${icon(x.at ? "check" : careIcon(x.what))}<span class="lr-label">${x.what}</span><span class="lr-meta">${x.at ? `Done ${x.at}` : x.time || "Any time"}</span></button></li>`)}</ul>
      <div class="lr-hm-pets-weight"><div><p class="lr-num">${w ? kg(w) : "–"}<small> ${c.p.unit}</small></p><p class="lr-meta">${!w ? "Not weighed yet" : !diff ? "Holding steady" : `${diff > 0 ? "Up" : "Down"} ${kg(Math.abs(diff))} ${c.p.unit} over ${p.weights.length} weigh-ins`}</p></div>${p.weights.length > 1 && spark(p.weights, { area: false, h: 44, label: `Weight trend, ${p.weights.map(kg).join(", ")}` })}<div class="lr-cluster lr-hm-pets-scale">${ibtn("minus", "Weighs 0.1 less", { act: "less", variant: "solid", size: "sm" })}${ibtn("plus", "Weighs 0.1 more", { act: "more", variant: "solid", size: "sm" })}</div></div>`;
    },
    on: {
      ...acts({
        who: (c, t) => { c.state.who = t.dataset.i; c.refresh(); animate(c.$(".lr-hm-pet-head"), "pop"); },
        job: (c, t) => { const p = petNow(c); const x = p.care[t.dataset.i]; x.at = x.at ? "" : date(new Date(), { hour: "2-digit", minute: "2-digit" }); const all = p.care.every((y) => y.at); feel(x.at ? "success" : "tap"); keep(c); if (x.at) animate(c.$(".lr-hm-pet-head"), all ? "wiggle" : "bump", { ms: 600 }); if (x.at && all) confetti(c.$(".lr-hm-pet-head"), { count: 24 }); },
        less: (c) => weigh(c, -.1), more: (c) => weigh(c, .1),
      }),
    },
    setup: (c) => { if (c.$(".lr-hm-add")) H.addOn(c, read([/\b(?:the )?(dog|cat|rabbit)\b/i, "sun"]), (r, text) => { pets(c).push({ id: uid("q"), name: cap(r.name || text.trim()), kind: r.got[0]?.[1].toLowerCase() || "dog", care: [{ what: "Breakfast", time: "", at: "" }, { what: "Dinner", time: "", at: "" }], weights: [], tone: "sun" }); keep(c); }); },
  });
  /* today's weigh-in is one entry, however many taps it takes */
  function weigh(c, d) { const p = petNow(c); const base = p.weights.at(-1) || (p.kind === "dog" ? 10 : p.kind === "cat" ? 4 : 2); const v = Math.max(.1, Math.round((base + (p.weights.length ? d : 0)) * 10) / 10); if (c.state.weighed === p.id) p.weights[p.weights.length - 1] = v; else { p.weights.push(v); c.state.weighed = p.id; } keep(c); }

  /* ── shopping list ────────────────────────────────────────────────── */
  const item = (name, qty = "") => ({ id: uid("s"), name: cap(String(name).trim()), qty: String(qty).trim(), got: false, aisle: H.aisleOf(name) });
  const shop = (c) => book(c, "items", () => c.p.items.map((x) => item(x.name, x.qty)));
  const readShop = read([/^\s*(\d+(?:\.\d+)? ?(?:x|×|kg|g|ml|l|litres?|packs?|tins?|cans?|bags?)?)(?=\s)/i, "sky"], [/(?<=\s)(?:x|×) ?\d+\s*$|(?<=\s)\d+(?:\.\d+)? ?(?:x|×|kg|g|ml|l|packs?|tins?)\s*$/i, "sky"]);
  const listText = (c) => H.AISLES.map(([name], a) => { const rows = shop(c).filter((x) => x.aisle === a && !x.got); return rows.length ? `${name}\n${rows.map((x) => `- ${x.name}${x.qty ? ` (${x.qty})` : ""}`).join("\n")}` : ""; }).filter(Boolean).join("\n\n");
  const addItems = (c, entries) => { const all = shop(c); let n = 0; for (const e of [entries].flat()) { const x = typeof e === "string" ? item(e) : item(e.name, e.qty); if (!x.name) continue; const same = all.find((y) => y.name.toLowerCase() === x.name.toLowerCase()); if (same) { if (same.got) { same.got = false; same.qty = x.qty; n++; } else if (x.qty && x.qty !== same.qty) { same.qty = x.qty; n++; } } else { all.push(x); n++; } } if (n) keep(c); return n; };
  define("shopping-list", {
    host: "lr-surface",
    props: { title: "Shopping", items: list("name", "qty"), save: "" },
    render: (c) => {
      const all = shop(c); const left = all.filter((x) => !x.got); const got = all.filter((x) => x.got);
      const line = (x) => html`<li data-key="${x.id}"${attrs({ "data-got": x.got })}>${H.tick(x.got, x.name, { act: "got" })}<span class="lr-hm-shop-name" data-act="got" aria-hidden="true">${x.name}</span>${x.qty && html`<span class="lr-hm-shop-qty lr-tab">${x.qty}</span>`}${remover(`Remove ${x.name}`)}</li>`;
      return html`${head({ title: title(c.p.title, all.length && (left.length ? `${left.length} to get` : "got the lot")), trail: all.length > 0 && ibtn("share", "Share the list", { act: "share", variant: "solid" }) })}
      ${H.addField({ placeholder: "2 avocados", label: "Add to the list" })}
      ${all.length > 0 && track((got.length / all.length) * 100, { size: "sm", tone: "mint", label: "In the basket" })}
      <div class="lr-hm-shop-aisles">${H.AISLES.map(([name, tone], a) => { const rows = left.filter((x) => x.aisle === a); return rows.length > 0 && html`<section data-key="a${a}"><h4 class="lr-hm-shop-aisle"><i class="lr-dot" tone="${tone}"></i>${name}</h4><ul>${rows.map(line)}</ul></section>`; })}</div>
      ${got.length > 0 && html`<section class="lr-hm-shop-done" data-key="done"><header class="lr-between"><h4 class="lr-hm-shop-aisle">${icon("shopping-basket")}In the basket</h4>${btn({ label: "Empty it", size: "sm", variant: "ghost", act: "clear" })}</header><ul>${got.map(line)}</ul></section>`}
      ${!all.length && empty({ icon: "shopping-basket", title: "Nothing on the list", text: "Type it once. It finds its own aisle.", tone: "sun" })}`;
    },
    on: {
      ...acts({
        got: (c, t) => { const x = shop(c).find((y) => y.id === keyOf(t)); const focused = t.closest("li").contains(document.activeElement); flip(c.$$("li[data-key]"), () => { x.got = !x.got; keep(c); }); if (focused) c.$(`li[data-key="${x.id}"] .lr-hm-check`)?.focus(); if (x.got && shop(c).every((y) => y.got)) confetti(c.el, { count: 30 }); },
        bin: (c, t) => { const x = shop(c).find((y) => y.id === keyOf(t)); drop(c, `Removed ${short(x.name)}`, () => { c.state.data = shop(c).filter((y) => y !== x); }); },
        clear: (c) => drop(c, "Basket emptied", () => { c.state.data = shop(c).filter((y) => !y.got); }),
        share: async (c) => { const text = listText(c) || "Nothing left to get."; c.emit("share", { text }); if (navigator.share) { try { await navigator.share({ title: c.p.title, text }); return; } catch (e) { if (e.name === "AbortError") return; } } if (await copy(text)) toast({ text: "List copied", tone: "mint" }); },
      }),
    },
    methods: { add: (c, entries) => addItems(c, entries), text: (c) => listText(c) },
    setup: (c) => { H.addOn(c, readShop, (r, text) => { const q = (r.got[0] || r.got[1])?.[0] || ""; addItems(c, { name: r.name || text, qty: q.replace(/^(?:x|×) ?|(?<=^\d+) ?(?:x|×)$/gi, "").trim() }); feel("drop"); }); },
  });

  /* ── chores ───────────────────────────────────────────────────────── */
  const chores = (c) => book(c, "items", () => ({ list: c.p.items.map((x) => ({ id: uid("h"), name: x.name, effort: clamp(parseInt(x.effort, 10) || 1, 1, 5) })), done: {}, moved: {} }));
  const team = (c) => (c.p.people.length ? c.p.people : ["Me"]);
  const weekNo = (c) => Math.floor((Date.parse(`${H.today()}T00:00Z`) / 864e5 + 3) / 7) + (c.state.shift || 0);
  const monday = (n) => H.plus("1970-01-05", (n - 1) * 7);
  const turns = (c) => { const d = chores(c); const w = weekNo(c); const who = H.rota(team(c), d.list, w); return d.list.map((x, i) => ({ ...x, who: (d.moved[`${w}:${x.id}`] ?? who[i]) % team(c).length, done: Boolean(d.done[`${w}:${x.id}`]) })); };
  const PEOPLE = ["sky", "sun", "mint", "pink", "plum", "rust", "teal"];
  define("chores", {
    props: { title: "Chores", people: list(), items: list("name", "effort"), save: "" },
    render: (c) => {
      const all = turns(c); const w = weekNo(c); const s = c.state.shift || 0; const from = monday(w);
      return html`<div class="lr-hm-chores">${head({ title: title(c.p.title, !s ? "this week" : s === 1 ? "next week" : s === -1 ? "last week" : `week of ${H.shortDay(from)}`), sub: `${H.shortDay(from)} to ${H.shortDay(H.plus(from, 6))}`, trail: html`${ibtn("chevron-left", "Previous week", { act: "back", variant: "solid", size: "sm" })}${ibtn("chevron-right", "Next week", { act: "next", variant: "solid", size: "sm" })}` })}
      ${!all.length ? html`<div class="lr-surface">${empty({ icon: "sparkles", title: "No chores", text: "Either spotless or in denial. Add one below.", tone: "sky" })}</div>` : html`<div class="lr-hm-chores-people">${team(c).map((name, p) => { const mine = all.filter((x) => x.who === p); const total = mine.reduce((n, x) => n + x.effort, 0); const done = mine.filter((x) => x.done).reduce((n, x) => n + x.effort, 0); return html`<section class="lr-surface lr-hm-chores-person" fill="solid" tone="${PEOPLE[p % 7]}" data-key="p${p}" aria-label="${name}"><header>${avatar(name, { tone: "ink", deco: true })}<h4 class="lr-title lr-ellip" size="sm">${name}</h4><span class="lr-num" aria-label="${done} of ${total} points done">${done}<small>/${total}</small></span></header><ul>${mine.map((x) => html`<li data-key="${x.id}"${attrs({ "data-done": x.done })}>${H.tick(x.done, `${x.name}, ${name}`, { act: "done" })}<span class="lr-hm-chores-name">${x.name}</span><span class="lr-hm-chores-effort" role="img" aria-label="${plural(x.effort, "point")}">${Array.from({ length: x.effort }, () => raw("<i></i>"))}</span>${team(c).length > 1 && ibtn("arrow-left-right", `Hand ${x.name} to ${team(c)[(p + 1) % team(c).length]}`, { size: "sm", act: "hand" })}${remover(`Remove ${x.name}`)}</li>`)}</ul>${!mine.length && html`<p class="lr-meta">Week off. Don't gloat.</p>`}</section>`; })}</div>`}
      ${H.addField({ placeholder: "Clean the oven 3", label: "Add a chore, with effort 1 to 5" })}</div>`;
    },
    on: {
      ...acts({
        back: (c) => { c.state.shift = (c.state.shift || 0) - 1; c.refresh(); }, next: (c) => { c.state.shift = (c.state.shift || 0) + 1; c.refresh(); },
        done: (c, t) => { const d = chores(c); const k = `${weekNo(c)}:${keyOf(t)}`; if (d.done[k]) delete d.done[k]; else d.done[k] = true; keep(c); if (turns(c).every((x) => x.done)) confetti(t, { count: 30 }); },
        hand: (c, t) => { const d = chores(c); const id = keyOf(t); const x = turns(c).find((y) => y.id === id); const to = (x.who + 1) % team(c).length; flip(c.$$(".lr-hm-chores li"), () => { d.moved[`${weekNo(c)}:${id}`] = to; keep(c); }); announce(`${x.name} is now ${team(c)[to]}'s`); c.$(`li[data-key="${id}"] [data-act=hand]`)?.focus(); },
        bin: (c, t) => { const x = chores(c).list.find((y) => y.id === keyOf(t)); drop(c, `Removed ${short(x.name)}`, () => { const d = chores(c); d.list = d.list.filter((y) => y !== x); }); },
      }),
    },
    setup: (c) => { H.addOn(c, read([/(?<=\s)[1-5]\s*$/, "sun"]), (r, text) => { chores(c).list.push({ id: uid("h"), name: cap(r.name || text.trim()), effort: +(r.got[0]?.[0] || 1) }); keep(c); feel("drop"); }); },
  });

  /* ── meal plan ────────────────────────────────────────────────────── */
  const DAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
  const meals = (c) => book(c, "items", () => { const dishes = c.p.items.map((x) => ({ name: x.name, needs: bits(x.needs), tone: TONES[hash(x.name) % 7] })); dishes.forEach((d, i) => { d.tone = TONES[i % 7]; }); const times = c.p.meals.length ? c.p.meals : ["Lunch", "Dinner"]; const slots = Array(7 * times.length).fill(""); for (const s of c.p.plan) { const d = DAYS.findIndex((x) => s.day.toLowerCase().startsWith(x.toLowerCase())); const t = times.findIndex((x) => x.toLowerCase() === s.meal.toLowerCase()); if (d >= 0 && t >= 0) slots[d * times.length + t] = s.dish; } return { dishes, times, slots }; });
  const dishOf = (d, name) => d.dishes.find((x) => x.name === name);
  const toneFor = (d, name) => dishOf(d, name)?.tone || toneOf(name);
  const needs = (d) => { const n = new Map(); for (const s of d.slots) for (const x of dishOf(d, s)?.needs || []) { const k = x.toLowerCase(); n.set(k, { name: cap(x), times: (n.get(k)?.times || 0) + 1 }); } return [...n.values()].map((x) => ({ name: x.name, qty: x.times > 1 ? `×${x.times}` : "" })); };
  const put = (c, i, name) => { const d = meals(c); d.slots[i] = name; if (name && !dishOf(d, name)) d.dishes.push({ name, needs: [], tone: toneOf(name) }); keep(c); };
  const swap = (c, a, b) => { const d = meals(c); if (a === b) return; flip(c.$$(".lr-hm-meal-dish"), () => { [d.slots[a], d.slots[b]] = [d.slots[b], d.slots[a]]; keep(c); }); feel("drop"); };
  const slotName = (d, i) => `${DAYS[Math.floor(i / d.times.length)]} ${d.times[i % d.times.length].toLowerCase()}`;
  const pick = (c, cell) => {
    const d = meals(c); const i = +cell.dataset.i; const panel = c.$(".lr-hm-meal-pick");
    panel.innerHTML = String(html`<p class="lr-label">${slotName(d, i)}</p><form class="lr-control" size="sm"><input name="dish" placeholder="Something else" aria-label="A different dish" autocomplete="off"></form><div class="lr-hm-meal-menu">${d.dishes.map((x) => html`<button type="button" class="lr-option" data-dish="${x.name}"${attrs({ "aria-current": d.slots[i] === x.name })}><i class="lr-dot" tone="${x.tone}"></i><span>${x.name}</span></button>`)}${d.slots[i] && html`<button type="button" class="lr-option" data-dish="">${icon("x")}<span>Leave it empty</span></button>`}</div>`);
    panel.setAttribute("aria-label", `Choose ${slotName(d, i)}`); panel.setAttribute("role", "dialog");
    const close = openPanel(panel, cell, { align: "start" });
    const done = (name) => { close(); put(c, i, name); c.$(`.lr-hm-meal-cell[data-i="${i}"]`).focus(); animate(c.$(`.lr-hm-meal-cell[data-i="${i}"] > span`), "pop"); };
    panel.onclick = (e) => { const o = e.target.closest("[data-dish]"); if (o) done(o.dataset.dish); };
    panel.querySelector("form").onsubmit = (e) => { e.preventDefault(); const v = cap(e.target.dish.value.trim()); if (v) done(v); };
    panel.oninput = panel.onchange = (e) => e.stopPropagation();
  };
  define("meal-plan", {
    host: "lr-surface",
    props: { title: "Dinners", items: list("name", "needs"), plan: list("day", "meal", "dish"), meals: list(), to: "", save: "" },
    render: (c) => {
      const d = meals(c); const n = d.slots.filter(Boolean).length;
      return html`${head({ title: title(c.p.title, `${n} of ${d.slots.length} sorted`), trail: btn({ label: "Shop for it", icon: "shopping-basket", size: "sm", tone: "mint", act: "shop", disabled: !needs(d).length }) })}
      <div class="lr-hm-meal-week" style="--times:${d.times.length}">${DAYS.map((day, di) => html`<div class="lr-hm-meal-day" role="group" aria-label="${day}" data-key="${day}"${attrs({ "data-today": (new Date().getDay() + 6) % 7 === di })}><h4>${day}</h4>${d.times.map((time, ti) => { const i = di * d.times.length + ti; const x = d.slots[i]; return html`<button type="button" class="lr-hm-meal-cell" data-act="cell" data-i="${i}" data-feel="tick" tabindex="${H.far() || i === (c.state.at || 0) ? "0" : "-1"}"${attrs({ "data-lift": c.state.lift === i })} data-name="${x}"><span class="lr-sr">${day} </span>${x ? html`<span class="lr-hm-meal-dish" tone="${toneFor(d, x)}"><small>${time}</small><b>${x}</b></span>` : html`<span class="lr-hm-meal-none">${icon("plus")}<small>${time}</small></span><span class="lr-sr">, nothing yet</span>`}</button>`; })}</div>`)}</div>
      ${d.dishes.length > 0 && html`<ul class="lr-hm-meal-tray" aria-label="Dishes. Drag one onto a day">${d.dishes.map((x) => html`<li class="lr-chip" tone="${x.tone}" data-dish="${x.name}"><i class="lr-dot"></i><span>${x.name}</span></li>`)}</ul>`}
      <div class="lr-hm-meal-pick" data-own></div>`;
    },
    on: {
      ...acts({
        cell: (c, t) => { const i = +t.dataset.i; if (c.state.lift != null) { const a = c.state.lift; c.state.lift = null; swap(c, a, i); c.refresh(); return; } pick(c, t); },
        shop: (c) => { const items = needs(meals(c)); const into = c.p.to && document.querySelector(c.p.to); c.emit("shop", { items }); const n = into?.add?.(items); feel("success"); toast({ text: into ? (n ? `${plural(n, "thing")} added to the list` : "The list already has it all") : `${plural(items.length, "ingredient")} on the list`, tone: "mint" }); },
      }),
      "keydown .lr-hm-meal-cell": (e, t, c) => {
        const i = +t.dataset.i; const d = meals(c); const n = d.times.length;
        const way = !H.far() && { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key];
        if (way) {
          /* the week is columns when there is room and rows when there is not: arrows follow what is seen */
          const [a, b] = c.$$(".lr-hm-meal-day"); const cols = Math.abs(a.offsetTop - b.offsetTop) < 2; const x = way[0] * (getComputedStyle(c.el).direction === "rtl" ? -1 : 1);
          const to = i + (cols ? x * n + way[1] : x + way[1] * n);
          e.preventDefault(); if (to >= 0 && to < d.slots.length) { c.state.at = to; c.refresh(); c.$(`.lr-hm-meal-cell[data-i="${to}"]`).focus(); feel("tick"); }
        } else if (e.key === " " && c.state.lift != null) { e.preventDefault(); c.state.ate = true; const from = c.state.lift; c.state.lift = null; swap(c, from, i); c.refresh(); announce("Put down"); } else if (e.key === " " && d.slots[i]) { e.preventDefault(); c.state.ate = true; c.state.lift = i; c.refresh(); feel("heavy"); announce(`Picked up ${d.slots[i]}. Arrows to move, space to put down.`); } else if (e.key === "Escape" && c.state.lift != null) { e.preventDefault(); e.stopPropagation(); c.state.lift = null; c.refresh(); announce("Put back"); } else if ((e.key === "Delete" || e.key === "Backspace") && d.slots[i]) { e.preventDefault(); drop(c, `Cleared ${slotName(d, i)}`, () => { meals(c).slots[i] = ""; }); }
      },
      "focusin .lr-hm-meal-cell": (e, t, c) => { if (c.state.at !== +t.dataset.i) { c.state.at = +t.dataset.i; c.refresh(); } },
      "keyup .lr-hm-meal-cell": (e, t, c) => { if (e.key === " " && c.state.ate) { e.preventDefault(); c.state.ate = false; } },
    },
    setup: (c) => {
      let from = null; let ghost = null; let over = null;
      const under = (x, y) => document.elementsFromPoint(x, y).find((el) => el.matches(".lr-hm-meal-cell") && c.el.contains(el));
      c.cleanup(drag(c.el, {
        start: (e) => { const dish = e.target.closest(".lr-hm-meal-tray [data-dish]"); const cell = e.target.closest(".lr-hm-meal-cell"); if (dish) from = { name: dish.dataset.dish, el: dish }; else if (cell && meals(c).slots[cell.dataset.i]) from = { i: +cell.dataset.i, el: cell.firstElementChild }; else return false; },
        move: ({ x, y }) => { if (!ghost) { const r = from.el.getBoundingClientRect(); ghost = from.el.cloneNode(true); ghost.classList.add("lr-ghost"); ghost.inert = true; ghost.style.cssText += `;position:fixed;inset:0 auto auto 0;margin:0;width:${r.width}px;height:${r.height}px;z-index:99;pointer-events:none`; c.el.append(ghost); from.el.setAttribute("data-lifted", ""); feel("heavy"); } ghost.style.transform = `translate(${x - ghost.offsetWidth / 2}px,${y - ghost.offsetHeight / 2}px) rotate(2deg)`; const o = under(x, y); if (o !== over) { over?.removeAttribute("data-over"); over = o; over?.setAttribute("data-over", ""); feel("tick"); } },
        end: () => { ghost?.remove(); ghost = null; from.el.removeAttribute("data-lifted"); over?.removeAttribute("data-over"); if (over) { if (from.i != null) swap(c, from.i, +over.dataset.i); else { put(c, +over.dataset.i, from.name); feel("drop"); } } over = null; },
      }, { threshold: 6 }));
      return () => closePanel(c.$(".lr-hm-meal-pick"));
    },
  });

  /* ── subscriptions ────────────────────────────────────────────────── */
  const subs = (c) => book(c, "items", () => c.p.items.map((x) => ({ id: uid("m"), name: x.name, cents: H.cents(x.price), cycle: H.cycleOf(x.cycle), from: H.readDay(x.next)?.y ? x.next : H.plus(H.today(), parseInt(x.next, 10) || 0), off: false, remind: "" })));
  const cash = (c, n) => money(n / 100, c.p.currency, { cents: true });
  const PER = { week: "a week", month: "a month", quarter: "a quarter", year: "a year" };
  define("subscriptions", {
    host: "lr-surface",
    props: { title: "Subscriptions", items: list("name", "price", "cycle", "next"), currency: "USD", per: oneOf("month", "year"), save: "" },
    render: (c) => {
      const all = subs(c); const live = all.filter((x) => !x.off); const t = H.totals(live); const saved = H.totals(all.filter((x) => x.off)).year; const now = H.today();
      const rows = [...all].map((x) => ({ ...x, next: H.nextCharge(x.from, x.cycle) })).sort((a, b) => a.off - b.off || a.next.localeCompare(b.next));
      const soon = rows.filter((x) => !x.off && H.between(now, x.next) <= 30);
      return html`<header class="lr-hm-subs-top"><div><h3 class="lr-title" size="sm">${c.p.title}</h3><p class="lr-num lr-hm-subs-total">${cash(c, t[c.p.per])}</p></div><div class="lr-cluster" role="group" aria-label="Show totals per">${["month", "year"].map((k) => chip(`A ${k}`, { button: true, pressed: c.p.per === k, act: "per", i: k }))}</div></header>
      ${saved > 0 && html`<p class="lr-hm-subs-saved" role="status">${icon("piggy-bank")}<span>Dropping these keeps ${cash(c, saved)} a year.</span></p>`}
      ${soon.length > 0 && html`<div class="lr-hm-subs-month"><div class="lr-hm-subs-line" role="img" aria-label="${plural(soon.length, "charge")} in the next 30 days, ${cash(c, soon.reduce((n, x) => n + x.cents, 0))}">${soon.map((x) => html`<i tone="${toneOf(x.name)}" style="--x:${(H.between(now, x.next) / 30) * 100}%"></i>`)}</div><p class="lr-meta"><span>Today</span><span>${cash(c, soon.reduce((n, x) => n + x.cents, 0))} due</span><span>30 days</span></p></div>`}
      <ul class="lr-rows lr-hm-subs-list" aria-label="${c.p.title}">${rows.map((x) => { const open = c.state.open === x.id; const days = H.between(now, x.next); return html`<li data-key="${x.id}"${attrs({ "data-off": x.off })}><button type="button" class="lr-row" data-act="open" aria-expanded="${String(open)}" data-feel="tick"><span class="lr-hm-subs-date" tone="${toneOf(x.name)}"><b>${date(x.next, { day: "numeric" })}</b><small>${date(x.next, { month: "short" })}</small></span><span class="lr-row-text"><span class="lr-label">${x.name}</span><span class="lr-meta">${x.off ? "Dropped" : x.remind ? `Reminder ${H.shortDay(x.remind)}` : days === 0 ? "Charges today" : days === 1 ? "Charges tomorrow" : `In ${days} days`}</span></span><span class="lr-row-trail"><span><b class="lr-hm-subs-price">${cash(c, x.cents)}</b><span class="lr-meta">${PER[x.cycle]}</span></span></span></button>${open && html`<div class="lr-cluster lr-hm-subs-acts">${x.off ? btn({ label: "Keep it after all", icon: "undo-2", size: "sm", act: "off" }) : html`${btn({ label: "Remind me to cancel", icon: "bell", size: "sm", tone: "sun", act: "remind" })}${btn({ label: "What if I drop it?", icon: "scissors", size: "sm", act: "off" })}`}${btn({ label: "Delete", size: "sm", variant: "ghost", act: "bin" })}</div>`}</li>`; })}</ul>
      ${!all.length && empty({ icon: "wallet", title: "No subscriptions", text: "Enviable. Add one if that changes.", tone: "mint" })}
      ${H.addField({ placeholder: "Gym 29.50 monthly", label: "Add a subscription" })}`;
    },
    on: {
      ...acts({
        per: (c, t) => { c.set({ per: t.dataset.i }); c.refresh(); animate(c.$(".lr-hm-subs-total"), "rise", { ms: 300 }); },
        open: (c, t) => { const id = keyOf(t); c.state.open = c.state.open === id ? "" : id; c.refresh(); animate(c.$(".lr-hm-subs-acts"), "drop", { ms: 260 }); },
        off: (c, t) => { const x = subs(c).find((y) => y.id === keyOf(t)); flip(c.$$(".lr-hm-subs-list > li"), () => { x.off = !x.off; c.state.open = ""; keep(c); }); c.$(`li[data-key="${x.id}"] .lr-row`)?.focus(); },
        remind: (c, t) => { const x = subs(c).find((y) => y.id === keyOf(t)); const next = H.nextCharge(x.from, x.cycle); const on = H.plus(next, -3) < H.today() ? H.today() : H.plus(next, -3); x.remind = on; c.state.open = ""; H.remind(`Cancel ${x.name}? ${cash(c, x.cents)} goes out ${H.shortDay(next)}`, on); keep(c); c.emit("remind", { name: x.name, on }); toast({ text: `Calendar file for ${H.shortDay(on)} downloaded`, icon: "bell", tone: "sun" }); },
        bin: (c, t) => { const x = subs(c).find((y) => y.id === keyOf(t)); drop(c, `Deleted ${short(x.name)}`, () => { c.state.data = subs(c).filter((y) => y !== x); }); },
      }),
    },
    setup: (c) => { H.addOn(c, read([/\b(weekly|monthly|quarterly|yearly|annually|a (?:week|month|quarter|year))\b/i, "sky"], [/[$£€]?\d+(?:\.\d{1,2})?\b/, "mint"]), (r, text) => { if (!r.got[1]) { toast({ text: "Add a price, like 9.99", tone: "sun" }); return false; } subs(c).push({ id: uid("m"), name: cap(r.name || text.trim()), cents: H.cents(r.got[1][0]), cycle: H.cycleOf(r.got[0]?.[1].replace(/^a /i, "") || "month"), from: H.today(), off: false, remind: "" }); keep(c); feel("drop"); }); },
  });

  /* ── wardrobe ─────────────────────────────────────────────────────── */
  const SLOTS = [["layer", "Layer"], ["top", "Top"], ["bottom", "Bottom"], ["shoes", "Shoes"]];
  const BASICS = [["White tee", "tee", "teal"], ["Oxford shirt", "shirt", "sky"], ["Wool jumper", "jumper", "rust"], ["Jeans", "trousers", "sky"], ["Chinos", "trousers", "sun"], ["Pleated skirt", "skirt", "plum"], ["Trainers", "sneakers", "pink"], ["Boots", "boots", "ink"], ["Rain jacket", "jacket", "sun"], ["Long coat", "coat", "mint"]];
  const wardrobe = (c) => book(c, "items", () => { const src = c.p.items.length ? c.p.items.map((x) => [x.name, x.shape, x.tone]) : BASICS; const items = src.filter((x) => H.SHAPE_SLOT[x[1]]).map(([name, shape, tone]) => ({ name, shape, tone: tone || toneOf(name), slot: H.SHAPE_SLOT[shape] })); const on = {}; for (const [k] of SLOTS) on[k] = k === "layer" ? -1 : 0; return { items, on, worn: {} }; });
  const ofSlot = (d, k) => d.items.filter((x) => x.slot === k);
  const wearing = (d) => Object.fromEntries(SLOTS.map(([k]) => [k, ofSlot(d, k)[d.on[k]]]));
  const outfitKey = (o) => SLOTS.map(([k]) => o[k]?.name || "").join("+");
  const turn = (c, slot, by) => { const d = wardrobe(c); const n = ofSlot(d, slot).length; if (!n) return; const min = slot === "layer" ? -1 : 0; const span = n - min; d.on[slot] = ((d.on[slot] - min + by + span) % span) + min; keep(c); const el = c.$(`.lr-hm-garment[data-slot-of="${slot}"]`); animate(el, [{ opacity: 0, transform: `translateX(${by * 1.5}rem)` }, { opacity: 1, transform: "none" }], { bounce: .35, ms: 360 }); };
  define("wardrobe", {
    host: "lr-surface",
    props: { title: "What to wear", items: list("name", "shape", "tone"), save: "" },
    render: (c) => {
      const d = wardrobe(c); const o = wearing(d); const names = SLOTS.map(([k]) => o[k]?.name).filter(Boolean); const last = d.worn[outfitKey(o)];
      return html`${head({ title: c.p.title, trail: ibtn("shuffle", "Surprise me", { act: "mix", variant: "solid" }) })}
      <div class="lr-hm-wear">${H.outfit(o, names.length ? names.join(", ") : "An empty hanger")}
      <ul class="lr-hm-wear-slots">${SLOTS.map(([k, label]) => { const n = ofSlot(d, k).length; return n > 0 && html`<li data-key="${k}">${ibtn("chevron-left", `Previous ${label.toLowerCase()}`, { act: "prev", i: k, size: "sm", cls: "lr-hm-flip" })}<button type="button" class="lr-hm-wear-name" data-act="next" data-i="${k}"><small>${label}</small><b aria-live="polite">${o[k]?.name || "None"}</b><span class="lr-sr">, change</span></button>${ibtn("chevron-right", `Next ${label.toLowerCase()}`, { act: "next", i: k, size: "sm", cls: "lr-hm-flip" })}</li>`; })}</ul></div>
      <footer class="lr-between lr-hm-wear-foot"><p class="lr-meta">${last === H.today() ? "On you today. Looking sharp." : last ? `Last worn ${plural(H.between(last, H.today()), "day")} ago` : "Never worn together. Bold."}</p>${btn({ label: last === H.today() ? "Wearing it" : "Wear this", icon: last === H.today() ? "check" : "shirt", tone: last === H.today() ? "mint" : "ink", act: "wear", disabled: !names.length })}</footer>`;
    },
    on: {
      ...acts({
        prev: (c, t) => turn(c, t.dataset.i, -1), next: (c, t) => turn(c, t.dataset.i, 1),
        mix: (c) => { const d = wardrobe(c); const was = outfitKey(wearing(d)); for (let tries = 0; tries < 12 && outfitKey(wearing(d)) === was; tries++) for (const [k] of SLOTS) { const n = ofSlot(d, k).length; d.on[k] = k === "layer" ? Math.floor(Math.random() * (n + 1)) - 1 : Math.floor(Math.random() * Math.max(1, n)); } keep(c); feel("drop"); animate(c.$(".lr-hm-outfit"), "wiggle", { ms: 500 }); },
        wear: (c) => { const d = wardrobe(c); const o = wearing(d); d.worn[outfitKey(o)] = H.today(); keep(c); feel("success"); c.emit("wear", { items: SLOTS.map(([k]) => o[k]?.name).filter(Boolean) }); },
      }),
      "keydown .lr-hm-wear-slots li": (e, t, c) => { const d = { ArrowLeft: -1, ArrowRight: 1 }[e.key]; if (!d || document.documentElement.dataset.distance === "far") return; e.preventDefault(); turn(c, t.dataset.key, getComputedStyle(c.el).direction === "rtl" ? -d : d); },
    },
    setup: (c) => { let slot; c.cleanup(drag(c.$(".lr-hm-outfit"), { start: (e) => { slot = e.target.closest(".lr-hm-garment")?.dataset.slotOf || "top"; }, end: ({ dx }) => { if (Math.abs(dx) > 30) turn(c, slot, dx < 0 ? 1 : -1); } }, { axis: "x" })); },
  });

  /* ── car log ──────────────────────────────────────────────────────── */
  const car = (c) => book(c, "items", () => ({ log: c.p.items.map((x) => ({ date: H.asDay(x.date), odo: H.cents(x.odo) / 100, amount: H.cents(x.amount) / 100, cost: H.cents(x.cost) / 100 })).sort((a, b) => a.odo - b.odo), serviced: c.p.serviced }));
  /* consumption is measured tank to tank: the first fill only starts the clock */
  const legs = (log) => log.slice(1).map((x, i) => ({ ...x, dist: x.odo - log[i].odo })).filter((x) => x.dist > 0 && x.amount > 0);
  define("car-log", {
    host: "lr-surface",
    props: { title: "Car", items: list("date", "odo", "amount", "cost"), kind: oneOf("fuel", "ev"), unit: oneOf("km", "mi"), currency: "USD", service: 15000, serviced: 0, save: "" },
    render: (c) => {
      const d = car(c); const l = legs(d.log); const ev = c.p.kind === "ev"; const mi = c.p.unit === "mi";
      const amountUnit = ev ? "kWh" : mi ? "gal" : "L"; const effUnit = mi ? (ev ? "mi/kWh" : "mpg") : `${amountUnit}/100 km`;
      const eff = (amount, dist) => (mi ? dist / amount : (amount / dist) * 100);
      const dist = l.reduce((n, x) => n + x.dist, 0); const used = l.reduce((n, x) => n + x.amount, 0); const spent = l.reduce((n, x) => n + x.cost, 0);
      const values = l.slice(-12).map((x) => ({ v: eff(x.amount, x.dist), x })); const hi = Math.max(...values.map((x) => x.v), 0);
      const odo = d.log.at(-1)?.odo || 0; const since = odo - (d.serviced || d.log[0]?.odo || 0); const left = Math.round(c.p.service - since);
      const one = (n) => num(n, { maximumFractionDigits: 1, minimumFractionDigits: 1 });
      return html`<header class="lr-hm-car-top"><div><h3 class="lr-title" size="sm">${c.p.title}</h3><p class="lr-num lr-hm-car-eff">${used ? one(eff(used, dist)) : "–"}<small> ${effUnit}</small></p></div>${dist > 0 && spent > 0 && html`<p class="lr-hm-car-cost"><b class="lr-tab">${money(spent / dist * 100, c.p.currency, { cents: true })}</b><span class="lr-meta">per 100 ${c.p.unit}</span></p>`}</header>
      ${values.length > 0 ? html`<ol class="lr-hm-car-bars" aria-label="Each ${ev ? "charge" : "fill"}, ${effUnit}">${values.map(({ v, x }, i) => html`<li style="--v:${(v / hi) * 100}%" data-key="${x.odo}"${attrs({ "data-now": i === values.length - 1 })}><button type="button" class="lr-hm-car-bar" data-act="bar" data-i="${i}" aria-label="${H.shortDay(x.date)}: ${one(v)} ${effUnit}, ${num(x.dist)} ${c.p.unit}, ${num(x.amount)} ${amountUnit}"${attrs({ "aria-pressed": c.state.bar === x.odo })}><i></i></button></li>`)}</ol><p class="lr-meta lr-hm-car-note" role="status">${(() => { const hit = values.find((p) => p.x.odo === c.state.bar) || values.at(-1); return `${H.shortDay(hit.x.date)}: ${one(hit.v)} ${effUnit} over ${num(hit.x.dist)} ${c.p.unit}`; })()}</p>` : html`<p class="lr-sub">${d.log.length ? `One more ${ev ? "charge" : "fill"} and the sums start.` : `Log two ${ev ? "charges" : "fills"} to see what it really drinks.`}</p>`}
      ${d.log.length > 0 && html`<div class="lr-hm-car-service"${attrs({ "data-late": left < 0 })}><div class="lr-between"><span class="lr-label">${left < 0 ? `Service ${num(-left)} ${c.p.unit} overdue` : `Service in ${num(left)} ${c.p.unit}`}</span>${btn({ label: "Done", icon: "wrench", size: "sm", act: "serviced", aria: "Mark service done" })}</div>${track((since / c.p.service) * 100, { tone: left < c.p.service * .1 ? "bad" : "mint", label: "Distance to next service" })}</div>`}
      <form class="lr-hm-car-form" novalidate aria-label="Log a ${ev ? "charge" : "fill"}">${[["odo", "Odometer", c.p.unit], ["amount", ev ? "Energy" : "Fuel", amountUnit], ["cost", "Paid", c.p.currency]].map(([k, label, u]) => html`<label class="lr-control"><span class="lr-sr">${label}, ${u}</span><input name="${k}" inputmode="decimal" placeholder="${label}" autocomplete="off"><small aria-hidden="true">${u}</small></label>`)}${btn({ label: ev ? "Log charge" : "Log fill", icon: ev ? "plug-zap" : "fuel", tone: "ink", type: "submit" })}<p class="lr-error" tone="bad" role="alert" data-own></p></form>`;
    },
    on: {
      ...acts({
        bar: (c, t) => { c.state.bar = +t.closest("li").dataset.key; c.refresh(); },
        serviced: (c) => drop(c, "Service logged", () => { car(c).serviced = car(c).log.at(-1)?.odo || 0; }),
      }),
      "input input": (e) => e.stopPropagation(), "change input": (e) => e.stopPropagation(),
      "submit form": (e, form, c) => {
        e.preventDefault(); const d = car(c); const v = (k) => H.cents(form.elements[k].value) / 100; const last = d.log.at(-1)?.odo || 0;
        const why = v("odo") <= last ? (last ? `Odometer must be past ${num(last)}` : "Start with the odometer reading") : v("amount") <= 0 ? `How much went ${c.p.kind === "ev" ? "into the battery" : "in the tank"}?` : "";
        const error = form.querySelector(".lr-error"); error.textContent = why; if (why) { feel("error"); animate(form, "shake"); form.elements[v("odo") <= last ? "odo" : "amount"].focus(); return; }
        c.state.bar = null; drop(c, "Logged", () => d.log.push({ date: H.today(), odo: v("odo"), amount: v("amount"), cost: v("cost") })); form.reset(); feel("success");
      },
    },
    setup: (c) => { c.cleanup(H.rove(c.el, ".lr-hm-car-bar")); },
  });

  /* ── watchlist ────────────────────────────────────────────────────── */
  const watch = (c) => book(c, "items", () => c.p.items.map((x) => { const show = /^(show|series|tv)/i.test(x.kind); return { id: uid("w"), name: x.name, show, total: show ? Math.max(1, parseInt(x.total, 10) || 8) : 1, seen: Math.max(0, parseInt(x.seen, 10) || 0), mins: parseInt(x.minutes, 10) || 0, src: x.src }; }));
  const mins = (m) => (m >= 60 ? `${Math.floor(m / 60)}h ${m % 60 ? `${m % 60}m` : ""}`.trim() : `${m} min`);
  define("watchlist", {
    props: { title: "Watchlist", items: list("name", "kind", "seen", "total", "minutes", "src"), show: oneOf("all", "films", "shows"), save: "" },
    render: (c) => {
      const all = watch(c); const rows = all.filter((x) => c.p.show === "all" || (c.p.show === "shows") === x.show); const waiting = all.filter((x) => x.seen < x.total).length;
      const chosen = all.find((x) => x.id === c.state.pick);
      return html`<div class="lr-hm-watch">${head({ title: title(c.p.title, all.length && (waiting ? `${waiting} waiting` : "all watched")), trail: waiting > 1 && btn({ label: "Pick for me", icon: "dice-5", tone: "sun", act: "pick" }) })}
      ${all.some((x) => x.show) && all.some((x) => !x.show) && html`<div class="lr-cluster" role="group" aria-label="Show">${[["all", "Everything"], ["films", "Films"], ["shows", "Series"]].map(([k, l]) => chip(l, { button: true, pressed: c.p.show === k, act: "show", i: k }))}</div>`}
      <p class="lr-hm-watch-tonight" role="status">${chosen && !c.state.spin ? html`Tonight: <b>${chosen.name}</b>. No arguing.` : ""}</p>
      <ul class="lr-hm-watch-grid">${rows.map((x) => { const done = x.seen >= x.total; return html`<li data-key="${x.id}"${attrs({ "data-done": done, "data-pick": c.state.pick === x.id })}><div class="lr-hm-watch-poster">${x.src ? html`<img class="lr-art" src="${x.src}" alt="" loading="lazy" style="--ar:2/3">` : art(x.name, { ar: "2/3" })}${done && html`<span class="lr-hm-watch-seen">${icon("check")}Watched</span>`}${x.show && !done && track((x.seen / x.total) * 100, { tone: "sun", label: `${x.name} progress` })}${remover(`Remove ${x.name}`)}</div><h4 class="lr-label">${x.name}</h4><div class="lr-hm-watch-foot"><span class="lr-meta">${x.show ? `${Math.min(x.seen, x.total)} of ${x.total} episodes` : x.mins ? mins(x.mins) : "Film"}</span>${ibtn(done ? "rotate-ccw" : x.show ? "plus" : "check", done ? `Watch ${x.name} again` : x.show ? `Watched episode ${x.seen + 1} of ${x.name}` : `Mark ${x.name} watched`, { act: done ? "again" : "seen", size: "sm", variant: "solid" })}</div></li>`; })}</ul>
      ${!rows.length && empty({ icon: "clapperboard", title: all.length ? "None of those" : "Nothing queued", text: all.length ? "Try another filter." : "Add the one everybody keeps mentioning.", tone: "plum" })}
      ${H.addField({ placeholder: "Severance series 10", label: "Add a film or series" })}</div>`;
    },
    on: {
      ...acts({
        show: (c, t) => { flip(c.$$(".lr-hm-watch-grid > li"), () => { c.set({ show: t.dataset.i }); c.refresh(); }); },
        seen: (c, t) => { const x = watch(c).find((y) => y.id === keyOf(t)); drop(c, x.show ? `${short(x.name)}: episode ${x.seen + 1}` : `Watched ${short(x.name)}`, () => { x.seen++; }); if (x.seen >= x.total) { feel("success"); confetti(c.$(`li[data-key="${x.id}"]`), { count: 20 }); } },
        again: (c, t) => { const x = watch(c).find((y) => y.id === keyOf(t)); drop(c, `${short(x.name)} is back on the list`, () => { x.seen = 0; }); },
        bin: (c, t) => { const x = watch(c).find((y) => y.id === keyOf(t)); drop(c, `Removed ${short(x.name)}`, () => { c.state.data = watch(c).filter((y) => y !== x); }); },
        pick: (c) => {
          const pool = watch(c).filter((x) => x.seen < x.total && (c.p.show === "all" || (c.p.show === "shows") === x.show) && x.id !== c.state.pick); if (!pool.length) return;
          const won = pool[Math.floor(Math.random() * pool.length)]; const turns = still() ? 1 : 12; let i = 0; c.state.spin = true; clearTimeout(c.state.t);
          const step = () => { i++; c.state.pick = i >= turns ? won.id : pool[i % pool.length].id; if (i < turns) { feel("tick"); c.state.t = setTimeout(step, 60 + i * i * 2); } else { c.state.spin = false; feel("success"); } c.refresh(); if (i >= turns) { const el = c.$(`li[data-key="${won.id}"]`); animate(el, "bump", { ms: 420 }); el?.scrollIntoView({ block: "nearest", behavior: still() ? "auto" : "smooth" }); c.emit("pick", { name: won.name }); } };
          step();
        },
      }),
    },
    setup: (c) => { H.addOn(c, read([/\b(series|show|film|movie)\b(?: ?\d+)?/i, "sky"]), (r, text) => { const m = r.got[0]?.[0] || ""; const show = /series|show/i.test(m); watch(c).unshift({ id: uid("w"), name: cap(r.name || text.trim()), show, total: show ? +(m.match(/\d+/)?.[0] || 8) : 1, seen: 0, mins: 0, src: "" }); keep(c); feel("drop"); }); return () => clearTimeout(c.state.t); },
  });

  /* ── shelf ────────────────────────────────────────────────────────── */
  const SPINE = ["rust", "sun", "sky", "mint", "plum", "pink", "teal", "ink"];
  const shelf = (c) => book(c, "items", () => c.p.items.map((x) => ({ id: uid("b"), name: x.name, by: x.by, rating: clamp(parseInt(x.rating, 10) || 0, 0, 5), tone: x.tone || SPINE[hash(x.name) % 8] })));
  define("shelf", {
    host: "lr-surface",
    props: { title: "Shelf", items: list("name", "by", "rating", "tone"), kind: oneOf("books", "records"), show: oneOf("all", "loved", "unrated"), save: "" },
    render: (c) => {
      const all = shelf(c); const rows = all.filter((x) => (c.p.show === "loved" ? x.rating >= 4 : c.p.show === "unrated" ? !x.rating : true)); const x = rows.find((y) => y.id === c.state.out) || rows[0]; const vinyl = c.p.kind === "records";
      return html`${head({ title: title(c.p.title, all.length && plural(all.length, vinyl ? "record" : "book")) })}
      ${all.length > 0 && html`<div class="lr-cluster" role="group" aria-label="Show">${[["all", "All"], ["loved", "Loved"], ["unrated", vinyl ? "Unplayed" : "Unread"]].map(([k, l]) => chip(l, { button: true, pressed: c.p.show === k, act: "show", i: k }))}</div>`}
      ${rows.length > 0 && html`<ul class="lr-hm-shelf-row" data-kind="${c.p.kind}">${rows.map((y) => { const h = hash(y.name); return html`<li data-key="${y.id}"><button type="button" class="lr-hm-spine" tone="${y.tone}" data-act="out" data-feel="tick" aria-pressed="${String(y === x)}" aria-label="${y.name}${y.by ? `, ${y.by}` : ""}" style="--h:${vinyl ? 11 : 9 + (h % 5) * .6}rem;--w:${vinyl ? 1.75 : 2.25 + (h % 4) * .3}rem" data-band="${h % 3}"><span>${y.name}</span></button></li>`; })}</ul>`}
      ${x && html`<div class="lr-hm-shelf-out" data-key="out"><div class="lr-hm-shelf-cover" tone="${x.tone}" data-kind="${c.p.kind}" aria-hidden="true">${vinyl && raw('<i class="lr-hm-disc"></i>')}<span>${x.name}</span></div><div class="lr-hm-shelf-info"><h4 class="lr-title">${x.name}</h4>${x.by && html`<p class="lr-sub">${x.by}</p>`}<div class="lr-hm-shelf-rate" role="radiogroup" aria-label="Rating for ${x.name}">${[1, 2, 3, 4, 5].map((n) => html`<button type="button" role="radio" aria-checked="${String(x.rating === n)}" aria-label="${plural(n, "star")}" data-act="rate" data-i="${n}" data-feel="select"${attrs({ "data-on": n <= x.rating, tabindex: n === (x.rating || 1) ? "0" : "-1" })}>${icon("star", { fill: true })}</button>`)}</div>${btn({ label: "Take it off the shelf", size: "sm", variant: "link", act: "bin" })}</div></div>`}
      ${!rows.length && empty({ icon: vinyl ? "disc-3" : "library", title: all.length ? "None of those" : "An empty shelf", text: all.length ? "Nothing matches that filter." : "Suspiciously tidy. Add one.", tone: "teal" })}
      ${H.addField({ placeholder: vinyl ? "Blue by Joni Mitchell" : "Piranesi by Susanna Clarke", label: vinyl ? "Add a record" : "Add a book" })}`;
    },
    on: {
      ...acts({
        out: (c, t) => { c.state.out = keyOf(t); c.refresh(); animate(c.$(".lr-hm-shelf-cover"), "pop", { ms: 380 }); const disc = c.$(".lr-hm-disc"); animate(disc, [{ transform: "translateX(0) rotate(-120deg)" }, { transform: "translateX(38%) rotate(0deg)" }], { ms: 600 }); },
        show: (c, t) => { c.set({ show: t.dataset.i }); c.refresh(); },
        rate: (c, t) => { const x = shelf(c).find((y) => y.name === c.$(".lr-hm-shelf-info h4").textContent); const n = +t.dataset.i; c.state.out = x.id; x.rating = x.rating === n ? 0 : n; keep(c); animate(t, "bump", { ms: 300 }); },
        bin: (c) => { const x = shelf(c).find((y) => y.name === c.$(".lr-hm-shelf-info h4").textContent); drop(c, `Removed ${short(x.name)}`, () => { c.state.data = shelf(c).filter((y) => y !== x); }); },
      }),
      "keydown [role=radio]": (e, t, c) => { const d = { ArrowRight: 1, ArrowUp: 1, ArrowLeft: -1, ArrowDown: -1 }[e.key]; if (!d || document.documentElement.dataset.distance === "far") return; e.preventDefault(); const flipX = e.key.match(/Left|Right/) && getComputedStyle(c.el).direction === "rtl" ? -1 : 1; const n = clamp(+t.dataset.i + d * flipX, 1, 5); const x = shelf(c).find((y) => y.name === c.$(".lr-hm-shelf-info h4").textContent); c.state.out = x.id; x.rating = n; keep(c); feel("select"); c.$(`[role=radio][data-i="${n}"]`).focus(); },
    },
    setup: (c) => {
      c.cleanup(H.rove(c.el, ".lr-hm-spine", "[aria-pressed=true]"));
      H.addOn(c, read([/\bby .+$/i, "sky"]), (r, text) => { const name = cap(r.name || text.trim()); const id = uid("b"); shelf(c).push({ id, name, by: r.got[0]?.[0].slice(3).trim() || "", rating: 0, tone: SPINE[hash(name) % 8] }); c.state.out = id; if (c.p.show === "loved") c.set({ show: "all" }); keep(c); feel("drop"); });
    },
  });

  /* ── birthdays ────────────────────────────────────────────────────── */
  const folk = (c) => book(c, "items", () => c.p.items.map((x) => ({ id: uid("y"), name: x.name, on: H.readDay(x.date), ideas: bits(x.ideas).map((t) => ({ t: t.replace(/\*$/, ""), got: t.endsWith("*") })) })).filter((x) => x.on));
  const upcoming = (c) => folk(c).map((x) => ({ ...x, ...H.birthday(x.on) })).sort((a, b) => a.days - b.days || a.name.localeCompare(b.name));
  define("birthdays", {
    props: { title: "Birthdays", items: list("name", "date", "ideas"), save: "" },
    render: (c) => {
      const all = upcoming(c); const first = all[0]; const open = all.find((x) => x.id === c.state.open) || first; const today = first?.days === 0;
      return html`<div class="lr-hm-bday">${first ? html`<section class="lr-surface lr-hm-bday-hero" fill="solid" tone="pink"><div class="lr-hm-bday-count"><p class="lr-num" size="xl">${today ? first.age || "!" : first.days}</p><h3 class="lr-title">${today ? title(`${first.name}, today`, first.age ? "years old" : "") : title(`${first.days === 1 ? "day" : "days"} to ${first.name}`, first.age ? `turning ${first.age}` : "")}</h3><p class="lr-meta">${date(first.next, { weekday: "long", day: "numeric", month: "long" })}</p></div><button type="button" class="lr-hm-bday-cake" data-act="blow" aria-label="${c.state.blown ? "Relight the candles" : "Blow out the candles"}" aria-pressed="${String(Boolean(c.state.blown))}">${H.cake(first.age, !c.state.blown)}</button></section>` : ""}
      <section class="lr-surface lr-hm-bday-list">${first ? "" : empty({ icon: "cake", title: "No birthdays yet", text: "Add one and stop relying on memory.", tone: "pink" })}
      <ul class="lr-rows" aria-label="${c.p.title}">${all.map((x) => { const on = x === open; const got = x.ideas.filter((i) => i.got).length; return html`<li data-key="${x.id}"><button type="button" class="lr-row" data-act="open" data-feel="tick" aria-expanded="${String(on)}">${avatar(x.name, { deco: true })}<span class="lr-row-text"><span class="lr-label">${x.name}</span><span class="lr-meta">${H.shortDay(x.next)}${x.age ? `, turns ${x.age}` : ""}</span></span><span class="lr-row-trail"><b class="lr-tab">${x.days === 0 ? "Today" : plural(x.days, "day")}</b></span></button>${on && html`<div class="lr-hm-bday-ideas"><p class="lr-label">Gift ideas <span class="lr-meta">${x.ideas.length ? `${got} of ${x.ideas.length} sorted` : "none yet"}</span></p><ul>${x.ideas.map((g, i) => html`<li${attrs({ "data-got": g.got })} data-key="${x.id}-${g.t}">${H.tick(g.got, g.t, { act: "got", i })}<span>${g.t}</span></li>`)}</ul><form class="lr-control" size="sm" novalidate><input name="idea" placeholder="Add an idea" aria-label="Gift idea for ${x.name}" autocomplete="off" enterkeyhint="done">${ibtn("plus", "Add idea", { type: "submit", size: "sm" })}</form>${btn({ label: `Forget ${short(x.name)}`, variant: "link", size: "sm", act: "bin" })}</div>`}</li>`; })}</ul>
      ${H.addField({ placeholder: "Maya 14 March 1992", label: "Add a birthday" })}</section></div>`;
    },
    on: {
      ...acts({
        blow: (c, t) => { c.state.blown = !c.state.blown; c.refresh(); feel(c.state.blown ? "success" : "tap"); if (c.state.blown) confetti(t, { count: 30 }); c.emit("blow", { lit: !c.state.blown }); },
        open: (c, t) => { c.state.open = keyOf(t); c.refresh(); animate(c.$(".lr-hm-bday-ideas"), "drop", { ms: 280 }); },
        got: (c, t) => { const x = folk(c).find((y) => y.id === t.closest(".lr-hm-bday-list > ul > li").dataset.key); const g = x.ideas[t.dataset.i]; g.got = !g.got; c.state.open = x.id; keep(c); },
        bin: (c, t) => { const x = folk(c).find((y) => y.id === keyOf(t)); drop(c, `Removed ${short(x.name)}`, () => { c.state.data = folk(c).filter((y) => y !== x); }); },
      }),
      "input input[name=idea]": (e) => e.stopPropagation(), "change input[name=idea]": (e) => e.stopPropagation(),
      "submit .lr-hm-bday-ideas form": (e, form, c) => { e.preventDefault(); const v = form.elements.idea.value.trim(); if (!v) return; const x = folk(c).find((y) => y.id === form.closest(".lr-hm-bday-list > ul > li").dataset.key); x.ideas.push({ t: cap(v), got: false }); c.state.open = x.id; form.reset(); keep(c); feel("drop"); },
    },
    setup: (c) => { const M = "jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|june?|july?|aug(?:ust)?|sep(?:t(?:ember)?)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?"; H.addOn(c, read([new RegExp(`\\b(?:\\d{4}-\\d\\d-\\d\\d|\\d\\d?(?:st|nd|rd|th)? (?:${M})(?: \\d{4})?|(?:${M}) \\d\\d?(?:st|nd|rd|th)?(?:,? \\d{4})?)\\b`, "i"), "pink"]), (r) => { const on = r.got[0] && H.readDay(r.got[0][0]); if (!on || !r.name) { toast({ text: "A name and a date, like Sam 3 June", tone: "sun" }); return false; } const id = uid("y"); folk(c).push({ id, name: cap(r.name), on, ideas: [] }); c.state.open = id; keep(c); feel("drop"); }); },
  });

  /* ── packing ──────────────────────────────────────────────────────── */
  /* n = nights: "d" scales per day (capped, you can do laundry), "h" every other day */
  const KIT = {
    always: [["Passport or ID", "Essentials"], ["Wallet and cards", "Essentials"], ["Phone charger", "Essentials"], ["Medication", "Essentials"], ["Toothbrush", "Wash bag"], ["Toothpaste", "Wash bag"], ["Deodorant", "Wash bag"], ["Underwear", "Clothes", "d"], ["Socks", "Clothes", "d"], ["Tops", "Clothes", "d"], ["Trousers", "Clothes", "h"], ["Sleepwear", "Clothes"]],
    city: [["Comfortable shoes", "Clothes"], ["Day bag", "Extras"], ["One smart outfit", "Clothes"]], beach: [["Swimwear", "Clothes"], ["Sandals", "Clothes"], ["Beach towel", "Extras"], ["Paperback", "Extras"]],
    hiking: [["Walking boots", "Clothes"], ["Water bottle", "Extras"], ["Blister plasters", "Wash bag"], ["Map, downloaded", "Essentials"]], work: [["Laptop and charger", "Essentials"], ["Smart shirt", "Clothes", "h"], ["Smart shoes", "Clothes"], ["Notebook", "Extras"]],
    hot: [["Sunscreen", "Wash bag"], ["Sunglasses", "Extras"], ["Sun hat", "Clothes"]], mild: [["Light jacket", "Clothes"]], cold: [["Warm coat", "Clothes"], ["Jumpers", "Clothes", "h"], ["Hat and gloves", "Clothes"]], wet: [["Waterproof jacket", "Clothes"], ["Umbrella", "Extras"], ["Spare shoes", "Clothes"]],
  };
  const trip = (c) => book(c, "items", () => ({ trip: c.p.trip, weather: c.p.weather, nights: clamp(c.p.nights, 1, 60), extra: c.p.items.map((x) => ({ name: x.name, group: x.group || "Extras" })), packed: {} }));
  const packList = (d) => { const seen = new Set(); return [...KIT.always, ...KIT[d.trip], ...KIT[d.weather], ...d.extra.map((x) => [x.name, x.group, "", true])].filter(([n]) => !seen.has(n.toLowerCase()) && seen.add(n.toLowerCase())).map(([name, group, per, own]) => ({ name, group, own, qty: per === "d" ? Math.min(d.nights + 1, 8) : per === "h" ? Math.min(Math.ceil((d.nights + 1) / 2), 4) : 0 })); };
  const TRIPS = [["city", "City", "building-2"], ["beach", "Beach", "waves"], ["hiking", "Hiking", "mountain"], ["work", "Work", "briefcase"]];
  const WEATHER = [["hot", "Hot", "sun"], ["mild", "Mild", "cloud-sun"], ["cold", "Cold", "snowflake"], ["wet", "Wet", "cloud-rain"]];
  define("packing", {
    host: "lr-surface",
    props: { title: "Packing", trip: oneOf("city", "beach", "hiking", "work"), weather: oneOf("mild", "hot", "cold", "wet"), nights: 3, items: list("name", "group"), save: "" },
    render: (c) => {
      const d = trip(c); const all = packList(d); const packed = all.filter((x) => d.packed[x.name]).length; const k = all.length ? packed / all.length : 0; const groups = [...new Set(all.map((x) => x.group))];
      const pickRow = (label, opts, now, act) => html`<div class="lr-cluster lr-hm-pack-pick" role="group" aria-label="${label}">${opts.map(([v, l, ic]) => chip(l, { button: true, icon: ic, pressed: now === v, act, i: v }))}</div>`;
      return html`${head({ title: title(c.p.title, k === 1 ? "zip it" : `${all.length - packed} to go`) })}
      <div class="lr-hm-pack"><div class="lr-hm-pack-side">${H.suitcase(k, c.id("case"))}<p class="lr-num" role="status">${Math.round(k * 100)}<small>%</small></p><span class="lr-sr" role="progressbar" aria-label="Packed" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${Math.round(k * 100)}"></span>
      ${pickRow("Kind of trip", TRIPS, d.trip, "trip")}${pickRow("Weather", WEATHER, d.weather, "weather")}<div class="lr-hm-pack-nights" role="group" aria-label="Nights">${ibtn("minus", "One night fewer", { act: "less", variant: "solid", size: "sm", disabled: d.nights <= 1 })}<span class="lr-label lr-tab" aria-live="polite">${plural(d.nights, "night")}</span>${ibtn("plus", "One night more", { act: "more", variant: "solid", size: "sm", disabled: d.nights >= 60 })}</div></div>
      <div class="lr-hm-pack-main"><div class="lr-hm-pack-groups">${groups.map((g) => html`<section data-key="${g}"><h4 class="lr-label">${g}</h4><ul>${all.filter((x) => x.group === g).map((x) => html`<li data-key="${x.name}"${attrs({ "data-got": d.packed[x.name] })}>${H.tick(d.packed[x.name], x.name, { act: "got" })}<span class="lr-hm-pack-name" data-act="got" aria-hidden="true">${x.name}</span>${x.qty > 1 && html`<span class="lr-tab lr-hm-pack-qty">×${x.qty}</span>`}${x.own && remover(`Remove ${x.name}`)}</li>`)}</ul></section>`)}</div>
      ${H.addField({ placeholder: "Snorkel", label: "Add something to pack" })}</div></div>`;
    },
    on: {
      ...acts({
        trip: (c, t) => { trip(c).trip = t.dataset.i; keep(c); }, weather: (c, t) => { trip(c).weather = t.dataset.i; keep(c); },
        less: (c) => { const d = trip(c); d.nights = Math.max(1, d.nights - 1); keep(c); }, more: (c) => { const d = trip(c); d.nights = Math.min(60, d.nights + 1); keep(c); },
        got: (c, t) => { const d = trip(c); const name = keyOf(t); if (d.packed[name]) delete d.packed[name]; else d.packed[name] = true; keep(c); if (d.packed[name] && packList(d).every((x) => d.packed[x.name])) { confetti(c.$(".lr-hm-case")); feel("success"); animate(c.$(".lr-hm-case"), "wiggle", { ms: 600 }); c.emit("packed"); } },
        bin: (c, t) => { const name = keyOf(t); drop(c, `Removed ${short(name)}`, () => { const d = trip(c); d.extra = d.extra.filter((x) => x.name !== name); delete d.packed[name]; }); },
      }),
    },
    setup: (c) => { H.addOn(c, read(), (r, text) => { const name = cap(text.trim()); const d = trip(c); if (packList(d).some((x) => x.name.toLowerCase() === name.toLowerCase())) { toast({ text: `${short(name)} is already on there`, icon: "check" }); return; } d.extra.push({ name, group: "Extras" }); keep(c); feel("drop"); }); },
    update: (c, changed) => { if (["trip", "weather", "nights"].some((k) => changed.has(k))) { const d = trip(c); Object.assign(d, { trip: c.p.trip, weather: c.p.weather, nights: clamp(c.p.nights, 1, 60) }); keep(c); } },
  });
};
