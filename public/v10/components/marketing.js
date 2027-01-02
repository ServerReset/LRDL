/* Marketing: posters, tapes, stickers, grids, proof, launches and long reads. */
import { define, html, raw, esc, oneOf, list, rows, attrs, uid } from "../core/element.js";
import { btn, ibtn, chip, avatar, empty, media, icon, art } from "../kit/parts.js";
import { say, link, letters, ruler, fitLines, graphemes, burst, pave, belt, pauseBtn, rotate, flap, turn, wordmark, portrait } from "../kit/marketing.js";
import { ring, spark } from "../kit/chart.js";
import { animate, stagger, flip, height, onSize, every, confetti, still, unit } from "../core/motion.js";
import { drag, roving, announce, keyLabel, clamp, rtl } from "../core/input.js";
import { date, num, toDate, initials, TONES } from "../core/format.js";
import { feel } from "../core/feel.js";
import { glass } from "../core/glass.js";
import { store } from "../core/store.js";

const mod = (n, m) => ((n % m) + m) % m;
const no = (i) => String(i + 1).padStart(2, "0");
/* stickers hold a few words: the rest is kept for screen readers */
const trim = (t, n) => { const g = graphemes(t); return g.length > n ? `${g.slice(0, n).join("").trim()}…` : t; };
const whole = (t, cut) => cut !== t && html`<span class="lr-sr">${t}</span>`;
const plain = (t) => t.replace(/[*;]/g, " ");

/* how a line is spoken: *thin*, SHOUTED, or heavy */
const CAP = { sm: 52, md: 96, lg: 148, xl: 230, full: 460 };
const VOICE = { thin: 1, serif: 1, shout: .62 };
const voiceOf = (t, v) => (v === "tilt" ? "serif" : v !== "lines" ? "shout" : /^\*.*\*$/.test(t) ? "thin" : t === t.toUpperCase() && /\p{Lu}{2}/u.test(t) ? "shout" : "serif");
function fitKinetic(c) {
  const { el, p, state: s } = c; const w = s.w || el.clientWidth; if (!w) return;
  const free = p.variant === "lines"; const avail = Math.max(60, free ? w * .985 : w * .88 - 12); const cap = ((p.variant === "stack" ? 1.7 : 1) * CAP[p.size] * parseFloat(getComputedStyle(el).fontSize)) / 16; const rules = {};
  const lay = (voice, text) => { const q = (rules[voice] ||= ruler(el, `lr-kin-type lr-kin-${voice}`)); return { voice, ...fitLines(text, { width: q, avail: avail * (voice === "thin" ? .93 : 1), cap: cap * VOICE[voice], min: 24 * unit(), hold: free ? 40 * unit() * VOICE[voice] : cap * VOICE[voice] }) }; };
  const lines = (free ? p.text.split(";").map((t) => t.trim()).filter(Boolean) : [p.text]).map((t) => lay(voiceOf(t, p.variant), t.replace(/^\*|\*$/g, ""))); const turns = free ? p.items.map((t) => lay("thin", t)) : [];
  const base = Math.min(cap, ...[...lines, ...turns].map((l) => l.size / VOICE[l.voice])); Object.values(rules).forEach((q) => q.done());
  for (const l of [...lines, ...turns]) l.size = base * VOICE[l.voice];
  s.lines = lines; s.turns = turns; c.refresh();
}

const UNITS = [["days", 864e5], ["hours", 36e5], ["minutes", 6e4], ["seconds", 1e3]];
const split = (ms) => { let s = Math.ceil(ms / 1000) * 1000; return UNITS.map(([, u]) => { const n = Math.floor(s / u); s -= n * u; return String(n).padStart(2, "0"); }); };
function ics(title, at) {
  const z = (d) => d.toISOString().replace(/[-:]|\.\d+/g, ""); const body = ["BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//LRDL//EN", "BEGIN:VEVENT", `UID:${uid("ev")}-${+at}`, `DTSTAMP:${z(new Date())}`, `DTSTART:${z(at)}`, `DTEND:${z(new Date(+at + 36e5))}`, `SUMMARY:${title.replace(/[,;\\]/g, "\\$&")}`, "END:VEVENT", "END:VCALENDAR"].join("\r\n");
  const a = Object.assign(document.createElement("a"), { href: URL.createObjectURL(new Blob([body], { type: "text/calendar" })), download: "event.ics" }); a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}

/* what a bento cell can show above its words: show="art:sea", "num:99.9%", "ring:72"… */
const SHOW = {
  art: (v, i) => html`<div class="lr-bento-art">${media(/[./]/.test(v) ? v : "", "", { kind: v, seed: i.title, tone: i.tone })}</div>`,
  num: (v) => html`<p class="lr-num lr-bento-num" style="--len:${graphemes(v).length}">${v}</p>`,
  ring: (v, i) => ring(v, { size: 148, width: 20, body: html`<b class="lr-num">${Math.round(v)}%</b>`, label: i.title }),
  line: (v) => spark(v.split(",").map(Number), { h: 92 }),
  bars: (v) => { const n = v.split(",").map(Number); const hi = Math.max(...n, 1); return html`<div class="lr-bento-bars" aria-hidden="true">${n.map((x) => html`<i style="--v:${Math.round((x / hi) * 100)}"></i>`)}</div>`; },
  people: (v) => html`<lr-avatars size="lg" items="${v.split(",").join(";")}"></lr-avatars>`,
  keys: (v) => html`<div class="lr-bento-keys">${keyLabel(v).map((k) => html`<kbd>${k}</kbd>`)}</div>`,
};
const SPAN = { sm: [1, 1], wide: [2, 1], tall: [1, 2], lg: [2, 2] };
const cell = (i, cls, body) => { const tag = raw(i.href ? "a" : "article"); return html`<${tag}${attrs({ class: `lr-surface ${cls}${i.href ? " lr-press" : ""}`, href: i.href, tone: i.tone, fill: i.tone && "solid" })}>${body}</${tag}>`; };
const by = (i, size) => i.name && html`<footer class="lr-by">${avatar(i.name, { src: i.src, size, deco: true })}<span><cite class="lr-label">${i.name}</cite>${i.role && html`<span class="lr-sub">${i.role}</span>`}</span></footer>`;
const KIND = { new: ["New", "mint"], better: ["Better", "sky"], fixed: ["Fixed", "sun"], gone: ["Gone", "pink"] };
const CHIPS = [[64, 66, 15], [92, 112, 18], [58, 138, 12], [112, 62, 12], [138, 122, 15], [104, 156, 12]];
const biscuit = (n, bitten) => html`<svg class="lr-biscuit" viewBox="0 0 200 200" aria-hidden="true"><path d="${bitten ? "M100 14a86 86 0 1 0 86 86a24 24 0 0 1-27-25a25 25 0 0 1-31-28a25 25 0 0 1-28-33Z" : "M100 14a86 86 0 1 0 0 172a86 86 0 1 0 0-172Z"}"/>${CHIPS.slice(0, n).map(([x, y, r]) => html`<circle cx="${x}" cy="${y}" r="${r}"/>`)}</svg>`;

