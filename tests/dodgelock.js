const { spawn } = require("child_process");
const fs = require("fs");
const PORT = 10570;
const chrome = spawn("google-chrome", ["--headless=new", "--disable-gpu", "--no-sandbox", "--disable-extensions", "--hide-scrollbars", "--remote-debugging-port=" + PORT, "--remote-allow-origins=*", "--user-data-dir=/tmp/dg2-" + Date.now(), "--window-size=1024,1000", "about:blank"], { stdio: "ignore" });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
let fails = 0;
const P = (n, ok, x) => { console.log((ok ? "PASS" : "FAIL") + " " + n + (x ? "  " + JSON.stringify(x) : "")); if (!ok) fails++; };

(async () => {
  await sleep(2500);
  const list = await (await fetch("http://127.0.0.1:" + PORT + "/json/list")).json();
  const page = list.find((t) => t.type === "page");
  const ws = new WebSocket(page.webSocketDebuggerUrl);
  let id = 0; const pend = new Map();
  ws.onmessage = (e) => { const m = JSON.parse(e.data); if (m.id && pend.has(m.id)) { pend.get(m.id)(m); pend.delete(m.id); } };
  await new Promise((res, rej) => { ws.onopen = res; ws.onerror = rej; });
  const send = (m, p = {}) => new Promise((res, rej) => {
    const i = ++id; pend.set(i, (x) => (x.error ? rej(new Error(JSON.stringify(x.error))) : res(x.result)));
    ws.send(JSON.stringify({ id: i, method: m, params: p }));
    setTimeout(() => { if (pend.has(i)) { pend.delete(i); rej(new Error("timeout " + m)); } }, 12000);
  });
  const ev = async (x) => {
    const r = await send("Runtime.evaluate", { expression: x, returnByValue: true, awaitPromise: true });
    if (r.exceptionDetails) return "ERR " + ((r.exceptionDetails.exception && r.exceptionDetails.exception.description) || "");
    return r.result && r.result.value;
  };
  const size = async (w) => { await send("Emulation.setDeviceMetricsOverride", { width: w, height: 1000, deviceScaleFactor: 1, mobile: false }); await sleep(500); };
  const edges = async () => JSON.parse(await ev(`(function(){var s=document.getElementById('work');
    var g=function(sel){var e=s.querySelector(sel);var r=e.getBoundingClientRect();return Math.round(r.left)};
    var n=document.querySelector('.dock').getBoundingClientRect();
    return JSON.stringify({head:g('.section-head'),grid:g('.auto-grid'),body:g('.stack'),no:g('.section-no'),railR:Math.round(n.right),railL:Math.round(n.left),page:Math.round(document.querySelector('.wrap').getBoundingClientRect().left),lane:document.querySelector('.beside-left')?document.querySelector('.beside-left').__insetX:null});})()`));

  await send("Page.navigate", { url: "https://lordreset.duckdns.org/test/" });
  for (let i = 0; i < 120; i++) { if ((await ev("document.querySelectorAll('#app .section').length")) >= 6) break; await sleep(120); }
  await sleep(800);
  await size(1024);
  await ev("document.documentElement.style.scrollBehavior='auto';document.querySelector('#work').scrollIntoView({block:'start'})");
  await sleep(700);

  // mid-transition: every part must be at the same offset while the lane animates
  await ev("window.__dock.place('left')");
  await sleep(120);
  const m1 = await edges();
  await sleep(120);
  const m2 = await edges();
  const spread = (m) => Math.max(m.head, m.grid, m.body, m.no) - Math.min(m.head, m.grid, m.body, m.no);
  P("the lane animates in lockstep (no part lags behind)", spread(m1) <= 2 && spread(m2) <= 2, { t120: m1, t240: m2 });

  await sleep(900);
  const settled = await edges();
  P("it settles exactly at the rail's edge", settled.head === settled.grid && settled.grid === settled.body && settled.grid === settled.no && settled.head > settled.railR, settled);

  // resize in and out: the lane must follow the column, never keep a stale margin
  await size(1440); await sleep(700);
  await ev("window.__dock.refresh()"); await sleep(400);
  const wide = await edges();
  await size(1024); await sleep(700);
  await ev("window.__dock.refresh()"); await sleep(400);
  const back = await edges();
  P("resize out: the rail clears the column and the lane releases", wide.lane === null && wide.head === wide.page, wide);
  P("resize back: the lane returns to the same value", Math.abs(back.lane - settled.lane) <= 1 && Math.abs(back.head - settled.head) <= 2, { settled: settled.head, back: back.head, lane: back.lane });

  // opening the dock's card takes its own room (lane mode), closing gives it back
  const opened = JSON.parse(await ev(`(async function(){var w=ms=>new Promise(r=>setTimeout(r,ms));
    var b=document.querySelector('.dock-contents');if(b)b.click();await w(900);
    var s=document.getElementById('work').querySelector('.section-head').getBoundingClientRect();
    return JSON.stringify({lane:document.body.dataset.lrdlLane||null,side:document.body.dataset.lrdlSide||null,head:Math.round(s.left),wrapPad:getComputedStyle(document.querySelector('.wrap')).paddingLeft});})()`));
  P("the contents card takes a lane of its own", !!opened.lane && opened.head > settled.head, opened);
  const closed = JSON.parse(await ev(`(async function(){var w=ms=>new Promise(r=>setTimeout(r,ms));
    document.dispatchEvent(new KeyboardEvent('keydown',{key:'Escape',bubbles:true}));await w(2200);
    var s=document.getElementById('work').querySelector('.section-head').getBoundingClientRect();
    return JSON.stringify({lane:document.body.dataset.lrdlLane||null,head:Math.round(s.left)});})()`));
  P("closing it gives the room back", !closed.lane && Math.abs(closed.head - settled.head) <= 2, { closed, settled: settled.head });

  const shot = await send("Page.captureScreenshot", { format: "png" });
  fs.writeFileSync("/tmp/dodge-lockstep.png", Buffer.from(shot.data, "base64"));

  console.log("FAILS", fails);
  ws.close(); chrome.kill(); process.exit(fails ? 1 : 0);
})().catch((e) => { console.error("ERR", e.message); try { chrome.kill(); } catch (_) {} process.exit(1); });
