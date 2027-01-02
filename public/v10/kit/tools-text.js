/* Rich text without execCommand: clean HTML in, block and inline edits on ranges. */
const el = (t, ...kids) => { const e = document.createElement(t); e.append(...kids); return e; };
const INLINE = { B: "strong", STRONG: "strong", I: "em", EM: "em", S: "s", DEL: "s", STRIKE: "s", CODE: "code" };
const BLOCK = { H1: "h2", H2: "h2", H3: "h3", H4: "h3", H5: "h3", H6: "h3", BLOCKQUOTE: "blockquote", P: "p" };
const DROP = "SCRIPT,STYLE,TEMPLATE,HEAD,META,LINK,TITLE,IFRAME,OBJECT,SVG,CANVAS,BUTTON,SELECT,INPUT,TEXTAREA,NOSCRIPT"; const SPLIT = "p,div,h1,h2,h3,h4,h5,h6,ul,ol,li,blockquote,pre,hr,table,section,article";
export const safeUrl = (u) => { u = String(u).trim(); return /^(https?:\/\/|mailto:|tel:|#|\/(?!\/))/i.test(u) ? u : /^[\w-]+(\.[\w-]+)+([/?#]|$)/.test(u) ? `https://${u}` : ""; };
const inline = (src) => {
  const out = document.createDocumentFragment();
  for (const n of src.childNodes) {
    if (n.nodeType === 3) { out.append(n.nodeValue.replace(/\u200b/g, "").replace(/[\n\t ]+/g, " ")); continue; }
    if (n.nodeType !== 1 || DROP.split(",").includes(n.nodeName.toUpperCase())) continue; if (n.nodeName === "BR") { out.append(el("br")); continue; }
    const kids = inline(n); if (!kids.childNodes.length) continue; const s = n.style; let wrap = kids; const w = s?.fontWeight;
    if (INLINE[n.nodeName] && !(w === "normal" || w === "400")) wrap = el(INLINE[n.nodeName], wrap); else if (w === "bold" || +w >= 600) wrap = el("strong", wrap); if (s?.fontStyle === "italic" && n.nodeName !== "EM") wrap = el("em", wrap);
    if (n.nodeName === "A") { const u = safeUrl(n.getAttribute("href") || ""); if (u) { wrap = el("a", wrap); wrap.href = u; if (/^http/.test(u)) { wrap.target = "_blank"; wrap.rel = "noopener"; } } }
    out.append(wrap);
  }
  return out;
};
const listFrom = (n) => { const l = el(n.nodeName.toLowerCase()); for (const k of n.children) { if (k.nodeName !== "LI") continue; const c = k.cloneNode(true); const subs = [...c.querySelectorAll("ul,ol")].filter((x) => !x.parentElement.closest("ul,ol")); subs.forEach((s) => s.remove()); const li = el("li", inline(c)); subs.forEach((s) => li.append(listFrom(s))); l.append(li); } return l; };
const blocks = (src, out) => {
  let p = null; const loose = (f) => { if (!f.textContent.trim() && !p) return; p ||= out.appendChild(el("p")); p.append(f); };
  for (const n of src.childNodes) {
    const t = n.nodeName.toUpperCase(); if (n.nodeType === 3) { const h = el("i", n.cloneNode()); loose(inline(h)); continue; } if (n.nodeType !== 1 || DROP.split(",").includes(t)) continue;
    if (!n.matches(SPLIT) && !n.querySelector(SPLIT)) { const h = el("i", n.cloneNode(true)); loose(inline(h)); continue; } p = null;
    if (t === "HR") out.append(el("hr")); else if (t === "PRE") out.append(el("pre", n.textContent.replace(/\n$/, ""))); else if (t === "UL" || t === "OL") { const l = listFrom(n); if (l.childNodes.length) out.append(l); } else if (t === "TABLE") { for (const r of n.rows) { const q = el("p"); [...r.cells].forEach((c, i) => q.append(i ? " · " : "", inline(c))); out.append(q); } } else if (n.querySelector(SPLIT)) blocks(n, out); else { const b = el(BLOCK[t] || "p", inline(n)); if (b.textContent.trim() || n.querySelector("br") || t === "P") out.append(b); }
  }
  return out;
};
/** clean("<b onclick>…") -> safe, tidy HTML made only of the blocks the editor knows */
export function clean(src) { const d = new DOMParser().parseFromString(String(src), "text/html"); const box = blocks(d.body, el("div")); box.querySelectorAll("p,h2,h3,li,blockquote").forEach((b) => { const f = b.firstChild; const l = b.lastChild; if (f?.nodeType === 3) f.nodeValue = f.nodeValue.trimStart(); if (l?.nodeType === 3) l.nodeValue = l.nodeValue.trimEnd(); }); return box.innerHTML; }

const LEAF = "p,h2,h3,blockquote,pre,li,hr";
export const leaf = (root, n) => { const e = n?.nodeType === 1 ? n : n?.parentElement; const l = e?.closest(LEAF); return l && root.contains(l) ? l : null; };
const offset = (b, node, o) => { const r = document.createRange(); r.selectNodeContents(b); try { r.setEnd(node, o); } catch { return 0; } return r.toString().length; };
export const range = (root) => { const s = getSelection(); if (!s.rangeCount) return null; const r = s.getRangeAt(0); return root.contains(r.commonAncestorContainer) ? r : null; };
/** the selection as [block, offset, block, offset], which survives rewriting the DOM */
export function mark(root) { const r = range(root); if (!r) return null; const all = [...root.querySelectorAll(LEAF)]; const a = leaf(root, r.startContainer); const b = leaf(root, r.endContainer); if (!a || !b) return null; return [all.indexOf(a), offset(a, r.startContainer, r.startOffset), all.indexOf(b), offset(b, r.endContainer, r.endOffset)]; }
const spot = (b, o) => { const w = document.createTreeWalker(b, 4); let n; let last = null; while ((n = w.nextNode())) { if (o <= n.length) return [n, o]; o -= n.length; last = n; } return last ? [last, last.length] : [b, 0]; };
export function recall(root, m) { if (!m) return; const all = [...root.querySelectorAll(LEAF)]; const a = all[Math.min(m[0], all.length - 1)]; const b = all[Math.min(m[2], all.length - 1)]; if (!a || !b) return; const [x, i] = spot(a, m[1]); const [y, j] = spot(b, m[3]); getSelection().setBaseAndExtent(x, i, y, j); }
export const caret = (node, end) => { const r = document.createRange(); r.selectNodeContents(node); r.collapse(!end); const s = getSelection(); s.removeAllRanges(); s.addRange(r); };

/* text nodes inside a range, split at its edges */
const texts = (root, r) => { if (r.startContainer.nodeType === 3 && r.startOffset) { const same = r.endContainer === r.startContainer; const o = r.endOffset - r.startOffset; const t = r.startContainer.splitText(r.startOffset); if (same) r.setEnd(t, o); r.setStart(t, 0); } if (r.endContainer.nodeType === 3 && r.endOffset < r.endContainer.length) r.endContainer.splitText(r.endOffset); const w = document.createTreeWalker(root, 4); const out = []; let n; while ((n = w.nextNode())) { const q = document.createRange(); q.selectNodeContents(n); if (n.length && r.compareBoundaryPoints(Range.START_TO_START, q) <= 0 && r.compareBoundaryPoints(Range.END_TO_END, q) >= 0) out.push(n); } return out; };
const lift = (n, top) => { for (let k = n; ; k = k.parentNode) { const p = k.parentNode; if (k.previousSibling) { const a = p.cloneNode(false); while (p.firstChild !== k) a.append(p.firstChild); p.before(a); } if (k.nextSibling) { const b = p.cloneNode(false); while (k.nextSibling) b.append(k.nextSibling); p.after(b); } if (p === top) break; } top.replaceWith(...top.childNodes); };
const tidy = (b) => { b.normalize(); for (const t of b.querySelectorAll("strong,em,s,code,a")) { if (!t.textContent) { t.remove(); continue; } let x; while ((x = t.nextSibling) && x.nodeType === 1 && x.nodeName === t.nodeName && x.getAttribute("href") === t.getAttribute("href")) { t.append(...x.childNodes); x.remove(); } } b.normalize(); };
/** toggle(root, "strong") or toggle(root, "a", {href}); an empty selection takes the word */
export function toggle(root, tag, at) {
  const s = getSelection(); let r = range(root); if (!r) return; if (r.collapsed) { s.modify?.("move", "backward", "word"); s.modify?.("extend", "forward", "word"); r = range(root); while (r && /\s$/.test(r.toString()) && r.endOffset) r.setEnd(r.endContainer, r.endOffset - 1); if (!r || r.collapsed) return; }
  const m = mark(root); const all = texts(root, r).filter((n) => !n.parentElement.closest("pre") || tag === "a"); const has = (n) => n.parentElement.closest(tag); const on = all.length && all.every((n) => has(n) && root.contains(has(n)));
  for (const n of all) { if (on || (at && has(n))) lift(n, has(n)); if (!on && !has(n) && !(at && !at.href)) { const w = Object.assign(el(tag), at); if (at && /^http/.test(at.href)) Object.assign(w, { target: "_blank", rel: "noopener" }); n.replaceWith(w); w.append(n); } }
  tidy(root); recall(root, m);
}
/** the formats under the selection: {strong, em, …, block} */
export function state(root) { const r = range(root); if (!r) return {}; const n = r.startContainer.nodeType === 3 && r.startOffset === r.startContainer.length && !r.collapsed ? document.createTreeWalker(root, 4) : null; let e = r.startContainer; if (n) { n.currentNode = e; e = n.nextNode() || e; } e = e.nodeType === 1 ? e : e.parentElement; const has = (t) => { const x = e.closest(t); return x && root.contains(x) ? x : null; }; const b = leaf(root, e); return { strong: !!has("strong"), em: !!has("em"), s: !!has("s"), code: !!has("code"), a: has("a"), block: b?.nodeName === "LI" ? b.parentElement.nodeName.toLowerCase() : b?.nodeName.toLowerCase() || "p", leaf: b }; }
/** setBlock(root, "h2" | "p" | "ul" | …): the same one again turns it back into a paragraph */
export function setBlock(root, type, force) {
  const r = range(root); if (!r) return; const m = mark(root); const all = [...root.querySelectorAll(LEAF)].slice(m[0], m[2] + 1).filter((b) => b.nodeName !== "HR"); const kind = (b) => (b.nodeName === "LI" ? b.parentElement.nodeName : b.nodeName).toLowerCase(); if (!force && all.every((b) => kind(b) === type)) type = "p";
  for (let b of all) {
    if (b.nodeName === "LI") { const l = b.parentElement; const sub = b.querySelector(":scope > ul, :scope > ol"); const p = el("p"); while (b.firstChild && b.firstChild !== sub) p.append(b.firstChild); let top = l; while (top.parentElement !== root) top = top.parentElement; const rest = l.cloneNode(false); while (b.nextSibling) rest.append(b.nextSibling); top.after(p); if (sub) p.after(sub); if (rest.childNodes.length) (sub || p).after(rest); b.remove(); if (!l.childNodes.length) l.remove(); b = p; }
    if (type === "ul" || type === "ol") { const li = el("li", ...b.childNodes); const a = b.previousElementSibling; if (a?.nodeName.toLowerCase() === type) { a.append(li); b.remove(); } else b.replaceWith(el(type, li)); const l = li.parentElement; if (l.nextElementSibling?.nodeName === l.nodeName) { l.append(...l.nextElementSibling.childNodes); l.nextElementSibling.remove(); } } else if (b.nodeName.toLowerCase() !== type) { const x = el(type); if (type === "pre") x.textContent = b.textContent; else x.append(...b.childNodes); b.replaceWith(x); }
  }
  recall(root, m);
}
/** browsers leave stray text and divs behind; put every line back in a block */
export function heal(root) { let bad = !root.firstElementChild; for (const n of [...root.childNodes]) if (n.nodeType === 3 || !/^(P|H2|H3|BLOCKQUOTE|PRE|UL|OL|HR)$/.test(n.nodeName)) bad = true; if (!bad) return; const m = mark(root); const s = getSelection(); const inRoot = root.contains(s.anchorNode); for (const n of [...root.childNodes]) { if (n.nodeType === 3 && !n.nodeValue.trim()) n.remove(); else if (n.nodeType === 3 || /^(BR|SPAN|STRONG|EM|S|CODE|A)$/.test(n.nodeName)) { const p = el("p"); n.replaceWith(p); if (n.nodeName !== "BR") p.append(n); else p.append(el("br")); } else if (n.nodeName === "DIV") n.replaceWith(el("p", ...n.childNodes)); } if (!root.firstElementChild) root.append(el("p", el("br"))); if (inRoot) { if (m) recall(root, m); else caret(root.lastElementChild, true); } }
