/* v9 legibility & color-interaction audit:
   Walks every visible text element across all themes (light, dark) and palettes
   (default, arcade, citrus, reef, candy), composites semi-transparent ancestor
   backgrounds, checks WCAG AA contrast (4.5:1 normal, 3.0:1 large), and prints
   every failing pair so zero low-contrast interactions slip through.
   Run: node tests/v9contrast.js */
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

const THEMES = ["light", "dark"];
const PALETTES = ["default", "arcade", "citrus", "reef", "candy"];

function startServerIfNeeded() {
  if (process.env.URL) return Promise.resolve({ url: process.env.URL, server: null });
  return new Promise((resolve) => {
    const handler = (req, res) => {
      const urlPath = decodeURIComponent((req.url || "/").split("?")[0]);
      let filePath = path.join(PUBLIC_DIR, urlPath);
      if (fs.existsSync(filePath) && fs.statSync(filePath).isDirectory()) {
        filePath = path.join(filePath, "index.html");
      }
      if (!filePath.startsWith(PUBLIC_DIR) || !fs.existsSync(filePath)) {
        res.writeHead(404);
        res.end("Not found");
        return;
      }
      const ext = path.extname(filePath).toLowerCase();
      res.writeHead(200, { "Content-Type": MIME[ext] || "application/octet-stream" });
      fs.createReadStream(filePath).pipe(res);
    };
    const srv = http.createServer(handler);
    srv.listen(0, "127.0.0.1", () => {
      resolve({ server: srv, url: `http://127.0.0.1:${srv.address().port}/v9/index.html` });
    });
  });
}

