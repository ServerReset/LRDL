/* markdown(src, {open, cites}) -> safe markup. Everything is escaped; only http(s),
   mailto, # and / links survive. `open` closes half-typed marks while text is
   still streaming in. [1] becomes a citation button when cites > 0. */
import { esc, raw } from "../core/element.js";

const safe = (u) => /^(https?:|mailto:|#|\/(?!\/))/i.test(u);
const link = (u, t) => `<a href="${esc(u)}"${/^http/i.test(u) ? ' target="_blank" rel="noopener"' : ""}>${t}</a>`;
const marks = (s) => s.replace(/\*\*(\S(?:.*?\S)?)\*\*/g, "<strong>$1</strong>").replace(/(^|[^\w*])\*(\S(?:.*?\S)?)\*(?![\w*])/g, "$1<em>$2</em>").replace(/(^|[^\w])_(\S(?:.*?\S)?)_(?!\w)/g, "$1<em>$2</em>").replace(/~~(\S(?:.*?\S)?)~~/g, "<s>$1</s>").replace(/ {2,}\n/g, "<br>").replace(/\n/g, " ");
function inline(s, o) {
  const keep = []; const hold = (h) => `\u0001${keep.push(h) - 1}\u0001`;
  s = s.replace(/\u0001/g, "").replace(/(`+)(.+?)\1(?!`)/gs, (_, q, t) => hold(`<code>${esc(t.trim())}</code>`))
    .replace(/\\([\\`*_{}[\]()#+\-.!~|>])/g, (_, ch) => hold(esc(ch)))
    .replace(/!?\[([^\]]+)\]\(([^)\s]+)(?:\s+"[^"]*")?\)/g, (_, t, u) => (safe(u) ? hold(link(u, marks(esc(t)))) : t))
    .replace(/\bhttps?:\/\/[^\s<>"']*[^\s<>"'.,;:!?)\]]/g, (u) => hold(link(u, esc(u.replace(/^https?:\/\/(www\.)?/, "")))));
  if (o.cites) s = s.replace(/\s?\[(\d{1,2})\]/g, (m, n) => (+n >= 1 && +n <= o.cites ? hold(`<button type="button" class="lr-cite lr-hit" data-act="cite" data-i="${n - 1}" aria-label="Source ${n}">${n}</button>`) : m));
  s = marks(esc(s));
  while (/\u0001\d+\u0001/.test(s)) s = s.replace(/\u0001(\d+)\u0001/g, (_, i) => keep[i]);
  return s;
}
const closeOpen = (s) => {
  const tail = s.slice(s.lastIndexOf("\n\n") + 1);
  if ((tail.match(/`/g) || []).length % 2) return `${s}\``;
  s = s.replace(/!?\[([^\]]*)(?:\]\([^)\s]*)?$/, (m, t) => (/^\d*$/.test(t) ? "" : t));
  if ((tail.match(/\*\*/g) || []).length % 2) return /\*\*\s*$/.test(s) ? s.replace(/\*\*\s*$/, "") : `${s.replace(/\*$/, "")}**`;
  return s.replace(/(^|\s)[*_~`]+$/, "$1");
};
const cells = (l) => l.trim().replace(/^\||\|$/g, "").split(/(?<!\\)\|/).map((x) => x.trim().replace(/\\\|/g, "|"));
const ITEM = /^(\s*)([-*+]|\d+[.)])\s+(.*)$/;
const RULE = /^\s*([-*_])(\s*\1){2,}\s*$/;
const FENCE = /^\s*(```+|~~~+)\s*([\w+#.-]*)/;

function items(lines, o) {
  const [, pad, mark] = lines[0].match(ITEM); const out = []; let cur;
  for (const l of lines) { const m = l.match(ITEM); if (m && m[1].length <= pad.length + 1) out.push(cur = { text: [m[3]], kids: [] }); else if (m || cur.kids.length) cur.kids.push(l); else if (l.trim()) cur.text.push(l.trim()); }
  const body = out.map((x) => { const t = x.text.join("\n"); const task = t.match(/^\[([ xX])\]\s+([\s\S]*)/); const kids = x.kids.filter((k) => k.trim()); return `<li${task ? ` data-task="${task[1] === " " ? "" : "done"}"` : ""}>${inline(task ? task[2] : t, o)}${kids.length ? blocks(kids, o) : ""}</li>`; }).join("");
  return /\d/.test(mark) ? `<ol start="${parseInt(mark, 10)}">${body}</ol>` : `<ul>${body}</ul>`;
}
function blocks(ls, o) {
  let out = ""; let i = 0; let m;
  const starts = (l) => /^\s*(#{1,6}\s|>)/.test(l) || FENCE.test(l) || ITEM.test(l) || RULE.test(l);
  while (i < ls.length) {
    const l = ls[i]; const buf = [];
    if (!l.trim()) i++;
    else if ((m = l.match(FENCE))) { i++; while (i < ls.length && !ls[i].trim().startsWith(m[1])) buf.push(ls[i++]); i++; out += `<lr-code title="${esc(m[2])}" code="${esc(buf.join("\n"))}"></lr-code>`; }
    else if ((m = l.match(/^(#{1,6})\s+(.*?)\s*#*$/))) { const h = Math.min(6, m[1].length + 2); out += `<h${h}>${inline(m[2], o)}</h${h}>`; i++; }
    else if (RULE.test(l)) { out += "<hr>"; i++; }
    else if (/^\s*>/.test(l)) { while (i < ls.length && /^\s*>/.test(ls[i])) buf.push(ls[i++].replace(/^\s*>\s?/, "")); out += `<blockquote>${blocks(buf, o)}</blockquote>`; }
    else if (l.includes("|") && /^[\s|:-]*-[\s|:-]*$/.test(ls[i + 1] || "") && ls[i + 1].includes("|")) {
      const heads = cells(l); const al = cells(ls[i + 1]); i += 2; while (i < ls.length && ls[i].includes("|")) buf.push(cells(ls[i++]));
      const at = (k) => (/-:$/.test(al[k]) || (buf.length && buf.every((r) => /^[\s$€£+−-]*[\d.,]+\s*[%\w]{0,3}$/.test(r[k] || ""))) ? " data-end" : "");
      out += `<div class="lr-md-table" tabindex="0" role="region" aria-label="${esc(heads.join(", "))}"><table><thead><tr>${heads.map((h, k) => `<th scope="col"${at(k)}>${inline(h, o)}</th>`).join("")}</tr></thead><tbody>${buf.map((r) => `<tr>${heads.map((_, k) => `<td${at(k)}>${inline(r[k] || "", o)}</td>`).join("")}</tr>`).join("")}</tbody></table></div>`;
    } else if (ITEM.test(l)) { while (i < ls.length && (ITEM.test(ls[i]) || /^\s{2,}\S/.test(ls[i]) || (!ls[i].trim() && /^(\s{2,}\S|\s*([-*+]|\d+[.)])\s)/.test(ls[i + 1] || "")))) buf.push(ls[i++]); out += items(buf, o); }
    else { buf.push(l); i++; while (i < ls.length && ls[i].trim() && !starts(ls[i])) buf.push(ls[i++]); out += `<p>${inline(buf.map((x) => x.replace(/^\s+/, "")).join("\n"), o)}</p>`; }
  }
  return out;
}
export function markdown(src, { open = false, cites = 0 } = {}) {
  let s = String(src ?? "").replace(/\r\n?/g, "\n");
  if (open && (s.match(/^\s*(```|~~~)/gm) || []).length % 2 === 0) s = closeOpen(s);
  return raw(blocks(s.split("\n"), { cites }));
}
/** strip the indentation HTML authors add */
export const dedent = (t) => { const ls = String(t).replace(/^\s*\n|\s+$/g, "").split("\n"); const pad = Math.min(...ls.filter((l) => l.trim()).map((l) => l.search(/\S/))); return ls.map((l) => l.slice(Number.isFinite(pad) ? pad : 0)).join("\n"); };
