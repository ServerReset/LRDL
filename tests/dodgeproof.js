const { spawn } = require("child_process");
const fs = require("fs");
const PORT = 10550;
const chrome = spawn("google-chrome", ["--headless=new", "--disable-gpu", "--no-sandbox", "--disable-extensions", "--hide-scrollbars", "--remote-debugging-port=" + PORT, "--remote-allow-origins=*", "--user-data-dir=/tmp/dg-" + Date.now(), "--window-size=1024,1000", "about:blank"], { stdio: "ignore" });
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
  const shot = async (f) => { const r = await send("Page.captureScreenshot", { format: "png" }); fs.writeFileSync(f, Buffer.from(r.data, "base64")); };

  // everything a section shifts, plus the rail box
  const state = async (sid) => JSON.parse(await ev(`(function(){
    var s=document.getElementById('${sid}');var n=document.querySelector('.dock').getBoundingClientRect();
    var pick=function(sel){var e=s.querySelector(sel);if(!e)return null;var r=e.getBoundingClientRect();return {l:Math.round(r.left),r:Math.round(r.right)}};
    var lane=null, targets=0;
    document.querySelectorAll('#app .lrdl-lane-target,.lrdl-lane-target').forEach(function(e){if(s.contains(e)&&(e.__insetX||0)>0){targets++;lane=e.__insetX}});
    return JSON.stringify({rail:{l:Math.round(n.left),r:Math.round(n.right)},head:pick('.section-head'),no:pick('.section-no'),grid:pick('.auto-grid')||pick('.grid'),body:pick('.stack'),lane:lane,targets:targets});
  })()`));

  await send("Page.navigate", { url: "https://lordreset.duckdns.org/test/" });
  for (let i = 0; i < 120; i++) { if ((await ev("document.querySelectorAll('#app .section').length")) >= 6) break; await sleep(120); }
  await sleep(900);

  // 1024: the column sits under a side rail, so the lane must engage
  await size(1024);
  await ev("document.documentElement.style.scrollBehavior='auto';document.querySelector('#work').scrollIntoView({block:'start'})");
  await sleep(700);
  const base = await state("work");
  P("no rail: the row starts at the page edge", (base.lane || 0) === 0 && base.targets === 0, base);

  await ev("window.__dock.place('left')"); await sleep(1000);
  await ev("window.__dock.refresh()"); await sleep(500);
  const left = await state("work");
  const dl = {
    head: left.head.l - base.head.l, no: left.no.l - base.no.l,
    grid: left.grid.l - base.grid.l, body: left.body.l - base.body.l,
  };
  P("left rail: the whole row dodges (all parts move)", dl.head > 0 && dl.no === dl.head && dl.grid === dl.head && dl.body === dl.head, { ...dl, lane: left.lane });
  P("left rail: it clears the bar with the lane it reports", left.head.l >= left.rail.r + 20 && left.lane >= dl.head, { head: left.head.l, railR: left.rail.r, lane: left.lane, moved: dl.head });
  P("left rail: the right edge stays put", left.grid.r === base.grid.r, { before: base.grid.r, after: left.grid.r });
  await shot("/tmp/dodge-1024-left.png");

  // the setting itself: off puts everything back, on moves it again
  await ev("window.__dock.dodge(false)"); await sleep(900);
  const off = await state("work");
  P("dodge off: the row returns to the page edge", Math.abs(off.head.l - base.head.l) <= 1 && (off.lane || 0) === 0, { off: off.head.l, base: base.head.l });
  await ev("window.__dock.dodge(true)"); await sleep(900);
  const on = await state("work");
  P("dodge on: the row moves out again", Math.abs(on.head.l - left.head.l) <= 1, { on: on.head.l, was: left.head.l });

  // scrolling must not lose the lane or change it piecemeal
  let drifted = [];
  for (const sid of ["parts", "forms", "numbers"]) {
    await ev("document.getElementById('" + sid + "').scrollIntoView({block:'start'})");
    await sleep(600);
    await ev("window.__dock.refresh()"); await sleep(300);
    const st = await state(sid);
    if (st.lane === null || st.head.l < st.rail.r + 20) drifted.push({ sid, ...st });
  }
  P("left rail: every later section keeps the lane while scrolling", drifted.length === 0, drifted.slice(0, 2));

  // right rail mirrors it
  await ev("window.__dock.place('right')"); await sleep(1000);
  await ev("window.__dock.refresh()"); await sleep(500);
  await ev("document.querySelector('#work').scrollIntoView({block:'start'})"); await sleep(700);
  const right = await state("work");
  const dr = { headR: right.head.r - base.head.r, gridR: right.grid.r - base.grid.r, bodyR: right.body.r - base.body.r,
               headL: right.head.l - base.head.l, gridL: right.grid.l - base.grid.l };
  P("right rail: every wide part dodges left by the same amount", dr.headR === dr.gridR && dr.gridR === dr.bodyR && dr.gridR < 0, { ...dr, lane: right.lane });
  P("right rail: the left edge stays put", dr.headL === 0 && dr.gridL === 0, { head: dr.headL, grid: dr.gridL });
  P("right rail: it clears the bar", right.grid.r <= right.rail.l - 20 && right.lane >= Math.abs(dr.gridR), { gridR: right.grid.r, railL: right.rail.l, lane: right.lane });
    await shot("/tmp/dodge-1024-right.png");

  // 1440: the colonnade already clears a rail, so nothing needs to move
  await size(1440); await sleep(400);
  await ev("window.__dock.place('left')"); await sleep(1000);
  await ev("document.querySelector('#work').scrollIntoView({block:'start'})"); await sleep(700);
  await ev("window.__dock.refresh()"); await sleep(400);
  const wide = await state("work");
  P("1440: rail sits outside the column, no pointless shift", wide.lane === null || wide.lane === 0, wide);
  P("1440: and still clears the bar", wide.head.l > wide.rail.r, { head: wide.head.l, railR: wide.rail.r });

  // phone: compact bar at the bottom must not hide the last card
  await size(390); await sleep(600);
  await ev("window.__dock.place('bottom')"); await sleep(900);
  await ev("window.scrollTo(0, document.body.scrollHeight)"); await sleep(900);
  const mob = JSON.parse(await ev(`(function(){var n=document.querySelector('.dock').getBoundingClientRect();
    var out=[];document.querySelectorAll('#app [data-lrdl]').forEach(function(e){if(e.closest('.dock')||e.closest('.is-bleed')||e.hasAttribute('data-bleed'))return;var r=e.getBoundingClientRect();if(!r.width||r.bottom<=0||r.top>=innerHeight)return;if(r.bottom>n.top+1&&r.top<n.bottom-1)out.push(String(e.className).slice(0,26))});
    return JSON.stringify({under:out.slice(0,3),bar:[Math.round(n.top),Math.round(n.bottom)],end:Math.round(document.body.scrollHeight-scrollY)});})()`));
  P("phone: the last content clears the bottom bar", mob.under.length === 0, mob);

  console.log("FAILS", fails);
  ws.close(); chrome.kill(); process.exit(fails ? 1 : 0);
})().catch((e) => { console.error("ERR", e.message); try { chrome.kill(); } catch (_) {} process.exit(1); });
