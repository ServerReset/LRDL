#!/usr/bin/env node
/* Capture EVERY LRDL v9 component in a single stitched contact-sheet PNG.
   Zero truncation even when the page exceeds Chrome's 16,384px capture limit.

   Usage:
     node tests/v9sheet.js [--theme=dark|light] [--palette=default|arcade|citrus|reef|candy]
                           [--width=1280] [--cols=3] [--scale=0.65] [--with-bar] [--out=path.png]
*/
const fs = require("fs");
const path = require("path");
const http = require("http");
const { spawn } = require("child_process");

const args = Object.fromEntries(
  process.argv.slice(2).map((a) => {
    const m = a.match(/^--([^=]+)(?:=(.*))?$/);
    return m ? [m[1], m[2] ?? "true"] : [a, "true"];
  })
);

const theme = args.theme === "light" ? "light" : "dark";
const palette = args.palette || "default";
const width = Math.max(360, Number(args.width) || 1280);
const cols = Math.max(1, Math.min(4, Number(args.cols) || 3));
const scale = Math.max(0.25, Math.min(1, Number(args.scale) || 0.6));
const withBar = args["with-bar"] === "true";
const outPath = path.resolve(
  args.out || path.join(__dirname, `../scratch/v9_all_components_${theme}_${palette}.png`)
);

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

const CHROME = [
  "/usr/bin/google-chrome",
  "/usr/bin/chromium",
  "/usr/bin/chromium-browser",
].find((p) => fs.existsSync(p));

if (!CHROME) {
  console.error("Chrome/Chromium binary not found.");
  process.exit(1);
}

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

function startStaticServer() {
  return new Promise((resolve) => {
    const server = http.createServer((req, res) => {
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
    });
    server.listen(0, "127.0.0.1", () => {
      const { port } = server.address();
      resolve({ server, url: `http://127.0.0.1:${port}/v9/index.html` });
    });
  });
}

