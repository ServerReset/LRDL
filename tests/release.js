const { spawn } = require('child_process');
const PORT = 11930;
const chrome = spawn('google-chrome', ['--headless=new', '--disable-gpu', '--no-sandbox', '--disable-extensions', '--hide-scrollbars', '--remote-debugging-port=' + PORT, '--remote-allow-origins=*', '--user-data-dir=/tmp/rl-' + Date.now(), '--window-size=1440,1000', 'about:blank'], { stdio: 'ignore' });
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

  // A. the rail lane eases back to 0 — a live transition, not a snap
  await ev("window.__dock.place('right')"); await sleep(1200);
  const before = JSON.parse(await ev(`JSON.stringify((function(){var d=document.querySelector('.v4-hero .hero-foot'),f=d;return {lane:parseFloat(getComputedStyle(d).getPropertyValue('--lane-x'))||0,right:Math.round(f.getBoundingClientRect().right)};})())`));
  P('the rail has a lane before the release', before.lane > 4, before);
  const rel = JSON.parse(await ev(`(async function(){
    var d=document.querySelector('.v4-hero .hero-foot'),f=d;
    var lane=function(){return parseFloat(getComputedStyle(d).getPropertyValue('--lane-x'))||0;};
    var out=[]; var t0=performance.now(); var live=0;
    await new Promise(function(r){requestAnimationFrame(function(){window.__dock.place('top');r();})});
    for(var i=0;i<30;i++){
      await new Promise(function(r){requestAnimationFrame(r)});
      live += document.getAnimations().filter(function(a){return a.transitionProperty==='--lane-x'}).length;
      out.push([Math.round(performance.now()-t0),lane(),Math.round(f.getBoundingClientRect().right)]);
    }
    return JSON.stringify({out:out,live:live});
  })()`));
  const lanes = rel.out.map((r) => r[1]);
  const between = lanes.filter((v) => v > 0.5 && v < before.lane - 0.5);
  P('the release runs as a lane transition', rel.live > 0 || between.length > 0, { live: rel.live, between });
  P('the width travels with it', new Set(rel.out.map((r) => r[2])).size >= 2, { rights: [...new Set(rel.out.map((r) => r[2]))].slice(0, 6) });
  P('it lands at zero', lanes[lanes.length - 1] === 0, { end: lanes[lanes.length - 1] });

  // B. closing a side card: the lane is held until the panel is the bar,
  // then handed back in one frame. The old behaviour pulled the content
  // sideways during the collapse; that is the bug this proves is gone.
  await ev("window.__dock.place('right')"); await sleep(1000);
  const baseWrap = await ev("Math.round(document.querySelector('#work .wrap').getBoundingClientRect().width)");
  await ev("document.querySelector('.dock-gear').click()"); await sleep(1000);
  const opened = JSON.parse(await ev(`JSON.stringify((function(){var b=document.body;return {lane:b.dataset.lrdlLane||null,wrap:Math.round(document.querySelector('#work .wrap').getBoundingClientRect().width)};})())`));
  P('opening the side card reserves its lane and widens the column', !!opened.lane && opened.wrap > baseWrap + 60, { baseWrap, opened });
  const closing = JSON.parse(await ev(`(async function(){
    var b=document.body, dock=document.querySelector('.dock'), w=document.querySelector('#work .wrap');
    var word=document.querySelector('#work .h2 .rfw');
    var out=[];
    window.__dock.close();
    for(var i=0;i<30;i++){await new Promise(function(r){requestAnimationFrame(r)});
      out.push({lane:b.dataset.lrdlLane||null,wrap:Math.round(w.getBoundingClientRect().width),h:Math.round(dock.getBoundingClientRect().height),
        wx:Math.round(word.getBoundingClientRect().left),anims:word.getAnimations().length});}
    return JSON.stringify(out);
  })()`));
  const held = closing.filter((r) => r.lane && r.h > 160);
  const heldXs = [...new Set(held.map((r) => r.wx))];
  const end = closing[closing.length - 1];
  P('the lane stays reserved while the card collapses', held.length >= 2, { held: held.length, samples: closing.length });
  P('the content is not pulled sideways during the collapse', heldXs.length <= 2, { heldXs });
  P('the words do not fly while the card is still on screen', held.every((r) => r.anims === 0), { anims: [...new Set(held.map((r) => r.anims))] });
  P('and the lane is handed back once the panel is the bar', end.lane === null && end.wrap <= baseWrap + 2, { end, baseWrap });

  // D. the same arc when a rail lane (not a card lane) is released
  await ev("window.__dock.place('right')"); await sleep(900);
  await ev("document.documentElement.style.scrollBehavior='auto';(function(){var s=document.getElementById('work');window.scrollTo(0,s.getBoundingClientRect().top+scrollY-100)})()");
  await sleep(800);
  const rw = JSON.parse(await ev(`JSON.stringify((function(){var ws=[].slice.call(document.querySelectorAll('#work .sticker:last-child .rfw'));var w=ws[ws.length-1];w.setAttribute('data-test-rel','1');var r=w.getBoundingClientRect();return {left:Math.round(r.left),top:Math.round(r.top)};})())`));
  const rr = JSON.parse(await ev(`(async function(){
    var w=document.querySelector('[data-test-rel]');
    var out=[],best=null;
    await new Promise(function(r){requestAnimationFrame(function(){window.__dock.place('top');r();})});
    for(var i=0;i<24;i++){await new Promise(function(r){requestAnimationFrame(r)});
      var a=w.getAnimations()[0];
      if(a){try{var ks=a.effect.getKeyframes().map(function(k){return String(k.transform||'')});if(!best||ks.length>best.length)best=ks;}catch(_){}}
      var b=w.getBoundingClientRect();out.push([Math.round(b.left),Math.round(b.top)]);
    }
    return JSON.stringify({out:out,best:best});
  })()`));
  const places = new Set(rr.out.map((p) => p.join(',')));
  P('a rail release also arcs its words', !!rr.best && rr.best.length === 3 && places.size >= 3, { keys: rr.best && rr.best.length, places: places.size });
  P('and the word ends at its new place', rr.out[rr.out.length - 1].join(',') !== rw.left + ',' + rw.top, { start: rw, end: rr.out[rr.out.length - 1] });

  console.log('FAILS', fails);
  ws.close(); chrome.kill(); process.exit(fails ? 1 : 0);
})().catch((e) => { console.error('ERR', e.message); try { chrome.kill(); } catch (_) {} process.exit(1); });
