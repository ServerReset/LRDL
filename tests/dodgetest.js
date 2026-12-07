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
      if(e.closest('.dock')||e.closest('.marquee')||e.closest('.is-bleed')||e.closest('.v4-hero')||e.hasAttribute('data-bleed')||e.classList.contains('section-head')||e.classList.contains('wrap')||e.classList.contains('rfw')||e.classList.contains('rail-hug'))return;
      if(!painted(e)||!e.getClientRects().length)return;
      var r=e.getBoundingClientRect();if(!r.width||r.height<6||r.bottom<=0||r.top>=innerHeight)return;
      var hit=r.bottom>n.top+1&&r.top<n.bottom-1&&(n.left<innerWidth/2?r.left<n.right-1:r.right>n.left+1);
      if(hit)out.push((e.tagName+'.'+String(e.className)).slice(0,32));
    });
    return JSON.stringify({under:out.slice(0,4),rail:[Math.round(n.left),Math.round(n.right)]});})()`));
  const geom = async (sid) => JSON.parse(await ev(`(function(){
    var s=document.getElementById('${sid}');
    var cards=[].map.call(s.querySelectorAll('.auto-grid > *'),function(c,i){var r=c.getBoundingClientRect();return {i:i,l:Math.round(r.left),r:Math.round(r.right),w:Math.round(r.width),lane:c.__insetX||0}});
    var h=s.querySelector('.section-head'),hr=h.getBoundingClientRect(),nr=document.querySelector('.dock').getBoundingClientRect();
    return JSON.stringify({cards:cards,head:[Math.round(hr.left),Math.round(hr.right)],headLane:h.__insetX||0,
      headPad:getComputedStyle(h).paddingLeft,rail:[Math.round(nr.left),Math.round(nr.right)],
      wrap:Math.round(document.querySelector('#app .wrap').getBoundingClientRect().left),wrapR:Math.round(document.querySelector('#app .wrap').getBoundingClientRect().right)});})()`));

  await load();
  await size(1440);

  // no rail: the page is the normal column and nothing is dodged
  await scrollTo("work", 120);
  const base = await geom("work");
  P("no rail: the row is at the page column and full width", base.cards.every((c) => (c.lane || 0) === 0 && c.l >= base.wrap - 2 && c.l <= base.wrapR + 2), base);

  for (const w of [1440, 1280, 1024, 900]) {
    await size(w);
    await ev("window.__dock.place('left')"); await sleep(1000);
    let bad = [];
    for (const sid of ["work", "parts", "forms", "lang", "media", "numbers"]) {
      await scrollTo(sid, 120);
      const u = await under();
      if (u.under.length) bad.push({ sid, ...u });
    }
    P(w + " left rail: no component in its band", bad.length === 0, bad.slice(0, 2));
    await scrollTo("work", 120);
    await ev("window.__dock.dodge(false)"); await sleep(800);
    const wide = await geom("work");
    await ev("window.__dock.dodge(true)"); await sleep(900);
    await ev("window.__dock.refresh && window.__dock.refresh()"); await sleep(600);
    const d = await geom("work");
    const hit = d.cards.filter((c) => c.lane > 20);
    // On the wide desktop layout the content column sits beside the rail, so
    // a card may simply never meet it. That is also a pass: what must never
    // happen is a card under the rail. When one does meet it, it must dodge.
    const clearL = d.cards.every((c) => c.l >= d.rail[1] + 8);
    const okL = wide.cards.length === d.cards.length &&
      (hit.length > 0
        ? hit.every((c) => c.w < wide.cards[c.i].w && c.l >= d.rail[1] + 16 && c.l - c.lane <= d.wrap + 2)
        : clearL);
    P(w + " left rail: cards either dodge aside or stay clear of the rail",
      okL, { dodged: hit.slice(0, 2), clear: clearL, rail: d.rail });
    await ev("window.__dock.place('right')"); await sleep(1000);
    await ev("window.__dock.dodge(false)"); await sleep(800);
    const wideR = await geom("work");
    await ev("window.__dock.dodge(true)"); await sleep(900);
    await ev("window.__dock.refresh && window.__dock.refresh()"); await sleep(600);
    await scrollTo("work", 120);
    const r = await geom("work");
    const hitR = r.cards.filter((c) => c.lane > 20);
    const okR = wideR.cards.length === r.cards.length && hitR.length > 0 &&
      hitR.every((c) => c.w < wideR.cards[c.i].w && c.r <= r.rail[0] - 16 && c.r + c.lane >= r.wrapR - 4);
    P(w + " right rail: each card that meets it dodges left and gets narrower",
      okR, { dodged: hitR.slice(0, 2), rail: r.rail });
  }

  await size(1024);
  await ev("window.__dock.place('left')"); await sleep(1000);
  await scrollTo("work", 120);
  const on = await geom("work");
  await ev("window.__dock.dodge(false)"); await sleep(900);
  const off = await geom("work");
  await ev("window.__dock.dodge(true)"); await sleep(900);
  const back = await geom("work");
  P("Dodge content off: the cards return to full width", off.cards.every((c) => (c.lane || 0) === 0) && Math.min(...off.cards.map((c) => c.l)) <= 20, off);
  P("Dodge content on: it dodges again", Math.max(...back.cards.map(c=>c.lane)) > 20 && Math.abs(Math.max(...back.cards.map(c=>c.lane)) - Math.max(...on.cards.map(c=>c.lane))) <= 2, { on: Math.max(...on.cards.map(c=>c.lane)), back: Math.max(...back.cards.map(c=>c.lane)) });

  // the head's box (the rule) stays still, but its number, kicker, title and
  // lead are separate targets and each dodges on its own. Put the head beside
  // the rail (the rail is vertically centred) before reading it.
  await scrollTo("work", 400);
  const rule = JSON.parse(await ev(`(function(){var h=document.querySelector('#work .section-head');var r=h.getBoundingClientRect();
    var kids=['.section-no','.kicker','.h2','.section-lead'].map(function(sel){var e=h.querySelector(sel);return e?{sel:sel,target:e.classList.contains('lrdl-lane-target'),lane:Math.round(e.__insetX||0),l:Math.round(e.getBoundingClientRect().left)}:null});
    var w=document.querySelector('#work .wrap').getBoundingClientRect();
    return JSON.stringify({l:Math.round(r.left),r:Math.round(r.right),wrapL:Math.round(w.left),wrapR:Math.round(w.right),border:getComputedStyle(h).borderTopWidth,pad:getComputedStyle(h).paddingLeft,rail:Math.round(document.querySelector('.dock').getBoundingClientRect().right),kids:kids});})()`));
  P("the divider stays put and close to full width", Math.abs(rule.l - rule.wrapL) <= 1 && rule.r - rule.l > 960 && rule.border !== "0px", rule);
  P("the line number and kicker are pushed as blocks", rule.kids.filter((k) => k && (k.sel === ".section-no" || k.sel === ".kicker")).every((k) => k.target && k.l >= rule.rail + 10), rule);
  P("the header and subheader wrap around the rail instead", rule.kids.filter((k) => k && (k.sel === ".h2" || k.sel === ".section-lead")).every((k) => !k.target), rule);

  console.log("FAILS", fails);
  ws.close(); chrome.kill(); process.exit(fails ? 1 : 0);
})().catch((e) => { console.error("ERR", e.message); try { chrome.kill(); } catch (_) {} process.exit(1); });
