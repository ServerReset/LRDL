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

  // ...and each one rides its own staggered beat: at the first frames the
  // lead and the actions are still at 0 while the display has begun.
  const frames = JSON.parse(await ev(`(async function(){
    var parts=['.v4-hero .display','.v4-hero .lede','.v4-hero .hero-foot'];
    var val=function(s){return parseFloat(getComputedStyle(document.querySelector(s)).getPropertyValue('--lane-x'))||0;};
    var t0=performance.now(),out=[];
    // start the placement inside the first frame, so a slow synchronous layout
    // cannot finish the transition before we begin sampling
    await new Promise(function(r){requestAnimationFrame(function(){window.__dock.place('right');r();})});
    for(var i=0;i<30;i++){await new Promise(function(r){requestAnimationFrame(r)});out.push([Math.round(performance.now()-t0),val(parts[0]),val(parts[1]),val(parts[2])]);}
    return JSON.stringify(out);
  })()`));
  const settled = frames[frames.length - 1];
  const moving = frames.map((f) => f[1]).filter((v) => v > 0.5);
  const mids = moving.filter((v) => v < settled[1] - 1);
  P('the parts ride the spring instead of snapping', mids.length >= 4, { samples: moving.length, mids: mids.length });
  const early = frames.filter((f) => f[1] > 0.5 && f[3] === 0)[0];
  P('the display leads the cascade; the lead/actions follow', !!early, { early, final: settled });
  P('they settle out of the rail band, each to its own lane', settled[1] > 20 && settled[3] > 20, settled);
  const titleFont = parseFloat(await ev("getComputedStyle(document.querySelector('.v4-hero .display')).fontSize"));
  P('the display type steps down with the lane', titleFont < 178, { titleFont });

  // A top bar owns no sideways lane: switching back releases every part.
  await ev("window.__dock.place('top')"); await sleep(1100);
  const released = JSON.parse(await ev(`JSON.stringify(['.v4-hero .masthead','.v4-hero .display','.v4-hero .lede','.v4-hero .hero-foot'].map(function(s){var e=document.querySelector(s);return {lane:parseFloat(getComputedStyle(e).getPropertyValue('--lane-x'))||0,cls:/beside-/.test(e.className)};}))`));
  P('a top bar hands the sideways lanes back', released.every((r) => r.lane === 0 && !r.cls), released);
  P('and the display type returns', parseFloat(await ev("getComputedStyle(document.querySelector('.v4-hero .display')).fontSize")) > 176);

  console.log('FAILS', fails);
  ws.close(); chrome.kill(); process.exit(fails ? 1 : 0);
})().catch((e) => { console.error('ERR', e.message); try { chrome.kill(); } catch (_) {} process.exit(1); });
