/* The bar on a long real page: fit at every size, morph, spy, settings, keys. */
const { serve, chromium } = require("./lib");
(async () => {
  const s = await serve(); const b = await chromium.launch(); let fails = 0;
  const ok = (v, m) => { if (!v) fails++; console.log(`${v ? "✓" : "✗"} ${m}`); };
  const open = async (w, h, path = "apps/_barlab.html", o = {}) => { const ctx = await b.newContext({ viewport: { width: w, height: h }, ...o }); const p = await ctx.newPage(); p.on("pageerror", (e) => ok(false, `JS ${e.message}`)); await p.goto(`${s.url}/v10/${path}`); await p.evaluate(() => LR.ready); await p.waitForTimeout(500); return p; };
  const ev = (p, f, a) => p.evaluate(f, a); const gap = (p, ms = 750) => p.waitForTimeout(ms);
  const isOpen = (p) => ev(p, () => document.querySelector("lr-bar").hasAttribute("data-open"));
  const current = (p) => ev(p, () => document.querySelector(".lr-bar-links [aria-current]")?.textContent ?? "");

  for (const [w, h] of [[200, 200], [280, 600], [320, 320], [390, 844], [768, 1024], [1280, 800], [1920, 1080], [3840, 2160], [5120, 1440]]) {
    const p = await open(w, h);
    const m = await ev(p, () => { const g = document.querySelector(".lr-bar-glass").getBoundingClientRect(); const k = [...document.querySelectorAll(".lr-bar-brand,.lr-bar-links a,.lr-bar-tools button")].filter((x) => x.offsetParent).map((x) => x.getBoundingClientRect()).sort((a, c) => a.left - c.left); return { inside: g.left >= 0 && g.right <= innerWidth && g.bottom <= innerHeight, fits: k.every((r) => r.left >= g.left - 1 && r.right <= g.right + 1), apart: k.every((r, i) => !i || r.left >= k[i - 1].right - 1), side: document.documentElement.scrollWidth <= innerWidth, space: parseFloat(getComputedStyle(document.body).paddingBottom) >= g.height, lens: Boolean(document.querySelector(".lr-bar-glass[data-lens]")) }; });
    ok(Object.values(m).every(Boolean), `${w}x${h} pill fits ${JSON.stringify(m)}`);
    await ev(p, () => document.querySelector("lr-bar").open("settings")); await gap(p);
    const q = await ev(p, () => { const g = document.querySelector(".lr-bar-glass").getBoundingClientRect(); const x = document.querySelector(".lr-bar-panel"); return { inside: g.top >= 0 && g.left >= 0 && g.right <= innerWidth && g.bottom <= innerHeight, tall: x.clientHeight > 80, wide: x.scrollWidth <= x.clientWidth + 1, oneLens: [...document.querySelectorAll("filter")].some((f) => Math.abs(f.getAttribute("height") - g.height) < 1.5) }; });
    ok(Object.values(q).every(Boolean), `${w}x${h} settings fit ${JSON.stringify(q)}`); await p.context().close();
  }

  let p = await open(1280, 800);
  await p.click(".lr-bar-links a:nth-of-type(4)"); await gap(p, 1400);
  ok(await current(p) === "Questions" && await ev(p, () => Math.abs(document.getElementById("questions").getBoundingClientRect().top) < 90), "link scrolls to its section and takes the droplet");
  const d = await ev(p, () => { const a = document.querySelector(".lr-bar-links [aria-current]").getBoundingClientRect(); const x = document.querySelector(".lr-bar-links .lr-bar-drop").getBoundingClientRect(); return Math.abs(a.left - x.left) + Math.abs(a.width - x.width); }); ok(d < 2, "droplet sits exactly on the current link");
  await ev(p, () => scrollTo(0, 0)); await gap(p, 400); ok(await current(p) === "", "no current link above the first section");
  await ev(p, () => scrollTo(0, 1e6)); await gap(p, 400); ok(await current(p) === "Visit" && await ev(p, () => +getComputedStyle(document.querySelector("lr-bar")).getPropertyValue("--read") === 1), "page end: last section, gauge full");

  await p.click("[data-act=contents]"); await gap(p); ok(await isOpen(p) && await ev(p, () => document.activeElement.matches("input")), "contents opens with the filter focused");
  await p.keyboard.type("freeze"); await gap(p, 150); ok(await ev(p, () => document.querySelectorAll(".lr-bar-toc a").length === 2 && document.querySelector(".lr-bar-toc mark").textContent === "freeze"), "filter keeps the matching heading and marks it");
  await p.keyboard.type("zzz"); await gap(p, 150); ok(await ev(p, () => /Nothing here/.test(document.querySelector(".lr-bar-page").textContent)), "filter with no match says so");
  await p.keyboard.press("Escape"); await gap(p); ok(!await isOpen(p) && await ev(p, () => document.activeElement.dataset.act === "contents" && document.querySelector(".lr-bar-panel").hidden), "Escape closes and returns focus");
  await p.click("[data-act=contents]"); await gap(p); await p.keyboard.type("rye"); await gap(p, 150); await p.keyboard.press("ArrowDown"); await p.keyboard.press("Tab"); await p.keyboard.press("Enter"); await gap(p, 1400); ok(!await isOpen(p) && await ev(p, () => location.hash === "#rye") && await current(p) === "Flour", `heading picked by keyboard ${await ev(p, () => [location.hash, scrollY, document.activeElement.className])} ${await current(p)}`);
  await ev(p, () => document.querySelector("[data-act=contents]").focus()); await p.keyboard.press("ArrowRight"); ok(await ev(p, () => document.activeElement.dataset.act === "settings"), "arrows walk the bar"); await p.keyboard.press("ArrowRight"); ok(await ev(p, () => document.activeElement.matches(".lr-bar-brand")), "and wrap to the brand");

  await p.click("[data-act=settings]"); await gap(p); await p.click("[data-v=dark]"); await gap(p); ok(await ev(p, () => document.documentElement.dataset.theme === "dark"), "theme");
  await p.keyboard.press("ArrowLeft"); await gap(p); ok(await ev(p, () => document.documentElement.dataset.theme === "light" && document.activeElement.dataset.v === "light"), "theme by arrow key");
  await p.click("[data-v=reef]"); await gap(p); ok(await ev(p, () => document.documentElement.dataset.palette === "reef"), "palette");
  await p.click("[data-v=sm]"); await gap(p, 300); ok(await ev(p, () => document.documentElement.dataset.text === "sm"), "small text"); await p.click("[data-v=top]"); await gap(p); ok(await ev(p, () => document.querySelector(".lr-bar-glass").getBoundingClientRect().top < 20 && parseFloat(getComputedStyle(document.body).paddingTop) > 60), "bar moves to the top and the page makes room");
  await p.click("[data-flip^=glass]"); await gap(p, 300); ok(await ev(p, () => !document.querySelector("[data-lens]")), "glass off"); await p.click("[data-flip^=glass]"); await gap(p, 300); ok(await ev(p, () => Boolean(document.querySelector("[data-lens]"))), "glass on");
  await p.mouse.click(5, 790); await gap(p); ok(!await isOpen(p), "click outside closes");
  await p.reload(); await ev(p, () => LR.ready); await gap(p, 300); ok(await ev(p, () => document.querySelector("lr-bar").edge === "top" && document.documentElement.dataset.palette === "reef"), "edge and palette are remembered");
  await p.click("[data-act=settings]"); await gap(p); await p.click("[data-act=reset]"); await gap(p); ok(await ev(p, () => !document.documentElement.dataset.palette && !document.querySelector("[data-act=reset]")), "reset clears and hides itself");
  await ev(p, () => { const x = LR.make.section({ title: "Late arrival" }); document.querySelector("main").append(x); }); await gap(p, 500); ok(await ev(p, () => [...document.querySelectorAll(".lr-bar-links a")].at(-1).textContent.endsWith("Late arrival")), "a section added later gets a link");
  await p.context().close();

  p = await open(390, 844); ok(await ev(p, () => document.querySelector(".lr-bar-row").dataset.fit === "icons" && [...document.querySelectorAll(".lr-bar-links a")].filter((a) => !a.hidden).length >= 3), "phone: icons");
  await ev(p, () => scrollTo(0, 1e6)); await gap(p, 500); ok(await ev(p, () => !document.querySelector(".lr-bar-links [aria-current]").hidden), "phone: the window of links follows the reader");
  await p.click("[data-act=settings]"); await p.waitForTimeout(90); const mid = await ev(p, () => document.querySelector(".lr-bar-glass").offsetHeight); await gap(p); const end = await ev(p, () => document.querySelector(".lr-bar-glass").offsetHeight); ok(mid > 60 && mid < end, `phone: the pill itself grows (${mid} then ${end})`);
  await p.click("[data-act=contents]"); await gap(p); ok(await isOpen(p) && await ev(p, () => Boolean(document.querySelector(".lr-bar-toc"))), "phone: switches page in place"); await p.click("[data-act=contents]"); await p.click("[data-act=contents]"); await gap(p); ok(await isOpen(p) && await ev(p, () => !document.querySelector(".lr-bar-panel").hidden && document.querySelector(".lr-bar-panel").getAnimations().length === 0), "phone: reopening mid-close works"); await p.context().close();

  p = await open(200, 200); await p.click("[data-act=contents]"); await gap(p); await p.locator(".lr-bar-more button").click(); await gap(p); ok(await ev(p, () => Boolean(document.querySelector(".lr-bar-panel .lr-set"))), "watch: settings through the menu"); await p.click(".lr-bar-contents"); await gap(p); ok(!await isOpen(p), "watch: one button closes it"); await p.context().close();

  p = await open(1920, 1080); await ev(p, () => LR.prefs.set("distance", "far")); await gap(p, 400); await ev(p, () => document.querySelector(".lr-bar-brand").focus()); await p.keyboard.press("ArrowRight"); await p.keyboard.press("Enter"); await gap(p, 1400); ok(await current(p) === "Starters", "TV: D-pad and OK"); await ev(p, () => document.querySelector("[data-act=settings]").focus()); await p.keyboard.press("Enter"); await gap(p); const was = await ev(p, () => document.activeElement.className); await p.keyboard.press("ArrowDown"); await p.keyboard.press("ArrowDown"); ok(await ev(p, () => Boolean(document.activeElement.closest("lr-bar"))), `TV: focus stays reachable (${was})`); await p.context().close();

  p = await open(1280, 900, "demo/stage.html?f=bar", { reducedMotion: "reduce" }); await p.waitForSelector("html[data-staged]");
  await p.click("lr-theme-toggle button"); await gap(p, 300); ok(await ev(p, () => document.documentElement.dataset.theme === "dark" && document.querySelector(".lr-sky").getAttribute("aria-checked") === "true"), "sun and moon"); await p.keyboard.press("Space"); await gap(p, 300); ok(await ev(p, () => document.documentElement.dataset.theme === "light"), "sun and moon by keyboard");
  await p.click("lr-palettes [data-v=candy]"); await gap(p, 300); ok(await ev(p, () => document.querySelector("lr-settings [data-v=candy]").getAttribute("aria-checked") === "true"), "pickers agree with each other"); await p.keyboard.press("Home"); await gap(p, 300); ok(await ev(p, () => !document.documentElement.dataset.palette), "chips by keyboard");
  await p.click("lr-settings [data-flip^=sound]"); ok(await ev(p, () => document.documentElement.dataset.sound === "on"), "toggles"); await p.click("lr-bar [data-act=contents]"); await gap(p, 300); await p.click(".lr-bar-toc a >> nth=2"); await gap(p, 300); ok(await current(p) === "Moorings", "inline bar with plain items");
  await b.close(); s.close(); console.log(`FAILS ${fails}`); process.exit(fails ? 1 : 0);
})();
