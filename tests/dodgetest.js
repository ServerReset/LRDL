const { spawn } = require("child_process");
const PORT = 10990;
const chrome = spawn("google-chrome", ["--headless=new", "--disable-gpu", "--no-sandbox", "--disable-extensions", "--hide-scrollbars", "--remote-debugging-port=" + PORT, "--remote-allow-origins=*", "--user-data-dir=/tmp/dt-" + Date.now(), "--window-size=1440,1000", "about:blank"], { stdio: "ignore" });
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
  const size = async (w) => { await send("Emulation.setDeviceMetricsOverride", { width: w, height: 1000, deviceScaleFactor: 1, mobile: false }); await sleep(450); };

  const load = async () => {
    await send("Page.navigate", { url: "https://lordreset.duckdns.org/test/" });
    for (let i = 0; i < 120; i++) { if ((await ev("document.querySelectorAll('#app .section').length")) >= 6) break; await sleep(120); }
    await sleep(800);
  };
  const scrollTo = async (id, off = 0) => {
    await ev("document.documentElement.style.scrollBehavior='auto';(function(){var s=document.getElementById('" + id + "');window.scrollTo(0, s.getBoundingClientRect().top+scrollY-" + off + ")})()");
    await sleep(600);
    await ev("window.__dock && window.__dock.refresh && window.__dock.refresh()");
    await sleep(400);
  };
  // painted content that shares a band with the rail
  const under = async () => JSON.parse(await ev(`(function(){
    var n=document.querySelector('.dock').getBoundingClientRect(),out=[];
    function painted(e){var cs=getComputedStyle(e);
      var bg=cs.backgroundColor!=='rgba(0, 0, 0, 0)'||cs.backgroundImage!=='none';
      var bd=['Top','Right','Bottom','Left'].some(function(k){return parseFloat(cs['border'+k+'Width'])>0});
      var tx=false;for(var i=0;i<e.childNodes.length;i++){var nd=e.childNodes[i];if(nd.nodeType===3&&nd.textContent.trim()){tx=true;break}}
      return bg||bd||tx;}
    document.querySelectorAll('#app *').forEach(function(e){
      if(e.closest('.dock')||e.closest('.marquee')||e.closest('.is-bleed')||e.hasAttribute('data-bleed')||e.classList.contains('section-head')||e.classList.contains('hero-title')||e.classList.contains('rail-hug'))return;
      if(!painted(e)||!e.getClientRects().length)return;
      var r=e.getBoundingClientRect();if(!r.width||r.height<6||r.bottom<=0||r.top>=innerHeight)return;
      var hit=r.bottom>n.top+1&&r.top<n.bottom-1&&(n.left<innerWidth/2?r.left<n.right-1:r.right>n.left+1);
      if(hit)out.push((e.tagName+'.'+String(e.className)).slice(0,32));
    });
    return JSON.stringify({under:out.slice(0,4),rail:[Math.round(n.left),Math.round(n.right)]});})()`));
  // the column and the rail, plus the cards in one grid
  const geom = async (sid) => JSON.parse(await ev(`(function(){
    var w=document.querySelector('#${sid} .wrap')||document.querySelector('.wrap');
    var wr=w.getBoundingClientRect(),cs=getComputedStyle(w);
    var s=document.getElementById('${sid}');
    var cards=[].map.call(s.querySelectorAll('.auto-grid > *'),function(c){var r=c.getBoundingClientRect();return {l:Math.round(r.left),r:Math.round(r.right),w:Math.round(r.width),lane:Math.round(c.__insetX||0)}});
    var nr=document.querySelector('.dock').getBoundingClientRect();
    return JSON.stringify({cards:cards,rail:[Math.round(nr.left),Math.round(nr.right)],
      wrap:[Math.round(wr.left),Math.round(wr.right)],padL:Math.round(parseFloat(cs.paddingLeft)),
      padR:Math.round(parseFloat(cs.paddingRight)),lane:document.body.dataset.lrdlLane||null,
      laneVar:Math.round(parseFloat(getComputedStyle(document.body).getPropertyValue('--lrdl-lane'))||0)});})()`));

  await load();
  await size(1440);

  // no side rail: the page is the normal column and nothing is reserved
  await scrollTo("work", 120);
  const base = await geom("work");
  P("no rail: the row is at the page column and full width",
    base.wrap[0] === 140 && base.lane === null && base.padL === 0 &&
    base.cards.every((c) => c.lane === 0 && c.l >= 140), base);

  for (const w of [1440, 1280, 1024, 900]) {
    await size(w);
    await ev("window.__dock.place('left')"); await sleep(1100);
    let bad = [];
    for (const sid of ["work", "parts", "forms", "lang", "media", "numbers"]) {
      await scrollTo(sid, 120);
      const u = await under();
      if (u.under.length) bad.push({ sid, ...u });
    }
    P(w + " left rail: no component in its band", bad.length === 0, bad.slice(0, 2));

    await scrollTo("work", 120);
    const on = await geom("work");
    const lane = on.laneVar;
    P(w + " left rail: the page column reserves the rail's lane",
      on.lane === "left" && lane > 40 && on.padL === lane &&
      on.cards.length > 0 && on.cards[0].l === on.rail[1] + 30 &&
      on.cards.every((c) => c.l >= on.rail[1] + 20 && c.lane === 0),
      { lane, padL: on.padL, rail: on.rail, first: on.cards[0] });

    await ev("window.__dock.dodge(false)"); await sleep(900);
    const off = await geom("work");
    P(w + " left rail: dodge off gives the column back (no lane, full width)",
      off.lane === null && off.padL === 0 && off.cards.every((c) => c.lane === 0) &&
      Math.abs(off.cards[0].l - off.wrap[0]) <= 1, off);
    await ev("window.__dock.dodge(true)"); await sleep(1000);
    await ev("window.__dock.refresh && window.__dock.refresh()"); await sleep(500);
    const back = await geom("work");
    P(w + " left rail: dodge on reserves it again", back.lane === "left" && back.padL === lane, { lane: back.lane, pad: back.padL });

    await ev("window.__dock.place('right')"); await sleep(1100);
    await scrollTo("work", 120);
    const r = await geom("work");
    P(w + " right rail: the lane is reserved on the right",
      r.lane === "right" && r.padR === lane && r.cards.length > 0 &&
      r.cards.every((c) => c.r <= r.rail[0] - 20 && c.lane === 0),
      { lane, padR: r.padR, rail: r.rail, last: r.cards[r.cards.length - 1] });
  }

  await size(1024);
  await ev("window.__dock.place('left')"); await sleep(1100);
  await scrollTo("work", 120);
  // the heading's box and its parts all live in the reserved column; nothing
  // is nudged on its own any more (that per-component dodge caused the flash)
  const rule = JSON.parse(await ev(`(function(){var h=document.querySelector('#work .section-head');var r=h.getBoundingClientRect();
    var kids=['.section-no','.kicker','.h2','.section-lead'].map(function(sel){var e=h.querySelector(sel);return e?{sel:sel,target:e.classList.contains('lrdl-lane-target'),lane:Math.round(e.__insetX||0),l:Math.round(e.getBoundingClientRect().left)}:null});
    var w=document.querySelector('#work .wrap'),wr=w.getBoundingClientRect();
    return JSON.stringify({l:Math.round(r.left),r:Math.round(r.right),border:getComputedStyle(h).borderTopWidth,
      pad:getComputedStyle(w).paddingLeft,rail:Math.round(document.querySelector('.dock').getBoundingClientRect().right),
      wrap:[Math.round(wr.left),Math.round(wr.right)],kids:kids});})()`));
  P("the section rule starts at the reserved column", Math.abs(rule.l - (rule.wrap[0] + Math.round(parseFloat(rule.pad)))) <= 1 && rule.border !== "0px", rule);
  P("the line number and title sit in the column, not dodged individually",
    rule.kids.every((k) => k && k.lane === 0 && k.l >= rule.rail + 10), rule);

  console.log("FAILS", fails);
  ws.close(); chrome.kill(); process.exit(fails ? 1 : 0);
})().catch((e) => { console.error("ERR", e.message); try { chrome.kill(); } catch (_) {} process.exit(1); });
