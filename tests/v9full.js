/* v9 comprehensive multi-page, multi-viewport, functional & screenshot suite.
   Tests index.html, just1.html, lordreset.html, services.html across
   320, 390, 768, 1024, 1280, 1440px, exercises interactive components,
   and saves screenshots to SHOTS_DIR (if set) or scratch dir.
   Run: node tests/v9full.js */
const fs = require("fs");
const path = require("path");
const http = require("http");
const { spawn } = require("child_process");

const PUBLIC_DIR = path.resolve(__dirname, "../public");
const SHOTS_DIR = process.env.SHOTS_DIR || "/home/antigravity/.gemini/jetski/brain/v1/default/jetski_remote_agents_3p_devbox/ed4cff8f-d428-4293-a06d-09b2d7ec19b3/scratch/shots";
fs.mkdirSync(SHOTS_DIR, { recursive: true });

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
      let urlPath = decodeURIComponent((req.url || "/").split("?")[0]);
      /* Map production mount path /lrdl/v9/* to public/v9/* so lordreset.html & services.html load cleanly */
      if (urlPath.startsWith("/lrdl/")) urlPath = urlPath.slice(5);
      let filePath = path.join(PUBLIC_DIR, urlPath);
      if (fs.existsSync(filePath) && fs.statSync(filePath).isDirectory()) filePath = path.join(filePath, "index.html");
      if (!filePath.startsWith(PUBLIC_DIR) || !fs.existsSync(filePath)) {
        if (urlPath.startsWith("/assets/")) { res.writeHead(200, { "Content-Type": "text/css" }); res.end(""); return; }
        res.writeHead(404); res.end("Not found"); return;
      }
      const ext = path.extname(filePath).toLowerCase();
      res.writeHead(200, { "Content-Type": MIME[ext] || "application/octet-stream" });
      fs.createReadStream(filePath).pipe(res);
    });
    srv.listen(0, "127.0.0.1", () => resolve({ server: srv, base: `http://127.0.0.1:${srv.address().port}` }));
  });
}

