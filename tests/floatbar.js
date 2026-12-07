const { spawn } = require('child_process');
const PORT = 12010;
const chrome = spawn('google-chrome', ['--headless=new', '--disable-gpu', '--no-sandbox', '--disable-extensions', '--hide-scrollbars', '--remote-debugging-port=' + PORT, '--remote-allow-origins=*', '--user-data-dir=/tmp/fb-' + Date.now(), '--window-size=1440,900', 'about:blank'], { stdio: 'ignore' });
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
  // synthetic pointer events on the bar / document (the same path the real
  // gesture takes; CDP mouse events do not carry a stable pointerId here)
  const mouse = async (type, x, y) => {
    const kind = type === 'down' ? 'pointerdown' : type === 'move' ? 'pointermove' : 'pointerup';
    await ev(`(function(){var n=document.querySelector('.dock');
      var e=new PointerEvent('${kind}',{bubbles:true,button:0,buttons:${kind === 'pointerup' ? 0 : 1},pointerId:9,isPrimary:true,pointerType:'mouse',clientX:${x},clientY:${y}});
      (${kind === 'pointerdown' ? 'n' : 'document'}).dispatchEvent(e)})()`);
  };
  await send('Emulation.setDeviceMetricsOverride', { width: 1440, height: 900, deviceScaleFactor: 1, mobile: false });
  await send('Page.navigate', { url: 'https://lordreset.duckdns.org/test/' });
  for (let i = 0; i < 150; i++) { if ((await ev("document.querySelectorAll('#app .section').length")) >= 7) break; await sleep(100); }
  await sleep(1100);

  const box = async () => JSON.parse(await ev(`(function(){var n=document.querySelector('.dock');var r=window.__dock.box();
    return JSON.stringify({x:Math.round(r.x),y:Math.round(r.y),w:Math.round(r.w),h:Math.round(r.h),
      v:n.classList.contains('is-vertical'),float:n.classList.contains('is-floating'),drag:n.classList.contains('is-dragging'),
      tier:n.classList.contains('is-bare')?'bare':n.classList.contains('is-condensed')?'condensed':'full',
      lift:getComputedStyle(n).getPropertyValue('--lift').trim(),
      edge:document.body.dataset.edge,side:document.body.dataset.lrdlSide||null,
      padB:getComputedStyle(document.body).paddingBottom})})()`));
  const centre = (b) => [b.x + b.w / 2, b.y + b.h / 2];

  const start = await box();
  P('the bar starts docked, horizontal, on an edge', start.float === false && start.v === false && !!start.edge, start);

  // ── pick it up ──────────────────────────────────────────────────
  const [cx, cy] = centre(start);
  await mouse('down', cx, cy); await sleep(60);
  for (let i = 1; i <= 6; i++) { await mouse('move', cx + i * 8, cy + i * 40); await sleep(30); }
  const held = await box();
  P('it lifts off the page and is in hand', held.float === true && held.drag === true, held);
  P('the pickup does not rescale the bar (icons stay where they will be)', parseFloat(held.lift) <= 1.001, { lift: held.lift });
  const [hx, hy] = centre(held);
  P('it follows the pointer, both axes', Math.abs(hx - (cx + 48)) < 14 && Math.abs(hy - (cy + 240)) < 14, { centre: [hx, hy], pointer: [cx + 48, cy + 240] });

  // ── drag into the left edge: the live bar resizes to the rail ───
  const tx = 40, ty = 450;
  for (let i = 1; i <= 10; i++) { await mouse('move', (cx + 48) + (tx - (cx + 48)) * i / 10, (cy + 240) + (ty - (cy + 240)) * i / 10); await sleep(35); }
  await sleep(700);
  const rail = await box();
  const [rx, ry] = centre(rail);
  P('over the left edge the bar becomes the vertical rail', rail.v === true && rail.edge === 'left', rail);
  P('the rail is the measured rail size, not the bar size', rail.w < start.w && rail.h > start.h, { bar: [start.w, start.h], rail: [rail.w, rail.h] });
  P('it still floats under the finger', Math.abs(rx - tx) < 40 && Math.abs(ry - ty) < 40, { centre: [rx, ry], pointer: [tx, ty] });
  P('the page is already laid out for the left edge', rail.side === 'left' && rail.edge === 'left');

  // ── drop ────────────────────────────────────────────────────────
  await mouse('up', tx, ty); await sleep(900);
  const landed = await box();
  P('dropping on the left commits the left edge', landed.edge === 'left' && landed.v === true && landed.float === false && landed.drag === false, landed);
  P('it snaps into its slot, not where the finger let go', Math.abs(landed.x - 14) <= 2 && Math.abs((landed.y + landed.h / 2) - 450) <= 3, { box: [landed.x, landed.y, landed.w, landed.h] });
  P('the bar you dropped is the bar that landed', landed.w === rail.w && Math.abs(landed.h - rail.h) <= 2, { inHand: [rail.w, rail.h], landed: [landed.w, landed.h] });

  // ── second shape flip: back to the bar ─────────────────────────
  const [lcx, lcy] = centre(landed);
  await mouse('down', lcx, lcy); await sleep(60);
  for (let i = 1; i <= 10; i++) { await mouse('move', lcx + (720 - lcx) * i / 10, lcy + (840 - lcy) * i / 10); await sleep(35); }
  await sleep(700);
  const barAgain = await box();
  P('dragging to the bottom edge resizes it back to the horizontal bar', barAgain.v === false && barAgain.edge === 'bottom', barAgain);
  P('and it has the docked bar size while still in hand', Math.abs(barAgain.w - start.w) <= 2 && Math.abs(barAgain.h - start.h) <= 2, { inHand: [barAgain.w, barAgain.h], docked: [start.w, start.h] });
  P('the page has already reserved the bottom band', parseFloat(barAgain.padB) > 20, barAgain);
  await mouse('up', 720, 840); await sleep(900);
  const done = await box();
  P('it lands on the bottom edge with the bar shape', done.edge === 'bottom' && done.v === false && done.w > done.h, done);
  P('the landed bar is the one that was in hand', done.w === barAgain.w && Math.abs(done.h - barAgain.h) <= 2 && done.tier === barAgain.tier, { inHand: [barAgain.w, barAgain.h, barAgain.tier], landed: [done.w, done.h, done.tier] });

  P('no page errors', (await ev("window.__err || 0")) === 0);
  console.log('FAILS', fails);
  ws.close(); chrome.kill(); process.exit(fails ? 1 : 0);
})().catch((e) => { console.error('ERR', e.message); try { chrome.kill(); } catch (_) {} process.exit(1); });
