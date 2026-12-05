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
      if(e.closest('.dock')||e.closest('.marquee')||e.closest('.is-bleed')||e.hasAttribute('data-bleed'))return;
      if(!painted(e)||!e.getClientRects().length)return;
      var r=e.getBoundingClientRect();if(!r.width||r.height<6||r.bottom<=0||r.top>=innerHeight)return;
      var hit=r.bottom>n.top+1&&r.top<n.bottom-1&&(n.left<innerWidth/2?r.left<n.right-1:r.right>n.left+1);
      if(hit)out.push((e.tagName+'.'+String(e.className)).slice(0,32));
    });
    return JSON.stringify({under:out.slice(0,4),rail:[Math.round(n.left),Math.round(n.right)]});})()`));
  const geom = async (sid) => JSON.parse(await ev(`(function(){
    var s=document.getElementById('${sid}');
    var g=s.querySelector('.auto-grid'),h=s.querySelector('.section-head');
    var gr=g.getBoundingClientRect(),hr=h.getBoundingClientRect();
    var cs=getComputedStyle(g);
    return JSON.stringify({grid:[Math.round(gr.left),Math.round(gr.right),Math.round(gr.width)],
      head:[Math.round(hr.left),Math.round(hr.right)],lane:g.__insetX||0,wrap:Math.round(document.querySelector('#app .wrap').getBoundingClientRect().left)});})()`));

  await load();
  await size(1440);

  // no rail: the page is the normal column and nothing is dodged
  await scrollTo("work", 120);
  const base = await geom("work");
  P("no rail: the row is at the page column and full width", base.lane === 0, base);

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
    const d = await geom("work");
    P(w + " left rail: full width, then the row dodges aside and gets narrower",
      wide.grid[0] <= 20 && d.lane > 20 && d.grid[0] - d.lane <= wide.grid[0] + 2 && d.grid[2] < wide.grid[2],
      { wide: wide.grid, dodged: d.grid, lane: d.lane });
    await ev("window.__dock.place('right')"); await sleep(1000);
    await ev("window.__dock.dodge(false)"); await sleep(800);
    const wideR = await geom("work");
    await ev("window.__dock.dodge(true)"); await sleep(900);
    await scrollTo("work", 120);
    const r = await geom("work");
    P(w + " right rail: full width, then the row dodges left and gets narrower",
      wideR.grid[1] >= w - 40 && r.lane > 20 && r.grid[2] < wideR.grid[2] && r.grid[1] + r.lane <= w - 8,
      { wide: wideR.grid, dodged: r.grid, lane: r.lane });
  }

  await size(1024);
  await ev("window.__dock.place('left')"); await sleep(1000);
  await scrollTo("work", 120);
  const on = await geom("work");
  await ev("window.__dock.dodge(false)"); await sleep(900);
  const off = await geom("work");
  await ev("window.__dock.dodge(true)"); await sleep(900);
  const back = await geom("work");
  P("Dodge content off: the row returns to full width", (off.lane || 0) === 0 && off.grid[0] <= 20, off);
  P("Dodge content on: it dodges again", Math.abs(back.grid[0] - on.grid[0]) <= 2, { on: on.grid[0], back: back.grid[0] });

  // the rules are full-bleed and pass behind the bar
  const rule = JSON.parse(await ev(`(function(){var h=document.querySelector('#work .section-head');var before=getComputedStyle(h,'::before');
    return JSON.stringify({w:before.width,ml:before.marginLeft,pos:before.position});})()`));
  P("the section rule is full-viewport width", parseFloat(rule.w) >= 1023 && rule.pos === "absolute", rule);

  console.log("FAILS", fails);
  ws.close(); chrome.kill(); process.exit(fails ? 1 : 0);
})().catch((e) => { console.error("ERR", e.message); try { chrome.kill(); } catch (_) {} process.exit(1); });
