/* Look at it. node tests/v10/shot.js <family|page.html> out.png [--w=390] [--theme=dark] [--only=3] [--torture=1] [--dir=rtl] [--palette=reef] [--y=0 --h=1400] [--do="js to run first"] [--full] [--scale=1] */
const { serve, chromium } = require("./lib");
const o = Object.fromEntries(process.argv.slice(4).map((a) => a.replace(/^--/, "").split(/=(.*)/s).slice(0, 2)).map(([k, v]) => [k, v ?? "1"])); const [, , f, out] = process.argv;
(async () => {
  const s = await serve(); const b = await chromium.launch(); const p = await b.newPage({ viewport: { width: +(o.w || 1280), height: +(o.h || 1000) }, deviceScaleFactor: +(o.scale || 1) }); p.on("pageerror", (e) => console.log("JS", e.message)); p.on("console", (m) => m.type() === "error" && console.log("console", m.text()));
  const qs = new URLSearchParams(Object.entries(o).filter(([k]) => ["theme", "only", "torture", "dir", "palette", "text", "density", "distance"].includes(k)));
  await p.goto(f.endsWith(".html") ? `${s.url}/v10/${f}` : `${s.url}/v10/demo/stage.html?f=${f}&${qs}`); await p.evaluate(() => window.LR.ready); await p.waitForTimeout(900);
  if (f.endsWith(".html") && o.theme) await p.evaluate((t) => { document.documentElement.dataset.theme = t; }, o.theme);
  if (o.y) await p.evaluate((y) => scrollTo(0, y), +o.y); if (o.do) console.log(await p.evaluate(o.do)); await p.waitForTimeout(700);
  const r = await p.evaluate(() => [document.documentElement.scrollWidth, document.documentElement.scrollHeight]); await p.screenshot({ path: out, fullPage: Boolean(o.full) }); console.log(`page ${r.join("x")} -> ${out}`); await b.close(); s.close();
})();
