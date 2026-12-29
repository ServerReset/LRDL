/* LRDL v9 Slider Quality Auditor CDP Test Suite.
   Rigorously tests and verifies the slider architecture on /v9/index.html:
   - Tests all 7 slider variants: Standard slider, Mint slider, Elastic bubble,
     Wiggly wave, Mood check, Hue spectrum, Detent notches.
   - Test 1: Zero Separation Invariant (thumb center & fill edge <= 2px across programmatic drag)
   - Test 2: Tap Overrun and Pullback Physics (overshoot at 180-220ms, exact settle at 450-500ms)
   - Test 3: Value Rounding Invariant (badges never match /\\.\\d{3,}/, detent 0..10, wiggly 0..100, hue 0..360)
   - Test 4: Keyboard Accessibility (ArrowRight / ArrowLeft step update + thumb & fill sync)
   Run: node tests/v9slider.js */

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
    srv.listen(8765, "127.0.0.1", () => {
      resolve({ server: srv, url: "http://127.0.0.1:8765/v9/index.html" });
    });
    srv.on("error", (err) => {
      if (err.code === "EADDRINUSE") {
        resolve({ server: null, url: "http://127.0.0.1:8765/v9/index.html" });
      } else {
        const alt = http.createServer(handler);
        alt.listen(0, "127.0.0.1", () => {
          resolve({ server: alt, url: `http://127.0.0.1:${alt.address().port}/v9/index.html` });
        });
      }
    });
  });
}

const PORT = 9600 + Math.floor(Math.random() * 300);
const chrome = spawn("google-chrome", [
  "--headless=new",
  "--disable-gpu",
  "--no-sandbox",
  "--hide-scrollbars",
  `--remote-debugging-port=${PORT}`,
  "--remote-allow-origins=*",
  `--user-data-dir=/tmp/v9slider-${Date.now()}`,
  "about:blank",
], { stdio: "ignore" });

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
let fails = 0;
const P = (name, ok, detail) => {
  if (!ok) fails++;
  console.log(`${ok ? "PASS" : "FAIL"} ${name}${!ok && detail !== undefined ? "  " + JSON.stringify(detail) : ""}`);
};

let serverInstance = null;

