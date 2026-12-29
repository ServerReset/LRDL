#!/usr/bin/env node
/* tests/v9pin.js — 8-Point Floating Sticker Pinning Test Suite
   Verifies:
   1. All 8 edge points + center present and mounted without error
   2. Zero component error boundaries / fallback boxes on page
   3. Pinned stickers overlap host container boundaries
   4. Host containers have position: relative & overflow: visible
   5. Floating CSS animations active on all pinned elements
   6. Stickers attached to real-world components in grid
   7. Tactile click celebration triggers properly
   8. Zero uncaught errors or console warnings
*/

import http from "node:http";
import fs from "node:fs";
import path from "node:path";
import { spawn } from "node:child_process";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, "..");
const PUBLIC_DIR = path.join(ROOT, "public");

const MIME = {
  ".html": "text/html; charset=utf-8",
  ".js": "application/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".json": "application/json",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".woff2": "font/woff2",
};

function startServer() {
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

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
let fails = 0;
const P = (name, ok, detail) => {
  if (!ok) fails++;
  console.log(`${ok ? "PASS" : "FAIL"} ${name}${ok ? "" : "  " + JSON.stringify(detail)}`);
};

const PORT = 9500 + Math.floor(Math.random() * 400);
const chrome = spawn("google-chrome", [
  "--headless=new",
  "--disable-gpu",
  "--no-sandbox",
  "--hide-scrollbars",
  `--remote-debugging-port=${PORT}`,
  "--remote-allow-origins=*",
  `--user-data-dir=/tmp/v9pin-${Date.now()}`,
  "about:blank",
], { stdio: "ignore" });

(async () => {
  try {
    const { server, url: URL } = await startServer();
    let list;
    for (let i = 0; i < 30; i++) {
      try {
        list = await (await fetch(`http://127.0.0.1:${PORT}/json/list`)).json();
        if (list[0]) break;
      } catch {}
      await sleep(300);
    }
    const ws = new WebSocket(list.find((t) => t.type === "page").webSocketDebuggerUrl);
    await new Promise((r) => (ws.onopen = r));
    let id = 0;
    const pend = new Map();
    const uncaughtErrors = [];

    ws.onmessage = (m) => {
      const d = JSON.parse(m.data);
      if (d.id && pend.has(d.id)) {
        pend.get(d.id)(d);
        pend.delete(d.id);
      } else if (d.method === "Runtime.exceptionThrown") {
        uncaughtErrors.push(d.params.exceptionDetails.exception?.description || d.params.exceptionDetails.text);
      }
    };

    const send = (method, params = {}) => new Promise((r) => {
      const i = ++id;
      pend.set(i, r);
      ws.send(JSON.stringify({ id: i, method, params }));
    });

    const ev = async (e) => {
      const r = await send("Runtime.evaluate", { expression: e, returnByValue: true, awaitPromise: true });
      return r.result?.result?.value;
    };

    await send("Runtime.enable");
    await send("Page.enable");
    await send("Emulation.setDeviceMetricsOverride", { width: 1440, height: 900, deviceScaleFactor: 1, mobile: false });
    await send("Page.navigate", { url: URL });
    await sleep(2500);

    console.log("\n--- Section 1: Error Boundary & Crash Checks ---");
    const errorCount = await ev(`document.querySelectorAll('.unknown, [data-error], [class*="error"]').length`);
    P("zero error boundary fallbacks", errorCount === 0, { errorCount });

    const toneErrors = await ev(`document.body.innerText.includes("tone is not defined")`);
    P("no 'tone is not defined' crashes", toneErrors === false);

    console.log("\n--- Section 2: 8-Point Compass Stage Verification ---");
    const stage = await ev(`(() => {
      const el = document.querySelector('.lrdl-pin-stage');
      if (!el) return null;
      const pins = [...el.querySelectorAll('[data-pin]')].map(p => ({
        pin: p.getAttribute('data-pin'),
        tag: p.tagName.toLowerCase(),
        text: p.innerText.trim()
      }));
      return { found: true, count: pins.length, pins };
    })()`);

    P(".lrdl-pin-stage exists and has 9 pinned points", stage?.count === 9, stage);

    const requiredPins = [
      "top-left", "top-center", "top-right",
      "left-center", "center", "right-center",
      "bottom-left", "bottom-center", "bottom-right"
    ];
    const foundPinNames = (stage?.pins || []).map(p => p.pin);
    const allPinsPresent = requiredPins.every(p => foundPinNames.includes(p));
    P("all 8 edge points + center present", allPinsPresent, { foundPinNames });

    console.log("\n--- Section 3: Boundary Overlap & Geometry Invariant ---");
    const overlapCheck = await ev(`(() => {
      const stage = document.querySelector('.lrdl-pin-stage');
      const sRect = stage.getBoundingClientRect();
      const results = {};
      stage.querySelectorAll('[data-pin]').forEach(el => {
        const pin = el.getAttribute('data-pin');
        const r = el.getBoundingClientRect();
        results[pin] = {
          left: r.left, right: r.right, top: r.top, bottom: r.bottom,
          stageLeft: sRect.left, stageRight: sRect.right, stageTop: sRect.top, stageBottom: sRect.bottom,
          bleedsTop: r.top < sRect.top,
          bleedsBottom: r.bottom > sRect.bottom,
          bleedsLeft: r.left < sRect.left,
          bleedsRight: r.right > sRect.right
        };
      });
      return results;
    })()`);

    P("top-left sticker bleeds outside top and left edges", overlapCheck["top-left"]?.bleedsTop && overlapCheck["top-left"]?.bleedsLeft);
    P("top-center sticker bleeds outside top edge", overlapCheck["top-center"]?.bleedsTop);
    P("top-right sticker bleeds outside top and right edges", overlapCheck["top-right"]?.bleedsTop && overlapCheck["top-right"]?.bleedsRight);
    P("left-center sticker bleeds outside left edge", overlapCheck["left-center"]?.bleedsLeft);
    P("right-center sticker bleeds outside right edge", overlapCheck["right-center"]?.bleedsRight);
    P("bottom-left sticker bleeds outside bottom and left edges", overlapCheck["bottom-left"]?.bleedsBottom && overlapCheck["bottom-left"]?.bleedsLeft);
    P("bottom-center sticker bleeds outside bottom edge", overlapCheck["bottom-center"]?.bleedsBottom);
    P("bottom-right sticker bleeds outside bottom and right edges", overlapCheck["bottom-right"]?.bleedsBottom && overlapCheck["bottom-right"]?.bleedsRight);

    console.log("\n--- Section 4: Floating Physics & CSS Animation Check ---");
    const animCheck = await ev(`(() => {
      const stage = document.querySelector('.lrdl-pin-stage');
      const pins = [...stage.querySelectorAll('[data-pin]')];
      return pins.map(el => {
        const cs = window.getComputedStyle(el);
        return {
          pin: el.getAttribute('data-pin'),
          animName: cs.animationName,
          pos: cs.position,
          zIndex: parseInt(cs.zIndex, 10)
        };
      });
    })()`);

    const allHaveFloatAnim = animCheck.every(a => a.animName.includes("lrdl-pin-float") && a.pos === "absolute" && a.zIndex >= 15);
    P("all pinned elements have absolute positioning and active float keyframes", allHaveFloatAnim, animCheck);

    console.log("\n--- Section 5: Real Components with Pinned Stickers in Grid ---");
    const realCards = await ev(`(() => {
      const cards = [...document.querySelectorAll('#flair .grid-3 > .lrdl-box')];
      return cards.map(c => ({
        title: c.querySelector('h3')?.innerText.trim(),
        pins: [...c.querySelectorAll('[data-pin]')].map(p => ({
          current: p.getAttribute('data-pin'),
          orig: p.dataset.origPin,
          dodged: p.dataset.dodged === 'true'
        }))
      }));
    })()`);

    P("3 real-world cards present in flair grid", realCards.length === 3, realCards);
    
    const card1Pins = realCards[0]?.pins || [];
    const card2Pins = realCards[1]?.pins || [];
    const card3Pins = realCards[2]?.pins || [];

    P("Pro Pass card has top-center badge & top-right starburst intact",
      card1Pins.some(p => p.current === "top-center") && card1Pins.some(p => p.current === "top-right"),
      card1Pins
    );

    P("Fluid Motion card automatically dodged top-left sticker to avoid colliding with Pro Pass top-right",
      card2Pins.some(p => p.orig === "top-left" && p.dodged && p.current !== "top-left") &&
      card2Pins.some(p => p.current === "bottom-right"),
      card2Pins
    );

    P("Live Velocity card automatically dodged bottom-left sticker to avoid colliding with Fluid Motion bottom-right",
      card3Pins.some(p => p.orig === "bottom-left" && p.dodged && p.current !== "bottom-left") &&
      card3Pins.some(p => p.current === "top-right"),
      card3Pins
    );

    console.log("\n--- Section 5b: Zero Collisions & Center Clearance Invariant ---");
    const collisionAudit = await ev(`(() => {
      try {
        const isRectColliding = (r1, r2, pad = 4) => {
          return !(
            r1.right + pad < r2.left ||
            r1.left - pad > r2.right ||
            r1.bottom + pad < r2.top ||
            r1.top - pad > r2.bottom
          );
        };

        const gridStickers = [...document.querySelectorAll('#flair .grid-3 [data-pin]')];
        let gridCollisions = 0;
        for (let i = 0; i < gridStickers.length; i++) {
          const rA = gridStickers[i].getBoundingClientRect();
          for (let j = i + 1; j < gridStickers.length; j++) {
            const rB = gridStickers[j].getBoundingClientRect();
            if (isRectColliding(rA, rB, 4)) gridCollisions++;
          }
        }

        // Check center sticker vs stage title and paragraph
        const stage = document.querySelector('.lrdl-pin-stage');
        const h3 = stage?.querySelector('.h3, h3');
        const p = stage?.querySelector('p');
        const centerSticker = stage?.querySelector('[data-pin="center"]');

        let centerClear = false;
        let titleOverlap = true;
        let textOverlap = true;
        let rH3 = null, rP = null, rCenter = null;

        if (stage && h3 && p && centerSticker) {
          rH3 = h3.getBoundingClientRect();
          rP = p.getBoundingClientRect();
          rCenter = centerSticker.getBoundingClientRect();

          titleOverlap = isRectColliding(rH3, rCenter, 0);
          textOverlap = isRectColliding(rP, rCenter, 0);
          centerClear = !titleOverlap && !textOverlap;
        }

        const toObj = (r) => r ? ({ left: Math.round(r.left), right: Math.round(r.right), top: Math.round(r.top), bottom: Math.round(r.bottom) }) : null;

        return {
          gridCollisions,
          centerClear,
          titleOverlap,
          textOverlap,
          rH3: toObj(rH3),
          rP: toObj(rP),
          rCenter: toObj(rCenter),
          stageHeight: stage?.offsetHeight
        };
      } catch (err) {
        return { error: err.message, stack: err.stack };
      }
    })()`);

    P("zero collisions between any stickers in the 3-card grid", collisionAudit?.gridCollisions === 0, collisionAudit);
    P("center sticker has dedicated clearance with zero overlap on stage title or paragraph", collisionAudit?.centerClear === true, collisionAudit);

    console.log("\n--- Section 6: Host Component Overflow Invariant ---");
    const hostOverflowCheck = await ev(`(() => {
      const hosts = [...document.querySelectorAll(':has(> [data-pin]), :has(> .lrdl-mod[data-pin])')];
      return hosts.every(h => {
        const cs = window.getComputedStyle(h);
        return cs.overflow === 'visible' && (cs.position === 'relative' || cs.position === 'absolute');
      });
    })()`);
    P("all hosts of pinned stickers have position:relative and overflow:visible", hostOverflowCheck);

    console.log("\n--- Section 7: Interaction & Celebration Check ---");
    const clickCelebrate = await ev(`(async () => {
      const sb = document.querySelector('.lrdl-pin-stage [data-pin="top-left"]');
      if (!sb) return false;
      let celebrated = false;
      const orig = DS.anim?.celebrate;
      if (orig) {
        DS.anim.celebrate = (...args) => { celebrated = true; return orig(...args); };
      }
      sb.click();
      await new Promise(r => setTimeout(r, 100));
      if (orig) DS.anim.celebrate = orig;
      return celebrated;
    })()`);
    P("clicking starburst triggers celebration effects", clickCelebrate);

    console.log("\n--- Section 8: Uncaught Errors Check ---");
    P("zero uncaught console/runtime errors", uncaughtErrors.length === 0, uncaughtErrors);

    console.log(`\n========================================\nTOTAL FAILS: ${fails}\n========================================\n`);

    chrome.kill();
    server.close();
    process.exit(fails > 0 ? 1 : 0);
  } catch (err) {
    console.error("Fatal test error:", err);
    chrome.kill();
    process.exit(1);
  }
})();
