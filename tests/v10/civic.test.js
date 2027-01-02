/* Civic: every component by mouse and by keyboard. */
const { serve, chromium } = require("./lib"); let bad = 0; let n = 0; const ok = (c, m) => { n++; if (!c) { bad++; console.log("✗", m); } };
const TAGS = ["departures", "parking", "parcel", "donate", "petition", "volunteer", "library", "floor-plan", "kitchen", "queue", "chargers", "split-bill"];
(async () => {
  const s = await serve(); const b = await chromium.launch(); const ctx = await b.newContext({ viewport: { width: 1280, height: 900 }, reducedMotion: "reduce" }); const p = await ctx.newPage(); p.setDefaultTimeout(6000); p.on("pageerror", (e) => ok(false, `JS ${e.message}`)); p.on("console", (m) => m.type() === "error" && ok(false, `console ${m.text()}`));
  await p.goto(`${s.url}/v10/demo/stage.html?f=civic`); await p.waitForSelector("html[data-staged]");
  await p.evaluate(() => { window.got = []; for (const t of ["change", "input", "filter", "pay", "extend", "end", "add", "give", "sign", "borrow", "hold", "renew", "book", "cancel", "bump", "recall", "take", "call", "go"]) document.addEventListener(t, (e) => { if (e.target.localName?.startsWith("lr-") && e.target.localName !== "lr-segmented") window.got.push([e.target.localName, t, e.detail]); }); });
  const last = (tag, type) => p.evaluate(([a, t]) => window.got.filter((g) => g[0] === `lr-${a}` && g[1] === t).at(-1)?.[2], [tag, type]);
  const prop = (sel, k) => p.evaluate(([q, f]) => document.querySelector(q)[f], [sel, k]);
  const text = (sel) => p.locator(sel).first().innerText(); const count = (sel) => p.locator(sel).count(); const key = async (...ks) => { for (const k of ks) await p.keyboard.press(k); };
  const wait = (ms = 60) => p.waitForTimeout(ms); const focused = (f) => p.evaluate(`(() => { const a = document.activeElement; return ${f}; })()`);

  /* departures */
  const dep = p.locator("lr-departures");
  ok(await dep.locator(".lr-cv-dep-row").count() === 8, "eight departures");
  await dep.locator(".lr-cv-dep-row").first().click(); await wait(); ok(/Calling at Otter Lane, Fern Park, Saltmarsh Quay/.test(await dep.innerText()), "row opens its calls");
  await dep.locator(".lr-cv-dep-row").first().focus(); await key("ArrowDown", "Enter"); await wait(); ok(/Northbank/.test(await text("lr-departures .lr-cv-dep-calls")), "arrow then Enter opens the next");
  await dep.locator("lr-segmented label", { hasText: "Buses" }).click(); await wait(); ok(await dep.locator(".lr-cv-dep-row").count() === 2, "bus filter"); ok((await last("departures", "filter"))?.filter === "bus", "filter event");
  await dep.locator("lr-segmented input:checked").focus(); await key("ArrowLeft"); await wait(); ok(await prop("lr-departures", "filter") === "rail", "filter by keyboard");
  await p.evaluate(() => { const e = document.querySelector("lr-departures"); e.filter = "all"; e.platform = "4"; }); await wait(); ok(await dep.locator(".lr-cv-dep-row").count() === 1, "platform");
  await p.evaluate(() => { const e = document.querySelector("lr-departures"); e.platform = ""; e.items = "+5|A|1|cancelled; +9|B|2|+4; -3|Gone|3"; }); await wait(); const board = await dep.innerText(); ok(/Cancelled/.test(board) && /4 min late/.test(board) && !/Gone/.test(board), `statuses ${board}`);

  /* parking */
  const park = p.locator("lr-parking").first();
  await park.locator("[data-id=A1]").click({ force: true }); ok(!await prop("lr-parking", "value"), "taken bay refuses");
  await park.locator("[data-id=A2]").click(); await wait(); ok(await prop("lr-parking", "value") === "A2" && /€2\.40/.test(await park.locator("[data-act=pay]").innerText()), "pick bay, price");
  await park.locator("[data-id=A2]").focus(); await key("ArrowDown"); const below = await focused("a.dataset.id"); ok(/^B/.test(below), `arrow goes down a row (${below})`);
  await park.locator("[data-act=more]").click(); ok(/€3\.60/.test(await park.locator("[data-act=pay]").innerText()), "longer costs more");
  await park.locator("[data-act=pay]").focus(); await key("Enter"); await wait(2200); ok((await last("parking", "pay"))?.mins === 90 && /1:29:5\d/.test(await park.locator("[role=timer]").innerText()), `timer runs ${JSON.stringify(await last("parking", "pay"))} ${await park.locator("[role=timer]").innerText()}`);
  await park.locator("[data-act=extend]").click(); await wait(); ok(/1:59:/.test(await park.locator("[role=timer]").innerText()) && (await last("parking", "extend"))?.price === 1.2, "extend");
  await park.locator("[data-act=end]").click(); await wait(); ok((await last("parking", "end"))?.bay === "A2" && !await prop("lr-parking", "value"), "leave");

  /* parcel */
  const pcl = p.locator("lr-parcel");
  ok(/Arrives today 2 days late/.test((await text("lr-parcel h3")).replace(/\s+/g, " ")), "honest headline");
  await pcl.locator("[data-act=pick]").first().click(); await wait(); ok(/Seed potatoes/.test(await text("lr-parcel .lr-cv-pcl-what")), "open another");
  await pcl.locator("input").fill("ab"); await key("Enter"); await wait(); ok(/too short/.test(await pcl.innerText()), "short number refused");
  await pcl.locator("input").fill("zz 123 456"); await key("Enter"); await wait(); ok(await prop("lr-parcel", "value") === "ZZ123456" && (await last("parcel", "add"))?.number === "ZZ123456" && /Not moving yet/.test(await text("lr-parcel h3")), "add a number");

  /* donate */
  const don = p.locator("lr-donate");
  await don.locator("[data-act=amt][data-v='40']").click(); ok(/armrest/.test(await don.innerText()) && (await last("donate", "change"))?.value === 40, "impact follows");
  await key("ArrowRight"); await wait(); ok(await prop("lr-donate", "value") === 120, "arrows choose amount");
  await don.locator(".lr-cv-don-other input").fill("7"); await wait(); ok(await prop("lr-donate", "value") === 7 && /Give €7/.test(await don.innerText()) && await don.locator("[aria-checked=true]").count() === 0, "other amount");
  await don.locator(".lr-cv-don-other input").fill("abc"); await wait(); ok(await don.locator("[data-act=give]").isDisabled(), "nonsense cannot be given");
  await don.locator("[data-act=amt][data-v='15']").click(); await don.locator("lr-segmented label", { hasText: "Monthly" }).click(); await wait(); ok(/a month/.test(await don.locator("[data-act=give]").innerText()), "monthly");
  await don.locator("[data-act=give]").click(); await wait(300); ok((await last("donate", "give"))?.every === "monthly" && /€18,435/.test(await don.innerText()) && /Thank you/.test(await don.innerText()), "give moves the goal");
  await key("Enter"); await wait(); ok(await don.locator("[data-act=give]").count() === 1, "give again");

  /* petition */
  const pet = p.locator("lr-petition");
  await pet.locator("button[type=submit]").click(); await wait(); ok(/Pencil it in/.test(await pet.innerText()), "name required");
  await pet.locator("input").fill("Wren Holt"); await key("Enter"); await wait(300); const pt = await pet.innerText(); ok(/3,482/.test(pt) && /number 3,482/.test(pt.replace(/\s+/g, " ")) && /Wren Holt/.test(pt) && (await last("petition", "sign"))?.name === "Wren Holt", "signed");

  /* volunteer */
  const vol = p.locator("lr-volunteer");
  const shift = (role) => vol.locator(".lr-cv-vol-shift", { hasText: role }).first();
  await shift("Chop").click({ force: true }); await wait(); ok((await prop("lr-volunteer", "value")).split(",").length === 1, "clash refused");
  await shift("Drive the van").focus(); await key("Enter"); await wait(); ok((await last("volunteer", "change"))?.joined === true, "join by keyboard");
  ok(/Clashes|You are in/.test(await shift("Plant").innerText()), "overlap flagged");
  await key("Enter"); await wait(); ok((await last("volunteer", "change"))?.joined === false, "leave again");
  await key("ArrowRight"); ok(await focused("a.classList.contains('lr-cv-vol-shift') && !a.textContent.includes('Drive')"), "arrows cross days");

  /* library */
  const lib = p.locator("lr-library");
  await lib.locator("input[type=search]").fill("soup"); await wait(); ok(await lib.locator(".lr-cv-lib-book").count() === 1 && await focused("a.type === 'search'"), "search keeps focus");
  await lib.locator("input[type=search]").fill("qqqq"); await wait(); ok(/Yet/.test(await lib.innerText()), "no result");
  await lib.locator("input[type=search]").fill(""); await wait();
  await lib.locator("[aria-label='Borrow The Lighthouse Accountant']").click(); await wait(); ok((await last("library", "borrow"))?.title === "The Lighthouse Accountant" && /Due in 21 days/.test(await lib.innerText()), "borrow");
  await lib.locator("[aria-label='Place hold Moss: A Memoir']").focus(); await key("Enter"); await wait(); ok((await last("library", "hold"))?.place === 4, "hold joins the line");
  await lib.locator("lr-segmented label", { hasText: "Yours" }).click(); await wait(); ok(await lib.locator(".lr-cv-lib-book").count() === 5, "your pile");
  await lib.locator("[aria-label='Renew The Goose Who Knew']").click(); await wait(); ok(!await last("library", "renew"), "cannot renew with a queue");
  await lib.locator("[aria-label='Renew Knots for the Impatient']").click(); await wait(); ok((await last("library", "renew"))?.title === "Knots for the Impatient", "renew");

  /* floor plan */
  const plan = p.locator("lr-floor-plan");
  await plan.locator("[data-id=T2]").click({ force: true }); ok(!await prop("lr-floor-plan", "value"), "taken table");
  await plan.locator("[data-id=T1]").focus(); await key("Enter"); await wait(); ok(await prop("lr-floor-plan", "value") === "T1", "Enter picks");
  await key("ArrowRight", "ArrowRight", "ArrowDown"); const spot = await focused("a.dataset.id"); ok(spot && spot !== "T1", `grid arrows (${spot})`);
  await plan.locator("[data-act=book]").click(); await wait(); ok((await last("floor-plan", "book"))?.id === "T1" && /9 of 16 free/.test(await plan.innerText()), "book");
  await plan.locator("[data-act=cancel]").click(); await wait(); ok(/10 of 16 free/.test(await plan.innerText()), "cancel");

  /* kitchen */
  const kds = p.locator("lr-kitchen");
  ok(await kds.locator("[data-age=bad]").count() === 1 && await kds.locator("[data-age=sun]").count() === 1 && await kds.locator("[data-age=mint]").count() === 3, "ages colour");
  const age = await text("lr-kitchen .lr-cv-kds-age"); await wait(1300); ok(await text("lr-kitchen .lr-cv-kds-age") !== age, "clock ticks");
  await kds.locator(".lr-cv-kds-line").first().click(); await wait(); ok(await kds.locator(".lr-cv-kds-line[aria-pressed=true]").count() === 1, "strike a line");
  await kds.locator(".lr-cv-kds-bump").first().focus(); await key("Enter"); await wait(150); ok(await kds.locator(".lr-cv-kds-ticket").count() === 4 && (await last("kitchen", "bump"))?.table === "Table 7" && await focused("a.classList.contains('lr-cv-kds-bump')"), "bump keeps focus");
  await key("ArrowRight"); ok(/Bump (Counter|Table 11)/.test(await focused("a.getAttribute('aria-label')")), "arrows along the pass");
  await kds.locator("[data-act=recall]").click(); await wait(); ok(await kds.locator(".lr-cv-kds-ticket").count() === 5 && (await last("kitchen", "recall"))?.table === "Table 7", "recall");

  /* queue */
  const q = p.locator("lr-queue").first();
  await q.locator("[data-act=take]").click(); await wait(); ok(await prop("lr-queue", "value") === 47 && /A47/.test(await q.innerText()) && /5 ahead/.test(await q.innerText()), "take a number");
  await q.locator("[data-act=next]").focus(); await key("Enter"); await wait(); ok((await last("queue", "call"))?.number === 42 && /4 ahead/.test(await q.innerText()), "call next");
  for (let i = 0; i < 5; i++) await q.locator("[data-act=next]").click(); await wait(); ok(/Your turn/.test(await q.innerText()) && await q.locator("[data-act=next]").isDisabled(), "your turn, end of line");
  await q.locator("[data-act=leave]").click(); await wait(); ok(await prop("lr-queue", "value") === 0, "give it up");

  /* chargers */
  const ch = p.locator("lr-chargers");
  await ch.locator(".lr-cv-chg-pin").nth(2).click(); await wait(); ok(await prop("lr-chargers", "value") === "Brickfields hub" && await ch.locator(".lr-cv-chg-row[aria-pressed=true]").count() === 1, "pin selects row");
  await ch.locator("[data-act=go]").click(); ok((await last("chargers", "go"))?.name === "Brickfields hub", "directions");
  await ch.locator(".lr-cv-chg-row").first().focus(); await key("ArrowDown", "Enter"); await wait(); ok(await prop("lr-chargers", "value") === "Goose Green kerbside", "row by keyboard");
  await ch.locator("lr-segmented label", { hasText: "150 kW+" }).click(); await wait(); ok(await ch.locator(".lr-cv-chg-row").count() === 2 && await ch.locator(".lr-cv-chg-pin").count() === 2, "speed filter");
  await ch.locator("lr-segmented label", { hasText: "Any" }).click(); await ch.locator("[data-act=open]").click(); await wait(); ok(await ch.locator(".lr-cv-chg-row").count() === 4, "free only");

  /* split bill */
  const sb = p.locator("lr-split-bill");
  const pennies = () => p.evaluate(() => { const e = document.querySelector("lr-split-bill"); const each = [...e.querySelectorAll(".lr-cv-sb-amt")].reduce((a, x) => a + +x.dataset.v, 0); return [each, Math.round(parseFloat(e.querySelector(".lr-cv-sb-total strong").textContent.replace(/[^\d.]/g, "")) * 100)]; });
  let [a, t] = await pennies(); ok(a === t && t === 6261, `exact ${a} ${t}`);
  await sb.locator("[data-act=had][data-v=Bo]").first().click(); await wait(); [a, t] = await pennies(); ok(a === t, "exact after sharing");
  await sb.locator("[aria-label='Who had Mushroom thing'] [data-v=Bo]").focus(); await key("Enter"); await wait(); ok(await sb.locator("[aria-label='Who had Mushroom thing'] [aria-pressed=true]").count() === 1, "somebody must pay");
  await sb.locator("lr-segmented label", { hasText: "10%" }).click(); await wait(); [a, t] = await pennies(); ok(a === t && await prop("lr-split-bill", "tip") === 10, "tip");
  await sb.locator("[name=who]").fill("Di"); await key("Enter"); await wait(); await sb.locator("[name=what]").fill("Olives"); await sb.locator("[name=price]").fill("0,01"); await key("Enter"); await wait(); [a, t] = await pennies(); ok(a === t && await sb.locator(".lr-cv-sb-amt").count() === 4, "new person, one penny");
  await sb.locator("[data-act=drop]").last().click(); await wait(100); ok(await sb.locator(".lr-cv-sb-items > li").count() === 5, "remove item");
  const fuzz = await p.evaluate(async () => { const { share } = await import("/v10/kit/civic.js"); for (let i = 0; i < 3000; i++) { const w = Array.from({ length: 1 + (i % 9) }, (_, k) => ((i * 7 + k * 13) % 5)); const total = (i * 7919) % 100003; const out = share(total, w, i % w.length); const sum = out.reduce((x, y) => x + y, 0); if (w.some(Boolean) && (sum !== total || out.some((v, k) => !w[k] && v))) return `${total} ${w} ${out}`; } return ""; });
  ok(!fuzz, `share() ${fuzz}`);

  /* nothing at all, then one and fifty */
  const put = async (markup) => { await p.evaluate((h) => { document.querySelector("main").innerHTML = h; }, markup); await wait(500); };
  await put(TAGS.map((x) => `<section class="demo"><lr-${x}></lr-${x}></section>`).join("")); const bare = await p.locator("main").innerText(); ok(!/undefined|NaN|null|Invalid/.test(bare), `bare tags: ${bare.match(/.{20}(undefined|NaN|null|Invalid).{10}/)?.[0]}`); ok(await count(".lr-fail") === 0, "bare tags render"); ok(await count("[data-ready]") >= 12, "all upgraded");
  const fifty = (f) => Array.from({ length: 50 }, (_, i) => f(i)).join("; ");
  await put(`<lr-departures items="${fifty((i) => `+${i + 1}|Stop ${i}|${i}`)}"></lr-departures><lr-parcel items="${fifty((i) => `N${100000 + i}|Box ${i}|${i % 5}`)}"></lr-parcel><lr-volunteer items="${fifty((i) => `+${i % 7}|0${i % 9}:00-1${i % 9}:00|Job ${i}|20`)}"></lr-volunteer><lr-library items="${fifty((i) => `Book ${i}|A|1|1`)}"></lr-library><lr-chargers items="${fifty((i) => `Post ${i}|${i * 2}|${i}|50|0.5|1|20`)}"></lr-chargers><lr-split-bill people="A;B;C;D;E;F;G" items="${fifty((i) => `Thing ${i}|1.01`)}" tax="8.875" tip="18" currency="JPY"></lr-split-bill>`);
  ok(await count(".lr-cv-dep-row") === 12 && await count(".lr-fail") === 0, "fifty"); [a, t] = await p.evaluate(() => { const e = document.querySelector("lr-split-bill"); return [[...e.querySelectorAll(".lr-cv-sb-amt")].reduce((x, y) => x + +y.dataset.v, 0), +e.querySelector(".lr-cv-sb-total strong").textContent.replace(/[^\d]/g, "")]; }); ok(a === t && t > 0, `yen exact ${a} ${t}`);
  await b.close(); s.close(); console.log(`${n} checks, FAILS ${bad}`); process.exit(bad ? 1 : 0);
})().catch((e) => { console.log(e.message.slice(0, 900)); console.log("FAILS 1"); process.exit(1); });
