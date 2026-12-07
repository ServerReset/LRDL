const { spawn } = require('child_process');
const PORT = 11920;
const chrome = spawn('google-chrome', ['--headless=new', '--disable-gpu', '--no-sandbox', '--disable-extensions', '--hide-scrollbars', '--remote-debugging-port=' + PORT, '--remote-allow-origins=*', '--user-data-dir=/tmp/hf-' + Date.now(), '--window-size=1440,1000', 'about:blank'], { stdio: 'ignore' });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
let fails = 0;
const P = (n, ok, x) => { console.log((ok ? 'PASS' : 'FAIL') + ' ' + n + (x ? '  ' + JSON.stringify(x) : '')); if (!ok) fails++; };

(async () => {
  await sleep(2400);
  const list = await (await fetch('http://127.0.0.1:' + PORT + '/json/list')).json();
  const page = list.find((t) => t.type === 'page');
  const ws = new WebSocket(page.webSocketDebuggerUrl);
  let id = 0; const pend = new Map();
  ws.onmessage = (e) => { const m = JSON.parse(e.data); if (m.id && pend.has(m.id)) { pend.get(m.id)(m); pend.delete(m.id); } };
  await new Promise((res, rej) => { ws.onopen = res; ws.onerror = rej; });
  const send = (m, p = {}) => new Promise((res, rej) => {
    const i = ++id; pend.set(i, (x) => (x.error ? rej(new Error(JSON.stringify(x.error))) : res(x.result)));
    ws.send(JSON.stringify({ id: i, method: m, params: p }));
    setTimeout(() => { if (pend.has(i)) { pend.delete(i); rej(new Error('timeout ' + m)); } }, 16000);
  });
  const ev = async (x) => {
    const r = await send('Runtime.evaluate', { expression: x, returnByValue: true, awaitPromise: true });
    if (r.exceptionDetails) return 'ERR ' + ((r.exceptionDetails.exception && r.exceptionDetails.exception.description) || '');
    return r.result && r.result.value;
  };
  await send('Page.enable'); await send('Runtime.enable');
  await send('Emulation.setDeviceMetricsOverride', { width: 1440, height: 1000, deviceScaleFactor: 1, mobile: false });
  await send('Page.navigate', { url: 'https://lordreset.duckdns.org/test/' });
  for (let i = 0; i < 120; i++) { if ((await ev("document.querySelectorAll('#app .section').length")) >= 6) break; await sleep(120); }
  await sleep(1200);

  // The eyebrow, display, lead and actions are four separate carriers...
  const carriers = JSON.parse(await ev(`JSON.stringify(['.v4-hero .masthead','.v4-hero .display','.v4-hero .lede','.v4-hero .hero-foot'].map(function(s){var e=document.querySelector(s);return {s:s,d:!!e&&e.hasAttribute('data-lrdl'),c:!!e&&e.classList.contains('lrdl-lane-target')};}))`));
  P('the opener is four carriers, not one block', carriers.every((c) => c.d && c.c), carriers);

  // start from a known edge with no sideways lane, so the next placement is
  // a real 0 -> N transition (a page restored at the right edge would sample
  // the final value on every frame)
  await ev("window.__dock.place('top')"); await sleep(900);
  const pre = JSON.parse(await ev(`JSON.stringify(['.v4-hero .display','.v4-hero .lede','.v4-hero .hero-foot'].map(function(s){return parseFloat(getComputedStyle(document.querySelector(s)).getPropertyValue('--lane-x'))||0;}))`));
  P('the opener starts with no sideways lane under a top bar', pre.every((v) => v === 0), pre);

  // The part that actually meets the rail rides the shared spring. On the
  // wide desktop opener the headline and lead sit above/beside the rail, so
  // the actions are the carrier that has to move; the type follows a lane
  // only when the display itself gets one.
  const topFont = parseFloat(await ev("getComputedStyle(document.querySelector('.v4-hero .display')).fontSize"));
  const frames = JSON.parse(await ev(`(async function(){
    var s='.v4-hero .hero-foot';
    var val=function(){return parseFloat(getComputedStyle(document.querySelector(s)).getPropertyValue('--lane-x'))||0;};
    var t0=performance.now(),out=[];
    await new Promise(function(r){requestAnimationFrame(function(){window.__dock.place('right');r();})});
    for(var i=0;i<30;i++){await new Promise(function(r){requestAnimationFrame(r)});out.push([Math.round(performance.now()-t0),val()]);}
    return JSON.stringify(out);
  })()`));
  const settled = frames[frames.length - 1];
  const moving = frames.map((f) => f[1]).filter((v) => v > 0.5);
  const mids = moving.filter((v) => v < settled[1] - 1);
  P('the carrier that meets the rail rides the spring instead of snapping', mids.length >= 4, { samples: moving.length, mids: mids.length, final: settled });
  P('it settles out of the rail band', settled[1] > 8, settled);
  const sideFont = parseFloat(await ev("getComputedStyle(document.querySelector('.v4-hero .display')).fontSize"));
  P('the display type never grows when a rail arrives', sideFont <= topFont + 0.1, { topFont, sideFont });

  // A top bar owns no sideways lane: switching back releases every part and
  // restores the top-bar type size exactly.
  await ev("window.__dock.place('top')"); await sleep(1100);
  const released = JSON.parse(await ev(`JSON.stringify(['.v4-hero .masthead','.v4-hero .display','.v4-hero .lede','.v4-hero .hero-foot'].map(function(s){var e=document.querySelector(s);return {lane:parseFloat(getComputedStyle(e).getPropertyValue('--lane-x'))||0,cls:/beside-/.test(e.className)};}))`));
  P('a top bar hands the sideways lanes back', released.every((r) => r.lane === 0 && !r.cls), released);
  const backFont = parseFloat(await ev("getComputedStyle(document.querySelector('.v4-hero .display')).fontSize"));
  P('and the display type returns to the top-bar size', Math.abs(backFont - topFont) <= 0.2, { topFont, backFont });

  console.log('FAILS', fails);
  ws.close(); chrome.kill(); process.exit(fails ? 1 : 0);
})().catch((e) => { console.error('ERR', e.message); try { chrome.kill(); } catch (_) {} process.exit(1); });