const PORT = 9500 + Math.floor(Math.random() * 350);
const chrome = spawn("google-chrome", [
  "--headless=new", "--disable-gpu", "--no-sandbox", "--hide-scrollbars",
  `--remote-debugging-port=${PORT}`, "--remote-allow-origins=*",
  `--user-data-dir=/tmp/v9full-${Date.now()}`, "about:blank",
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
  const errors = [];
  ws.onmessage = (e) => {
    const msg = JSON.parse(e.data);
    if (msg.method === "Runtime.exceptionThrown") {
      errors.push(msg.params?.exceptionDetails?.text || "Runtime exception");
    }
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
  const shot = async (name) => {
    const { data } = await send("Page.captureScreenshot", { format: "png" });
    fs.writeFileSync(path.join(SHOTS_DIR, `${name}.png`), Buffer.from(data, "base64"));
  };
  return { send, evalJs, shot, errors, close: () => ws.close() };
}

const PAGES = [
  { name: "index", path: "/v9/index.html" },
  { name: "just1", path: "/v9/just1.html" },
  { name: "lordreset", path: "/v9/lordreset.html" },
  { name: "services", path: "/v9/services.html" },
];
const VIEWPORTS = [
  [320, 568],
  [390, 844],
  [768, 1024],
  [1024, 768],
  [1280, 800],
  [1440, 900],
];

let fails = 0;
const check = (ok, label, detail) => {
  console.log(`${ok ? "PASS" : "FAIL"} ${label}${!ok && detail ? "  " + JSON.stringify(detail) : ""}`);
  if (!ok) fails++;
};

(async () => {
  const { server, base } = await startServer();
  let cdp;
  try {
    cdp = makeCdp(await waitForWs());
    await cdp.send("Page.enable");
    await cdp.send("Runtime.enable");

    for (const pg of PAGES) {
      cdp.errors.length = 0;
      await cdp.send("Emulation.setDeviceMetricsOverride", { width: 1280, height: 800, deviceScaleFactor: 1, mobile: false });
      await cdp.send("Page.navigate", { url: `${base}${pg.path}` });
      await sleep(1100);

      for (const [w, h] of VIEWPORTS) {
        await cdp.send("Emulation.setDeviceMetricsOverride", { width: w, height: h, deviceScaleFactor: 1, mobile: w < 600 });
        await sleep(220);
        const res = await cdp.evalJs(`(() => {
          const vw = window.innerWidth;
          const pageOverflow = document.documentElement.scrollWidth > vw + 1;
          const rawLdl = document.querySelectorAll('script[type="text/ldl"]').length;
          const errCards = [...document.querySelectorAll(".lrdl-err, .lrdl-error, .err-card, [data-err]")].map((e) => (e.textContent || "").trim().slice(0, 60));
          document.querySelectorAll("div").forEach((d) => {
            if (d.children.length === 0 && /^block:/.test((d.textContent || "").trim())) errCards.push(d.textContent.trim().slice(0, 60));
          });
          const clipped = [];
          document.querySelectorAll(".lrdl-box, .lrdl-cred-row, .lrdl-service-card, .lrdl-word-card, .lrdl-timer-ring, .lrdl-clue-wall").forEach((el) => {
            const r = el.getBoundingClientRect();
            if (r.width === 0 || r.height === 0) return;
            if (r.left < -2 || r.right > vw + 2) clipped.push({ cls: (el.className || "").slice(0, 40), l: Math.round(r.left), r: Math.round(r.right), vw });
          });
          const credOverlap = [];
          document.querySelectorAll(".lrdl-cred-row").forEach((row) => {
            const v = row.querySelector(".cr-val")?.getBoundingClientRect();
            const a = row.querySelector(".cr-acts")?.getBoundingClientRect();
            if (v && a && v.width > 0 && a.width > 0 && v.right > a.left + 2 && Math.abs(v.top - a.top) < 20) {
              credOverlap.push({ vR: Math.round(v.right), aL: Math.round(a.left) });
            }
          });
          return { pageOverflow, rawLdl, errCards, clipped, credOverlap };
        })()`);
        check(!res.pageOverflow && res.rawLdl === 0 && res.errCards.length === 0 && res.clipped.length === 0 && res.credOverlap.length === 0, `${pg.name} @ ${w}x${h}`, res);

        if (w === 390 || w === 1280) {
          if (pg.name === "index" && w === 1280) {
            await cdp.evalJs(`document.getElementById("flows")?.scrollIntoView({ behavior: "instant", block: "start" }); true`);
            await sleep(250);
            await cdp.shot("index-flows-desktop");
            await cdp.evalJs(`document.querySelector("[data-pay-screen]")?.scrollIntoView({ behavior: "instant", block: "start" }); true`);
            await sleep(200);
            await cdp.shot("index-pay-desktop");
            await cdp.evalJs(`document.querySelector("[data-ride]")?.scrollIntoView({ behavior: "instant", block: "start" }); true`);
            await sleep(200);
            await cdp.shot("index-ride-desktop");
            await cdp.evalJs(`window.scrollTo(0, 0); true`);
          } else if (pg.name === "index" && w === 390) {
            await cdp.evalJs(`document.getElementById("flows")?.scrollIntoView({ behavior: "instant", block: "start" }); true`);
            await sleep(250);
            await cdp.shot("index-flows-phone");
          }
        }
      }
      check(cdp.errors.length === 0, `${pg.name} no runtime errors`, cdp.errors);

      /* Interactive functional checks */
      if (pg.name === "index") {
        await cdp.send("Emulation.setDeviceMetricsOverride", { width: 1280, height: 800, deviceScaleFactor: 1, mobile: false });
        await sleep(200);
        const fnRes = await cdp.evalJs(`(async () => {
          const wait = (ms) => new Promise((r) => setTimeout(r, ms));
          /* 1. OTP incomplete -> red .is-bad + shake */
          const otp = document.querySelector("[data-otp-field]");
          const enterBtn = otp?.querySelector("[data-otp-enter]");
          enterBtn?.click();
          await wait(1200);
          const otpBad = Boolean(otp?.querySelector(".otp-cell.is-bad"));
          /* 2. Calendar month turn */
          const cal = document.querySelector("[data-calendar]");
          const t0 = cal?.querySelector("[data-cal-title]")?.textContent;
          cal?.querySelector("[data-cal-next]")?.click();
          await wait(350);
          const t1 = cal?.querySelector("[data-cal-title]")?.textContent;
          const calChanged = Boolean(t0 && t1 && t0 !== t1);
          /* 3. Clue wall duplicate check */
          const cw = document.querySelector("[data-clue-wall]");
          cw?.querySelector("[data-cw-dedup]")?.click();
          await wait(150);
          const cwDups = cw?.querySelectorAll(".cw-card.is-dup").length || 0;
          const cwSurv = cw?.querySelectorAll(".cw-card.is-survivor").length || 0;
          /* 4. Word card hide, next, win stamp */
          const wc = document.querySelector("[data-word-card]");
          const w0 = wc?.querySelector("[data-wc-word]")?.textContent;
          wc?.querySelector("[data-wc-next]")?.click();
          await wait(360);
          const w1 = wc?.querySelector("[data-wc-word]")?.textContent;
          wc?.querySelector("[data-wc-win]")?.click();
          await wait(150);
          const wcStamp = wc?.querySelector(".wc-stamp")?.textContent || "";
          /* 5. Timer ring start/reset */
          const tr = document.querySelector("[data-timer-ring]");
          const readTr = () => {
            const el = tr?.querySelector("[data-tr-val]");
            return Number(el?.getAttribute("aria-label") || el?.textContent || 0);
          };
          const tr0 = readTr();
          tr?.querySelector("[data-tr-toggle]")?.click();
          await wait(1350);
          const tr1 = readTr();
          tr?.querySelector("[data-tr-reset]")?.click();
          await wait(350);
          const tr2 = readTr();
          /* 6. Credential row show + double-click copy restores real label */
          const cr = document.querySelector("[data-cred-row][data-secret='1']");
          cr?.querySelector("[data-cr-toggle]")?.click();
          await wait(220);
          const crShown = cr?.querySelector("[data-cr-val]")?.textContent || "";
          const crCopy = cr?.querySelector("[data-cr-copy]");
          crCopy?.click();
          await wait(120);
          crCopy?.click();
          await wait(1900);
          const crLabelAfter = (crCopy?.textContent || "").trim();
          return { otpBad, calChanged, cwDups, cwSurv, wordChanged: w0 !== w1, wcStamp, trTicked: tr1 < tr0, trReset: tr2 === tr0, crShown, crLabelAfter };
        })()`);
        check(fnRes.otpBad, "OTP incomplete turns red (.is-bad)", fnRes);
        check(fnRes.calChanged, "Calendar next month turns page", fnRes);
        check(fnRes.cwDups === 2 && fnRes.cwSurv === 3, "Clue wall marks 2 dups and 3 survivors", fnRes);
        check(fnRes.wordChanged && fnRes.wcStamp === "YES!", "Word card advances & stamps YES!", fnRes);
        check(fnRes.trTicked && fnRes.trReset, "Timer ring ticks down & resets", fnRes);
        check(fnRes.crShown === "demo-secret-key" && fnRes.crLabelAfter === "Copy", "Cred row reveals & double-click copy restores 'Copy'", fnRes);
      }
    }

    console.log(`\nSHOTS SAVED TO: ${SHOTS_DIR}`);
    console.log(`FAILS ${fails}`);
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
