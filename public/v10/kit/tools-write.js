/* Two places to write: a rich text editor and a code editor. */
import { html, attrs, oneOf } from "../core/element.js";
import { icon, ibtn } from "./parts.js";
import { tool, toolbar, past, mod, choose } from "./tools.js";
import { clean, safeUrl, leaf, mark, recall, caret, range, toggle, state, setBlock, heal } from "./tools-text.js";
import { paint, LANGS } from "./tools-code.js";
import { openPanel, closePanel, isPanelOpen, toast } from "../core/overlay.js";
import { roving, match, copy, debounce } from "../core/input.js";
import { picker } from "./controls.js";
import { num } from "../core/format.js";
import { feel } from "../core/feel.js";

const MARKS = [["strong", "bold", "Bold"], ["em", "italic", "Italic"], ["s", "strikethrough", "Strike"], ["code", "code", "Code"], ["a", "link", "Link"]];
const BLOCKS = [["p", "pen-line", "Text", "Just start typing"], ["h2", "type", "Heading", "#"], ["h3", "heading", "Subheading", "##"], ["ul", "list", "Bullets", "-"], ["ol", "list-ordered", "Numbers", "1."], ["blockquote", "quote", "Quote", ">"], ["pre", "square-code", "Code block", "```"], ["hr", "minus", "Divider", "---"]];
const STARTS = { "#": "h2", "##": "h3", "-": "ul", "*": "ul", "1.": "ol", ">": "blockquote", "```": "pre" };
const read = (root) => { const h = root.innerHTML.replace(/\u200b/g, ""); return root.textContent.trim() || root.querySelector("hr,li") ? h : ""; };

