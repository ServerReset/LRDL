/* Every app page loads clean at phone and desktop width; the sites' own behaviour works. node tests/v10/apps.test.js */
const fs = require("fs"); const path = require("path");
const { serve, chromium, ROOT } = require("./lib");

const pages = fs.readdirSync(path.join(ROOT, "v10/apps")).filter((f) => f.endsWith(".html") && !f.startsWith("_"));
let fails = 0;
const ok = (cond, msg) => { if (!cond) { fails++; console.log(`FAIL ${msg}`); } };

(async () => {
  const s = await serve(); const b = await chromium.launch();
  const open = async (f, width) => {
    const p = await b.newPage({ viewport: { width, height: 844 } }); const errors = [];
    p.on("pageerror", (e) => errors.push(e.message)); p.on("console", (m) => m.type() === "error" && errors.push(m.text()));
    await p.goto(`${s.url}/v10/apps/${f}`); await p.evaluate(() => LR.ready);
    return { p, errors };
  };
  for (const f of pages) for (const width of [390, 1280]) {
    const { p, errors } = await open(f, width); const at = `${f} @${width}`;
    const height = await p.evaluate(() => document.documentElement.scrollHeight);
    for (let y = 0; y < height; y += 700) { await p.evaluate((to) => scrollTo(0, to), y); await p.waitForTimeout(30); }
    await p.waitForTimeout(500);
    const r = await p.evaluate(() => {
      const tags = [...document.querySelectorAll("*")].filter((e) => e.localName.startsWith("lr-"));
      return {
        tags: tags.length, bar: Boolean(document.querySelector("lr-bar")),
        dead: [...new Set(tags.filter((e) => !customElements.get(e.localName)).map((e) => e.localName))],
        glyphs: [...document.querySelectorAll(".lr-glyph")].map((e) => e.textContent).filter((t) => t.length > 2),
        over: document.documentElement.scrollWidth - document.documentElement.clientWidth,
      };
    });
    ok(!errors.length, `${at} errors: ${errors.slice(0, 3).join(" | ")}`);
    ok(r.tags > 1 && r.bar, `${at} has no lr-bar or no content`);
    ok(!r.dead.length, `${at} never upgraded: ${r.dead}`);
    ok(!r.glyphs.length, `${at} missing icons: ${r.glyphs}`);
    ok(r.over <= 0, `${at} overflows by ${r.over}px`);
    for (const href of await p.$$eval("a[href]", (a) => a.map((x) => x.getAttribute("href")))) {
      if (/^(https?:|mailto:|#|\/)/.test(href)) continue;
      ok(fs.existsSync(path.join(ROOT, "v10/apps", href.split("#")[0])), `${at} dead link ${href}`);
    }
    await p.close();
  }

  { /* just one!: a clue goes in and the phase rail follows the round */
    const { p } = await open("just1.html", 390);
    await p.click("lr-clues [data-act=peek]"); await p.fill("lr-clues .lr-clue-form input", "Rings"); await p.keyboard.press("Enter");
    ok(await p.locator(".lr-clue-wall li").count() === 1, "just1: clue not added");
    await p.click("lr-clues [data-act=peek]"); await p.fill("lr-clues .lr-clue-form input", "Giant"); await p.keyboard.press("Enter");
    await p.click("lr-clues [data-act=stage]"); await p.waitForTimeout(300);
    ok(await p.getAttribute("lr-phases", "value") === "1", "just1: phases did not follow");
    await p.close();
  }
  { /* Lord Reset: the two hand-made toys */
    const { p } = await open("lordreset.html", 1280);
    const was = await p.textContent("#fact .lr-card-text"); await p.click("#next-fact button"); await p.waitForTimeout(100);
    ok(await p.textContent("#fact .lr-card-text") !== was, "lordreset: fact did not change");
    await p.click("#hunt button"); await p.click("#key button");
    ok((await p.textContent("#hunt-say")) === "Caught 1", "lordreset: keyhole not counted");
    await p.close();
  }
  { /* services: every credential placeholder survives, untouched */
    const src = fs.readFileSync(path.join(ROOT, "v10/apps/services.html"), "utf8");
    for (const k of ["MEDIA", "REQUESTS", "HA", "PVE", "DNS", "VAULT"]) for (const kind of ["USER", "PASS"]) ok(src.includes(`{{${k}_${kind}}}`), `services: {{${k}_${kind}}} lost`);
    const { p } = await open("services.html", 390);
    ok(await p.locator("lr-service").count() === 11, "services: expected 11 services");
    await p.locator("lr-service").first().locator("[data-act=view][data-i=keys]").click(); await p.waitForTimeout(400);
    ok((await p.locator("lr-service").first().innerText()).includes("{{MEDIA_USER}}"), "services: user placeholder not shown");
    await p.close();
  }

  { /* the component count the sites quote is the manifest's */
    const all = Object.values((await import(path.join(ROOT, "v10/components/manifest.js"))).FAMILIES);
    const quote = `${all.flat().length} tags in ${all.length} families`;
    for (const f of ["lordreset.html", "services.html"]) ok(fs.readFileSync(path.join(ROOT, "v10/apps", f), "utf8").includes(quote), `${f}: should say "${quote}"`);
  }

  await b.close(); s.close();
  console.log(`${pages.length} pages · FAILS ${fails}`); process.exit(fails ? 1 : 0);
})();
