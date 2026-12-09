// State probe in a rendering browser: drag the slider thumb to both track
// extremes with trusted CDP mouse input and measure where it lands.
const { spawn } = require('child_process');
const PORT = Number(process.env.PORT) || 10134;
const W = Number(process.env.W) || 1440;
const chrome = spawn('google-chrome', ['--headless=new', '--disable-gpu', '--no-sandbox', '--disable-extensions', '--hide-scrollbars', '--remote-debugging-port=' + PORT, '--remote-allow-origins=*', '--user-data-dir=/tmp/v5s-' + Date.now(), `--window-size=${W},1000`, 'about:blank'], { stdio: 'ignore' });
const sleep = (ms) => new Promise(r => setTimeout(r, ms));
(async () => {
  await sleep(8000);
  const l = await (await fetch('http://127.0.0.1:' + PORT + '/json/list')).json();
  const p = l.find(t => t.type === 'page');
  const ws = new WebSocket(p.webSocketDebuggerUrl); let id = 0; const pend = new Map();
  ws.onmessage = e => { const m = JSON.parse(e.data); if (m.id && pend.has(m.id)) { pend.get(m.id)(m); pend.delete(m.id); } };
  await new Promise((r, j) => { ws.onopen = r; ws.onerror = j; });
  const send = (m, pa = {}) => new Promise((r, j) => { const i = ++id; pend.set(i, x => x.error ? j(new Error(JSON.stringify(x.error))) : r(x.result)); ws.send(JSON.stringify({ id: i, method: m, params: pa })); setTimeout(() => { if (pend.has(i)) { pend.delete(i); j(new Error('t')); } }, 60000); });
  await send('Page.enable'); await send('Runtime.enable');
  const ev = async x => { const r = await send('Runtime.evaluate', { expression: x, returnByValue: true, awaitPromise: true }); if (r.exceptionDetails) return 'ERR ' + ((r.exceptionDetails.exception && r.exceptionDetails.exception.description) || ''); return r.result && r.result.value; };
  await send('Emulation.setDeviceMetricsOverride', { width: W, height: 1000, deviceScaleFactor: 1, mobile: false });
  await send('Page.navigate', { url: 'https://lordreset.duckdns.org/test/v5/' });
  await sleep(5500);
  const geo = JSON.parse(await ev(`(function(){
    var sl=document.querySelector('[data-slider]'); sl.scrollIntoView({block:'center',behavior:'instant'});
    var tr=sl.querySelector('.slider-track').getBoundingClientRect(), th=sl.querySelector('.slider-thumb').getBoundingClientRect();
    return JSON.stringify({tl:tr.left, trr:tr.right, cy:tr.top+tr.height/2, tx:th.left+th.width/2})})()`));
  await sleep(400);
  const mouse = (type, x, y, extra = {}) => send('Input.dispatchMouseEvent', { type, x, y, button: 'left', clickCount: 1, ...extra });
  const measure = async () => JSON.parse(await ev(`(function(){
    var sl=document.querySelector('[data-slider]');
    var tr=sl.querySelector('.slider-track').getBoundingClientRect(), th=sl.querySelector('.slider-thumb').getBoundingClientRect();
    return JSON.stringify({v:sl.querySelector('input').value, lg:Math.round(th.left-tr.left), rg:Math.round(tr.right-th.right),
      inside: th.left>=tr.left-1 && th.right<=tr.right+1})})()`));
  const drag = async (toX, fromX, y) => {
    await mouse('mousePressed', fromX, y, { buttons: 1 });
    for (let i = 1; i <= 6; i++) { await mouse('mouseMoved', fromX + (toX - fromX) * i / 6, y, { buttons: 1 }); await sleep(60); }
    await mouse('mouseReleased', toX, y, { buttons: 0 });
    await sleep(900);
  };
  await drag(geo.tl + 1, geo.tx, geo.cy);
  const min = await measure();
  const g2 = JSON.parse(await ev(`(function(){
    var sl=document.querySelector('[data-slider]');
    var tr=sl.querySelector('.slider-track').getBoundingClientRect(), th=sl.querySelector('.slider-thumb').getBoundingClientRect();
    return JSON.stringify({trr:tr.right, cy:tr.top+tr.height/2, tx:th.left+th.width/2})})()`));
  await drag(g2.trr - 1, g2.tx, g2.cy);
  const max = await measure();
  // carousel: the arrows move the strip and it snaps to a slide edge
  const car = JSON.parse(await ev(`(async function(){var t=function(ms){return new Promise(function(r){setTimeout(r,ms)})};
    var c=document.querySelector('.carousel:not(.solo)'); if(!c) return JSON.stringify({none:true});
    c.scrollIntoView({block:'center',behavior:'instant'}); await t(300);
    var tr=c.querySelector('.carousel-track'); var x0=tr.scrollLeft;
    c.querySelector('[data-carousel-next]').click(); await t(1000);
    var x1=tr.scrollLeft;
    c.querySelector('[data-carousel-prev]').click(); await t(1000);
    var x2=tr.scrollLeft;
    var slides=[].slice.call(tr.querySelectorAll('.carousel-slide:not([data-clone])'));
    var trr=tr.getBoundingClientRect();
    var pad=parseFloat(getComputedStyle(tr).scrollPaddingLeft)||0;
    var snapped=slides.some(function(s){return Math.abs(s.getBoundingClientRect().left-(trr.left+pad))<6});
    return JSON.stringify({x0:Math.round(x0),x1:Math.round(x1),x2:Math.round(x2),moved:x1!==x0&&x2!==x1,snapped:snapped,pad:Math.round(pad)})})()`));
  // the other card: the contents (outline) card fits too
  const outline = JSON.parse(await ev(`(async function(){var t=function(ms){return new Promise(function(r){setTimeout(r,ms)})};
    var cbtn=document.querySelector('.dock-contents'); if(!cbtn) return JSON.stringify({none:true});
    cbtn.click(); await t(1300);
    var card=document.querySelector('.dock-card:not([hidden])'); if(!card) return JSON.stringify({none:true});
    var r=card.getBoundingClientRect();
    var fits=r.left>=-1&&r.top>=-1&&r.right<=innerWidth+2&&r.bottom<=innerHeight+2;
    cbtn.click(); await t(400);
    return JSON.stringify({fits:fits,rect:[Math.round(r.left),Math.round(r.top),Math.round(r.width),Math.round(r.height)],vp:[innerWidth,innerHeight]})})()`));
  console.log(JSON.stringify({ min, max, car, outline }));
  ws.close(); chrome.kill(); process.exit(0);
})().catch(e => { console.error('ERR', e && e.message); try { chrome.kill(); } catch (_) { } process.exit(1); });
