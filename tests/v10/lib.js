/* Shared test rig: a static server for public/ and a browser. */
const http = require("http"); const fs = require("fs"); const path = require("path");
let pw; try { pw = require("playwright"); } catch { pw = require("/opt/node22/lib/node_modules/playwright"); }
const ROOT = path.join(__dirname, "../../public");
const MIME = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".woff2": "font/woff2", ".json": "application/json", ".svg": "image/svg+xml", ".mp4": "video/mp4" };
const serve = () => new Promise((ok) => { const s = http.createServer((q, r) => { let f = path.join(ROOT, decodeURIComponent(q.url.split("?")[0])); if (f.endsWith("/")) f += "index.html"; fs.readFile(f, (e, b) => { r.writeHead(e ? 404 : 200, { "content-type": MIME[path.extname(f)] || "application/octet-stream" }); r.end(e ? "" : b); }); }).listen(0, () => ok({ url: `http://localhost:${s.address().port}`, close: () => s.close() })); });
const families = () => fs.readdirSync(path.join(ROOT, "v10/demo")).filter((f) => f.endsWith(".js") && !["manifest.js", "gallery.js", "torture.js"].includes(f)).map((f) => f.slice(0, -3));
const axePath = () => { for (const p of ["axe-core/axe.min.js", "/tmp/claude-0/s/901210019164/scratchpad/npm/node_modules/axe-core/axe.min.js"]) try { return require.resolve(p); } catch { /* next */ } return null; };
module.exports = { serve, families, axePath, chromium: pw.chromium, ROOT };
