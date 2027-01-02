/* Social: messaging, feeds, people, calls, mail and talking to machines. */
import { define, html, raw, list, oneOf, attrs } from "../core/element.js";
import { btn, ibtn, chip, avatar, row, head, empty, icon, field, clock } from "../kit/parts.js";
import { model, acts, ofId, undo, when, dayGroup, rich, mention, pic, pop, choose, reactMark, reactName, parseReacts, toggleReact, reactPicker, burst, likeBtn, followBtn, composer, composing, syncComposer, fillComposer, portrait, viewer } from "../kit/social.js";
import { markdown, dedent } from "../kit/markdown.js";
import { animate, leave, flip, height, tween, loop, every, onSize, onSeen, onVisible, still, unit } from "../core/motion.js";
import { openModal, toast } from "../core/overlay.js";
import { glass } from "../core/glass.js";
import { feel } from "../core/feel.js";
import { drag, roving, clamp, copy, announce, rtl, match } from "../core/input.js";
import { num, compact, time } from "../core/format.js";
import { runAction } from "../core/actions.js";

const wait = (c, ms, fn) => { const t = setTimeout(() => c.el.isConnected && fn(), ms); c.cleanup(() => clearTimeout(t)); return t; };
const plural = (n, one, many = `${one}s`) => `${num(n)} ${n === 1 ? one : many}`;
const keyed = (c, id) => c.$(`[data-key="${CSS.escape(id)}"]`);
const secs = (s) => (s < 60 ? `${s < 10 ? (+s).toFixed(1) : Math.round(s)}s` : clock(s));
const aside = (s) => s.split(/\*([^*]+)\*/).map((x, i) => (i % 2 ? html`<em>${x}</em>` : x));
const tall = (c) => { if (c.p.height) c.el.style.blockSize = `${c.p.height / 16}rem`; };

