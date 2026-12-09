// Edge-case audit: push unbreakable content into every component in the
// catalog and see which ones overflow their card.
const { spawn } = require('child_process');
const PORT = Number(process.env.PORT) || 10128;
const W = Number(process.env.W) || 390;
const chrome = spawn('google-chrome', ['--headless=new', '--disable-gpu', '--no-sandbox', '--disable-extensions', '--hide-scrollbars', '--remote-debugging-port=' + PORT, '--remote-allow-origins=*', '--user-data-dir=/tmp/v5e-' + Date.now(), `--window-size=${W},1000`, 'about:blank'], { stdio: 'ignore' });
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
  const ev = async x => { const r = await send('Runtime.evaluate', { expression: x, returnByValue: true, awaitPromise: true }); if (r.exceptionDetails) return 'ERR ' + ((r.exceptionDetails.exception && r.exceptionDetails.exception.description) || '') ; return r.result && r.result.value; };
  await send('Emulation.setDeviceMetricsOverride', { width: W, height: 1000, deviceScaleFactor: 1, mobile: W < 760 });
  await send('Page.navigate', { url: 'https://lordreset.duckdns.org/test/v5/all/' });
  await sleep(5500);
  const out = await ev(`(function(){
    var sig=function(el){var c=(el.className&&typeof el.className==='string')?el.className.split(/\\s+/).slice(0,2).join('.'):'';return el.tagName.toLowerCase()+(c?'.'+c:'')};
    var word="W".repeat(48);
    var bad={};
    document.querySelectorAll(".v5-entry").forEach(function(entry){
      var demo=entry.querySelector(".v5-entry-demo");
      var root=demo&&demo.firstElementChild;
      if(!root) return;
      var br=entry.getBoundingClientRect();
      var probe=document.createElement("span");
      probe.style.cssText="display:block;max-width:none";
      probe.textContent=word;
      root.appendChild(probe);
      var over=root.scrollWidth - root.clientWidth;
      var vr=probe.getBoundingClientRect();
      var code=(entry.querySelector(".v5-entry-code")||{}).textContent||"";
      if(over>2) { var k=sig(root); (bad[k]=bad[k]||{n:0,line:code.trim().slice(0,50),over:0}); bad[k].n++; bad[k].over=Math.max(bad[k].over,Math.round(over)); }
      probe.remove();
    });
    var rows=Object.keys(bad).sort(function(a,b){return bad[b].over-bad[a].over}).slice(0,12).map(function(k){return k+" over "+bad[k].over+"px x"+bad[k].n+"  "+bad[k].line});
    return JSON.stringify({vw:document.documentElement.clientWidth,rows:rows},null,1)})()`);
  console.log(out);
  ws.close(); chrome.kill(); process.exit(0);
})().catch(e => { console.error('ERR', e && e.message); try { chrome.kill(); } catch (_) { } process.exit(1); });
