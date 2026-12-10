// v6shot - screenshot sections of a page at one width, for a human look.
// WIDTH=1440 URL=https://lordreset.duckdns.org/ NAME=home SHOTS="#top,#work,#arcade" node v6shot.js
const { spawn } = require('child_process'); const fs = require('fs');
const PORT = Number(process.env.PORT) || 10145;
const W = Number(process.env.WIDTH) || 1440;
const URL = process.env.URL || 'https://lordreset.duckdns.org/test/v6/';
const NAME = process.env.NAME || 'page';
const SHOTS = (process.env.SHOTS || '#top').split(',').map((s) => s.trim()).filter(Boolean);
const OUT = process.env.OUT || '/home/admins/shots';
fs.mkdirSync(OUT, { recursive: true });
const chrome = spawn('google-chrome', ['--headless=new', '--disable-gpu', '--no-sandbox', '--disable-extensions', '--hide-scrollbars', '--remote-debugging-port=' + PORT, '--remote-allow-origins=*', '--user-data-dir=/tmp/v6s-' + Date.now(), '--window-size=' + W + ',1000', 'about:blank'], { stdio: 'ignore' });
const sleep = (ms) => new Promise(r => setTimeout(r, ms));
(async () => {
  let l = null;
  for (let i = 0; i < 24 && !l; i++) { try { l = await (await fetch('http://127.0.0.1:' + PORT + '/json/list')).json(); } catch (_) { await sleep(1500); } }
  if (!l) throw new Error('chrome did not start');
  const p = l.find(t => t.type === 'page');
  const ws = new WebSocket(p.webSocketDebuggerUrl); let id = 0; const pend = new Map();
  ws.onmessage = e => { const m = JSON.parse(e.data); if (m.id && pend.has(m.id)) { pend.get(m.id)(m); pend.delete(m.id); } };
  await new Promise((r, j) => { ws.onopen = r; ws.onerror = j; });
  const send = (m, pa = {}) => new Promise((r, j) => { const i = ++id; pend.set(i, x => x.error ? j(new Error(JSON.stringify(x.error))) : r(x.result)); ws.send(JSON.stringify({ id: i, method: m, params: pa })); setTimeout(() => { if (pend.has(i)) { pend.delete(i); j(new Error('t')); } }, 60000); });
  await send('Page.enable'); await send('Runtime.enable');
  await send('Emulation.setDeviceMetricsOverride', { width: W, height: 1000, deviceScaleFactor: 1, mobile: W < 760 });
  await send('Page.navigate', { url: URL });
  await sleep(3500);
  const ev = async x => { const r = await send('Runtime.evaluate', { expression: x, returnByValue: true, awaitPromise: true }); return r.result && r.result.value; };
  await ev('document.getAnimations && document.getAnimations().forEach(function(a){ try { a.finish() } catch (_) {} }); true');
  if (process.env.PRE) { await ev(process.env.PRE); await sleep(500); }
  for (let i = 0; i < SHOTS.length; i++) {
    const sel = SHOTS[i];
    await ev(`(function(){var e=document.querySelector(${JSON.stringify(sel)}); if(e) e.scrollIntoView({block:'start'}); return true})()`);
    await sleep(700);
    const shot = await send('Page.captureScreenshot', { format: 'png' });
    const file = `${OUT}/${NAME}-${W}-${String(i).padStart(2, '0')}.png`;
    fs.writeFileSync(file, Buffer.from(shot.data, 'base64'));
    console.log(file, sel);
  }
  ws.close(); chrome.kill(); process.exit(0);
})().catch(e => { console.error('ERR', e && e.message); try { chrome.kill(); } catch (_) { } process.exit(1); });
