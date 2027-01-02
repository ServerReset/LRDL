/* Home family: real use by mouse and keyboard, and the sums checked. */
const { serve, chromium } = require("./lib");
(async () => {
  const s = await serve(); const b = await chromium.launch(); let bad = 0;
  const ok = (v, what) => { if (!v) { bad++; console.log(`✗ ${what}`); } };
  const ctx = await b.newContext({ viewport: { width: 1280, height: 1000 }, acceptDownloads: true, reducedMotion: "reduce", permissions: ["clipboard-read", "clipboard-write"] }); const p = await ctx.newPage();
  p.on("pageerror", (e) => ok(false, `JS ${e.message}`)); p.on("console", (m) => m.type() === "error" && ok(false, m.text()));
  await p.addInitScript(() => { Object.defineProperty(navigator, "share", { value: undefined }); });
  await p.goto(`${s.url}/v10/demo/stage.html?f=home`); await p.waitForSelector("html[data-staged]"); await p.waitForTimeout(300);
  const d = (i) => p.locator(`.demo[data-i="${i}"]`); const txt = (l) => l.innerText(); const wait = (ms) => p.waitForTimeout(ms); const key = async (k) => { await p.keyboard.press(k); await wait(60); };
  const add = async (box, v) => { await box.locator(".lr-hm-add input").fill(v); await key("Enter"); };
  const undo = async () => { await p.locator(".lr-toast-act").last().click(); await wait(100); };

  const plants = d(0); ok(/2 thirsty/.test(await txt(plants)), "plants: two thirsty");
  const fern = plants.locator(".lr-hm-sill-pot").nth(1); const droop = () => fern.locator("svg").getAttribute("style"); ok(/droop:1/.test(await droop()), "plants: late fern hangs");
  await fern.click(); ok(/droop:0\.00/.test(await droop()) && /1 thirsty/.test(await txt(plants)), "plants: water perks up");
  await undo(); ok(/2 thirsty/.test(await txt(plants)), "plants: undo");
  await fern.focus(); await key("ArrowRight"); ok(await p.evaluate(() => /Gerbera/.test(document.activeElement.textContent)), "plants: arrows roam"); await key("Enter"); ok(/1 thirsty/.test(await txt(plants)), "plants: water by key");
  await add(plants, "Aloe every 10 days"); ok(/Aloe\s+In 10 days/.test(await txt(plants)), "plants: add reads the interval");
  await plants.locator("li").last().hover(); await plants.locator("li").last().locator("[data-act=bin]").click(); ok(!/Aloe/.test(await txt(plants)), "plants: remove");

  const pets = d(1); const jobs = pets.locator(".lr-hm-pets-job"); await jobs.nth(0).click(); ok(await jobs.nth(0).getAttribute("aria-pressed") === "true" && /3 things left/.test(await txt(pets)), "pets: feed");
  for (const i of [1, 2, 3]) { await jobs.nth(i).focus(); await key("Space"); } ok(/smug/.test(await txt(pets)), "pets: all done by key");
  await pets.getByLabel("Weighs 0.1 more").click(); await pets.getByLabel("Weighs 0.1 more").click(); ok(/31\.6/.test(await txt(pets.locator(".lr-hm-pets-weight"))) && /7 weigh-ins/.test(await txt(pets)), "pets: one weigh-in a day");
  await pets.getByRole("button", { name: "Mochi" }).click(); ok(/Litter/.test(await txt(pets)) && /2 things left/.test(await txt(pets)), "pets: switch pet");

  const shop = d(2); await add(shop, "3 limes"); const fruit = () => txt(shop.locator(".lr-hm-shop-aisles section").first()); ok(/Limes\s+3/.test(await fruit()), "shop: quantity and aisle");
  await add(shop, "frozen peas"); ok(/Frozen\s+Frozen peas/.test(await txt(shop)), "shop: frozen aisle");
  await shop.getByRole("checkbox", { name: "Limes" }).click(); ok(/In the basket[\s\S]*Limes/.test(await txt(shop)), "shop: tick"); await shop.getByRole("checkbox", { name: "Spinach" }).focus(); await key("Space"); ok(await shop.locator(".lr-hm-shop-done li").count() === 2, "shop: tick by key");
  await shop.getByLabel("Share the list").click(); await wait(200); const clip = await p.evaluate(() => navigator.clipboard.readText()); ok(/Fruit and veg\n- Bananas \(6\)/.test(clip) && !/Limes/.test(clip), "shop: share text");
  await shop.getByRole("button", { name: "Empty it" }).click(); ok(await shop.locator(".lr-hm-shop-done").count() === 0, "shop: empty basket");

  const ch = d(3); const load = async () => (await ch.locator(".lr-hm-chores-person > header > .lr-num").allInnerTexts()).map((t) => +t.split("/")[1]);
  const first = await load(); ok(Math.max(...first) - Math.min(...first) <= 1, `chores: fair split ${first}`);
  const names = () => ch.locator(".lr-hm-chores-person").first().locator(".lr-hm-chores-name").allInnerTexts(); const wk = (await names()).join();
  await ch.getByLabel("Next week").click(); ok(/next week/.test(await txt(ch)) && (await names()).join() !== wk, "chores: rotates"); await ch.getByLabel("Previous week").click(); ok((await names()).join() === wk, "chores: same week same answer");
  const who = await ch.locator(".lr-hm-chores-person").first().locator("li").count(); await ch.locator(".lr-hm-chores-person").first().locator("[data-act=hand]").first().click(); ok(await ch.locator(".lr-hm-chores-person").first().locator("li").count() === who - 1, "chores: hand over");
  const box = ch.locator(".lr-hm-chores-person").first().getByRole("checkbox").first(); await box.focus(); await key("Space"); ok(await box.getAttribute("aria-checked") === "true", "chores: done by key");
  await add(ch, "Oven 5"); ok(/Oven/.test(await txt(ch)), "chores: add");

  const meal = d(4); const cell = (i) => meal.locator(`.lr-hm-meal-cell[data-i="${i}"]`); const dish = async (i) => (await cell(i).getAttribute("data-name")) || "nothing yet";
  await cell(2).click(); await meal.locator(".lr-hm-meal-pick [data-dish='Roast chicken']").click(); ok(await dish(2) === "Roast chicken", "meal: pick from menu");
  await cell(4).focus(); await key("Enter"); await p.keyboard.type("Soup"); await key("Enter"); await wait(100); ok(await dish(4) === "Soup", "meal: type a dish by key");
  await cell(1).focus(); await key("Space"); await key("ArrowRight"); await key("Space"); ok(await dish(3) === "Lentil dal", "meal: keyboard move");
  const a = await cell(3).boundingBox(); const z = await cell(9).boundingBox(); const was = await dish(9); await p.mouse.move(a.x + 30, a.y + 30); await p.mouse.down(); await p.mouse.move(z.x + 30, z.y + 30, { steps: 10 }); await p.mouse.up(); await wait(150); ok(await dish(9) === "Lentil dal" && await dish(3) === was, "meal: drag swaps");
  const chip = await meal.locator(".lr-hm-meal-tray li", { hasText: "Pesto" }).boundingBox(); const e = await cell(0).boundingBox(); await p.mouse.move(chip.x + 20, chip.y + 10); await p.mouse.down(); await p.mouse.move(e.x + 30, e.y + 30, { steps: 10 }); await p.mouse.up(); await wait(150); ok(await dish(0) === "Pesto pasta", "meal: drag from tray");
  await meal.getByRole("button", { name: "Shop for it" }).click(); await wait(150); ok(/Parmesan/.test(await txt(shop)) && /Tortillas\s+×2/.test(await txt(shop)), "meal: fills the shopping list");

  const sub = d(5); const total = () => txt(sub.locator(".lr-hm-subs-total"));
  ok(await total() === "£73.64", `subs: monthly ${await total()}`); await sub.getByRole("button", { name: "A year", exact: true }).click(); ok(await total() === "£883.64", `subs: yearly ${await total()}`);
  await sub.locator(".lr-row", { hasText: "gym" }).click(); await sub.getByRole("button", { name: "What if I drop it?" }).click(); ok(await total() === "£493.64" && /keeps £390\.00 a year/.test(await txt(sub)), "subs: what if");
  await sub.locator(".lr-row", { hasText: "Domain" }).focus(); await key("Enter"); const dl = p.waitForEvent("download"); await sub.getByRole("button", { name: "Remind me to cancel" }).click(); const ics = require("fs").readFileSync(await (await dl).path(), "utf8"); ok(/BEGIN:VEVENT/.test(ics) && /SUMMARY:Cancel Domain name\?/.test(ics) && /Reminder /.test(await txt(sub)), "subs: calendar reminder");
  await add(sub, "News 5 monthly"); ok(await total() === "£553.64", `subs: add ${await total()}`);

  const car = d(6); ok((await txt(car.locator(".lr-hm-car-eff"))).startsWith("6.0"), "car: consumption"); /* 285.5 L over 4720 km */
  await car.locator(".lr-hm-car-bar").first().focus(); await key("Enter"); ok(/over 692 km/.test(await txt(car.locator(".lr-hm-car-note"))), "car: pick a fill"); await key("ArrowRight"); await key("Enter"); ok(/over 638 km/.test(await txt(car.locator(".lr-hm-car-note"))), "car: arrows");
  await car.locator("input[name=odo]").fill("100"); await car.getByRole("button", { name: "Log fill" }).click(); ok(/must be past 52,930/.test(await txt(car)), "car: rejects going backwards");
  await car.locator("input[name=odo]").fill("53630"); await car.locator("input[name=amount]").fill("70"); await car.locator("input[name=cost]").fill("100"); await key("Enter"); ok((await txt(car.locator(".lr-hm-car-eff"))).startsWith("6.6") && /2,570 km/.test(await txt(car)), `car: logs a fill ${await txt(car.locator(".lr-hm-car-eff"))}`);
  await car.getByLabel("Mark service done").click(); ok(/15,000 km/.test(await txt(car)), "car: service reset");

  const wear = d(7); const top = () => txt(wear.locator("li[data-key=top] b")); await wear.getByLabel("Next top").click(); ok(await top() === "Oxford shirt", "wear: next"); await wear.locator("li[data-key=top] .lr-hm-wear-name").focus(); await key("ArrowRight"); ok(await top() === "Wool jumper", "wear: arrow keys");
  await wear.getByRole("button", { name: "Wear this" }).click(); ok(/On you today/.test(await txt(wear)), "wear: log it"); const mix = await txt(wear.locator(".lr-hm-wear-slots")); await wear.getByLabel("Surprise me").click(); ok(await txt(wear.locator(".lr-hm-wear-slots")) !== mix, "wear: shuffle");

  const w = d(8); await w.getByLabel("Watched episode 4 of The Quiet Harbour").click(); ok(/4 of 8/.test(await txt(w)), "watch: episode"); await w.getByLabel("Mark Paper Moons watched").click(); ok(/4 waiting/.test(await txt(w)), "watch: film done");
  await w.getByRole("button", { name: "Films" }).click(); ok(await w.locator(".lr-hm-watch-grid > li").count() === 3, "watch: filter"); await w.getByRole("button", { name: "Pick for me" }).count().then(async (n) => { ok(n === 0 || n === 1, "watch: pick button"); }); await w.getByRole("button", { name: "Everything" }).click();
  await w.getByRole("button", { name: "Pick for me" }).click(); await wait(200); ok(/Tonight: \S/.test(await txt(w)) && await w.locator("li[data-pick]").count() === 1, "watch: picks one");
  await add(w, "Andor series 12"); ok(/Andor[\s\S]*0 of 12/.test(await txt(w)), "watch: add a series");

  const sh = d(9); await sh.locator(".lr-hm-spine").first().focus(); await key("ArrowRight"); await key("Enter"); ok(await txt(sh.locator(".lr-hm-shelf-info h4")) === "Middlemarch", "shelf: arrows and pull out");
  const rated = () => sh.locator("[role=radio][aria-checked=true]").getAttribute("data-i"); await sh.locator("[role=radio][data-i='2']").click(); ok(await rated() === "2", "shelf: rate"); await sh.locator("[role=radio][data-i='2']").focus(); await key("ArrowRight"); ok(await rated() === "3", "shelf: rate by key");
  await sh.getByRole("button", { name: "Loved", exact: true }).click(); ok(await sh.locator(".lr-hm-spine").count() === 5, `shelf: filter ${await sh.locator(".lr-hm-spine").count()}`); await add(sh, "Solaris by Stanislaw Lem"); ok(await txt(sh.locator(".lr-hm-shelf-info h4")) === "Solaris" && /Lem/.test(await txt(sh)), "shelf: add");

  const bd = d(11); ok(/12\s+days to Maya turning 34/.test((await txt(bd)).replace(/\n+/g, " ")), "bday: countdown"); await bd.locator(".lr-hm-bday-cake").click(); ok(await bd.locator(".lr-hm-flame").count() === 0, "bday: blow out");
  await bd.locator("input[name=idea]").fill("A trowel"); await key("Enter"); ok(/1 of 4 sorted/.test(await txt(bd)), "bday: add idea"); await bd.getByRole("checkbox", { name: "Wool socks" }).click(); ok(/2 of 4 sorted/.test(await txt(bd)), "bday: tick idea");
  await bd.locator(".lr-row", { hasText: "Grandad" }).focus(); await key("Enter"); ok(/crosswords/.test(await txt(bd)), "bday: open another"); await add(bd, "Rosa 3 June 1988"); ok(/Rosa/.test(await txt(bd)), "bday: add"); await add(bd, "Nobody"); ok(!/Nobody\s+/.test(await txt(bd.locator(".lr-hm-bday-list ul").first())), "bday: needs a date");

  const pk = d(12); const pct = () => txt(pk.locator(".lr-hm-pack-side .lr-num")); await pk.getByRole("checkbox", { name: "Passport or ID" }).click(); ok(await pct() !== "0%", "pack: progress"); await pk.getByRole("button", { name: "Cold" }).click(); ok(/Warm coat/.test(await txt(pk)) && !/Sunscreen/.test(await txt(pk)), "pack: weather");
  await pk.getByRole("button", { name: "Beach" }).focus(); await key("Enter"); ok(/Swimwear/.test(await txt(pk)), "pack: trip by key"); await pk.getByLabel("One night more").click(); ok(/5 nights/.test(await txt(pk)) && /×6/.test(await txt(pk)), "pack: nights");
  await add(pk, "Snorkel"); ok(/Snorkel/.test(await txt(pk)), "pack: add"); const open = pk.locator("[role=checkbox][aria-checked=false]"); while (await open.count()) await open.first().click(); ok(await pct() === "100%" && /zip it/.test(await txt(pk)), "pack: done");

  /* pure sums */
  const m = await p.evaluate(async () => { const H = await import("/v10/kit/home.js"); const fair = []; const chores = [4, 3, 3, 2, 2, 1, 1].map((effort) => ({ effort })); const total = [0, 0, 0]; const did = [0, 0, 0]; for (let w = 0; w < 30; w++) H.rota(["a", "b", "c"], chores, w).forEach((who, i) => { total[who] += chores[i].effort; if (!i) did[who]++; });
    return { month: H.nextCharge("2026-01-31", "month", "2026-02-01"), later: H.nextCharge("2026-01-31", "month", "2026-03-05"), year: H.nextCharge("2024-02-29", "year", "2025-01-01"), week: H.nextCharge("2026-01-01", "week", "2026-01-15"), pennies: H.totals([{ cents: 10, cycle: "month" }, { cents: 20, cycle: "month" }]).year, spread: Math.max(...total) - Math.min(...total), did, age: H.birthday({ y: 2000, m: 3, d: 1 }, "2026-03-02"), leap: H.birthday({ y: 2000, m: 2, d: 29 }, "2027-01-01").next, aisles: ["coconut milk", "lemon cake", "ice cream", "cat food", "oat milk", "peas", "pears"].map((x) => H.AISLES[H.aisleOf(x)][0]) }; });
  ok(m.month === "2026-02-28" && m.later === "2026-03-31" && m.year === "2025-02-28" && m.week === "2026-01-15", `sums: next charge ${JSON.stringify(m)}`);
  ok(m.pennies === 360, "sums: exact pennies"); ok(m.spread <= 2 && Math.min(...m.did) >= 8, `sums: fair over 30 weeks ${m.spread} ${m.did}`); ok(m.age.age === 27 && m.age.days === 364 && m.leap === "2027-03-01", "sums: birthdays");
  ok(m.aisles.join() === "Cupboard,Bakery,Frozen,Household,Dairy and eggs,Frozen,Fruit and veg", `sums: aisles ${m.aisles}`);
  /* bare tags, many items, saving */
  const bare = await p.evaluate(async () => { const tags = ["plants", "pets", "shopping-list", "chores", "meal-plan", "subscriptions", "wardrobe", "car-log", "watchlist", "shelf", "birthdays", "packing"]; const out = []; for (const t of tags) { const e = LR.make[t](); document.body.append(e); await new Promise((r) => setTimeout(r)); if (/undefined|NaN|null|Infinity|\[object/.test(e.textContent) || e.querySelector(".lr-fail") || e.offsetHeight < 40) out.push(t); e.remove(); } return out; });
  ok(!bare.length, `bare tags: ${bare}`);
  const saved = await p.evaluate(async () => { const tick = () => new Promise((r) => setTimeout(r)); const make = () => { const e = LR.make["shopping-list"]({ save: "t-shop" }); document.body.append(e); return e; }; const one = make(); await tick(); one.add(["Kept thing"]); one.remove(); await tick(); const two = make(); await tick(); const hit = two.textContent.includes("Kept thing"); two.remove(); return hit; });
  ok(saved, "save: survives");
  const many = await p.evaluate(async () => { const e = LR.make.plants({ items: Array.from({ length: 50 }, (_, i) => `P${i}|${1 + (i % 9)}|${i % 12}`).join(";") }); document.body.append(e); await new Promise((r) => setTimeout(r)); const n = e.querySelectorAll("li").length; e.remove(); return n; });
  ok(many === 50, "fifty plants");
  await b.close(); s.close(); console.log(`FAILS ${bad}`); process.exit(bad ? 1 : 0);
})().catch((e) => { console.log(e.message.split("\n").slice(0, 6).join("\n")); console.log("FAILS 1"); process.exit(1); });
