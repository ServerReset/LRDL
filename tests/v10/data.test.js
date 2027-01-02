/* data family: every component by mouse and by keyboard. node tests/v10/data.test.js */
const { serve, chromium } = require("./lib.js");
(async () => {
  const s = await serve(); const b = await chromium.launch(); let fails = 0; let passes = 0;
  const ok = (name, yes, got) => { if (yes) passes++; else { fails++; console.log(`✗ ${name}${got === undefined ? "" : `: got ${JSON.stringify(got)}`}`); } };
  /* find demos by tag, so the order on the page is free to change */
  const page = async (tag, fn, { w = 1280, n = 0, query = "" } = {}) => {
    const p = await b.newPage({ viewport: { width: w, height: 900 } }); p.on("pageerror", (e) => ok(`${tag} throws nothing`, false, e.message)); p.on("console", (m) => m.type() === "error" && ok(`${tag} logs no errors`, false, m.text()));
    await p.goto(`${s.url}/v10/demo/stage.html?f=data${query}`); await p.waitForSelector("html[data-staged]"); const el = p.locator(tag).nth(n); await el.scrollIntoViewIfNeeded(); await p.waitForTimeout(700);
    await el.evaluate((x) => { window.log = []; for (const t of ["change", "select-rows", "bulk", "add", "move", "open", "delete"]) x.addEventListener(t, (e) => window.log.push({ type: t, ...(e.detail && typeof e.detail === "object" ? JSON.parse(JSON.stringify(e.detail)) : {}) })); });
    try { await fn({ p, el, key: (...k) => k.reduce((q, x) => q.then(() => p.keyboard.press(x)), Promise.resolve()), log: (t) => p.evaluate((q) => window.log.filter((e) => e.type === q), t), wait: (ms = 350) => p.waitForTimeout(ms) }); } catch (e) { ok(tag, false, e.message.split("\n").slice(0, 3).join(" ")); }
    await p.close();
  };
  const texts = (l) => l.evaluateAll((a) => a.map((x) => x.textContent.trim()));

  await page("lr-chart", async ({ p, el, key, wait }) => {
    const plot = el.locator(".lr-plot"); const r = await plot.boundingBox(); const fig = () => el.locator(".lr-num").first().textContent(); const was = await fig();
    await p.mouse.move(r.x + r.width * .5, r.y + r.height * .5); await wait(); ok("chart: hover shows the readout", await p.locator(".lr-read").isVisible()); ok("chart: hover moves the figure", (await fig()) !== was);
    await p.mouse.move(2, 2); await wait(600); ok("chart: leaving restores it", (await fig()) === was, await fig());
    await plot.focus(); await key("ArrowRight", "ArrowRight"); await wait(); ok("chart: arrows show the readout", await p.locator(".lr-read").isVisible()); await key("Escape"); await wait(600); ok("chart: escape hides it", !(await p.locator(".lr-read").isVisible().catch(() => false)));
    ok("chart: hidden table", (await el.locator(".lr-sr table tr").count()) === 13);
    const k = el.locator("[aria-pressed]").first(); const n = await el.locator("path.lr-line").count(); await k.click(); await wait(600); ok("chart: legend hides a series", (await k.getAttribute("aria-pressed")) === "false" && (await el.locator("path.lr-line").count()) < n); await k.focus(); await key("Space"); await wait(600); ok("chart: and brings it back", (await el.locator("path.lr-line").count()) === n);
  });
  await page("lr-stat", async ({ el, wait }) => { await wait(1200); ok("stat: lands on its value", (await el.locator(".lr-num").textContent()).includes("1,284"), await el.textContent()); });
  await page("lr-stats", async ({ el }) => ok("stats: four from one attribute", (await el.locator(".lr-num").count()) === 4));
  await page("lr-table", async ({ p, el, key, log, wait }) => {
    const col = (i) => texts(el.locator(`tbody td[data-key=c${i}] .lr-table-val`)); const head = el.locator("thead button").first();
    await head.click(); const up = (await col(0)).map((x) => x.slice(2).split("@")[0]); ok("table: sorts", JSON.stringify(up) === JSON.stringify([...up].sort((a, z) => a.localeCompare(z))), up); await head.focus(); await key("Enter"); ok("table: reverses by keyboard", (await el.locator("th[aria-sort=descending]").count()) === 1);
    await el.locator(".lr-between button").last().click(); ok("table: next page", /^9/.test(await el.locator(".lr-table-foot").textContent()), await el.locator(".lr-table-foot").textContent());
    await el.locator("input[type=search], .lr-table-find input").first().fill("ada"); await wait(); ok("table: filters", (await col(0)).every((x) => /ada/i.test(x)) && (await col(0)).length > 0); await el.locator(".lr-table-find input").fill("zzzz"); await wait(); ok("table: says when nothing matches", (await el.locator("tbody tr").count()) <= 1); await el.locator(".lr-table-find input").fill(""); await wait();
    await el.locator("[data-row]").first().click(); await el.locator("[data-row]").nth(1).focus(); await key("Space"); ok("table: selects", /2 selected/.test(await el.locator(".lr-bulk").textContent())); ok("table: says so", (await log("select-rows")).length === 2); await el.locator(".lr-bulk button").first().click(); ok("table: bulk event", (await log("bulk")).length === 1);
  });
  await page("lr-table", async ({ el }) => ok("table: no sideways scroll when stacked", await el.evaluate((x) => x.scrollWidth <= x.clientWidth + 1 && !!x.querySelector("[data-stack]"))), { w: 320 });
  await page("lr-calendar", async ({ p, el, key, log, wait }) => {
    const day = el.locator(".lr-day:not([data-out])").nth(19); const d = await day.getAttribute("data-date"); await day.click(); await wait(); await p.keyboard.type("Lunch 12:30"); await key("Enter"); await wait(); const a = await log("add"); ok("calendar: click a day, type, enter", a.length === 1 && /Lunch/.test(JSON.stringify(a[0])) && JSON.stringify(a[0]).includes(d), a);
    await el.locator(`.lr-day[data-date="${d}"]`).focus(); await key("ArrowDown"); const want = new Date(`${d}T12:00`); want.setDate(want.getDate() + 7); ok("calendar: arrows walk weeks", (await p.evaluate(() => document.activeElement.dataset.date)) === want.toISOString().slice(0, 10));
    const e = el.locator(".lr-ev", { hasText: "Lunch" }).last(); await e.focus(); await key("Alt+ArrowRight"); await wait(); ok("calendar: alt and arrow move an event", (await log("move")).length === 1);
    const t = el.locator(".lr-ev", { hasText: "Ship it" }).first(); const r = await t.boundingBox(); await p.mouse.move(r.x + 20, r.y + 8); await p.mouse.down(); await p.mouse.move(r.x + 60, r.y + 60, { steps: 4 }); await p.mouse.move(r.x + 20, r.y + 145, { steps: 6 }); await p.mouse.up(); await wait(); ok("calendar: drag moves an event", (await log("move")).length === 2, await log("move"));
    await el.locator(".lr-ev", { hasText: "Board" }).click(); await wait(); await p.locator("[data-act=del]").click(); await wait(); ok("calendar: delete", (await log("delete")).length === 1 && (await el.locator(".lr-ev", { hasText: "Board" }).count()) === 0);
    await el.locator("[data-act=view]").click(); await wait(); ok("calendar: week view", (await el.locator(".lr-cal-col").count()) === 7);
  });
  await page("lr-gantt", async ({ p, el, key, log, wait }) => {
    const bar = el.locator(".lr-gbar").nth(4); await bar.focus(); await key("ArrowRight"); let l = await log("change"); ok("gantt: arrow moves a day", l.length === 1); await key("Shift+ArrowRight"); l = await log("change"); ok("gantt: shift resizes", l.length === 2 && l[1].start === l[0].start && l[1].end > l[0].end, l);
    const r = await bar.boundingBox(); await p.mouse.move(r.x + r.width / 2, r.y + 10); await p.mouse.down(); await p.mouse.move(r.x + r.width / 2 + 90, r.y + 10, { steps: 6 }); await p.mouse.up(); await wait(); l = await log("change"); ok("gantt: drag moves", l.length === 3 && l[2].start > l[1].start); ok("gantt: and pushes what follows", l[2].items[5].start >= l[2].end, l[2]?.items);
  });
  await page("lr-kanban", async ({ p, el, key, log, wait }) => {
    const col = (n) => el.locator(`[data-col="${n}"] .lr-kan-card`); await col("To do").first().focus(); await key("Space", "ArrowRight", "Space"); await wait(); let l = await log("move"); ok("kanban: keyboard moves across", l.length === 1 && l[0].to === "Doing", l); ok("kanban: counts follow", (await el.locator("[data-col=Doing] .lr-kan-n").textContent()) === "4/2");
    await wait(400); const a = await col("To do").first().boundingBox(); const z = await col("In review").first().boundingBox(); await p.mouse.move(a.x + 40, a.y + 20); await p.mouse.down(); await p.mouse.move(a.x + 80, a.y + 24, { steps: 4 }); await p.mouse.move(z.x + 60, z.y + 30, { steps: 12 }); await p.mouse.up(); await wait(700); l = await log("move"); ok("kanban: drag moves across", l.length === 2 && l[1].to === "In review", l);
    await el.locator("[data-col=Done] [data-act=add]").click(); await p.keyboard.type("Buy tape"); await key("Enter"); await wait(); ok("kanban: adds in place", (await log("add")).length === 1 && (await col("Done").count()) === 3);
  });
  await page("lr-tree", async ({ el, key, log, wait }) => {
    const rows = () => el.locator("[role=treeitem]:visible").count(); const n = await rows(); await el.locator("[role=treeitem]").first().click(); await wait(); ok("tree: click folds", (await rows()) !== n); const m = await rows(); const at = () => el.evaluate(() => document.activeElement.textContent.trim());
    await el.locator("[role=treeitem][tabindex='0']").focus(); await key("Home"); await key("ArrowRight"); await wait(); ok("tree: right opens", (await rows()) > Math.min(n, m) - 1 && (await el.locator("[role=treeitem]").first().getAttribute("aria-expanded")) === "true"); await key("ArrowRight"); ok("tree: right again steps in", /photos/.test(await at()), await at()); await key("ArrowLeft", "ArrowLeft"); await key("ArrowLeft"); await wait(); await key("r"); ok("tree: type to find", /README/.test(await at()), await at()); await key("Enter"); await wait(); ok("tree: enter picks", (await log("change")).length + (await log("open")).length > 0);
  });
  await page("lr-json", async ({ el, key, wait }) => { const n = await el.locator("[role=treeitem]:visible").count(); await el.locator("[role=treeitem][tabindex='0']").focus(); await key("ArrowLeft"); await wait(); ok("json: folds", (await el.locator("[role=treeitem]:visible").count()) < n); await el.locator("input").fill("ada"); await wait(); ok("json: search marks hits", (await el.locator("mark").count()) === 2, await el.locator("mark").count()); });
  await page("lr-diff", async ({ el, wait }) => { ok("diff: split and by word", (await el.locator("[data-split]").count()) === 1 && (await el.locator("mark").count()) > 0); const n = await el.locator("tr").count(); await el.locator(".lr-diff-fold button").first().click(); await wait(); ok("diff: unfolds", (await el.locator("tr").count()) > n); });
  await page("lr-diff", async ({ el }) => ok("diff: one column when narrow", (await el.locator("[data-split]").count()) === 0), { w: 390 });
  for (const n of [0, 1]) await page("lr-heatmap", async ({ p, el, key, wait }) => { await el.locator("[tabindex='0']").first().focus(); await key("ArrowRight", "ArrowDown"); await wait(); ok(`heatmap ${n}: arrows read a cell`, await p.locator(".lr-read").isVisible()); }, { n });
  await page("lr-kv", async ({ p, el, wait }) => { await p.context().grantPermissions(["clipboard-read", "clipboard-write"]); await el.locator("button").nth(3).click(); await wait(); ok("kv: copies", (await p.evaluate(() => navigator.clipboard.readText())) === "1Z 999 AA1 0123 4567 84"); });
  await page("lr-gauge", async ({ el, wait }) => { await wait(900); ok("gauge: is a meter", (await el.locator("[role=meter]").getAttribute("aria-valuenow")) === "68"); });
  await page("lr-meter", async ({ el }) => ok("meter: four parts", (await el.locator(".lr-meter > i").count()) === 4));
  await page("lr-funnel", async ({ el }) => ok("funnel: names the worst step", /13,200 gone/.test(await el.textContent())));
  await page("lr-timeline", async ({ el }) => ok("timeline: groups by day", (await el.locator("h3").count()) === 4));
  await page("lr-chart", async ({ el }) => ok("chart: right to left reads the same", (await el.locator("path.lr-line").count()) === 2), { query: "&dir=rtl" });

  await b.close(); s.close(); console.log(`${passes} passed. FAILS ${fails}`); process.exit(fails ? 1 : 0);
})();
