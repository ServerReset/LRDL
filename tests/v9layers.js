/* v9 3-layer architecture enforcement & single-line end-use test.
   Static checks verify Layer 2 components*.js never touch localStorage, setInterval,
   navigator.vibrate, or AudioContext directly.
   Dynamic headless Chrome checks verify window.LRDL_LAYERS, window.LRDL.services,
   one-line LRDL.mount()/render()/list(), DS.theme setters, and auto-GC'd DS.scheduler.every().
   Run: node tests/v9layers.js */
const fs = require("fs");
const path = require("path");
const http = require("http");
const { spawn } = require("child_process");

const PUBLIC_DIR = path.resolve(__dirname, "../public");
const V9_DIR = path.join(PUBLIC_DIR, "v9");
const MIME = {
  ".html": "text/html; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".js": "application/javascript; charset=utf-8",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".woff2": "font/woff2",
};

let passes = 0, fails = 0;
const check = (name, ok, detail = "") => {
  if (ok) { passes++; console.log(`PASS ${name}${detail ? " — " + detail : ""}`); }
  else { fails++; console.error(`FAIL ${name}${detail ? " — " + detail : ""}`); }
};

/* 1. Static Layer 2 boundary checks */
const compFiles = fs.readdirSync(V9_DIR).filter((f) => /^components.*\.js$/.test(f));
const leaks = { storage: [], interval: [], vibrate: [], audio: [] };
for (const f of compFiles) {
  const src = fs.readFileSync(path.join(V9_DIR, f), "utf8");
  if (/\b(localStorage|sessionStorage)\b/.test(src)) leaks.storage.push(f);
  if (/\bsetInterval\s*\(/.test(src)) leaks.interval.push(f);
  if (/navigator\.vibrate/.test(src)) leaks.vibrate.push(f);
  if (/\bAudioContext\b/.test(src)) leaks.audio.push(f);
}
check("Layer 2 zero direct localStorage/sessionStorage", leaks.storage.length === 0, leaks.storage.join(", "));
check("Layer 2 zero raw setInterval calls", leaks.interval.length === 0, leaks.interval.join(", "));
check("Layer 2 zero raw navigator.vibrate calls", leaks.vibrate.length === 0, leaks.vibrate.join(", "));
check("Layer 2 zero raw AudioContext calls", leaks.audio.length === 0, leaks.audio.join(", "));
const lrdlSrc = fs.readFileSync(path.join(V9_DIR, "lrdl.js"), "utf8");
check("Layer 3 lrdl.js has no duplicate __lrdlBaseHaptics listener", !lrdlSrc.includes("__lrdlBaseHaptics"));

/* 2. Dynamic Layer 1 / 2 / 3 checks in headless Chrome */
function startServer() {
  return new Promise((resolve) => {
    const srv = http.createServer((req, res) => {
      const urlPath = decodeURIComponent((req.url || "/").split("?")[0]);
      let filePath = path.join(PUBLIC_DIR, urlPath);
      if (fs.existsSync(filePath) && fs.statSync(filePath).isDirectory()) filePath = path.join(filePath, "index.html");
      if (!filePath.startsWith(PUBLIC_DIR) || !fs.existsSync(filePath)) { res.writeHead(404); res.end("Not found"); return; }
      res.writeHead(200, { "Content-Type": MIME[path.extname(filePath).toLowerCase()] || "application/octet-stream" });
      fs.createReadStream(filePath).pipe(res);
    });
    srv.listen(0, "127.0.0.1", () => resolve({ server: srv, url: `http://127.0.0.1:${srv.address().port}/v9/index.html` }));
  });
}

(async () => {
  const { server, url } = await startServer();
  const PORT = 9650 + Math.floor(Math.random() * 300);
  const chrome = spawn("google-chrome", [
    "--headless=new", "--disable-gpu", "--no-sandbox", "--hide-scrollbars",
    `--remote-debugging-port=${PORT}`, "--remote-allow-origins=*",
    `--user-data-dir=/tmp/v9layers-${Date.now()}`, "about:blank",
  ], { stdio: "ignore" });
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  let cdp;
  try {
    let wsUrl = null;
    for (let i = 0; i < 60; i++) {
      try {
        const list = await (await fetch(`http://127.0.0.1:${PORT}/json/list`)).json();
        wsUrl = list.find((t) => t.type === "page")?.webSocketDebuggerUrl;
        if (wsUrl) break;
      } catch {}
      await sleep(100);
    }
    if (!wsUrl) throw new Error("Chrome debug port did not open");
    const ws = new WebSocket(wsUrl);
    let id = 0;
    const pending = new Map();
    ws.onmessage = (e) => {
      const m = JSON.parse(e.data);
      if (m.id && pending.has(m.id)) {
        const { resolve, reject } = pending.get(m.id);
        pending.delete(m.id);
        m.error ? reject(new Error(m.error.message)) : resolve(m.result);
      }
    };
    cdp = {
      send: (method, params = {}) => new Promise((resolve, reject) => {
        const mid = ++id; pending.set(mid, { resolve, reject });
        ws.send(JSON.stringify({ id: mid, method, params }));
      }),
      close: () => ws.close(),
    };
    await new Promise((res, rej) => { ws.onopen = res; ws.onerror = rej; });
    await cdp.send("Page.enable");
    await cdp.send("Runtime.enable");
    await cdp.send("Page.navigate", { url });
    await sleep(1600);
    const evalJs = async (expression) => {
      const res = await cdp.send("Runtime.evaluate", { expression, awaitPromise: true, returnByValue: true });
      if (res.exceptionDetails) throw new Error(res.exceptionDetails.exception?.description || res.exceptionDetails.text);
      return res.result.value;
    };

    const res = await evalJs(`(async () => {
      const L = window.LRDL;
      const layers = window.LRDL_LAYERS;
      const reqServices = ["haptic","sound","resize","anim","ui","theme","store","scheduler","errors","a11y","form","toast","copy","fx","interact","bar"];
      const missingServices = reqServices.filter((k) => !L?.services?.[k]);

      /* One-line Layer 3 mount & render */
      const host = document.createElement("div");
      document.body.appendChild(host);
      const mounted = L.mount("ecom-cart-drawer", host);
      const rendered = L.render("hero-magnet", { title: "Single Line!" });
      host.remove();

      /* Theme service test */
      let themeHits = 0;
      const off = L.services.theme.onChange(() => themeHits++);
      L.services.theme.setPalette("reef", { persist: false });
      L.services.theme.setMode("dark", { persist: false });
      const pal = document.documentElement.dataset.palette;
      const mode = document.documentElement.dataset.theme;
      off();
      L.services.theme.setPalette("default", { persist: false });
      L.services.theme.setMode("light", { persist: false });

      /* Auto-GC'd scheduler.every() test */
      const timerEl = document.createElement("div");
      document.body.appendChild(timerEl);
      let ticks = 0;
      L.services.scheduler.every(timerEl, 40, () => ticks++);
      await new Promise((r) => setTimeout(r, 150));
      const beforeRm = ticks;
      timerEl.remove();
      await new Promise((r) => setTimeout(r, 160));
      const afterRm = ticks;

      /* DS.component.once() & DS.ui.el() tests */
      const { DS } = await import("./runtime.js");
      const onceBox = DS.ui.el("div", "once-test", "hello");
      onceBox.setAttribute("data-once-t", "1");
      document.body.appendChild(onceBox);
      let wireCount = 0;
      DS.component.once(document, "[data-once-t]", () => wireCount++, "once-t");
      DS.component.once(document, "[data-once-t]", () => wireCount++, "once-t");
      onceBox.remove();

      /* Single-fire haptic test on a plain button click */
      const testBtn = DS.ui.el("button", "", "Tap");
      document.body.appendChild(testBtn);
      let hapticCount = 0;
      const origHaptic = DS.haptic;
      DS.haptic = (...args) => { hapticCount++; return origHaptic?.(...args); };
      testBtn.click();
      DS.haptic = origHaptic;
      testBtn.remove();

      /* Layer 1 Universal Standards Engine (DS.std) tests */
      const S = L.standards;
      const stdAttrsStr = S.attrs({ radius: "xl", size: "lg", density: "roomy", stroke: "bold", textRole: "title", resize: "auto" });
      const stdTextHtml = S.text("kpi", "<42>");
      const cBox = DS.ui.el("div", "", "");
      cBox.style.width = "120px"; cBox.style.height = "60px";
      document.body.appendChild(cBox);
      const innerR = S.applyCorners(cBox, "xl", 10);
      let roSeen = false;
      S.resize(cBox, ({ width, height }) => { if (width > 0 && height > 0) roSeen = true; });
      await new Promise((r) => setTimeout(r, 120));
      const elW = cBox.style.getPropertyValue("--el-w");
      cBox.remove();

      const qrOut = DS.res.qrSvg({ data: "https://lordreset.duckdns.org/" });
      const qrOk = qrOut.includes('viewBox="0 0 33 33"') && qrOut.includes('<path d="M') && qrOut.includes('shape-rendering="crispEdges"');

      return {
        hasLayers: Boolean(layers?.layer1 && layers?.layer2 && layers?.layer3),
        version: L?.version,
        count: L?.count?.() || 0,
        fintechCount: L?.list?.("fintech")?.length || 0,
        missingServices,
        mountedOk: Boolean(mounted && mounted.matches("[data-cat-name='ecom-cart-drawer'][data-radius='lg'][data-size='sm'][data-stroke='std']")),
        mountedHasTextRole: Boolean(mounted?.querySelector("[data-text-role='heading']")),
        renderedOk: rendered.includes("Single Line!"),
        themeOk: pal === "reef" && mode === "dark" && themeHits >= 2,
        schedOk: beforeRm >= 2 && afterRm === beforeRm,
        schedDetail: { beforeRm, afterRm },
        onceOk: wireCount === 1 && onceBox.className === "once-test" && onceBox.textContent === "hello",
        hapticOnceOk: hapticCount === 1,
        hapticCount,
        stdCornersOk: S.corners(22, 10) === 12 && S.corners("pill", 10) === 999 && innerR === 12,
        stdAttrsOk: stdAttrsStr.includes('data-radius="xl"') && stdAttrsStr.includes('data-size="lg"') && stdAttrsStr.includes('data-density="roomy"') && stdAttrsStr.includes('data-stroke="bold"') && stdAttrsStr.includes('data-text-role="title"') && stdAttrsStr.includes('data-resize="auto"'),
        stdTextOk: stdTextHtml.includes('data-text-role="kpi"') && stdTextHtml.includes("&lt;42&gt;"),
        stdResizeOk: roSeen && elW === "120px",
        stdResizeDetail: { roSeen, elW },
        qrOk,
      };
    })()`);

    check("window.LRDL_LAYERS exposes all 3 layers", res.hasLayers, `v${res.version}, ${res.count} blocks`);
    check("LRDL.services exposes all core Layer 1 services", res.missingServices.length === 0, res.missingServices.join(", "));
    check("LRDL.mount() works in one line with standards", res.mountedOk && res.mountedHasTextRole);
    check("LRDL.render() works in one line", res.renderedOk);
    check("LRDL.list('fintech') returns 40 blocks", res.fintechCount === 40, String(res.fintechCount));
    check("DS.theme setters mutate DOM & fire onChange", res.themeOk);
    check("DS.scheduler.every() auto-stops when detached", res.schedOk, JSON.stringify(res.schedDetail));
    check("DS.component.once() & DS.ui.el() work cleanly", res.onceOk);
    check("single-fire haptics on button click (exact count=1)", res.hapticOnceOk, `count=${res.hapticCount}`);
    check("DS.std concentric corner math & applyCorners()", res.stdCornersOk);
    check("DS.std.attrs() emits all standard attributes", res.stdAttrsOk);
    check("DS.std.text() escapes HTML & applies role", res.stdTextOk);
    check("DS.std.resize() shared ResizeObserver publishes --el-w", res.stdResizeOk, JSON.stringify(res.stdResizeDetail));
    check("DS.res.qrSvg() emits real ISO/IEC 18004 QR SVG", res.qrOk);
    console.log(`\nLAYERS RESULT: ${passes} PASS, ${fails} FAIL`);
  } finally {
    cdp?.close();
    chrome.kill("SIGKILL");
    server.close();
  }
  process.exit(fails > 0 ? 1 : 0);
})();
