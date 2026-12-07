const { spawn } = require('child_process');
const PORT = 12015;
const chrome = spawn('google-chrome', ['--headless=new', '--disable-gpu', '--no-sandbox', '--disable-extensions', '--hide-scrollbars', '--remote-debugging-port=' + PORT, '--remote-allow-origins=*', '--user-data-dir=/tmp/dgl-' + Date.now(), '--window-size=1440,900', 'about:blank'], { stdio: 'ignore' });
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
  const mouse = async (type, x, y) => {
    const kind = type === 'down' ? 'pointerdown' : type === 'move' ? 'pointermove' : 'pointerup';
    await ev(`(function(){var n=document.querySelector('.dock');
      var e=new PointerEvent('${kind}',{bubbles:true,button:0,buttons:${kind === 'pointerup' ? 0 : 1},pointerId:11,isPrimary:true,pointerType:'mouse',clientX:${x},clientY:${y}});
      (${kind === 'pointerdown' ? 'n' : 'document'}).dispatchEvent(e)})()`);
  };
  await send('Emulation.setDeviceMetricsOverride', { width: 1440, height: 900, deviceScaleFactor: 1, mobile: false });
  await send('Page.navigate', { url: 'https://lordreset.duckdns.org/test/' });
  for (let i = 0; i < 150; i++) { if ((await ev("document.querySelectorAll('#app .section').length")) >= 7) break; await sleep(100); }
  await sleep(1000);
  await ev("window.__dock.place('right')"); await sleep(1200);
  await ev("document.documentElement.style.scrollBehavior='auto';(function(){var s=document.getElementById('work');window.scrollTo(0,s.getBoundingClientRect().top+scrollY-120)})()"); await sleep(700);

  const read = async () => JSON.parse(await ev(`(function(){
    var d=document.querySelector('.dock'),n=d.getBoundingClientRect(),b=document.body;
    var wrap=document.querySelector('#work .wrap').getBoundingClientRect();
    var s=document.querySelector('#work .sticker'),sr=s.getBoundingClientRect();
    var cs=getComputedStyle(d);
    return JSON.stringify({
      edge:b.dataset.edge||null,side:b.dataset.lrdlSide||null,float:d.classList.contains('is-floating'),drag:d.classList.contains('is-dragging'),
      vert:d.classList.contains('is-vertical'),w:Math.round(n.width),h:Math.round(n.height),
      box:window.__dock.box(),tier:d.classList.contains('is-bare')?'bare':d.classList.contains('is-condensed')?'condensed':'full',
      wrap:Math.round(wrap.width),sticker:Math.round(sr.left),lane:Math.round(s.__insetX||0),
      barH:getComputedStyle(b).getPropertyValue('--bar-h'),
      padTop:getComputedStyle(b).paddingTop,padBottom:getComputedStyle(b).paddingBottom,
      bg:cs.backgroundColor,zone:!document.querySelector('.dock-zone').hidden,
      scroll:Math.round(scrollY)});})()`));

  const baseline = await read();
  P('starting on the right, the rail is vertical', baseline.edge === 'right' && baseline.vert && baseline.side === 'right', baseline);
  const cx = baseline.box.x + Math.round(baseline.box.w / 2), cy = baseline.box.y + Math.round(baseline.box.h / 2);
  await mouse('down', cx, cy); await sleep(40);
  await mouse('move', cx - 18, cy - 12); await sleep(160);
  const picked = await read();
  P('picking it up lifts it off the page', picked.float === true && picked.drag === true, picked);
  P('the bar stays glass while in your hand', /\/ 0\.\d+\)$/.test(picked.bg) || /rgba\([^)]*,\s*0\.\d+\)$/.test(picked.bg), { bg: picked.bg });
  P('no ghost frame is shown', picked.zone === false, picked);
  P('the page keeps the edge layout it came from', picked.edge === 'right' && picked.side === 'right' && Math.abs(picked.sticker - baseline.sticker) <= 2, { picked, baseline });

  // drag to the left edge: the real left layout should already be on the page
  const tx = 30, ty = 430;
  await mouse('move', tx, ty);
  await sleep(700);
  const atLeft = await read();
  P('over the left edge the bar is the real left rail', atLeft.vert && atLeft.edge === 'left' && atLeft.side === 'left', atLeft);
  // the desktop content column sits beside the rail, so the page moves by widening its column (and hugging the head) rather than shifting every card
  P('the page has already laid itself out for the left rail', atLeft.wrap > baseline.wrap + 40 && atLeft.sticker > 70, { wrap: atLeft.wrap, baseWrap: baseline.wrap, sticker: atLeft.sticker });
  const lc = [atLeft.box.x + atLeft.box.w / 2, atLeft.box.y + atLeft.box.h / 2];
  P('the bar floats under the pointer, both axes', atLeft.drag && Math.abs(lc[0] - tx) < 40 && Math.abs(lc[1] - ty) < 40, { centre: lc, pointer: [tx, ty] });

  await mouse('up', tx, ty); await sleep(900);
  const droppedLeft = await read();
  P('dropping on the left only moves the bar', Math.abs(droppedLeft.sticker - atLeft.sticker) <= 6 && Math.abs(droppedLeft.wrap - atLeft.wrap) <= 1 && Math.abs(droppedLeft.lane - atLeft.lane) <= 2, { atLeft, droppedLeft });
  P('and the bar lands in its left slot', droppedLeft.edge === 'left' && droppedLeft.vert && !droppedLeft.float && droppedLeft.box.x <= 16, droppedLeft);

  // drag to the bottom: the page band must already be reserved, and the live
  // bar must resize through intermediate shapes (not cut to the new one)
  const b = droppedLeft.box;
  await mouse('down', b.x + Math.round(b.w / 2), b.y + Math.round(b.h / 2)); await sleep(60);
  await ev("window.__morphLog=[];(function(){var t0=performance.now();function f(){var n=document.querySelector('.dock');var r=n.getBoundingClientRect();var b=n.querySelector('.dock-bar');window.__morphLog.push([Math.round(r.width),Math.round(r.height),!!document.querySelector('.dock-ghost'),b?(b.style.opacity||'1'):'1',!!document.querySelector('.dock.morph-shell')]);if(performance.now()-t0<1800)requestAnimationFrame(f);}requestAnimationFrame(f);})()");
  for (let i = 1; i <= 8; i++) { await mouse('move', 200 + i * 65, 300 + i * 65); await sleep(45); }
  await sleep(700);
  const morph = JSON.parse(await ev("JSON.stringify({log:window.__morphLog})")).log;
  const atBottom = await read();
  P('over the bottom the bar is the real horizontal bar', !atBottom.vert && atBottom.edge === 'bottom', atBottom);
  const ws2 = morph.map((x) => x[0]), hs = morph.map((x) => x[1]);
  const ghosts = morph.filter((x) => x[2]).length;
  const ops = [...new Set(morph.map((x) => x[3]))];
  P('the live bar travels through intermediate widths', Math.max(...ws2) - Math.min(...ws2) > 200 && new Set(ws2).size >= 4, { widths: [...new Set(ws2)].slice(0, 12) });
  P('and through intermediate heights: the aspect actually resizes', Math.max(...hs) - Math.min(...hs) > 100 && new Set(hs).size >= 4, { heights: [...new Set(hs)].slice(0, 12) });
  const shells = morph.filter((x) => x[4]).length;
  P('there is only one bar: no preview shell', shells === 0, { frames: shells });
  P('the resize is the real bar, with no crossfade ghost', ghosts === 0, { frames: ghosts });
  P('the content is never faded', ops.every((o) => o === '1'), { ops: ops.slice(0, 5) });
  P('the page has already reserved the bottom band', parseFloat(atBottom.barH) > 20 && parseFloat(atBottom.padBottom) > 20, atBottom);
  P('the bar in hand is already the docked size and tier', Math.abs(atBottom.box.w - atBottom.w / 1.045) <= 3 && atBottom.tier === 'full', { box: atBottom.box, rectW: atBottom.w, tier: atBottom.tier });
  await mouse('up', 920, 740); await sleep(900);
  const droppedBottom = await read();
  P('dropping bottom does not reflow the page', Math.abs(droppedBottom.sticker - atBottom.sticker) <= 2 && Math.abs(parseFloat(droppedBottom.padBottom) - parseFloat(atBottom.padBottom)) <= 2, { atBottom, droppedBottom });
  P('and the bar lands on the bottom edge', droppedBottom.edge === 'bottom' && !droppedBottom.vert && !droppedBottom.float, droppedBottom);
  P('the landing keeps the exact size the hand showed', droppedBottom.box.w === atBottom.box.w && Math.abs(droppedBottom.box.h - atBottom.box.h) <= 2, { inHand: atBottom.box, landed: droppedBottom.box });

  console.log('FAILS', fails);
  ws.close(); chrome.kill(); process.exit(fails ? 1 : 0);
})().catch((e) => { console.error('ERR', e.message); try { chrome.kill(); } catch (_) {} process.exit(1); });