export const editor = {
  host: "lr-surface",
  props: { value: "", placeholder: "Say something. Type / for blocks.", label: "Document", name: "", tall: 0 },
  render: (c) => html`<div class="lr-write" data-own contenteditable="true" role="textbox" aria-multiline="true" aria-label="${c.p.label}" spellcheck="true"${attrs({ style: c.p.tall && `min-height:${c.p.tall / 16}rem` })}></div><p class="lr-write-ghost" aria-hidden="true">${c.p.placeholder}</p>
    <footer class="lr-between lr-write-foot"><span class="lr-meta lr-tab" data-own></span>${toolbar("Blocks", BLOCKS.slice(1, 6).map(([k, i, l]) => tool(i, l, "block", { cls: `lr-b-${k}` })))}</footer>
    <div class="lr-ed-bubble" popover="manual" role="toolbar" aria-label="Format">${MARKS.map(([k, i, l]) => tool(i, l, "mark", { cls: `lr-m-${k}`, pressed: false }))}<form class="lr-ed-bubble-link" hidden><input type="text" inputmode="url" aria-label="Link address" placeholder="Paste a link" autocomplete="off">${ibtn("check", "Save link", { size: "sm", type: "submit" })}${tool("unlink", "Remove link", "unlink")}</form></div>
    <div class="lr-ed-slash" popover="manual" role="listbox" aria-label="Insert"></div>${c.p.name && html`<input type="hidden" name="${c.p.name}" value="${c.p.value}">`}`,
  on: {
    "click [data-act=mark]": (e, t, c) => c.state.mark(MARKS.find((m) => t.classList.contains(`lr-m-${m[0]}`))[0]),
    "click [data-act=block]": (e, t, c) => { c.state.focus(); c.state.block(BLOCKS.find((m) => t.classList.contains(`lr-b-${m[0]}`))[0]); },
    "click [data-act=unlink]": (e, t, c) => c.state.link(""), "submit .lr-ed-bubble-link": (e, t, c) => { e.preventDefault(); e.stopPropagation(); c.state.link(t.querySelector("input").value); },
    /* a toolbar must not steal the selection */
    "pointerdown .lr-tools, .lr-ed-bubble": (e) => { if (!e.target.closest("input")) e.preventDefault(); },
  },
  setup: (c) => {
    const s = c.state; const root = c.$(".lr-write"); const bubble = c.$(".lr-ed-bubble"); const slash = c.$(".lr-ed-slash"); const form = c.$(".lr-ed-bubble-link"); let keep = null; let pk = null; let pointer = false;
    root.innerHTML = clean(c.p.value || c.nodes("").map((n) => n.outerHTML ?? n.nodeValue).join("")); heal(root);
    const snap = past(() => root.innerHTML, (h) => { const m = mark(root); root.innerHTML = h; recall(root, m); }, () => {});
    const count = () => { const t = root.innerText.trim(); const n = t ? t.split(/\s+/).length : 0; c.$(".lr-write-foot .lr-meta").textContent = `${num(n)} ${n === 1 ? "word" : "words"}${n > 250 ? `, ${Math.round(n / 230)} min read` : ""}`; c.el.toggleAttribute("data-empty", !root.textContent && root.children.length === 1 && root.firstElementChild.nodeName === "P"); };
    const later = debounce(() => snap.push(), 350); s.value = read(root);
    const done = (now) => { heal(root); count(); if (now) { later.cancel(); snap.push(); } else later(); const v = read(root); if (v !== s.value) { s.value = v; c.set({ value: v }); c.emit("input"); } };
    s.focus = () => { if (!range(root)) { root.focus(); if (!range(root)) caret(root.lastElementChild, true); } };
    s.mark = (k) => { if (k === "a") { const a = state(root).a; keep = mark(root); form.hidden = false; bubble.toggleAttribute("data-link", true); form.querySelector("input").value = a?.getAttribute("href") || ""; form.querySelector("[data-act=unlink]").hidden = !a; form.querySelector("input").focus(); return; } toggle(root, k); done(true); show(); feel("toggle"); };
    s.link = (v) => { const u = safeUrl(v); if (v && !u) { toast({ text: "That does not look like a link", tone: "sun" }); return; } root.focus(); recall(root, keep); if (u) toggle(root, "a", { href: u }); else { const a = state(root).a; if (a) { const m = mark(root); a.replaceWith(...a.childNodes); recall(root, m); } } plain(); done(true); show(); };
    s.block = (k) => { if (k === "hr") { const b = leaf(root, range(root)?.startContainer); let top = b; while (top.parentElement !== root) top = top.parentElement; const hr = document.createElement("hr"); const p = document.createElement("p"); p.append(document.createElement("br")); if (b.textContent) top.after(hr, p); else { top.before(hr); if (top.nodeName === "P") { top.replaceWith(p); } else top.after(p); } caret(p); } else setBlock(root, k); done(true); light(); feel("select"); };
    const plain = () => { form.hidden = true; bubble.removeAttribute("data-link"); };
    const light = () => { const x = state(root); for (const [k] of MARKS) c.$(`.lr-m-${k}`).setAttribute("aria-pressed", String(Boolean(x[k]))); for (const [k] of BLOCKS.slice(1, 6)) { const b = c.$(`.lr-b-${k}`); if (x.block === k) b.setAttribute("aria-pressed", "true"); else b.removeAttribute("aria-pressed"); } };
    const box = { getBoundingClientRect: () => { const r = range(root); return r ? (r.getClientRects().length ? r.getBoundingClientRect() : leaf(root, r.startContainer).getBoundingClientRect()) : root.getBoundingClientRect(); } };
    const show = () => { const r = range(root); light(); if (!r || r.collapsed || !r.toString().trim() || pointer) { if (!bubble.contains(document.activeElement)) { closePanel(bubble); plain(); } return; } if (isPanelOpen(bubble)) { closePanel(bubble); } plain(); openPanel(bubble, box, { side: "top", align: "center", manual: true, focus: "none", quiet: true }); };
    c.cleanup(roving(bubble, "button", { axis: "x" })); c.cleanup(roving(c.$(".lr-tools"), "button", { axis: "x" }));
    c.on(document, "selectionchange", () => { if (root.isConnected && (document.activeElement === root || isPanelOpen(bubble))) show(); });
    c.on(root, "pointerdown", () => { pointer = true; }); c.on(window, "pointerup", () => { if (pointer) { pointer = false; setTimeout(show); } });
    c.on(c.el, "focusout", (e) => { if (!c.el.contains(e.relatedTarget)) { closePanel(bubble); close(); if (s.value !== s.sent) { s.sent = s.value; c.emit("change"); } } });
    /* slash menu */
    const close = () => { closePanel(slash); pk?.stop(); pk = null; };
    const offer = () => {
      const r = range(root); const b = r && leaf(root, r.startContainer); const t = b?.textContent || ""; const m = r?.collapsed && b.nodeName !== "PRE" && t.match(/^\/([\w ]*)$/); if (!m) return close();
      const hits = BLOCKS.filter((k) => match(m[1], k[2])); if (!hits.length) return close();
      slash.innerHTML = hits.map(([k, i, l, n]) => html`<div class="lr-option" role="option" aria-selected="false" data-k="${k}">${icon(i)}<span>${l}</span>${k !== "p" && html`<span class="lr-meta lr-mono">${n}</span>`}</div>`).join("");
      if (!isPanelOpen(slash)) { openPanel(slash, box, { manual: true, focus: "none" }); pk = picker(root, slash, { pick: (o) => { const q = leaf(root, range(root)?.startContainer); q.replaceChildren(document.createElement("br")); caret(q); close(); if (o.dataset.k !== "p") s.block(o.dataset.k); else done(true); } }); } pk.active(slash.firstElementChild);
    };
    c.on(slash, "pointerdown", (e) => e.preventDefault());
    c.on(root, "input", (e) => {
      e.stopPropagation(); const r = range(root); const b = r && leaf(root, r.startContainer);
      if (b && r.collapsed && e.data) {
        const t = r.startContainer; const before = t.nodeType === 3 ? t.nodeValue.slice(0, r.startOffset) : "";
        if (e.data === " " && b.nodeName === "P" && b.contains(t) && !t.previousSibling && t.parentElement === b) { const k = STARTS[before.trimEnd().replace(/\u00a0/g, "")]; if (k && /[\s\u00a0]$/.test(before)) { snap.push(); t.deleteData(0, r.startOffset); if (!b.textContent) b.append(document.createElement("br")); caret(b); setBlock(root, k, true); feel("select"); return done(true); } }
        if (b.nodeName === "P" && b.textContent === "---") { b.replaceChildren(document.createElement("br")); caret(b); s.block("hr"); return; }
        if (b.nodeName !== "PRE") for (const [re, tag] of [[/\*\*([^*\s](?:[^*]*[^*\s])?)\*\*$/, "strong"], [/(?<!\*)\*([^*\s](?:[^*]*[^*\s])?)\*$/, "em"], [/`([^`]+)`$/, "code"], [/~~([^~]+)~~$/, "s"]]) { const m = before.match(re); if (m) { snap.push(); const w = Object.assign(document.createElement(tag), { textContent: m[1] }); const rest = t.splitText(r.startOffset); t.deleteData(m.index, m[0].length); rest.before(w); rest.insertData(0, "\u200b"); getSelection().collapse(rest, 1); return done(true); } }
      }
      done(); offer();
    });
    c.on(root, "keydown", (e) => {
      if (snap.key(e)) { later.cancel(); done(); count(); light(); return; } if (mod(e)) { const k = { b: "strong", i: "em", e: "code", k: "a" }[e.key.toLowerCase()]; if (k) { e.preventDefault(); s.mark(k); } return; }
      if (e.key === "Escape" && (pk || isPanelOpen(bubble))) { e.preventDefault(); e.stopPropagation(); close(); closePanel(bubble); return; } if (e.defaultPrevented || pk) return;
      const r = range(root); const b = r && leaf(root, r.startContainer); if (!b) return; const q = document.createRange(); q.selectNodeContents(b); q.setEnd(r.startContainer, r.startOffset); const first = r.collapsed && !q.toString();
      if (e.key === "Backspace" && first && b.nodeName !== "P") { e.preventDefault(); setBlock(root, "p", true); done(true); return; }
      if (e.key !== "Enter" || e.shiftKey) return;
      if (b.nodeName === "LI" && !b.textContent) { e.preventDefault(); setBlock(root, "p", true); return done(true); }
      if (b.nodeName === "PRE") { e.preventDefault(); r.deleteContents(); const end = document.createRange(); end.selectNodeContents(b); end.setStart(r.endContainer, r.endOffset); if (!end.toString().trim() && /\n$/.test(b.textContent)) { b.textContent = b.textContent.replace(/\n+$/, ""); const p = document.createElement("p"); p.append(document.createElement("br")); b.after(p); caret(p); } else { const t = document.createTextNode(end.toString() ? "\n" : "\n\n"); r.insertNode(t); getSelection().collapse(t, 1); } return done(true); }
      if (/^(H2|H3|BLOCKQUOTE)$/.test(b.nodeName)) { e.preventDefault(); r.deleteContents(); const tail = document.createRange(); tail.selectNodeContents(b); tail.setStart(r.endContainer, r.endOffset); const p = document.createElement("p"); p.append(tail.extractContents()); if (!p.textContent) p.replaceChildren(document.createElement("br")); if (!b.textContent) b.replaceChildren(document.createElement("br")); b.after(p); caret(p); done(true); }
    });
    c.on(root, "paste", (e) => { e.preventDefault(); const d = e.clipboardData; const r = range(root); if (!r) return; snap.push(); const b0 = leaf(root, r.startContainer); const text = d.getData("text/plain"); r.deleteContents(); if (b0?.nodeName === "PRE") { r.insertNode(document.createTextNode(text)); r.collapse(false); return done(true); }
      const t = document.createElement("template"); t.innerHTML = clean(d.getData("text/html") || text.split(/\n{2,}/).map((p) => `<p>${p.replace(/[&<]/g, (x) => (x === "&" ? "&amp;" : "&lt;")).replace(/\n/g, "<br>")}</p>`).join("")); const ks = [...t.content.children];
      if (!ks.length) return; if (ks.length === 1 && ks[0].nodeName === "P") { const last = ks[0].lastChild; r.insertNode(Object.assign(document.createDocumentFragment())); const f = document.createDocumentFragment(); f.append(...ks[0].childNodes); r.insertNode(f); if (last) { r.setStartAfter(last); r.collapse(true); getSelection().removeAllRanges(); getSelection().addRange(r); } } else { let top = b0 || root.lastElementChild; while (top.parentElement !== root) top = top.parentElement; top.after(...ks); if (!top.textContent) top.remove(); caret(ks.at(-1), true); } done(true); });
    c.on(root, "click", (e) => { const a = e.target.closest("a"); if (a && mod(e)) window.open(a.href, "_blank", "noopener"); });
    c.cleanup(() => { closePanel(bubble); close(); later.cancel(); }); s.root = root; s.snap = snap; s.done = done; count();
  },
  update: (c, ch) => { if (ch.has("value") && c.p.value !== c.state.value) { c.state.root.innerHTML = clean(c.p.value); c.state.value = c.p.value; heal(c.state.root); c.state.snap.reset(); c.state.done(); } },
  methods: { focus: (c) => c.state.focus() },
};

/* ── code ───────────────────────────────────────────────────────────── */
const PAIR = { "(": ")", "[": "]", "{": "}", '"': '"', "'": "'", "`": "`" };
/* insertText is the one thing execCommand still does best: it keeps native undo */
const type = (t, text) => { t.focus(); let ok = false; try { ok = text ? document.execCommand("insertText", false, text) : document.execCommand("delete"); } catch { /* not supported */ } if (!ok) { t.setRangeText(text, t.selectionStart, t.selectionEnd, "end"); t.dispatchEvent(new Event("input", { bubbles: true })); } };
const swap = (t, a, b, text) => { t.setSelectionRange(a, b); type(t, text); };
export const codeEditor = {
  props: { value: "", title: "", language: oneOf("js", ...LANGS.filter((l) => l !== "js")), readonly: false, name: "", height: 0 },
  render: (c) => html`<div class="lr-ide"><header class="lr-ide-head"><span class="lr-label lr-ellip">${c.p.title || "Untitled"}</span><button type="button" class="lr-chip" variant="plain" data-act="lang" aria-haspopup="menu" aria-label="Language: ${c.p.language}"><span>${c.p.language}</span></button>${tool("copy", "Copy code", "copy")}</header>
    <div class="lr-ide-scroll"${attrs({ style: c.p.height && `height:${c.p.height / 16}rem` })}><div class="lr-ide-nums" aria-hidden="true" data-own></div><div class="lr-ide-page"><pre aria-hidden="true" data-own></pre><textarea wrap="off" spellcheck="false" autocomplete="off" autocapitalize="off" autocorrect="off" aria-label="${c.p.title || "Code"}"${attrs({ readonly: c.p.readonly, name: c.p.name })}></textarea></div></div><p class="lr-ide-foot lr-tab" data-own></p></div>`,
  on: { "click [data-act=copy]": async (e, t, c) => { if (await copy(c.$("textarea").value)) toast({ text: "Copied", tone: "mint", ms: 1400 }); }, "click [data-act=lang]": (e, t, c) => choose(t, LANGS.map((l) => ({ label: l, on: l === c.p.language })), { label: "Language", align: "end", pick: (_, i) => c.set({ language: i.label }) }) },
  setup: (c) => {
    const t = c.$("textarea"); const pre = c.$("pre"); const nums = c.$(".lr-ide-nums"); const foot = c.$(".lr-ide-foot"); let lines = 0; let was = ""; t.value = c.p.value || c.nodes("").map((n) => n.textContent).join("").replace(/^\n|\s+$/g, "");
    const draw = () => {
      const v = t.value; const own = document.activeElement === t; const a = own && t.selectionStart === t.selectionEnd ? t.selectionStart : -1; const key = `${a}|${c.p.language}|${v}`; if (key !== was) { was = key; pre.innerHTML = `${paint(v, c.p.language, a)}\n`; }
      const n = v.split("\n").length; if (n !== lines) { lines = n; nums.innerHTML = Array.from({ length: n }, (_, i) => `<span>${i + 1}</span>`).join(""); } const up = v.slice(0, t.selectionEnd); const row = up.split("\n").length; const col = up.length - up.lastIndexOf("\n"); nums.querySelector("[data-on]")?.removeAttribute("data-on"); if (own) nums.children[row - 1]?.setAttribute("data-on", ""); pre.parentElement.style.setProperty("--row", own ? row - 1 : -9); const sel = t.selectionEnd - t.selectionStart; foot.textContent = own ? (sel ? `${num(sel)} selected` : `Line ${row}, column ${col}`) : `${num(n)} ${n === 1 ? "line" : "lines"}`;
    };
    c.state.draw = draw; c.state.t = t;
    c.on(t, "input", () => { c.set({ value: t.value }); draw(); }); for (const k of ["focus", "blur", "select"]) c.on(t, k, draw); c.on(document, "selectionchange", () => { if (document.activeElement === t) draw(); });
    c.on(t, "keydown", (e) => {
      if (c.p.readonly || e.isComposing) return; const { value: v, selectionStart: a, selectionEnd: b } = t; const top = v.lastIndexOf("\n", a - 1) + 1; const line = v.slice(top, a); const pad = line.match(/^\s*/)[0];
      if (e.key === "Escape") { c.state.out = true; return; } const out = c.state.out; c.state.out = false;
      if (e.key === "Tab" && !out && !mod(e)) { e.preventDefault(); const end = Math.max(b, top); if (e.shiftKey || v.slice(a, b).includes("\n")) { const last = v.indexOf("\n", end - (b > a && v[end - 1] === "\n" ? 1 : 0)); const stop = last < 0 ? v.length : last; const now = v.slice(top, stop); const next = e.shiftKey ? now.replace(/^( {1,2}|\t)/gm, "") : now.replace(/^(?=.)/gm, "  "); if (next !== now) { swap(t, top, stop, next); if (a === b) t.setSelectionRange(Math.max(top, a - (now.length - next.length)), Math.max(top, a - (now.length - next.length))); else t.setSelectionRange(top, top + next.length); } } else type(t, "  "); }
      else if (e.key === "Enter" && !mod(e)) { e.preventDefault(); const open = /[{([:]\s*$/.test(line) || (c.p.language === "html" && /<(?!\/)(?!(?:br|img|input|meta|link|hr)\b)[\w-]+[^>]*>$/.test(line)); const shut = open && /^[})\]]|^<\//.test(v.slice(b)); type(t, `\n${pad}${open ? "  " : ""}${shut ? `\n${pad}` : ""}`); if (shut) t.setSelectionRange(t.selectionStart - pad.length - 1, t.selectionStart - pad.length - 1); }
      else if (e.key.length === 1 && v[a] === e.key && a === b && Object.values(PAIR).includes(e.key) && (e.key !== "'" || /['"`]/.test(v[a - 1]))) { e.preventDefault(); t.setSelectionRange(a + 1, a + 1); }
      else if (PAIR[e.key] && !mod(e) && (a !== b || /^$|[\s)\]},;]/.test(v[b] ?? "")) && !(/["'`]/.test(e.key) && a === b && /\w/.test(v[a - 1] || ""))) { e.preventDefault(); const sel = v.slice(a, b); type(t, e.key + sel + PAIR[e.key]); t.setSelectionRange(a + 1, a + 1 + sel.length); }
      else if (e.key === "Backspace" && a === b && PAIR[v[a - 1]] && PAIR[v[a - 1]] === v[a]) { e.preventDefault(); swap(t, a - 1, a + 1, ""); }
      else if (mod(e) && e.key === "/") { e.preventDefault(); const k = c.p.language === "python" || c.p.language === "shell" ? "# " : "// "; const stop = v.indexOf("\n", b) < 0 ? v.length : v.indexOf("\n", b); const now = v.slice(top, stop).split("\n"); const on = now.every((l) => !l.trim() || l.trimStart().startsWith(k.trim())); const next = now.map((l) => (!l.trim() ? l : on ? l.replace(new RegExp(`${k.trim()} ?`), "") : l.replace(/^\s*/, (p) => p + k))).join("\n"); swap(t, top, stop, next); }
    });
    draw();
  },
  update: (c, ch) => { if (ch.has("value") && c.state.t.value !== c.p.value) c.state.t.value = c.p.value; c.state.draw(); },
  methods: { focus: (c) => c.state.t.focus() },
};
