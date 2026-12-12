// v6test - the v6 layer's own harness: upgrade, layout, overlays, tabs.
const { spawn } = require('child_process');
const PORT = Number(process.env.PORT) || 10140;
const chrome = spawn('google-chrome', ['--headless=new', '--disable-gpu', '--no-sandbox', '--disable-extensions', '--hide-scrollbars', '--remote-debugging-port=' + PORT, '--remote-allow-origins=*', '--user-data-dir=/tmp/v6t-' + Date.now(), '--window-size=1440,1000', 'about:blank'], { stdio: 'ignore' });
const sleep = (ms) => new Promise(r => setTimeout(r, ms));
let fails = 0; const P = (n, ok, x) => { console.log((ok ? 'PASS' : 'FAIL') + ' ' + n + (x ? '  ' + JSON.stringify(x) : '')); if (!ok) fails++; };
(async () => {
  // the VM can be loaded: wait for the debug port instead of assuming 8s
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
  P('the v6 page mounts', st.v === '6.0.0' && st.tags >= 60, { version: st.v, tags: st.tags });
  P('every host upgraded', st.unup === 0, st.unup);
  P('the paper is the palette', st.paper === 'rgb(251, 246, 236)', st.paper);
  P('the bar fits', st.barFits === true, st.bar);
  P('the divider is a line, not a row filler', st.divider && st.divider[1] <= 24 && st.divider[0] > 200, st.divider);
  P('data and feedback render', !!st.table && !!st.alert && !!st.avatar, { table: st.table, alert: st.alert, avatar: st.avatar });

  // the next family batch: band, folds, furniture, numbers, tools
  const fam = JSON.parse(await ev(`(async function(){var w=function(ms){return new Promise(function(r){setTimeout(r,ms)})};
    var box=function(s){var e=document.querySelector(s);if(!e)return null;var r=e.getBoundingClientRect();return {w:Math.round(r.width),h:Math.round(r.height),fits:r.left>=-1&&r.right<=innerWidth+2}};
    var out={};
    var mq=document.querySelector('.marquee');
    out.marquee = mq ? {sets: mq.querySelectorAll('.mq-set').length, dur: mq.style.getPropertyValue('--mq-dur'), box: box('.marquee')} : null;
    var acc=document.querySelector('.accordion details.fold');
    if(acc){var sum=acc.querySelector('summary'); var b=acc.querySelector('.fold-body');
      sum.click(); await w(420); var opened=acc.open && b.getBoundingClientRect().height>10;
      sum.click(); await w(420); var closed=!acc.open;
      out.fold={opened:opened, closed:closed};}
    out.bits={status:!!document.querySelector('.status'), dot:!!document.querySelector('.dot'), delta:!!document.querySelector('.delta'),
      bignum:!!document.querySelector('.bignum'), statband:!!document.querySelector('.statband'), barrow:!!document.querySelector('.barrow'),
      meter:!!document.querySelector('.meter'), progress:!!document.querySelector('.scrollprogress')};
    out.furniture={pagehead:!!document.querySelector('.pagehead'), logo:!!document.querySelector('.logo'), nav:!!document.querySelector('.nav'),
      tabbar:!!document.querySelector('.tabbar'), bottombar:!!document.querySelector('.bottombar'), banner:!!document.querySelector('.banner'),
      snackbar:!!document.querySelector('.snackbar'), empty:!!document.querySelector('.empty'), errorpage:!!document.querySelector('.errorpage')};
    out.tools={row:!!document.querySelector('.row'), block:!!document.querySelector('.block'), group:!!document.querySelector('.group'),
      inline:!!document.querySelector('.inline'), cover:!!document.querySelector('.cover'), imposter:!!document.querySelector('.imposter'),
      spacer:!!document.querySelector('.spacer')};
    out.wide = ['family','furniture','tools'].map(function(id){var e=document.getElementById(id); if(!e) return [id,null]; var r=e.getBoundingClientRect(); return [id, r.right<=innerWidth+2 && r.left>=-1]});
    return JSON.stringify(out)})()`));
  P('the marquee has two sets and a measured speed', fam.marquee && fam.marquee.sets === 2 && !!fam.marquee.dur, fam.marquee);
  P('the accordion animates open and closed', fam.fold && fam.fold.opened && fam.fold.closed, fam.fold);
  const allTrue = (o) => o && Object.values(o).every(Boolean);
  P('the status and number bits render', allTrue(fam.bits), fam.bits);
  P('the furniture renders', allTrue(fam.furniture), fam.furniture);
  P('the layout tools render', allTrue(fam.tools), fam.tools);
  P('the new sections fit the width', fam.wide.every((w) => w[1] === true), fam.wide);

  // batch 2: code, time, forms, lists, scoped islands
  const b2 = JSON.parse(await ev(`(async function(){var w=function(ms){return new Promise(function(r){setTimeout(r,ms)})};
    var out={};
    out.code={copy:!!document.querySelector('.copyfield'), copycode:!!document.querySelector('.copycode'), json:!!document.querySelector('.json'),
      diffstat:!!document.querySelector('.diffstat'), keymap:!!document.querySelector('.keymap'), cmdlist:!!document.querySelector('.cmdlist'),
      codetabs:!!document.querySelector('.codetabs'), kv:document.querySelectorAll('.dl').length>0};
    var ct=document.querySelector('[data-codetabs]');
    if(ct){var tabs=[].slice.call(ct.querySelectorAll('.ct-tab')); tabs[1].click(); await w(100);
      out.codetabsSwitch={sel:tabs.map(function(t){return t.getAttribute('aria-selected')}), vis:[].slice.call(ct.querySelectorAll('[data-ct-panel]')).filter(function(p){return !p.hidden}).length};}
    out.time={clock:!!document.querySelector('[data-clock]'), clockText:(document.querySelector('[data-clock]')||{}).textContent,
      ago:(document.querySelector('[data-timeago]')||{}).textContent, reading:!!document.querySelector('[data-readingtime]')};
    out.forms={email:!!document.querySelector('lrdl-email .input[type=email]'), password:!!document.querySelector('lrdl-password input[type=password]'),
      chipset:!!document.querySelector('.chipset'), checkgroup:!!document.querySelector('.checkgroup'), radiogroup:!!document.querySelector('.radiogroup'),
      poll:!!document.querySelector('.poll'), savebar:!!document.querySelector('.savebar')};
    var poll=document.querySelector('[data-poll]');
    if(poll){poll.querySelector('input').checked=true; poll.querySelector('[data-poll-vote]').click(); await w(100);
      out.pollVote={voted:poll.classList.contains('is-voted'), bars:[].slice.call(poll.querySelectorAll('.poll-bar i')).map(function(b){return b.style.width})};}
    out.lists={integration:!!document.querySelector('.integration'), activity:!!document.querySelector('.activity'),
      gallery:!!document.querySelector('.gallery'), masonry:!!document.querySelector('.masonry'), image:!!document.querySelector('.image')};
    var fb=document.querySelector('[data-filterbar]');
    if(fb){var inp=fb.querySelector('.filterbar-input'); inp.value='mint'; inp.dispatchEvent(new Event('input',{bubbles:true})); await w(50);
      out.filter={count:(fb.querySelector('.filterbar-count')||{}).textContent, shown:[].slice.call(document.querySelectorAll('#gallery-demo > *')).filter(function(x){return !x.hidden}).length};}
    var isl=document.querySelector('[data-theme="dark"] .panel');
    out.island=isl?getComputedStyle(isl).backgroundColor:null;
    var fr=document.querySelector('[data-palette="forest"] .panel');
    out.forest=fr?getComputedStyle(fr).backgroundColor:null;
    var rootPaper=getComputedStyle(document.body).backgroundColor;
    out.islandDiffers=out.island && out.island!==rootPaper;
    out.forestDiffers=out.forest && out.forest!==rootPaper;
    return JSON.stringify(out)})()`));
  P('the code and key bits render', allTrue(b2.code), b2.code);
  P('code tabs switch', b2.codetabsSwitch && b2.codetabsSwitch.sel.filter((x) => x === 'true').length === 1 && b2.codetabsSwitch.sel[1] === 'true' && b2.codetabsSwitch.vis === 1, b2.codetabsSwitch);
  P('the clock and time-ago tick', !!(b2.time && b2.time.clock && /\d/.test(b2.time.clockText || '') && /ago/.test(b2.time.ago || '') && b2.time.reading), b2.time);
  P('the form family renders', allTrue(b2.forms), b2.forms);
  P('a poll vote re-tallies', b2.pollVote && b2.pollVote.voted && b2.pollVote.bars.some((b) => b && b !== '0%'), b2.pollVote);
  P('the list and media bits render', allTrue(b2.lists), b2.lists);
  P('the filterbar narrows its target', b2.filter && b2.filter.shown === 1, b2.filter);
  P('scoped islands repaint', b2.islandDiffers === true && b2.forestDiffers === true, { dark: b2.island, forest: b2.forest });

  const last = JSON.parse(await ev(`(function(){var has=function(s){return !!document.querySelector(s)};return JSON.stringify({
    card:has('.card'), sticker:has('.sticker'), list:document.querySelectorAll('.list').length===2, loader:has('.loader'), eq:has('.eq'),
    glow:has('.glow'), cta:has('.cta'), biganswer:has('.biganswer'), buttons:document.querySelectorAll('lrdl-buttons .btn').length>=3,
    tags:document.querySelectorAll('lrdl-tags .tag').length>=3, tabsInert:document.querySelector('lrdl-tabpanel')!==null})})()`));
  P('the last family names render', Object.entries(last).filter(([k]) => k !== 'tabsInert').every(([, v]) => v === true), last);

  // the media engines: a real PDF page and real Lottie SVGs
  const eng = JSON.parse(await ev(`(async function(){var w=function(ms){return new Promise(function(r){setTimeout(r,ms)})};
    for(var i=0;i<40;i++){var c=document.querySelector('[data-pdf] canvas'); if(c && c.width>400) break; await w(300);}
    var c=document.querySelector('[data-pdf] canvas'), note=document.querySelector('[data-pdf-note]');
    return JSON.stringify({pdf:c?[c.width,c.height]:null, noteHidden:note?note.hidden:null,
      scale:(document.querySelector('[data-pdf-scale]')||{}).textContent, count:(document.querySelector('[data-pdf-count]')||{}).textContent,
      lottie:document.querySelectorAll('.lottie svg').length})})()`));
  P('the PDF renders a real page', eng.pdf && eng.pdf[0] > 400 && eng.noteHidden === true, eng);
  P('the Lottie player renders every animation', eng.lottie >= 3, eng);

  // the 3D model: it renders, or it says why (WebGL is a browser feature)
  const mod = JSON.parse(await ev(`(async function(){var w=function(ms){return new Promise(function(r){setTimeout(r,ms)})};
    var fig=document.querySelector('[data-model]'); if(!fig) return JSON.stringify({none:true});
    for(var i=0;i<40;i++){var n=fig.querySelector('[data-model-note]'); if(n && n.hidden) break; await w(300);}
    var note=fig.querySelector('[data-model-note]'), c=fig.querySelector('canvas');
    return JSON.stringify({rendered:note?note.hidden:null, note:note?note.textContent:null, canvas:c?[c.width,c.height]:null})})()`));
  P('the 3D model renders or says why', mod.none || mod.rendered === true || /not available|could not/.test(mod.note || ''), mod);

  // the carousel: media kinds, inline, wrap, solo
  const car = JSON.parse(await ev(`(function(){
    var wrap=document.querySelector('.car-wrap');
    var solo=document.querySelector('.carousel.solo');
    return JSON.stringify({ wrap:!!wrap, bleed:wrap?wrap.style.getPropertyValue('--edge-bleed'):null,
      side:wrap?wrap.getAttribute('data-side'):null, solo:!!solo, soloNav:solo?!!solo.querySelector('.car-nav'):null,
      video:!!document.querySelector('.car-track video'), audio:!!document.querySelector('.car-track audio'),
      nodeSlides:document.querySelectorAll('.car-slide.is-node').length,
      inline:!!document.querySelector('.car-inline') })})()`));
  P('the carousel wraps prose and reaches the screen edge', car.wrap === true && car.side === 'right' && parseFloat(car.bleed) > 0, car);
  P('a solo carousel is just the media', car.solo === true && car.soloNav === false, car);
  P('the carousel holds video and audio', car.video === true && car.audio === true, car);
  P('author nodes become slides', car.nodeSlides >= 2 && car.inline === true, car);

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
    var dg=document.querySelector('dialog.dialog[open]'); out.dialog=dg?fits(dg):null; if(dg)dg.close(); await w(250);
    var mb=[].slice.call(document.querySelectorAll('[data-open-dialog]')).find(function(b){return b.getAttribute('data-open-dialog').indexOf('v6-modal-')===0});
    if(mb){mb.click(); await w(500); var md=document.querySelector('dialog.modal[open]'); out.modal=md?fits(md):null; if(md)md.close();}
    return JSON.stringify(out)})()`));
  P('the slideout fits', ov.drawer === true, ov.drawer);
  P('the pop-up fits', ov.dialog === true, ov.dialog);
  P('the modal fits', ov.modal === true, ov.modal);

  // the drawer's filter
  const drawerSearch = JSON.parse(await ev(`(async function(){var w=function(ms){return new Promise(function(r){setTimeout(r,ms)})};
    var g=document.querySelector('.bar [data-open-drawer]'); g.click(); await w(450);
    var d=document.querySelector('dialog.drawer[open]');
    var input=d?d.querySelector('[data-drawer-search]'):null;
    if(!input){ if(d) d.close(); return JSON.stringify({none:true}) }
    var shown=function(){return [].filter.call(d.querySelectorAll('a'),function(l){return !l.hidden}).length};
    var all=shown();
    input.value='surface'; input.dispatchEvent(new Event('input',{bubbles:true})); await w(80);
    var filtered=shown();
    input.value=''; input.dispatchEvent(new Event('input',{bubbles:true})); await w(80);
    var back=shown();
    d.close(); await w(250);
    return JSON.stringify({all:all, filtered:filtered, back:back})})()`));
  P('the drawer filters its links', drawerSearch.none || (drawerSearch.all > 3 && drawerSearch.filtered >= 1 && drawerSearch.filtered < drawerSearch.all && drawerSearch.back === drawerSearch.all), drawerSearch);
  await size(320, 700);
  const small = JSON.parse(await ev(`(async function(){var w=function(ms){return new Promise(function(r){setTimeout(r,ms)})};
    var fits=function(s){var e=document.querySelector(s);if(!e)return null;var r=e.getBoundingClientRect();return r.left>=-1&&r.top>=-1&&r.right<=innerWidth+2&&r.bottom<=innerHeight+2};
    var bar=document.querySelector('.bar');
    if (document.activeElement && document.activeElement.blur) document.activeElement.blur();
    var kids=bar?[].every.call(bar.children,function(c){var r=c.getBoundingClientRect();return r.width===0||(r.left>=-1&&r.right<=innerWidth+2)}):null;
    var fitsNow=fits('.bar');
    window.scrollTo(0,100); await w(350);
    window.scrollTo(0,1200); await w(450);
    var mini=bar.getAttribute('data-mini')==='true';
    var mr=bar.getBoundingClientRect();
    var miniBtn=bar.querySelector('[data-bar-mini-open]');
    var miniVisible=miniBtn?getComputedStyle(miniBtn).display!=='none':null;
    if(miniBtn) miniBtn.click(); await w(300);
    var restored=bar.getAttribute('data-mini')!=='true';
    window.scrollTo(0,200); await w(450);
    var shown=bar.getAttribute('data-hidden')!=='true'&&bar.getAttribute('data-mini')!=='true';
    return JSON.stringify({bar:fitsNow,kids:kids,mini:mini,miniSize:[Math.round(mr.width),Math.round(mr.height)],miniVisible:miniVisible,restored:restored,shown:shown})})()`));
  P('the bar fits a phone', small.bar === true && small.kids === true, small);
  P('on a phone the bar shrinks to a pill and a tap restores it', small.mini === true && small.miniSize[0] === 48 && small.miniSize[1] === 48 && small.miniVisible === true && small.restored === true, small);
  P('scrolling up brings the bar back', small.shown === true, small);

  await size(1440, 900);
  const wideBar = JSON.parse(await ev(`(async function(){var w=function(ms){return new Promise(function(r){setTimeout(r,ms)})};
    var bar=document.querySelector('.bar');
    window.scrollTo(0,100); await w(350);
    window.scrollTo(0,1200); await w(450);
    var hidden=bar.getAttribute('data-hidden')==='true';
    var mini=bar.getAttribute('data-mini')==='true';
    window.scrollTo(0,200); await w(450);
    return JSON.stringify({hidden:hidden,mini:mini,shown:bar.getAttribute('data-hidden')!=='true'})})()`));
  P('on a wide screen the bar hides instead of shrinking', wideBar.hidden === true && wideBar.mini === false && wideBar.shown === true, wideBar);

  // the bar is carried: it follows the pointer and snaps to the nearest edge
  const dockDrag = JSON.parse(await ev(`(async function(){var w=function(ms){return new Promise(function(r){setTimeout(r,ms)})};
    var bar=document.querySelector('.bar'); var grip=bar.querySelector('[data-bar-grip]');
    var before=bar.dataset.edge;
    var fire=function(type,x,y){grip.dispatchEvent(new PointerEvent(type,{bubbles:true,cancelable:true,clientX:x,clientY:y,pointerId:7}))};
    var r=grip.getBoundingClientRect();
    fire('pointerdown', r.left+4, r.top+4); await w(60);
    var carrying=bar.classList.contains('is-dragging');
    fire('pointermove', 15, 350); await w(60);
    var snap=document.querySelector('.dock-snap');
    var preview=snap?{hidden:snap.hidden, at:snap.dataset.snap}:null;
    fire('pointerup', 15, 350); await w(300);
    var after=bar.dataset.edge;
    var previewAfter=snap?snap.hidden:null;
    bar.dataset.edge='bottom';
    try { localStorage.removeItem('v6-bar-edge'); } catch (_) {}
    await w(200);
    return JSON.stringify({before:before, carrying:carrying, after:after, back:bar.dataset.edge, preview:preview, previewAfter:previewAfter})})()`));
  P('the bar is carried and snaps to the dropped edge', dockDrag.carrying === true && dockDrag.after === 'left' && dockDrag.back === 'bottom', dockDrag);
  P('carrying shows the target edge and clears it on drop', dockDrag.preview && dockDrag.preview.hidden === false && dockDrag.preview.at === 'left' && dockDrag.previewAfter === true, dockDrag.preview);

  // the same dock from the keyboard
  const dockKeys = JSON.parse(await ev(`(async function(){var w=function(ms){return new Promise(function(r){setTimeout(r,ms)})};
    var bar=document.querySelector('.bar'); var grip=bar.querySelector('[data-bar-grip]');
    var fire=function(key){grip.dispatchEvent(new KeyboardEvent('keydown',{key:key,bubbles:true,cancelable:true}))};
    var seen=[];
    fire('ArrowLeft'); await w(80); seen.push(bar.dataset.edge);
    fire('ArrowUp'); await w(80); seen.push(bar.dataset.edge);
    fire('Home'); await w(80); seen.push(bar.dataset.edge);
    var touch=getComputedStyle(grip).touchAction;
    try { localStorage.removeItem('v6-bar-edge'); } catch (_) {}
    return JSON.stringify({seen:seen, touch:touch, label:grip.getAttribute('aria-label')})})()`));
  P('the dock moves from the keyboard and Home resets it', dockKeys.seen.join() === 'left,top,bottom', dockKeys);
  P('the grip does not scroll the page while carried', dockKeys.touch === 'none', dockKeys.touch);

  // the expanded bar folds on an outside click and on Escape
  const dockFold = JSON.parse(await ev(`(async function(){var w=function(ms){return new Promise(function(r){setTimeout(r,ms)})};
    var bar=document.querySelector('.bar'); var more=bar.querySelector('[data-bar-more]');
    if(!more) return JSON.stringify({none:true});
    more.click(); await w(60);
    var open=bar.getAttribute('data-expanded');
    document.body.click(); await w(60);
    var closed=bar.getAttribute('data-expanded');
    more.click(); await w(60);
    bar.dispatchEvent(new KeyboardEvent('keydown',{key:'Escape',bubbles:true}));
    await w(60);
    return JSON.stringify({open:open, closed:closed, esc:bar.getAttribute('data-expanded')})})()`));
  P('the expanded bar folds on an outside click and on Escape', dockFold.none || (dockFold.open === 'true' && dockFold.closed === 'false' && dockFold.esc === 'false'), dockFold);

  // the settings pane moves the dock like the grip does
  const edgePick = JSON.parse(await ev(`(async function(){var w=function(ms){return new Promise(function(r){setTimeout(r,ms)})};
    var bar=document.querySelector('.bar'); var set=document.querySelector('[data-open-settings]');
    if(!set) return JSON.stringify({none:true});
    set.click(); await w(150);
    var chips=[].slice.call(document.querySelectorAll('[data-edge-choice]'));
    var pick=function(n){return chips.filter(function(c){return c.getAttribute('data-edge-choice')===n})[0]};
    pick('left').click(); await w(150);
    var afterLeft={edge:bar.dataset.edge, pressed:pick('left').getAttribute('aria-pressed'), bottom:pick('bottom').getAttribute('aria-pressed')};
    pick('bottom').click(); await w(150);
    var afterBottom={edge:bar.dataset.edge, pressed:pick('bottom').getAttribute('aria-pressed')};
    var pane=document.getElementById('v6-settings'); if(pane && pane.hidePopover) { try { pane.hidePopover(); } catch (_) {} }
    try { localStorage.removeItem('v6-bar-edge'); } catch (_) {}
    return JSON.stringify({chips:chips.length, afterLeft:afterLeft, afterBottom:afterBottom})})()`));
  P('the settings pane moves the dock to any edge', edgePick.none || (edgePick.chips === 4 && edgePick.afterLeft.edge === 'left' && edgePick.afterLeft.pressed === 'true' && edgePick.afterLeft.bottom === 'false' && edgePick.afterBottom.edge === 'bottom' && edgePick.afterBottom.pressed === 'true'), edgePick);
  // the dock's link for the section you are in lights up
  const dockSpy = JSON.parse(await ev(`(async function(){var w=function(ms){return new Promise(function(r){setTimeout(r,ms)})};
    var link=document.querySelector('.bar a[href="#surfaces"]'); var sec=document.getElementById('surfaces');
    var box=sec.querySelector('.section')||sec;
    window.scrollTo(0, box.getBoundingClientRect().top+scrollY-innerHeight*0.3); await w(900);
    var on=link.getAttribute('aria-current');
    var dbg={y:Math.round(scrollY), top:Math.round(box.getBoundingClientRect().top)};
    window.scrollTo(0,0); await w(700);
    return JSON.stringify({on:on, off:link.getAttribute('aria-current'), dbg:dbg})})()`));
  P('the dock marks the section you are in', dockSpy.on === 'page' && dockSpy.off === null, dockSpy);
  // the four new components
  const newBits = JSON.parse(await ev(`(async function(){var w=function(ms){return new Promise(function(r){setTimeout(r,ms)})};
    var ts=document.querySelector('[data-theme-switch]');
    document.documentElement.dataset.theme='light';
    ts.click(); await w(80); var after1=document.documentElement.dataset.theme;
    var pressed=ts.getAttribute('aria-pressed');
    ts.click(); await w(80); var after2=document.documentElement.dataset.theme;
    var speak=!!document.querySelector('[data-speak]');
    var tilt=document.querySelector('[data-tilt]');
    var tilted='', untilt='';
    if(tilt){var r=tilt.getBoundingClientRect(); tilt.dispatchEvent(new PointerEvent('pointermove',{bubbles:true,clientX:r.right-4,clientY:r.top+4}));
      await w(60); tilted=tilt.style.transform;
      tilt.dispatchEvent(new PointerEvent('pointerleave',{bubbles:true})); await w(60); untilt=tilt.style.transform;}
    var tyEl=document.querySelector('[data-typing]'); if(tyEl) tyEl.scrollIntoView({block:'center'});
    await w(1400);
    var ty=document.querySelector('[data-typing] [data-typed]');
    var variants={sunTilt:!!document.querySelector('.tilt.sun'), fastLoop:!!document.querySelector('[data-typing][data-speed=\"fast\"][data-loop]'), slow:!!document.querySelector('[data-typing][data-speed=\"slow\"]')};
    try { localStorage.removeItem('v6-theme'); } catch (_) {}
    return JSON.stringify({after1:after1, pressed:pressed, after2:after2, speak:speak, tilted:tilted, untilt:untilt, typed:ty?ty.textContent:null, variants:variants})})()`));
  P('the theme switch flips the root and back', newBits.after1 === 'dark' && newBits.pressed === 'true' && newBits.after2 === 'light', newBits);
  P('the tilt card answers the pointer and lets go', /rotate/.test(newBits.tilted || '') && newBits.untilt === '', { tilted: newBits.tilted, untilt: newBits.untilt });
  P('the speaker renders and the typing line types', newBits.speak === true && !!newBits.typed && newBits.typed.length > 0, { speak: newBits.speak, typed: newBits.typed });
  P('the new components take variants', newBits.variants.sunTilt === true && newBits.variants.fastLoop === true && newBits.variants.slow === true, newBits.variants);

  // the compare slider and the flip card
  const nb2 = JSON.parse(await ev(`(async function(){var w=function(ms){return new Promise(function(r){setTimeout(r,ms)})};
    var stage=document.querySelector('[data-ba]'); var range=stage.querySelector('.ba-range');
    range.value=25; range.dispatchEvent(new Event('input',{bubbles:true})); await w(60);
    var pos=stage.style.getPropertyValue('--pos');
    var flip=document.querySelector('[data-flip]');
    flip.click(); await w(60);
    var flipped=flip.classList.contains('is-flipped'), pressed=flip.getAttribute('aria-pressed');
    flip.click(); await w(60);
    return JSON.stringify({pos:pos, flipped:flipped, pressed:pressed, back:flip.classList.contains('is-flipped')})})()`));
  P('the compare slider moves the split', nb2.pos === '25%', nb2);
  P('the flip card flips and flips back', nb2.flipped === true && nb2.pressed === 'true' && nb2.back === false, nb2);

  // the drag list and the signature pad
  const nb3 = JSON.parse(await ev(`(async function(){var w=function(ms){return new Promise(function(r){setTimeout(r,ms)})};
    var dl=document.querySelector('[data-draglist]');
    var items=function(){return [].map.call(dl.children,function(li){return li.querySelector('.dl-text').textContent})};
    var before=items();
    dl.children[1].querySelector('.dl-up').click(); await w(60);
    var after=items();
    dl.children[0].querySelector('.dl-down').click(); await w(60);
    var back=items();
    var cv=document.querySelector('[data-sig-canvas]'); var val=cv.closest('.sig').querySelector('[data-sig-value]');
    var r=cv.getBoundingClientRect();
    var fire=function(type,x,y){cv.dispatchEvent(new PointerEvent(type,{bubbles:true,cancelable:true,clientX:x,clientY:y,pointerId:9}))};
    fire('pointerdown', r.left+10, r.top+10); fire('pointermove', r.left+40, r.top+30); fire('pointerup', r.left+40, r.top+30);
    await w(80);
    var drawn=(val.value||'').indexOf('data:image/png')===0;
    cv.closest('.sig').querySelector('[data-sig-clear]').click(); await w(60);
    return JSON.stringify({before:before, after:after, back:back, drawn:drawn, cleared:val.value})})()`));
  P('the drag list reorders with its buttons', nb3.after[0] === nb3.before[1] && nb3.back.join() === nb3.before.join(), nb3);
  P('the signature pad records a stroke and clears', nb3.drawn === true && nb3.cleared === '', { drawn: nb3.drawn, cleared: nb3.cleared });  P('no page errors', errs.length === 0, errs);

  // spotlight, magnetic, scramble
  const nb4 = JSON.parse(await ev(`(async function(){var w=function(ms){return new Promise(function(r){setTimeout(r,ms)})};
    var sp=document.querySelector('[data-spotlight]');
    var r=sp.getBoundingClientRect();
    sp.dispatchEvent(new PointerEvent('pointermove',{bubbles:true,clientX:r.left+r.width*0.3,clientY:r.top+r.height*0.4}));
    await w(60);
    var mx=sp.style.getPropertyValue('--mx'), my=sp.style.getPropertyValue('--my');
    var mag=document.querySelector('[data-magnetic]');
    var mr=mag.getBoundingClientRect();
    mag.dispatchEvent(new PointerEvent('pointermove',{bubbles:true,clientX:mr.left+mr.width-2,clientY:mr.top+2}));
    await w(60);
    var moved=mag.style.transform;
    mag.dispatchEvent(new PointerEvent('pointerleave',{bubbles:true}));
    await w(60);
    var reset=mag.style.transform;
    var scr=document.querySelector('[data-scramble]');
    scr.scrollIntoView({block:'center'});
    await w(1800);
    var out=scr.querySelector('[data-scramble-out]').textContent;
    return JSON.stringify({mx:mx,my:my,moved:moved,reset:reset,out:out,final:scr.getAttribute('data-scramble')})})()`));
  P('the spotlight follows the pointer', !!nb4.mx && !!nb4.my && nb4.mx !== '50%', { mx: nb4.mx, my: nb4.my });
  P('the magnetic button leans and lets go', /translate/.test(nb4.moved || '') && nb4.reset === '', { moved: nb4.moved, reset: nb4.reset });
  P('the scramble text decodes to the final text', nb4.out === nb4.final, { out: nb4.out, final: nb4.final });

  // menu keyboard nav + the dock reset
  const menuNav = JSON.parse(await ev(`(async function(){var w=function(ms){return new Promise(function(r){setTimeout(r,ms)})};
    var menu=document.querySelector('.menu');
    var trigger=document.querySelector('[popovertarget="'+menu.id+'"]');
    if(!trigger) return JSON.stringify({none:true});
    trigger.click(); await w(300);
    var open=menu.matches(':popover-open');
    var first=document.activeElement && document.activeElement.textContent.trim();
    menu.dispatchEvent(new KeyboardEvent('keydown',{key:'ArrowDown',bubbles:true,cancelable:true}));
    await w(80);
    var second=document.activeElement && document.activeElement.textContent.trim();
    menu.dispatchEvent(new KeyboardEvent('keydown',{key:'Escape',bubbles:true,cancelable:true}));
    await w(250);
    return JSON.stringify({open:open, first:first, second:second, closed:!menu.matches(':popover-open'), focusBack:document.activeElement===trigger})})()`));
  P('the menu walks with the arrow keys and gives focus back', menuNav.none || (menuNav.open === true && !!menuNav.first && !!menuNav.second && menuNav.first !== menuNav.second && menuNav.closed === true && menuNav.focusBack === true), menuNav);

  // the colour picker and the strength meter
  const nb5 = JSON.parse(await ev(`(async function(){var w=function(ms){return new Promise(function(r){setTimeout(r,ms)})};
    var box=document.querySelector('[data-colorpick]');
    var sw=box.querySelector('.cp-swatch'), tx=box.querySelector('.cp-text'), hv=box.querySelector('[data-cp-value]');
    sw.value='#00ff00'; sw.dispatchEvent(new Event('input',{bubbles:true})); await w(50);
    var fromSwatch={text:tx.value, hidden:hv.value};
    tx.value='#112233'; tx.dispatchEvent(new Event('input',{bubbles:true})); await w(50);
    var fromText={swatch:sw.value, hidden:hv.value};
    var st=document.querySelector('[data-strength]');
    var pw=document.getElementById(st.getAttribute('data-target'));
    pw.value='Abcdef12!x'; pw.dispatchEvent(new Event('input',{bubbles:true})); await w(50);
    var strong={level:st.getAttribute('data-level'), word:st.querySelector('[data-strength-word]').textContent, w:st.querySelector('[data-strength-fill]').style.width};
    pw.value='abc'; pw.dispatchEvent(new Event('input',{bubbles:true})); await w(50);
    var weak={level:st.getAttribute('data-level'), word:st.querySelector('[data-strength-word]').textContent};
    return JSON.stringify({fromSwatch:fromSwatch, fromText:fromText, strong:strong, weak:weak})})()`));
  P('the colour picker keeps swatch, text and value in sync', nb5.fromSwatch.text === '#00ff00' && nb5.fromSwatch.hidden === '#00ff00' && nb5.fromText.swatch === '#112233' && nb5.fromText.hidden === '#112233', nb5);
  P('the strength meter follows the password', nb5.strong.level === '4' && nb5.strong.w === '100%' && nb5.weak.level === '0', { strong: nb5.strong, weak: nb5.weak });

  // parallax + resizer
  const nb6 = JSON.parse(await ev(`(async function(){var w=function(ms){return new Promise(function(r){setTimeout(r,ms)})};
    var pl=document.querySelector('[data-parallax]'); var r=pl.getBoundingClientRect();
    pl.dispatchEvent(new PointerEvent('pointermove',{bubbles:true,clientX:r.left+r.width-2,clientY:r.top+2}));
    await w(80);
    var px=pl.style.getPropertyValue('--px'), py=pl.style.getPropertyValue('--py');
    pl.dispatchEvent(new PointerEvent('pointerleave',{bubbles:true}));
    await w(80);
    var reset=pl.style.getPropertyValue('--px');
    var rs=document.querySelector('[data-resizer]'); var h=rs.querySelector('[data-rs-handle]');
    var before=rs.style.getPropertyValue('--split');
    h.dispatchEvent(new KeyboardEvent('keydown',{key:'ArrowRight',bubbles:true,cancelable:true}));
    await w(60);
    var after=rs.style.getPropertyValue('--split');
    h.dispatchEvent(new KeyboardEvent('keydown',{key:'Home',bubbles:true,cancelable:true}));
    await w(60);
    var home=rs.style.getPropertyValue('--split');
    return JSON.stringify({px:px,py:py,reset:reset,before:before,after:after,home:home})})()`));
  P('the parallax card follows the pointer and settles', parseFloat(nb6.px) > 0.8 && parseFloat(nb6.py) < -0.8 && nb6.reset === '', { px: nb6.px, py: nb6.py, reset: nb6.reset });
  P('the split pane resizes from the keyboard', nb6.before === '40%' && nb6.after === '45.0%' && nb6.home === '10.0%', nb6);
  const dockReset = JSON.parse(await ev(`(async function(){var w=function(ms){return new Promise(function(r){setTimeout(r,ms)})};

    var bar=document.querySelector('.bar'); var grip=bar.querySelector('[data-bar-grip]');
    grip.dispatchEvent(new KeyboardEvent('keydown',{key:'ArrowLeft',bubbles:true,cancelable:true}));
    await w(150);
    var moved=bar.dataset.edge;
    var reset=document.querySelector('[data-dock-reset]');
    if(!reset) return JSON.stringify({none:true, moved:moved});
    reset.click(); await w(150);
    try { localStorage.removeItem('v6-bar-edge'); } catch (_) {}
    return JSON.stringify({moved:moved, after:bar.dataset.edge})})()`));
  P('the settings reset puts the dock back', dockReset.none || (dockReset.moved === 'left' && dockReset.after === 'bottom'), dockReset);
  // the autocomplete and the dock pin
  const nb7 = JSON.parse(await ev(`(async function(){var w=function(ms){return new Promise(function(r){setTimeout(r,ms)})};
    var ac=document.querySelector('[data-autocomplete]');
    var inp=ac.querySelector('.ac-input');
    inp.focus(); inp.value='blu'; inp.dispatchEvent(new Event('input',{bubbles:true})); await w(80);
    var vis=[].filter.call(ac.querySelectorAll('[role=option]'),function(o){return !o.hidden}).map(function(o){return o.textContent});
    inp.dispatchEvent(new KeyboardEvent('keydown',{key:'ArrowDown',bubbles:true,cancelable:true}));
    await w(60);
    var focused=document.activeElement?document.activeElement.textContent:null;
    if(document.activeElement) document.activeElement.dispatchEvent(new KeyboardEvent('keydown',{key:'Enter',bubbles:true,cancelable:true}));
    await w(80);
    var picked={value:inp.value, listHidden:ac.querySelector('.ac-list').hidden, expanded:inp.getAttribute('aria-expanded')};
    var bar=document.querySelector('.bar');
    var pin=document.querySelector('[data-dock-pin]');
    pin.click(); await w(120);
    var pinned=bar.hasAttribute('data-pinned');
    window.scrollTo(0,100); await w(300);
    window.scrollTo(0,1400); await w(450);
    var stayed=bar.getAttribute('data-hidden')!=='true'&&bar.getAttribute('data-mini')!=='true';
    pin.click(); await w(120);
    window.scrollTo(0,1600); await w(450);
    var hid=bar.getAttribute('data-hidden')==='true'||bar.getAttribute('data-mini')==='true';
    window.scrollTo(0,0); await w(300);
    try { localStorage.removeItem('v6-bar-pin'); } catch (_) {}
    return JSON.stringify({vis:vis, focused:focused, picked:picked, pinned:pinned, stayed:stayed, hid:hid})})()`));
  P('the autocomplete filters, walks and picks', nb7.vis.length === 1 && nb7.vis[0] === 'Blueberry' && nb7.focused === 'Blueberry' && nb7.picked.value === 'Blueberry' && nb7.picked.listHidden === true && nb7.picked.expanded === 'false', nb7);
  P('a pinned dock never steps aside', nb7.pinned === true && nb7.stayed === true && nb7.hid === true, nb7);  console.log('FAILS', fails);

  // the calendar
  const nb8 = JSON.parse(await ev(`(async function(){var w=function(ms){return new Promise(function(r){setTimeout(r,ms)})};
    var cal=document.querySelector('[data-calendar]');
    var title=cal.querySelector('.cal-title').textContent;
    cal.querySelector('[data-cal-next]').click(); await w(80);
    var next=cal.querySelector('.cal-title').textContent;
    cal.querySelector('[data-cal-prev]').click(); await w(80);
    var back=cal.querySelector('.cal-title').textContent;
    var day=cal.querySelector('[data-date]');
    var iso=day.getAttribute('data-date');
    day.click(); await w(60);
    return JSON.stringify({title:title, next:next, back:back, iso:iso, val:cal.querySelector('[data-cal-value]').value, pressed:day.getAttribute('aria-pressed'), cells:cal.querySelectorAll('[data-date]').length})})()`));
  // the kanban and the dock search
  const nb9 = JSON.parse(await ev(`(async function(){var w=function(ms){return new Promise(function(r){setTimeout(r,ms)})};
    var kb=document.querySelector('[data-kanban]');
    var counts=function(){return [].map.call(kb.querySelectorAll('.kb-col'),function(c){return c.querySelector('[data-count]').textContent})};
    var before=counts();
    var card=kb.querySelector('.kb-card');
    card.querySelector('[data-mv="1"]').click(); await w(60);
    var after=counts();
    var movedCol=card.closest('.kb-list').getAttribute('data-col');
    card.querySelector('[data-mv="-1"]').click(); await w(60);
    var back=counts();
    return JSON.stringify({before:before, after:after, movedCol:movedCol, back:back})})()`));
  P('the kanban moves a card with its buttons', nb9.before[0] === '2' && nb9.after[0] === '1' && nb9.after[1] === '2' && nb9.movedCol === '1' && nb9.back.join() === nb9.before.join(), nb9);

  const barSearch = JSON.parse(await ev(`(async function(){var w=function(ms){return new Promise(function(r){setTimeout(r,ms)})};
    var b=document.querySelector('.bar [data-bar-search]');
    if(!b) return JSON.stringify({none:true});
    b.click(); await w(450);
    var d=document.querySelector('dialog.drawer[open]');
    var focused=!!(document.activeElement && document.activeElement.matches('.drawer-search'));
    if(d) d.close();
    await w(250);
    return JSON.stringify({open:!!d, focused:focused})})()`));
  P('the dock search opens the drawer on its filter', barSearch.none || (barSearch.open === true && barSearch.focused === true), barSearch);

  // the masked input and the motion switch
  const nb10 = JSON.parse(await ev(`(async function(){var w=function(ms){return new Promise(function(r){setTimeout(r,ms)})};
    var m=document.querySelector('[data-mask]');
    m.value='4155551234'; m.dispatchEvent(new Event('input',{bubbles:true})); await w(40);
    var masked=m.value;
    m.value='415'; m.dispatchEvent(new Event('input',{bubbles:true})); await w(40);
    var partial=m.value;
    var mt=document.querySelector('[data-motion-toggle]');
    mt.click(); await w(80);
    var off=document.documentElement.getAttribute('data-motion');
    mt.click(); await w(80);
    var on=document.documentElement.getAttribute('data-motion');
    try { localStorage.removeItem('v6-motion'); } catch (_) {}
    return JSON.stringify({masked:masked, partial:partial, off:off, on:on})})()`));
  P('the masked input formats as you type', nb10.masked === '(415) 555-1234' && nb10.partial === '(415', nb10);
  P('the motion switch turns motion off and back', nb10.off === 'off' && nb10.on === null, nb10);

  // the editor: a selection made bold, and the value kept in sync
  const ed = JSON.parse(await ev(`(async function(){var w=function(ms){return new Promise(function(r){setTimeout(r,ms)})};
    var box=document.querySelector('[data-editor]');
    var body=box.querySelector('[data-ed-body]');
    body.focus();
    var p=body.querySelector('p'); var range=document.createRange(); range.selectNodeContents(p);
    var sel=getSelection(); sel.removeAllRanges(); sel.addRange(range);
    box.querySelector('[data-ed="bold"]').click(); await w(100);
    var bold=!!body.querySelector('b, strong');
    var pressed=box.querySelector('[data-ed="bold"]').getAttribute('aria-pressed');
    var synced=box.querySelector('[data-ed-value]').value===body.innerHTML;
    var p2=body.querySelector('p'); var r2=document.createRange(); r2.selectNodeContents(p2);
    var s2=getSelection(); s2.removeAllRanges(); s2.addRange(r2);
    box.querySelector('[data-ed="link"]').click(); await w(80);
    var lb=box.querySelector('[data-ed-linkbar]');
    var linkOpen=lb?!lb.hidden:null;
    var inp=box.querySelector('[data-ed-linkinput]');
    var linkFocused=document.activeElement===inp;
    inp.value='https://example.com';
    inp.dispatchEvent(new KeyboardEvent('keydown',{key:'Enter',bubbles:true,cancelable:true}));
    await w(100);
    var a=body.querySelector('a');
    return JSON.stringify({bold:bold, pressed:pressed, synced:synced, linkOpen:linkOpen, linkFocused:linkFocused,
      linked:!!a, href:a?a.getAttribute('href'):null, linkClosed:lb.hidden})})()`));
  P('the editor bolds a selection and keeps its value', ed.bold === true && ed.pressed === 'true' && ed.synced === true, { bold: ed.bold, pressed: ed.pressed, synced: ed.synced });
  P('the editor links through its inline field', ed.linkOpen === true && ed.linkFocused === true && ed.linked === true && /example\.com/.test(ed.href || '') && ed.linkClosed === true, ed);

  // the context menu and the zoom lens
  const nb11 = JSON.parse(await ev(`(async function(){var w=function(ms){return new Promise(function(r){setTimeout(r,ms)})};
    var zone=document.querySelector('[data-ctxmenu]'); var menu=zone.querySelector('.ctxmenu');
    zone.dispatchEvent(new MouseEvent('contextmenu',{bubbles:true,cancelable:true,clientX:120,clientY:200}));
    await w(250);
    var open=menu.matches(':popover-open');
    var at=[menu.style.left, menu.style.top];
    menu.hidePopover(); await w(150);
    var closed=!menu.matches(':popover-open');
    var z=document.querySelector('[data-zoom]'); var stage=z.querySelector('.zoom-stage'); var lens=z.querySelector('.zoom-lens');
    var r=stage.getBoundingClientRect();
    stage.dispatchEvent(new PointerEvent('pointerenter',{bubbles:true,clientX:r.left+r.width*0.25,clientY:r.top+r.height*0.5}));
    stage.dispatchEvent(new PointerEvent('pointermove',{bubbles:true,clientX:r.left+r.width*0.25,clientY:r.top+r.height*0.5}));
    await w(60);
    var on=lens.classList.contains('is-on');
    var pos=[lens.style.left, lens.style.backgroundPosition];
    stage.dispatchEvent(new PointerEvent('pointerleave',{bubbles:true}));
    await w(60);
    return JSON.stringify({open:open, at:at, closed:closed, on:on, pos:pos, off:!lens.classList.contains('is-on')})})()`));
  P('the context menu opens at the pointer and closes', nb11.open === true && !!nb11.at[0] && !!nb11.at[1] && nb11.closed === true, { open: nb11.open, at: nb11.at, closed: nb11.closed });
  P('the zoom lens follows the pointer', nb11.on === true && parseFloat(nb11.pos[0]) === 25 && parseFloat(nb11.pos[1]) === 25 && nb11.off === true, { on: nb11.on, pos: nb11.pos, off: nb11.off });

  // the split button opens its menu
  const split = JSON.parse(await ev(`(async function(){var w=function(ms){return new Promise(function(r){setTimeout(r,ms)})};
    var box=document.querySelector('.splitbtn');
    var main=box.querySelector('.split-main').getAttribute('href');
    var tog=box.querySelector('.split-toggle');
    tog.click(); await w(300);
    var m=document.getElementById(tog.getAttribute('popovertarget'));
    var open=m.matches(':popover-open');
    var n=m.querySelectorAll('a').length;
    var focused=document.activeElement?document.activeElement.textContent.trim():null;
    m.hidePopover(); await w(150);
    return JSON.stringify({main:main, open:open, n:n, focused:focused})})()`));
  P('the split button has a main action and a menu', split.main === '#save' && split.open === true && split.n === 2 && split.focused === 'Save draft', split);

  // the dock's reading progress
  const prog = JSON.parse(await ev(`(async function(){var w=function(ms){return new Promise(function(r){setTimeout(r,ms)})};
    var bar=document.querySelector('.bar');
    window.scrollTo(0,0); await w(350);
    var atTop=bar.style.getPropertyValue('--read');
    window.scrollTo(0, Math.round((document.documentElement.scrollHeight-innerHeight)*0.5)); await w(450);
    var mid=bar.style.getPropertyValue('--read');
    window.scrollTo(0,0); await w(300);
    return JSON.stringify({atTop:atTop, mid:mid})})()`));
  P('the dock shows how far down you are', parseFloat(prog.atTop) < 1 && parseFloat(prog.mid) > 40 && parseFloat(prog.mid) < 60, prog);

  // the timer runs, laps and resets
  const timer = JSON.parse(await ev(`(async function(){var w=function(ms){return new Promise(function(r){setTimeout(r,ms)})};
    var t=document.querySelector('[data-timer]');
    var out=t.querySelector('[data-timer-out]'), start=t.querySelector('[data-timer-start]');
    var at0=out.textContent;
    start.click(); await w(400);
    var running=out.textContent!=='00:00.0' && start.textContent==='Pause';
    t.querySelector('[data-timer-lap]').click(); await w(60);
    var laps=t.querySelectorAll('[data-timer-laps] li').length;
    t.querySelector('[data-timer-reset]').click(); await w(80);
    return JSON.stringify({at0:at0, running:running, laps:laps, after:out.textContent, label:start.textContent})})()`));
  P('the timer runs, takes a lap and resets', timer.at0 === '00:00.0' && timer.running === true && timer.laps === 1 && timer.after === '00:00.0' && timer.label === 'Start', timer);

  // Cmd/Ctrl+K opens the dock search
  const shortcut = JSON.parse(await ev(`(async function(){var w=function(ms){return new Promise(function(r){setTimeout(r,ms)})};
    document.dispatchEvent(new KeyboardEvent('keydown',{key:'k',ctrlKey:true,bubbles:true,cancelable:true}));
    await w(450);
    var d=document.querySelector('dialog.drawer[open]');
    var focused=!!(document.activeElement && document.activeElement.matches('.drawer-search'));
    if(d) d.close(); await w(250);
    return JSON.stringify({open:!!d, focused:focused})})()`));
  P('Ctrl+K opens the dock search', shortcut.open === true && shortcut.focused === true, shortcut);

  // marquee variants + the palette switcher
  const nb12 = JSON.parse(await ev(`(async function(){var w=function(ms){return new Promise(function(r){setTimeout(r,ms)})};
    var mqs=[].slice.call(document.querySelectorAll('.marquee'));
    var durs=mqs.map(function(m){return parseFloat(m.style.getPropertyValue('--mq-dur'))||0});
    var rev=mqs.filter(function(m){return m.classList.contains('is-reverse')}).length;
    var sw=document.querySelector('[data-paletteswitch]');
    var blue=sw?sw.querySelector('[data-palette-choice="blueprint"]'):null;
    var def=sw?sw.querySelector('[data-palette-choice="default"]'):null;
    if(blue) blue.click(); await w(120);
    var on=document.documentElement.dataset.palette, pressed=blue?blue.getAttribute('aria-pressed'):null;
    if(def) def.click(); await w(120);
    return JSON.stringify({durs:durs, rev:rev, on:on, pressed:pressed, off:document.documentElement.dataset.palette||null})})()`));
  P('the marquee takes speed and direction', nb12.durs.length >= 2 && nb12.durs[1] > nb12.durs[0] && nb12.rev === 1, { durs: nb12.durs, rev: nb12.rev });
  P('the palette switcher re-skins the page', nb12.on === 'blueprint' && nb12.pressed === 'true' && nb12.off === null, { on: nb12.on, pressed: nb12.pressed, off: nb12.off });

  // the funnel and the quadrant
  const nb13 = JSON.parse(await ev(`(function(){
    var f=document.querySelector('.funnel');
    var rows=[].map.call(f.querySelectorAll('.fn-row'),function(r){return Math.round(parseFloat(r.style.getPropertyValue('--v')))});
    var q=document.querySelector('.quadrant');
    var dots=[].map.call(q.querySelectorAll('.quad-dot'),function(d){return [d.style.getPropertyValue('--x'), d.style.getPropertyValue('--y')]});
    return JSON.stringify({rows:rows, dots:dots, label:q.querySelector('.quad-grid').getAttribute('aria-label')})})()`));
  P('the funnel scales its bars', nb13.rows.length === 4 && nb13.rows[0] === 100 && nb13.rows[3] === 12, nb13.rows);
  P('the quadrant places its dots', nb13.dots.length === 4 && nb13.dots[0][0] === '82%' && nb13.dots[0][1] === '88%', nb13.dots);

  // the tag input and inline editing
  const nb14 = JSON.parse(await ev(`(async function(){var w=function(ms){return new Promise(function(r){setTimeout(r,ms)})};
    var ti=document.querySelector('[data-tagsinput]');
    var inp=ti.querySelector('[data-ti-input]');
    var before=ti.querySelectorAll('.ti-tag').length;
    inp.value='shipped'; inp.dispatchEvent(new KeyboardEvent('keydown',{key:'Enter',bubbles:true,cancelable:true}));
    await w(60);
    var after=ti.querySelectorAll('.ti-tag').length;
    var val=ti.querySelector('[data-ti-value]').value;
    ti.querySelector('.ti-tag button').click(); await w(60);
    var removed=ti.querySelectorAll('.ti-tag').length;
    var ie=document.querySelector('[data-inlineedit]');
    var view=ie.querySelector('[data-ie-view]');
    view.click(); await w(60);
    var edit=ie.querySelector('[data-ie-edit]');
    var opened=!edit.hidden;
    edit.value='A better title';
    edit.dispatchEvent(new KeyboardEvent('keydown',{key:'Enter',bubbles:true,cancelable:true}));
    await w(60);
    return JSON.stringify({before:before, after:after, val:val, removed:removed, opened:opened, view:view.textContent, hidden:ie.querySelector('[data-ie-value]').value})})()`));
  P('the tag input adds and removes tags', nb14.before === 2 && nb14.after === 3 && nb14.val === 'design;code;shipped' && nb14.removed === 2, nb14);
  P('inline editing swaps in an input and saves', nb14.opened === true && nb14.view === 'A better title' && nb14.hidden === 'A better title', nb14);

  // a group button marks itself when its child section is active
  const spyGroup = JSON.parse(await ev(`(async function(){var w=function(ms){return new Promise(function(r){setTimeout(r,ms)})};
    var g=document.querySelector('.bar .bar-group');
    var menu=document.getElementById(g.getAttribute('popovertarget'));
    var kid=menu.querySelector('a[href="#family"]');
    var box=document.getElementById('family'); var sec=box.querySelector('.section')||box;
    window.scrollTo(0, sec.getBoundingClientRect().top+scrollY-innerHeight*0.3); await w(700);
    var onGroup=g.getAttribute('aria-current'), onKid=kid.getAttribute('aria-current');
    var groupInk = onGroup === 'page' ? getComputedStyle(g).backgroundColor : null;
    window.scrollTo(0,0); await w(600);
    return JSON.stringify({onGroup:onGroup, onKid:onKid, groupInk:groupInk, off:g.getAttribute('aria-current')})})()`));
  P('the dock group marks itself for its child section', spyGroup.onGroup === 'page' && spyGroup.onKid === 'page' && spyGroup.groupInk !== 'rgba(0, 0, 0, 0)' && spyGroup.off === null, spyGroup);

  // the pager: arrows, current page and gaps
  const pager = JSON.parse(await ev(`(function(){
    var ps=document.querySelectorAll('.pager');
    var p=ps[0], q=ps[1];
    var texts=function(el){return [].map.call(el.children,function(c){return c.textContent.trim()})};
    return JSON.stringify({
      short:texts(p), cur:p.querySelector('[aria-current="page"]').textContent.trim(),
      prevDisabled:p.querySelector('.pager-arrow').getAttribute('aria-disabled'),
      long:texts(q), longCur:q.querySelector('[aria-current="page"]').textContent.trim()
    })})()`));
  P('the pager marks the page and has arrows', pager.cur === '2' && pager.short[0] === '‹' && pager.short[pager.short.length - 1] === '›' && pager.prevDisabled === null, pager);
  P('a long pager keeps the ends and a gap', pager.long.join(' ').indexOf('1 … 7 8 9 … 12') >= 0 && pager.longCur === '8', pager.long);

  // the alert dismisses; the crumbs mark where you are
  const nb15 = JSON.parse(await ev(`(async function(){var w=function(ms){return new Promise(function(r){setTimeout(r,ms)})};
    var alerts=document.querySelectorAll('.alert').length;
    var act=!!document.querySelector('.alert .alert-act');
    document.querySelector('.alert [data-dismiss]').click(); await w(450);
    var after=document.querySelectorAll('.alert').length;
    var cr=document.querySelector('.crumbs');
    var cur=cr.querySelector('[aria-current="page"]');
    var seps=[].map.call(cr.querySelectorAll('i'),function(x){return x.textContent});
    return JSON.stringify({alerts:alerts, after:after, act:act, cur:cur?cur.textContent:null, tag:cur?cur.tagName:null, seps:seps})})()`));
  P('an alert can be dismissed', nb15.alerts - nb15.after === 1 && nb15.act === true, nb15);
  P('the crumbs mark the page you are on', nb15.cur === 'v6' && nb15.tag === 'SPAN' && nb15.seps.join('') === '›››', nb15);

  // the gantt
  const gantt = JSON.parse(await ev(`(function(){
    var g=document.querySelector('.gantt');
    var bars=[].map.call(g.querySelectorAll('.gt-bar'),function(b){return [b.style.getPropertyValue('--s'), b.style.getPropertyValue('--w')]});
    return JSON.stringify({rows:g.querySelectorAll('tbody tr').length, bars:bars, today:g.style.getPropertyValue('--today'), cap:g.querySelector('caption').textContent})})()`));
  P('the gantt places its bars', gantt.rows === 4 && gantt.bars[0][0] === '0%' && gantt.bars[0][1] === '30.0%' && gantt.bars[3][0] === '85%' && gantt.bars[3][1] === '10.0%' && gantt.today === '55%', gantt);

  // the dock's theme chips
  const themePick = JSON.parse(await ev(`(async function(){var w=function(ms){return new Promise(function(r){setTimeout(r,ms)})};
    var chips=[].slice.call(document.querySelectorAll('[data-theme-choice]'));
    var pick=function(n){return chips.filter(function(c){return c.getAttribute('data-theme-choice')===n})[0]};
    pick('dark').click(); await w(80);
    var dark={theme:document.documentElement.dataset.theme, pressed:pick('dark').getAttribute('aria-pressed'), auto:pick('auto').getAttribute('aria-pressed')};
    pick('auto').click(); await w(80);
    var auto={theme:document.documentElement.dataset.theme||null, pressed:pick('auto').getAttribute('aria-pressed')};
    try { localStorage.removeItem('v6-theme'); } catch (_) {}
    return JSON.stringify({n:chips.length, dark:dark, auto:auto})})()`));
  P('the theme chips pick light, dark or auto', themePick.n === 3 && themePick.dark.theme === 'dark' && themePick.dark.pressed === 'true' && themePick.dark.auto === 'false' && themePick.auto.theme === null && themePick.auto.pressed === 'true', themePick);

  // the waveform
  const wave = JSON.parse(await ev(`(function(){
    var el=document.querySelector('.waveform');
    var bars=[].slice.call(el.querySelectorAll('i'));
    var hs=bars.map(function(b){return b.style.getPropertyValue('--h')});
    return JSON.stringify({n:bars.length, on:bars.filter(function(b){return b.classList.contains('is-on')}).length, unique:new Set(hs).size, label:el.getAttribute('aria-label')})})()`));
  P('the waveform draws seeded bars and a played part', wave.n === 48 && wave.on === 16 && wave.unique > 5 && /35% played/.test(wave.label), wave);

  // the drawer button reports its state; a submenu closes when a link is picked
  const drawerState = JSON.parse(await ev(`(async function(){var w=function(ms){return new Promise(function(r){setTimeout(r,ms)})};
    var btn=document.querySelector('.bar [data-open-drawer]');
    btn.click(); await w(450);
    var on=btn.getAttribute('aria-expanded');
    var d=document.querySelector('dialog.drawer[open]');
    if(d) d.close(); await w(300);
    return JSON.stringify({on:on, off:btn.getAttribute('aria-expanded')})})()`));
  P('the drawer button reports its state', drawerState.on === 'true' && drawerState.off === 'false', drawerState);

  const subClose = JSON.parse(await ev(`(async function(){var w=function(ms){return new Promise(function(r){setTimeout(r,ms)})};
    var g=document.querySelector('.bar .bar-group');
    g.click(); await w(300);
    var m=document.getElementById(g.getAttribute('popovertarget'));
    m.querySelector('a').click(); await w(300);
    var closed=!m.matches(':popover-open');
    window.scrollTo(0,0); await w(300);
    return JSON.stringify({closed:closed})})()`));
  P('picking a submenu link closes the submenu', subClose.closed === true, subClose);

  // the contrast checker
  const contrast = JSON.parse(await ev(`(async function(){var w=function(ms){return new Promise(function(r){setTimeout(r,ms)})};
    var box=document.querySelector('[data-contrast]');
    var ratio=box.querySelector('[data-ct-ratio]').textContent;
    var aa=box.querySelector('[data-ct-aa]').getAttribute('data-pass');
    var bgText=box.querySelector('[data-ct-bg-text]');
    bgText.value='#777777'; bgText.dispatchEvent(new Event('input',{bubbles:true})); await w(60);
    var after=box.querySelector('[data-ct-ratio]').textContent;
    var aa2=box.querySelector('[data-ct-aa]').getAttribute('data-pass');
    var swatch=box.querySelector('[data-ct-bg]').value;
    bgText.value='#fbf6ec'; bgText.dispatchEvent(new Event('input',{bubbles:true})); await w(60);
    return JSON.stringify({ratio:ratio, aa:aa, after:after, aa2:aa2, swatch:swatch})})()`));
  P('the contrast checker scores two colours', parseFloat(contrast.ratio) > 12 && contrast.aa === 'true' && parseFloat(contrast.after) < 6 && contrast.aa2 === 'false' && contrast.swatch === '#777777', contrast);

  // a locked dock stays put
  const dockLock = JSON.parse(await ev(`(async function(){var w=function(ms){return new Promise(function(r){setTimeout(r,ms)})};
    var bar=document.querySelector('.bar'); var grip=bar.querySelector('[data-bar-grip]');
    var lock=document.querySelector('[data-dock-lock]');
    bar.dataset.edge='bottom';
    lock.click(); await w(120);
    var locked=bar.hasAttribute('data-locked');
    grip.dispatchEvent(new KeyboardEvent('keydown',{key:'ArrowLeft',bubbles:true,cancelable:true}));
    await w(120);
    var stayed=bar.dataset.edge;
    lock.click(); await w(120);
    grip.dispatchEvent(new KeyboardEvent('keydown',{key:'ArrowLeft',bubbles:true,cancelable:true}));
    await w(120);
    var moved=bar.dataset.edge;
    bar.dataset.edge='bottom';
    try { localStorage.removeItem('v6-bar-lock'); } catch (_) {}
    return JSON.stringify({locked:locked, stayed:stayed, moved:moved})})()`));
  P('a locked dock does not move', dockLock.locked === true && dockLock.stayed === 'bottom' && dockLock.moved === 'left', dockLock);

  // the avatar row caps at max
  const av = JSON.parse(await ev(`(function(){
    var gs=document.querySelectorAll('.avatar-group');
    var more=gs[1].querySelector('.avatar-more');
    return JSON.stringify({full:gs[0].children.length, capped:gs[1].children.length, more:more?more.textContent:null})})()`));
  P('the avatar row caps and counts the rest', av.full === 4 && av.capped === 3 && av.more === '+2', av);

  // the dual-thumb range
  const dbl = JSON.parse(await ev(`(async function(){var w=function(ms){return new Promise(function(r){setTimeout(r,ms)})};
    var box=document.querySelector('[data-range]');
    var a=box.querySelector('[data-range-a]'), b=box.querySelector('[data-range-b]');
    var fill=box.querySelector('[data-range-fill]'), out=box.querySelector('[data-range-out]');
    var at0={out:out.textContent, left:fill.style.left, w:fill.style.width};
    a.value='80'; a.dispatchEvent(new Event('input',{bubbles:true})); await w(60);
    var cross={b:b.value, out:out.textContent, w:fill.style.width};
    b.value='10'; b.dispatchEvent(new Event('input',{bubbles:true})); await w(60);
    var back={a:a.value, out:out.textContent};
    return JSON.stringify({at0:at0, cross:cross, back:back})})()`));
  P('the dual range keeps its thumbs in order', dbl.at0.out === '20 – 70' && dbl.at0.left === '20%' && dbl.at0.w === '50%' && dbl.cross.b === '80' && dbl.cross.out === '80 – 80' && dbl.back.a === '10' && dbl.back.out === '10 – 10', dbl);

  // the tour walks its steps
  const tour = JSON.parse(await ev(`(async function(){var w=function(ms){return new Promise(function(r){setTimeout(r,ms)})};
    var d=document.querySelector('[data-tour]');
    var btn=document.querySelector('[data-tour-open="'+d.id+'"]');
    btn.click(); await w(450);
    var opened=d.open;
    var t1=d.querySelector('[data-tour-title]').textContent;
    var c1=d.querySelector('[data-tour-count]').textContent;
    var marked1=!!document.querySelector('.is-touring');
    d.querySelector('[data-tour-next]').click(); await w(200);
    var t2=d.querySelector('[data-tour-title]').textContent;
    d.querySelector('[data-tour-prev]').click(); await w(200);
    var t3=d.querySelector('[data-tour-title]').textContent;
    d.close(); await w(250);
    return JSON.stringify({opened:opened, t1:t1, c1:c1, marked1:marked1, t2:t2, t3:t3, cleared:!document.querySelector('.is-touring')})})()`));
  P('the tour walks its steps and clears its mark', tour.opened === true && tour.t1 === 'The family' && tour.c1 === '1 / 3' && tour.marked1 === true && tour.t2 === 'The new bits' && tour.t3 === 'The family' && tour.cleared === true, tour);

  // a tag can be removed, avatars carry status
  const bits2 = JSON.parse(await ev(`(async function(){var w=function(ms){return new Promise(function(r){setTimeout(r,ms)})};
    var tags=document.querySelectorAll('.tag').length;
    var dis=document.querySelector('.tag [data-dismiss]');
    dis.click(); await w(400);
    var after=document.querySelectorAll('.tag').length;
    var dots=[].map.call(document.querySelectorAll('.avatar-dot'),function(d){return d.getAttribute('data-status')});
    return JSON.stringify({tags:tags, after:after, dots:dots})})()`));
  P('a tag can be dismissed', bits2.tags - bits2.after === 1, { before: bits2.tags, after: bits2.after });
  P('avatars carry a status dot', bits2.dots.indexOf('on') >= 0 && bits2.dots.indexOf('busy') >= 0, bits2.dots);

  // a stacked table carries its column labels
  const stack = JSON.parse(await ev(`(function(){
    var t=document.querySelector('.table.stack');
    var tds=[].slice.call(t.querySelectorAll('tbody td')).slice(0,3);
    return JSON.stringify({labels:tds.map(function(d){return d.getAttribute('data-label')}),
      display:getComputedStyle(t).display, plain:document.querySelectorAll('.table').length})})()`));
  P('a stacked table labels each cell', stack.labels.join() === 'Name,Role,Since' && stack.plain === 2, stack);

  // an input with addons
  const addon = JSON.parse(await ev(`(function(){
    var box=document.querySelector('.input-addon');
    var parts=[].map.call(box.querySelectorAll('.addon'),function(x){return x.textContent});
    var inp=box.querySelector('input');
    return JSON.stringify({parts:parts, input:!!inp, hasBorder:getComputedStyle(box.querySelector('.addon')).borderTopWidth!=='0px'})})()`));
  P('an input can carry a prefix and suffix', addon.parts.join() === 'https://,.duckdns.org' && addon.input === true && addon.hasBorder === true, addon);

  // the progress tones
  const progTone = JSON.parse(await ev(`(function(){
    var ps=[].slice.call(document.querySelectorAll('.progress'));
    var striped=ps.filter(function(p){return p.classList.contains('is-striped')})[0];
    var toned=ps.filter(function(p){return p.classList.contains('tone-sky')})[0];
    return JSON.stringify({n:ps.length, striped:!!striped, stripedW:striped?striped.getAttribute('aria-valuenow'):null,
      toned:!!toned, now:toned?toned.getAttribute('aria-valuenow'):null})})()`));
  P('the progress bar takes tones and stripes', progTone.striped === true && progTone.stripedW === '46' && progTone.toned === true && progTone.now === '46', progTone);

  // the settings pane is grouped
  const settings = JSON.parse(await ev(`(function(){
    var pane=document.getElementById('v6-settings');
    return JSON.stringify({heads:[].map.call(pane.querySelectorAll('b'),function(b){return b.textContent.trim()})})})()`));
  P('the dock settings are grouped', settings.heads.join('|') === 'Look|Dock edge|Behaviour', settings);

  // the brand is a link home
  const brand = JSON.parse(await ev(`(function(){
    var b=document.querySelector('.bar .bar-brand');
    return JSON.stringify({tag:b?b.tagName:null, href:b?b.getAttribute('href'):null, text:b?b.textContent.trim():null})})()`));
  P('the dock brand links home', brand.tag === 'A' && brand.href === '#top' && brand.text === 'LRDL', brand);

  // the lightbox shows its media
  const lb = JSON.parse(await ev(`(async function(){var w=function(ms){return new Promise(function(r){setTimeout(r,ms)})};
    var btn=document.querySelector('[data-open-dialog^="v6-lb-"]');
    if(!btn) return JSON.stringify({none:true});
    btn.click(); await w(500);
    var d=document.querySelector('dialog.lightbox[open]');
    var img=d?d.querySelector('.lb-media'):null;
    var out={open:!!d, img:img?img.tagName:null, src:img?img.getAttribute('src'):null, alt:img?img.getAttribute('alt'):null};
    if(d) d.close(); await w(250);
    return JSON.stringify(out)})()`));
  P('the lightbox shows the media it was given', lb.none || (lb.open === true && lb.img === 'IMG' && lb.src === '/test/media/photo-1.png' && lb.alt === 'A sunset ridge'), lb);

  // a bar group opens its submenu
  const sub = JSON.parse(await ev(`(async function(){var w=function(ms){return new Promise(function(r){setTimeout(r,ms)})};
    var g=document.querySelector('.bar .bar-group');
    if(!g) return JSON.stringify({none:true});
    g.click(); await w(300);
    var m=document.getElementById(g.getAttribute('popovertarget'));
    var open=m.matches(':popover-open');
    var first=document.activeElement?document.activeElement.textContent.trim():null;
    m.dispatchEvent(new KeyboardEvent('keydown',{key:'ArrowDown',bubbles:true,cancelable:true}));
    await w(80);
    var second=document.activeElement?document.activeElement.textContent.trim():null;
    m.hidePopover(); await w(150);
    return JSON.stringify({open:open, links:m.querySelectorAll('a').length, first:first, second:second})})()`));
  P('the bar group opens a menu of its items', sub.none || (sub.open === true && sub.links === 3 && !!sub.first && !!sub.second && sub.first !== sub.second), sub);
  P('the calendar pages months and picks a day', nb8.title === 'December 2026' && nb8.next === 'January 2027' && nb8.back === 'December 2026' && nb8.val === nb8.iso && nb8.pressed === 'true' && nb8.cells === 31, nb8);  ws.close(); chrome.kill(); process.exit(fails ? 1 : 0);

})().catch(e => { console.error('ERR', e && e.message); try { chrome.kill(); } catch (_) { } process.exit(1); });
