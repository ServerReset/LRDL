const { spawn } = require('child_process');
const PORT = 12016;
const chrome = spawn('google-chrome', ['--headless=new', '--disable-gpu', '--no-sandbox', '--disable-extensions', '--hide-scrollbars', '--remote-debugging-port=' + PORT, '--remote-allow-origins=*', '--user-data-dir=/tmp/mb2-' + Date.now(), '--window-size=1440,900', 'about:blank'], { stdio: 'ignore' });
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
    setTimeout(() => { if (pend.has(i)) { pend.delete(i); j(new Error('timeout ' + m)); } }, 15000);
  });
  const ev = async (x) => {
    const r = await send('Runtime.evaluate', { expression: x, returnByValue: true, awaitPromise: true });
    if (r.exceptionDetails) return 'ERR ' + ((r.exceptionDetails.exception && r.exceptionDetails.exception.description) || '');
    return r.result && r.result.value;
  };
  const mouse = async (type, x, y) => {
    const kind = type === 'down' ? 'pointerdown' : type === 'move' ? 'pointermove' : 'pointerup';
    await ev(`(function(){var n=document.querySelector('.dock');
      var e=new PointerEvent('${kind}',{bubbles:true,button:0,buttons:${kind === 'up' ? 0 : 1},pointerId:21,isPrimary:true,pointerType:'mouse',clientX:${x},clientY:${y}});
      (${kind === 'down' ? 'n' : 'document'}).dispatchEvent(e)})()`);
  };
  await send('Page.enable'); await send('Runtime.enable');
  await send('Emulation.setDeviceMetricsOverride', { width: 1440, height: 900, deviceScaleFactor: 1, mobile: false });
  await send('Page.navigate', { url: 'https://lordreset.duckdns.org/test/' });
  for (let i = 0; i < 150; i++) { if ((await ev("document.querySelectorAll('#app .section').length")) >= 7) break; await sleep(100); }
  await sleep(1000);
  await ev("window.__dock.place('top')"); await sleep(1200);
  await ev("document.documentElement.style.scrollBehavior='auto';(function(){var s=document.getElementById('work');window.scrollTo(0,s.getBoundingClientRect().top+scrollY-120)})()"); await sleep(600);
  const b = JSON.parse(await ev("JSON.stringify(window.__dock.box())"));
  const info = JSON.parse(await ev(`JSON.stringify({v:document.querySelector('.dock').classList.contains('is-vertical'),w:${b.w},h:${b.h}})`));
  P('the bar starts as the horizontal bar', !info.v, info);
  await mouse('down', b.x + b.w / 2, b.y + b.h / 2); await sleep(60);
  await mouse('move', b.x + b.w / 2 - 18, b.y + b.h / 2 + 8); await sleep(110);
  await mouse('move', 30, 430);
  const s = JSON.parse(await ev(`(async function(){
    var n=document.querySelector('.dock'), out=[], ghosts=0, ops=[];
    for (var i=0;i<30;i++){ await new Promise(function(r){requestAnimationFrame(r)});
      var r=n.getBoundingClientRect(); out.push([Math.round(r.width),Math.round(r.height)]);
      if (document.querySelector('.dock-ghost')) ghosts++;
      var b=n.querySelector('.dock-bar'); if(b) ops.push(parseFloat(getComputedStyle(b).opacity)); }
    return JSON.stringify({out:out,ghosts:ghosts,ops:ops});})()`));
  const ws2 = s.out.map((x) => x[0]), hs = s.out.map((x) => x[1]);
  P('the shell travels through intermediate widths', Math.max(...ws2) - Math.min(...ws2) > 200 && new Set(ws2).size >= 5, { widths: [...new Set(ws2)].slice(0, 8) });
  P('and through intermediate heights: the aspect actually morphs', Math.max(...hs) - Math.min(...hs) > 150 && new Set(hs).size >= 4, { heights: [...new Set(hs)].slice(0, 8) });
  P('the outgoing bar is a visible ghost during the blend', s.ghosts >= 2, { frames: s.ghosts });
  P('the incoming content fades in', new Set(s.ops).size >= 2, { ops: [...new Set(s.ops)].slice(0, 5) });
  await sleep(800);
  const end = JSON.parse(await ev(`JSON.stringify((function(){var n=document.querySelector('.dock');return {v:n.classList.contains('is-vertical'),edge:document.body.dataset.edge,ghost:!!document.querySelector('.dock-ghost'),bar:getComputedStyle(n.querySelector('.dock-bar')).opacity};})())`));
  P('it settles as the left rail with the ghost gone', end.edge === 'left' && end.v && end.ghost === false && parseFloat(end.bar) === 1, end);
  console.log('FAILS', fails);
  ws.close(); chrome.kill(); process.exit(fails ? 1 : 0);
})().catch((e) => { console.error('ERR', e.message); try { chrome.kill(); } catch (_) {} process.exit(1); });