(async () => {
  const { server, url: URL_ } = await startServerIfNeeded();
  serverInstance = server;

  let list;
  for (let i = 0; i < 40; i++) {
    try {
      list = await (await fetch(`http://127.0.0.1:${PORT}/json/list`)).json();
      if (list[0]) break;
    } catch {}
    await sleep(250);
  }

  const ws = new WebSocket(list.find((t) => t.type === "page").webSocketDebuggerUrl);
  await new Promise((r) => { ws.onopen = r; });

  let id = 0;
  const pending = new Map();
  const errors = [];
  ws.onmessage = (m) => {
    const d = JSON.parse(m.data);
    if (d.id && pending.has(d.id)) {
      pending.get(d.id)(d);
      pending.delete(d.id);
    } else if (d.method === "Runtime.exceptionThrown") {
      errors.push(d.params.exceptionDetails.exception?.description || d.params.exceptionDetails.text);
    } else if (d.method === "Runtime.consoleAPICalled" && d.params.type === "error") {
      errors.push(d.params.args.map((a) => a.value ?? a.description ?? "").join(" "));
    }
  };

  const send = (method, params = {}) => new Promise((r) => {
    const i = ++id;
    pending.set(i, r);
    ws.send(JSON.stringify({ id: i, method, params }));
  });

  const ev = async (expression) => {
    const r = await send("Runtime.evaluate", { expression, returnByValue: true, awaitPromise: true });
    if (r.result?.exceptionDetails) {
      throw new Error(r.result.exceptionDetails.exception?.description || r.result.exceptionDetails.text);
    }
    return r.result?.result?.value;
  };

  await send("Runtime.enable");
  await send("Page.enable");
  await send("Emulation.setDeviceMetricsOverride", { width: 1440, height: 900, deviceScaleFactor: 1, mobile: false });
  await send("Page.navigate", { url: URL_ });
  await sleep(2000);

  // Discovery: Find all 7 slider variants on /v9/index.html
  const REQUIRED_SLIDERS = [
    "Standard slider",
    "Mint slider",
    "Elastic bubble",
    "Wiggly wave",
    "Mood check",
    "Hue spectrum",
    "Detent notches"
  ];

  const foundSliders = await ev(`(() => {
    const items = [...document.querySelectorAll("#sliders .slider-field")].map((f) => {
      const lbl = f.querySelector("label")?.textContent?.trim() || "";
      const inp = f.querySelector("input[type=range]");
      const kind = f.dataset.wrapSlider || "";
      return {
        label: lbl,
        kind,
        min: Number(inp?.min || 0),
        max: Number(inp?.max || 100),
        step: Number(inp?.step || 1),
        val: Number(inp?.value || 0),
        hasCtrl: !!inp?.__lrdlCtrlSlider,
      };
    });
    return items;
  })()`);

  P("all 7 slider variants discovered in #sliders",
    REQUIRED_SLIDERS.every((name) => foundSliders.some((s) => s.label === name)),
    { expected: REQUIRED_SLIDERS, found: foundSliders.map((s) => s.label) }
  );

  P("all sliders backed by DS.control.slider",
    foundSliders.length === 7 && foundSliders.every((s) => s.hasCtrl),
    foundSliders
  );

  /* Helper function injected into browser page to measure slider metrics */
  await ev(`(() => {
    window.__measureSlider = (f) => {
      const inp = f.querySelector("input[type=range]");
      const r = inp.getBoundingClientRect();
      const min = Number(inp.min || 0);
      const max = Number(inp.max || 100);
      const val = Number(inp.value);
      const span = Math.max(0.0001, max - min);
      const frac = (val - min) / span;

      // Native WebKit/Blink thumb geometry (24px thumb diameter, 12px radius inset)
      const thumbX = r.left + 12 + frac * (r.width - 24);

      // Measure fill position based on variant representation
      let fillX;
      const kind = f.dataset.wrapSlider;
      if (kind === "wiggly-slider") {
        const fg = f.querySelector(".wiggly-fg");
        const d = fg?.getAttribute("d") || "";
        const m = d.match(/L([0-9.]+),/g);
        let xEnd = 0;
        if (m && m.length) xEnd = parseFloat(m[m.length - 1].slice(1));
        fillX = r.left + (xEnd / 320) * r.width;
      } else if (kind === "elastic-slider" && f.querySelector(".elastic-bubble")) {
        const b = f.querySelector(".elastic-bubble").getBoundingClientRect();
        fillX = b.left + b.width / 2;
      } else {
        const pos = parseFloat(f.style.getPropertyValue("--sl-pos") || frac);
        fillX = r.left + 12 + pos * (r.width - 24);
      }
      return {
        val,
        frac: +frac.toFixed(4),
        thumbX: +thumbX.toFixed(2),
        fillX: +fillX.toFixed(2),
        diff: +Math.abs(thumbX - fillX).toFixed(2),
      };
    };
  })()`);

  /* ──────────────────────────────────────────────────────────────────────────
     Test 1: Zero Separation Invariant
     For each slider, perform a programmatic pointer drag across multiple points.
     In every sampled frame, measure thumb center and fill position.
     Verify that the distance between thumb center and fill edge never exceeds 2px.
     ────────────────────────────────────────────────────────────────────────── */
  console.log("\n--- Test 1: Zero Separation Invariant ---");
  for (const name of REQUIRED_SLIDERS) {
    const res = await ev(`(async () => {
      const f = [...document.querySelectorAll("#sliders .slider-field")]
        .find(el => el.querySelector("label")?.textContent?.trim() === ${JSON.stringify(name)});
      if (!f) return { ok: false, reason: "slider not found" };

      const inp = f.querySelector("input[type=range]");
      const r = inp.getBoundingClientRect();
      const y = r.top + r.height / 2;
      let maxDiff = 0;
      const samples = [];

      // Pointer down at initial 10%
      const startX = r.left + 12 + 0.1 * (r.width - 24);
      inp.dispatchEvent(new PointerEvent("pointerdown", {
        bubbles: true, clientX: startX, clientY: y, pointerId: 10, isPrimary: true, button: 0, buttons: 1
      }));

      // Drag across 10 sample points (15% to 95%)
      for (let i = 1; i <= 10; i++) {
        const frac = 0.15 + (i - 1) * 0.08;
        const curX = r.left + 12 + frac * (r.width - 24);
        inp.dispatchEvent(new PointerEvent("pointermove", {
          bubbles: true, clientX: curX, clientY: y, pointerId: 10, isPrimary: true, button: 0, buttons: 1
        }));
        await new Promise(res => requestAnimationFrame(res));
        const m = window.__measureSlider(f);
        maxDiff = Math.max(maxDiff, m.diff);
        samples.push(m);
      }

      // Pointer up
      const endX = r.left + 12 + 0.95 * (r.width - 24);
      inp.dispatchEvent(new PointerEvent("pointerup", {
        bubbles: true, clientX: endX, clientY: y, pointerId: 10, isPrimary: true, button: 0, buttons: 0
      }));
      await new Promise(res => requestAnimationFrame(res));

      return { ok: maxDiff <= 2.0, maxDiff: +maxDiff.toFixed(2), samplesCount: samples.length, worst: maxDiff };
    })()`);

    P(`zero separation on drag: ${name}`, res.ok, res);
  }

  /* ──────────────────────────────────────────────────────────────────────────
     Test 2: Tap Overrun and Pullback Physics
     On tap/pointerdown at a new fraction (e.g. tap at 80% when slider is at 20%):
     Sample position mid-flight (180-220ms) and upon settle (450-500ms).
     Verify that the slider exhibited overrun (overshot target) and pulled back to exact target value.
     Verify that thumb and fill moved together during this overrun and pullback (diff <= 2px).
     ────────────────────────────────────────────────────────────────────────── */
  console.log("\n--- Test 2: Tap Overrun and Pullback Physics ---");
  for (const name of REQUIRED_SLIDERS) {
    const res = await ev(`(async () => {
      const sleep = ms => new Promise(r => setTimeout(r, ms));
      const f = [...document.querySelectorAll("#sliders .slider-field")]
        .find(el => el.querySelector("label")?.textContent?.trim() === ${JSON.stringify(name)});
      if (!f) return { ok: false, reason: "slider not found" };

      const inp = f.querySelector("input[type=range]");
      const min = Number(inp.min || 0);
      const max = Number(inp.max || 100);
      const span = max - min;

      // Position slider at 20%
      const val20 = min + 0.20 * span;
      inp.value = String(val20);
      inp.dispatchEvent(new Event("input", { bubbles: true }));
      inp.dispatchEvent(new Event("change", { bubbles: true }));
      await sleep(100);

      const r = inp.getBoundingClientRect();
      const targetFrac = 0.80;
      const tapX = r.left + 12 + targetFrac * (r.width - 24);
      const tapY = r.top + r.height / 2;

      // Dispatch tap
      inp.dispatchEvent(new PointerEvent("pointerdown", {
        bubbles: true, clientX: tapX, clientY: tapY, pointerId: 20, isPrimary: true, button: 0, buttons: 1
      }));
      inp.dispatchEvent(new PointerEvent("pointerup", {
        bubbles: true, clientX: tapX, clientY: tapY, pointerId: 20, isPrimary: true, button: 0, buttons: 0
      }));

      // Sample mid-flight at 200ms (window: 180-220ms)
      await sleep(200);
      const mid = window.__measureSlider(f);

      // Settle at 480ms (window: 450-500ms; 200 + 280 = 480ms)
      await sleep(280);
      const settled = window.__measureSlider(f);

      const overrun = mid.frac > targetFrac; // overshot target fraction
      const targetVal = min + targetFrac * span;
      const pulledBack = Math.abs(settled.val - targetVal) <= 0.05 && Math.abs(settled.frac - targetFrac) <= 0.01;
      const thumbFillSyncMid = mid.diff <= 2.0;
      const thumbFillSyncSettled = settled.diff <= 2.0;

      return {
        ok: overrun && pulledBack && thumbFillSyncMid && thumbFillSyncSettled,
        midFrac: mid.frac,
        targetFrac,
        overrun,
        settledFrac: settled.frac,
        settledVal: settled.val,
        pulledBack,
        midDiff: mid.diff,
        settledDiff: settled.diff,
      };
    })()`);

    P(`tap overrun & pullback physics: ${name}`, res.ok, res);
  }

  /* ──────────────────────────────────────────────────────────────────────────
     Test 3: Value Rounding Invariant
     Inspect all output badges across all 7 sliders before, during, and after interactions.
     Verify that NO output badge ever contains an unrounded floating point number.
     e.g. /\\.\\d{3,}/ must never match; detent notches must be integers 0..10;
     wiggly wave must be integer 0..100; hue must be integer 0..360.
     ────────────────────────────────────────────────────────────────────────── */
  console.log("\n--- Test 3: Value Rounding Invariant ---");
  const roundingRes = await ev(`(async () => {
    const sleep = ms => new Promise(r => setTimeout(r, ms));
    const sliders = [...document.querySelectorAll("#sliders .slider-field")];

    const getAllBadges = () => {
      const list = [];
      sliders.forEach((f) => {
        const label = f.querySelector("label")?.textContent?.trim() || "";
        const kind = f.dataset.wrapSlider || "";
        const out = f.querySelector("output");
        const bubble = f.querySelector(".elastic-bubble");
        if (out) list.push({ label, kind, text: (out.getAttribute("aria-label") || out.textContent).trim(), tag: "output" });
        if (bubble) list.push({ label, kind, text: (bubble.getAttribute("aria-label") || bubble.textContent).trim(), tag: "bubble" });
      });
      return list;
    };

    const validate = (badges, stage) => {
      const violations = [];
      for (const b of badges) {
        if (/\\.\\d{3,}/.test(b.text)) {
          violations.push({ stage, badge: b, reason: "matched /\\\\.\\\\d{3,}/" });
        }
        if (b.label === "Detent notches" || b.kind === "stepped-slider") {
          const n = Number(b.text);
          if (!Number.isInteger(n) || n < 0 || n > 10) {
            violations.push({ stage, badge: b, reason: "detent not integer in 0..10" });
          }
        }
        if (b.label === "Wiggly wave" || b.kind === "wiggly-slider") {
          const n = Number(b.text);
          if (!Number.isInteger(n) || n < 0 || n > 100) {
            violations.push({ stage, badge: b, reason: "wiggly not integer in 0..100" });
          }
        }
        if (b.label === "Hue spectrum" || b.kind === "color-slider") {
          const raw = b.text.replace("°", "");
          const n = Number(raw);
          if (!Number.isInteger(n) || n < 0 || n > 360) {
            violations.push({ stage, badge: b, reason: "hue not integer in 0..360" });
          }
        }
        if (b.label === "Mood check" || b.kind === "emoji-slider") {
          const parts = b.text.split(" ");
          const n = Number(parts[parts.length - 1]);
          if (!Number.isInteger(n) || n < 0 || n > 100) {
            violations.push({ stage, badge: b, reason: "mood not integer in 0..100" });
          }
        }
      }
      return violations;
    };

    const issues = [];
    // 1. Initial state
    issues.push(...validate(getAllBadges(), "initial"));

    // 2. Active interaction (taps and drags across all sliders)
    for (const f of sliders) {
      const inp = f.querySelector("input[type=range]");
      const r = inp.getBoundingClientRect();
      const tapX = r.left + r.width * 0.72;
      const tapY = r.top + r.height / 2;

      inp.dispatchEvent(new PointerEvent("pointerdown", {
        bubbles: true, clientX: tapX, clientY: tapY, pointerId: 30, isPrimary: true
      }));

      for (let s = 0; s < 6; s++) {
        await sleep(40);
        issues.push(...validate(getAllBadges(), "during-animation"));
      }

      inp.dispatchEvent(new PointerEvent("pointerup", {
        bubbles: true, clientX: tapX, clientY: tapY, pointerId: 30, isPrimary: true
      }));
      await sleep(250);
      issues.push(...validate(getAllBadges(), "after-animation"));
    }

    return { ok: issues.length === 0, violations: issues, badgeCount: getAllBadges().length };
  })()`);

  P("all output badges strictly rounded (zero float leaks)", roundingRes.ok, roundingRes);

  /* ──────────────────────────────────────────────────────────────────────────
     Test 4: Keyboard Accessibility
     Focus input, send ArrowRight/ArrowLeft, verify value increments/decrements
     by step and updates thumb and fill.
     ────────────────────────────────────────────────────────────────────────── */
  console.log("\n--- Test 4: Keyboard Accessibility ---");
  for (let idx = 0; idx < foundSliders.length; idx++) {
    const name = foundSliders[idx].label;
    await ev(`(() => {
      const f = document.querySelectorAll("#sliders .slider-field")[${idx}];
      f.querySelector("input[type=range]").focus();
    })()`);
    await sleep(50);

    const initial = await ev(`(() => {
      const f = document.querySelectorAll("#sliders .slider-field")[${idx}];
      return window.__measureSlider(f);
    })()`);

    // Send ArrowRight key
    await send("Input.dispatchKeyEvent", { type: "rawKeyDown", key: "ArrowRight", code: "ArrowRight", windowsVirtualKeyCode: 39 });
    await send("Input.dispatchKeyEvent", { type: "keyUp", key: "ArrowRight", code: "ArrowRight", windowsVirtualKeyCode: 39 });
    await sleep(60);

    const afterRight = await ev(`(() => {
      const f = document.querySelectorAll("#sliders .slider-field")[${idx}];
      return window.__measureSlider(f);
    })()`);

    // Send ArrowLeft key
    await send("Input.dispatchKeyEvent", { type: "rawKeyDown", key: "ArrowLeft", code: "ArrowLeft", windowsVirtualKeyCode: 37 });
    await send("Input.dispatchKeyEvent", { type: "keyUp", key: "ArrowLeft", code: "ArrowLeft", windowsVirtualKeyCode: 37 });
    await sleep(60);

    const afterLeft = await ev(`(() => {
      const f = document.querySelectorAll("#sliders .slider-field")[${idx}];
      return window.__measureSlider(f);
    })()`);

    const step = foundSliders[idx].step;
    const incOk = Math.abs(afterRight.val - (initial.val + step)) < 0.01;
    const decOk = Math.abs(afterLeft.val - initial.val) < 0.01;
    const thumbFillRightOk = afterRight.diff <= 2.0;
    const thumbFillLeftOk = afterLeft.diff <= 2.0;

    P(`keyboard accessibility: ${name}`,
      incOk && decOk && thumbFillRightOk && thumbFillLeftOk,
      { initialVal: initial.val, afterRightVal: afterRight.val, afterLeftVal: afterLeft.val, afterRightDiff: afterRight.diff, afterLeftDiff: afterLeft.diff }
    );
  }

  // Check console / runtime errors
  P("zero uncaught errors during entire test run", errors.length === 0, errors);

  console.log(`\n========================================`);
  console.log(`TOTAL FAILS: ${fails}`);
  console.log(`========================================\n`);

  ws.close();
  chrome.kill();
  if (serverInstance) serverInstance.close();
  process.exit(fails ? 1 : 0);
})().catch((err) => {
  console.error("FATAL ERR:", err);
  try { chrome.kill(); } catch {}
  if (serverInstance) serverInstance.close();
  process.exit(1);
});
