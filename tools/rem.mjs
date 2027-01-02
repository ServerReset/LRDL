/* px -> rem for CSS lengths (so everything scales with the root unit).
   Hairlines (<= 3px) and @media stay in px. node tools/rem.mjs file.css … */
import { readFileSync, writeFileSync } from "node:fs";
for (const f of process.argv.slice(2)) {
  const s = readFileSync(f, "utf8"); let n = 0;
  const out = s.replace(/(@media[^{]*\{)|url\([^)]*\)|\/\*[\s\S]*?\*\/|(?<![\w.#-])(-?)(\d*\.?\d+)px\b/g, (m, media, sign, v) => { if (v === undefined || +v <= 3) return m; n++; return `${sign}${+(v / 16).toFixed(4)}rem`.replace(/^(-?)0\./, "$1."); });
  if (n) { writeFileSync(f, out); console.log(f, n); }
}
