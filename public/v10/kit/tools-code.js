/* A small tokenizer: enough to colour js, html, css, json, python and shell honestly. */
import { esc } from "../core/element.js";
const KW = { js: "async await break case catch class const continue debugger default delete do else export extends finally for from function if import in instanceof let new of return static super switch this throw try typeof var void while yield get set", python: "and as assert async await break class continue def del elif else except finally for from global if import in is lambda nonlocal not or pass raise return try while with yield match case self", shell: "if then else elif fi for while do done case esac in function return exit export local echo cd sudo set source" };
const LIT = "true false null undefined NaN Infinity None True False"; const words = (s) => `\\b(?:${s.split(" ").join("|")})\\b(?!\\s*:(?!:))`;
const NUM = "\\b(?:0[xXbBoO][\\da-fA-F_]+|\\d[\\d_]*\\.?\\d*(?:[eE][+-]?\\d+)?n?)(?:px|rem|em|vh|vw|%|s|ms|deg|fr)?"; const STR = "\"(?:\\\\.|[^\"\\\\\\n])*\"?|'(?:\\\\.|[^'\\\\\\n])*'?"; const PUN = "[{}()\\[\\]]";
/* c comment · s string · k keyword · n number, literal · f name that does something · a attribute, key · b bracket */
const RULES = {
  js: [["c", "\\/\\/[^\\n]*|\\/\\*[\\s\\S]*?(?:\\*\\/|$)"], ["s", `\`(?:\\\\.|[^\`\\\\])*\`?|${STR}|(?<=[=(,:;!&|?{}\\n]\\s*|return\\s)\\/(?![/*\\s])(?:\\\\.|\\[(?:\\\\.|[^\\]\\n])*\\]|[^/\\\\\\n])+\\/[a-z]*`], ["k", words(KW.js)], ["n", `${words(LIT)}|${NUM}`], ["f", "[\\w$]+(?=\\s*\\()|\\b[A-Z]\\w*"], ["a", "[\\w$]+(?=\\s*:(?!:))"], ["b", PUN]],
  json: [["a", "\"(?:\\\\.|[^\"\\\\])*\"(?=\\s*:)"], ["s", STR], ["n", `${words(LIT)}|-?${NUM}`], ["b", PUN]],
  css: [["c", "\\/\\*[\\s\\S]*?(?:\\*\\/|$)"], ["s", STR], ["k", "@[\\w-]+|!important"], ["a", "--[\\w-]+|[\\w-]+(?=\\s*:[^{}]*[;}])"], ["f", "[.#][a-zA-Z_][\\w-]*(?=[^{};]*\\{)|[\\w-]+(?=\\()|::?[a-z-]+"], ["n", `#[\\da-fA-F]{3,8}\\b|-?\\.?${NUM}`], ["b", PUN]],
  python: [["c", "#[^\\n]*"], ["s", `[rbfu]{0,2}(?:"""[\\s\\S]*?(?:"""|$)|'''[\\s\\S]*?(?:'''|$)|${STR})`], ["k", `${words(KW.python).replace("(?!\\s*:(?!:))", "")}|@[\\w.]+`], ["n", `${words(LIT).replace("(?!\\s*:(?!:))", "")}|${NUM}`], ["f", "\\w+(?=\\()|\\b[A-Z]\\w*"], ["b", PUN]],
  shell: [["c", "(?<=^|\\s)#[^\\n]*"], ["s", STR], ["a", "\\$\\{?[\\w@#?*]+\\}?|(?<=\\s)--?[\\w-]+"], ["k", words(KW.shell)], ["f", "(?<=^|\\n|[|;&]\\s*|sudo )[\\w./-]+"], ["n", NUM], ["b", PUN]],
  html: [["c", "<!--[\\s\\S]*?(?:-->|$)|<![^>]*>"], ["k", "<\\/?[a-zA-Z][\\w-]*|\\/?>"], ["a", "[\\w:@.-]+(?=\\s*=\\s*[\"'])"], ["s", "(?<==\\s*)(?:\"[^\"]*\"?|'[^']*'?)"], ["n", "&[#\\w]+;"]],
};
const RE = {}; export const LANGS = Object.keys(RULES); const alias = (l) => ({ javascript: "js", ts: "js", jsx: "js", typescript: "js", py: "python", sh: "shell", bash: "shell", svg: "html", xml: "html" }[l] || l);
const scan = (src, lang, base = 0) => {
  const out = []; if (!RULES[lang]) return out; const names = RULES[lang].map((r) => r[0]); const re = RE[lang] ||= new RegExp(RULES[lang].map((r) => `(${r[1]})`).join("|"), "g"); re.lastIndex = 0; let m;
  if (lang === "html") { const cut = /(<(script|style)\b[^>]*>)([\s\S]*?)(?=<\/\2|$)/gi; let at = 0; while ((m = cut.exec(src))) { const s = m.index + m[1].length; out.push(...plain(src.slice(at, s), base + at, re, names), ...scan(m[3], m[2].toLowerCase() === "style" ? "css" : "js", base + s)); at = s + m[3].length; if (!m[0]) cut.lastIndex++; } return [...out, ...plain(src.slice(at), base + at, re, names)]; }
  return plain(src, base, re, names);
};
const plain = (src, base, re, names) => [...src.matchAll(re)].filter((m) => m[0]).map((m) => [names[m.slice(1).findIndex((g) => g != null)], base + m.index, m[0]]);
/** paint(src, "js", caret) -> markup; the bracket at the caret and its partner are marked */
export function paint(src, lang, at = -1) {
  const toks = scan(src, alias(lang)); const hot = new Set();
  const br = toks.filter((t) => t[0] === "b"); const i = br.findIndex((t) => t[1] === at - 1 || t[1] === at); if (i >= 0) { const open = "([{".includes(br[i][2]); let d = 0; for (let j = i; j >= 0 && j < br.length; j += open ? 1 : -1) { d += "([{".includes(br[j][2]) === open ? 1 : -1; if (!d) { hot.add(br[i][1]); hot.add(br[j][1]); break; } } }
  let out = ""; let p = 0; for (const [k, s, t] of toks) { if (s < p) continue; out += `${esc(src.slice(p, s))}<${hot.has(s) ? "b" : "i"} class="k-${k}">${esc(t)}</${hot.has(s) ? "b" : "i"}>`; p = s + t.length; } return out + esc(src.slice(p));
}