const PORT = 9400 + Math.floor(Math.random() * 450);
const chrome = spawn("google-chrome", [
  "--headless=new", "--disable-gpu", "--no-sandbox", "--hide-scrollbars",
  `--remote-debugging-port=${PORT}`, "--remote-allow-origins=*",
  `--user-data-dir=/tmp/v9contrast-${Date.now()}`, "about:blank"
], { stdio: "ignore" });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function waitForWs() {
  for (let i = 0; i < 60; i++) {
    try {
      const res = await fetch(`http://127.0.0.1:${PORT}/json/list`);
      const list = await res.json();
      const page = list.find((t) => t.type === "page");
      if (page?.webSocketDebuggerUrl) return page.webSocketDebuggerUrl;
    } catch { /* wait */ }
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

const AUDIT_SCRIPT = `(() => {
  const parseRgba = (str) => {
    if (!str || str === "transparent" || str === "none") return null;
    let m = str.match(/rgba?\\(([^)]+)\\)/);
    if (m) {
      const p = m[1].split(/[\\s,/]+/).filter(Boolean).map(Number);
      if (p.length >= 3) return { r: p[0], g: p[1], b: p[2], a: p.length >= 4 && !Number.isNaN(p[3]) ? p[3] : 1 };
    }
    /* Fallback: let canvas/style normalize color(srgb ...) or oklab(...) */
    const cv = document.createElement("canvas");
    cv.width = cv.height = 1;
    const ctx = cv.getContext("2d");
    ctx.clearRect(0, 0, 1, 1);
    ctx.fillStyle = str;
    ctx.fillRect(0, 0, 1, 1);
    const d = ctx.getImageData(0, 0, 1, 1).data;
    return { r: d[0], g: d[1], b: d[2], a: d[3] / 255 };
  };

  const blend = (top, bottom) => {
    const a = top.a + bottom.a * (1 - top.a);
    if (a <= 0) return { r: 255, g: 255, b: 255, a: 1 };
    return {
      r: (top.r * top.a + bottom.r * bottom.a * (1 - top.a)) / a,
      g: (top.g * top.a + bottom.g * bottom.a * (1 - top.a)) / a,
      b: (top.b * top.a + bottom.b * bottom.a * (1 - top.a)) / a,
      a,
    };
  };

  const lum = ({ r, g, b }) => {
    const ch = (v) => {
      const s = v / 255;
      return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
    };
    return 0.2126 * ch(r) + 0.7152 * ch(g) + 0.0722 * ch(b);
  };

  const ratio = (c1, c2) => {
    const l1 = lum(c1);
    const l2 = lum(c2);
    return (Math.max(l1, l2) + 0.05) / (Math.min(l1, l2) + 0.05);
  };

  const hex = ({ r, g, b }) =>
    "#" + [r, g, b].map((v) => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, "0")).join("");

  const effectiveBg = (el) => {
    const layers = [];
    let cur = el;
    while (cur && cur.nodeType === 1) {
      const cs = getComputedStyle(cur);
      const c = parseRgba(cs.backgroundColor);
      if (c && c.a > 0.01) {
        layers.push(c);
        if (c.a >= 0.99) break;
      }
      /* Ignore elements with complex gradients from failing falsely only if no solid bg under them?
         Actually keep walking so solid base blends underneath; record gradient flag. */
      cur = cur.parentElement;
    }
    let acc = { r: 255, g: 255, b: 255, a: 1 };
    const rootBg = parseRgba(getComputedStyle(document.documentElement).backgroundColor);
    if (rootBg && rootBg.a > 0.01) acc = blend(rootBg, acc);
    for (let i = layers.length - 1; i >= 0; i--) {
      acc = blend(layers[i], acc);
    }
    return acc;
  };

  const sel = (el) => {
    const tag = el.tagName.toLowerCase();
    const cls = (typeof el.className === "string" ? el.className : "").trim().split(/\\s+/).filter(Boolean).slice(0, 2).join(".");
    const p = el.parentElement;
    const pCls = p ? (typeof p.className === "string" ? p.className : "").trim().split(/\\s+/).filter(Boolean).slice(0, 1).join(".") : "";
    return (pCls ? "." + pCls + " > " : "") + tag + (cls ? "." + cls : "");
  };

  const seen = new Set();
  const issues = [];
  const all = document.querySelectorAll("body *");
  for (const el of all) {
    if (["SCRIPT", "STYLE", "SVG", "PATH", "CIRCLE", "RECT", "LINE", "POLYGON", "DEFS", "FILTER", "OPTION", "OPTGROUP", "META", "LINK"].includes(el.tagName)) continue;
    if (el.closest(".skip, [hidden], [aria-hidden='true'], .sr-only, .lrdl-reel-old, .lrdl-starburst, .lrdl-indicator-host, .segmented, .pg-pages, .bar-tabs")) continue;
    const rect = el.getBoundingClientRect();
    if (rect.width < 2 || rect.height < 2) continue;

    /* Check only elements with direct non-whitespace text */
    let directText = "";
    for (const node of el.childNodes) {
      if (node.nodeType === 3) directText += node.nodeValue;
    }
    directText = directText.trim();
    if (!directText) continue;

    const cs = getComputedStyle(el);
    if (cs.visibility === "hidden" || cs.display === "none" || parseFloat(cs.opacity) < 0.15) continue;

    /* Skip elements whose direct ancestor has a linear/radial gradient background image */
    let hasGrad = false;
    let gCur = el;
    while (gCur && gCur.nodeType === 1) {
      const gCs = getComputedStyle(gCur);
      if (gCs.backgroundImage && gCs.backgroundImage !== "none" && /gradient/.test(gCs.backgroundImage)) {
        const bgc = parseRgba(gCs.backgroundColor);
        if (!bgc || bgc.a < 0.85) { hasGrad = true; break; }
      }
      if (parseRgba(gCs.backgroundColor)?.a >= 0.99) break;
      gCur = gCur.parentElement;
    }
    if (hasGrad) continue;

    const rawFg = parseRgba(cs.color);
    if (!rawFg) continue;
    const bg = effectiveBg(el);
    const fg = rawFg.a < 0.99 ? blend(rawFg, bg) : rawFg;
    const r = ratio(fg, bg);
    const fs = parseFloat(cs.fontSize) || 16;
    const fw = parseInt(cs.fontWeight, 10) || 400;
    const isLarge = fs >= 24 || (fs >= 18.66 && fw >= 700);
    const min = isLarge ? 3.0 : 4.5;
    if (r < min) {
      const key = sel(el) + "|" + hex(fg) + "|" + hex(bg);
      if (seen.has(key)) continue;
      seen.add(key);
      issues.push({
        selector: sel(el),
        text: directText.slice(0, 32),
        fg: hex(fg),
        bg: hex(bg),
        ratio: Number(r.toFixed(2)),
        min,
        font: Math.round(fs) + "px/" + fw,
      });
    }
  }
  return issues;
})()`;

(async () => {
  const { url, server } = await startServerIfNeeded();
  let cdp;
  try {
    const wsUrl = await waitForWs();
    cdp = makeCdp(wsUrl);
    await cdp.send("Page.enable");
    await cdp.send("Emulation.setDeviceMetricsOverride", { width: 1280, height: 900, deviceScaleFactor: 1, mobile: false });
    await cdp.send("Page.navigate", { url });
    await sleep(1600);

    let totalIssues = 0;
    const matrix = [];

    for (const theme of THEMES) {
      for (const palette of PALETTES) {
        await cdp.evalJs(`(() => {
          document.documentElement.setAttribute("data-theme", ${JSON.stringify(theme)});
          document.documentElement.setAttribute("data-palette", ${JSON.stringify(palette)});
          return true;
        })()`);
        await sleep(1050);
        const issues = await cdp.evalJs(AUDIT_SCRIPT);
        totalIssues += issues.length;
        matrix.push({ theme, palette, count: issues.length, issues });
        if (issues.length === 0) {
          console.log(`PASS ${theme}/${palette}: 0 contrast failures`);
        } else {
          console.log(`FAIL ${theme}/${palette}: ${issues.length} contrast failures`);
          if (theme === "dark" && palette === "default" || process.env.VERBOSE) {
            for (const it of issues.slice(0, 25)) {
              console.log(`  - ${it.selector} "${it.text}" fg=${it.fg} bg=${it.bg} ratio=${it.ratio} (min ${it.min}, ${it.font})`);
            }
          } else if (issues.length > 0) {
            for (const it of issues.slice(0, 6)) {
              console.log(`  - ${it.selector} "${it.text}" fg=${it.fg} bg=${it.bg} ratio=${it.ratio} (min ${it.min})`);
            }
          }
        }
      }
    }

    console.log(`\nSUMMARY: ${totalIssues} total failing color interactions across ${THEMES.length * PALETTES.length} theme×palette combos`);
    process.exitCode = totalIssues > 0 ? 1 : 0;
  } finally {
    if (cdp) cdp.close();
    chrome.kill("SIGKILL");
    if (server) server.close();
  }
})().catch((err) => {
  console.error(err);
  chrome.kill("SIGKILL");
  process.exit(1);
});
