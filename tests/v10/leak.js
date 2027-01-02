/* Does one family's stylesheet restyle another? Render each family alone, then
   add every other family's CSS and see what moved. node tests/v10/leak.js [family] */
const fs = require("fs");
const { serve, chromium } = require("./lib");
const all = fs.readdirSync("public/v10/components").filter((f) => f.endsWith(".css")).map((f) => f.slice(0, -4));
const SIZE = ["width", "height", "top", "left"];
const SKIP = (process.env.LEAK_SKIP || "").split(",");
const PROPS = ["display", "position", "width", "height", "marginTop", "marginLeft", "paddingTop", "paddingLeft", "top", "left", "color", "backgroundColor", "borderTopWidth", "borderTopColor", "borderTopLeftRadius", "boxShadow", "fontSize", "fontWeight", "opacity", "transform", "gridTemplateColumns", "flexDirection", "gap", "textAlign", "zIndex", "overflow"];
const snap = (PROPS) => [...document.querySelectorAll(".demo *")].filter((el) => !el.closest("svg")).map((el) => { const s = getComputedStyle(el); return { el: `${el.localName}.${[...el.classList].join(".")}`, demo: el.closest(".demo").dataset.i, v: PROPS.map((p) => s[p]) }; });
(async () => {
  const s = await serve(); const b = await chromium.launch(); let bad = 0;
  for (const fam of process.argv[2] ? [process.argv[2]] : all) {
    const p = await b.newPage({ viewport: { width: 1280, height: 900 }, reducedMotion: "reduce" });
    await p.addInitScript(() => { Math.random = () => 0.42; const t = Date.now(); Date.now = () => t; window.setInterval = () => 0; });
    await p.goto(`${s.url}/v10/demo/stage.html?f=${fam}`); await p.evaluate(() => window.LR.ready); await p.waitForTimeout(1500);
    const before = await p.evaluate(snap, PROPS);
    /* one stylesheet at a time, so the report names the culprit */
    const seen = new Set(); let prev = before;
    for (const other of all.filter((f) => f !== fam && !SKIP.includes(f))) {
      await p.evaluate((f) => window.LR.css(`components/${f}.css`), other);
      await p.waitForTimeout(150);
      const next = await p.evaluate(snap, PROPS);
      const blame = (i) => p.evaluate(({ i, other }) => { const el = [...document.querySelectorAll(".demo *")].filter((x) => !x.closest("svg"))[i]; const out = []; const walk = (rules) => { for (const r of rules) { if (r.selectorText) { const sel = r.selectorText.replace(/::?(before|after|-webkit-[a-z-]+)/g, ""); try { if (el.matches(sel)) out.push(r.selectorText); } catch { /* relative */ } } if (r.cssRules) walk(r.cssRules); } }; for (const sh of document.styleSheets) if (sh.href?.includes(`components/${other}.css`)) walk(sh.cssRules); return out.join(" | "); }, { i, other });
      if (next.length === prev.length) for (const [i, a] of prev.entries()) { const d = PROPS.filter((k, j) => !SIZE.includes(k) && a.v[j] !== next[i].v[j]); /* a transform nothing selects is set by script, not leaked */
        if (d.length === 1 && d[0] === "transform" && !(await blame(i))) d.length = 0;
        if (d.length && !seen.has(a.el)) { seen.add(a.el); bad++; console.log(`${other}.css restyles ${fam} demo ${a.demo} ${a.el.slice(0, 50)}: ${d.slice(0, 3).map((k) => `${k} ${a.v[PROPS.indexOf(k)]} → ${next[i].v[PROPS.indexOf(k)]}`).join("; ").slice(0, 160)}`); console.log(`    ${(await blame(i)).slice(0, 200)}`); } }
      prev = next;
    }
    await p.close();
  }
  console.log(`FAILS ${bad}`); await b.close(); s.close(); process.exit(bad ? 1 : 0);
})();
