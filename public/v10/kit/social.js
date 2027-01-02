/* Shared mechanics for conversation: relative times, linked text, the message
   composer, reactions, portraits, a picture viewer. */
import { html, raw, esc, attrs, cx, uid } from "../core/element.js";
import { btn, ibtn, icon, media } from "./parts.js";
import { openPanel, openModal, toast } from "../core/overlay.js";
import { animate, still, unit } from "../core/motion.js";
import { feel } from "../core/feel.js";
import { roving } from "../core/input.js";
import { hash, TONES, date, time, isoDay } from "../core/format.js";

/** model(c, "items", map): an editable copy of a list prop, rebuilt when the prop changes */
export const model = (c, key, map = (x) => x) => { const s = c.state; if (s[`src:${key}`] !== c.p[key]) { s[`src:${key}`] = c.p[key]; s[key] = c.p[key].map((x, i) => ({ id: uid("m"), ...x, ...map(x, i) })); } return s[key]; };
/** acts({like(c, el, e)}): one delegated click map keyed by data-act */
export const acts = (map) => (e, t, c) => map[t.dataset.act]?.(c, t, e);
export const ofId = (list, t) => list.find((x) => x.id === t.closest("[data-key]").dataset.key);
export const undo = (text, run, ic = "archive") => toast({ text, icon: ic, action: { label: "Undo", run } });

/* ── time: "5m", "2h", "3d", "09:41", ISO or any words ──────────────── */
const UNIT = { s: 1 / 60, m: 1, min: 1, h: 60, d: 1440, w: 10080, mo: 43200, y: 525600 };
export function when(v) {
  const s = String(v ?? "").trim(); const m = s.match(/^(\d+)\s*(s|min|mo|m|h|d|w|y)(?:\s*ago)?$/i);
  if (m) return { mins: m[1] * UNIT[m[2].toLowerCase()], label: s };
  const d = /^\d{4}-\d\d/.test(s) && new Date(s);
  if (d && !Number.isNaN(+d)) { const mins = (Date.now() - d) / 6e4; return { mins, label: mins < 60 ? `${Math.max(1, Math.round(mins))}m` : isoDay(d) === isoDay(new Date()) ? time(d) : date(d, mins < 10080 ? { weekday: "short" } : { day: "numeric", month: "short" }) }; }
  return { mins: !s || /^(now|just now)$/i.test(s) ? 0 : /^yesterday/i.test(s) ? 1440 : /^\d{1,2}[:.]\d\d/.test(s) ? 60 : 20160, label: s };
}
export const dayGroup = (v) => { const { mins } = when(v); return mins < 1440 ? "Today" : mins < 2880 ? "Yesterday" : mins < 10080 ? "This week" : "Earlier"; };