/* anything on a belt shares one pause switch */
const PAUSE = { "click [data-act=motion]": (e, t, c) => { c.state.paused = c.el.toggleAttribute("data-paused"); c.state.belt?.pause(c.state.paused); c.refresh(); } };
const roll = (c, sel, speed) => { c.state.belt = belt(c.$(sel), speed); c.cleanup(c.state.belt.stop); };

export default () => {
  /* ── posters, tapes and stickers ───────────────────────────────────── */
  define("kinetic", {
    props: { text: "Say it loud", items: list(), variant: oneOf("lines", "tilt", "stack", "stamp"), size: oneOf("lg", "sm", "md", "xl", "full"), tone: "", level: 0 },
    render: (c) => {
      const { p, state: s } = c; const tag = raw(p.level ? `h${clamp(p.level, 1, 6)}` : "p"); const at = s.at || 0;
      const type = (l, more = "") => html`<span class="lr-kin-type lr-kin-${l.voice}" style="--fs:${l.size.toFixed(1)}px"${raw(more)}>${l.lines.map((r) => html`<span class="lr-kin-row" data-text="${r}">${letters(r)}</span>`)}</span>`;
      return html`<${tag} class="lr-kin" data-variant="${p.variant}"><span class="lr-sr">${plain(p.text)}</span><span class="lr-kin-body" aria-hidden="true">${s.lines?.map((l) => type(l))}</span>${s.turns?.length ? html`<button type="button" class="lr-kin-swap" data-act="next" aria-label="${p.items[at]}">${s.turns.map((l, i) => type(l, i === at ? ' aria-hidden="true" data-on' : ' aria-hidden="true"'))}</button>` : ""}</${tag}>`;
    },
    on: {
      "click [data-act=next]": (e, t, c) => { c.el.dataset.paused = ""; c.state.next(); },
      "click .lr-kin-body": (e, t, c) => {
        feel("heavy"); c.emit("pop"); if (c.p.variant === "stamp") { animate(t, [{ transform: "scale(1.5) rotate(4deg)", opacity: 0 }, { transform: "none", opacity: 1 }], { bounce: .3, ms: 380 }); return; }
        const all = c.$$(".lr-kin-body .lr-letter"); const at = Math.max(0, all.indexOf(e.target.closest(".lr-letter"))); all.forEach((l, i) => animate(l, [{ transform: "none" }, { transform: "translateY(-.2em) rotate(-5deg)" }, { transform: "translateY(.04em)" }, { transform: "none" }], { ms: 520, delay: Math.min(14, Math.abs(i - at)) * 28 }));
      },
    },
    setup: (c) => {
      c.on(document.fonts, "loadingdone", () => fitKinetic(c)); c.cleanup(onSize(c.el, (w) => { if (Math.abs(w - (c.state.w || 0)) > .5) { c.state.w = w; fitKinetic(c); } })); fitKinetic(c);
      c.state.next = () => {
        const n = c.p.items.length; if (n < 2) return; const all = c.$$(".lr-kin-swap > *"); const was = all[c.state.at || 0]; c.state.at = mod((c.state.at || 0) + 1, n); c.refresh(); const ls = was.querySelectorAll(".lr-letter"); was.dataset.out = "";
        const out = stagger(ls, [{ transform: "none", opacity: 1 }, { transform: "translateY(-.5em) rotate(-8deg)", opacity: 0 }], { step: 16, ms: 300, bounce: 0, fill: "both" }); Promise.all(out.map((a) => a.finished)).catch(() => {}).then(() => { delete was.dataset.out; out.forEach((a) => a.cancel()); });
        stagger(all[c.state.at].querySelectorAll(".lr-letter"), [{ transform: "translateY(.6em) rotate(8deg)", opacity: 0 }, { transform: "none", opacity: 1 }], { step: 18, ms: 560, bounce: .35 }); c.emit("change", { index: c.state.at, word: c.p.items[c.state.at] });
      };
      c.cleanup(rotate(c.el, 2600, () => c.state.next()));
      /* heavy letters thin out and lift around the pointer */
      let spots = null;
      c.on(c.el, "pointermove", (e) => { if (still() || e.pointerType === "touch") return; spots ||= c.$$(".lr-kin-body .lr-letter").map((l) => { const r = l.getBoundingClientRect(); return { l, x: r.left + r.width / 2 + scrollX, y: r.top + r.height / 2 + scrollY, r: Math.max(70, r.height * 1.15) }; }); for (const q of spots) q.l.style.setProperty("--k", Math.max(0, 1 - Math.hypot(e.pageX - q.x, e.pageY - q.y) / q.r).toFixed(2)); });
      c.on(c.el, "pointerleave", () => { spots?.forEach(({ l }) => l.style.removeProperty("--k")); spots = null; });
    },
    update: (c, ch) => { if (ch.size) { c.state.at = 0; fitKinetic(c); } },
  });

  define("burst", {
    inline: true,
    props: { text: "New", ring: "", shape: oneOf("star", "seal", "round"), tone: "sun", size: oneOf("md", "sm", "lg"), href: "" },
    render: (c) => {
      const p = c.p; const tag = p.href ? "a" : c.el.hasAttribute("do") ? "button" : "span"; const text = trim(p.text, 40); const words = text.replace(/\*/g, "").split(/\s+/).filter(Boolean); const id = c.id("ring");
      /* type size in % of the burst: bounded by the longest word and by the total area */
      const f = Math.min(26, 104 / clamp(Math.max(...words.map((w) => w.length)), 1, 14), 60 / Math.sqrt(words.join(" ").length || 1)) * (p.ring ? .8 : 1); const size = clamp(1230 / f, { sm: 84, md: 128, lg: 200 }[p.size], 320) / 16;
      const d = p.shape === "round" ? "M100 8a92 92 0 1 1 0 184a92 92 0 1 1 0-184Z" : burst(p.shape, p.shape === "seal" ? 14 : 18, .83); const t = raw(tag);
      return html`<${t}${attrs({ class: "lr-burst", href: p.href, type: tag === "button" && tag, tone: p.tone, style: `--size:${size.toFixed(2)}rem;--f:${f.toFixed(1)}` })}><svg viewBox="0 0 206 206" aria-hidden="true"><g transform="translate(6 6)"><path data-shade d="${d}"/></g><path data-face d="${d}"/>${p.ring && html`<g><path id="${id}" d="M100 30a70 70 0 1 1 0 140a70 70 0 1 1 0-140" fill="none"/><text><textPath href="#${id}" textLength="428" lengthAdjust="spacing">${p.ring}</textPath></text></g>`}</svg><b>${say(text)}</b>${whole(p.text, text)}${p.ring && html`<span class="lr-sr">${p.ring}</span>`}</${t}>`;
    },
    on: { click: (e, t, c) => { const b = c.$(".lr-burst"); animate(b, [{ transform: "scale(.82) rotate(-12deg)" }, { transform: "none" }], { bounce: .6, ms: 700 }); if (b.localName === "span") feel("tap"); c.emit("pop"); } },
  });

  /* sits on the edge of whatever card it is in, peels off when dragged */
  define("sticker", {
    props: { label: "", icon: "", tone: "sun", at: oneOf("top-right", "top", "top-left", "right", "left", "bottom-right", "bottom", "bottom-left"), stay: false },
    render: (c) => html`<div class="lr-sticker"${attrs({ tone: c.p.tone, "data-bare": c.has(), role: c.p.stay && "button", tabindex: c.p.stay && "0", "aria-label": c.p.stay && `${c.p.label || c.text() || "Sticker"}, move with arrow keys` })}>${c.slot("") || html`${c.p.icon && icon(c.p.icon)}<span>${trim(c.p.label || "New", 26)}</span>${whole(c.p.label, trim(c.p.label, 26))}`}</div>`,
    setup: (c) => {
      let box = null; let unbox = () => {}; const s = c.$(".lr-sticker"); const st = c.el.style; let x = 0; let y = 0;
      /* a card may adopt us after we start, so the host is looked up each time */
      const settle = () => { const now = c.el.parentElement?.closest(".lr-surface,.lr-block") || c.el.parentElement; if (!now || now === box) return; unbox(); box = now; box.classList.add("lr-sticker-host"); const off = onSize(box, () => c.state.place()); unbox = () => { off(); box.classList.remove("lr-sticker-host"); }; };
      const put = () => { st.setProperty("--dx", `${x}px`); st.setProperty("--dy", `${y}px`); };
      c.state.place = () => {
        settle(); if (!box) return; const { at } = c.p; const edge = at.split("-")[0]; const side = edge === "left" || edge === "right"; const u = unit(); const b = box.getBoundingClientRect(); const pad = parseFloat(getComputedStyle(box).paddingLeft) - (parseFloat(box.style.getPropertyValue("--keep-left")) || 0); if (!s.offsetWidth) return;
        st.setProperty("--len", `${b.height * .5}px`); const w = s.offsetWidth; const h = s.offsetHeight; st.setProperty("--lean", side ? 0 : Math.min(1, (115 * u) / w).toFixed(2)); const room = Math.max(0, Math.min(b.left, document.documentElement.clientWidth - b.right) - 8 * u);
        const ox = side ? Math.min(w - Math.min(pad * .7, w * .5), room) : at.includes("-") ? Math.min(w * .2, 20 * u, room) : 0; const oy = side ? 0 : Math.max(h * .4, h - Math.max(pad - 8 * u, h * .5));
        st.setProperty("--ox", `${ox}px`); st.setProperty("--oy", `${oy}px`); s.dataset.at = at;
        /* whatever still hangs inside gets its own room, so text is never covered */
        const over = side ? w - ox - pad : h - oy - pad; const art = edge === "top" && box.firstElementChild?.matches(".lr-bleed"); box.style.setProperty(`--keep-${edge}`, over > 0 && !art ? `${Math.round(over + 6 * u)}px` : "0px");
      };
      c.state.place(); queueMicrotask(c.state.place); c.cleanup(() => unbox()); c.cleanup(onSize(s, c.state.place));
      const inside = () => { const r = s.getBoundingClientRect(); x += Math.max(0, 4 - r.left) - Math.max(0, r.right - document.documentElement.clientWidth + 4); put(); }; let x0 = 0; let y0 = 0;
      c.cleanup(drag(s, {
        start: () => { x0 = x; y0 = y; },
        move: ({ dx, dy }) => { if (!s.hasAttribute("data-peel")) { s.setAttribute("data-peel", ""); feel("open"); } x = x0 + dx; y = y0 + dy; put(); inside(); },
        end: () => { s.removeAttribute("data-peel"); feel("drop"); if (c.p.stay) { c.emit("change", { x, y }); return; } const from = `translate(${x}px,${y}px)`; x = y = 0; put(); animate(s, [{ transform: from }, { transform: "none" }], { bounce: .5, ms: 720 }); },
      }, { threshold: 4 }));
      c.on(s, "click", () => animate(s, "wiggle", { ms: 420 }));
      c.on(s, "keydown", (e) => { const d = { ArrowLeft: [-8, 0], ArrowRight: [8, 0], ArrowUp: [0, -8], ArrowDown: [0, 8] }[e.key]; if (!c.p.stay || (!d && e.key !== "Escape")) return; e.preventDefault(); e.stopPropagation(); if (d) { x += d[0]; y += d[1]; } else x = y = 0; put(); inside(); feel("tick"); c.emit("change", { x, y }); });
    },
    update: (c) => c.state.place(),
  });

  define("marquee", {
    props: { items: list("label", "href"), tone: "sun", size: oneOf("lg", "sm"), slant: false, bleed: false, speed: 60 },
    render: (c) => {
      const one = (i) => (i.href ? html`<a class="lr-mq-item" href="${i.href}">${i.label}</a>` : html`<span class="lr-mq-item">${i.label}</span>`); const its = c.p.items.length || c.has() ? c.p.items : [{ label: "Nothing to announce" }, { label: "Yet" }];
      return html`<div class="lr-mq" tone="${c.p.tone}"><div data-belt><div data-group>${its.map(one)}${its.length % 2 ? html`<span class="lr-mq-echo" aria-hidden="true">${its.map((i) => one({ label: i.label }))}</span>` : ""}${c.slot("", "lr-mq-slot")}</div></div>${pauseBtn(c.state.paused)}</div>`;
    },
    on: PAUSE,
    setup: (c) => {
      roll(c, ".lr-mq", () => c.p.speed); const st = c.el.style;
      c.cleanup(onSize(document.documentElement, () => { st.marginInlineStart = st.width = ""; if (!c.p.bleed) return; const r = c.el.getBoundingClientRect(); const vw = document.documentElement.clientWidth; st.marginInlineStart = `${-(rtl(c.el) ? vw - r.right : r.left)}px`; st.width = `${vw}px`; }));
    },
    update: (c, ch) => { if (ch.has("items")) c.state.belt.refill(); else c.state.belt.measure(); },
  });

  /* ── grids that always close ───────────────────────────────────────── */
  define("bento", {
    props: { items: list("title", "text", "icon", "tone", "size", "show", "href") },
    render: (c) => (c.p.items.length ? html`<div class="lr-pave">${c.p.items.map((i) => { const [kind, v = ""] = i.show.split(/:(.*)/s); return cell(i, "lr-bento-cell", html`${SHOW[kind] ? html`<div class="lr-bento-show" data-kind="${kind}">${SHOW[kind](v, i)}</div>` : i.icon && icon(i.icon)}<div class="lr-bento-text"><h3 class="lr-title">${say(i.title)}</h3>${i.text && html`<p>${i.text}</p>`}</div>`); })}</div>` : empty({ icon: "layout-grid", title: "An empty bento box", text: "Add items and they pack themselves." })),
    setup: (c) => pave(c, ".lr-pave > *", (cols) => c.p.items.map((i, n) => { const s = SPAN[i.size] || (/^(art|line|bars)/.test(i.show) ? SPAN[n ? "wide" : "lg"] : SPAN.sm); return cols === 2 && s[0] * s[1] === 4 ? [2, 1] : s; })) && undefined,
    update: (c) => c.state.pave(),
  });
  define("features", {
    props: { items: list("title", "text", "tone", "href"), variant: oneOf("grid", "trail", "numbers"), tone: "" },
    render: (c) => {
      const { items, variant } = c.p; if (!items.length) return empty({ icon: "sparkles", title: "No features", text: "Which is, arguably, a feature." });
      if (variant === "grid") return html`<div class="lr-pave">${items.map((i, n) => cell({ ...i, tone: i.tone || ["sky", "mint", "sun"][n % 3] }, "lr-feat-cell", html`<i class="lr-feat-no">${no(n)}</i><h3 class="lr-title">${say(i.title)}</h3><p>${i.text}</p>`))}</div>`;
      if (variant === "trail") return html`<ol class="lr-trail" role="list">${items.map((i, n) => html`<li><i class="lr-trail-no" aria-hidden="true">${no(n)}</i><div><h3 class="lr-title" size="lg">${i.href ? html`<a href="${i.href}">${say(i.title)}</a>` : say(i.title)}</h3><p>${i.text}</p></div></li>`)}</ol>`;
      return html`<dl class="lr-numbers">${items.map((i) => html`<div style="--len:${graphemes(i.title).length}"><dt class="lr-num">${i.title}</dt><dd>${i.text}</dd></div>`)}</dl>`;
    },
    setup: (c) => pave(c, ".lr-pave > *", (cols, n) => Array.from({ length: n }, () => [1, 1]), { max: 3 }) && undefined,
    update: (c) => c.state.pave(),
  });

  /* ── proof ─────────────────────────────────────────────────────────── */
  define("logos", {
    props: { items: list("name", "href"), moving: false },
    render: (c) => { const its = c.p.items.map((i, n) => (i.href ? html`<a class="lr-logo" href="${i.href}">${wordmark(i.name, n)}</a>` : html`<span class="lr-logo">${wordmark(i.name, n)}</span>`)); return !its.length ? html`<p class="lr-sub">No logos yet. Somebody has to go first.</p>` : c.p.moving ? html`<div class="lr-logos-belt"><div data-belt><div data-group>${its}</div></div>${pauseBtn(c.state.paused)}</div>` : html`<div class="lr-logos">${its}</div>`; },
    on: PAUSE,
    setup: (c) => { if (c.$(".lr-logos-belt")) roll(c, ".lr-logos-belt", () => 36); },
    update: (c, ch) => { if (ch.has("items")) c.state.belt?.refill(); },
  });
  define("quote", { props: { text: "", name: "", from: "", src: "", tone: "" }, render: (c) => html`<blockquote${attrs({ class: `lr-mk-quote${c.p.tone ? " lr-block" : ""}`, tone: c.p.tone, fill: c.p.tone && "solid" })}><p class="lr-display">${say(c.p.text || c.text() || "Nobody has said anything quotable *yet.*")}</p>${by({ ...c.p, role: c.p.from })}</blockquote>` });
  define("testimonials", {
    props: { items: list("text", "name", "role", "tone", "src"), variant: oneOf("wall", "spotlight"), show: 9 },
    render: (c) => {
      const { p, state: s } = c; const n = p.items.length; const at = s.at || 0; if (!n) return empty({ icon: "quote", title: "No kind words yet", text: "Ship something. Wait a day." });
      if (p.variant === "wall") { const all = s.all || n <= p.show; return html`<div class="lr-wall">${p.items.slice(0, all ? n : p.show).map((i) => html`<blockquote class="lr-surface"${attrs({ tone: i.tone, fill: i.tone && "solid" })}><p>${say(i.text)}</p>${by(i, "sm")}</blockquote>`)}</div>${!all && html`<div class="lr-more">${btn({ label: `Show all ${n}`, act: "all" })}</div>`}`; }
      return html`<div class="lr-spot"><div class="lr-spot-stage">${p.items.map((i, k) => html`<blockquote${attrs({ id: c.id(`p${k}`), role: "tabpanel", "aria-labelledby": c.id(`t${k}`), "data-on": k === at })}><p class="lr-display">${say(i.text)}</p><footer><cite class="lr-label">${i.name}</cite> <span class="lr-sub">${i.role}</span></footer></blockquote>`)}</div>${n > 1 && html`<div class="lr-spot-nav"><div class="lr-spot-tabs" role="tablist" aria-label="People">${p.items.map((i, k) => html`<button role="tab" class="lr-spot-tab"${attrs({ type: "button", id: c.id(`t${k}`), "data-i": String(k), "aria-label": `${initials(i.name || "?")}, ${i.name || `quote ${k + 1}`}`, "aria-selected": String(k === at), "aria-controls": c.id(`p${k}`) })}>${avatar(i.name, { src: i.src, tone: i.tone, deco: true })}</button>`)}</div>${pauseBtn(s.paused)}</div>`}</div>`;
    },
    on: { ...PAUSE, "click [data-act=all]": (e, t, c) => { c.state.all = true; c.refresh(); stagger(c.$$(".lr-wall > *").slice(c.p.show)); }, "click [role=tab]": (e, t, c) => c.state.go(+t.dataset.i) },
    setup: (c) => {
      const tabs = c.$("[role=tablist]"); if (!tabs) return;
      const go = c.state.go = (i) => { c.state.at = mod(i, c.p.items.length); c.refresh(); keys.sync(c.$("[aria-selected=true]")); spin.reset(); animate(c.$(".lr-spot-stage > [data-on]"), "rise", { ms: 520 }); c.emit("change", { index: c.state.at }); };
      const keys = roving(tabs, "[role=tab]", { axis: "x", current: "[aria-selected=true]", onMove: (el) => go(+el.dataset.i) }); const spin = rotate(c.el, 6000, () => go((c.state.at || 0) + 1)); c.cleanup(keys); c.cleanup(spin);
    },
  });

  /* ── launches ──────────────────────────────────────────────────────── */
  define("cta", {
    props: { title: "Ready *when you are.*", text: "", action: "Get started", href: "", more: "", moreHref: "#", tone: "rust", art: "", image: "", strip: false },
    render: (c) => { const p = c.p; const pic = (p.art || p.image) && !p.strip; return html`<section class="lr-block lr-cta" tone="${p.tone}" fill="solid"${attrs({ "data-strip": p.strip, "data-pic": pic })}><div class="lr-cta-copy"><h2 class="lr-display">${say(p.title)}</h2>${p.text && html`<p>${p.text}</p>`}<div class="lr-cluster">${btn({ label: p.action, href: p.href, tone: "ink", size: p.strip ? "md" : "lg", act: "action" })}${p.more && btn({ label: p.more, href: p.moreHref, variant: "link", size: "lg" })}</div></div>${pic && html`<div class="lr-cta-art">${media(p.image, "", { kind: p.art, seed: p.title, tone: TONES[(TONES.indexOf(p.tone) + 2) % 7] })}</div>`}${c.slot("", "lr-cta-slot")}</section>`; },
    on: { "click [data-act=action]": (e, t, c) => c.emit("action") },
  });
  define("countdown", {
    props: { to: "", title: "", done: "It is *time.*", tone: "ink" },
    render: (c) => {
      const { p, state: s } = c; const at = s.at = p.to && !Number.isNaN(+toDate(p.to)) ? toDate(p.to) : new Date(new Date().getFullYear() + 1, 0, 1); const title = p.title || (p.to ? "Any day now" : `Until ${at.getFullYear()}`); const left = at - Date.now(); s.title = plain(title);
      if (s.over = left <= 0) return html`<div class="lr-mk-count"><p class="lr-display">${say(p.done)}</p><p class="lr-sub">${s.title}, ${date(at, { dateStyle: "long" })}</p></div>`;
      const v = split(left);
      return html`<div class="lr-mk-count"><h3 class="lr-title" size="lg">${say(title)}</h3><div class="lr-count-units" tone="${p.tone}" aria-hidden="true" style="--n:${v.join("").length}">${UNITS.map(([u], i) => html`<div style="--d:${v[i].length}"><span class="lr-num">${[...v[i]].map(flap)}</span><span class="lr-sub">${u}</span></div>`)}</div><p class="lr-sr" role="timer">${UNITS.slice(0, 3).map(([u], i) => `${+v[i]} ${u}`).join(", ")} left</p>${btn({ label: date(at, { weekday: "long", day: "numeric", month: "long" }), icon: "calendar-plus", variant: "ghost", size: "sm", act: "remind", aria: `Add to calendar: ${date(at, { dateStyle: "full", timeStyle: "short" })}` })}</div>`;
    },
    on: { "click [data-act=remind]": (e, t, c) => { ics(c.state.title, c.state.at); c.emit("remind"); } },
    setup: (c) => every(250, () => {
      if (c.state.over) return; const left = c.state.at - Date.now();
      if (left <= 0) { c.refresh(); animate(c.$(".lr-display"), "pop", { bounce: .5, ms: 640 }); feel("success"); confetti(c.el); announce(plain(c.p.done)); c.emit("done"); return; }
      const v = split(left).join(""); const f = c.$$(".lr-flap"); if (v.length !== f.length) c.refresh(); else f.forEach((x, i) => turn(x, v[i]));
    }),
  });
  define("changelog", {
    props: { items: rows(), show: 3 },
    render: (c) => {
      const { p, state: s } = c; const all = p.items.map(([ver = "", when = "", title = "", ...ch]) => ({ ver, when, title, ch: ch.map((t) => { const m = t.match(/^(\w+):\s*(.*)$/s); return m && KIND[m[1]] ? { k: m[1], t: m[2] } : { k: "", t }; }) })); if (!all.length) return empty({ icon: "package", title: "Nothing released", text: "It worked on the first try, presumably." });
      const kinds = Object.keys(KIND).filter((k) => all.some((r) => r.ch.some((x) => x.k === k))); const hit = s.k ? all.map((r) => ({ ...r, ch: r.ch.filter((x) => x.k === s.k) })).filter((r) => r.ch.length) : all; const open = s.all || hit.length <= p.show;
      return html`${kinds.length > 1 && html`<div class="lr-cluster lr-mk-log-filter" role="group" aria-label="Show">${["", ...kinds].map((k) => chip(k ? KIND[k][0] : "All", { button: true, pressed: (s.k || "") === k, act: "kind", i: k || "all" }))}</div>`}<ol class="lr-mk-log" role="list">${hit.slice(0, open ? hit.length : p.show).map((r) => html`<li data-key="${r.ver}"><div class="lr-mk-log-ver"><span class="lr-num">${r.ver}</span>${r.when && html`<time class="lr-sub">${Number.isNaN(+toDate(r.when)) ? r.when : date(r.when)}</time>`}</div><div class="lr-mk-log-body">${r.title && html`<h3 class="lr-title" size="lg">${say(r.title)}</h3>`}<ul role="list">${r.ch.map((x) => html`<li>${x.k && chip(KIND[x.k][0], { tone: KIND[x.k][1], fill: "solid" })}<span>${x.t}</span></li>`)}</ul></div></li>`)}</ol>${!open && html`<div class="lr-more">${btn({ label: `${hit.length - p.show} older`, trail: "chevron-down", act: "all" })}</div>`}`;
    },
    on: { "click [data-act=kind]": (e, t, c) => { c.state.k = t.dataset.i === "all" ? "" : t.dataset.i; c.refresh(); stagger(c.$$(".lr-mk-log > li"), "rise", { ms: 320 }); }, "click [data-act=all]": (e, t, c) => { c.state.all = true; c.refresh(); stagger(c.$$(".lr-mk-log > li").slice(c.p.show)); } },
  });
  define("roadmap", {
    props: { items: list("title", "lane", "votes", "text"), lanes: "Now|Next|Later", value: list() },
    render: (c) => {
      const { items, value } = c.p; const lanes = c.p.lanes.split("|").map((x) => x.trim()); const lane = (i) => { const k = lanes.findIndex((l) => l.toLowerCase() === String(i.lane).toLowerCase()); return k < 0 ? lanes.length - 1 : k; }; const count = (i) => (+i.votes || 0) + value.includes(i.title);
      return html`<div class="lr-road">${lanes.map((l, k) => { const its = items.filter((i) => lane(i) === k).sort((a, b) => count(b) - count(a)); return html`<section aria-label="${l}"><h3 class="lr-display">${k ? html`<em>${l}</em>` : l}</h3>${its.length ? html`<ul class="lr-rows" role="list">${its.map((i) => html`<li data-key="${i.title}"><div><p class="lr-title" size="sm">${i.title}</p>${i.text && html`<p class="lr-sub">${i.text}</p>`}</div>${btn({ icon: "arrow-up", label: num(count(i)), size: "sm", pressed: value.includes(i.title), tone: value.includes(i.title) && "accent", act: "vote", i: i.title, aria: `Vote for ${i.title}, ${num(count(i))} votes` })}</li>`)}</ul>` : html`<p class="lr-sub">Nothing here. Suspicious.</p>`}</section>`; })}</div>`;
    },
    on: { "click [data-act=vote]": (e, t, c) => { const k = t.dataset.i; const on = !c.p.value.includes(k); flip(c.$$(".lr-rows > li"), () => { c.set({ value: on ? [...c.p.value, k] : c.p.value.filter((x) => x !== k) }); c.refresh(); }); t.focus({ preventScroll: true }); animate(t.querySelector("span"), [{ transform: `translateY(${on ? 70 : -70}%)`, opacity: 0 }, { transform: "none", opacity: 1 }], { bounce: .4 }); c.emit("change", { value: c.p.value, item: k, on }); } },
  });
  /* an airmail letter that gets its postmark */
  define("newsletter", {
    props: { title: "One letter, *now and then.*", text: "", action: "", button: "Sign me up", tone: "sky", value: "" },
    render: (c) => {
      const { p, state: s } = c; const stamp = html`<div class="lr-stamp" aria-hidden="true"><i>${art(p.title, { tone: p.tone, ar: "4/5" })}</i><svg class="lr-postmark" viewBox="0 0 120 60">${raw('<circle cx="30" cy="30" r="25"/><circle cx="30" cy="30" r="17"/><path d="M58 14q8-6 16 0t16 0 16 0M58 25q8-6 16 0t16 0 16 0M58 36q8-6 16 0t16 0 16 0M58 47q8-6 16 0t16 0 16 0"/>')}</svg></div>`;
      const copy = s.sent ? html`<h3 class="lr-display" tabindex="-1">Posted. <em>Check your inbox.</em></h3><p>A confirmation is on its way to <strong>${p.value}</strong>.</p>${btn({ label: "Use another address", variant: "link", act: "again" })}` : html`<h3 class="lr-display">${say(p.title)}</h3>${p.text && html`<p>${p.text}</p>`}<form novalidate><label class="lr-sr" for="${c.id("in")}">Email</label><div class="lr-letter-row"><div class="lr-control" size="lg"${raw(s.error ? " data-invalid" : "")}><input${attrs({ id: c.id("in"), name: "email", type: "email", autocomplete: "email", placeholder: "you@example.com", value: p.value, "aria-describedby": c.id("msg"), "aria-invalid": s.error && "true" })}></div>${btn({ label: p.button, type: "submit", tone: "ink", size: "lg", loading: s.busy, disabled: s.busy })}</div><p class="lr-letter-msg" id="${c.id("msg")}" role="alert">${s.error}</p></form>`;
      return html`<section class="lr-block lr-mk-mail" tone="${p.tone}" fill="solid"${raw(s.sent ? " data-sent" : "")}>${stamp}<div class="lr-mail-copy">${copy}</div></section>`;
    },
    on: {
      "submit form": async (e, f, c) => {
        e.preventDefault(); const { state: s, p } = c; const input = f.elements.email; const v = input.value.trim(); const fail = (m) => { s.error = m; c.refresh(); feel("error"); animate(c.$(".lr-control"), "shake", { ms: 320 }); input.focus(); }; c.set({ value: v });
        if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v)) return fail(v ? "That does not look like an email address." : "An address would help.");
        if (!c.emit("subscribe", { email: v })) return;
        if (p.action) { s.busy = true; c.refresh(); const r = await fetch(p.action, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ email: v }) }).catch(() => null); s.busy = false; if (!r?.ok) return fail("The post office did not answer. Try again in a minute."); }
        s.sent = true; s.error = ""; height(c.$(".lr-mk-mail"), () => c.refresh()); feel("success"); animate(c.$(".lr-postmark"), [{ transform: "scale(1.9) rotate(4deg)", opacity: 0 }, { transform: "rotate(-14deg)", opacity: 1 }], { bounce: .3, ms: 420 }); c.$(".lr-display").focus({ preventScroll: true });
      },
      "input input": (e, t, c) => { if (c.state.error) { c.state.error = ""; c.refresh(); } },
      "click [data-act=again]": (e, t, c) => { c.state.sent = false; c.set({ value: "" }); c.refresh(); c.$("input").focus(); },
    },
  });
  define("footer", {
    props: { brand: "", links: rows(), social: list("icon", "href", "label"), legal: "", tone: "" },
    render: (c) => { const p = c.p; return html`<footer class="lr-foot"${attrs({ tone: p.tone, fill: p.tone && "solid" })}>${p.links.length > 0 && html`<nav class="lr-foot-nav" aria-label="Footer">${p.links.map(([name, ...ls]) => html`<div><p class="lr-title" size="sm">${name}</p><ul role="list">${ls.map(link).map((l) => html`<li><a href="${l.href}">${l.label}</a></li>`)}</ul></div>`)}</nav>`}${p.brand && html`<lr-kinetic size="full" text="${plain(p.brand)}"></lr-kinetic>`}<div class="lr-foot-end"><small>${p.legal || `© ${new Date().getFullYear()} ${p.brand}`}</small>${p.social.length > 0 && html`<div class="lr-cluster">${p.social.map((s) => btn({ icon: s.icon, aria: s.label || s.icon, href: s.href || "#", variant: "ghost" }))}</div>`}</div></footer>`; },
  });

  /* ── people and long reads ─────────────────────────────────────────── */
  define("team", {
    props: { items: list("name", "role", "bio", "tone", "src"), hiring: "", hiringHref: "#" },
    render: (c) => { const { p, state: s } = c; if (!p.items.length && !p.hiring) return empty({ icon: "users", title: "Just you, then", text: "Every team starts somewhere." }); return html`<ul class="lr-team" role="list">${p.items.map((m, i) => { const on = s.open === i; const tone = m.tone || TONES[(i * 2) % 7]; const pic = m.src ? media(m.src, "", { ar: "1/1" }) : portrait(m.name, tone); return html`<li tone="${tone}"><div class="lr-team-card"${raw(on ? " data-open" : "")}>${pic}${m.bio && html`<div class="lr-team-bio" id="${c.id(`b${i}`)}"${raw(on ? "" : " inert")}><p>${m.bio}</p></div><button type="button" class="lr-team-btn" data-i="${i}" aria-expanded="${String(on)}" aria-controls="${c.id(`b${i}`)}" aria-label="About ${m.name}">${icon(on ? "x" : "plus")}</button>`}</div><p class="lr-title">${m.name}</p><p class="lr-sub">${m.role}</p></li>`; })}${p.hiring && html`<li><a class="lr-team-card" data-you href="${p.hiringHref}" aria-label="${p.hiring}">${icon("plus")}</a><p class="lr-title"><em>You?</em></p><p class="lr-sub">${p.hiring}</p></li>`}</ul>`; },
    on: { "click .lr-team-btn": (e, t, c) => { const i = +t.dataset.i; c.state.open = c.state.open === i ? null : i; c.refresh(); }, keydown: (e, t, c) => { if (e.key === "Escape" && c.state.open != null) { c.state.open = null; c.refresh(); } } },
  });
  define("article", {
    props: { title: "", author: "", date: "", lead: "", art: "", image: "", caption: "" },
    render: (c) => { const p = c.p; const min = Math.max(1, Math.round(c.text().split(/\s+/).length / 220)); return html`<article class="lr-article">${p.title && html`<header><h2 class="lr-display">${say(p.title)}</h2>${p.lead && html`<p class="lr-article-lead">${p.lead}</p>`}<p class="lr-sub">${[p.author, p.date && date(p.date, { dateStyle: "long" }), `${min} min`].filter(Boolean).join(", ")}</p></header>`}${(p.art || p.image) && html`<figure>${media(p.image, "", { kind: p.art, seed: p.title, ar: "21/10" })}${p.caption && html`<figcaption>${p.caption}</figcaption>`}</figure>`}${c.slot("", "lr-prose") || html`<div class="lr-prose"><p>A blank page. The worst part is over once you type anything at all.</p></div>`}</article>`; },
    /* <small> inside a paragraph becomes a numbered sidenote */
    setup: (c) => c.$$(".lr-prose p small").forEach((n, i) => { const ref = Object.assign(document.createElement("button"), { type: "button", className: "lr-note-ref lr-hit", textContent: i + 1, ariaLabel: `Note ${i + 1}`, ariaExpanded: "false" }); n.id = c.id(`n${i}`); n.className = "lr-mk-note"; n.dataset.n = i + 1; n.setAttribute("role", "note"); ref.setAttribute("aria-controls", n.id); n.before(ref); c.on(ref, "click", () => { const on = n.toggleAttribute("data-open"); ref.ariaExpanded = String(on); animate(n, on ? "rise" : "bump", { ms: 300 }); }); }),
  });

  /* ── page furniture ────────────────────────────────────────────────── */
  define("cookies", {
    props: { title: "Cookies, *the boring kind.*", text: "We need one to keep you signed in. The rest is up to you.", items: list(), demo: false, value: "" },
    render: (c) => {
      const { p, state: s } = c; const kinds = p.items.length ? p.items : ["Statistics", "Adverts"]; const on = s.on ||= new Set(p.value.split(",").filter((x) => x && x !== "needed"));
      const card = !s.hide && html`<section class="lr-float lr-cookies" aria-label="Cookie choices"${raw(p.demo ? "" : ' popover="manual"')}>${biscuit(3 + Math.round((on.size / kinds.length) * 3), s.bite)}<div><h3 class="lr-title" size="lg">${say(p.title)}</h3><p>${p.text}</p><div class="lr-cluster" role="group" aria-label="Optional cookies">${kinds.map((k) => chip(k, { button: true, pressed: on.has(k), icon: on.has(k) ? "check" : "plus", act: "kind", i: k }))}</div><div class="lr-cookies-acts">${btn({ label: on.size ? "Save choice" : "Only needed", act: "save" })}${btn({ label: "Take them all", act: "all" })}</div></div></section>`;
      return p.demo ? html`<div class="lr-cookies-demo">${art("cookie jar", { kind: "shapes", ar: "auto" })}${card || btn({ icon: "cookie", label: "Cookie choices", act: "open" })}</div>` : card;
    },
    on: {
      "click [data-act=kind]": (e, t, c) => { const k = t.dataset.i; if (!c.state.on.delete(k)) c.state.on.add(k); c.refresh(); animate(c.$(".lr-biscuit"), "wiggle", { ms: 360 }); },
      "click [data-act=save]": (e, t, c) => c.state.decide(), "click [data-act=all]": (e, t, c) => { c.$$("[data-act=kind]").forEach((b) => c.state.on.add(b.dataset.i)); c.state.decide(); }, "click [data-act=open]": (e, t, c) => c.state.show(),
    },
    setup: (c) => {
      const KEY = "save:consent"; const s = c.state; const { demo } = c.p; let off = () => {}; const card = () => c.$(".lr-cookies");
      const rise = () => { if (!demo) card().showPopover(); off = glass(card()); animate(card(), [{ transform: "translateY(2.5rem) scale(.96)", opacity: 0 }, { transform: "none", opacity: 1 }], { bounce: .3, ms: 520 }); };
      s.show = () => { if (!s.hide) return; s.hide = s.bite = false; c.refresh(); rise(); card().querySelector(".lr-btn").focus({ preventScroll: true }); };
      s.decide = async () => {
        if (s.bite) return; s.bite = true; const value = [...s.on].join(",") || "needed"; c.set({ value }); c.refresh(); feel("success"); animate(c.$(".lr-biscuit"), "bump", { ms: 300 }); if (!demo) store.set(KEY, value); c.emit("change", { value: [...s.on] });
        if (!still()) await new Promise((r) => setTimeout(r, 420)); await animate(card(), [{ transform: "none", opacity: 1 }, { transform: "translateY(2rem) scale(.96)", opacity: 0 }], { bounce: 0, ms: 240, fill: "forwards" }).finished.catch(() => {});
        off(); s.hide = true; c.refresh(); if (demo) c.$("[data-act=open]")?.focus({ preventScroll: true });
      };
      if (!demo && store.has(KEY)) { s.on = new Set(store.get(KEY).split(",").filter((x) => x !== "needed")); s.hide = true; c.refresh(); } else rise();
      return () => off();
    },
    methods: { show: (c) => c.state.show() },
  });
  define("frame", {
    props: { device: oneOf("browser", "phone", "laptop"), url: "", src: "", art: "", switchable: false },
    render: (c) => {
      const p = c.p; const name = p.url || "Preview"; const body = p.src ? html`<iframe src="${p.src}" title="${name}" loading="lazy"></iframe>` : c.slot("", "lr-frame-page") || art(p.art || name, { kind: p.art, ar: "auto" });
      return html`<div class="lr-frame" data-device="${p.device}"><div class="lr-frame-body">${p.device === "browser" && html`<div class="lr-frame-bar"><i></i><i></i><i></i><span class="lr-ellip">${p.url || "localhost"}</span></div>`}<div class="lr-frame-screen"${raw(!p.src && c.has() ? ` tabindex="0" role="region" aria-label="${esc(name)}"` : "")}>${body}</div></div>${p.switchable && html`<div class="lr-cluster lr-frame-pick" role="group" aria-label="Device">${[["browser", "panel-top"], ["laptop", "laptop"], ["phone", "smartphone"]].map(([d, ic]) => ibtn(ic, d[0].toUpperCase() + d.slice(1), { act: "device", i: d, pressed: p.device === d }))}</div>`}</div>`;
    },
    on: { "click [data-act=device]": (e, t, c) => { const b = c.$(".lr-frame-body"); const a = b.getBoundingClientRect(); c.set({ device: t.dataset.i }); c.refresh(); const z = b.getBoundingClientRect(); animate(b, [{ transform: `scale(${a.width / z.width},${a.height / z.height})` }, { transform: "none" }], { bounce: .2, ms: 460 }); c.emit("change", { device: c.p.device }); } },
    setup: (c) => { if (c.p.src) c.cleanup(onSize(c.$(".lr-frame-screen"), (w, h) => { const v = c.p.device === "phone" ? 390 : 1280; c.$("iframe").style.cssText = `width:${v}px;height:${(h / w) * v}px;scale:${w / v}`; })); },
  });
};
