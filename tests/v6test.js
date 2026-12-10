// v6test - the v6 layer's own harness: upgrade, layout, overlays, tabs.
const { spawn } = require('child_process');
const PORT = Number(process.env.PORT) || 10140;
const chrome = spawn('google-chrome', ['--headless=new', '--disable-gpu', '--no-sandbox', '--disable-extensions', '--hide-scrollbars', '--remote-debugging-port=' + PORT, '--remote-allow-origins=*', '--user-data-dir=/tmp/v6t-' + Date.now(), '--window-size=1440,1000', 'about:blank'], { stdio: 'ignore' });
const sleep = (ms) => new Promise(r => setTimeout(r, ms));
let fails = 0; const P = (n, ok, x) => { console.log((ok ? 'PASS' : 'FAIL') + ' ' + n + (x ? '  ' + JSON.stringify(x) : '')); if (!ok) fails++; };
(async () => {
  await sleep(8000);
  const l = await (await fetch('http://127.0.0.1:' + PORT + '/json/list')).json();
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
  await send('Page.navigate', { url: 'https://lordreset.duckdns.org/test/v6/' });
  await sleep(3500);

  const st = JSON.parse(await ev(`(function(){
    var m=function(s){var e=document.querySelector(s);if(!e)return null;var r=e.getBoundingClientRect();return [Math.round(r.left),Math.round(r.top),Math.round(r.width),Math.round(r.height)]};
    var fits=function(s){var e=document.querySelector(s);if(!e)return null;var r=e.getBoundingClientRect();return r.left>=-1&&r.top>=-1&&r.right<=innerWidth+2&&r.bottom<=innerHeight+2};
    var unup=[].filter.call(document.querySelectorAll('*'),function(e){return e.tagName.indexOf('LRDL-')===0&&e.style.display!=='contents'}).length;
    var div=document.querySelector('.divider');
    return JSON.stringify({ v: window.LRDLv6?window.LRDLv6.version:null, tags: window.LRDLv6?window.LRDLv6.tags.length:0, unup: unup,
      bar: m('.bar'), barFits: fits('.bar'), paper: getComputedStyle(document.body).backgroundColor,
      divider: div?[Math.round(div.getBoundingClientRect().width),Math.round(div.getBoundingClientRect().height)]:null,
      table: m('.table-wrap'), alert: m('.alert'), avatar: m('.avatar') })})()`));
  P('the v6 page mounts', st.v === '6.0.0' && st.tags >= 30, { version: st.v, tags: st.tags });
  P('every host upgraded', st.unup === 0, st.unup);
  P('the paper is the palette', st.paper === 'rgb(251, 246, 236)', st.paper);
  P('the bar fits', st.barFits === true, st.bar);
  P('the divider is a line, not a row filler', st.divider && st.divider[1] === 2 && st.divider[0] > 200, st.divider);
  P('data and feedback render', !!st.table && !!st.alert && !!st.avatar, { table: st.table, alert: st.alert, avatar: st.avatar });

  const tabs = JSON.parse(await ev(`(async function(){try{var w=function(ms){return new Promise(function(r){setTimeout(r,ms)})};
    var box=document.querySelector('[data-v6-tabs]'); var tabs=[].slice.call(box.querySelectorAll('.tab')); var panels=[].slice.call(box.querySelectorAll('.tabpanel'));
    var rel=tabs.map(function(t,i){return [t.id, t.getAttribute('aria-controls'), panels[i]?panels[i].id:null, panels[i]?panels[i].getAttribute('aria-labelledby'):null]});
    (tabs[1]||tabs[0]).click(); await w(120);
    var after={ sel: tabs.map(function(t){return t.getAttribute('aria-selected')}), vis: panels.filter(function(p){return !p.hidden}).map(function(p){return p.textContent.trim().slice(0,18)}) };
    tabs[0].dispatchEvent(new KeyboardEvent('keydown',{key:'ArrowRight',bubbles:true})); await w(120);
    var keys={ sel: tabs.map(function(t){return t.getAttribute('aria-selected')}), focus: document.activeElement===(tabs[1]||tabs[0]) };
    return JSON.stringify({rel:rel, after:after, keys:keys})}catch(e){return JSON.stringify({err:String(e), tabs:document.querySelectorAll('[data-v6-tabs] .tab').length, panels:document.querySelectorAll('[data-v6-tabs] .tabpanel').length})}})()`));
  const wired = tabs.rel.every(r => r[0] && r[0] === r[3] && r[1] && r[1] === r[2]);
  P('tabs are wired to their panels', wired, tabs.rel[0]);
  P('tabs switch on click and arrows', tabs.after.sel.join() === 'false,true' && tabs.keys.sel.join() === 'false,true' && tabs.keys.focus === true, { after: tabs.after, keys: tabs.keys });

  const ov = JSON.parse(await ev(`(async function(){var w=function(ms){return new Promise(function(r){setTimeout(r,ms)})};
    var fits=function(el){var r=el.getBoundingClientRect();return r.left>=-1&&r.top>=-1&&r.right<=innerWidth+2&&r.bottom<=innerHeight+2};
    var out={};
    var b=document.querySelector('[data-open-drawer]'); b.click(); await w(600);
    var dr=document.querySelector('.drawer[open]'); out.drawer=dr?fits(dr):null; if(dr)dr.close(); await w(250);
    var g=document.querySelector('[data-open-dialog]'); g.click(); await w(500);
    var dg=document.querySelector('dialog.dialog[open]'); out.dialog=dg?fits(dg):null; if(dg)dg.close();
    return JSON.stringify(out)})()`));
  P('the slideout fits', ov.drawer === true, ov.drawer);
  P('the pop-up fits', ov.dialog === true, ov.dialog);

  await size(320, 700);
  const small = JSON.parse(await ev(`(function(){var fits=function(s){var e=document.querySelector(s);if(!e)return null;var r=e.getBoundingClientRect();return r.left>=-1&&r.top>=-1&&r.right<=innerWidth+2&&r.bottom<=innerHeight+2};return JSON.stringify({bar:fits('.bar')})})()`));
  P('the bar fits a phone', small.bar === true, small);

  P('no page errors', errs.length === 0, errs);
  console.log('FAILS', fails);
  ws.close(); chrome.kill(); process.exit(fails ? 1 : 0);
})().catch(e => { console.error('ERR', e && e.message); try { chrome.kill(); } catch (_) { } process.exit(1); });
