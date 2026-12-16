// v8test - the v8 layer: the one-line assembler and the dodging bar.
const { spawn } = require('child_process');
const PORT = Number(process.env.PORT) || 10148;
const URL = process.env.URL || 'https://lordreset.duckdns.org/test/v8/';
const chrome = spawn('google-chrome', ['--headless=new', '--disable-gpu', '--no-sandbox', '--disable-extensions', '--hide-scrollbars', '--remote-debugging-port=' + PORT, '--remote-allow-origins=*', '--user-data-dir=/tmp/v8t-' + Date.now(), '--window-size=1440,1000', 'about:blank'], { stdio: 'ignore' });
const sleep = (ms) => new Promise(r => setTimeout(r, ms));
let fails = 0; const P = (n, ok, x) => { console.log((ok ? 'PASS' : 'FAIL') + ' ' + n + (x !== undefined ? '  ' + JSON.stringify(x) : '')); if (!ok) fails++; };
(async () => {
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
  const size = async (w, h) => { await send('Emulation.setDeviceMetricsOverride', { width: w, height: h, deviceScaleFactor: 1, mobile: w < 760 }); await sleep(700); };
  await size(1440, 1000);
  await send('Page.navigate', { url: URL });
  await sleep(3500);
  // the page assembles on its own schedule: wait until it is ready
  for (let i = 0; i < 40; i++) {
    const ready = await ev('!!window.LRDL8 && !!document.querySelector("[data-bar]")');
    if (ready === true) break;
    await sleep(500);
  }

  // ── the assembler ────────────────────────────────────────────────────
  const asm = JSON.parse(await ev(`(function(){
    var stray = document.querySelectorAll('script[type="text/ldl"]').length;
    var hero = !!document.querySelector('.block-hero');
    var sections = document.querySelectorAll('main .section').length;
    var grids = document.querySelectorAll('main .grid').length;
    var panels = document.querySelectorAll('main .panel').length;
    var first = document.querySelector('main .section .grid');
    var nested = first ? first.querySelectorAll('.panel').length : null;
    var q = document.querySelector('main .quote');
    var code = !!document.querySelector('main .block-code'), lst = !!document.querySelector('main .block-list'), cta = !!document.querySelector('main .block-cta'), split = !!document.querySelector('main .block-split');
    var acc = !!document.querySelector('main .block-accordion'), tbl = !!document.querySelector('main .table'), prg = !!document.querySelector('main .progress'), alr = !!document.querySelector('main .alert');
    var c = document.querySelector('main .callout');
    var parsed = window.LRDL8.parse('panel title="A"\\n  tag text="x"\\npanel title="B"');
    var rendered = window.LRDL8.render(parsed);
    return JSON.stringify({ stray: stray, hero: hero, sections: sections, grids: grids, panels: panels,
      nested: nested, quote: !!q, callout: !!c, code: code, list: lst, cta: cta, split: split, acc: acc, tbl: tbl, prg: prg, alr: alr, top: parsed.children.length, kids: parsed.children[0].children.length,
      renderedBlocks: (rendered.match(/class="panel"/g) || []).length, v: window.LRDL8 ? window.LRDL8.version : null });
  })()`));
  P('the page assembles from its lines', asm.stray === 0 && asm.hero === true && asm.v === '8.0.0', asm);
  P('each line becomes its block', asm.sections >= 3 && asm.grids >= 3 && asm.panels >= 6 && asm.quote === true && asm.callout === true && asm.code === true && asm.list === true && asm.cta === true && asm.split === true && asm.acc === true && asm.tbl === true && asm.prg === true && asm.alr === true, asm);
  P('indentation nests blocks', asm.nested === 3 && asm.top === 2 && asm.kids === 1 && asm.renderedBlocks === 2, { nested: asm.nested, top: asm.top, kids: asm.kids, rendered: asm.renderedBlocks });

  // ── the dodging bar ─────────────────────────────────────────────────
  const wide = JSON.parse(await ev(`(async function(){var w=function(ms){return new Promise(function(r){setTimeout(r,ms)})};
    var bar=document.querySelector('.bar');
    var menu=document.querySelector('[data-menu-list]');
    var grp=bar.querySelector('.bar-group');
    var sub=grp?document.getElementById(grp.getAttribute('popovertarget')):null;
    if(grp){ grp.click(); await w(200); }
    var expanded=grp?grp.getAttribute('aria-expanded'):null;
    if(grp && sub.matches(':popover-open')) grp.click();
    return JSON.stringify({ top: bar.querySelectorAll('.bar-links > *').length,
      moreHidden: bar.querySelector('.bar-more').hidden, menu: menu.children.length,
      group: !!grp, subLinks: sub?sub.querySelectorAll('a').length:null, nested: sub?sub.querySelectorAll('.bar-subgroup a').length:null, expanded:expanded })})()`));
  P('the bar holds every item when there is room', wide.top === 4 && wide.moreHidden === true && wide.menu === 0, wide);
  P('a group carries its children in a submenu', wide.group === true && wide.subLinks === 5 && wide.nested === 3 && wide.expanded === 'true', { group: wide.group, subLinks: wide.subLinks, nested: wide.nested, expanded: wide.expanded });

  // a submenu closes when the bar rebuilds
  const subClose = JSON.parse(await ev(`(async function(){var w=function(ms){return new Promise(function(r){setTimeout(r,ms)})};
    var grp=document.querySelector('.bar-group');
    var sub=document.getElementById(grp.getAttribute('popovertarget'));
    if(sub.matches(':popover-open')) grp.click();
    await w(150);
    grp.click(); await w(250);
    var open=sub.matches(':popover-open');
    window.dispatchEvent(new Event('resize')); await w(250);
    return JSON.stringify({open:open, after:sub.matches(':popover-open')})})()`));
  P('a rebuilding bar closes an open submenu', subClose.open === true && subClose.after === false, subClose);

  await size(320, 700);
  await sleep(600);
  const narrow = JSON.parse(await ev(`(async function(){var w=function(ms){return new Promise(function(r){setTimeout(r,ms)})};
    var bar=document.querySelector('.bar');
    var more=bar.querySelector('.bar-more');
    var menu=document.querySelector('.bar-menu');
    var list=menu.querySelector('[data-menu-list]');
    var r=bar.getBoundingClientRect();
    var out={ top: bar.querySelectorAll('.bar-links > *').length,
      moreHidden: more.hidden, menu: list.querySelectorAll('a').length,
      fits: r.left>=-1 && r.right<=innerWidth+2,
      labels: [].map.call(list.querySelectorAll('a'),function(a){return a.textContent}),
      nestedMenu: list.querySelectorAll('.bar-subgroup a').length};
    more.click(); await w(300);
    out.first=document.activeElement?document.activeElement.textContent:null;
    menu.dispatchEvent(new KeyboardEvent('keydown',{key:'ArrowDown',bubbles:true,cancelable:true}));
    await w(60);
    out.second=document.activeElement?document.activeElement.textContent:null;
    var search=list.querySelector('[data-menu-search]');
    out.search=!!search;
    out.before=[].filter.call(list.querySelectorAll('a'),function(a){return !a.hidden}).length;
    if(search){ search.value=list.querySelector('a').textContent; search.dispatchEvent(new Event('input',{bubbles:true})); await w(80); }
    out.visible=search?[].filter.call(list.querySelectorAll('a'),function(a){return !a.hidden}).length:null;
    if(search){ search.value='zzzz'; search.dispatchEvent(new Event('input',{bubbles:true})); await w(80); }
    out.empty=search?!!list.querySelector('.bar-menu-empty'):null;
    if(search){ search.value='a'; search.dispatchEvent(new Event('input',{bubbles:true})); await w(60); }
    window.dispatchEvent(new Event('resize')); await w(180);
    var after=menu.querySelector('[data-menu-search]');
    out.kept=after?after.value:null;
    menu.dispatchEvent(new KeyboardEvent('keydown',{key:'Escape',bubbles:true,cancelable:true}));
    await w(300);
    out.closed=!menu.matches(':popover-open');
    out.back=document.activeElement===more;
    more.click(); await w(300);
    menu.hidePopover(); await w(300);
    out.backOutside=document.activeElement===more && !menu.matches(':popover-open');
    out.count=more.getAttribute('aria-label');
    more.click(); await w(300);
    window.scrollTo(0, 500); await w(450);
    out.keptOpen=menu.matches(':popover-open') && !bar.hasAttribute('data-hidden');
    menu.hidePopover(); await w(200);
    if(document.activeElement) document.activeElement.blur();
    window.scrollTo(0, 900); await w(450);
    out.hidAfter=bar.hasAttribute('data-hidden');
    window.scrollTo(0, 0); await w(450);
    return JSON.stringify(out)})()`));
  P('the bar dodges what does not fit into the menu', narrow.top < 4 && narrow.moreHidden === false && narrow.menu > 0 && narrow.fits === true, { top: narrow.top, menu: narrow.menu, fits: narrow.fits });
  P('a dodged group keeps its nested group', narrow.nestedMenu === 3, { nestedMenu: narrow.nestedMenu });
  P('the overflow is searchable', narrow.search === true && narrow.visible === 1 && narrow.before > 1 && narrow.empty === true && narrow.kept === 'a', { search: narrow.search, visible: narrow.visible, before: narrow.before, empty: narrow.empty, kept: narrow.kept });
  P('the menu is reachable by keyboard', narrow.first === narrow.labels[0] && narrow.second === narrow.labels[1] && narrow.closed === true && narrow.back === true && narrow.backOutside === true && /^More links \(\d+\)$/.test(narrow.count) && narrow.keptOpen === true && narrow.hidAfter === true, { first: narrow.first, second: narrow.second, closed: narrow.closed, back: narrow.back, backOutside: narrow.backOutside, count: narrow.count, keptOpen: narrow.keptOpen, hidAfter: narrow.hidAfter });

  await size(1440, 1000);
  await sleep(600);
  const back = JSON.parse(await ev(`(function(){
    var bar=document.querySelector('.bar');
    return JSON.stringify({ top: bar.querySelectorAll('.bar-links > *').length,
      moreHidden: bar.querySelector('.bar-more').hidden, menu: document.querySelector('[data-menu-list]').children.length })})()`));
  P('widening brings every item back', back.top === 4 && back.moreHidden === true && back.menu === 0, back);

  // the bar's progress and its step-aside
  const barScroll = JSON.parse(await ev(`(async function(){var w=function(ms){return new Promise(function(r){setTimeout(r,ms)})};
    if(document.activeElement) document.activeElement.blur();
    var bar=document.querySelector('.bar');
    window.scrollTo(0,100); await w(350);
    window.scrollTo(0, Math.round((document.documentElement.scrollHeight-innerHeight)*0.5)); await w(450);
    var mid=parseFloat(bar.style.getPropertyValue('--read'));
    var hidden=bar.hasAttribute('data-hidden');
    window.scrollTo(0,0); await w(450);
    return JSON.stringify({mid:mid, hidden:hidden, shown:!bar.hasAttribute('data-hidden')})})()`));
  P('the bar shows progress and steps aside', barScroll.mid > 40 && barScroll.mid < 60 && barScroll.hidden === true && barScroll.shown === true, barScroll);

  // the bar marks the section you are reading
  const spy = JSON.parse(await ev(`(async function(){var w=function(ms){return new Promise(function(r){setTimeout(r,ms)})};
    var sec=document.getElementById('bar'); var box=sec.querySelector('.section')||sec;
    window.scrollTo(0, box.getBoundingClientRect().top+scrollY-innerHeight*0.3); await w(700);
    var on=[].filter.call(document.querySelectorAll('.bar-links a'),function(a){return a.getAttribute('aria-current')==='page'}).map(function(a){return a.textContent});
    window.scrollTo(0,0); await w(700);
    var left=[].filter.call(document.querySelectorAll('.bar-links a'),function(a){return a.getAttribute('aria-current')==='page'}).map(function(a){return a.textContent});
    return JSON.stringify({on:on, left:left})})()`));
  P('the bar marks the section you are reading', spy.on.join() === 'The bar' && spy.left.indexOf('The bar') < 0, spy);
  // the settings popup opens and its chips act
  const setts = JSON.parse(await ev(`(async function(){var w=function(ms){return new Promise(function(r){setTimeout(r,ms)})};
    var bar=document.querySelector('.bar');
    var gear=bar.querySelector('.bar-btn');
    if(!gear) return JSON.stringify({gear:false});
    gear.click(); await w(300);
    var pop=document.getElementById(gear.getAttribute('popovertarget'));
    var open=pop?pop.matches(':popover-open'):false;
    var chips=pop?pop.querySelectorAll('.bar-set-chip').length:0;
    var back=pop?pop.querySelector('[data-edge-choice="bottom"]'):null;
    pop.querySelector('[data-edge-choice="left"]').click(); await w(250);
    var edge=bar.getAttribute('data-edge');
    back.click(); await w(250);
    var edgeBack=bar.getAttribute('data-edge');
    pop.hidePopover(); await w(150);
    return JSON.stringify({gear:true, open:open, chips:chips, edge:edge, edgeBack:edgeBack})})()`));
  P('the settings popup opens and its chips act', setts.gear === true && setts.open === true && setts.chips >= 8 && setts.edge === 'left' && setts.edgeBack === 'bottom', setts);

  // ── the catalog page: every block once, and a toc that reads the page ──
  await size(1440, 1000);
  await send('Page.navigate', { url: URL.replace(/\/v8\/$/, '/v8/all/') });
  await sleep(3500);
  const cat = JSON.parse(await ev(`(async function(){var w=function(ms){return new Promise(function(r){setTimeout(r,ms)})};
    var n=Object.keys(LRDL8.blocks).length;
    var items=document.querySelectorAll('#cat .cat-item').length;
    var toc=document.querySelector('[data-toc]').querySelectorAll('a').length;
    var secs=document.querySelectorAll('main section[id]').length;
    window.scrollTo(0, document.documentElement.scrollHeight); await w(700);
    var marked=[].filter.call(document.querySelectorAll('[data-toc] a'),function(a){return a.getAttribute('aria-current')==='page'}).map(function(a){return a.textContent});
    var tabs=document.querySelector('[data-tabs]');
    var t2=tabs?tabs.querySelectorAll('[role=tab]')[1]:null;
    if(t2){ t2.click(); await w(100); }
    var tabSel=tabs?[].map.call(tabs.querySelectorAll('[role=tab]'),function(t){return t.getAttribute('aria-selected')}):null;
    var tabVis=tabs?[].filter.call(tabs.querySelectorAll('[role=tabpanel]'),function(x){return !x.hidden}).length:null;
    var cmd=document.querySelector('[data-command]');
    var ci=cmd?cmd.querySelector('input'):null;
    if(ci){ ci.value='theme'; ci.dispatchEvent(new Event('input',{bubbles:true})); await w(80); }
    var cmdVis=cmd?[].filter.call(cmd.querySelectorAll('.cmd-item'),function(x){return !x.hidden}).length:null;
    var st=document.querySelector('[data-stepper]');
    if(st){ st.querySelector('[data-step="1"]').click(); await w(60); }
    var stVal=st?st.querySelector('[data-value]').textContent:null;
    var cmp=document.querySelector('[data-compare]');
    var cr=cmp?cmp.querySelector('input[type=range]'):null;
    if(cr){ cr.value='25'; cr.dispatchEvent(new Event('input',{bubbles:true})); await w(60); }
    var cmpPos=cmp?cmp.style.getPropertyValue('--pos'):null;
    window.scrollTo(0,0); await w(400);
    return JSON.stringify({n:n, items:items, toc:toc, secs:secs, marked:marked, tabSel:tabSel, tabVis:tabVis, cmdVis:cmdVis, stVal:stVal, cmpPos:cmpPos})})()`));
  P('the catalog renders every block once', cat.items === cat.n && cat.n >= 31, { blocks: cat.n, items: cat.items });
  P('the toc reads the page it is on', cat.toc === cat.secs && cat.secs >= 2, { toc: cat.toc, secs: cat.secs });
  P('the toc marks the section you are reading', cat.marked.indexOf('About the catalog') >= 0, cat.marked);
  P('tabs switch their panes', cat.tabSel && cat.tabSel.join() === 'false,true' && cat.tabVis === 1, { sel: cat.tabSel, vis: cat.tabVis });
  P('the command list filters and the stepper counts', cat.cmdVis === 1 && cat.stVal === '3' && cat.cmpPos === '25%', { cmdVis: cat.cmdVis, stVal: cat.stVal, cmpPos: cat.cmpPos });

  P('no page errors', errs.length === 0, errs);
  console.log('FAILS', fails);
  ws.close(); chrome.kill(); process.exit(fails ? 1 : 0);
})().catch(e => { console.error('ERR', e && e.message); try { chrome.kill(); } catch (_) { } process.exit(1); });
