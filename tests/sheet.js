const { spawn } = require('child_process');
const PORT = 12020;
const chrome = spawn('google-chrome', ['--headless=new', '--disable-gpu', '--no-sandbox', '--disable-extensions', '--hide-scrollbars', '--remote-debugging-port=' + PORT, '--remote-allow-origins=*', '--user-data-dir=/tmp/sht-' + Date.now(), '--window-size=1024,900', 'about:blank'], { stdio: 'ignore' });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
let fails = 0; const P = (n, ok, x) => { console.log((ok ? 'PASS' : 'FAIL') + ' ' + n + (x ? '  ' + JSON.stringify(x) : '')); if (!ok) fails++; };
(async () => {
  await sleep(2500);
  const l = await (await fetch('http://127.0.0.1:' + PORT + '/json/list')).json();
  const p = l.find((t) => t.type === 'page');
  const ws = new WebSocket(p.webSocketDebuggerUrl); let id = 0; const pend = new Map();
  ws.onmessage = (e) => { const m = JSON.parse(e.data); if (m.id && pend.has(m.id)) { pend.get(m.id)(m); pend.delete(m.id); } };
  await new Promise((r, j) => { ws.onopen = r; ws.onerror = j; });
  const send = (m, pa = {}) => new Promise((r, j) => {
    const i = ++id; pend.set(i, (x) => (x.error ? j(new Error(JSON.stringify(x.error))) : r(x.result)));
    ws.send(JSON.stringify({ id: i, method: m, params: pa }));
    setTimeout(() => { if (pend.has(i)) { pend.delete(i); j(new Error('timeout ' + m)); } }, 12000);
  });
  const ev = async (x) => {
    const r = await send('Runtime.evaluate', { expression: x, returnByValue: true, awaitPromise: true });
    if (r.exceptionDetails) return 'ERR ' + ((r.exceptionDetails.exception && r.exceptionDetails.exception.description) || '');
    return r.result && r.result.value;
  };
  await send('Page.enable'); await send('Runtime.enable');
  await send('Emulation.setDeviceMetricsOverride', { width: 1024, height: 900, deviceScaleFactor: 1, mobile: false });
  await send('Page.navigate', { url: 'https://lordreset.duckdns.org/test/' });
  for (let i = 0; i < 150; i++) { if ((await ev("document.querySelectorAll('#app .section').length")) >= 7) break; await sleep(100); }
  await sleep(1000);
  await ev("window.__dock.place('left')"); await sleep(1100);
  await ev("(function(){var s=document.getElementById('work');window.scrollTo(0,s.getBoundingClientRect().top+scrollY-120)})()"); await sleep(800);

  const geo = async () => JSON.parse(await ev(`(function(){var s=document.querySelector('#work .sticker'),d=document.querySelector('.dock').getBoundingClientRect();
    var c=document.querySelector('.dock-settings').getBoundingClientRect();
    return JSON.stringify({x:Math.round(s.getBoundingClientRect().left),lane:Math.round(s.__insetX||0),
      dock:[Math.round(d.left),Math.round(d.top),Math.round(d.width),Math.round(d.height)],
      card:[Math.round(c.left),Math.round(c.top),Math.round(c.width),Math.round(c.height)],
      vh:innerHeight,vw:innerWidth,open:!document.querySelector('.dock-settings').hidden,
      scrim:!document.querySelector('.dock-scrim').hidden,laneAttr:document.body.dataset.lrdlLane||null})})()`));

  const before = await geo();
  P('the sticker is at its rail dodge before opening', before.lane > 20, before);
  await ev("document.querySelector('.dock-gear').click()");
  await sleep(1200);
  const open = await geo();
  P('the card is the side view on a wide screen', open.open && open.card[3] > 400 && open.card[1] <= 14, open);
  P('the page sits beside it (a lane, no scrim)', open.laneAttr === 'left' && open.scrim === false, open);
  P('and the content is still fully opaque', await ev("getComputedStyle(document.querySelector('.dock-scrim')).opacity") === '0', {});

  // close: the lane goes back, the sticker keeps its dodge
  const xs = [];
  await ev("window.__dock.close()");
  for (let i = 0; i < 16; i++) {
    await sleep(60);
    // the layout box, not the painted one: the reflow arcs the card from its
    // old place, so subtract that (intended) transform from the rect
    xs.push(Math.round(await ev(`(function(){var s=document.querySelector('#work .sticker');var r=s.getBoundingClientRect();var t=getComputedStyle(s).transform;if(!t||t==='none')return Math.round(r.left);var m=new DOMMatrixReadOnly(t);return Math.round(r.left-m.m41);})()`)));
  }
  await sleep(600);
  const end = await geo();
  // The first frames are the shell handing the lane back; the reflow's card
  // arc then starts. What must never happen is the layout *settling* at full
  // width while the card is still going (the old mid-close flash).
  P('it settles onto the rail dodge, never staying at full width', Math.min(...xs.slice(-8)) >= 40, { xs, before: before.x });
  P('and it settles back on the same rail dodge', Math.abs(end.x - before.x) <= 4 && Math.abs(end.lane - before.lane) <= 3 && end.open === false && end.laneAttr === null, { end, before });
  P('the bar is back in its slot', Math.abs(end.dock[0] - 14) <= 2 && end.dock[2] < 80, end.dock);

  // and on a narrow screen the same card is a bottom sheet
  await send('Emulation.setDeviceMetricsOverride', { width: 390, height: 844, deviceScaleFactor: 1, mobile: true });
  await sleep(500);
  await ev("window.__dock.place('bottom')"); await sleep(900);
  const pre390 = await geo();
  await ev("document.querySelector('.dock-gear').click()"); await sleep(1200);
  const narrow = await geo();
  P('on a narrow screen it is a bottom sheet', narrow.open && narrow.card[3] > 240 &&
    Math.abs((narrow.card[1] + narrow.card[3]) - (narrow.vh - 12)) <= 3, narrow);
  P('and the page still does not move under it', narrow.laneAttr === null && Math.abs(narrow.x - pre390.x) <= 2, { narrow, pre390 });
  await ev("window.__dock.close()"); await sleep(900);

  console.log('FAILS', fails);
  ws.close(); chrome.kill(); process.exit(fails ? 1 : 0);
})().catch((e) => { console.error('ERR', e.message); try { chrome.kill(); } catch (_) {} process.exit(1); });