/* ── text: escaped, with links, @people and #topics ─────────────────── */
export const rich = (s) => raw(String(s ?? "").split(/(https?:\/\/[^\s]*[^\s.,;:!?)]|(?<![\w&])[@#][\p{L}\p{N}_]+(?:[.-][\p{L}\p{N}_]+)*)/u).map((x, i) => (i % 2 === 0 ? esc(x).replace(/\n/g, "<br>") : x[0] === "h" ? `<a href="${esc(x)}" target="_blank" rel="noopener">${esc(x.replace(/^https?:\/\/(www\.)?/, ""))}</a>` : `<a class="lr-mention" href="#${encodeURIComponent(x.slice(1))}" data-act="mention">${esc(x)}</a>`)).join(""));
export const mention = (c, t, e) => { e.preventDefault(); c.emit("mention", t.textContent); };
/** pic("art:hills" | url | "") */
export const pic = (src, alt = "", o = {}) => (/^art:/.test(src) ? media("", alt, { kind: src.slice(4).split("/")[0], seed: src, ...o }) : media(src, alt, o));

/* ── throwaway glass panels ─────────────────────────────────────────── */
/** pop(anchor, markup, opts) -> {el, close}, or null when it was open (toggles) */
export function pop(anchor, markup, { cls = "", role = "dialog", label = "", ...o } = {}) {
  if (anchor.__pop) { anchor.__pop.close(); return null; }
  const el = Object.assign(document.createElement("div"), { className: cls, innerHTML: String(markup) }); el.setAttribute("role", role); el.setAttribute("aria-label", label);
  (anchor.closest("dialog") || document.body).append(el);
  const close = openPanel(el, anchor, { ...o, onClose: () => { el.remove(); setTimeout(() => { anchor.__pop = null; }); } });
  return anchor.__pop = { el, close };
}
/** choose(anchor, [{label, sub, icon, on}], pick(i)) radio menu */
export function choose(anchor, items, pick, o = {}) {
  const p = pop(anchor, items.map((x, i) => html`<button type="button" class="lr-option" role="menuitemradio" aria-checked="${String(Boolean(x.on))}" data-i="${i}"><span>${x.label}${x.sub && html`<small class="lr-meta lr-option-sub">${x.sub}</small>`}</span>${x.on && icon("check")}</button>`).join(""), { role: "menu", focus: "none", ...o }); if (!p) return;
  roving(p.el, ".lr-option", { axis: "y", current: "[aria-checked=true]" }); p.el.querySelector("[tabindex='0']")?.focus({ preventScroll: true });
  p.el.addEventListener("click", (e) => { const t = e.target.closest(".lr-option"); if (t) { p.close(); pick(+t.dataset.i); } });
}

/* ── reactions ──────────────────────────────────────────────────────── */
export const REACT = { love: ["heart", "pink", "Love"], like: ["thumbs-up", "sky", "Like"], laugh: ["smile", "sun", "Haha"], fire: ["flame", "rust", "Fire"], party: ["party-popper", "plum", "Celebrate"], sad: ["frown", "teal", "Sad"] };
export const reactMark = (k) => { const [ic, tone] = REACT[k] || [k, "sky"]; return html`<span class="lr-react" tone="${tone}" aria-hidden="true">${icon(ic, { fill: k === "love" })}</span>`; };
export const reactName = (k) => REACT[k]?.[2] || k;
/** "love 2, fire!" -> [{k:"love", n:2}, {k:"fire", n:1, mine:true}] */
export const parseReacts = (s) => String(s || "").split(",").map((x) => x.trim().match(/^([\w-]+)\s*(\d*)\s*(!?)$/)).filter(Boolean).map((m) => ({ k: m[1], n: +m[2] || 1, mine: Boolean(m[3]) }));
export const toggleReact = (list, k) => { let r = list.find((x) => x.k === k); if (!r) list.push(r = { k, n: 0, mine: false }); r.mine = !r.mine; r.n += r.mine ? 1 : -1; if (r.n < 1) list.splice(list.indexOf(r), 1); return r.mine; };
export function reactPicker(anchor, pick, { mine = [], side = "top", align = "center" } = {}) {
  const p = pop(anchor, Object.keys(REACT).map((k) => html`<button type="button" class="lr-react-opt" data-k="${k}" aria-label="${reactName(k)}" aria-pressed="${String(mine.includes(k))}">${reactMark(k)}</button>`).join(""), { cls: "lr-react-pick", role: "group", label: "Pick a reaction", side, align });
  if (!p) return; roving(p.el, ".lr-react-opt", { axis: "x" });
  [...p.el.children].forEach((o, i) => animate(o.firstElementChild, [{ transform: "translateY(14px) scale(.3)", opacity: 0 }, { transform: "none", opacity: 1 }], { bounce: .5, ms: 480, delay: i * 28 }));
  p.el.addEventListener("click", (e) => { const t = e.target.closest("[data-k]"); if (t) { p.close(); pick(t.dataset.k); } });
}
/** burst(el, "love"): a handful of marks fly up from el */
export function burst(el, k = "love", n = 7) {
  feel("success"); if (still() || !el) return;
  const r = el.getBoundingClientRect(); const box = Object.assign(document.createElement("div"), { className: "lr-burst-box", popover: "manual", innerHTML: Array.from({ length: n }, () => reactMark(k)).join("") }); box.setAttribute("aria-hidden", "true"); document.body.append(box); box.showPopover();
  const to = (x, y, s, rot = 0) => `translate(calc(-50% + ${x}px), calc(-50% + ${y}px)) scale(${s}) rotate(${rot}deg)`;
  Promise.all([...box.children].map((b, i) => { const a = -Math.PI / 2 + ((i - (n - 1) / 2) / n) * 2.3; const d = (46 + (i % 3) * 22) * unit(); const x = Math.cos(a) * d; const y = Math.sin(a) * d; b.style.cssText = `left:${r.left + r.width / 2}px;top:${r.top + r.height / 2}px`; return b.animate([{ transform: to(0, 0, .2), opacity: 1 }, { transform: to(x, y, .8 + (i % 2) * .35, x / 2), opacity: 1, offset: .55 }, { transform: to(x * 1.15, y * .9 + 26, .4), opacity: 0 }], { duration: 760, easing: "cubic-bezier(.15,.8,.3,1)", fill: "forwards" }).finished.catch(() => {}); })).then(() => box.remove());
}
/** heart that fills, with a count */
export const likeBtn = (on, n, o = {}) => btn({ variant: "ghost", cls: "lr-like", size: "sm", pressed: on, act: o.act || "like", i: o.i, aria: `Like, ${o.text || n}`, feel: "none", body: html`${icon("heart", { fill: on })}${n ? html`<span>${o.text || n}</span>` : ""}` });
export const followBtn = (on, o = {}) => btn({ label: on ? "Following" : "Follow", icon: on && "check", variant: on ? "soft" : "solid", tone: on ? "mint" : o.tone, size: o.size || "sm", act: "follow", aria: `${on ? "Following" : "Follow"} ${o.name || ""}`.trim(), cls: "lr-follow" });

/* ── composer ───────────────────────────────────────────────────────── */
const EMOJI = [..."😀😂🥹😍😎🤔😴😭🤯👍👎👏🙏🙌💪👋🤝🔥✨🎉💯👀🚀🍕"];
/** composer({placeholder, label, attach, emoji, send, tools, cls}) */
export const composer = (o = {}) => html`<div class="${cx("lr-composer", o.cls ?? "lr-control")}" data-key="composer"><div class="lr-composer-tray" data-own hidden></div><textarea rows="1" placeholder="${o.placeholder}" aria-label="${o.label || o.placeholder}"></textarea><div class="lr-composer-tools">${o.attach && html`${ibtn("plus", "Attach files", { act: "attach", size: "sm" })}<input type="file" multiple hidden aria-label="Files">`}${o.emoji && ibtn("smile", "Emoji", { act: "emoji", size: "sm", popup: "dialog" })}${o.tools}${btn({ icon: "arrow-up", aria: o.send || "Send", tone: "accent", size: "sm", act: "send", disabled: true, cls: "lr-composer-send", feel: "none" })}</div></div>`;
const tray = (box) => { const t = box.querySelector(".lr-composer-tray"); t.hidden = !box.__files?.length; t.innerHTML = (box.__files || []).map((f, i) => html`<span class="lr-attach">${f.url ? html`<img src="${f.url}" alt="">` : icon("file-text")}<span>${f.name}</span>${ibtn("x", `Remove ${f.name}`, { act: "unattach", i, size: "sm" })}</span>`).join(""); };
export function syncComposer(box) { const t = box.querySelector("textarea"); if (!box.hasAttribute("data-busy")) box.querySelector("[data-act=send]").disabled = !(t.value.trim() || box.__files?.length); if (!CSS.supports("field-sizing", "content")) { t.style.height = "auto"; t.style.height = `${t.scrollHeight}px`; } }
const addFiles = (box, files) => { if (!files.length) return; (box.__files ||= []).push(...[...files].map((f) => ({ name: f.name, size: f.size, type: f.type, file: f, url: f.type.startsWith("image/") ? URL.createObjectURL(f) : "" }))); tray(box); syncComposer(box); feel("drop"); };
export const fillComposer = (box, text = "") => { const t = box.querySelector("textarea"); t.value = text; syncComposer(box); t.focus(); t.setSelectionRange(text.length, text.length); };
/** composing(c, {send({text, files}, box), key(e, box), input(box)}): wires every composer inside c */
export function composing(c, { send, key, input }) {
  const box = (e) => { const b = e.target.closest?.(".lr-composer"); return b && c.el.contains(b) ? b : null; };
  const fire = (b) => { const t = b.querySelector("textarea"); const text = t.value.trim(); const files = b.__files || []; if (b.hasAttribute("data-busy") || !(text || files.length)) return; if (send({ text, files }, b) === false) return; t.value = ""; b.__files = []; tray(b); syncComposer(b); feel("drop"); };
  const on = (type, fn) => c.on(c.el, type, (e) => { const b = box(e); if (b) fn(e, b); });
  on("input", (e, b) => { syncComposer(b); input?.(b); });
  on("keydown", (e, b) => { if (!e.target.matches("textarea") || e.isComposing || key?.(e, b) || e.defaultPrevented || e.key !== "Enter" || e.shiftKey) return; e.preventDefault(); fire(b); });
  on("click", (e, b) => {
    const t = e.target.closest("[data-act]"); const area = b.querySelector("textarea"); if (!t) { if (!e.target.closest("button,a")) area.focus(); return; }
    ({ send: () => fire(b), attach: () => b.querySelector("[type=file]").click(),
      unattach: () => { URL.revokeObjectURL(b.__files.splice(+t.dataset.i, 1)[0].url); tray(b); syncComposer(b); area.focus(); },
      emoji: () => { const p = pop(t, EMOJI.map((x) => `<button type="button" class="lr-emoji-opt">${x}</button>`).join(""), { cls: "lr-emoji-pick", label: "Emoji", side: "top", align: "end" }); if (!p) return; roving(p.el, "button"); p.el.addEventListener("click", (ev) => { const o = ev.target.closest("button"); if (!o) return; area.setRangeText(o.textContent, area.selectionStart, area.selectionEnd, "end"); syncComposer(b); p.close(); area.focus(); }); },
    })[t.dataset.act]?.();
  });
  on("change", (e, b) => { if (e.target.type !== "file") return; e.stopPropagation(); addFiles(b, e.target.files); e.target.value = ""; b.querySelector("textarea").focus(); });
  on("paste", (e, b) => { const f = e.clipboardData?.files; if (f?.length && b.querySelector("[type=file]")) { e.preventDefault(); addFiles(b, f); } });
  const target = () => c.$(".lr-composer:has([type=file])");
  c.on(c.el, "dragover", (e) => { if (e.dataTransfer?.types.includes("Files") && target()) { e.preventDefault(); target().setAttribute("data-drop", ""); } });
  c.on(c.el, "dragleave", (e) => { if (!c.el.contains(e.relatedTarget)) target()?.removeAttribute("data-drop"); });
  c.on(c.el, "drop", (e) => { const b = target(); if (b?.hasAttribute("data-drop")) { e.preventDefault(); b.removeAttribute("data-drop"); addFiles(b, e.dataTransfer.files); } });
}

/* ── portraits: who is on camera when there is no camera ────────────── */
const INK = 'stroke="var(--art-ink)" stroke-width="3.5" stroke-linejoin="round" stroke-linecap="round"';
const at = (d, fill) => `<path d="${d}" fill="${fill}" ${INK}/>`;
/* each: [behind the head, in front of it] */
const HAIR = [
  (h) => ["", at("M149 130Q138 66 200 62Q262 66 251 130Q243 102 216 97Q176 104 149 130Z", h)],
  (h) => [at("M136 186Q118 58 200 56Q282 58 264 186Q250 198 236 186V110H164V186Q150 198 136 186Z", h), at("M150 126Q152 76 200 74Q248 76 250 126Q226 101 200 101T150 126Z", h)],
  (h) => [`<circle cx="200" cy="48" r="25" fill="${h}" ${INK}/>`, at("M149 126Q142 66 200 64Q258 66 251 126Q240 92 200 92T149 126Z", h)],
  (h) => ["", [[154, 112, 20], [162, 86, 22], [184, 70, 23], [212, 68, 23], [236, 84, 22], [246, 110, 20]].map(([x, y, r]) => `<circle cx="${x}" cy="${y}" r="${r}" fill="${h}" ${INK}/>`).join("")],
  (h) => ["", at("M151 132Q154 190 200 193Q246 190 249 132Q243 158 224 153Q200 145 176 153Q157 158 151 132Z", h)],
  (h) => [at("M132 246Q112 58 200 54Q288 58 268 246Z", h), at("M149 138Q142 70 200 68Q194 104 149 138ZM251 138Q258 70 200 68Q206 104 251 138Z", h)],
];
export function portrait(name) {
  const h = hash(`${name}~`); const t = [...TONES]; const tone = (n) => t.splice(n % t.length, 1)[0]; const [bg, cloth, hair, disc] = [h, h >>> 3, h >>> 6, h >>> 9].map(tone);
  const [st, sp, sm] = [["rust", 34, "paper"], ["sun", 44, "paper"], ["pink", 26, "paper"], ["rust", 62, "ink"]][(h >>> 7) % 4]; const skin = `color-mix(in oklab, var(--${st}) ${sp}%, var(--art-${sm}))`;
  const [back, front] = HAIR[(h >>> 4) % HAIR.length]((h >>> 11) % 3 ? "var(--art-ink)" : `var(--${hair})`); const eye = (r, at2 = "") => [181, 219].map((x) => `<circle cx="${x}" cy="130" r="${r}" ${at2}/>`).join("");
  return raw(`<svg class="lr-portrait" viewBox="0 0 400 300" preserveAspectRatio="xMidYMid slice" aria-hidden="true" style="--blink:${(h % 40) / 10}s"><rect x="-400" y="-300" width="1200" height="900" fill="color-mix(in oklab, var(--${bg}) 52%, var(--art-paper))"/><circle cx="${200 + ((h % 5) - 2) * 26}" cy="150" r="128" fill="color-mix(in oklab, var(--${disc}) 62%, var(--art-paper))"/>${back}${at("M178 172V214Q200 236 222 214V172Z", skin)}${at("M66 420V300Q72 226 172 207Q200 240 228 207Q328 226 334 300V420Z", `var(--${cloth})`)}<g class="lr-portrait-head"><ellipse cx="200" cy="130" rx="50" ry="60" fill="${skin}" ${INK}/>${front}<g class="lr-portrait-eyes" fill="var(--art-ink)">${eye(4.6)}</g>${(h >>> 13) % 3 ? "" : `<g fill="none" ${INK}>${eye(14)}<path d="M195 128Q200 124 205 128"/></g>`}<path d="M200 134Q205 146 198 147" fill="none" ${INK}/><path class="lr-portrait-mouth" d="M188 160Q200 170 212 160Q200 164 188 160Z" fill="var(--art-ink)" ${INK}/></g></svg>`);
}

/** viewer([{src, alt}], i): full-size pictures in a modal, arrows to move */
export function viewer(items, i = 0) {
  const d = Object.assign(document.createElement("dialog"), { className: "lr-so-viewer" }); d.setAttribute("aria-label", "Pictures"); document.body.append(d);
  const draw = () => { d.innerHTML = String(html`${pic(items[i].src, items[i].alt || `Picture ${i + 1}`)}<div class="lr-between"><span class="lr-label lr-tab" aria-live="polite">${i + 1} of ${items.length}</span><span class="lr-cluster" style="--g:4px">${items.length > 1 && html`${ibtn("chevron-left", "Previous", { act: "-1", cls: "lr-mirror" })}${ibtn("chevron-right", "Next", { act: "1", cls: "lr-mirror" })}`}${ibtn("x", "Close", { act: "x" })}</span></div>`); };
  const go = (n) => { if (items.length < 2) return; i = (i + n + items.length) % items.length; draw(); animate(d.firstElementChild, [{ transform: `translateX(${n * 40}px)`, opacity: 0 }, { transform: "none", opacity: 1 }], { ms: 320 }); d.querySelector(`[data-act="${n}"]`).focus(); feel("tick"); };
  draw(); const close = openModal(d, { onClose: () => d.remove() });
  d.onclick = (e) => { const a = e.target.closest("[data-act]")?.dataset.act; if (a === "x") close(); else if (a) go(+a); };
  d.onkeydown = (e) => { const f = getComputedStyle(d).direction === "rtl" ? -1 : 1; if (e.key === "ArrowRight") go(f); if (e.key === "ArrowLeft") go(-f); };
}
