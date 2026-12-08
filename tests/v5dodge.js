// Dodge audit: with the bar as a left rail, which visible text/boxes still
// sit under it? Lists offenders by signature + text snippet.
const { spawn } = require('child_process');
const PORT = 10127;
const W = Number(process.env.W) || 390;
const PATH = process.env.PATHNAME || '/test/v5/';
const chrome = spawn('google-chrome', ['--headless=new', '--disable-gpu', '--no-sandbox', '--disable-extensions', '--hide-scrollbars', '--remote-debugging-port=' + PORT, '--remote-allow-origins=*', '--user-data-dir=/tmp/v5g-' + Date.now(), `--window-size=${W},900`, 'about:blank'], { stdio: 'ignore' });
const sleep = (ms) => new Promise(r => setTimeout(r, ms));
(async () => {
  await sleep(4500);
  const l = await (await fetch('http://127.0.0.1:' + PORT + '/json/list')).json();
  const p = l.find(t => t.type === 'page');
  const ws = new WebSocket(p.webSocketDebuggerUrl); let id = 0; const pend = new Map();
  ws.onmessage = e => { const m = JSON.parse(e.data); if (m.id && pend.has(m.id)) { pend.get(m.id)(m); pend.delete(m.id); } };
  await new Promise((r, j) => { ws.onopen = r; ws.onerror = j; });
  const send = (m, pa = {}) => new Promise((r, j) => { const i = ++id; pend.set(i, x => x.error ? j(new Error(JSON.stringify(x.error))) : r(x.result)); ws.send(JSON.stringify({ id: i, method: m, params: pa })); setTimeout(() => { if (pend.has(i)) { pend.delete(i); j(new Error('t')); } }, 60000); });
  await send('Page.enable'); await send('Runtime.enable');
  const ev = async x => { const r = await send('Runtime.evaluate', { expression: x, returnByValue: true, awaitPromise: true }); if (r.exceptionDetails) return 'ERR ' + ((r.exceptionDetails.exception && r.exceptionDetails.exception.description) || r.exceptionDetails.text || ''); return r.result && r.result.value; };
  await send('Emulation.setDeviceMetricsOverride', { width: W, height: 900, deviceScaleFactor: 1, mobile: W < 760 });
  await send('Page.navigate', { url: 'https://lordreset.duckdns.org' + PATH });
  await sleep(5500);
  await ev("window.__dock.place('left')"); await sleep(1400);
  const out = await ev(`(async function(){
    var w=function(ms){return new Promise(function(r){setTimeout(r,ms)})};
    var rail=document.querySelector('.dock').getBoundingClientRect();
    var sig=function(el){var c=(el.className&&typeof el.className==='string')?el.className.split(/\\s+/).filter(Boolean).slice(0,2).join('.'):'';return el.tagName.toLowerCase()+(c?'.'+c:'')};
    var seen=new Map();
    var step=700, max=document.documentElement.scrollHeight-innerHeight;
    for(var y=0;y<=max;y+=step){
      scrollTo({top:y,behavior:"instant"}); await w(900);
      var all=document.querySelectorAll('.v5-page *');
      for(var i=0;i<all.length;i++){
        var el=all[i],cs=getComputedStyle(el);
        if(cs.display==='none'||cs.visibility==='hidden'||cs.opacity==='0')continue;
        var r=el.getBoundingClientRect();
        if(r.width<4||r.height<4)continue;
        if(r.bottom<0||r.top>innerHeight)continue;
        var ownText=[].slice.call(el.childNodes).filter(function(n){return n.nodeType===3&&n.textContent.trim()}).map(function(n){return n.textContent.trim()}).join(' ').slice(0,30);
        var bg=cs.backgroundColor!=='rgba(0, 0, 0, 0)'||parseFloat(cs.borderTopWidth)>0;
        if(!ownText&&!bg)continue;
        if(el.closest('.dock'))continue;
        var ov=rail.right-r.left;
        if(ov>3&&r.bottom>rail.top&&r.top<rail.bottom){
          var k=sig(el), cur=seen.get(k)||{n:0,ov:0,txt:ownText};
          cur.n++; if(ov>cur.ov)cur.ov=Math.round(ov); if(!cur.txt)cur.txt=ownText;
          seen.set(k,cur);
        }
      }
    }
    var rows=[...seen.keys()].sort(function(a,b){return seen.get(b).n-seen.get(a).n}).slice(0,28).map(function(k){var v=seen.get(k);return k+' x'+v.n+' under '+v.ov+'px "'+v.txt+'"'});
    scrollTo({top:3000,behavior:'instant'}); await w(1500);
    var probe=[].slice.call(document.querySelectorAll('.v5-page .lrdl-lane-target')).slice(0,8).map(function(el){
      var r=el.getBoundingClientRect(), cs=getComputedStyle(el);
      return {tag:el.tagName+'.'+String(el.className).split(' ').slice(0,2).join('.'), left:Math.round(r.left), cls:el.className,
        inset:Math.round(el.__insetX||0), lane:cs.getPropertyValue('--lane-x'), ml:cs.marginLeft, maxw:cs.maxWidth, dodge:!!window.__dock};
    });
    var dbg = window.__dock ? {on:__dock.dodgeOn(), d:__dock._dbg(), audit:__dock._auditDetail()} : null;
    return JSON.stringify({rail:[Math.round(rail.left),Math.round(rail.right)],vw:document.documentElement.clientWidth,scrollable:max,rows:rows,probe:probe.slice(0,4),dbg:dbg},null,1)})()`);
  console.log('W=' + W, out);
  ws.close(); chrome.kill(); process.exit(0);
})().catch(e => { console.error('ERR', e && e.message); try { chrome.kill(); } catch (_) { } process.exit(1); });
