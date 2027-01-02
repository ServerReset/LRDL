/* Commerce: a shop, a wallet and a kitchen. Mechanics live in kit/commerce.js. */
import { define, html, raw, list, rows, oneOf, attrs } from "../core/element.js";
import { btn, ibtn, icon, tile, avatar, track, field, media, stars, empty, head } from "../kit/parts.js";
import { amount, round, cash, fig, huge, roll, hush, seg, choose, live, ticked, paint, qty, truthy, lines, basket, totals, sums, fly, good, shot, thumb, trend, wireTrend, digits, brandOf, grouped, cardFace, barcode, places } from "../kit/commerce.js";
import { linePath, wedge, spark, SERIES } from "../kit/chart.js";
import { store } from "../core/store.js";
import { animate, leave, height, confetti, tween, unit, onSize, onSeen, still, every } from "../core/motion.js";
import { drag, clamp, copy, match, announce, rtl } from "../core/input.js";
import { openPanel, openModal, toast } from "../core/overlay.js";
import { feel } from "../core/feel.js";
import { num, percent, date, toDate, isoDay, clock, hash, compact } from "../core/format.js";

const THING = ["name", "price", "qty", "note", "art", "tone", "image"];
const things = (items) => items.map((i, n) => ({ ...i, id: i.id || `${i.name}/${i.note}/${n}`, price: amount(i.price), qty: i.qty === "" || i.qty == null ? 1 : amount(i.qty) }));
const plural = (n, one, many = `${one}s`) => `${num(n)} ${n === 1 ? one : many}`;
/* components that show balances all obey one privacy switch */
const discreet = (c) => c.cleanup(store.on("private", () => c.refresh()));
const pulse = (c, sel) => requestAnimationFrame(() => animate(c.$(sel), "bump", { ms: 260 }));

/* private state that must exist before the first render */
const first = (c, make) => { if (!c.state.__on) Object.assign(c.state, { __on: true }, make(c)); return c.state; };

