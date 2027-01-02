/* Drives every work component with mouse and keyboard, and checks the sums. */
const { serve, chromium } = require("./lib");
(async () => {
  const s = await serve(); const b = await chromium.launch(); const p = await b.newPage({ viewport: { width: 1280, height: 900 } }); let bad = 0;
  const ok = (v, what) => { if (!v) { bad++; console.log(`✗ ${what}`); } }; p.on("pageerror", (e) => ok(false, `JS ${e.message}`)); p.on("console", (m) => m.type() === "error" && ok(false, m.text()));
  await p.goto(`${s.url}/v10/demo/stage.html?f=work`); await p.waitForSelector("html[data-staged]"); await p.waitForTimeout(600);
  const demo = (i) => p.locator(`.demo[data-i="${i}"]`); const wait = (ms = 80) => p.waitForTimeout(ms); const press = async (k) => { await p.keyboard.press(k); await wait(); };
  const prop = (loc, k) => loc.evaluate((e, x) => e[x], k); const text = async (loc) => (await loc.textContent()).replace(/\s+/g, " ").trim();
  const listen = (loc, type) => loc.evaluate((e, t) => { e.log = []; e.addEventListener(t, (ev) => e.log.push(ev.detail)); }, type);
  const dragTo = async (from, to) => { await from.scrollIntoViewIfNeeded(); const a = await from.boundingBox(); const z = await to.boundingBox(); await p.mouse.move(a.x + a.width / 2, a.y + a.height / 2); await p.mouse.down(); await p.mouse.move(z.x + z.width / 2, z.y + z.height / 2, { steps: 8 }); await p.mouse.up(); await wait(450); };

  /* ticket queue */
  const tq = demo(0).locator("lr-ticket-queue"); await listen(tq, "reply");
  ok(/1 overdue/.test(await text(tq)), "overdue count"); ok((await text(tq.locator(".lr-wk-tq-row").first())).includes("late"), "most urgent first");
  await tq.locator(".lr-wk-tq-row").nth(2).click(); await wait(); ok((await text(tq.locator(".lr-wk-md-detail h4"))).includes("cyan"), "opens ticket");
  await tq.locator(".lr-wk-tq-row").nth(2).focus(); await press("ArrowDown"); await press("Enter"); ok((await text(tq.locator(".lr-wk-md-detail h4"))).includes("laptop"), "arrow and enter");
  await tq.locator("[data-act=assign]").click(); await wait(250); await p.locator(".lr-wk-menu [data-id=Priya]").click(); await wait(200); ok((await text(tq.locator("[data-act=assign]"))) === "Priya", "assign by mouse");
  await tq.locator("[data-act=pri]").focus(); await press("Enter"); await wait(250); await press("Home"); await press("Enter"); await wait(200); ok((await text(tq.locator("[data-act=pri]"))) === "Urgent", "priority by keys");
  await tq.locator(".lr-wk-tq-reply input").fill("On its way"); await tq.locator(".lr-wk-tq-reply input").press("Enter"); await wait(); ok((await text(tq.locator(".lr-wk-tq-thread"))).includes("On its way"), "reply shows"); ok((await prop(tq, "log"))[0]?.text === "On its way", "reply event");
  await tq.locator("[data-act=resolve]").click(); await wait(200); ok((await tq.locator(".lr-wk-tq-row").count()) === 4, "resolve removes"); await p.locator(".lr-toast-act").last().click(); await wait(200); ok((await tq.locator(".lr-wk-tq-row").count()) === 5, "undo restores");

  /* org chart */
  const org = demo(1).locator("lr-org-chart"); await listen(org, "select");
  ok((await org.locator(".lr-wk-org-card").count()) === 8, "closed branch hidden"); await org.locator("[data-act=fold]").last().click(); await wait(300); ok((await org.locator(".lr-wk-org-card").count()) === 11, "expand by mouse");
  await org.locator(".lr-wk-org-card").first().click(); await wait(); ok((await prop(org, "value")) === "Helen Moreau", "select sets value"); ok((await prop(org, "log"))[0]?.name === "Helen Moreau", "select event");
  await org.locator(".lr-wk-org-card").first().focus(); await press("ArrowDown"); await press("ArrowRight"); ok((await p.evaluate(() => document.activeElement.textContent)).includes("Nia"), "tree arrows");
  await press("ArrowUp"); ok((await p.evaluate(() => document.activeElement.textContent)).includes("Helen"), "up to boss");
  const ind = demo(2).locator("lr-org-chart"); ok((await ind.locator(".lr-wk-org-card").count()) === 5, "indented text parses"); ok((await ind.locator("ul ul ul .lr-wk-org-card").count()) === 2, "indented depth");
  const odd = await p.evaluate(async () => { const e = document.createElement("lr-org-chart"); e.items = "A|x|B; B|y|A"; document.body.append(e); await new Promise((r) => setTimeout(r, 60)); const n = e.querySelectorAll(".lr-wk-org-card").length; e.remove(); return n; }); ok(odd === 2, "a reporting cycle does not hang");

  /* okr */
  const okr = demo(3).locator("lr-okr"); const total = async () => +(await text(okr.locator(".lr-wk-okr-total"))).replace("%", "");
  ok((await total()) === 60, `rollup ${await total()}`); ok((await text(okr.locator(".lr-wk-okr-goal header .lr-num").first())) === "65%", "objective rollup");
  const knob = okr.locator(".lr-wk-okr-knob").first(); await knob.focus(); await press("End"); ok((await text(okr.locator(".lr-wk-okr-kr").first())).includes("20 min, target 20 min"), "falling target: End reaches it"); await press("Home"); ok((await text(okr.locator(".lr-wk-okr-kr").first())).includes("90 min"), "Home back to start");
  const k3 = okr.locator(".lr-wk-okr-slide").nth(3); await k3.scrollIntoViewIfNeeded(); const box = await k3.boundingBox(); await p.mouse.click(box.x + box.width - 2, box.y + box.height / 2); await wait(); ok((await text(okr.locator(".lr-wk-okr-kr").nth(3))).match(/(49\d|500) of 500/), "click on track");
  await okr.locator("[data-act=mood]").first().click(); await wait(); ok((await text(okr.locator("[data-act=mood]").first())) === "Wobbly", "confidence cycles");

  /* timesheet */
  const ts = demo(4).locator("lr-timesheet"); const grand = () => text(ts.locator(".lr-wk-ts-total .lr-num"));
  ok((await grand()) === "28:45", `week total ${await grand()}`);
  const cell = ts.locator(".lr-wk-ts-in[data-r=r0][data-d='3']"); await cell.fill("1.5"); await cell.press("Enter"); await wait(); ok((await grand()) === "30:15", "adds decimals"); ok((await cell.inputValue()) === "1:30", "normalised");
  ok((await p.evaluate(() => document.activeElement.dataset.r)) === "r1", "enter goes down"); await press("ArrowUp"); await press("ArrowRight"); ok((await p.evaluate(() => document.activeElement.dataset.d)) === "4", "arrows move cells");
  await cell.fill("banana"); await cell.press("Tab"); await wait(); ok((await cell.inputValue()) === "1:30", "rubbish rejected"); ok((await grand()) === "30:15", "total unchanged");
  await ts.locator("[data-act=timer]").first().click(); await wait(2600); ok(/0:0[2-9]/.test(await text(ts.locator("[data-live]"))), "timer runs"); await ts.locator("[data-act=timer]").first().click(); await wait(); ok((await ts.locator("[data-live]").count()) === 0, "timer stops");
  await p.setViewportSize({ width: 390, height: 800 }); await wait(300); await ts.locator("[data-act=day]").nth(1).click(); await wait(); ok((await ts.locator(".lr-wk-ts-in[data-r=r0][data-d='1']").isVisible()) && !(await ts.locator(".lr-wk-ts-in[data-r=r0][data-d='0']").isVisible()), "phone shows one day"); await p.setViewportSize({ width: 1280, height: 900 }); await wait(300);

  /* roster */
  const ro = demo(5).locator("lr-roster"); const gaps = () => text(ro.locator(".lr-wk-ro-score"));
  ok((await gaps()) === "2 gaps, 3 clashes", `roster score ${await gaps()}`);
  await ro.locator("[data-cell='Sat/Lunch']").click(); await wait(250); await p.locator(".lr-wk-menu [data-id=Bea]").click(); await wait(200); ok((await gaps()).startsWith("1 gap"), "menu assigns");
  await dragTo(ro.locator(".lr-wk-ro-person[data-name=Petra]"), ro.locator("[data-cell='Wed/Dinner']")); ok((await gaps()).startsWith("0 gaps"), `drag assigns ${await gaps()}`);
  await ro.locator("[data-cell='Wed/Dinner']").focus(); await press("Delete"); ok((await gaps()).startsWith("1 gap"), "delete removes"); await press("ArrowRight"); ok((await p.evaluate(() => document.activeElement.dataset.cell)) === "Thu/Dinner", "grid arrows");
  await ro.locator(".lr-wk-ro-person[data-name=Noor]").click(); await ro.locator("[data-cell='Wed/Dinner']").click(); await wait(); ok((await gaps()).startsWith("0 gaps"), "pick then tap");

  /* approvals */
  const ap = demo(6).locator("lr-approvals"); await listen(ap, "decide"); const waiting = () => ap.locator(".lr-wk-ap-row").count();
  await ap.locator(".lr-wk-ap-card [data-act=yes]").click(); await wait(200); ok((await waiting()) === 3, "approve"); ok((await prop(ap, "log"))[0]?.approved === true, "decide event");
  await ap.locator(".lr-wk-ap-card [data-act=no]").focus(); await press("Enter"); await ap.locator(".lr-wk-ap-no input").press("Enter"); await wait(); ok((await waiting()) === 3, "decline needs a reason"); await ap.locator("[data-act=reason]").first().click(); await ap.locator(".lr-wk-ap-no input").press("Enter"); await wait(200); ok((await waiting()) === 2, "decline with reason"); ok((await prop(ap, "log"))[1]?.reason === "Over budget", "reason sent");
  await p.locator(".lr-toast-act").last().click(); await wait(200); ok((await waiting()) === 3, "undo decline");
  await ap.locator("[data-act=all]").click(); await ap.locator("[data-act=yesall]").click(); await wait(250); ok(/All decided/.test(await text(ap)), "bulk approve");

  /* contacts */
  const co = demo(7).locator("lr-contacts"); await co.locator("input").fill("plumb"); await wait(); ok((await co.locator(".lr-wk-co-row").count()) === 1, "search"); ok((await text(co.locator(".lr-wk-co-card h4"))) === "Bruno Sá", "card follows search");
  await co.locator("input").fill("zzz"); await wait(); ok(/Nobody/.test(await text(co)), "empty search"); await co.locator("input").fill(""); await wait();
  await co.locator("input").press("ArrowDown"); await press("ArrowDown"); await press("Enter"); ok((await prop(co, "value")) === "Greta Lindqvist", `keys pick ${await prop(co, "value")}`);
  ok((await co.locator("a[href^='tel:']").getAttribute("href")) === "tel:+46701740605", "tel link"); await co.locator("[data-act=star]").click(); await wait(300); ok((await co.locator("section[aria-label=Starred] .lr-wk-co-row").count()) === 2, "unstar regroups");

  /* meeting */
  const mt = demo(8).locator("lr-meeting"); await mt.locator("[data-act=play]").click(); await wait(2100); ok(/^4:5\d$/.test(await text(mt.locator(".lr-wk-mt-clock"))), "meeting counts down");
  await mt.locator("textarea").fill("Shipped the thing"); await mt.locator(".lr-wk-mt-add input").fill("Order cyan @Priya"); await mt.locator(".lr-wk-mt-add input").press("Enter"); await wait(); ok((await text(mt.locator(".lr-wk-mt-acts"))) === "Order cyanPriya", "action with owner");
  await mt.locator("[data-act=next]").click(); await wait(100); ok((await mt.locator("textarea").inputValue()) === "" && (await text(mt.locator(".lr-wk-mt-topic"))).includes("printer"), "next item, fresh notes"); await mt.locator(".lr-wk-mt-item").first().click(); await wait(); ok((await mt.locator("textarea").inputValue()) === "Shipped the thing", "notes kept");
  await mt.locator(".lr-wk-mt-acts [role=checkbox]").focus(); await press("Space"); ok((await mt.locator(".lr-wk-mt-acts li[data-done]").count()) === 1, "action ticks");
  const over = await p.evaluate(async () => { const e = document.createElement("lr-meeting"); e.items = "Quick|0.01"; document.body.append(e); await new Promise((r) => setTimeout(r, 60)); e.querySelector("[data-act=play]").click(); await new Promise((r) => setTimeout(r, 2200)); const t = e.querySelector(".lr-wk-mt-clock").textContent; e.remove(); return t; }); ok(over.startsWith("+0:0"), `overrun counts up ${over}`);

  /* deals */
  const dl = demo(9).locator("lr-deals"); await listen(dl, "move"); const big = () => text(dl.locator(".lr-wk-dl-big .lr-num")); const inStage = (n) => dl.locator(`[data-stage=${n}] .lr-wk-dl-card`).count();
  ok((await big()) === "£55.7K", `weighted ${await big()}`);
  await dragTo(dl.locator("[data-key=d0] button"), dl.locator("[data-stage=Won] ul")); ok((await inStage("Won")) === 2, "drag to won"); ok((await big()) === "£71.9K", `reweighted ${await big()}`); ok((await prop(dl, "log"))[0]?.to === "Won", "move event");
  await dl.locator("[data-key=d0] button").focus(); await press("Shift+ArrowLeft"); await wait(400); ok((await inStage("Proposal")) === 2, "shift arrow moves"); await press("ArrowLeft"); ok((await p.evaluate(() => document.activeElement.closest("[data-stage]").dataset.stage)) === "Qualified", "arrows browse");
  await press("Enter"); await wait(250); await press("End"); await press("Enter"); await wait(300); ok((await inStage("Qualified")) === 1, "lost it"); await p.locator(".lr-toast-act").last().click(); await wait(200); ok((await inStage("Qualified")) === 2, "undo lost");

  /* sprint */
  const sp = demo(10).locator("lr-sprint"); ok((await text(sp.locator(".lr-wk-sp-days"))) === "4days left", "days left"); ok(/11 behind/.test(await text(sp)), "behind"); ok(/Left30Scope change\+8LandsDay 13 of 10/.test(await text(sp.locator(".lr-wk-sp-facts"))), await text(sp.locator(".lr-wk-sp-facts")));
  await sp.locator("[role=slider]").focus(); await press("Home"); ok((await text(sp.locator(".lr-wk-sp-tip"))) === "Day 0: 48 left", "scrub start"); await press("ArrowRight"); await press("ArrowRight"); await press("ArrowRight"); ok((await text(sp.locator(".lr-wk-sp-tip"))).includes("+6 scope"), "scrub shows scope");
  await sp.locator(".lr-wk-sp-plot").scrollIntoViewIfNeeded(); const pl = await sp.locator(".lr-wk-sp-plot").boundingBox(); await p.mouse.click(pl.x + pl.width * 0.5, pl.y + 40); await wait(); ok((await text(sp.locator(".lr-wk-sp-tip"))).startsWith("Day 5"), "scrub by mouse");

  /* standup */
  const su = demo(11).locator("lr-standup"); await listen(su, "done"); const name = () => text(su.locator(".lr-wk-su-name"));
  await su.locator("[data-act=go]").click(); await wait(2100); ok(/^0:5\d$/.test(await text(su.locator(".lr-wk-su-clock"))), "standup clock"); await press("Enter"); ok((await name()) === "Marcus Webb", "next speaker by key");
  await su.locator("[data-act=skip]").click(); await wait(); ok((await name()) === "Ines Carvalho", "skip"); await su.locator(".lr-wk-su-add input").fill("The build"); await su.locator(".lr-wk-su-add input").press("Enter"); await wait(); ok((await text(su.locator(".lr-wk-su-blocks"))).includes("Ines The build"), "blocker");
  for (let i = 0; i < 4; i++) { await su.locator("[data-act=next]").click(); await wait(120); } ok((await name()) === "Sit down.", "finishes"); ok((await prop(su, "log")).length === 1, "done event"); await su.locator("[data-act=again]").click(); await wait(); ok((await name()) === "Priya Shah", "again");

  /* decision */
  const de = demo(12).locator("lr-decision"); await listen(de, "change"); const votes = () => de.locator(".lr-wk-de-foot .lr-num").allTextContents();
  await de.locator("[data-act=vote]").nth(2).click(); await wait(); ok((await votes()).join() === "4,2,4", "vote"); ok(await de.locator("[data-act=decide]").isDisabled(), "a tie cannot be decided"); await de.locator("[data-act=vote]").nth(0).focus(); await press("Space"); ok((await votes()).join() === "5,2,3", "one vote each");
  await de.locator("[data-act=decide]").click(); await wait(700); ok((await prop(de, "value")) === "A barn in Wales", "decided"); ok((await de.locator(".lr-wk-de-stamp").count()) === 1, "stamped"); await press("Enter"); ok((await prop(de, "value")) === "", "reopen");

  /* nothing at all: every tag alone must be tidy */
  const bare = await p.evaluate(async () => { const tags = ["ticket-queue", "org-chart", "okr", "timesheet", "roster", "approvals", "contacts", "meeting", "deals", "sprint", "standup", "decision"]; const out = []; for (const t of tags) { const e = document.createElement(`lr-${t}`); e.style.width = "320px"; document.body.append(e); await new Promise((r) => setTimeout(r, 80)); if (/undefined|NaN|null|could not load/.test(e.textContent) || e.offsetHeight < 40) out.push(`${t}: ${e.textContent.slice(0, 80)}`); e.remove(); } return out; });
  ok(!bare.length, `bare tags: ${bare.join(" / ")}`);
  await b.close(); s.close(); console.log(`FAILS ${bad}`); process.exit(bad ? 1 : 0);
})();
