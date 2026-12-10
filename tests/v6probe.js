// v6probe - load the v6 page at one width and evaluate an expression.
// WIDTH=768 EXPR='document.title' node v6probe.js
const { spawn } = require('child_process');
const PORT = Number(process.env.PORT) || 10143;
const W = Number(process.env.WIDTH) || 1440;
const H = Number(process.env.HEIGHT) || 1000;
const EXPR = process.env.EXPR || 'document.title';
const chrome = spawn('google-chrome', ['--headless=new', '--disable-gpu', '--no-sandbox', '--disable-extensions', '--hide-scrollbars', '--remote-debugging-port=' + PORT, '--remote-allow-origins=*', '--user-data-dir=/tmp/v6p-' + Date.now(), '--window-size=' + W + ',1000', 'about:blank'], { stdio: 'ignore' });
const sleep = (ms) => new Promise(r => setTimeout(r, ms));
(async () => {
  // the VM can be loaded: wait for the debug port instead of assuming 8s
  let l = null;
  for (let i = 0; i < 24 && !l; i++) {
    try { l = await (await fetch('http://127.0.0.1:' + PORT + '/json/list')).json(); } catch (_) { await sleep(1500); }
  }
  if (!l) throw new Error('chrome did not start');
  const p = l.find(t => t.type === 'page');
  const ws = new WebSocket(p.webSocketDebuggerUrl); let id = 0; const pend = new Map();
  ws.onmessage = e => { const m = JSON.parse(e.data); if (m.id && pend.has(m.id)) { pend.get(m.id)(m); pend.delete(m.id); } };
  await new Promise((r, j) => { ws.onopen = r; ws.onerror = j; });
  const send = (m, pa = {}) => new Promise((r, j) => { const i = ++id; pend.set(i, x => x.error ? j(new Error(JSON.stringify(x.error))) : r(x.result)); ws.send(JSON.stringify({ id: i, method: m, params: pa })); setTimeout(() => { if (pend.has(i)) { pend.delete(i); j(new Error('t')); } }, 60000); });
  await send('Page.enable'); await send('Runtime.enable');
  const ev = async x => { const r = await send('Runtime.evaluate', { expression: x, returnByValue: true, awaitPromise: true }); if (r.exceptionDetails) return 'ERR ' + ((r.exceptionDetails.exception && r.exceptionDetails.exception.description) || ''); return r.result && r.result.value; };
  await send('Emulation.setDeviceMetricsOverride', { width: W, height: H, deviceScaleFactor: 1, mobile: W < 760 });
  await send('Page.navigate', { url: process.env.URL || 'https://lordreset.duckdns.org/test/v6/' });
  await sleep(3000);
  const out = await ev(`(async function(){ ${EXPR} })()`);
  console.log(typeof out === 'string' ? out : JSON.stringify(out, null, 2));
  ws.close(); chrome.kill(); process.exit(0);
})().catch(e => { console.error('ERR', e && e.message); try { chrome.kill(); } catch (_) { } process.exit(1); });