(async () => {
  fs.mkdirSync(path.dirname(outPath), { recursive: true });
  const { server, url } = await startStaticServer();
  const debugPort = 9300 + Math.floor(Math.random() * 400);
  const proc = spawn(
    CHROME,
    [
      "--headless=new",
      "--no-sandbox",
      "--disable-gpu",
      "--hide-scrollbars",
      `--remote-debugging-port=${debugPort}`,
      `--window-size=${width},900`,
      "about:blank",
    ],
    { stdio: "ignore" }
  );

  try {
    let targets;
    for (let i = 0; i < 40; i++) {
      try {
        targets = await (await fetch(`http://127.0.0.1:${debugPort}/json/list`)).json();
        if (targets.length) break;
      } catch {}
      await sleep(150);
    }
    const page = targets.find((t) => t.type === "page") || targets[0];
    const ws = new WebSocket(page.webSocketDebuggerUrl);
    await new Promise((r) => ws.addEventListener("open", r));

    let seq = 0;
    const pending = new Map();
    ws.addEventListener("message", (e) => {
      const m = JSON.parse(e.data);
      if (m.id && pending.has(m.id)) {
        const { res, rej } = pending.get(m.id);
        pending.delete(m.id);
        m.error ? rej(m.error) : res(m.result);
      }
    });
    const send = (method, params = {}) =>
      new Promise((res, rej) => {
        const id = ++seq;
        pending.set(id, { res, rej });
        ws.send(JSON.stringify({ id, method, params }));
      });
    const ev = async (expression) => {
      const r = await send("Runtime.evaluate", {
        expression,
        awaitPromise: true,
        returnByValue: true,
      });
      if (r.exceptionDetails) {
        throw new Error(r.exceptionDetails.exception?.description || r.exceptionDetails.text);
      }
      return r.result?.value;
    };

    await send("Page.enable");
    await send("Emulation.setDeviceMetricsOverride", {
      width,
      height: 900,
      deviceScaleFactor: 1,
      mobile: width < 720,
    });
    await send("Page.navigate", { url });
    await sleep(1800);

    const meta = await ev(`(() => {
      const html = document.documentElement;
      html.setAttribute("data-theme", ${JSON.stringify(theme)});
      html.setAttribute("data-palette", ${JSON.stringify(palette)});
      html.setAttribute("data-motion", "off");
      const style = document.createElement("style");
      style.textContent = \`
        *, *::before, *::after { animation-delay: 0s !important; transition-duration: 0s !important; }
        .reveal, [data-reveal], .is-entering, section, .lrdl-box { opacity: 1 !important; visibility: visible !important; }
        ${withBar ? "" : "lrdl-bar, .bar, .bar-scrim, .bar-sidebar { display: none !important; } body.has-bar { padding-top: 0 !important; padding-bottom: 0 !important; }"}
      \`;
      document.head.appendChild(style);
      const cs = getComputedStyle(html);
      const tokens = ["good", "warn", "bad", "c1", "c2", "c3", "c4", "c5"].map((k) => ({
        name: "--" + k,
        val: cs.getPropertyValue("--" + k).trim(),
      }));
      return {
        paper: cs.getPropertyValue("--pal-paper").trim(),
        ink: cs.getPropertyValue("--pal-ink").trim(),
        tokens,
        width: ${width},
        fullHeight: Math.ceil(Math.max(document.documentElement.scrollHeight, document.body.scrollHeight)),
        sections: document.querySelectorAll("section").length,
        components: document.querySelectorAll("[class*='lrdl-']").length,
      };
    })()`);

    await sleep(300);

    // Capture full height in non-truncated vertical strips (max 4000px per capture)
    const sliceH = Math.ceil(meta.fullHeight / cols);
    const chunkH = 3800;
    const strips = [];
    for (let y = 0; y < meta.fullHeight; y += chunkH) {
      const h = Math.min(chunkH, meta.fullHeight - y);
      const shot = await send("Page.captureScreenshot", {
        format: "png",
        captureBeyondViewport: true,
        fromSurface: true,
        clip: { x: 0, y, width: meta.width, height: h, scale: 1 },
      });
      strips.push({ y, h, dataUrl: "data:image/png;base64," + shot.data });
    }

    // Stitch all strips into ONE contact-sheet PNG with a palette header
    const stitched = await ev(`(async () => {
      const strips = ${JSON.stringify(strips)};
      const meta = ${JSON.stringify(meta)};
      const cols = ${cols};
      const scale = ${scale};
      const gap = 24;
      const pad = 28;
      const headerH = 88;
      const colW = Math.round(meta.width * scale);
      const colFullH = Math.ceil(meta.fullHeight / cols);
      const colH = Math.round(colFullH * scale);
      const totalW = pad * 2 + cols * colW + (cols - 1) * gap;
      const totalH = pad * 2 + headerH + colH;

      const canvas = document.createElement("canvas");
      canvas.width = totalW;
      canvas.height = totalH;
      const ctx = canvas.getContext("2d");

      // Background
      ctx.fillStyle = meta.paper || "#141311";
      ctx.fillRect(0, 0, totalW, totalH);

      // Header text
      ctx.fillStyle = meta.ink || "#f5f2ea";
      ctx.font = "900 28px system-ui, -apple-system, sans-serif";
      ctx.fillText(
        "LRDL v9 — All Components (${theme} / ${palette})",
        pad,
        pad + 34
      );
      ctx.font = "600 15px ui-monospace, Menlo, monospace";
      ctx.globalAlpha = 0.78;
      ctx.fillText(
        meta.sections + " sections · " + meta.components + " component instances · " + meta.width + "×" + meta.fullHeight + "px total (100% captured)",
        pad,
        pad + 60
      );
      ctx.globalAlpha = 1;

      // Palette swatches (3 stoplight + 5 playful)
      const swW = 54, swH = 38, swGap = 8;
      const startX = totalW - pad - (meta.tokens.length * (swW + swGap) - swGap);
      meta.tokens.forEach((t, i) => {
        const x = startX + i * (swW + swGap);
        const y = pad + 14;
        ctx.fillStyle = t.val || "#888";
        ctx.fillRect(x, y, swW, swH);
        ctx.strokeStyle = meta.ink || "#f5f2ea";
        ctx.lineWidth = 2;
        ctx.strokeRect(x, y, swW, swH);
        ctx.fillStyle = meta.ink || "#f5f2ea";
        ctx.font = "700 11px ui-monospace, Menlo, monospace";
        ctx.fillText(t.name, x + 2, y + swH + 14);
      });

      // Load each strip into an Image
      const imgs = await Promise.all(
        strips.map(
          (s) =>
            new Promise((resolve, reject) => {
              const im = new Image();
              im.onload = () => resolve({ ...s, im });
              im.onerror = reject;
              im.src = s.dataUrl;
            })
        )
      );

      // Draw each column clipped cleanly to its vertical band
      for (let c = 0; c < cols; c++) {
        const cy0 = c * colFullH;
        const cy1 = Math.min(meta.fullHeight, cy0 + colFullH);
        const dx = pad + c * (colW + gap);
        const dy = pad + headerH;

        ctx.save();
        ctx.beginPath();
        ctx.rect(dx, dy, colW, colH);
        ctx.clip();
        ctx.strokeStyle = meta.ink || "#f5f2ea";
        ctx.globalAlpha = 0.22;
        ctx.lineWidth = 2;
        ctx.strokeRect(dx, dy, colW, colH);
        ctx.globalAlpha = 1;

        for (const s of imgs) {
          const sy0 = Math.max(s.y, cy0);
          const sy1 = Math.min(s.y + s.h, cy1);
          if (sy1 <= sy0) continue;
          const srcY = sy0 - s.y;
          const srcH = sy1 - sy0;
          const dstY = dy + (sy0 - cy0) * scale;
          const dstH = srcH * scale;
          ctx.drawImage(s.im, 0, srcY, meta.width, srcH, dx, dstY, colW, dstH);
        }
        ctx.restore();
      }

      return {
        dataUrl: canvas.toDataURL("image/png"),
        outW: totalW,
        outH: totalH,
        cols,
        strips: imgs.length,
      };
    })()`);

    const base64 = stitched.dataUrl.replace(/^data:image\/png;base64,/, "");
    const buf = Buffer.from(base64, "base64");
    fs.writeFileSync(outPath, buf);

    console.log(
      JSON.stringify(
        {
          out: outPath,
          theme,
          palette,
          sizeKB: Math.round(buf.length / 1024),
          sheetSize: `${stitched.outW}x${stitched.outH}`,
          sourceSize: `${meta.width}x${meta.fullHeight}`,
          cols: stitched.cols,
          strips: stitched.strips,
          truncated: false,
          sections: meta.sections,
          components: meta.components,
        },
        null,
        2
      )
    );
    ws.close();
  } finally {
    proc.kill();
    server.close();
  }
})().catch((err) => {
  console.error(err);
  process.exit(1);
});