export default () => {
  /* ── product ──────────────────────────────────────────────────────── */
  define("product", {
    props: { name: "New product", price: "", was: "", currency: "USD", image: "", images: list("src"), art: "", tone: "", text: "", rating: 0, reviews: 0, colors: list("label", "tone", "out"), sizes: list("label", "out"), facts: list("label", "value"), view: oneOf("card", "detail"), cart: "cart", href: "", soldOut: false, saved: false },
    reflect: ["saved"],
    render: (c) => {
      const p = c.p; const s = first(c, () => ({ cart: basket(p.cart), id: () => [p.name, s.color, s.size].filter(Boolean).join("/") })); const price = amount(p.price); const known = p.price !== ""; const was = amount(p.was); const color = p.colors.find((x) => x.label === s.color) || p.colors.find((x) => !truthy(x.out)) || p.colors[0]; s.color = color?.label;
      const gone = p.soldOut || (p.sizes.length > 0 && p.sizes.every((x) => truthy(x.out))); const full = p.view === "detail"; const n = s.cart.count(s.id());
      const art = { name: p.name, art: p.art, image: p.image }; const pics = p.images.length ? p.images.map((x) => ({ image: x.src })) : p.image ? [art] : [0, 1, 2].map((view) => ({ ...art, view })); const at = Math.min(s.pic || 0, pics.length - 1); const pic = full ? pics[at] : art;
      const cost = known && html`<p class="lr-pd-price"><strong>${cash(price, p.currency, "trim")}</strong>${was > price && html` <s><span class="lr-sr">Was </span>${cash(was, p.currency, "trim")}</s>`}</p>`;
      const colors = p.colors.length > 1 && choose("color", "Colour", p.colors.map((x) => ({ label: x.label, tone: x.tone || "sun", out: truthy(x.out) })), s.color, { swatch: true });
      const sizes = p.sizes.length > 0 && choose("size", "Size", p.sizes.map((x) => ({ label: x.label, out: truthy(x.out) })), s.size);
      const stage = html`<div class="lr-pd-stage" data-view="${String(pic.view || 0)}">${shot(pic, { view: pic.view, alt: p.name + (color ? `, ${color.label}` : "") })}${ibtn("heart", "Save for later", { act: "save", pressed: p.saved, cls: "lr-pd-heart" })}${gone ? html`<span class="lr-chip lr-pd-flag" tone="ink" fill="solid"><span>Sold out</span></span>` : was > price && html`<span class="lr-chip lr-pd-flag" tone="sun" fill="solid"><span>${percent(1 - price / was)} off</span></span>`}${!full && !gone && known && (s.ask ? html`<div class="lr-pd-ask">${sizes}</div>` : n ? html`<div class="lr-pd-add lr-pd-qty">${qty(n, p.name, { bin: true })}</div>` : ibtn("plus", `Add ${p.name} to cart`, { act: "add", tone: "ink", variant: "solid", size: "lg", cls: "lr-pd-add" }))}</div>`;
      const title = p.href ? html`<a href="${p.href}">${p.name}</a>` : p.name; const look = attrs({ class: "lr-pd", "data-view": p.view, "data-gone": gone ? "" : null, ...paint(color?.tone || p.tone || "sun") });
      if (!full) return html`<article${look}>${stage}<div class="lr-pd-copy"><h3 class="lr-title" size="sm">${title}</h3>${cost}${colors}</div></article>`;
      return html`<article${look}><div class="lr-pd-gallery">${stage}${pics.length > 1 && html`<div class="lr-pd-thumbs" role="radiogroup" aria-label="Pictures" data-pick="pic">${pics.map((x, i) => html`<button type="button" role="radio" class="lr-thumbnail" aria-checked="${String(i === at)}" aria-label="Picture ${i + 1}" data-v="${i}" data-view="${x.view || 0}">${shot(x, { view: x.view })}</button>`)}</div>`}</div>
        <div class="lr-pd-copy"><h2 class="lr-pd-name">${title}</h2>${p.rating > 0 && html`<p class="lr-cluster lr-sub" style="--g:.5rem">${stars(p.rating)}${num(p.rating)}${p.reviews > 0 && ` from ${plural(p.reviews, "review")}`}</p>`}${cost}${p.text && html`<p class="lr-pd-text">${p.text}</p>`}
        ${colors && html`<div class="lr-pd-opt"><p class="lr-label">Colour <span>${s.color}</span></p>${colors}</div>`}${sizes && html`<div class="lr-pd-opt"${s.miss ? raw(" data-miss") : ""}><p class="lr-label">Size <span>${s.size || (s.miss ? "Pick one first" : "")}</span></p>${sizes}</div>`}
        ${known && html`<div class="lr-pd-buy">${!gone && qty(s.n || 1, p.name)}${btn({ label: gone ? "Sold out" : html`Add to cart <span class="lr-pd-sum">${fig(round(price * (s.n || 1), p.currency), p.currency)}</span>`, tone: gone ? "" : "accent", size: "lg", act: "add", disabled: gone })}</div>`}
        ${p.facts.length > 0 && html`<dl class="lr-pd-facts">${p.facts.map((f) => html`<div><dt>${f.label}</dt><dd>${f.value}</dd></div>`)}</dl>`}</div></article>`;
    },
    on: {
      "click [data-act=save]": (e, t, c) => { c.set({ saved: !c.p.saved }); c.emit("save", { saved: c.p.saved }); requestAnimationFrame(() => animate(c.$(".lr-pd-heart .lr-i"), "bump")); },
      "click [data-act=add]": (e, t, c) => c.state.add(),
      "click [data-act=more]": (e, t, c) => c.state.step(1), "click [data-act=less]": (e, t, c) => c.state.step(-1),
      "keydown .lr-pd-ask": (e, t, c) => { if (e.key === "Escape") { c.state.ask = false; c.refresh(); c.$("[data-act=add]")?.focus(); } },
    },
    setup: (c) => {
      const s = c.state;
      s.add = () => {
        const n = s.n || 1;
        if (c.p.sizes.length && !s.size) { if (c.p.view === "card") { s.ask = true; c.refresh(); c.$(".lr-pd-ask [role=radio]:not([aria-disabled])")?.focus(); } else { s.miss = true; c.refresh(); feel("warn"); animate(c.$("[data-miss]"), "shake"); } return; }
        const color = c.p.colors.find((x) => x.label === s.color); const item = { id: s.id(), name: c.p.name, price: amount(c.p.price), note: [c.p.colors.length > 1 && s.color, s.size].filter(Boolean).join(", "), art: c.p.art || c.p.name, tone: color?.tone || c.p.tone || "sun", image: c.p.image };
        if (!c.emit("add", { ...item, qty: n })) return; const had = c.el.contains(document.activeElement); fly(c.$(".lr-pd-stage"), c.p.cart, c.p.name); s.cart.put(item, n); s.ask = false; c.refresh(); if (had && c.p.view === "card") c.$("[data-act=more]")?.focus();
      };
      s.step = (d) => { if (c.p.view === "detail") { s.n = clamp((s.n || 1) + d, 1, 99); c.refresh(); return; } const item = s.cart.items().find((i) => i.id === s.id()); if (!item) return; s.cart.put(item, d); c.refresh(); if (!s.cart.count(item.id)) { if (c.p.sizes.length) { s.size = ""; c.refresh(); } c.$("[data-act=add]")?.focus(); } };
      c.cleanup(s.cart.on(() => c.refresh()));
      live(c, { color: (v) => { s.color = v; c.refresh(); animate(c.$(".lr-pd-stage > :first-child"), "wiggle", { ms: 320 }); }, size: (v, el) => { if (c.p.view === "card" && el.matches(":focus-visible") && !s.go) { s.size = v; c.refresh(); return; } s.size = v; s.miss = false; if (c.p.view === "card") s.add(); else c.refresh(); }, pic: (v) => { s.pic = +v; c.refresh(); animate(c.$(".lr-pd-stage > :first-child"), "pop", { ms: 300 }); } });
      c.on(c.el, "keydown", (e) => { s.go = e.key === "Enter" || e.key === " "; }, { capture: true });
      if (c.p.view === "detail") c.cleanup(drag(c.$(".lr-pd-stage"), { start: (e) => !e.target.closest("button"), end: ({ dx }) => { const all = c.$$(".lr-pd-thumbs [role=radio]"); const i = all.findIndex((x) => x.getAttribute("aria-checked") === "true"); if (Math.abs(dx) > 30) all[clamp(i + (dx < 0 !== rtl(c.el) ? 1 : -1), 0, all.length - 1)]?.click(); } }, { axis: "x" }));
    },
    update: ticked,
  });

  /* ── cart ─────────────────────────────────────────────────────────── */
  const MONEY = { currency: "USD", shipping: 0, freeOver: 0, tax: 0, codes: list("code", "off"), cart: "cart" };
  const sumOf = (c, items = basket(c.p.cart).items(), shipping = c.p.shipping) => totals({ ...c.p, items, shipping, code: basket(c.p.cart).code });
  define("cart", {
    host: "lr-surface",
    props: { title: "Cart", items: list(...THING), action: "Check out", ...MONEY },
    render: (c) => {
      const p = c.p; const b = basket(p.cart); const s = first(c, () => { if (!b.has() && p.items.length) b.set(things(p.items)); return {}; }); const items = b.items(); const t = sumOf(c); const count = b.count();
      const top = html`<header class="lr-between"><h3 class="lr-title" size="lg">${p.title}</h3><span class="lr-cart-count lr-tab" data-cart="${p.cart}" aria-label="${plural(count, "item")}">${icon("shopping-bag")}<b>${num(count)}</b></span></header>`;
      if (!items.length) return html`<div class="lr-cart" data-empty>${top}<div class="lr-cart-none"><p class="lr-title" size="lg">Nothing in here <em>yet.</em></p><p class="lr-sub">Your wallet says thank you.</p></div></div>`;
      const left = p.freeOver - (t.sub - t.off);
      return html`<div class="lr-cart">${top}<ul class="lr-rows" role="list">${items.map((i, n) => html`<li class="lr-cart-item" data-key="${i.id}">${thumb(i)}<div class="lr-cart-item-text"><p class="lr-label">${i.name}</p>${i.note && html`<p class="lr-meta">${i.note}</p>`}</div>${qty(i.qty, i.name, { i: n, bin: true })}<p class="lr-cart-item-sum">${fig(round(i.price * i.qty, p.currency), p.currency)}</p></li>`)}</ul>
        <div class="lr-cart-sum">${p.freeOver > 0 && html`<div class="lr-cart-ship"${attrs({ tone: left > 0 && !t.free ? "sun" : "mint" })}><p class="lr-label">${t.free ? "Delivery is on us." : html`${cash(left, p.currency)} more and delivery is free.`}</p><span class="lr-cart-ship-bar" style="--k:${t.free ? 1 : clamp(1 - left / p.freeOver, 0, 1)}">${track(t.free ? 100 : (1 - left / p.freeOver) * 100, { label: "Progress to free delivery" })}<i aria-hidden="true">${icon("truck")}</i></span></div>`}
        ${sums(t, p)}${p.codes.length > 0 && (b.code && t.deal ? btn({ label: `Drop code ${t.deal.code}`, variant: "link", act: "uncode" }) : html`<form class="lr-code-row"${s.bad ? raw(" data-invalid") : ""}><label class="lr-control"><span class="lr-sr">Discount code</span><input name="code" autocomplete="off" autocapitalize="characters" spellcheck="false" placeholder="Discount code"></label>${btn({ label: "Apply", type: "submit" })}<p class="lr-error" role="alert" tone="bad">${s.bad && "We don't know that code."}</p></form>`)}
        ${btn({ label: p.action, tone: "accent", size: "lg", act: "checkout", trail: "arrow-right" })}</div></div>`;
    },
    on: {
      "click [data-act=more]": (e, t, c) => { const b = basket(c.p.cart); b.put(b.items()[t.dataset.i], 1); },
      "click [data-act=less]": async (e, t, c) => {
        const b = basket(c.p.cart); const was = b.items(); const i = was[t.dataset.i]; if (!i || c.state.busy) return; if (i.qty > 1) { b.put(i, -1); return; }
        c.state.busy = true; await leave(t.closest(".lr-cart-item")); c.state.busy = false; b.put(i, -i.qty); (c.$(".lr-qty button") || c.$(".lr-btn"))?.focus({ preventScroll: true }); announce(`${i.name} removed`);
        toast({ text: `${i.name} removed`, icon: "trash-2", action: { label: "Undo", run: () => { const now = b.items().filter((x) => x.id !== i.id); now.splice(was.indexOf(i), 0, i); b.set(now); } } });
      },
      "submit .lr-code-row": (e, t, c) => { e.preventDefault(); const input = t.querySelector("input"); const code = input.value.trim(); if (!code) return; const hit = c.p.codes.find((x) => x.code.toLowerCase() === code.toLowerCase()); c.state.bad = !hit; if (hit) { input.value = ""; basket(c.p.cart).code = hit.code; feel("success"); pulse(c, ".lr-sums-total dd"); } else { c.refresh(); feel("error"); animate(t, "shake"); } },
      "input .lr-code-row input": (e, t, c) => { if (c.state.bad) { c.state.bad = false; c.refresh(); } },
      "click [data-act=uncode]": (e, t, c) => { basket(c.p.cart).code = ""; },
      "click [data-act=checkout]": (e, t, c) => c.emit("checkout", { items: basket(c.p.cart).items(), ...sumOf(c) }),
    },
    setup: (c) => { c.cleanup(basket(c.p.cart).on((v) => { c.refresh(); c.emit("change", { items: v }); })); live(c); },
    update: (c, ch) => { if (ch.has("items")) basket(c.p.cart).set(things(c.p.items)); ticked(c); },
  });

  /* ── checkout ─────────────────────────────────────────────────────── */
  const luhn = (n) => [...n].reverse().reduce((s, d, i) => s + (i % 2 ? (d * 2 > 9 ? d * 2 - 9 : d * 2) : +d), 0) % 10 === 0;
  const need = (what) => (v) => (v ? "" : what);
  const ASK = {
    email: ["Email", "email", (v) => (/^\S+@\S+\.\S{2,}$/.test(v) ? "" : "We need an email that works")],
    name: ["Full name", "name", need("Who is it for?")], street: ["Street and number", "address-line1", need("Where should it go?")], zip: ["Postcode", "postal-code", (v) => (v.length > 2 ? "" : "Postcode, please")], city: ["City", "address-level2", need("Which city?")],
    card: ["Card number", "cc-number", (v) => (digits(v).length > 12 && luhn(digits(v)) ? "" : "That number has a typo")],
    expiry: ["Expires", "cc-exp", (v) => { const [m, y] = v.split("/").map(Number); return m > 0 && m < 13 && v.length === 5 && new Date(2000 + y, m) > new Date() ? "" : "MM/YY, still valid"; }], cvc: ["CVC", "cc-csc", (v) => (/^\d{3,4}$/.test(v) ? "" : "3 or 4 digits")],
  };
  const STEPS = [["Address", ["email", "name", "street", "zip", "city"]], ["Delivery", []], ["Payment", ["card", "expiry", "cvc"]]];
  define("checkout", {
    host: "lr-surface",
    props: { items: list(...THING), delivery: { ...list("label", "price", "when"), default: [{ label: "Standard", price: 0, when: "3 to 5 days" }] }, bank: "", tone: "plum", ...MONEY },
    render: (c) => {
      const p = c.p; const s = first(c, () => ({ step: 0, ship: 0, v: { card: "" }, err: {}, items: () => (p.items.length ? things(p.items) : basket(p.cart).items()) })); const items = s.items(); const ship = p.delivery[s.ship]; const t = sumOf(c, items, amount(ship?.price)); const v = s.v; const cur = p.currency;
      if (s.done) return html`<div class="lr-co-done"><span class="lr-co-seal" tone="mint">${icon("check")}</span><h2 class="lr-pd-name" tabindex="-1">Thank you, <em>${(v.name || "friend").split(" ")[0]}.</em></h2><p class="lr-sub">Order <b class="lr-tab">${s.done}</b> is in. A receipt for ${cash(s.paid, cur)} is on its way to ${v.email}.</p></div>`;
      const ask = (k, mode) => { const [label, auto] = ASK[k]; const id = c.id(k); return html`<div data-f="${k}">${field({ id, label, error: s.err[k], body: html`<div class="lr-control"><input${attrs({ id, name: k, autocomplete: auto, inputmode: mode, type: k === "email" ? "email" : "text", maxlength: { expiry: 5, cvc: 4, card: 23 }[k], placeholder: { expiry: "MM/YY" }[k], "aria-invalid": s.err[k] ? "true" : null, "aria-describedby": s.err[k] ? `${id}-error` : null })}></div>` })}</div>`; };
      const bodies = [html`${ask("email", "email")}${ask("name")}${ask("street")}${ask("zip")}${ask("city")}`,
        html`<div class="lr-co-ways" role="radiogroup" aria-label="Delivery" data-pick="ship">${p.delivery.map((d, i) => html`<button type="button" class="lr-co-way" role="radio" aria-checked="${String(i === s.ship)}" data-v="${i}"><i class="lr-co-dot"></i><span><b class="lr-label">${d.label}</b>${d.when && html`<small class="lr-meta">${d.when}</small>`}</span><span class="lr-tab">${amount(d.price) ? cash(amount(d.price), cur) : "Free"}</span></button>`)}</div>`,
        html`<div class="lr-co-card"${s.back ? raw(" data-flip") : ""}>${cardFace({ tone: p.tone, bank: p.bank || "Your card", brand: brandOf(v.card), number: (grouped(v.card) + "•••• •••• •••• ••••".slice(grouped(v.card).length)), name: v.name || "Your name", expiry: v.expiry || "MM/YY", cvc: v.cvc || "•••" })}</div>${ask("card", "numeric")}${ask("expiry", "numeric")}${ask("cvc", "numeric")}`];
      const said = [v.street && `${v.name}, ${v.street}, ${v.zip} ${v.city}`, ship && `${ship.label}${ship.when ? `, ${ship.when}` : ""}`];
      return html`<div class="lr-co"><form class="lr-co-steps" novalidate>${STEPS.map(([name], i) => html`<section data-on="${String(i === s.step)}"><header class="lr-co-head"><span class="lr-co-n" aria-hidden="true">${i + 1}</span><div><h3 class="lr-title">${name}</h3>${i < s.step && html`<p class="lr-sub">${said[i]}</p>`}</div>${i < s.step && btn({ label: "Edit", aria: `Edit ${name.toLowerCase()}`, variant: "link", act: "edit", i })}</header><div class="lr-co-body"${i === s.step ? "" : raw(" hidden")}>${bodies[i]}${btn({ label: i < 2 ? "Continue" : html`Pay ${cash(t.total, cur)}`, icon: i === 2 && !s.busy && "lock", type: "submit", size: "lg", tone: "accent", loading: s.busy && i === 2, disabled: i === 2 && (s.busy || !items.length) })}</div></section>`)}</form>
        <aside class="lr-co-sum"${s.open ? raw(" data-open") : ""}><button type="button" class="lr-co-toggle" data-act="sum" aria-expanded="${String(Boolean(s.open))}"><span class="lr-label">Your order</span><b class="lr-num">${fig(t.total, cur)}</b>${icon("chevron-down")}</button><div class="lr-co-lines">${items.length ? html`<ul class="lr-rows" role="list">${items.map((i) => html`<li class="lr-row">${thumb(i)}<span class="lr-row-text"><span class="lr-label">${i.name}</span><span class="lr-meta">${[i.note, i.qty > 1 && `${i.qty} of them`].filter(Boolean).join(", ")}</span></span><span class="lr-row-trail">${cash(round(i.price * i.qty, cur), cur)}</span></li>`)}</ul>` : html`<p class="lr-sub">Your cart is empty, so this is free.</p>`}${sums(t, { ...p, shipping: amount(ship?.price) })}</div></aside></div>`;
    },
    on: {
      "input input": (e, t, c) => { const s = c.state; const k = t.name; if (k === "card" || k === "expiry" || k === "cvc") { const before = digits(t.value.slice(0, t.selectionStart)).length; let x = digits(t.value); x = k === "card" ? grouped(x) : k === "cvc" ? x.slice(0, 4) : (/^[2-9]/.test(x) ? x = `0${x}` : x).length > 2 ? `${x.slice(0, 2)}/${x.slice(2, 4)}` : x; if (x !== t.value) { const end = t.selectionStart === t.value.length; t.value = x; if (!end) { let at = 0; for (let n = 0; n < before && at < x.length; at++) if (/\d/.test(x[at])) n++; t.setSelectionRange(at, at); } } } s.v[k] = t.value.trim(); if (s.err[k]) s.err[k] = ASK[k][2](s.v[k]); c.refresh(); },
      "change input": (e, t, c) => { const s = c.state; s.v[t.name] = t.value.trim(); if (s.v[t.name]) { s.err[t.name] = ASK[t.name][2](s.v[t.name]); c.refresh(); } },
      "focusin input": (e, t, c) => { if (c.state.back !== (t.name === "cvc")) { c.state.back = t.name === "cvc"; c.refresh(); } },
      "click [data-act=sum]": (e, t, c) => { c.state.open = !c.state.open; height(c.$(".lr-co-sum"), () => c.refresh()); },
      "click [data-act=edit]": (e, t, c) => c.state.go(+t.dataset.i),
      "submit form": async (e, t, c) => {
        e.preventDefault(); const s = c.state; const keys = STEPS[s.step][1]; for (const k of keys) s.err[k] = ASK[k][2](s.v[k] || ""); const bad = keys.find((k) => s.err[k]);
        if (bad) { c.refresh(); feel("error"); c.$(`[name=${bad}]`).focus(); animate(c.$(`[data-f=${bad}]`), "shake"); return; }
        if (s.step < 2) { s.go(s.step + 1); return; }
        const items = s.items(); const ship = c.p.delivery[s.ship]; const t2 = sumOf(c, items, amount(ship?.price)); const { card, expiry, cvc, ...who } = s.v; s.paid = t2.total;
        if (!c.emit("pay", { ...who, delivery: ship?.label, items, ...t2, card: { number: digits(card), expiry, cvc } })) { s.busy = true; c.refresh(); return; }
        s.busy = true; c.refresh(); await new Promise((r) => setTimeout(r, still() ? 50 : 900)); c.el.done();
      },
    },
    methods: {
      /** done("A-1042"): show the thank-you. Call it yourself after preventDefault() on "pay" */
      done: (c, no) => { const s = c.state; s.busy = false; s.done = no || `LR-${String(hash(s.v.email + s.paid + Date.now())).slice(-5)}`; if (!c.p.items.length) basket(c.p.cart).set([]); c.refresh(); animate(c.$(".lr-co-seal"), "pop", { bounce: .5, ms: 700 }); c.$("h2").focus({ preventScroll: true }); feel("success"); confetti(c.$(".lr-co-seal")); },
      fail: (c, why = "The bank said no") => { const s = c.state; s.busy = false; s.err.card = why; c.refresh(); feel("error"); },
    },
    setup: (c) => { const s = c.state; s.go = (i) => { s.step = i; c.refresh(); animate(c.$$(".lr-co-body")[i], "rise", { ms: 360, bounce: .1 }); c.$$(".lr-co-body")[i].querySelector("input,[role=radio][aria-checked=true]")?.focus({ preventScroll: true }); c.$$(".lr-co-steps > section")[i].scrollIntoView({ block: "nearest" }); }; c.cleanup(basket(c.p.cart).on(() => { if (!s.done) c.refresh(); })); live(c, { ship: (v) => { s.ship = +v; c.refresh(); } }); },
    update: ticked,
  });

  /* ── pricing ──────────────────────────────────────────────────────── */
  define("pricing", {
    props: { plans: list("name", "price", "text", "cta", "best"), features: rows(), yearly: 0, value: oneOf("month", "year"), currency: "USD", tone: "sun" },
    reflect: ["value"],
    render: (c) => {
      const p = c.p; const year = p.value === "year" && p.yearly > 0;
      if (!p.plans.length) return empty({ icon: "tag", title: "No plans yet", text: "Enjoy it while it's free." });
      return html`${p.yearly > 0 && html`<div class="lr-pr-bill">${seg("Billing", [["month", "Monthly"], ["year", "Yearly"]], p.value)}<p class="lr-sub">${year ? `You keep ${num(p.yearly)}%.` : `Yearly saves ${num(p.yearly)}%.`}</p></div>`}
        <div class="lr-pr-plans" style="--n:${p.plans.length};--rows:${4 + p.features.length}">${p.plans.map((x, i) => { const free = amount(x.price); const priced = /\d/.test(x.price); const per = round(free * (year ? 1 - p.yearly / 100 : 1), p.currency); const best = truthy(x.best); return html`<article class="lr-surface lr-pr-plan"${attrs(best ? { tone: p.tone, fill: "solid" } : {})}><h3 class="lr-title">${x.name}</h3>
          <div class="lr-pr-plan-price">${priced ? html`<span class="lr-num">${fig(per, p.currency, "trim")}</span><span class="lr-sub">${free ? html`a month${year && html`<br>${cash(round(per * 12, p.currency), p.currency, "trim")} a year`}` : "forever"}</span>` : html`<span class="lr-num lr-pr-plan-word">${x.price || "Ask"}</span>`}</div>
          <p class="lr-pr-plan-text">${x.text}</p>${btn({ label: x.cta || `Choose ${x.name}`, act: "choose", i, tone: best ? "ink" : "" })}
          ${p.features.map(([label, ...vals]) => { const v = vals[i] ?? ""; const yes = /^(yes|true|\+)$/i.test(v); const no = !v || /^(no|false|-)$/i.test(v); return html`<p class="lr-pr-feat"${no ? raw(" data-no") : ""}><span>${label}</span><b>${yes || no ? html`${icon(yes ? "check" : "minus", { label: yes ? "Included" : "Not included" })}` : v}</b></p>`; })}</article>`; })}</div>`;
    },
    on: { "change lr-segmented": (e, t, c) => { if (e.target === c.el) return; e.stopPropagation(); if (t.value !== c.p.value) { c.set({ value: t.value }); c.emit("change", { value: t.value }); } }, "click [data-act=choose]": (e, t, c) => c.emit("choose", { plan: c.p.plans[t.dataset.i], billing: c.p.value }) },
    setup: (c) => live(c), update: ticked,
  });

  /* ── receipt: tap what you had and it works out your share ────────── */
  define("receipt", {
    props: { title: "Receipt", sub: "", items: list("name", "price", "qty"), tax: 0, tip: 0, currency: "USD", date: "", number: "", paid: "" },
    render: (c) => {
      const p = c.p; const cur = p.currency; const items = things(p.items); const mine = first(c, () => ({ mine: new Set() })).mine; const sub = lines(items, cur); const tax = round(sub * p.tax / 100, cur); const tip = round(sub * p.tip / 100, cur); const total = round(sub + tax + tip, cur); const share = sub ? round(total * lines(items.filter((_, i) => mine.has(i)), cur) / sub, cur) : 0;
      const line = (a, b, cls) => html`<div class="${cls || ""}"><dt>${a}</dt><dd>${cash(b, cur)}</dd></div>`;
      return html`<div class="lr-rc"><div class="lr-rc-paper"><header><h3 class="lr-shout">${p.title}</h3>${p.sub && html`<p>${p.sub}</p>`}<p>${p.date && date(p.date, { dateStyle: "medium", ...(/T|:/.test(p.date) && { timeStyle: "short" }) })}</p></header>
        ${items.length ? html`<div class="lr-rc-lines">${items.map((x, i) => html`<button type="button" data-act="mine" data-i="${i}" aria-pressed="${String(mine.has(i))}"><span>${x.qty !== 1 && `${num(x.qty)} x `}${x.name}</span><span>${cash(round(x.price * x.qty, cur), cur)}</span></button>`)}</div>` : html`<p class="lr-rc-none">Nothing bought. Well done.</p>`}
        <dl>${(tax || tip) ? html`${line("Subtotal", sub)}${tax > 0 && line(`Tax ${num(p.tax)}%`, tax)}${tip > 0 && line(`Tip ${num(p.tip)}%`, tip)}` : ""}${line("Total", total, "lr-rc-total")}${p.paid && html`<div><dt>Paid</dt><dd>${p.paid}</dd></div>`}</dl>
        ${items.length > 0 && html`<p class="lr-rc-share" aria-live="polite"${mine.size ? raw(" data-on") : ""}>${mine.size ? html`<span>Your share</span><b>${fig(share, cur)}</b>` : "Splitting it? Tap what you had."}</p>`}
        ${p.number && html`<div class="lr-rc-code">${barcode(p.number)}<p>${p.number}</p></div>`}</div></div>`;
    },
    on: { "click [data-act=mine]": (e, t, c) => { const i = +t.dataset.i; const m = c.state.mine; m.has(i) ? m.delete(i) : m.add(i); c.refresh(); c.emit("change", { lines: [...m] }); } },
    setup: (c) => { live(c); c.cleanup(onSeen(c.el, () => animate(c.$(".lr-rc-paper"), [{ clipPath: "inset(0 0 100% 0)", translate: "0 -1.5rem" }, { clipPath: "inset(0 0 -2% 0)", translate: "0 0" }], { ms: 1100, bounce: 0, easing: "steps(14)" }))); }, update: ticked,
  });

  /* ── order: a road, the van, and where it is on it ────────────────── */
  define("order", {
    host: "lr-surface",
    props: { eta: "", number: "", steps: { ...list("label", "when", "note"), default: ["Ordered", "Packed", "On its way", "Delivered"].map((label) => ({ label, when: "", note: "" })) }, at: 0, items: list(...THING), tone: "sky" },
    render: (c) => {
      const p = c.p; const last = p.steps.length - 1; const at = clamp(Math.round(p.at), 0, last); const s = c.state; const i = s.see ?? at; const step = p.steps[i] || {}; const over = at === last;
      return html`<div class="lr-or"${attrs({ tone: p.tone })}><header><p class="lr-sub lr-between"><span>${over ? "It's here" : "Arriving"}</span>${p.number && html`<span>${p.number}</span>`}</p><h3 class="lr-or-eta">${over ? "Delivered" : p.eta || "Soon"}</h3></header>
        <div class="lr-or-road"><svg aria-hidden="true" class="lr-or-road-art" data-own><g></g></svg><div role="radiogroup" aria-label="Stages" data-pick="see">${p.steps.map((x, n) => html`<button type="button" role="radio" class="lr-or-stop" data-v="${n}" aria-checked="${String(n === i)}"${n <= at ? raw(" data-done") : ""}${n === at ? raw(' aria-current="step"') : ""} aria-label="${x.label}"><i>${n < at && icon("check")}</i><span>${x.label}</span></button>`)}</div><span class="lr-or-van" aria-hidden="true">${icon(over ? "package-check" : "truck")}</span></div>
        <div class="lr-or-now" aria-live="polite"><p class="lr-label">${step.label}${step.when && html` <span>${step.when}</span>`}</p><p class="lr-sub">${step.note || (i > at ? "Not yet. Good things, waiting, etc." : "")}</p></div>
        ${p.items.length > 0 && html`<div class="lr-or-items">${things(p.items).map((x) => html`<span class="lr-cluster" style="--g:.625rem">${thumb(x)}<span class="lr-label">${x.name}${x.qty > 1 && html` <span class="lr-tab">x${x.qty}</span>`}</span></span>`)}</div>`}</div>`;
    },
    setup: (c) => {
      const box = c.$(".lr-or-road"); const svg = c.$(".lr-or-road-art"); let pos = 0; let stop; let seen = false;
      const draw = () => {
        const u = unit(); const w = box.clientWidth; const h = box.querySelector("svg").clientHeight; const n = c.p.steps.length; if (!w || n < 1) return; const m = 24 * u; const flip = rtl(c.el); const amp = h / 2 - 22 * u; const X = (t) => { const x = m + t * (w - 2 * m); return flip ? w - x : x; }; const Y = (t) => h / 2 + Math.cos(t * Math.PI * Math.max(1, n - 1)) * amp;
        const pts = (a, b) => Array.from({ length: 65 }, (_, k) => { const t = a + (b - a) * k / 64; return [X(t), Y(t)]; }); const P = (q) => `M${q.map(([x, y]) => `${x.toFixed(1)} ${y.toFixed(1)}`).join("L")}`; const all = P(pts(0, 1));
        svg.setAttribute("viewBox", `0 0 ${w} ${h}`); svg.firstElementChild.innerHTML = `<path class="lr-or-road-edge" d="${all}"/><path class="lr-or-road-bed" d="${all}"/>${pos > 0 ? `<path class="lr-or-road-done" d="${P(pts(0, pos))}"/>` : ""}<path class="lr-or-road-lane" d="${all}"/>`;
        c.$$(".lr-or-stop").forEach((el, k) => { const t = n > 1 ? k / (n - 1) : 0; el.style.cssText = `left:${X(t)}px;top:${Y(t)}px`; el.dataset.side = k === 0 ? "start" : k === n - 1 ? "end" : ""; el.dataset.up = Y(t) < h / 2 ? "" : "down"; });
        const d = .01; const van = c.$(".lr-or-van"); const a = Math.atan2(Y(Math.min(1, pos + d)) - Y(Math.max(0, pos - d)), Math.abs(X(Math.min(1, pos + d)) - X(Math.max(0, pos - d)))); van.style.cssText = `left:${X(pos)}px;top:${Y(pos)}px;--a:${(a * .6).toFixed(3)}rad`;
      };
      const go = () => { const n = c.p.steps.length - 1; const to = n > 0 ? clamp(c.p.at, 0, n) / n : 0; stop?.(); stop = tween(pos, to, (v) => { pos = v; draw(); }, { ms: 1100 }); };
      c.state.go = () => { if (seen) go(); else draw(); }; c.cleanup(onSeen(box, () => { seen = true; go(); })); c.cleanup(onSize(box, draw)); c.cleanup(() => stop?.());
      live(c, { see: (v) => { c.state.see = +v; c.refresh(); animate(c.$(".lr-or-now"), "fade", { ms: 220 }); } });
    },
    update: (c, ch) => { if (ch.has("at") || ch.has("steps")) { c.state.see = null; if (ch.size) c.refresh(); } c.state.go(); ticked(c); },
  });

  /* ── coupon ───────────────────────────────────────────────────────── */
  define("coupon", {
    props: { amount: "10%", label: "off", title: "", code: "", until: "", tone: "rust", open: false },
    reflect: ["open"],
    render: (c) => { const p = c.p; const dead = p.until && toDate(p.until) < new Date(new Date().toDateString()); return html`<div class="lr-cp"${attrs({ tone: p.tone })}><div class="lr-cp-in"${dead ? raw(" data-dead") : ""}><div class="lr-cp-main"><p class="lr-cp-sum"><span class="lr-num" style="--len:${p.amount.length}">${p.amount}</span> <em>${p.label}</em></p>${p.title && html`<p class="lr-label">${p.title}</p>`}</div>
      <div class="lr-cp-stub">${p.code && html`<button type="button" class="lr-cp-code" data-act="code"${attrs({ disabled: dead, "aria-label": p.open ? `Copy ${p.code}` : "Tap for code" })}><b class="lr-mono" aria-hidden="${String(!p.open)}" style="visibility:${p.open ? "visible" : "hidden"}">${p.code}</b><span class="lr-cp-peel" aria-hidden="true">Tap for code</span></button>`}<p class="lr-meta" aria-live="polite">${dead ? "Too late, sorry" : c.state.copied ? "Copied. Go on then." : p.until ? `Until ${date(p.until, { day: "numeric", month: "short", year: "numeric" })}` : p.open ? "Tap to copy" : ""}</p></div></div></div>`; },
    on: { "click [data-act=code]": async (e, t, c) => { if (!c.p.open) { c.set({ open: true }); c.emit("reveal"); } c.state.copied = await copy(c.p.code); c.refresh(); clearTimeout(c.state.t); c.state.t = setTimeout(() => { c.state.copied = false; c.refresh(); }, 2600); } },
  });

  /* ── reviews ──────────────────────────────────────────────────────── */
  define("reviews", {
    props: { title: "Reviews", items: list("name", "stars", "title", "text", "date"), counts: list("n"), show: 4, tone: "sun" },
    render: (c) => {
      const p = c.p; const s = first(c, () => ({ more: [], f: 0, n: p.show, star: 0, err: "" })); const all = [...s.more, ...p.items.map((x) => ({ ...x, stars: clamp(amount(x.stars), 0, 5) }))]; const at = (k) => all.filter((x) => Math.round(x.stars) === k).length;
      const counts = [5, 4, 3, 2, 1].map((k, i) => (p.counts.length ? amount(p.counts[i]?.n ?? 0) + s.more.filter((x) => x.stars === k).length : at(k))); const sum = counts.reduce((a, b) => a + b, 0); const avg = p.counts.length ? counts.reduce((a, n, i) => a + n * (5 - i), 0) / (sum || 1) : all.reduce((a, x) => a + x.stars, 0) / (all.length || 1); const top = Math.max(...counts, 1);
      const list = s.f ? all.filter((x) => Math.round(x.stars) === s.f) : all; const id = c.id("text");
      return html`<div class="lr-rv"><div class="lr-rv-sum"><p class="lr-rv-avg"><span class="lr-num" size="xl">${sum ? num(avg, { minimumFractionDigits: 1, maximumFractionDigits: 1 }) : "0"}</span><span>${stars(+avg.toFixed(1))}<span class="lr-sub">${plural(sum, "review")}</span></span></p>
        ${sum > 0 && html`<div class="lr-rv-bars">${counts.map((n, i) => { const k = 5 - i; return html`<button type="button" data-act="only" data-i="${k}" aria-pressed="${String(s.f === k)}" ${n ? "" : raw(" disabled")}><span>${k}<span class="lr-sr"> ${k === 1 ? "star" : "stars"}:</span></span>${track((n / top) * 100)}<span class="lr-meta">${compact(n)}</span></button>`; })}</div>`}${btn({ label: s.write ? "Never mind" : "Write one", icon: s.write ? "x" : "pen-line", act: "write" })}</div>
        <div class="lr-rv-list">${s.write && html`<form class="lr-rv-form"><div class="lr-rv-stars" role="radiogroup" aria-label="Your rating" data-pick="star">${[1, 2, 3, 4, 5].map((k) => html`<button type="button" role="radio" data-v="${k}" aria-checked="${String(s.star === k)}" aria-label="${plural(k, "star")}"${k <= s.star ? raw(" data-lit") : ""}>${icon("star", { fill: true })}</button>`)}<span class="lr-title"><em>${["", "Oh no.", "Hmm.", "Fine.", "Good.", "Love it."][s.star]}</em></span></div>${field({ id, label: "What happened?", error: s.err, body: html`<div class="lr-control"><textarea id="${id}" name="text" rows="3"></textarea></div>` })}${field({ id: c.id("name"), label: "Name", body: html`<div class="lr-control"><input id="${c.id("name")}" name="name" autocomplete="name" placeholder="Anonymous is fine"></div>` })}${btn({ label: "Post it", type: "submit", tone: "accent" })}</form>`}
        ${s.f > 0 && btn({ label: `Only ${plural(s.f, "star")}`, trail: "x", act: "only", i: s.f, variant: "soft", size: "sm", tone: "sun" })}${list.slice(0, s.n).map((x) => html`<article class="lr-rv-one">${x.title && html`<h4 class="lr-title" size="sm">${x.title}</h4>`}<p>${x.text}</p><footer class="lr-cluster" style="--g:.5rem">${stars(x.stars)}<span class="lr-label">${x.name || "Anonymous"}</span>${x.date && html`<span class="lr-meta">${date(x.date)}</span>`}</footer></article>`)}
        ${!all.length && !s.write && html`<p class="lr-rv-none lr-title"><em>Nobody has said a word.</em> Be first.</p>`}${list.length > s.n && btn({ label: `Show ${Math.min(10, list.length - s.n)} more`, act: "more" })}</div></div>`;
    },
    on: {
      "click [data-act=only]": (e, t, c) => { const k = +t.dataset.i; c.state.f = c.state.f === k ? 0 : k; c.state.n = c.p.show; c.refresh(); }, "click [data-act=more]": (e, t, c) => { c.state.n += 10; c.refresh(); },
      "click [data-act=write]": (e, t, c) => { c.state.write = !c.state.write; height(c.$(".lr-rv-list"), () => c.refresh()); c.$(".lr-rv-stars button")?.focus({ preventScroll: true }); },
      "submit .lr-rv-form": (e, t, c) => { e.preventDefault(); const s = c.state; const text = t.elements.text.value.trim(); if (!s.star || !text) { s.err = !s.star ? "Give it some stars first" : "A few words, please"; c.refresh(); feel("error"); animate(s.star ? t.querySelector("textarea").parentNode : c.$(".lr-rv-stars"), "shake"); return; } const r = { name: t.elements.name.value.trim(), stars: s.star, title: "", text, date: isoDay(new Date()) }; if (!c.emit("review", r)) return; s.more.unshift(r); Object.assign(s, { write: false, star: 0, err: "", f: 0 }); c.refresh(); animate(c.$(".lr-rv-one"), "drop"); feel("success"); },
    },
    setup: (c) => live(c, { star: (v) => { c.state.star = +v; c.state.err = ""; c.refresh(); } }), update: ticked,
  });

  /* ── payment card ─────────────────────────────────────────────────── */
  define("pay-card", {
    props: { bank: "", name: "", number: "", expiry: "", cvc: "", brand: "", tone: "plum", frozen: false },
    reflect: ["frozen"],
    render: (c) => { const p = c.p; const s = c.state; const all = digits(p.number); const can = all.length > 4; const mask = `•••• •••• •••• ${all.slice(-4) || "••••"}`; return html`<div class="lr-pay"${s.back ? raw(" data-flip") : ""}${p.frozen ? raw(" data-frozen") : ""}><div class="lr-pay-face">${cardFace({ tone: p.tone, bank: p.bank || "Everyday", brand: p.brand || brandOf(p.number), number: s.open ? grouped(p.number) : mask, name: p.name || "Card holder", expiry: p.expiry || "••/••", cvc: s.open ? p.cvc : "•••", note: "If found, please do not go shopping.", over: html`<span class="lr-pay-ice" aria-hidden="true">${icon("snowflake")}</span>` })}<button type="button" class="lr-pay-flip" data-act="flip" aria-label="${s.back ? "Show the front" : "Show the back"} of ${p.bank || "your card"} ending ${all.slice(-4) || "unknown"}${p.frozen ? ", frozen" : ""}"></button></div>
      <div class="lr-pay-acts">${btn({ label: p.frozen ? "Unfreeze" : "Freeze", icon: p.frozen ? "sun" : "snowflake", act: "freeze" })}${can && btn({ label: s.open ? "Hide" : "Reveal", icon: s.open ? "eye-off" : "eye", act: "reveal", disabled: p.frozen })}${can && s.open && ibtn("copy", "Copy card number", { act: "copy", variant: "solid" })}</div></div>`; },
    on: {
      "click [data-act=flip]": (e, t, c) => { c.state.back = !c.state.back; c.refresh(); },
      "click [data-act=freeze]": (e, t, c) => { c.state.hide?.(); c.set({ frozen: !c.p.frozen }); c.emit("freeze", { frozen: c.p.frozen }); feel(c.p.frozen ? "heavy" : "success"); announce(c.p.frozen ? "Card frozen" : "Card unfrozen"); },
      "click [data-act=copy]": async (e, t, c) => { if (await copy(digits(c.p.number))) toast({ text: "Card number copied", tone: "mint", ms: 1600 }); },
      "click [data-act=reveal]": (e, t, c) => { const s = c.state; if (s.open) { s.hide(); return; } s.open = true; c.refresh(); const el = c.$(".lr-plastic-no"); const real = grouped(c.p.number); const chars = [...real]; s.stop = tween(0, chars.length, (v) => { el.textContent = chars.map((x, i) => (/\d/.test(x) && i >= v ? (v === chars.length ? x : Math.floor(Math.random() * 10)) : x)).join(""); }, { ms: 800 }); s.hide = () => { s.stop?.(); clearTimeout(s.t); if (!s.open) return; s.open = false; c.refresh(); }; clearTimeout(s.t); s.t = setTimeout(s.hide, 30000); },
      "pointermove .lr-pay-face": (e, t) => { if (still() || e.pointerType === "touch") return; const r = t.getBoundingClientRect(); const x = (e.clientX - r.left) / r.width; const y = (e.clientY - r.top) / r.height; t.style.cssText = `--rx:${((.5 - y) * 14).toFixed(1)}deg;--ry:${((x - .5) * 18).toFixed(1)}deg;--mx:${(x * 100).toFixed(0)}%;--my:${(y * 100).toFixed(0)}%`; },
      "pointerleave .lr-pay-face": (e, t) => { t.style.cssText = ""; },
    },
    setup: (c) => () => { clearTimeout(c.state.t); c.state.stop?.(); },
  });

  /* ── balance ──────────────────────────────────────────────────────── */
  const eye = () => ibtn(hush() ? "eye-off" : "eye", hush() ? "Show amounts" : "Hide amounts", { act: "private", pressed: undefined });
  const toggle = { "click [data-act=private]": () => store.set("private", !hush()) };
  const delta = (a, b, cur, when) => { const d = round(b - a, cur); return html`<p class="lr-bal-delta" tone="${d < 0 ? "bad" : "mint"}"><b>${icon(d < 0 ? "arrow-down-right" : "arrow-up-right")}${fig(d, cur, "sign secret")}</b> ${a > 0 && percent((b - a) / a, 1)} ${when}</p>`; };
  define("balance", {
    host: "lr-surface",
    props: { label: "Balance", value: 0, currency: "USD", history: { ...list(), default: [] }, actions: { ...list("label", "icon"), default: [] }, since: "", tone: "", fill: oneOf("solid", "soft") },
    render: (c) => { const p = c.p; const h = p.history.flatMap((x) => String(x).split(",")).map(Number).filter((x) => !Number.isNaN(x)); c.state.h = h; const i = c.state.at; const v = i == null ? p.value : h[i];
      return html`<div class="lr-bal"><header class="lr-between"><p class="lr-label">${p.label}</p>${eye()}</header><p class="lr-bal-sum">${huge(v, p.currency)}</p>${h.length > 1 && delta(h[0], v, p.currency, p.since && `since ${p.since}`)}${trend(h, "Balance over time")}${p.actions.length > 0 && html`<div class="lr-bal-acts">${p.actions.map((a, n) => btn({ label: a.label, icon: a.icon, act: "go", i: n }))}</div>`}</div>`; },
    on: { ...toggle, "click [data-act=go]": (e, t, c) => c.emit("action", { action: c.p.actions[t.dataset.i].label }) },
    setup: (c) => { discreet(c); live(c); c.state.wire = wireTrend(c, { points: () => c.state.h, text: (i) => (hush() ? "Hidden" : cash(c.state.h[i], c.p.currency)), at: (i) => { if (c.state.at === i) return; c.state.at = i; c.refresh(); } }); },
    update: (c) => { c.state.wire?.(); ticked(c); },
  });

  /* ── transactions ─────────────────────────────────────────────────── */
  const KINDS = { groceries: "shopping-basket", food: "utensils", coffee: "coffee", transport: "train-front", travel: "plane", home: "house", fun: "ticket", health: "heart-pulse", shopping: "shopping-bag", bills: "zap", income: "arrow-down-left" };
  const dayName = (d) => { const n = Math.round((toDate(isoDay(new Date())) - toDate(d)) / 864e5); return n === 0 ? "Today" : n === 1 ? "Yesterday" : date(d, { weekday: "long", day: "numeric", month: "long", ...(Math.abs(n) > 300 && { year: "numeric" }) }); };
  define("transactions", {
    host: "lr-surface",
    props: { title: "Transactions", items: list("date", "name", "amount", "kind", "note"), currency: "USD" },
    render: (c) => {
      const p = c.p; const s = first(c, () => ({ q: "", kind: {} })); const all = p.items.map((x, i) => ({ ...x, i, v: amount(x.amount), day: isoDay(x.date || undefined), k: s.kind[i] || x.kind || "shopping" })); const hit = all.filter((x) => !s.q || match(s.q, `${x.name} ${x.k} ${x.note} ${Math.abs(x.v)}`)); const days = new Map(); for (const x of [...hit].sort((a, b) => (a.day < b.day ? 1 : a.day > b.day ? -1 : 0))) days.set(x.day, [...(days.get(x.day) || []), x]); const x = all[s.see];
      return html`<div class="lr-tx"><header><h3 class="lr-title">${p.title}</h3>${all.length > 4 && html`<label class="lr-control lr-tx-find">${icon("search")}<span class="lr-sr">Search transactions</span><input type="search" placeholder="Coffee, rent, 42..."></label>`}</header>
        ${days.size ? html`<div class="lr-tx-days">${[...days].map(([d, xs]) => html`<section data-key="${d}"><h4 class="lr-tx-day"><span>${dayName(d)}</span><span>${fig(round(xs.reduce((a, b) => a + b.v, 0), p.currency), p.currency, "sign secret")}</span></h4>${xs.map((t) => html`<button type="button" class="lr-row" data-act="see" data-i="${t.i}" data-key="${t.i}" aria-haspopup="dialog">${tile(KINDS[t.k] || "circle-dollar-sign", { tone: t.v > 0 ? "mint" : "own" })}<span class="lr-row-text"><span class="lr-label">${t.name}</span>${t.note && html`<span class="lr-meta">${t.note}</span>`}</span><span class="lr-row-trail lr-tx-v">${fig(t.v, p.currency, t.v > 0 ? "sign secret" : "secret")}</span></button>`)}</section>`)}</div>` : all.length ? html`<p class="lr-tx-none lr-title"><em>Nothing for</em> ${s.q}</p>` : empty({ icon: "receipt", title: "No transactions", text: "Impressive restraint." })}
        <div class="lr-tx-panel" role="dialog" aria-label="Transaction" popover>${x && html`<p class="lr-sub">${x.name}, ${dayName(x.day)}</p><p>${huge(x.v, p.currency)}</p>${x.note && html`<p>${x.note}</p>`}${choose("kind", "Category", Object.keys(KINDS).map((k) => ({ v: k, label: k[0].toUpperCase() + k.slice(1) })), x.k)}`}</div></div>`;
    },
    on: {
      "input [type=search]": (e, t, c) => { c.state.q = t.value.trim(); c.refresh(); },
      "click [data-act=see]": (e, t, c) => { c.state.see = +t.dataset.i; c.refresh(); openPanel(c.$(".lr-tx-panel"), t, { align: "end", focus: c.$(".lr-tx-panel [aria-checked=true]") || "first" }); },
    },
    setup: (c) => { discreet(c); live(c, { kind: (v) => { c.state.kind[c.state.see] = v; c.refresh(); c.emit("change", { item: c.p.items[c.state.see], kind: v }); } }); },
    update: ticked,
  });

  /* ── transfer ─────────────────────────────────────────────────────── */
  define("transfer", {
    host: "lr-surface",
    props: { people: list("name", "note"), balance: 0, currency: "USD", value: "", to: "", tone: "mint" },
    render: (c) => {
      const p = c.p; const s = first(c, () => ({ to: p.to || p.people[0]?.name || "" })); const v = amount(p.value); const cur = p.currency; const short = p.balance > 0 && v > p.balance; const ready = v > 0 && !short && (s.to || !p.people.length); const who = s.to.split(" ")[0] || "them"; const sym = cash(0, cur, "trim").replace(/[\d\s.,]/g, ""); const [w, f] = String(p.value || "0").split("."); const shownV = num(+w) + (f == null ? "" : `.${f}`);
      if (s.sent) return html`<div class="lr-tr-sent"><span class="lr-co-seal">${icon("check")}</span><p class="lr-pd-name" tabindex="-1">${cash(s.sent.amount, cur, "trim")} <em>to ${who}.</em></p><p class="lr-sub">Gone. No take-backs.</p>${btn({ label: "Send more", act: "again" })}</div>`;
      return html`<div class="lr-tr"><div class="lr-tr-top">${p.people.length > 0 && html`<div class="lr-tr-who" role="radiogroup" aria-label="Send to" data-pick="to">${p.people.map((x) => html`<button type="button" role="radio" aria-checked="${String(x.name === s.to)}" data-v="${x.name}" aria-label="${x.name}">${avatar(x.name, { size: "lg", deco: true })}<span class="lr-ellip">${x.name.split(" ")[0]}</span></button>`)}</div>`}
        <label class="lr-tr-sum lr-num lr-fit" style="--len:${Math.max(4, sym.length + shownV.length + .4)}" dir="ltr"${v ? "" : raw(" data-zero")}><span aria-hidden="true">${sym}</span><input inputmode="none" autocomplete="off" aria-label="Amount to send in ${cur}" value="${shownV}" style="width:${shownV.length + .15}ch"></label>
        <p class="lr-sub" aria-live="polite"${short ? raw(' tone="bad" data-short') : ""}>${short ? `That's ${cash(round(v - p.balance, cur), cur)} more than you have` : p.balance > 0 ? `${cash(p.balance, cur)} available` : ""}</p></div>
        <div class="lr-tr-keys" role="group" aria-label="Keypad">${["1", "2", "3", "4", "5", "6", "7", "8", "9", places(cur) ? "." : "00", "0"].map((k) => html`<button type="button" data-key="${k}" data-act="key" data-feel="tick"${k === "." ? raw(' aria-label="Decimal point"') : ""}>${k}</button>`)}<button type="button" data-key="back" data-act="key" data-feel="tick" aria-label="Delete">${icon("arrow-left")}</button></div>
        <div class="lr-tr-slide"${ready ? "" : raw(" data-off")}><i></i><span class="lr-tr-slide-text" aria-hidden="true">${ready ? `Slide to send ${who} ${cash(v, cur, "trim")}` : short ? "Not enough" : "How much?"}</span><button type="button" class="lr-tr-slide-knob lr-press"${attrs({ disabled: !ready, "aria-label": `Send ${cash(v, cur)} to ${s.to || "them"}` })}>${icon("arrow-right")}</button></div></div>`;
    },
    on: {
      "click [data-act=key]": (e, t, c) => c.state.type(t.getAttribute("data-key")),
      "click [data-act=again]": (e, t, c) => { c.state.sent = null; c.set({ value: "" }); c.refresh(); const i = c.$(".lr-tr-sum input"); i.focus(); i.select(); requestAnimationFrame(() => i.select()); },
      "input .lr-tr-sum input": (e, t, c) => { e.stopPropagation(); let v = t.value.replace(/[^\d.]/g, "").replace(/^0+(?=\d)/, ""); const i = v.indexOf("."); if (i >= 0) v = v.slice(0, i + 1) + v.slice(i + 1).replace(/\./g, "").slice(0, places(c.p.currency)); c.state.put(v.slice(0, 12)); },
      "change .lr-tr-sum input": (e) => e.stopPropagation(), "focusin .lr-tr-sum input": (e, t) => requestAnimationFrame(() => t.setSelectionRange(99, 99)),
    },
    setup: (c) => {
      const s = c.state;
      s.put = (v) => { c.set({ value: v }); c.refresh(); const i = c.$(".lr-tr-sum input"); const [w, f] = (v || "0").split("."); i.value = num(+w) + (f == null ? "" : `.${f}`); if (document.activeElement === i) i.setSelectionRange(99, 99); c.emit("input"); };
      s.type = (k) => { const v = c.p.value; const [, f] = v.split("."); if (k === "back") { s.put(v.slice(0, -1)); return; } if ((k === "." && v.includes(".")) || (f?.length >= places(c.p.currency)) || v.length > 8) { feel("warn"); animate(c.$(".lr-tr-sum"), "shake", { ms: 240 }); return; } s.put(k === "." ? `${v || "0"}.` : v === "0" || v === "" ? (+k ? k : "") : v + k); };
      const send = () => { const d = { to: s.to, amount: amount(c.p.value), currency: c.p.currency }; if (!c.emit("send", d)) return; s.sent = d; c.refresh(); animate(c.$(".lr-co-seal"), "pop", { bounce: .5, ms: 640 }); c.$(".lr-pd-name").focus({ preventScroll: true }); feel("success"); };
      let room = 1; let k = 0; const put = (v) => { k = clamp(v, 0, 1); c.$(".lr-tr-slide")?.style.setProperty("--k", k); }; const base = { x: 0 };
      c.cleanup(drag(c.el, { start: (e) => { const b = e.target.closest(".lr-tr-slide-knob"); if (!b || b.disabled) return false; room = b.parentNode.clientWidth - b.offsetWidth; base.x = e.clientX; }, move: ({ x }) => { const was = k; put(((x - base.x) * (rtl(c.el) ? -1 : 1)) / room); if (Math.floor(was * 12) !== Math.floor(k * 12)) feel("tick"); }, end: () => { if (k > .9) { put(0); send(); } else { const from = k; tween(from, 0, put, { ms: 320 }); } } }, { threshold: 2 }));
      c.on(c.el, "click", (e) => { const b = e.target.closest(".lr-tr-slide-knob"); if (!b) return; if (!e.detail) send(); else { tween(.22, 0, put, { ms: 500 }); } });
      live(c, { to: (v) => { s.to = v; c.refresh(); } });
    },
    update: ticked,
  });

  /* ── budget: every bar shares one "today" line ────────────────────── */
  define("budget", {
    host: "lr-surface",
    props: { title: "", items: list("name", "spent", "limit", "icon"), currency: "USD", date: "", tone: "sky" },
    render: (c) => {
      const p = c.p; const cur = p.currency; const s = first(c, () => ({ lim: {} })); const d = toDate(p.date || undefined); const pace = d.getDate() / new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate(); const xs = p.items.map((x, i) => ({ ...x, i, spent: amount(x.spent), limit: s.lim[i] ?? amount(x.limit) })); const left = round(xs.reduce((a, x) => a + x.limit - x.spent, 0), cur);
      return html`<div class="lr-bg"><header><p class="lr-label">${p.title || date(d, { month: "long" })}</p>${huge(Math.abs(left), cur, { how: "big trim" })}<p class="lr-sub">${left < 0 ? "over, all in. Oh well." : `left, with ${plural(new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate() - d.getDate(), "day")} to go`}</p></header>
        ${xs.length ? html`<div class="lr-bg-rows" style="--pace:${pace}"><p class="lr-bg-today" aria-hidden="true"><span>Today</span></p>${xs.map((x) => { const over = x.spent > x.limit; const k = x.limit ? x.spent / x.limit : x.spent ? 1 : 0; const fast = !over && k > pace + .08; return html`<div class="lr-bg-row"${attrs({ tone: over ? "bad" : fast ? "sun" : p.tone })} style="--k:${Math.min(1, k)}"><button type="button" class="lr-bg-bar" data-act="open" data-i="${x.i}" aria-expanded="${String(s.open === x.i)}"><i></i>${icon(x.icon || "circle-dollar-sign")}<span class="lr-label">${x.name}</span><span class="lr-bg-left">${over ? html`${cash(x.spent - x.limit, cur, "trim")} over` : html`${cash(x.limit - x.spent, cur, "trim")} left`}</span></button>${s.open === x.i && html`<div class="lr-bg-edit"><p class="lr-sub">${cash(x.spent, cur, "trim")} spent. Limit</p>${qty(x.limit, `limit for ${x.name}`, { i: x.i, min: 0, max: 1e9, text: cash(x.limit, cur, "trim") })}</div>`}</div>`; })}</div>` : empty({ icon: "piggy-bank", title: "No budget", text: "A bold strategy." })}</div>`;
    },
    on: {
      "click [data-act=open]": (e, t, c) => { const i = +t.dataset.i; c.state.open = c.state.open === i ? null : i; height(c.$(".lr-bg-rows"), () => c.refresh()); },
      "click .lr-qty [data-act]": (e, t, c) => { const i = +t.dataset.i; const now = c.state.lim[i] ?? amount(c.p.items[i].limit); const step = now >= 1000 ? 50 : now >= 200 ? 25 : 10; c.state.lim[i] = Math.max(0, t.dataset.act === "more" ? (Math.floor(now / step) + 1) * step : (Math.ceil(now / step) - 1) * step); c.refresh(); c.emit("change", { name: c.p.items[i].name, limit: c.state.lim[i] }); },
    },
    setup: (c) => { discreet(c); live(c); }, update: ticked,
  });

  /* ── portfolio ────────────────────────────────────────────────────── */
  const RANGES = { "1W": 7, "1M": 30, "3M": 90, "1Y": 365, All: Infinity };
  define("portfolio", {
    host: "lr-surface",
    props: { title: "Portfolio", items: list("name", "ticker", "shares", "price", "history"), currency: "USD", value: "1M" },
    render: (c) => {
      const p = c.p; const cur = p.currency; const s = c.state; const xs = p.items.map((x) => { const h = (Array.isArray(x.history) ? x.history : String(x.history || "").split(",")).map(parseFloat).filter((n) => !Number.isNaN(n)); const n = amount(x.shares); const price = amount(x.price) || h.at(-1) || 0; return { ...x, h: h.length ? [...h.slice(0, -1), price] : [], n, price, worth: round(n * price, cur) }; }); const total = round(xs.reduce((a, x) => a + x.worth, 0), cur);
      const len = Math.max(0, ...xs.map((x) => x.h.length)); const ranges = Object.keys(RANGES).filter((k, i, a) => k === "All" ? len > 365 : len > (RANGES[a[i - 1]] || 1)); const span = RANGES[p.value] || 30; const cutAt = (h) => h.slice(-Math.min(span, len) - 1); const one = xs[s.only]; const from = one ? [one] : xs; const size = Math.max(0, ...from.map((x) => cutAt(x.h).length)); s.h = Array.from({ length: size }, (_, i) => round(from.reduce((a, x) => { const h = cutAt(x.h); return a + x.n * (h[Math.max(0, h.length - size + i)] ?? x.price); }, 0), cur)); const v = s.at == null ? (one ? one.worth : total) : s.h[s.at];
      if (!xs.length) return empty({ icon: "chart-line", title: "Nothing invested", text: "The market will cope." });
      let a = 0; const arcs = [...xs.map((x, i) => ({ x, i }))].map(({ x, i }) => { const w = total ? x.worth / total : 0; const o = { i, d: wedge(50, 50, 30, 48, a + (w < 1 ? .006 : 0), Math.max(a + .008, a + w - (w < 1 ? .006 : 0))), tone: SERIES[i] || "ink", w }; a += w; return o; });
      return html`<div class="lr-pf"><header><p class="lr-label">${one ? one.name : p.title}</p>${eye()}</header><div class="lr-pf-main"><p class="lr-bal-sum">${huge(v, cur)}</p>${s.h.length > 1 && delta(s.h[0], v, cur, "")}${trend(s.h, `${one ? one.name : p.title} value`)}${ranges.length > 1 && seg("Range", ranges.map((k) => [k, k]), ranges.includes(p.value) ? p.value : ranges.at(-1))}</div>
        <div class="lr-pf-list"><svg class="lr-pf-ring" viewBox="0 0 100 100" role="img" aria-label="Allocation: ${xs.map((x) => `${x.name} ${percent(total ? x.worth / total : 0)}`).join(", ")}">${arcs.map((w) => html`<path d="${w.d}" tone="${w.tone}"${one && s.only !== w.i ? raw(" data-dim") : ""}/>`)}<text x="50" y="51" text-anchor="middle" dominant-baseline="middle">${percent(arcs[s.only]?.w ?? Math.max(...arcs.map((w) => w.w)))}</text></svg>
        <div class="lr-rows">${xs.map((x, i) => { const h = cutAt(x.h); const up = h.length > 1 ? x.price / h[0] - 1 : 0; return html`<button type="button" class="lr-row lr-pf-hold" data-act="only" data-i="${i}" aria-pressed="${String(s.only === i)}"><i class="lr-pf-key" tone="${SERIES[i] || "ink"}"></i><span class="lr-row-text"><span class="lr-label">${x.name}</span><span class="lr-meta">${num(x.n)} ${x.ticker || (x.n === 1 ? "share" : "shares")}</span></span>${h.length > 1 && html`<span class="lr-pf-hold-spark">${spark(h, { tone: up < 0 ? "bad" : "mint", area: false, h: 28 })}</span>`}<span class="lr-row-trail lr-pf-hold-v"><b>${fig(x.worth, cur, "secret")}</b>${h.length > 1 && html`<small>${up > 0 ? "+" : ""}${percent(up, 1)}</small>`}</span></button>`; })}</div></div></div>`;
    },
    on: { ...toggle, "change lr-segmented": (e, t, c) => { e.stopPropagation(); if (t.value !== c.p.value) { c.set({ value: t.value }); c.emit("change", { range: t.value }); } }, "input lr-segmented": (e) => e.stopPropagation(), "click [data-act=only]": (e, t, c) => { const i = +t.dataset.i; c.state.only = c.state.only === i ? null : i; c.state.at = null; c.refresh(); } },
    setup: (c) => { discreet(c); live(c); c.state.wire = wireTrend(c, { points: () => c.state.h, text: (i) => (hush() ? "Hidden" : cash(c.state.h[i], c.p.currency)), at: (i) => { if ((c.state.at ?? null) === i) return; c.state.at = i; c.refresh(); } }); },
    update: (c) => { c.state.wire?.(); ticked(c); },
  });

  /* ── invoice: type in it, the sums follow ─────────────────────────── */
  define("invoice", {
    host: "lr-surface",
    props: { from: "", to: "", number: "", date: "", due: "", items: list("name", "qty", "price"), tax: 0, currency: "USD", note: "", paid: false, locked: false },
    reflect: ["paid"],
    render: (c) => {
      const p = c.p; const cur = p.currency; const s = first(c, () => ({ n: 0, rows: [] })); if (s.src !== p.items) { s.src = p.items; s.rows = p.items.map((x) => ({ k: s.n++, name: x.name, qty: x.qty === "" ? 1 : amount(x.qty), price: amount(x.price) })); } const off = p.locked || p.paid; const sub = lines(s.rows, cur); const tax = round(sub * p.tax / 100, cur); const total = round(sub + tax, cur); const cell = (r, k, label, extra) => (off ? html`<span class="lr-inv-${k}">${k === "price" ? cash(r[k], cur) : r[k]}</span>` : html`<input class="lr-inv-${k}"${attrs({ "data-k": k, "data-r": r.k, "aria-label": `${label}, ${r.name || "new line"}`, value: k === "price" ? r[k].toFixed(places(cur)) : r[k], ...extra })}>`);
      return html`<div class="lr-inv"><header><div><h3 class="lr-pd-name">Invoice${p.number && html` <em>${p.number}</em>`}</h3><p class="lr-sub">${[p.date && date(p.date), p.due && !p.paid && `due ${date(p.due)}`].filter(Boolean).join(", ")}</p></div><p class="lr-inv-stamp lr-shout"${p.paid ? "" : raw(" hidden")}>Paid</p></header>
        ${(p.from || p.to) && html`<div class="lr-inv-who">${[["From", p.from], ["To", p.to]].map(([a, v]) => v && html`<div><p class="lr-meta">${a}</p>${v.split(/\s*\/\s*/).map((l, i) => html`<p class="${i ? "lr-sub" : "lr-label"}">${l}</p>`)}</div>`)}</div>`}
        <div class="lr-inv-rows"${off ? raw(" data-off") : ""}>${s.rows.map((r) => html`<div class="lr-inv-row" data-key="${r.k}">${cell(r, "name", "Description", { placeholder: "What did you do?" })}<span class="lr-inv-sum">${cell(r, "qty", "Quantity", { inputmode: "decimal" })}<span aria-hidden="true">×</span>${cell(r, "price", "Price", { inputmode: "decimal" })}</span><b class="lr-inv-total">${fig(round(r.qty * r.price, cur), cur)}</b>${!off && ibtn("x", `Remove ${r.name || "line"}`, { act: "cut", i: r.k, size: "sm" })}</div>`)}${!s.rows.length && html`<p class="lr-sub">No lines yet. Working for free again?</p>`}</div>
        <div class="lr-inv-end">${!off && btn({ label: "Add a line", icon: "plus", act: "line", size: "sm" })}<dl class="lr-sums">${p.tax > 0 && html`<div><dt>Subtotal</dt><dd>${fig(sub, cur)}</dd></div><div><dt>Tax ${num(p.tax)}%</dt><dd>${fig(tax, cur)}</dd></div>`}<div class="lr-sums-total"><dt>${p.paid ? "Paid" : "To pay"}</dt><dd class="lr-num">${fig(total, cur)}</dd></div></dl></div>
        <footer>${p.note && html`<p class="lr-sub">${p.note}</p>`}<span class="lr-cluster" style="--g:.5rem">${btn({ label: "Print", icon: "printer", act: "print" })}${!p.locked && btn({ label: p.paid ? "Not paid after all" : "Mark as paid", tone: p.paid ? "" : "accent", act: "paid" })}</span></footer></div>`;
    },
    on: {
      "input [data-k]": (e, t, c) => { e.stopPropagation(); const r = c.state.rows.find((x) => x.k === +t.dataset.r); r[t.dataset.k] = t.dataset.k === "name" ? t.value : Math.max(0, amount(t.value.replace(/,(?=\d{1,2}$)/, "."))); const at = t.value; const hold = t.__a; c.refresh(); if (hold && t.value !== at) t.value = at; c.emit("input"); },
      "change [data-k]": (e, t, c) => { e.stopPropagation(); const r = c.state.rows.find((x) => x.k === +t.dataset.r); if (t.dataset.k !== "name") t.value = t.dataset.k === "price" ? r.price.toFixed(places(c.p.currency)) : r.qty; c.emit("change", { items: c.state.rows.map(({ k, ...x }) => x) }); },
      "focusin [inputmode=decimal]": (e, t) => t.select(),
      "keydown [data-k]": (e, t, c) => { if (e.key === "Enter") { e.preventDefault(); c.$("[data-act=line]").click(); } },
      "click [data-act=line]": (e, t, c) => { const s = c.state; s.rows.push({ k: s.n++, name: "", qty: 1, price: 0 }); height(c.$(".lr-inv-rows"), () => c.refresh()); c.$$(".lr-inv-name").at(-1).focus(); },
      "click [data-act=cut]": async (e, t, c) => { const s = c.state; const r = s.rows.find((x) => x.k === +t.dataset.i); if (!r || r.out) return; r.out = true; await leave(t.closest(".lr-inv-row")); s.rows = s.rows.filter((x) => x !== r); c.refresh(); c.$("[data-act=line]")?.focus({ preventScroll: true }); c.emit("change", { items: s.rows }); },
      "click [data-act=paid]": (e, t, c) => { c.set({ paid: !c.p.paid }); c.refresh(); c.emit("paid", { paid: c.p.paid }); if (c.p.paid) { animate(c.$(".lr-inv-stamp"), [{ opacity: 0, scale: 2.4 }, { opacity: 1, scale: 1 }], { bounce: .3, ms: 420 }); feel("heavy"); } },
      "click [data-act=print]": (e, t, c) => { const root = document.documentElement; root.setAttribute("data-printing", ""); c.el.setAttribute("data-print", ""); addEventListener("afterprint", () => { root.removeAttribute("data-printing"); c.el.removeAttribute("data-print"); }, { once: true }); print(); },
    },
    setup: (c) => live(c), update: ticked,
  });

  /* ── recipe ───────────────────────────────────────────────────────── */
  const FR = [[0, ""], [.25, "¼"], [1 / 3, "⅓"], [.5, "½"], [2 / 3, "⅔"], [.75, "¾"], [1, ""]];
  const measure = (v, unitName) => { if (/^(g|ml)$/i.test(unitName)) return num(v >= 100 ? Math.round(v / 5) * 5 : v >= 10 ? Math.round(v) : +v.toFixed(1)); let w = Math.floor(v); const near = FR.reduce((a, b) => (Math.abs(b[0] - (v - w)) < Math.abs(a[0] - (v - w)) ? b : a)); if (near[0] === 1) w++; return w || near[1] ? `${w || ""}${near[1]}` : "a little"; };
  const TIME = /(\d+)\s*(minutes?|mins?|hours?|seconds?)\b/i;
  const secs = (s) => { const m = s.match(TIME); return m ? m[1] * (/^h/i.test(m[2]) ? 3600 : /^s/i.test(m[2]) ? 1 : 60) : 0; };
  define("recipe", {
    host: "lr-surface",
    props: { title: "Untitled dish", text: "", image: "", time: "", serves: 2, ingredients: list("name", "qty", "unit"), steps: list("title", "text"), tone: "" },
    render: (c) => {
      const p = c.p; const s = first(c, () => ({ n: p.serves, got: new Set(), i: 0, t: {} })); const k = s.n / (p.serves || 1);
      const timer = (i) => { const all = secs(p.steps[i].text); if (!all) return ""; const t = s.t[i]; const left = t ? s.left(t) : all; return html`<button type="button" class="lr-re-timer lr-btn lr-press"${attrs({ tone: t ? "sun" : null })} data-act="timer" data-i="${i}" aria-label="${t ? (t.end ? "Pause" : "Resume") : "Start"} timer, ${clock(left)}">${icon(t?.end ? "pause" : "play")}<span class="lr-tab">${clock(left)}</span></button>`; };
      const step = p.steps[s.i];
      return html`<div class="lr-re"><div class="lr-re-art">${media(p.image, "", { seed: p.title, kind: "bowl", tone: p.tone, ar: "4/3" })}</div><header><h2 class="lr-pd-name">${p.title}</h2>${p.text && html`<p class="lr-pd-text">${p.text}</p>`}<div class="lr-cluster">${qty(s.n, "serving", { max: 99, text: html`${s.n}<small> ${s.n === 1 ? "person" : "people"}</small>` })}${p.time && html`<span class="lr-label lr-re-time">${icon("clock")}${p.time}</span>`}</div></header>
        ${p.ingredients.length > 0 && html`<ul class="lr-re-list" role="list">${p.ingredients.map((x, i) => html`<li><button type="button" role="checkbox" data-act="got" data-i="${i}" aria-checked="${String(s.got.has(i))}"><b class="lr-tab">${x.qty !== "" && `${measure(amount(x.qty) * k, x.unit)}${x.unit && ` ${x.unit}`}`}</b><span>${x.name}</span></button></li>`)}</ul>`}
        ${p.steps.length > 0 && html`<div class="lr-re-steps"><ol role="list">${p.steps.map((x, i) => html`<li><span class="lr-co-n" aria-hidden="true">${i + 1}</span><div><h3 class="lr-title" size="sm">${x.title}</h3><p>${x.text}</p>${timer(i)}</div></li>`)}</ol>${btn({ label: "Cook it", icon: "chef-hat", tone: "accent", size: "lg", act: "cook" })}</div>`}
        ${step && html`<dialog class="lr-re-cook" aria-label="Cooking ${p.title}"><div class="lr-re-cook-bar">${p.steps.map((_, i) => html`<i${i <= s.i ? raw(" data-on") : ""}></i>`)}${ibtn("x", "Stop cooking", { act: "stop", size: "sm" })}</div><div class="lr-re-cook-step"><h2 class="lr-pd-name">${step.title}</h2><p>${step.text}</p>${timer(s.i)}</div><div class="lr-re-cook-nav">${ibtn("arrow-left", "Previous step", { act: "prev", disabled: !s.i, size: "lg", variant: "solid", cls: "lr-dir" })}${btn({ label: s.i === p.steps.length - 1 ? "Eat" : "Next", trail: s.i === p.steps.length - 1 ? "utensils" : "arrow-right", tone: "accent", size: "lg", act: "next" })}</div></dialog>`}</div>`;
    },
    on: {
      "click [data-act=more]": (e, t, c) => { c.state.n++; c.refresh(); }, "click [data-act=less]": (e, t, c) => { c.state.n--; c.refresh(); },
      "click [data-act=got]": (e, t, c) => { const i = +t.dataset.i; const g = c.state.got; g.has(i) ? g.delete(i) : g.add(i); c.refresh(); },
      "click [data-act=timer]": (e, t, c) => { const i = +t.dataset.i; const s = c.state; const x = s.t[i]; if (!x) s.t[i] = { end: Date.now() + secs(c.p.steps[i].text) * 1000 }; else if (x.end) s.t[i] = { rest: s.left(x) }; else s.t[i] = { end: Date.now() + x.rest * 1000 }; c.refresh(); },
      "click [data-act=cook]": (e, t, c) => { c.state.i = 0; c.refresh(); openModal(c.$(".lr-re-cook")); c.$(".lr-re-cook [data-act=next]").focus(); },
      "click [data-act=stop]": (e, t, c) => c.$(".lr-re-cook").__close(), "click [data-act=prev]": (e, t, c) => c.state.go(-1), "click [data-act=next]": (e, t, c) => c.state.go(1),
      "keydown .lr-re-cook": (e, t, c) => { const d = { ArrowRight: 1, ArrowLeft: -1 }[e.key]; if (d) { e.preventDefault(); c.state.go(rtl(c.el) ? -d : d, true); } },
    },
    setup: (c) => {
      const s = c.state; s.left = (t) => (t.end ? Math.max(0, (t.end - Date.now()) / 1000) : t.rest);
      s.go = (d, key) => { const n = c.p.steps.length; if (s.i + d >= n) { if (!key) { confetti(c.$(".lr-re-cook")); c.$(".lr-re-cook").__close(); c.emit("done"); } return; } if (s.i + d < 0) return; s.i += d; c.refresh(); animate(c.$(".lr-re-cook-step"), [{ opacity: 0, translate: `${(rtl(c.el) ? -d : d) * 2.5}rem 0` }, { opacity: 1, translate: "0 0" }], { ms: 340, bounce: .1 }); feel("select"); };
      c.cleanup(every(250, () => { const on = Object.entries(s.t).filter(([, t]) => t.end); if (!on.length) return; for (const [i, t] of on) if (!s.left(t)) { delete s.t[i]; feel("error"); toast({ title: "Time's up", text: c.p.steps[i].title, icon: "bell-ring", tone: "sun", ms: 0 }); } c.refresh(); }));
    },
  });

  /* ── menu item ────────────────────────────────────────────────────── */
  define("menu-item", {
    host: "lr-surface",
    props: { name: "Dish of the day", price: "", text: "", image: "", currency: "USD", spicy: 0, veg: false, options: list("group", "label", "price", "many"), cart: "cart", soldOut: false },
    render: (c) => {
      const p = c.p; const cur = p.currency; const groups = new Map(); for (const o of p.options) groups.set(o.group, [...(groups.get(o.group) || []), o]); const s = first(c, () => ({ n: 1, one: Object.fromEntries([...groups].filter(([, o]) => !truthy(o[0].many)).map(([g, o]) => [g, o[0].label])), some: new Set() })); const picked = p.options.filter((o) => (truthy(o.many) ? s.some.has(o.label) : s.one[o.group] === o.label)); s.picked = picked; const each = round(amount(p.price) + picked.reduce((a, o) => a + amount(o.price), 0), cur); s.each = each; const more = groups.size > 0; const known = p.price !== "";
      return html`<article class="lr-mi"${p.soldOut ? raw(" data-gone") : ""}><div class="lr-mi-top"><div class="lr-mi-copy"><h3 class="lr-title">${p.name}</h3>${p.text && html`<p class="lr-sub">${p.text}</p>`}<p class="lr-mi-price">${known && html`<strong>${cash(amount(p.price), cur)}</strong>`}${p.veg && html`<span class="lr-mi-mark" tone="mint">${icon("leaf", { label: "Vegetarian" })}</span>`}${p.spicy > 0 && html`<span class="lr-mi-mark" tone="bad" role="img" aria-label="Heat ${p.spicy} of 3">${Array.from({ length: clamp(p.spicy, 1, 3) }, () => icon("flame"))}</span>`}</p></div>
        <div class="lr-mi-art">${media(p.image, "", { seed: p.name, kind: "bowl", ar: "1/1" })}${p.soldOut ? html`<span class="lr-chip" tone="ink" fill="solid"><span>All gone</span></span>` : known && ibtn(more && s.open ? "chevron-up" : "plus", more ? `${s.open ? "Close" : "Choose"} options for ${p.name}` : `Add ${p.name}`, { act: more ? "open" : "add", tone: "ink", variant: "solid", cls: "lr-mi-plus" })}</div></div>
        ${more && s.open && html`<div class="lr-mi-opts">${[...groups].map(([g, os]) => html`<div class="lr-pd-opt"><p class="lr-label">${g}</p>${truthy(os[0].many) ? html`<div class="lr-cluster lr-cm-opts" role="group" aria-label="${g}">${os.map((o) => html`<button type="button" class="lr-chip" data-act="some" data-v="${o.label}" aria-pressed="${String(s.some.has(o.label))}"><span>${o.label}${amount(o.price) ? ` +${cash(amount(o.price), cur, "trim")}` : ""}</span></button>`)}</div>` : choose(`one:${g}`, g, os.map((o) => ({ v: o.label, label: `${o.label}${amount(o.price) ? ` +${cash(amount(o.price), cur, "trim")}` : ""}` })), s.one[g])}</div>`)}<div class="lr-pd-buy">${qty(s.n, p.name)}${btn({ label: html`Add <span class="lr-pd-sum">${fig(round(each * s.n, cur), cur)}</span>`, tone: "accent", size: "lg", act: "add" })}</div></div>`}</article>`;
    },
    on: {
      "click [data-act=open]": (e, t, c) => { c.state.open = !c.state.open; height(c.$(".lr-mi"), () => c.refresh()); },
      "click [data-act=some]": (e, t, c) => { const v = t.dataset.v; const x = c.state.some; x.has(v) ? x.delete(v) : x.add(v); c.refresh(); },
      "click [data-act=more]": (e, t, c) => { c.state.n++; c.refresh(); }, "click [data-act=less]": (e, t, c) => { c.state.n--; c.refresh(); },
      "click [data-act=add]": (e, t, c) => { const s = c.state; const p = c.p; const note = s.picked.map((o) => o.label).join(", "); const item = { id: `${p.name}/${note}`, name: p.name, price: s.each, note, art: p.name, food: true, tone: "sun", image: p.image }; if (!c.emit("add", { ...item, qty: s.n })) return; basket(p.cart).put(item, s.n); fly(c.$(".lr-mi-art"), p.cart, p.name); const was = s.open; Object.assign(s, { open: false, n: 1 }); height(c.$(".lr-mi"), () => c.refresh()); if (was) c.$("[data-act=open]")?.focus({ preventScroll: true }); },
    },
    setup: (c) => live(c, new Proxy({}, { get: (_, k) => String(k).startsWith("one:") ? (v) => { c.state.one[k.slice(4)] = v; c.refresh(); } : undefined })), update: ticked,
  });
};
