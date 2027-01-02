/* Stamp every v10 file reference with ?v=<version>-<sha> so a deploy is picked
   up at once. Runs in CI on a throwaway checkout: node tools/stamp.mjs <sha> */
import fs from "node:fs";
import path from "node:path";

const root = process.argv[3] || "public/v10";
const version = fs.readFileSync(path.join(root, "lrdl.js"), "utf8").match(/VERSION = "([^"]+)"/)[1];
const v = `?v=${[version, (process.argv[2] || "").slice(0, 7)].filter(Boolean).join("-")}`;
const rules = {
  ".js": [/(\b(?:from|import)\s*\(?\s*")(\.{1,2}\/[^"?]+\.js)(")/g],
  ".css": [/(@import url\(")(\.{1,2}\/[^"?]+\.css)("\))/g],
  ".html": [/((?:src|href)=")(\.{1,2}\/[^"?]+\.(?:js|css))(")/g, /(\bfrom\s+")(\.{1,2}\/[^"?]+\.js)(")/g],
};
let n = 0;
for (const file of fs.readdirSync(root, { recursive: true })) {
  const set = rules[path.extname(file)];
  if (!set) continue;
  const full = path.join(root, file);
  const src = fs.readFileSync(full, "utf8");
  const out = set.reduce((s, re) => s.replace(re, (_, a, b, c) => (n++, a + b + v + c)), src);
  if (out !== src) fs.writeFileSync(full, out);
}
console.log(`${n} references stamped ${v}`);
