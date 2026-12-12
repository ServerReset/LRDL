// v7test - the glass dock's own harness: it renders, reads the page, pops its
// panels, and can be carried to any edge.
const { spawn } = require('child_process');
const PORT = Number(process.env.PORT) || 10146;
const URL = process.env.URL || 'https://lordreset.duckdns.org/test/v7/';
const chrome = spawn('google-chrome', ['--headless=new', '--disable-gpu', '--no-sandbox', '--disable-extensions', '--hide-scrollbars', '--remote-debugging-port=' + PORT, '--remote-allow-origins=*', '--user-data-dir=/tmp/v7t-' + Date.now(), '--window-size=1440,1000', 'about:blank'], { stdio: 'ignore' });
const sleep = (ms) => new Promise(r => setTimeout(r, ms));
let fails = 0; const P = (n, ok, x) => { console.log((ok ? 'PASS' : 'FAIL') + ' ' + n + (x !== undefined ? '  ' + JSON.stringify(x) : '')); if (!ok) fails++; };
(async () => {
  let l = null;
  for (let i = 0; i < 24 && !l; i++) {
    try { l = await (await fetch('http://127.0.0.1:' + PORT + '/json/list')).json(); } catch (_) { await sleep(1500); }
  }
  if (!l) throw new Error('chrome did not start');
  const p = l.find(t => t.type === 'page');
  const ws = new WebSocket(p.webSocketDebuggerUrl); let id = 0; const pend = new Map(); const errs = [];
  ws.onmessage = e => { const m = JSON.parse(e.data); if (m.id && pend.has(m.id)) { pend.get(m.id)(m); pend.delete(m.id); }
    if (m.method === 'Runtime.exceptionThrown') errs.push(((m.params.exceptionDetails.exception && m.params.exceptionDetails.exception.description) || m.params.exceptionDetails.text || '').slice(0, 200)); };
  await new Promise((r, j) => { ws.onopen = r; ws.onerror = j; });
  const send = (m, pa = {}) => new Promise((r, j) => { const i = ++id; pend.set(i, x => x.error ? j(new Error(JSON.stringify(x.error))) : r(x.result)); ws.send(JSON.stringify({ id: i, method: m, params: pa })); setTimeout(() => { if (pend.has(i)) { pend.delete(i); j(new Error('t')); } }, 60000); });
  await send('Page.enable'); await send('Runtime.enable');
  const ev = async x => { const r = await send('Runtime.evaluate', { expression: x, returnByValue: true, awaitPromise: true }); if (r.exceptionDetails) return 'ERR ' + ((r.exceptionDetails.exception && r.exceptionDetails.exception.description) || ''); return r.result && r.result.value; };
  const size = async (w, h) => { await send('Emulation.setDeviceMetricsOverride', { width: w, height: h, deviceScaleFactor: 1, mobile: w < 760 }); await sleep(600); };
  await size(1440, 1000);
  await send('Page.navigate', { url: URL });
  await sleep(3500);

  const st = JSON.parse(await ev(`(function(){
    var d=document.querySelector('.dock');
    var r=d?d.getBoundingClientRect():null;
    return JSON.stringify({dock:!!d, edge:d?d.dataset.edge:null,
      brand:d?d.querySelector('.dock-brand .dock-label').textContent.trim():null,
      btns:d?d.querySelectorAll('.dock-btn').length:null,
      fits:r?r.left>=-1&&r.top>=-1&&r.right<=innerWidth+2&&r.bottom<=innerHeight+2:null})})()`));
  P('the dock renders', st.dock === true && st.brand === 'LRDL' && st.btns === 2 && st.edge === 'bottom', st);
  P('the dock fits the screen', st.fits === true, st.fits);

  const idx = JSON.parse(await ev(`(function(){
    var links=[].map.call(document.querySelectorAll('[data-panel="index"] a[data-for]'),function(a){return a.getAttribute('data-for')});
    var want=[].map.call(document.querySelectorAll('main section[id]'),function(s){return s.id});
    var labels=[].map.call(document.querySelectorAll('[data-panel="index"] a[data-for]'),function(a){return a.textContent.trim()});
    return JSON.stringify({links:links, want:want, labels:labels})})()`));
  P('the index is built from the page, in order', idx.links.join() === idx.want.join() && idx.links.length >= 5, { links: idx.links, want: idx.want });
  P('the index uses the sections own titles', idx.labels[0] === 'Glass' && idx.labels[1] === 'The index', idx.labels);

  const openClose = JSON.parse(await ev(`(async function(){var w=function(ms){return new Promise(function(r){setTimeout(r,ms)})};
    var b=document.querySelector('[data-open="index"]'); var p=document.querySelector('[data-panel="index"]');
    b.click(); await w(30);
    var morphing=p.getAnimations().length>0;
    var clipMorph=p.getAnimations().some(function(a){var k=a.effect.getKeyframes();return k[0].clipPath && k[0].clipPath.indexOf('inset')===0});
    var earlyContent=(p.querySelector('.dock-index a')||{getAnimations:function(){return []}}).getAnimations().length>0;
    await w(120);
    var blankEarly=getComputedStyle(p.querySelector('.dock-index')).opacity;
    var stepped=false;
    for(var t=0;t<20&&!stepped;t++){ await w(60); var k=p.querySelector('.dock-index a'); if(k&&k.getAnimations().length) stepped=true; }
    await w(120);
    var shownLate=getComputedStyle(p.querySelector('.dock-index')).opacity;
    var opened=!p.hidden && b.getAttribute('aria-expanded')==='true';
    var lifted=document.querySelector('.dock').hasAttribute('data-lifted');
    var focused=p.contains(document.activeElement);
    document.body.click();
    var closed=false;
    for(var t2=0;t2<30&&!closed;t2++){ await w(60); if(p.hidden) closed=true; }
    b.click(); await w(120);
    document.dispatchEvent(new KeyboardEvent('keydown',{key:'Escape',bubbles:true}));
    var esc=false;
    for(var t3=0;t3<30&&!esc;t3++){ await w(60); if(p.hidden) esc=true; }
    return JSON.stringify({morphing:morphing, clipMorph:clipMorph, lifted:lifted, unlifted:!document.querySelector('.dock').hasAttribute('data-lifted'), earlyContent:earlyContent, blankEarly:blankEarly, shownLate:shownLate, stepped:stepped, opened:opened, focused:focused, closed:closed, esc:esc, back:document.activeElement===b})})()`));
  P('the index pops out, focuses, and closes', openClose.morphing === true && openClose.clipMorph === true && openClose.lifted === true && openClose.unlifted === true && openClose.opened === true && openClose.focused === true && openClose.closed === true && openClose.esc === true && openClose.back === true, openClose);
  P('the content steps in after the box fills', openClose.earlyContent === false && openClose.blankEarly === '0' && parseFloat(openClose.shownLate) > 0 && openClose.stepped === true, { earlyContent: openClose.earlyContent, blankEarly: openClose.blankEarly, shownLate: openClose.shownLate, stepped: openClose.stepped });

  const settings = JSON.parse(await ev(`(async function(){var w=function(ms){return new Promise(function(r){setTimeout(r,ms)})};
    var b=document.querySelector('[data-open="settings"]'); var p=document.querySelector('[data-panel="settings"]');
    b.click(); await w(150);
    var opened=!p.hidden;
    p.querySelector('[data-theme-choice="dark"]').click(); await w(80);
    var theme=document.documentElement.dataset.theme;
    p.querySelector('[data-theme-choice="auto"]').click(); await w(80);
    p.querySelector('[data-edge-choice="top"]').click(); await w(80);
    var edge=document.querySelector('.dock').dataset.edge;
    p.querySelector('[data-edge-choice="bottom"]').click(); await w(80);
    var back=document.querySelector('.dock').dataset.edge;
    p.querySelector('[data-palette-choice="forest"]').click(); await w(80);
    var pal=document.documentElement.dataset.palette;
    p.querySelector('[data-palette-choice="default"]').click(); await w(80);
    b.click(); await w(100);
    return JSON.stringify({opened:opened, theme:theme, edge:edge, back:back, pal:pal})})()`));
  P('the settings pop out and act', settings.opened === true && settings.theme === 'dark' && settings.edge === 'top' && settings.back === 'bottom' && settings.pal === 'forest', settings);

  const place = JSON.parse(await ev(`(async function(){var w=function(ms){return new Promise(function(r){setTimeout(r,ms)})};
    var b=document.querySelector('[data-open="index"]'); b.click(); await w(800);
    var d=document.querySelector('.dock').getBoundingClientRect();
    var p=document.querySelector('[data-panel="index"]').getBoundingClientRect();
    var floats=p.left>4 && p.right<innerWidth-4 && p.top>4 && p.bottom<=d.top+1 && p.width>=600;
    document.querySelector('[data-panel="index"]').hidden=true; b.setAttribute('aria-expanded','false');
    return JSON.stringify({floats:floats, rect:[Math.round(p.left),Math.round(p.top),Math.round(p.width),Math.round(p.height)], dockTop:Math.round(d.top)})})()`));
  P('the card floats above the dock, inside the screen', place.floats === true, place);

  const drag = JSON.parse(await ev(`(async function(){var w=function(ms){return new Promise(function(r){setTimeout(r,ms)})};
    var dock=document.querySelector('.dock'); var grip=dock.querySelector('[data-grip]');
    var r=grip.getBoundingClientRect();
    var fire=function(t,x,y){grip.dispatchEvent(new PointerEvent(t,{bubbles:true,cancelable:true,clientX:x,clientY:y,pointerId:5}))};
    fire('pointerdown', r.left+4, r.top+4); await w(60);
    var carrying=dock.classList.contains('is-dragging');
    fire('pointermove', 15, 400); await w(80);
    var preview=dock.dataset.edge;
    fire('pointermove', 20, 420); await w(40);
    fire('pointermove', 25, 440); await w(40);
    var stable=dock.dataset.edge;
    var anims=dock.getAnimations().length;
    fire('pointerup', 15, 400); await w(350);
    var edge=dock.dataset.edge;
    grip.dispatchEvent(new KeyboardEvent('keydown',{key:'ArrowDown',bubbles:true,cancelable:true}));
    await w(320);
    var back=dock.dataset.edge;
    grip.dispatchEvent(new KeyboardEvent('keydown',{key:'ArrowLeft',bubbles:true,cancelable:true}));
    await w(50);
    var railLabel=getComputedStyle(dock.querySelector('.dock-btn .dock-label')).display;
    var railIcon=getComputedStyle(dock.querySelector('.dock-btn .dock-ico')).display;
    var flipAnim=dock.getAnimations().length>0;
    grip.dispatchEvent(new KeyboardEvent('keydown',{key:'ArrowDown',bubbles:true,cancelable:true}));
    await w(320);
    var flatLabel=getComputedStyle(dock.querySelector('.dock-btn .dock-label')).display;
    return JSON.stringify({carrying:carrying, preview:preview, stable:stable, anims:anims, edge:edge, back:back, railLabel:railLabel, railIcon:railIcon, flipAnim:flipAnim, flatLabel:flatLabel})})()`));
  P('the dock is carried, pre-morphs, and snaps to an edge', drag.carrying === true && drag.preview === 'left' && drag.edge === 'left' && drag.back === 'bottom', { carrying: drag.carrying, preview: drag.preview, edge: drag.edge, back: drag.back });
  P('the pre-morph does not retrigger itself', drag.stable === 'left' && drag.anims <= 1, { stable: drag.stable, anims: drag.anims });
  P('a rail shows symbols and the shape change animates', drag.railLabel === 'none' && drag.railIcon !== 'none' && drag.flipAnim === true && drag.flatLabel !== 'none', { railLabel: drag.railLabel, railIcon: drag.railIcon, flipAnim: drag.flipAnim, flatLabel: drag.flatLabel });

  await size(320, 700);
  const phone = JSON.parse(await ev(`(async function(){var w=function(ms){return new Promise(function(r){setTimeout(r,ms)})};
    var d=document.querySelector('.dock'); var r=d.getBoundingClientRect();
    var kids=[].every.call(d.children,function(c){var k=c.getBoundingClientRect();return k.width===0||(k.left>=-1&&k.right<=innerWidth+2)});
    var label=d.querySelector('.dock-brand .dock-label');
    var old=label.textContent;
    label.textContent='A very long brand name that cannot possibly fit';
    window.dispatchEvent(new Event('resize')); await w(120);
    var compact=d.hasAttribute('data-compact');
    var icons=getComputedStyle(d.querySelector('.dock-btn .dock-ico')).display;
    label.textContent=old;
    window.dispatchEvent(new Event('resize')); await w(120);
    return JSON.stringify({fits:r.left>=-1&&r.right<=innerWidth+2&&r.bottom<=innerHeight+2, kids:kids, compact:compact, icons:icons, back:!d.hasAttribute('data-compact')})})()`));
  P('the dock fits a phone', phone.fits === true && phone.kids === true, phone);
  P('horizontally it uses symbols only when it cannot fit', phone.compact === true && phone.icons !== 'none' && phone.back === true, { compact: phone.compact, icons: phone.icons, back: phone.back });

  P('no page errors', errs.length === 0, errs);
  console.log('FAILS', fails);
  ws.close(); chrome.kill(); process.exit(fails ? 1 : 0);
})().catch(e => { console.error('ERR', e && e.message); try { chrome.kill(); } catch (_) { } process.exit(1); });
