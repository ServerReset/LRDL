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
  const mouse = async (type, x, y, buttons = 1) => {
    const kind = type === 'mousePressed' ? 'pointerdown' : type === 'mouseMoved' ? 'pointermove' : 'pointerup';
    await ev(`(function(){var n=document.querySelector('.dock');
      var e=new PointerEvent('${kind}',{bubbles:true,button:0,buttons:${kind === 'pointerup' ? 0 : 1},pointerId:9,isPrimary:true,pointerType:'mouse',clientX:${x},clientY:${y}});
      (${kind === 'pointerdown' ? 'n' : 'document'}).dispatchEvent(e)})()`);
  };
  await send('Emulation.setDeviceMetricsOverride', { width: 1440, height: 900, deviceScaleFactor: 1, mobile: false });
  await send('Page.navigate', { url: 'https://lordreset.duckdns.org/test/' });
  for (let i = 0; i < 150; i++) { if ((await ev("document.querySelectorAll('#app .section').length")) >= 7) break; await sleep(100); }
  await sleep(1100);

  // the logical box (pos) — the painted rect is scaled by the pickup bounce
  const box = async () => JSON.parse(await ev(`(function(){var n=document.querySelector('.dock');var r=window.__dock.box();
    return JSON.stringify({x:Math.round(r.x),y:Math.round(r.y),w:Math.round(r.w),h:Math.round(r.h),
      v:n.classList.contains('is-vertical'),float:n.classList.contains('is-floating'),drag:n.classList.contains('is-dragging'),
      edge:document.body.dataset.edge})})()`));

  const start = await box();
  P('the bar starts docked, horizontal, on an edge', start.float === false && start.v === false && !!start.edge, start);

  // ── pick it up ──────────────────────────────────────────────────
  const cx = start.x + Math.round(start.w / 2), cy = start.y + Math.round(start.h / 2);
  await mouse('mousePressed', cx, cy, 1); await sleep(60);
  for (let i = 1; i <= 6; i++) { await mouse('mouseMoved', cx + i * 10, cy - i * 24, 1); await sleep(30); }
  const held = await box();
  P('it floats and follows the pointer', held.float === true && held.drag === true, held);
  P('it shows the real shape of the edge it would drop on', held.v === (held.edge === 'left' || held.edge === 'right'), held);
  const movedAway = Math.abs(held.x - start.x) > 20 || Math.abs(held.y - start.y) > 20;
  P('the bar stays at the edge it would drop on while you choose', Math.abs(held.x - start.x) <= 2 && Math.abs(held.y - start.y) <= 2, { from: [start.x, start.y], to: [held.x, held.y] });

  // ── drag into the left edge: the shape flips to the rail ────────
  const tx = 30, ty = 450;
  for (let i = 1; i <= 10; i++) { await mouse('mouseMoved', 325 + (tx - 325) * i / 10, 6 + (ty - 6) * i / 10, 1); await sleep(35); }
  await sleep(400);
  const rail = await box();
  P('over the left edge the bar becomes the vertical rail', rail.v === true, rail);
  P('the rail sits in the left slot, not under the pointer', Math.abs(rail.x - 14) <= 4 && Math.abs((rail.y + rail.h / 2) - 450) < 100, { rail: [rail.x, rail.y, rail.w, rail.h], pointer: [tx, ty] });
  P('the rail is the measured rail size, not the bar size', rail.w < start.w && rail.h > start.h, { bar: [start.w, start.h], rail: [rail.w, rail.h] });
  P('the page is already laid out for the left edge', (await ev("document.body.dataset.edge")) === 'left' && (await ev("document.body.dataset.lrdlSide")) === 'left');

  // ── drop ────────────────────────────────────────────────────────
  await mouse('mouseReleased', tx, ty, 0);
  await sleep(900);
  const landed = await box();
  const strip = await ev("document.body.dataset.edge");
  P('dropping on the left commits the left edge', strip === 'left' && landed.v === true && landed.float === false && landed.drag === false, { edge: strip, ...landed });
  P('it lands in its slot, not where the finger let go', Math.abs(landed.x - 14) <= 2 && Math.abs((landed.y + landed.h / 2) - 450) <= 3, { box: [landed.x, landed.y, landed.w, landed.h] });
  P('the landed size is the rail plan size', landed.w === rail.w && Math.abs(landed.h - rail.h) <= 40, { railSize: [rail.w, rail.h], landed: [landed.w, landed.h] });

  // ── second shape flip: back to the bar ─────────────────────────
  const rcx = landed.x + Math.round(landed.w / 2), rcy = landed.y + Math.round(landed.h / 2);
  await mouse('mousePressed', rcx, rcy, 1); await sleep(60);
  for (let i = 1; i <= 6; i++) { await mouse('mouseMoved', rcx + i * 60, rcy + i * 10, 1); await sleep(30); }
  for (let i = 1; i <= 8; i++) { await mouse('mouseMoved', 700 + i * 20, 860 - i * 4, 1); await sleep(35); }
  await sleep(350);
  const barAgain = await box();
  P('dragging to the bottom edge flips it back to the horizontal bar', barAgain.v === false, barAgain);
  await mouse('mouseReleased', 700 + 8 * 20, 860 - 8 * 4, 0);
  await sleep(900);
  const done = await box();
  P('it lands on the bottom edge with the bar shape', (await ev("document.body.dataset.edge")) === 'bottom' && done.v === false && done.w > done.h, done);
  P('no page errors', (await ev("window.__err || 0")) === 0);
  console.log('FAILS', fails);
  ws.close(); chrome.kill(); process.exit(fails ? 1 : 0);
})().catch((e) => { console.error('ERR', e.message); try { chrome.kill(); } catch (_) {} process.exit(1); });
