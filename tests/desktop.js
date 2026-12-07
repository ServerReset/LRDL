const { spawn } = require('child_process');
const PORT = 12070;
const chrome = spawn('google-chrome', ['--headless=new', '--disable-gpu', '--no-sandbox', '--disable-extensions', '--hide-scrollbars', '--remote-debugging-port=' + PORT, '--remote-allow-origins=*', '--user-data-dir=/tmp/dsk-' + Date.now(), '--window-size=1440,1000', 'about:blank'], { stdio: 'ignore' });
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
    setTimeout(() => { if (pend.has(i)) { pend.delete(i); j(new Error('timeout ' + m)); } }, 16000);
  });
  const ev = async (x) => {
    const r = await send('Runtime.evaluate', { expression: x, returnByValue: true, awaitPromise: true });
    if (r.exceptionDetails) return 'ERR ' + ((r.exceptionDetails.exception && r.exceptionDetails.exception.description) || '');
    return r.result && r.result.value;
  };
  const size = async (w, h = 1000) => { await send('Emulation.setDeviceMetricsOverride', { width: w, height: h, deviceScaleFactor: 1, mobile: false }); await sleep(500); };
  await send('Page.enable'); await send('Runtime.enable');
  await send('Emulation.setDeviceMetricsOverride', { width: 1440, height: 1000, deviceScaleFactor: 1, mobile: false });
  await send('Page.navigate', { url: 'https://lordreset.duckdns.org/test/' });
  for (let i = 0; i < 150; i++) { if ((await ev("document.querySelectorAll('#app .section').length")) >= 7) break; await sleep(100); }
  await sleep(1200);

  const read = async () => JSON.parse(await ev(`(function(){
    var hero=document.querySelector('.v4-hero-body');
    var d=document.querySelector('.v4-hero .display'), lede=document.querySelector('.v4-hero .lede'), foot=document.querySelector('.v4-hero .hero-foot');
    var head=document.querySelector('#work .section-head'), body=document.querySelector('#work .wrap > .stack');
    var st=document.querySelectorAll('#work .sticker');
    var grid=document.querySelector('#work .auto-grid');
    var tracks=getComputedStyle(grid).gridTemplateColumns.split(' ').filter(Boolean).length;
    var cards=[].map.call(st,function(c){var r=c.getBoundingClientRect();return {l:Math.round(c.offsetLeft),t:Math.round(c.offsetTop),w:Math.round(r.width)};});
    var stat=document.querySelector('#parts .stat b'), met=document.querySelector('#parts .metric b')||document.querySelector('.metric b');
    var groups=document.querySelectorAll('#parts .group').length;
    var wrap=document.querySelector('.wrap').getBoundingClientRect();
    var dcs=getComputedStyle(d), hcs=getComputedStyle(head.querySelector('.h2'));
    var hr=head.getBoundingClientRect(), br=body.getBoundingClientRect();
    var lr=lede.getBoundingClientRect(), fr=foot.getBoundingClientRect(), dr=d.getBoundingClientRect();
    return JSON.stringify({
      vw:innerWidth, wrap:[Math.round(wrap.left),Math.round(wrap.right),Math.round(wrap.width)],
      display:{size:parseFloat(dcs.fontSize), w:Math.round(dr.width), top:Math.round(dr.top), bottom:Math.round(dr.bottom)},
      lede:{top:Math.round(lr.top),bottom:Math.round(lr.bottom),left:Math.round(lr.left),right:Math.round(lr.right)},
      foot:{top:Math.round(fr.top),bottom:Math.round(fr.bottom),left:Math.round(fr.left),right:Math.round(fr.right)},
      head:{display:getComputedStyle(head).display, pos:getComputedStyle(head).position, l:Math.round(hr.left), r:Math.round(hr.right), t:Math.round(hr.top), b:Math.round(hr.bottom), h2:parseFloat(hcs.fontSize)},
      body:{l:Math.round(br.left), r:Math.round(br.right), t:Math.round(br.top)},
      cards:cards, tracks:tracks, groups:groups,
      statB:{font:parseFloat(getComputedStyle(stat).fontSize), h:Math.round(stat.getBoundingClientRect().height)},
      metB:{font:parseFloat(getComputedStyle(met).fontSize), h:Math.round(met.getBoundingClientRect().height)},
      scrollW:document.documentElement.scrollWidth
    });})()`));

  const wide = await read();
  P('1440: the opener is one horizontal band, not a stacked poster',
    wide.foot.left >= wide.lede.right + 20 && Math.abs(wide.lede.top - wide.foot.top) < 40, wide);
  P('1440: the display is a sane size (not a 180px poster)', wide.display.size <= 124 && wide.display.size >= 70, wide.display);
  P('1440: the section head is a left column beside the demos',
    wide.head.l < wide.body.l - 100 && wide.head.r <= wide.body.l && wide.head.pos === 'sticky', { head: wide.head, body: wide.body });
  P('1440: the section title is not a billboard', wide.head.h2 <= 46, { h2: wide.head.h2 });
  const lefts = [...new Set(wide.cards.map((c) => c.l))], tops = [...new Set(wide.cards.map((c) => c.t))];
  P('1440: six work cards are three columns by two rows', wide.cards.length === 6 && wide.tracks === 3 && tops.length === 2, { tracks: wide.tracks, lefts, tops });
  P('1440: the parts library is grouped, not one wall', wide.groups >= 4, { groups: wide.groups });
  P('1440: the stat number is a number, not a 9px label', wide.statB.font >= 28 && wide.statB.h >= 24, wide.statB);
  P('1440: the metrics number is visible too', wide.metB.font >= 26 && wide.metB.h >= 24, wide.metB);
  P('1440: no horizontal overflow', wide.scrollW <= wide.vw + 1, { scrollW: wide.scrollW, vw: wide.vw });

  // the bar is frosted now, but only with a short blur and never while it is
  // being carried: the expensive case is a blur that moves with the bar.
  await ev("window.__dock.place('left')"); await sleep(900);
  const dock = JSON.parse(await ev(`(function(){var d=document.querySelector('.dock'),c=getComputedStyle(d);
    var m=c.backdropFilter.match(/blur\\(([\\d.]+)px\\)/);
    return JSON.stringify({bf:c.backdropFilter, wbf:c.webkitBackdropFilter, blur:m?+m[1]:0, h:Math.round(d.getBoundingClientRect().height), bg:c.backgroundColor});})()`));
  P('the rail is frosted with a short blur', dock.blur > 0 && dock.blur <= 16, dock);
  P('the rail keeps a very translucent fill', /rgba|color|oklab|srgb/.test(dock.bg) && /0\.(4|5|6)\d*/.test(dock.bg), dock);

  await size(1920);
  const big = await read();
  P('1920: the page uses the width instead of a narrow column', big.wrap[2] >= 1500, big.wrap);
  P('1920: the section is still a head column beside its content', big.head.r <= big.body.l && big.head.pos === 'sticky', { head: big.head, body: big.body });
  P('1920: the work grid stays three columns', big.tracks === 3, { tracks: big.tracks });
  P('1920: no horizontal overflow', big.scrollW <= big.vw + 1, { scrollW: big.scrollW, vw: big.vw });

  await size(1024);
  const mid = await read();
  P('1024: the section head stacks above its content', mid.head.b <= mid.body.t + 2 && mid.head.pos !== 'sticky', { head: mid.head, body: mid.body });
  P('1024: the work grid is two columns', mid.tracks === 2, { tracks: mid.tracks });
  P('1024: no horizontal overflow', mid.scrollW <= mid.vw + 1, { scrollW: mid.scrollW, vw: mid.vw });

  console.log('FAILS', fails);
  ws.close(); chrome.kill(); process.exit(fails ? 1 : 0);
})().catch((e) => { console.error('ERR', e.message); try { chrome.kill(); } catch (_) {} process.exit(1); });
