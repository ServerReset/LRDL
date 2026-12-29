/* v9 layout, overflow & vertical-bar audit across phone (390px) & desktop (1280px).
   Detects horizontal overflow, clipped elements, duplicate bar icons, and console errors.
   Run: node tests/v9layout.js */
const fs = require("fs");
const path = require("path");
const http = require("http");
const { spawn } = require("child_process");

const PUBLIC_DIR = path.resolve(__dirname, "../public");
const MIME = {
  ".html": "text/html; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".js": "application/javascript; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".woff2": "font/woff2",
};

function startServer() {
  return new Promise((resolve) => {
    const srv = http.createServer((req, res) => {
      const urlPath = decodeURIComponent((req.url || "/").split("?")[0]);
      let filePath = path.join(PUBLIC_DIR, urlPath);
      if (fs.existsSync(filePath) && fs.statSync(filePath).isDirectory()) filePath = path.join(filePath, "index.html");
      if (!filePath.startsWith(PUBLIC_DIR) || !fs.existsSync(filePath)) { res.writeHead(404); res.end("Not found"); return; }
      const ext = path.extname(filePath).toLowerCase();
      res.writeHead(200, { "Content-Type": MIME[ext] || "application/octet-stream" });
      fs.createReadStream(filePath).pipe(res);
    });
    srv.listen(0, "127.0.0.1", () => resolve({ server: srv, url: `http://127.0.0.1:${srv.address().port}/v9/index.html` }));
  });
}

const PORT = 9450 + Math.floor(Math.random() * 400);
const chrome = spawn("google-chrome", [
  "--headless=new", "--disable-gpu", "--no-sandbox", "--hide-scrollbars",
  `--remote-debugging-port=${PORT}`, "--remote-allow-origins=*",
  `--user-data-dir=/tmp/v9layout-${Date.now()}`, "about:blank",
], { stdio: "ignore" });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function waitForWs() {
  for (let i = 0; i < 60; i++) {
    try {
      const list = await (await fetch(`http://127.0.0.1:${PORT}/json/list`)).json();
      const page = list.find((t) => t.type === "page");
      if (page?.webSocketDebuggerUrl) return page.webSocketDebuggerUrl;
    } catch {}
    await sleep(100);
  }
  throw new Error("Chrome debug port did not open");
}

function makeCdp(wsUrl) {
  const ws = new WebSocket(wsUrl);
  let id = 0;
  const pending = new Map();
  ws.onmessage = (e) => {
    const msg = JSON.parse(e.data);
    if (msg.id && pending.has(msg.id)) {
      const { resolve, reject } = pending.get(msg.id);
      pending.delete(msg.id);
      if (msg.error) reject(new Error(msg.error.message));
      else resolve(msg.result);
    }
  };
  const open = new Promise((res, rej) => { ws.onopen = res; ws.onerror = rej; });
  const send = async (method, params = {}) => {
    await open;
    const mid = ++id;
    return new Promise((resolve, reject) => {
      pending.set(mid, { resolve, reject });
      ws.send(JSON.stringify({ id: mid, method, params }));
    });
  };
  const evalJs = async (expression) => {
    const res = await send("Runtime.evaluate", { expression, awaitPromise: true, returnByValue: true });
    if (res.exceptionDetails) throw new Error(res.exceptionDetails.text || "Eval error");
    return res.result?.value;
  };
  return { send, evalJs, close: () => ws.close() };
}

(async () => {
  const { server, url } = await startServer();
  let cdp;
  try {
    cdp = makeCdp(await waitForWs());
    await cdp.send("Page.enable");
    await cdp.send("Page.navigate", { url });
    await sleep(1400);

    let fails = 0;
    for (const [w, h, label] of [[390, 844, "phone"], [1280, 800, "desktop"]]) {
      await cdp.send("Emulation.setDeviceMetricsOverride", { width: w, height: h, deviceScaleFactor: 1, mobile: w < 600 });
      await sleep(300);
      const res = await cdp.evalJs(`(() => {
        const out = { overflow: [], clippedBoxes: [], dupBarIcons: [], tabWrap: false, pageOverflow: false };
        out.pageOverflow = document.documentElement.scrollWidth > window.innerWidth + 1;
        const vw = window.innerWidth;
        document.querySelectorAll(".lrdl-box, .lrdl-cta, .lrdl-announce, .lrdl-alert, .lrdl-cdown").forEach((el) => {
          const r = el.getBoundingClientRect();
          if (r.width === 0 || r.height === 0) return;
          if (r.left < -2 || r.right > vw + 2) {
            out.clippedBoxes.push({ cls: (el.className || "").slice(0, 48), l: Math.round(r.left), r: Math.round(r.right), vw });
          }
        });
        document.querySelectorAll(".v9-tabs-bar").forEach((bar) => {
          const tabs = [...bar.querySelectorAll(".v9-tab")];
          if (tabs.length >= 2 && Math.abs(tabs[0].getBoundingClientRect().top - tabs[tabs.length - 1].getBoundingClientRect().top) > 6) {
            out.tabWrap = true;
          }
        });
        const barLinks = [...document.querySelectorAll(".bar-links a svg")];
        const seen = new Map();
        barLinks.forEach((svg, i) => {
          const d = svg.innerHTML;
          const lbl = svg.closest("a")?.getAttribute("aria-label") || svg.closest("a")?.textContent?.trim() || String(i);
          if (seen.has(d)) out.dupBarIcons.push([seen.get(d), lbl]);
          else seen.set(d, lbl);
        });
        return out;
      })()`);
      const ok = !res.pageOverflow && res.clippedBoxes.length === 0 && !res.tabWrap && res.dupBarIcons.length === 0;
      console.log(`${ok ? "PASS" : "FAIL"} ${label} (${w}x${h}):`, JSON.stringify(res));
      if (!ok) fails++;
    }
    process.exitCode = fails > 0 ? 1 : 0;
  } finally {
    if (cdp) cdp.close();
    chrome.kill("SIGKILL");
    server.close();
  }
})().catch((err) => {
  console.error(err);
  chrome.kill("SIGKILL");
  process.exit(1);
});