export default () => {
  /* ── chat ───────────────────────────────────────────────────────────── */
  const TICK = { sent: "check", delivered: "check-check", read: "check-check" };
  const chatList = (c) => model(c, "messages", (m) => ({ react: parseReacts(m.react) }));
  const atEnd = (log) => log.scrollHeight - log.scrollTop - log.clientHeight < 80 * unit();
  const toEnd = (c, smooth) => { const log = c.$(".lr-chat-log"); log.scrollTo({ top: log.scrollHeight, behavior: smooth && !still() ? "smooth" : "instant" }); };
  const chatAdd = (c, m) => {
    const mine = m.from === c.p.me; const log = c.$(".lr-chat-log"); const stick = mine || atEnd(log); const h = log.scrollHeight;
    const msg = { id: `x${Date.now()}${Math.random()}`, text: "", time: time(new Date()), image: "", reply: "", status: "", ...m, react: parseReacts(m.react) }; chatList(c).push(msg);
    if (c.state.typing === msg.from) c.state.typing = ""; if (!stick) c.state.unread = (c.state.unread || 0) + 1; c.refresh();
    if (stick) { toEnd(c); animate(c.$(".lr-chat-list"), [{ transform: `translateY(${clamp(log.scrollHeight - h, 0, 160)}px)` }, { transform: "none" }], { bounce: .16 }); }
    animate(keyed(c, msg.id)?.querySelector(".lr-bubble"), [{ transform: "translateY(26px) scale(.7)", opacity: 0 }, { transform: "none", opacity: 1 }], { bounce: .34, ms: 520 });
    if (!mine) { feel("tick"); announce(`${msg.from}: ${msg.text}`); } return msg;
  };
  const chatMark = (c, status) => { const m = chatList(c).findLast((x) => x.from === c.p.me); if (m) { m.status = status; c.refresh(); } };
  const chatType = (c, name = "") => { const stick = atEnd(c.$(".lr-chat-log")); c.state.typing = name; c.refresh(); if (stick) toEnd(c, true); };
  const chatToggle = (c, m, k) => { const on = toggleReact(m.react, k); c.refresh(); if (on) animate(keyed(c, m.id).querySelector(`[data-k="${k}"]`), "pop", { bounce: .5 }); c.emit("react", { message: m, reaction: k, on }); };
  const chatReact = (c, el, anchor = el.querySelector(".lr-bubble")) => { const m = ofId(chatList(c), el); reactPicker(anchor, (k) => chatToggle(c, m, k), { mine: m.react.filter((r) => r.mine).map((r) => r.k) }); };
  const chatReply = (c, id) => { c.state.reply = id; c.refresh(); c.$("textarea").focus(); };
  const quoted = (c, ref) => ref && chatList(c).find((m) => m.id === ref || m.text.startsWith(ref));
  const quote = (m) => html`<b>${m.from}</b><span class="lr-clamp">${m.text || "Picture"}</span>`;
  define("chat", {
    host: "lr-surface",
    props: { title: "", me: "You", messages: list("from", "text", "time", "react", "reply", "image", "status"), status: "", placeholder: "Message", replies: list(), height: 0 },
    render(c) {
      const { p, state: s } = c; const ms = chatList(c); const others = [...new Set(ms.map((m) => m.from).filter((f) => f && f !== p.me && f !== "day"))]; const group = others.length > 1; const title = p.title || others[0] || "New message"; const reply = quoted(c, s.reply);
      const lastMine = ms.findLast((m) => m.from === p.me); const sub = s.typing ? `${s.typing} is typing` : group ? others.join(", ") : p.status;
      return html`<header class="lr-chat-head">${group ? html`<span class="lr-avatars">${others.slice(0, 3).map((o) => avatar(o, { size: "sm", deco: true }))}</span>` : avatar(title, { deco: true, status: p.status })}<div class="lr-row-text"><h3 class="lr-title lr-ellip" size="sm">${title}</h3>${sub && html`<p class="lr-meta lr-ellip">${sub}</p>`}</div>${c.slot("actions", "lr-cluster")}</header>
      <div class="lr-chat-main"><div class="lr-chat-log" role="log" aria-label="Messages with ${title}"${attrs({ tabindex: ms.length ? null : "0" })}><div class="lr-chat-list">
      ${ms.length || s.typing ? ms.map((m, i) => {
        if (m.from === "day") return html`<p class="lr-chat-day lr-meta" data-key="${m.id}">${m.text}</p>`;
        const mine = m.from === p.me; const first = ms[i - 1]?.from !== m.from; const last = ms[i + 1]?.from !== m.from; const q = quoted(c, m.reply); const them = group && !mine;
        return html`<article class="lr-msg" data-key="${m.id}"${attrs({ "data-mine": mine, "data-first": first, "data-last": last, "data-group": them })} tabindex="-1" aria-label="${m.from}${m.time && `, ${m.time}`}">${them && last && avatar(m.from, { size: "sm", deco: true })}${them && first && html`<p class="lr-meta">${m.from}</p>`}
          <div class="lr-msg-line"><div class="lr-bubble"${attrs({ "data-pic": Boolean(m.image) })}>${q && html`<button type="button" class="lr-quote" data-act="jump" data-to="${q.id}">${quote(q)}</button>`}${m.image && pic(m.image, `Picture from ${m.from}`)}${m.text && html`<p>${rich(m.text)}</p>`}</div><span class="lr-msg-tools">${ibtn("smile-plus", "React", { act: "react", size: "sm" })}${ibtn("reply", "Reply", { act: "reply", size: "sm", cls: "lr-mirror" })}</span></div>
          ${m.react.length > 0 && html`<div class="lr-msg-reacts">${m.react.map((r) => html`<button type="button" class="lr-hit" data-act="unreact" data-k="${r.k}" aria-pressed="${String(r.mine)}" aria-label="${reactName(r.k)}, ${r.n}">${reactMark(r.k)}${r.n > 1 && r.n}</button>`)}</div>`}
          ${last && m.time && html`<p class="lr-msg-meta lr-meta lr-tab">${m.time}${m === lastMine && m.status && html`<span data-status="${m.status}">${icon(TICK[m.status] || "clock", { label: m.status })}</span>`}</p>`}</article>`;
      }) : empty({ icon: "message-circle", title: "Say something", text: p.title ? `${p.title} can't read minds. Yet.` : "Every good thread starts with one line." })}
      ${s.typing && html`<div class="lr-msg" data-key="typing" data-first data-last${attrs({ "data-group": group })} role="status" aria-label="${s.typing} is typing">${group && avatar(s.typing, { size: "sm", deco: true })}<div class="lr-msg-line"><div class="lr-bubble lr-dots"><i></i><i></i><i></i></div></div></div>`}</div></div>
      <div class="lr-chat-dock"><button type="button" class="lr-chat-jump" data-act="latest" aria-label="Jump to the latest${s.unread ? `, ${s.unread} new` : ""}" hidden>${s.unread > 0 && html`<b class="lr-tab">${s.unread} new</b>`}${icon("arrow-down")}</button>
      <div class="lr-chat-bar">${reply && html`<div class="lr-chat-reply"><div class="lr-quote">${quote(reply)}</div>${ibtn("x", "Cancel reply", { act: "noreply", size: "sm" })}</div>`}${composer({ cls: "", placeholder: p.placeholder, attach: true, emoji: true })}</div></div></div>`;
    },
    on: { "click [data-act]": acts({
      react: (c, t) => chatReact(c, t.closest(".lr-msg"), t), reply: (c, t) => chatReply(c, t.closest(".lr-msg").dataset.key), noreply: (c) => chatReply(c, ""), unreact: (c, t) => chatToggle(c, ofId(chatList(c), t), t.dataset.k),
      jump: (c, t) => { const el = keyed(c, t.dataset.to); el?.scrollIntoView({ block: "center", behavior: still() ? "instant" : "smooth" }); animate(el?.querySelector(".lr-bubble"), "bump", { delay: 260, ms: 500 }); },
      latest: (c) => { toEnd(c, true); c.$("textarea").focus(); }, mention,
    }) },
    setup(c) {
      tall(c); const log = c.$(".lr-chat-log"); const jump = c.$(".lr-chat-jump"); c.cleanup(glass(c.$(".lr-chat-bar"))); c.cleanup(glass(jump));
      let end = true; const hold = () => { if (end) toEnd(c); }; hold();
      c.cleanup(onSize(c.$(".lr-chat-dock"), (w, h) => { c.el.style.setProperty("--dock", `${h}px`); hold(); })); c.cleanup(onSize(c.$(".lr-chat-list"), hold)); c.cleanup(onSize(log, hold));
      c.on(log, "scroll", () => { end = atEnd(log); jump.hidden = end; if (end && c.state.unread) { c.state.unread = 0; c.refresh(); } });
      c.cleanup(roving(log, "article", { axis: "y", loop: false, current: ":last-child" }));
      c.on(log, "keydown", (e) => { if (!e.target.matches("article") || e.metaKey || e.ctrlKey) return; if (e.key === "Enter") { e.preventDefault(); chatReact(c, e.target); } if (e.key.toLowerCase() === "r") { e.preventDefault(); chatReply(c, e.target.dataset.key); } });
      let t; c.on(log, "pointerdown", (e) => { const b = e.pointerType !== "mouse" && e.target.closest("article .lr-bubble"); if (b) t = setTimeout(() => { feel("heavy"); chatReact(c, b.closest("article"), b); }, 420); });
      for (const x of ["pointerup", "pointercancel", "scroll"]) c.on(log, x, () => clearTimeout(t));
      c.on(log, "contextmenu", (e) => { const m = e.target.closest("article"); if (m && !e.target.closest("a")) { e.preventDefault(); if (e.pointerType === "mouse") chatReact(c, m); } });
      composing(c, {
        key: (e) => { if (e.key === "Escape" && c.state.reply) { chatReply(c, ""); return true; } },
        send({ text, files }) {
          const reply = c.state.reply || ""; c.state.reply = ""; const me = { from: c.p.me, status: "sent" }; let m;
          for (const f of files) if (f.url) m = chatAdd(c, { ...me, image: f.url });
          const words = [text, ...files.filter((f) => !f.url).map((f) => f.name)].filter(Boolean).join("\n"); if (words) m = chatAdd(c, { ...me, text: words, reply });
          if (!c.emit("send", { text, files, reply: quoted(c, reply) || null, message: m }) || !c.p.replies.length) return;
          const who = chatList(c).findLast((x) => x.from !== c.p.me && x.from !== "day")?.from || c.p.title; const say = c.p.replies[(c.state.turn = (c.state.turn ?? -1) + 1) % c.p.replies.length];
          wait(c, 500, () => chatMark(c, "delivered")); wait(c, 1100, () => chatMark(c, "read")); wait(c, 1500, () => chatType(c, who)); wait(c, 2600 + say.length * 18, () => chatAdd(c, { from: who, text: say }));
        },
      });
    },
    methods: { add: (c, m) => chatAdd(c, typeof m === "string" ? { from: c.p.title, text: m } : m), typing: chatType, mark: chatMark },
  });

  /* ── comments ───────────────────────────────────────────────────────── */
  const thread = (c) => {
    const flat = model(c, "items", (x, at) => { const m = x.name.match(/^(>*)\s*(.*)$/); return { depth: m[1].length, name: m[2], likes: +x.likes || 0, liked: false, at, kids: [] }; });
    if (c.state.flat !== flat) { c.state.flat = flat; const up = []; c.state.tree = []; for (const n of flat) { const d = Math.min(n.depth, up.length); up.length = d; (d ? up[d - 1].kids : c.state.tree).push(n); up.push(n); } }
    return c.state.tree;
  };
  const allOf = (ns) => ns.flatMap((n) => [n, ...allOf(n.kids)]);
  const sorted = (c, ns) => [...ns].sort(c.state.sort === "Newest" ? (a, b) => when(a.time).mins - when(b.time).mins || b.at - a.at : (a, b) => Boolean(b.mine) - Boolean(a.mine) || b.likes - a.likes);
  const commentItem = (c, n, deep = 0) => { const kids = n.kids.length > 0; const more = kids && plural(allOf(n.kids).length, "reply", "replies");
    return html`<li class="lr-comment" data-key="${n.id}">${avatar(n.name, { size: "sm", src: n.src, deco: true })}${kids && !n.shut && html`<button type="button" class="lr-comment-line" data-act="fold" aria-expanded="true" aria-label="Hide ${more} to ${n.name}"></button>`}<div class="lr-comment-body"><p class="lr-comment-by"><b>${n.name}</b> <span class="lr-meta">${when(n.time).label}</span></p><p>${rich(n.text)}</p><div class="lr-comment-acts">${likeBtn(n.liked, n.likes, { act: "cm-like", text: compact(n.likes) })}${btn({ label: "Reply", variant: "ghost", size: "sm", act: "cm-reply", aria: `Reply to ${n.name}` })}${kids && n.shut && btn({ label: more, trail: "chevron-down", variant: "ghost", size: "sm", act: "fold" })}</div>${c.state.to === n.id && composer({ placeholder: `Reply to ${n.name.split(" ")[0]}`, cls: "lr-control lr-comment-reply" })}</div>${kids && !n.shut && html`<ol role="list"${attrs({ "data-flat": deep > 1 })}>${n.kids.map((k) => commentItem(c, k, deep + 1))}</ol>`}</li>`; };
  define("comments", {
    host: (c) => (c.p.bare ? "" : "lr-surface"),
    props: { title: "Comments", items: list("name", "text", "time", "likes", "src"), me: "You", bare: false },
    render(c) { const t = thread(c); const n = allOf(t).length; const sort = c.state.sort || "Top";
      return html`${!c.p.bare && head({ title: html`${c.p.title} ${n > 0 && html`<em>${num(n)}</em>`}`, trail: n > 1 && btn({ label: sort, trail: "chevron-down", variant: "ghost", size: "sm", act: "sort", popup: "menu", aria: `Sort: ${sort}` }) })}${composer({ placeholder: n ? "Add a comment" : "Be the first to say something" })}<ol class="lr-comment-list" role="list">${sorted(c, t).map((x) => commentItem(c, x))}</ol>`; },
    on: { "click [data-act]": acts({
      "cm-like": (c, t) => { const n = ofId(allOf(thread(c)), t); n.liked = !n.liked; n.likes += n.liked ? 1 : -1; c.refresh(); if (n.liked) burst(t, "love", 5); else feel("toggle"); c.emit("like", n); },
      "cm-reply": (c, t) => { const { id } = ofId(allOf(thread(c)), t); c.state.to = c.state.to === id ? "" : id; c.refresh(); c.$(".lr-comment-reply textarea")?.focus(); },
      fold: (c, t) => { const n = ofId(allOf(thread(c)), t); height(c.$(".lr-comment-list"), () => { n.shut = !n.shut; c.refresh(); }); keyed(c, n.id).querySelector("[data-act=fold]").focus({ preventScroll: true }); },
      sort: (c, t) => { const o = ["Top", "Newest"]; choose(t, o.map((label) => ({ label, on: label === (c.state.sort || "Top") })), (i) => { c.state.sort = o[i]; flip(c.$$(".lr-comment-list > li"), () => c.refresh()); }, { label: "Sort comments", align: "end" }); }, mention,
    }) },
    setup: (c) => composing(c, {
      key: (e, b) => { if (e.key === "Escape" && b.matches(".lr-comment-reply")) { const id = c.state.to; c.state.to = ""; c.refresh(); keyed(c, id).querySelector("[data-act=cm-reply]").focus(); return true; } },
      send({ text }, b) { const up = b.matches(".lr-comment-reply") && ofId(allOf(thread(c)), b.parentElement); const n = { id: `x${Date.now()}`, name: c.p.me, text, time: "now", likes: 0, kids: [], mine: true, at: Infinity }; if (!c.emit("comment", { text, parent: up || null })) return; (up ? up.kids : c.state.tree).push(n); if (up) { up.shut = false; c.state.to = ""; } c.refresh(); animate(keyed(c, n.id), "rise", { bounce: .3 }); },
    }),
  });

  /* ── post ───────────────────────────────────────────────────────────── */
  const postLike = (c, on = !c.p.liked) => { if (on !== c.p.liked) { c.set({ liked: on, likes: c.p.likes + (on ? 1 : -1) }); c.emit("like", on); } if (on) burst(c.$(".lr-like")); else feel("toggle"); };
  define("post", {
    host: "lr-surface",
    props: { author: "", handle: "", avatar: "", time: "", text: "", images: list("src", "alt"), likes: 0, liked: false, comments: list("name", "text", "time", "likes", "src"), shares: 0, saved: false, me: "You" },
    render(c) { const p = c.p; const pics = p.images; const n = p.comments.length + (c.state.added || 0); const who = p.author || "Someone";
      return html`<div class="lr-post"${attrs({ "data-pics": pics.length > 0 })}><header class="lr-post-head">${avatar(who, { src: p.avatar, deco: true })}<div class="lr-row-text"><b class="lr-ellip">${who}</b><span class="lr-meta lr-ellip">${[p.handle, when(p.time).label].filter(Boolean).join(" · ")}</span></div>${btn({ icon: "bookmark", aria: "Save", variant: "ghost", act: "save", pressed: p.saved, cls: "lr-fill-on" })}</header>
      ${p.text && html`<p class="lr-post-text"${attrs({ "data-big": p.text.length < 90 })}>${rich(p.text)}</p>`}${c.slot()}
      ${pics.length > 0 && html`<div class="lr-post-pics" data-n="${Math.min(4, pics.length)}">${pics.slice(0, 4).map((m, i) => html`<button type="button" data-act="view" data-i="${i}" aria-label="Open ${m.alt || `picture ${i + 1}`}${i === 3 && pics.length > 4 && ` +${pics.length - 4}`}">${pic(m.src, "")}${i === 3 && pics.length > 4 && html`<b class="lr-num">+${pics.length - 4}</b>`}</button>`)}</div>`}
      <footer class="lr-post-acts">${likeBtn(p.liked, p.likes, { text: compact(p.likes) })}${btn({ variant: "ghost", size: "sm", icon: "message-circle", label: n ? compact(n) : "", act: "talk", aria: `Comments, ${compact(n)}` })}${btn({ variant: "ghost", size: "sm", icon: "share", label: p.shares ? compact(p.shares) : "", act: "share", aria: `Share, ${compact(p.shares)}` })}</footer></div>
      ${c.state.talk && html`<lr-comments bare me="${p.me}" items="${JSON.stringify(p.comments)}"></lr-comments>`}`; },
    on: {
      "click [data-act]": acts({
        like: (c) => postLike(c), save: (c) => { c.set({ saved: !c.p.saved }); c.emit("save", c.p.saved); },
        talk: (c, t) => { height(c.el, () => { c.state.talk = !c.state.talk; c.refresh(); }); t.setAttribute("aria-expanded", String(c.state.talk)); c.$("textarea")?.focus({ preventScroll: true }); },
        share: (c) => { if (c.emit("share")) { runAction("share"); c.set({ shares: c.p.shares + 1 }); } },
        /* one tap opens, two taps love */
        view: (c, t, e) => { clearTimeout(c.state.tap); if (e.detail > 1) { postLike(c, true); return; } const go = () => c.emit("open", +t.dataset.i) && viewer(c.p.images, +t.dataset.i); if (e.detail) c.state.tap = wait(c, 240, go); else go(); }, mention,
      }),
      comment: (e, t, c) => { c.state.added = (c.state.added || 0) + 1; c.refresh(); },
    },
  });

  /* ── profile, people ────────────────────────────────────────────────── */
  define("profile", {
    host: "lr-surface",
    props: { name: "", handle: "", bio: "", src: "", banner: "", stats: list("label", "value"), following: false },
    render(c) { const p = c.p; const name = p.name || "New here";
      return html`<div class="lr-bleed lr-profile-banner">${pic(p.banner, "", { seed: `${name}!`, ar: "auto" })}</div><div class="lr-profile"><div class="lr-profile-top"><span class="lr-av" size="xl" role="img" aria-label="${name}">${p.src ? html`<img src="${p.src}" alt="">` : portrait(name)}</span>${c.slot("actions", "lr-cluster") || followBtn(p.following, { name, tone: "accent", size: "md" })}</div>
      <div class="lr-profile-who"><h3 class="lr-title" size="lg">${name}</h3>${p.handle && html`<p class="lr-sub">${p.handle}</p>`}${p.bio && html`<p class="lr-profile-bio">${rich(p.bio)}</p>`}</div>
      ${p.stats.length > 0 && html`<dl class="lr-profile-stats">${p.stats.map((s) => { const n = +String(s.value).replace(/,/g, "") + (/^followers$/i.test(s.label) ? c.state.delta || 0 : 0); return html`<div><dt class="lr-meta">${s.label}</dt><dd class="lr-num">${Number.isFinite(n) ? compact(n) : s.value}</dd></div>`; })}</dl>`}</div>`; },
    on: { "click [data-act]": acts({ follow: (c) => { const on = !c.p.following; c.state.delta = (c.state.delta || 0) + (on ? 1 : -1); c.p.following = on; c.refresh(); feel(on ? "success" : "toggle"); animate(c.$(".lr-follow"), "pop", { bounce: .4 }); c.emit("follow", on); }, mention }) },
  });
  define("people", {
    host: "lr-surface",
    props: { title: "", items: list("name", "role", "status", "src"), following: list(), variant: oneOf("list", "grid") },
    render(c) { const { p, state: s } = c; s.on ??= new Set(p.following); const many = p.items.length > 8; const hits = s.q ? p.items.filter((x) => match(s.q, `${x.name} ${x.role}`)) : p.items;
      return html`${head({ title: p.title, trail: p.title && many && html`<span class="lr-sub lr-tab">${num(p.items.length)}</span>` })}${many && html`<label class="lr-control lr-people-find">${icon("search")}<input type="search" placeholder="Find someone" aria-label="Find someone"></label>`}
      ${hits.length ? html`<ul class="lr-people" role="list" data-look="${p.variant}"${attrs({ "data-many": many, tabindex: many && "0", "aria-label": many && "People" })}>${hits.map((x) => html`<li data-key="${x.name}">${avatar(x.name, { src: x.src, status: x.status, size: p.variant === "grid" ? "lg" : "" })}<div class="lr-row-text"><b>${x.name}</b>${x.role && html`<span class="lr-meta">${x.role}</span>`}</div>${followBtn(s.on.has(x.name), { name: x.name })}</li>`)}</ul>` : empty({ icon: s.q ? "search" : "users", title: s.q ? `No “${s.q}” here` : "Nobody yet", text: s.q ? "Try fewer letters." : "Quiet, isn't it." })}`; },
    on: { "click [data-act=follow]": (e, t, c) => { const { key: name } = t.closest("[data-key]").dataset; const on = !c.state.on.has(name); c.state.on[on ? "add" : "delete"](name); c.refresh(); animate(keyed(c, name).querySelector(".lr-follow"), "pop", { bounce: .4 }); c.emit("follow", { name, on }); }, "input input": (e, t, c) => { c.state.q = t.value.trim(); c.refresh(); } },
  });

  /* ── notifications ──────────────────────────────────────────────────── */
  const notes = (c) => model(c, "items", (x) => ({ fresh: /new|unread/.test(x.state) }));
  const noteGone = (c, n) => { const l = notes(c); const i = l.indexOf(n); if (i < 0) return; const li = keyed(c, n.id); const all = c.$$(".lr-note-main"); const at = all.indexOf(li.querySelector(".lr-note-main")); const had = li.contains(document.activeElement); l.splice(i, 1); c.emit("dismiss", n); leave(li).then(() => { c.refresh(); if (had) (all[at + 1] || all[at - 1])?.focus({ preventScroll: true }); }); undo("Cleared", () => { l.splice(i, 0, n); c.refresh(); animate(keyed(c, n.id), "slide"); }, "bell-off"); };
  define("notifications", {
    host: "lr-surface",
    props: { title: "Notifications", items: list("name", "text", "time", "icon", "tone", "state") },
    render(c) { const l = notes(c); const fresh = l.filter((x) => x.fresh).length; const only = c.state.only; const shown = only ? l.filter((x) => x.fresh || x.keep) : l; const days = new Map(); for (const x of shown) { const d = dayGroup(x.time); days.set(d, [...(days.get(d) || []), x]); }
      return html`${head({ title: c.p.title, trail: l.length > 0 && html`${chip(`${num(fresh)} unread`, { button: true, pressed: Boolean(only), act: "only" })}${ibtn("check-check", "Mark all as read", { act: "all", size: "sm", disabled: !fresh })}` })}
      ${shown.length ? html`<div class="lr-notes">${[...days].map(([day, xs]) => html`<section data-key="${day}"><h4 class="lr-meta">${day}</h4><ul role="list">${xs.map((x) => html`<li class="lr-note" data-key="${x.id}"${attrs({ "data-fresh": x.fresh })}><span class="lr-note-under" aria-hidden="true">${icon("bell-off")}</span><div class="lr-note-face"><button type="button" class="lr-note-main" data-act="open"><span class="lr-note-who">${avatar(x.name, { deco: true })}${x.icon && html`<span class="lr-note-mark" tone="${x.tone || "sky"}">${icon(x.icon, { fill: x.icon === "heart" })}</span>`}</span><span class="lr-row-text"><span><b>${x.name}</b> ${x.text}</span><span class="lr-meta">${when(x.time).label}</span></span>${x.fresh && html`<i class="lr-dot" role="img" aria-label="Unread"></i>`}</button>${ibtn("x", `Clear ${x.name} ${x.text}`, { act: "clear", size: "sm" })}</div></li>`)}</ul></section>`)}</div>` : empty({ icon: "bell", title: only ? "All read" : "All quiet", text: only ? "You are improbably on top of things." : "We'll ring when it's worth ringing about." })}`; },
    on: { "click [data-act]": acts({
      open: (c, t) => { const n = ofId(notes(c), t); n.fresh = false; n.keep = true; c.refresh(); c.emit("open", n); }, clear: (c, t) => noteGone(c, ofId(notes(c), t)),
      only: (c) => { c.state.only = !c.state.only; for (const x of notes(c)) x.keep = false; c.refresh(); }, all: (c) => { for (const x of notes(c)) x.fresh = false; c.refresh(); feel("success"); c.emit("read"); },
    }), "keydown .lr-note": (e, t, c) => { if (e.key === "Delete" || e.key === "Backspace") { e.preventDefault(); noteGone(c, ofId(notes(c), t)); } } },
    setup(c) {
      c.cleanup(roving(c.el, ".lr-note-main", { axis: "y", loop: false })); let li; let f; const far = (dx) => Math.abs(dx) > li.offsetWidth * .35;
      c.cleanup(drag(c.el, { start: (e) => { li = e.target.closest(".lr-note"); f = li?.querySelector(".lr-note-face"); return Boolean(li); },
        move: ({ dx }) => { f.style.transform = `translateX(${dx}px)`; li.setAttribute("data-swipe", dx > 0 ? "right" : "left"); if (far(dx) !== li.hasAttribute("data-armed")) { li.toggleAttribute("data-armed", far(dx)); feel("select"); } },
        async end({ dx, vx }) { const row = li; const g = f; const go = far(dx) || Math.abs(vx) > .6; g.style.transform = ""; if (go) { const a = animate(g, [{ transform: `translateX(${dx}px)` }, { transform: `translateX(${Math.sign(dx) * 110}%)` }], { bounce: 0, ms: 200, fill: "forwards" }); await a.finished.catch(() => {}); noteGone(c, ofId(notes(c), row)); return; } animate(g, [{ transform: `translateX(${dx}px)` }, { transform: "none" }]); row.removeAttribute("data-swipe"); },
      }, { axis: "x", threshold: 6 }));
    },
  });

  /* ── poll ───────────────────────────────────────────────────────────── */
  /* largest remainder, so the numbers always add up to 100 */
  const shares = (v) => { const t = v.reduce((a, b) => a + b, 0); if (!t) return v.map(() => 0); const x = v.map((n) => (n / t) * 100); const out = x.map(Math.floor); let left = 100 - out.reduce((a, b) => a + b, 0); for (const [, i] of x.map((n, k) => [n % 1, k]).sort((a, b) => b[0] - a[0])) if (left-- > 0) out[i]++; return out; };
  define("poll", {
    host: "lr-surface",
    props: { title: "", options: list("label", "votes"), value: "", closes: "", closed: false },
    render(c) { const p = c.p; const o = p.options; const mine = o.findIndex((x) => x.label === p.value); const votes = o.map((x, i) => (+x.votes || 0) + (i === mine ? 1 : 0)); const show = mine >= 0 || p.closed; const pc = shares(votes); const top = Math.max(1, ...pc); const sum = votes.reduce((a, b) => a + b, 0);
      return html`<h3 class="lr-title" size="lg" id="${c.id("q")}">${p.title || "What should we ask?"}</h3><div class="lr-poll" role="radiogroup" aria-labelledby="${c.id("q")}"${attrs({ "data-show": show })}>${o.map((x, i) => html`<button type="button" class="lr-poll-opt" role="radio" data-i="${i}" aria-checked="${String(i === mine)}"${attrs({ "aria-disabled": p.closed && "true", "data-top": show && pc[i] === top, style: `--v:${show ? pc[i] : 0}` })}><i></i><span>${x.label}</span>${i === mine && icon("check")}${show && html`<b class="lr-num">${pc[i]}<small>%</small></b>`}</button>`)}</div>
      <p class="lr-meta lr-tab">${[plural(sum, "vote"), p.closed ? "closed" : p.closes && `closes ${p.closes}`].filter(Boolean).join(" · ")}</p>`; },
    on: { "click .lr-poll-opt": (e, t, c) => { if (c.p.closed) return; const { label } = c.p.options[t.dataset.i]; const first = !c.p.value; c.p.value = label === c.p.value ? "" : label; c.refresh(); feel(c.p.value ? "success" : "toggle"); if (c.p.value && first) c.$$(".lr-poll .lr-num").forEach((n) => tween(0, parseInt(n.textContent, 10), (k) => { n.firstChild.nodeValue = Math.round(k); })); c.emit("change", { value: c.p.value }); } },
    setup: (c) => roving(c.$(".lr-poll"), ".lr-poll-opt", { axis: "y", current: "[aria-checked=true]" }),
  });

  /* ── reactions ──────────────────────────────────────────────────────── */
  const marks = (c) => model(c, "items", (x) => { const r = parseReacts(x.k)[0]; return { k: r?.k || x.k, n: +x.n || r?.n || 1, mine: Boolean(r?.mine || x.mine) }; });
  const react = (c, k) => { const l = marks(c); const on = toggleReact(l, k); c.refresh(); const b = c.$(`[data-k="${k}"]`); if (on) { burst(b, k, 6); animate(b.firstElementChild, "bump", { ms: 340 }); } else feel("toggle"); c.emit("change", { reaction: k, on, items: l }); };
  define("reactions", {
    props: { items: list("k", "n", "mine") },
    render: (c) => html`<div class="lr-reactions" role="group" aria-label="Reactions">${marks(c).map((r) => html`<button type="button" class="lr-react-btn" data-key="${r.k}" data-k="${r.k}" data-feel="none" aria-pressed="${String(r.mine)}" aria-label="${reactName(r.k)}, ${r.n}">${reactMark(r.k)}<b class="lr-tab">${compact(r.n)}</b></button>`)}${ibtn("smile-plus", "Add a reaction", { act: "add", popup: "dialog" })}</div>`,
    on: { "click [data-k]": (e, t, c) => react(c, t.dataset.k), "click [data-act=add]": (e, t, c) => reactPicker(t, (k) => react(c, k), { mine: marks(c).filter((r) => r.mine).map((r) => r.k) }) },
    setup: (c) => roving(c.$(".lr-reactions"), "button", { axis: "x" }),
  });

  /* ── call ───────────────────────────────────────────────────────────── */
  const guest = (x) => ({ off: /off/.test(x.state), muted: /mute/.test(x.state), hand: /hand/.test(x.state), loud: /speak/.test(x.state) });
  const party = (c) => model(c, "people", guest);
  const callFit = (c) => { /* the column count that gives the biggest faces */
    const grid = c.$(".lr-call-grid"); const n = grid?.childElementCount; const W = grid?.clientWidth; const H = grid?.clientHeight; if (!W || !n) return; const u = unit(); const g = 8 * u; let best = { a: 0 };
    for (let k = 1; k <= n; k++) { const r = Math.ceil(n / k); const w = (W - g * (k - 1)) / k; const h = (H - g * (r - 1)) / r; const fw = Math.min(w, h * 1.5); const a = fw * Math.min(h, fw / .8); if (a > best.a) best = { a, w: Math.min(w, h * 1.9), h: Math.min(h, w * 1.5) }; }
    grid.style.setProperty("--w", `${Math.floor(best.w)}px`); grid.style.setProperty("--h", `${Math.floor(best.h)}px`); grid.toggleAttribute("data-small", best.h < 130 * u || best.w < 150 * u); };
  const face = (x, me) => html`<figure class="lr-so-face" data-key="${me ? "me" : x.id}"${attrs({ "data-loud": x.loud && !x.muted })}>${x.off ? html`<span class="lr-face-off">${avatar(x.name, { size: "xl", deco: true })}</span>` : portrait(x.name)}<figcaption>${x.muted && icon("mic-off", { label: "Muted" })}<span class="lr-ellip">${me ? "You" : x.name}</span></figcaption>${x.hand && html`<span class="lr-face-hand" role="img" aria-label="Hand raised">${icon("hand")}</span>`}</figure>`;
  const callMove = (c, fn) => flip(c.$$(".lr-call-grid > *"), () => { fn(); c.refresh(); }, { bounce: .12 });
  const selfSet = (k) => (c) => { const s = c.state.self; s[k] = !s[k]; c.refresh(); c.emit("change", { ...s }); };
  define("call", {
    host: "lr-surface",
    props: { title: "", me: "You", people: list("name", "state"), elapsed: 0, auto: false, height: 0 },
    render(c) { const { p, state: s } = c; const all = party(c); const me = s.self ||= { muted: false, off: false, hand: false };
      if (s.ended) return html`<div class="lr-call-over"><p class="lr-num" size="xl">${clock(s.t)}</p><p class="lr-sub">You left. They went on without you.</p>${btn({ label: "Rejoin", icon: "phone", tone: "mint", act: "rejoin" })}</div>`;
      const star = s.spot && (all.find((x) => x.loud) || all[0]); const max = 12; const shown = star ? [star] : all.length > max ? all.slice(0, max - 1) : all; const more = star ? 0 : all.length - shown.length;
      const tog = (k, on, off, a, b, tone = "bad") => btn({ icon: me[k] ? off : on, aria: me[k] ? b : a, act: k, tone: me[k] && tone, variant: me[k] ? "solid" : "ghost" });
      return html`<header class="lr-call-head"><b class="lr-ellip">${p.title || "Call"}</b><span class="lr-tab" data-clock role="timer" aria-label="Call length">${clock(s.t ?? p.elapsed)}</span></header>
      <div class="lr-call-grid">${shown.length ? shown.map((x) => face(x)) : empty({ icon: "phone", title: "Just you so far", text: "Enjoy it. Someone will join and ask if you can hear them." })}${more > 0 && html`<div class="lr-so-face lr-face-more" data-key="more"><b class="lr-num">+${more}</b></div>`}</div>
      <div class="lr-call-self" role="button" tabindex="0" aria-label="You, on camera. Arrow keys move this" data-feel="none">${face({ ...me, name: p.me }, true)}</div>
      <div class="lr-call-bar" role="toolbar" aria-label="Call controls">${tog("muted", "mic", "mic-off", "Mute", "Unmute")}${tog("off", "video", "video-off", "Stop camera", "Start camera")}${tog("hand", "hand", "hand", "Raise hand", "Lower hand", "sun")}${ibtn("smile", "React", { act: "cheer", popup: "dialog" })}${all.length > 1 && ibtn(s.spot ? "layout-grid" : "maximize", s.spot ? "Show everyone" : "Spotlight the speaker", { act: "spot" })}${btn({ icon: "phone-off", aria: "Leave", tone: "bad", act: "leave", cls: "lr-call-leave" })}</div>`; },
    on: { "click [data-act]": acts({
      muted: selfSet("muted"), off: selfSet("off"), hand: selfSet("hand"), spot: (c) => { c.state.spot = !c.state.spot; c.refresh(); },
      cheer: (c, t) => reactPicker(t, (k) => { burst(c.$(".lr-call-self"), k, 8); c.emit("react", k); }),
      leave: (c) => { c.state.ended = true; feel("close"); c.refresh(); c.$("[data-act=rejoin]").focus(); c.emit("leave"); }, rejoin: (c) => { c.state.ended = false; c.refresh(); c.$("[data-act=leave]").focus(); c.emit("join"); },
    }) },
    update: (c) => c.state.wire(),
    setup(c) {
      tall(c); const s = c.state; s.t = c.p.elapsed; s.corner = [1, 1]; let wired = null; let offs = [];
      const park = (fn) => flip([c.$(".lr-call-self")], () => { fn(); const me = c.$(".lr-call-self"); [me.dataset.x, me.dataset.y] = s.corner; }, { bounce: .28, ms: 460 });
      s.wire = () => {
        const bar = c.$(".lr-call-bar"); callFit(c); if (bar === wired) return; offs.forEach((f) => f()); offs = []; wired = bar; if (!bar) return; const me = c.$(".lr-call-self"); park(() => {});
        offs = [glass(bar), roving(bar, "button", { axis: "x" }), onSize(c.$(".lr-call-grid"), () => callFit(c)), drag(me, { move: ({ dx, dy }) => { me.style.transform = `translate(${dx}px,${dy}px)`; }, end: ({ vx, vy }) => { const r = me.getBoundingClientRect(); const b = c.el.getBoundingClientRect(); const x = (r.left + r.width / 2 + vx * 160 - b.left) / b.width; const y = (r.top + r.height / 2 + vy * 160 - b.top) / b.height; feel("drop"); park(() => { me.style.transform = ""; s.corner = [(x > .5) !== rtl(me) ? 1 : 0, y > .5 ? 1 : 0]; }); } })];
      };
      c.on(c.el, "keydown", (e) => { const r = rtl(c.el) ? 1 : 0; const k = e.target.matches(".lr-call-self") && { ArrowLeft: [0, r], ArrowRight: [0, 1 - r], ArrowUp: [1, 0], ArrowDown: [1, 1] }[e.key]; if (k) { e.preventDefault(); park(() => { s.corner[k[0]] = k[1]; }); } });
      s.wire(); c.cleanup(() => offs.forEach((f) => f()));
      c.cleanup(every(1000, () => { if (s.ended) return; c.$("[data-clock]").firstChild.nodeValue = clock(++s.t); if (c.p.auto && s.t % 3 === 0) { const l = party(c).filter((x) => !x.muted); const at = l.findIndex((x) => x.loud); l.forEach((x, i) => { x.loud = i === (at + 1) % l.length; }); c.refresh(); } }));
    },
    methods: { join: (c, name, state = "") => callMove(c, () => { party(c).push({ id: `x${Date.now()}`, name, ...guest({ state }) }); c.refresh(); callFit(c); }), drop: (c, name) => callMove(c, () => { const l = party(c); const i = l.findIndex((x) => x.name === name); if (i >= 0) l.splice(i, 1); c.refresh(); callFit(c); }), speaking: (c, name) => { for (const x of party(c)) x.loud = x.name === name; c.refresh(); } },
  });

  /* ── inbox ──────────────────────────────────────────────────────────── */
  const mails = (c) => model(c, "items", (x) => ({ fresh: /new|unread/.test(x.state), star: /star/.test(x.state), said: [] }));
  const isTwo = (c) => c.$(".lr-mail").hasAttribute("data-two");
  const listFocus = (c) => { const a = c.$$(".lr-mail-open"); (a.find((x) => x.tabIndex === 0) || a[0])?.focus({ preventScroll: true }); };
  const mailOpen = (c, m) => { const was = c.state.at; c.state.at = m?.id || ""; if (m) m.fresh = false; c.refresh(); if (!m) { keyed(c, was)?.querySelector(".lr-mail-open").focus({ preventScroll: true }); return; } c.$(".lr-mail-read").scrollTop = 0; if (!isTwo(c)) c.$(".lr-mail-read").focus({ preventScroll: true }); animate(c.$(".lr-mail-read > *"), [{ opacity: 0, transform: "translateY(10px)" }, { opacity: 1, transform: "none" }], { ms: 300, bounce: .1 }); c.emit("open", m); };
  const mailStar = (c, m) => { m.star = !m.star; c.refresh(); c.emit("star", m); };
  const mailGone = (c, m) => { const l = mails(c); const i = l.indexOf(m); const next = l[i + 1] || l[i - 1]; l.splice(i, 1); if (c.state.at === m.id) c.state.at = isTwo(c) && next ? next.id : ""; c.refresh(); (next && keyed(c, next.id)?.querySelector(".lr-mail-open"))?.focus({ preventScroll: true }); c.emit("archive", m); undo("Archived", () => { l.splice(i, 0, m); c.refresh(); animate(keyed(c, m.id), "slide"); }); };
  const compose = (c) => {
    const d = Object.assign(document.createElement("dialog"), { className: "lr-mail-compose" }); d.setAttribute("aria-label", "New message"); document.body.append(d); const id = c.id("w"); const line = (label, type) => field({ id: `${id}-${label}`, label, body: html`<div class="lr-control"><input id="${id}-${label}" type="${type}" autocomplete="off"></div>` });
    d.innerHTML = String(html`<form novalidate class="lr-stack">${head({ title: "New message", trail: ibtn("x", "Close", { act: "x" }) })}${line("To", "email")}${line("Subject", "text")}<div class="lr-control"><textarea aria-label="Message" rows="6" placeholder="Short is kind"></textarea></div>${btn({ label: "Send", trail: "send", tone: "accent", type: "submit" })}</form>`);
    const close = openModal(d, { kind: "sheet", onClose: () => d.remove() }); const [to, subject] = d.querySelectorAll("input"); const box = d.querySelector(".lr-field"); const wrong = (t) => { box.toggleAttribute("data-invalid", Boolean(t)); to.setAttribute("aria-invalid", String(Boolean(t))); box.querySelector(".lr-error").textContent = t; }; to.focus(); d.onclick = (e) => { if (e.target.closest("[data-act=x]")) close(); }; to.oninput = () => wrong("");
    d.querySelector("form").onsubmit = (e) => { e.preventDefault(); if (!/\S+@\S+\.\S+/.test(to.value)) { wrong("That isn't an address yet"); to.focus(); animate(box, "shake", { ms: 300 }); feel("error"); return; } c.emit("send", { to: to.value, subject: subject.value, body: d.querySelector("textarea").value }); close(); toast({ text: `Sent to ${to.value}`, tone: "mint" }); };
  };
  define("inbox", {
    host: "lr-surface",
    props: { title: "Inbox", items: list("name", "subject", "body", "time", "state"), me: "You", height: 0 },
    render(c) { const { p, state: s } = c; const l = mails(c); const q = s.q || ""; const hits = l.filter((m) => (!s.star || m.star) && (!q || match(q, `${m.name} ${m.subject} ${m.body}`) > 10)); const m = l.find((x) => x.id === s.at); const fresh = l.filter((x) => x.fresh).length;
      const none = q ? ["search", "No match", `Nothing mentions “${q}”.`] : s.star ? ["star", "No stars yet", "Star something worth finding again."] : ["inbox", "Inbox zero", "Go outside."];
      return html`<div class="lr-mail"${attrs({ "data-reading": Boolean(m) })}><section class="lr-mail-side" aria-label="${p.title}">${head({ title: html`${p.title} ${fresh > 0 && html`<em>${num(fresh)} new</em>`}`, trail: btn({ icon: "pen-line", aria: "Write", tone: "accent", act: "write" }) })}<div class="lr-mail-find"><label class="lr-control" size="sm">${icon("search")}<input type="search" placeholder="Search" aria-label="Search mail"></label>${ibtn("star", "Starred only", { act: "starred", pressed: Boolean(s.star), size: "sm", cls: "lr-fill-on" })}</div>
      <ul class="lr-mail-list" role="list">${hits.map((x) => html`<li data-key="${x.id}"${attrs({ "data-fresh": x.fresh })}><button type="button" class="lr-mail-open" data-act="open"${attrs({ "aria-current": x === m && "true" })}><span class="lr-mail-from"><b class="lr-ellip">${x.name}</b><span class="lr-meta lr-tab">${when(x.time).label}</span></span><span class="lr-ellip lr-mail-subject">${x.subject || "(no subject)"}</span><span class="lr-meta lr-ellip">${x.body.replace(/\\n|\s+/g, " ")}</span></button>${ibtn("star", "Star", { act: "star", size: "sm", pressed: x.star, cls: "lr-fill-on" })}</li>`)}${!hits.length && html`<li>${empty({ icon: none[0], title: none[1], text: none[2] })}</li>`}</ul></section>
      <section class="lr-mail-read" aria-label="Message" tabindex="-1">${m ? html`<article data-key="${`r${m.id}`}"><div class="lr-mail-acts">${ibtn("arrow-left", "Back to the list", { act: "back", cls: "lr-mirror lr-mail-back" })}${ibtn("archive", "Archive", { act: "archive" })}</div><h3 class="lr-title" size="lg">${m.subject || "(no subject)"}</h3>${[m, ...m.said].map((x, i) => html`<div class="lr-mail-msg" data-key="${i}">${row({ lead: avatar(x.name, { deco: true }), title: x.name, trail: html`<span class="lr-meta">${when(x.time).label}</span>` })}${String(x.body).split(/\n\s*\n|\\n/).map((t) => t.trim() && html`<p>${rich(t.trim())}</p>`)}</div>`)}${composer({ placeholder: `Reply to ${m.name.split(" ")[0]}`, send: "Send reply" })}</article>` : empty({ icon: "mail-open", tone: "sky", title: "Nothing open", text: "Pick one. They rarely get shorter by waiting." })}</section></div>`; },
    on: { "click [data-act]": acts({ open: (c, t) => mailOpen(c, ofId(mails(c), t)), back: (c) => mailOpen(c, null), star: (c, t) => mailStar(c, ofId(mails(c), t)), archive: (c) => mailGone(c, mails(c).find((x) => x.id === c.state.at)), starred: (c) => { c.state.star = !c.state.star; c.refresh(); }, write: compose, mention }),
      "input input": (e, t, c) => { c.state.q = t.value.trim(); c.refresh(); },
      "keydown .lr-mail-open": (e, t, c) => { if (e.metaKey || e.ctrlKey) return; const m = ofId(mails(c), t); if (e.key === "e" || e.key === "Delete") { e.preventDefault(); mailGone(c, m); } if (e.key === "s") { e.preventDefault(); mailStar(c, m); } }, "keydown .lr-mail-read": (e, t, c) => { if (e.key === "Escape" && !isTwo(c)) mailOpen(c, null); } },
    setup(c) {
      tall(c); c.cleanup(roving(c.$(".lr-mail-list"), ".lr-mail-open", { axis: "y", loop: false, current: "[aria-current]" }));
      c.cleanup(onSize(c.el, (w) => { const two = w >= 680 * unit(); if (two === isTwo(c)) return; c.$(".lr-mail").toggleAttribute("data-two", two); const m = mails(c)[0]; if (two && !c.state.at && m) { c.state.at = m.id; m.fresh = false; c.refresh(); } }));
      composing(c, { send({ text }) { const m = mails(c).find((x) => x.id === c.state.at); m.said.push({ name: c.p.me, body: text, time: "now" }); c.refresh(); animate(c.$$(".lr-mail-msg").at(-1), "rise"); c.emit("reply", { text, to: m }); } });
    },
  });

  /* ── prompt ─────────────────────────────────────────────────────────── */
  const bare = (s) => s.replace(/^\//, "");
  const slash = (c, hits = [], hit = 0) => { c.state.hits = hits; c.state.hit = hit; const t = c.$("textarea"); const box = c.$(".lr-slash"); box.hidden = !hits.length; box.innerHTML = hits.map((x, i) => html`<div class="lr-option" role="option" id="${c.id(`s${i}`)}" data-i="${i}" aria-selected="${String(i === hit)}"><b>/${bare(x.name)}</b><span class="lr-meta">${x.text}</span></div>`).join(""); if (c.p.commands.length) t.setAttribute("aria-expanded", String(hits.length > 0)); if (hits.length) t.setAttribute("aria-activedescendant", c.id(`s${hit}`)); else t.removeAttribute("aria-activedescendant"); };
  const seek = (c) => { const m = c.$("textarea").value.match(/^\/([\w-]*)$/); slash(c, m ? c.p.commands.filter((x) => match(m[1], bare(x.name)) >= 50 || !m[1]) : []); };
  const take = (c, i) => { const x = c.state.hits[i]; slash(c); fillComposer(c.$(".lr-composer"), `/${bare(x.name)} `); feel("select"); };
  const setBusy = (c, on = true) => { const b = c.$(".lr-composer"); const s = b.querySelector("[data-act=send]"); b.toggleAttribute("data-busy", on); s.innerHTML = icon(on ? "square" : "arrow-up", { fill: on }); s.setAttribute("aria-label", on ? "Stop" : "Send"); if (on) s.disabled = false; else syncComposer(b); animate(s, "pop", { bounce: .4 }); };
  const ask = (c, text) => { fillComposer(c.$(".lr-composer"), text); c.$("[data-act=send]").click(); };
  define("prompt", {
    props: { title: "", placeholder: "Ask anything", models: list("name", "note"), model: "", commands: list("name", "text"), suggestions: list() },
    render(c) { const p = c.p; const m = p.model || p.models[0]?.name;
      return html`<div class="lr-prompt">${p.title && html`<h3 class="lr-display">${aside(p.title)}</h3>`}<div class="lr-prompt-box">${composer({ cls: "lr-surface", placeholder: p.placeholder, attach: true, tools: html`${p.commands.length > 0 && ibtn("slash", "Commands", { act: "slash", size: "sm" })}${m && btn({ label: m, trail: "chevron-down", variant: "ghost", size: "sm", act: "model", popup: "menu", aria: `Model: ${m}` })}` })}<div class="lr-slash lr-float" role="listbox" aria-label="Commands" id="${c.id("slash")}" data-own hidden></div></div>
      ${p.suggestions.length > 0 && !c.state.last && html`<div class="lr-cluster">${p.suggestions.map((s, i) => chip(s, { button: true, act: "idea", i }))}</div>`}</div>`; },
    on: { "click [data-act]": acts({
      model: (c, t) => choose(t, c.p.models.map((x) => ({ label: x.name, sub: x.note, on: x.name === (c.p.model || c.p.models[0].name) })), (i) => { c.set({ model: c.p.models[i].name }); c.emit("change", { model: c.p.model }); }, { label: "Model" }),
      idea: (c, t) => ask(c, c.p.suggestions[t.dataset.i]), slash: (c) => { fillComposer(c.$(".lr-composer"), "/"); seek(c); },
      send: (c, t, e) => { if (c.$("[data-busy]")) { e.stopImmediatePropagation(); setBusy(c, false); c.emit("stop"); } },
    }), "pointerdown .lr-slash [data-i]": (e, t, c) => { e.preventDefault(); take(c, +t.dataset.i); }, "focusout textarea": (e, t, c) => slash(c) },
    setup(c) {
      const t = c.$("textarea"); c.cleanup(glass(c.$(".lr-slash"))); if (c.p.commands.length) for (const [k, v] of Object.entries({ role: "combobox", "aria-expanded": "false", "aria-autocomplete": "list", "aria-controls": c.id("slash") })) t.setAttribute(k, v);
      composing(c, { input: () => seek(c),
        key(e) { const { hits: h = [], hit } = c.state; const way = { ArrowDown: 1, ArrowUp: -1 }[e.key];
          if (!h.length) { if (e.key === "ArrowUp" && !t.value && c.state.last) { e.preventDefault(); fillComposer(c.$(".lr-composer"), c.state.last); return true; } return false; }
          if (way) { slash(c, h, (hit + way + h.length) % h.length); feel("tick"); } else if (e.key === "Enter" || e.key === "Tab") take(c, hit); else if (e.key === "Escape") slash(c); else return false; e.preventDefault(); return true; },
        send({ text, files }) { c.state.last = text; c.refresh(); c.emit("ask", { text, files, model: c.p.model || c.p.models[0]?.name || "" }); } });
    },
    methods: { busy: setBusy, ask },
  });

  /* ── answer ─────────────────────────────────────────────────────────── */
  async function* typed(text) { for (const w of text.match(/\S+\s*|\s+/g) || []) { yield w; await new Promise((r) => setTimeout(r, 18 + Math.random() * 34)); } }
  const say = async (c, src) => {
    const run = c.state.run = {}; const mine = () => c.state.run === run && c.el.isConnected; c.state.buf = ""; c.state.live = true; c.state.vote = ""; c.refresh(); let due = 0;
    try { for await (const x of typeof src === "string" ? (still() ? [src] : typed(src)) : src) { if (!mine()) return; c.state.buf += x; due ||= setTimeout(() => { due = 0; if (mine()) c.refresh(); }, 40); } } finally { clearTimeout(due); if (mine()) { c.state.live = false; c.refresh(); c.emit("done", { text: c.state.buf }); } }
  };
  const answerText = (c) => c.state.buf ?? (c.p.text || dedent(c.text()));
  const host = (u) => u.replace(/^https?:\/\/(www\.)?/, ""); const goes = (u) => /^(https?:|#|\/)/.test(u) && { href: u, target: /^http/.test(u) && "_blank", rel: "noopener" };
  const vote = (v) => (c, t) => { c.state.vote = c.state.vote === v ? "" : v; c.refresh(); animate(t, "bump", { ms: 300 }); c.emit("rate", c.state.vote); };
  define("answer", {
    props: { text: "", sources: list("title", "url", "quote"), typed: false },
    render(c) { const s = c.state; const t = answerText(c); const src = c.p.sources; const cites = src.length;
      return html`<div class="lr-md"${attrs({ "data-live": s.live, "aria-busy": s.live && "true" })}>${t ? markdown(t, { open: s.live, cites }) : html`<p class="lr-thinking">${s.live ? "Thinking" : "Ask something and the answer lands here."}</p>`}</div>
      ${!s.live && t && html`<div class="lr-answer-acts">${ibtn("copy", "Copy", { act: "copy", size: "sm" })}${ibtn("refresh-cw", "Try again", { act: "retry", size: "sm" })}${ibtn("thumbs-up", "Good answer", { act: "up", size: "sm", pressed: s.vote === "up" })}${ibtn("thumbs-down", "Bad answer", { act: "down", size: "sm", pressed: s.vote === "down" })}${cites > 0 && btn({ label: plural(cites, "source"), variant: "ghost", size: "sm", act: "sources", popup: "dialog" })}</div>`}`; },
    on: { "click [data-act]": acts({
      cite: (c, t) => { const s = c.p.sources[t.dataset.i]; pop(t, html`<p class="lr-title" size="sm">${s.title}</p>${s.quote && html`<p class="lr-sub">“${s.quote}”</p>`}${goes(s.url) && html`<a class="lr-meta"${attrs(goes(s.url))}>${host(s.url)}</a>`}`, { cls: "lr-cite-card", label: `Source ${+t.dataset.i + 1}`, align: "center" }); },
      sources: (c, t) => pop(t, c.p.sources.map((s, i) => html`<a class="lr-option"${attrs(goes(s.url) || {})}><i class="lr-cite">${i + 1}</i><span>${s.title}<small class="lr-meta lr-option-sub">${host(s.url)}</small></span></a>`).join(""), { label: "Sources" }),
      copy: async (c, t) => { if (!await copy(answerText(c))) return; t.innerHTML = icon("check"); animate(t, "pop"); wait(c, 1400, () => { t.innerHTML = icon("copy"); }); },
      retry: (c) => { const t = answerText(c); if (c.emit("retry")) say(c, t); }, up: vote("up"), down: vote("down"),
    }) },
    update: (c, ch) => { if (ch.has("text")) { Object.assign(c.state, { run: null, buf: undefined, live: false }); c.refresh(); } },
    setup: (c) => { if (c.p.typed && !still()) { const t = answerText(c); c.state.buf = ""; c.state.live = true; c.refresh(); return onSeen(c.el, () => say(c, t)); } },
    methods: { stream: say, stop: (c) => { c.state.run = null; c.state.live = false; c.refresh(); } },
  });

  /* ── toolcall ───────────────────────────────────────────────────────── */
  const parsed = (v) => { try { return JSON.parse(v); } catch { return v; } };
  const data = (v) => { const j = parsed(v); if (j === "" || j == null) return ""; if (typeof j !== "object") return html`<p>${j}</p>`; return !Array.isArray(j) && Object.values(j).every((x) => x === null || typeof x !== "object") ? html`<dl>${Object.entries(j).map(([k, x]) => html`<div><dt class="lr-mono">${k}</dt><dd>${String(x)}</dd></div>`)}</dl>` : html`<lr-code code="${JSON.stringify(j, null, 2)}"></lr-code>`; };
  const gist = (v) => { const j = parsed(v); return j && typeof j === "object" ? Object.values(j).filter((x) => typeof x !== "object").join(", ") : String(j); };
  const TOOL = { done: ["check", "mint", "Done"], error: ["x", "bad", "Failed"], ask: ["hand", "sun", "Needs your OK"], queued: ["clock", "", "Queued"], running: ["", "", "Running"] };
  const toolRun = (c) => { clearInterval(c.state.iv); if (c.p.status !== "running") return; const t0 = Date.now() - c.p.seconds * 1000; c.state.iv = setInterval(() => { c.state.s = (Date.now() - t0) / 1000; c.$(".lr-tool-time").firstChild.nodeValue = secs(c.state.s); }, 100); };
  const toolEnd = (status) => (c, result = "") => c.set({ status, seconds: c.state.s || c.p.seconds, result: typeof result === "string" ? result : JSON.stringify(result) });
  define("toolcall", {
    props: { name: "", status: oneOf("done", "running", "queued", "ask", "error"), args: "", result: "", seconds: 0, open: false }, reflect: ["open", "status"],
    render(c) { const p = c.p; const [ic, tone, word] = TOOL[p.status]; const more = Boolean(p.args || p.result);
      return html`<button type="button" class="lr-tool-head" aria-expanded="${String(p.open)}"${attrs({ "aria-controls": more && c.id("b"), "aria-disabled": !more && "true" })}><span class="lr-tool-mark"${attrs({ tone })} role="img" aria-label="${word}">${ic ? icon(ic) : raw('<i class="lr-spin"></i>')}</span><span class="lr-ellip"><b class="lr-mono">${p.name || "tool"}</b> <span class="lr-meta">${gist(p.args)}</span></span><span class="lr-meta lr-tab lr-tool-time">${p.status === "running" ? secs(c.state.s || p.seconds) : p.seconds && p.status !== "queued" ? secs(p.seconds) : ""}</span>${more && icon("chevron-down")}</button>
      ${more && html`<div class="lr-tool-body" id="${c.id("b")}"${attrs({ hidden: !p.open })}>${data(p.args)}${p.args && p.result && raw("<hr>")}${data(p.result)}</div>`}${p.status === "ask" && html`<div class="lr-tool-ask">${btn({ label: "Allow", tone: "accent", size: "sm", act: "allow" })}${btn({ label: "Don't", size: "sm", act: "deny", variant: "ghost" })}</div>`}`; },
    on: { "click .lr-tool-head": (e, t, c) => { if (!c.p.args && !c.p.result) return; height(c.el, () => { c.p.open = !c.p.open; c.refresh(); }); c.emit("toggle", c.p.open); }, "click [data-act=allow]": (e, t, c) => { c.set({ status: "running" }); c.emit("allow"); }, "click [data-act=deny]": (e, t, c) => { c.set({ status: "error", result: "You said no." }); c.emit("deny"); } },
    update: (c, ch) => { if (ch.has("status")) { toolRun(c); animate(c.$(".lr-tool-mark"), "pop", { bounce: .5 }); } },
    setup: (c) => { toolRun(c); return () => clearInterval(c.state.iv); },
    methods: { run: (c) => c.set({ status: "running", result: "", seconds: 0 }), finish: toolEnd("done"), fail: toolEnd("error") },
  });

  /* ── agent-plan ─────────────────────────────────────────────────────── */
  const plan = (c) => { const l = model(c, "steps"); if (c.state.from !== l) { c.state.from = l; c.state.plan = []; for (const s of l) { const n = { ...s, label: s.label.replace(/^>\s*/, ""), kids: [], took: s.time }; if (s.label[0] === ">" && c.state.plan.length) c.state.plan.at(-1).kids.push(n); else c.state.plan.push(n); } } return c.state.plan; };
  const planNext = (c) => { const l = plan(c); const v = c.p.value; if (v >= l.length) return; l[v].took ||= secs(c.state.t); Object.assign(c.state, { t: 0, sub: 0, bad: "" }); c.p.value = v + 1; c.refresh(); animate(c.$$(".lr-plan-mark")[v], "pop", { bounce: .5 }); const over = v + 1 === l.length; feel(over ? "success" : "tick"); c.emit(over ? "done" : "change", { value: v + 1 }); };
  const PLAN = { done: "Done", live: "In progress", paused: "Paused", bad: "Failed", next: "Not started" };
  define("agent-plan", {
    host: "lr-surface",
    props: { title: "The plan", steps: list("label", "note", "time"), value: 0, paused: false, auto: 0 },
    render(c) { const { p, state: s } = c; const l = plan(c); const v = clamp(p.value, 0, l.length); const over = v >= l.length; const here = s.bad ? "bad" : p.paused ? "paused" : "live";
      return html`<header class="lr-plan-head"><h3 class="lr-title" size="lg">${p.title}</h3>${l.length > 0 && html`<p class="lr-num" aria-label="${v} of ${l.length} done">${v}<em>/${l.length}</em></p>`}</header>
      ${l.length ? html`<ol class="lr-plan" role="list">${l.map((x, i) => { const st = i < v ? "done" : i === v ? here : "next"; const note = st === "bad" ? s.bad : x.note; return html`<li data-key="${x.id}" data-st="${st}"${attrs({ "aria-current": i === v && "step" })}><span class="lr-plan-mark" role="img" aria-label="${PLAN[st]}">${st === "done" ? icon("check") : st === "bad" ? icon("x") : i + 1}</span><div><b>${x.label}</b>${note && st !== "next" && html`<p class="lr-sub">${note}</p>`}${x.kids.length > 0 && i === v && html`<ul role="list">${x.kids.map((k, j) => html`<li${attrs({ "data-on": j < (s.sub || 0) })}>${k.label}</li>`)}</ul>`}</div><span class="lr-meta lr-tab" data-t>${i < v ? x.took : i === v ? secs(s.t || 0) : ""}</span></li>`; })}</ol>` : empty({ icon: "list-checks", title: "No plan yet", text: "Winging it is also a strategy." })}
      ${!over && (s.bad ? btn({ label: "Try again", icon: "rotate-cw", tone: "accent", act: "again" }) : btn({ label: p.paused ? "Carry on" : "Pause", icon: p.paused ? "play" : "pause", act: "pause" }))}`; },
    on: { "click [data-act]": acts({ pause: (c) => { c.set({ paused: !c.p.paused }); c.emit(c.p.paused ? "pause" : "resume"); }, again: (c) => { Object.assign(c.state, { bad: "", t: 0, sub: 0 }); c.refresh(); c.emit("retry", c.p.value); } }) },
    setup: (c) => every(100, () => { const { p, state: s } = c; const x = plan(c)[p.value]; if (!x || p.paused || s.bad) return; s.t = (s.t || 0) + .1; c.$("[data-st=live] [data-t]").firstChild.nodeValue = secs(s.t); if (!p.auto) return; const k = Math.min(x.kids.length, Math.floor((s.t / p.auto) * (x.kids.length + 1))); if (k !== (s.sub || 0)) { s.sub = k; c.refresh(); } if (s.t >= p.auto) planNext(c); }),
    methods: { next: planNext, step: (c, n) => { c.state.sub = n; c.refresh(); }, fail: (c, why = "Something went wrong") => { c.state.bad = why; feel("error"); c.refresh(); } },
  });

  /* ── voice ──────────────────────────────────────────────────────────── */
  const blob = (r, lv, t, k) => { const n = 40; const pt = Array.from({ length: n }, (_, i) => { const a = (i / n) * 6.2832; const q = r * (1 + lv * (.2 * Math.sin(a * 3 + t * 2.1 + k) + .13 * Math.sin(a * 5 - t * 3.3 + k * 2) + .07 * Math.sin(a * 8 + t * 5)) + .03 * Math.sin(a * 2 + t + k)); return [100 + Math.cos(a) * q, 100 + Math.sin(a) * q]; }); const mid = (a, b) => `${((a[0] + b[0]) / 2).toFixed(1)} ${((a[1] + b[1]) / 2).toFixed(1)}`; return `M${mid(pt[n - 1], pt[0])}${pt.map((p, i) => `Q${p[0].toFixed(1)} ${p[1].toFixed(1)} ${mid(p, pt[(i + 1) % n])}`).join("")}Z`; };
  const SIZES = [70, 61, 50];
  const listen = async (c) => { /* the microphone is only ever asked for from a press */
    const s = c.state; const run = s.run = {};
    try {
      const st = await navigator.mediaDevices.getUserMedia({ audio: true }); const stop = () => st.getTracks().forEach((t) => t.stop()); if (s.run !== run) return stop();
      const ac = new AudioContext(); const an = ac.createAnalyser(); an.fftSize = 512; ac.createMediaStreamSource(st).connect(an); const buf = new Uint8Array(512);
      s.mic = { level: () => { an.getByteTimeDomainData(buf); return Math.min(1, Math.sqrt(buf.reduce((a, b) => a + (b - 128) ** 2, 0) / 512) / 26); }, stop: () => { stop(); ac.close(); } };
      const SR = window.SpeechRecognition || window.webkitSpeechRecognition; if (!SR) return; const r = s.sr = new SR(); Object.assign(r, { continuous: true, interimResults: true, lang: document.documentElement.lang, onresult: (e) => { s.said = [...e.results].map((x) => x[0].transcript).join(""); c.refresh(); } }); r.start();
    } catch { /* no microphone: the script speaks instead */ } };
  const hush = (s) => { s.run = null; s.mic?.stop(); s.sr?.stop(); s.mic = s.sr = null; };
  const talk = (c, on) => { const s = c.state; if (Boolean(s.on) === on) return; s.on = on; if (on) { s.said = ""; s.t0 = Date.now(); s.words = c.p.script.split(/\s+/).filter(Boolean); feel("open"); listen(c); c.emit("start"); } else { hush(s); feel("close"); c.emit("stop", { text: s.said, seconds: (Date.now() - s.t0) / 1000 }); } c.refresh(); };
  define("voice", {
    host: "lr-surface",
    props: { title: "Hold to talk", script: "" },
    render(c) { const s = c.state; return html`<div class="lr-voice"><button type="button" class="lr-orb" data-feel="none" aria-pressed="${String(Boolean(s.on))}" aria-label="${s.on ? "Stop listening" : c.p.title}"><svg class="lr-orb-art" viewBox="0 0 200 200" aria-hidden="true">${SIZES.map((r, i) => html`<path d="${blob(r, .25, 0, i * 2)}"/>`)}</svg>${icon(s.on ? "square" : "mic", { fill: s.on })}</button>
      <div class="lr-voice-text"><p class="lr-title" size="lg" aria-live="polite">${s.said || (s.on ? html`<em>Listening</em>` : c.p.title)}</p><div class="lr-so-wave" aria-hidden="true" data-own></div><p class="lr-meta lr-tab" data-clock>${s.on ? clock((Date.now() - s.t0) / 1000) : "Or tap, if holding is a commitment"}</p></div></div>`; },
    setup(c) {
      const s = c.state; const orb = c.$(".lr-orb"); const paths = c.$$("path").slice(0, 3); const wave = c.$(".lr-so-wave"); wave.innerHTML = "<i></i>".repeat(48); const bars = [...wave.children]; const hist = Array(48).fill(0); let lv = 0; let acc = 0; let down = 0; let was = false;
      const press = () => { was = Boolean(s.on); down = Date.now(); talk(c, true); }; const up = () => { if (down && (was || Date.now() - down > 320)) talk(c, false); down = 0; };
      c.on(orb, "pointerdown", (e) => { if (e.button) return; orb.setPointerCapture(e.pointerId); press(); }); c.on(orb, "pointerup", up); c.on(orb, "pointercancel", up);
      c.on(orb, "keydown", (e) => { if (e.key !== " " && e.key !== "Enter") return; e.preventDefault(); if (!e.repeat) press(); }); c.on(orb, "keyup", (e) => { if (e.key === " " || e.key === "Enter") { e.preventDefault(); up(); } });
      c.cleanup(loop(c.el, (dt, t) => { const want = !s.on ? 0 : s.mic ? s.mic.level() : Math.max(0, .55 + .45 * Math.sin(t * 9) * Math.sin(t * 3.1)) * (Math.sin(t * 1.3) > -.75 ? 1 : .1); lv += (want - lv) * Math.min(1, dt * (want > lv ? 18 : 7)); paths.forEach((p, i) => p.setAttribute("d", blob(SIZES[i] * (1 + lv * [.2, .13, .05][i]), .25 + lv * 1.1, t * (1 + i * .2), i * 2))); acc += dt; if (acc > .05) { acc = 0; hist.push(lv); hist.shift(); bars.forEach((b, i) => { b.style.scale = `1 ${Math.max(.1, hist[i] * (.7 + .3 * Math.sin(i * 1.7)))}`; }); } }));
      c.cleanup(every(210, () => { if (!s.on) return; if (!s.mic && s.words.length && Date.now() - s.t0 > 500) s.said = `${s.said} ${s.words.shift()}`.trim(); c.refresh(); }));
      c.cleanup(onVisible(c.el, (v) => { if (!v) talk(c, false); })); return () => { s.on = false; hush(s); };
    },
    methods: { start: (c) => talk(c, true), stop: (c) => talk(c, false) },
  });
};
