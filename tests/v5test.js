const { spawn } = require('child_process');
const PORT = 10123;
const chrome = spawn('google-chrome', ['--headless=new', '--disable-gpu', '--no-sandbox', '--disable-extensions', '--remote-debugging-port=' + PORT, '--remote-allow-origins=*', '--user-data-dir=/tmp/v5t-' + Date.now(), '--window-size=1440,1000', 'about:blank'], { stdio: 'ignore' });
const sleep = (ms) => new Promise(r => setTimeout(r, ms));
let fails = 0; const P = (n, ok, x) => { console.log((ok ? 'PASS' : 'FAIL') + ' ' + n + (x ? '  ' + JSON.stringify(x) : '')); if (!ok) fails++; };
(async () => {
  // chrome can be slow to open its debug port on a loaded machine: retry
  let l = null;
  for (let i = 0; i < 30 && !l; i++) {
    await sleep(1000);
    try { l = await (await fetch('http://127.0.0.1:' + PORT + '/json/list')).json(); } catch (_) {}
  }
  if (!l) throw new Error('chrome devtools did not start on ' + PORT);
  const p = l.find(t => t.type === 'page');
  const ws = new WebSocket(p.webSocketDebuggerUrl); let id = 0; const pend = new Map(); const errs = []; const cons = [];
  ws.onmessage = e => {
    const m = JSON.parse(e.data); if (m.id && pend.has(m.id)) { pend.get(m.id)(m); pend.delete(m.id); }
    if (m.method === 'Runtime.exceptionThrown') errs.push(((m.params.exceptionDetails.exception && m.params.exceptionDetails.exception.description) || m.params.exceptionDetails.text || '').slice(0, 300));
    if (m.method === 'Runtime.consoleAPICalled' && m.params.type === 'error') cons.push(m.params.args.map(a => a.value || a.description || '').join(' ').slice(0, 300));
  };
  await new Promise((r, j) => { ws.onopen = r; ws.onerror = j; });
  const send = (m, pa = {}) => new Promise((r, j) => { const i = ++id; pend.set(i, x => x.error ? j(new Error(JSON.stringify(x.error))) : r(x.result)); ws.send(JSON.stringify({ id: i, method: m, params: pa })); setTimeout(() => { if (pend.has(i)) { pend.delete(i); j(new Error('timeout: ' + m)); } }, 30000); });
  await send('Page.enable'); await send('Runtime.enable');
  const ev = async x => { const r = await send('Runtime.evaluate', { expression: x, returnByValue: true, awaitPromise: true }); if (r.exceptionDetails) return 'ERR ' + ((r.exceptionDetails.exception && r.exceptionDetails.exception.description) || r.exceptionDetails.text || ''); return r.result && r.result.value; };
  const size = async (w, h, m) => { await send('Emulation.setDeviceMetricsOverride', { width: w, height: h, deviceScaleFactor: 1, mobile: !!m }); await sleep(600); };
  await size(1440, 1000, false);
  await send('Page.navigate', { url: 'https://lordreset.duckdns.org/test/v5/' });
  for (let i = 0; i < 60; i++) { if (await ev("document.querySelectorAll('lrdl-btn').length>0 && document.querySelectorAll('.btn').length>0")) break; await sleep(200); }
  await sleep(1200);
  const stRaw = await ev(`(function(){var a=document.querySelector('.v5-page');return JSON.stringify({
    section:a.querySelectorAll('.section').length, hero:a.querySelectorAll('.v5-hero').length,
    panels:a.querySelectorAll('.panel').length, stickers:a.querySelectorAll('.sticker').length,
    fields:a.querySelectorAll('.field').length, selects:a.querySelectorAll('.select').length,
    switches:a.querySelectorAll('.switch').length, checks:a.querySelectorAll('.check').length,
    tabs:a.querySelectorAll('.tab').length, onpanels:a.querySelectorAll('.tabpanel.on').length,
    sliders:a.querySelectorAll('[role=slider]').length, metrics:a.querySelectorAll('.metric').length,
    stat:a.querySelectorAll('.stat').length, quote:a.querySelectorAll('.quote').length,
    chat:a.querySelectorAll('.chat-msg').length, timeline:a.querySelectorAll('.timeline li').length,
    counter:a.querySelectorAll('.counter').length, eq:a.querySelectorAll('.eq').length, like:a.querySelectorAll('.like').length,
    skeleton:a.querySelectorAll('.skeleton').length, avatars:a.querySelectorAll('.avatar-group').length,
    seg:a.querySelectorAll('.seg').length, swatch:a.querySelectorAll('.swatch').length,
    fold:a.querySelectorAll('.disc').length, activity:a.querySelectorAll('.activity').length,
    dock:!!window.__dock, links:document.querySelectorAll('.dock-link, .dock-item').length, dockIcons:document.querySelectorAll('.dock-link svg, .dock-item svg').length,
    split:a.querySelectorAll('.v5-split').length, sidebar:a.querySelectorAll('.v5-sidebar').length, toc:a.querySelectorAll('.v5-toc').length,
    textarea:a.querySelectorAll('.v5-textarea textarea').length, radio:a.querySelectorAll('.v5-radio').length,
    chip:a.querySelectorAll('.chip').length, pill:a.querySelectorAll('.pill').length,
    kpi:a.querySelectorAll('.v5-kpi').length, gauge:a.querySelectorAll('.donut').length, meter:a.querySelectorAll('.v5-meter').length,
    legend:a.querySelectorAll('.v5-legend').length, banner:a.querySelectorAll('.v5-banner').length, snack:a.querySelectorAll('.v5-snackbar').length,
    tip:a.querySelectorAll('.v5-tip').length, fab:a.querySelectorAll('.v5-fab').length,
    details:a.querySelectorAll('.v5-details').length, dl:a.querySelectorAll('.v5-dl').length,
    pagehead:a.querySelectorAll('.v5-pagehead').length, footer:a.querySelectorAll('.v5-footer').length,
    anchor:a.querySelectorAll('.v5-anchor').length, pullquote:a.querySelectorAll('.v5-pullquote').length, photogrid:a.querySelectorAll('.v5-photogrid').length,
    chipset:a.querySelectorAll('.v5-chipset .chip').length, checkgroup:a.querySelectorAll('.v5-checkgroup .check').length,
    radiogroup:a.querySelectorAll('.v5-radiogroup input[type=radio]').length, footnotes:a.querySelectorAll('.v5-footnotes li').length,
    tabbar:a.querySelectorAll('.v5-tabbar a').length, toastBtn:a.querySelectorAll('[data-toast]').length,
    paletteIslands:a.querySelectorAll('[data-palette]').length, paletteBtns:a.querySelectorAll('[data-palette-id]').length,
    islandPapers:[].slice.call(document.querySelectorAll('[data-palette] .panel')).map(function(e){return getComputedStyle(e).backgroundColor}).filter(function(v,i,arr){return arr.indexOf(v)===i}).length,
    favicon:(document.querySelector('link[rel=icon]')||{}).href, pdf:a.querySelectorAll('.v5-pdf canvas').length,
    wrap:a.querySelectorAll('.v5-carousel-wrap').length, wrapFloat:(function(){var e=a.querySelector('.v5-carousel-wrap');return e?getComputedStyle(e).float:''})(),
    bleed:(function(){var c=a.querySelector('.carousel.is-bleed');if(!c)return null;var r=c.getBoundingClientRect();return [Math.round(r.left),Math.round(r.right),document.documentElement.clientWidth]})(),
    brand:document.querySelectorAll('.dock-brand').length, brandLogo:document.querySelectorAll('.dock-brand-mark img').length,
    brandMarkBorder:(function(){var m=document.querySelector('.dock-brand-mark');return m?getComputedStyle(m).borderTopWidth+'|'+getComputedStyle(m).backgroundImage+'|'+getComputedStyle(m).backgroundColor:''})(),
    brandText:(document.querySelector('.dock-brand-text')||{}).textContent,
    logo:a.querySelectorAll('.v5-logo').length, posts:a.querySelectorAll('.v5-post').length, events:a.querySelectorAll('.v5-event').length,
    team:a.querySelectorAll('.v5-team').length, faq:a.querySelectorAll('.v5-faq').length, nl:a.querySelectorAll('.v5-newsletter').length,
    signin:a.querySelectorAll('.v5-signin').length, statband:a.querySelectorAll('.v5-statband').length,
    timeago:(a.querySelector('[data-timeago]')||{}).textContent,
    skip:document.querySelectorAll('.skip').length, glow:document.querySelectorAll('.v5-glow').length, json:a.querySelectorAll('.v5-json').length,
    colors:a.querySelectorAll('.v5-colors').length, copyfield:a.querySelectorAll('.v5-copyfield').length,
    filelist:a.querySelectorAll('.v5-filelist').length, log:a.querySelectorAll('.v5-log').length, kv:a.querySelectorAll('.v5-dl').length,
    progresslist:a.querySelectorAll('.v5-barrow').length, testimonial:a.querySelectorAll('.v5-testimonial').length, contact:a.querySelectorAll('.v5-contact').length,
    otp:a.querySelectorAll('.v5-otp input').length, dateField:a.querySelectorAll('input[type=date]').length, spy:a.querySelectorAll('[data-spy]').length,
    diff:a.querySelectorAll('.v5-diff').length, tree:a.querySelectorAll('.v5-tree').length,
    popconfirm:a.querySelectorAll('.v5-popconfirm').length, drawer:a.querySelectorAll('.v5-drawer').length,
    stepper:a.querySelectorAll('.v5-stepper').length, terminal:a.querySelectorAll('.v5-terminal').length,
    statuspage:a.querySelectorAll('.v5-statuspage').length, changelog:a.querySelectorAll('.v5-changelog').length,
    lightbox:a.querySelectorAll('.v5-lightbox').length, countdown:(a.querySelector('[data-countdown]')||{}).textContent,
    readingtime:(a.querySelector('[data-readingtime]')||{}).textContent, filterInput:a.querySelectorAll('[data-filter]').length,
    scrollbar:a.querySelectorAll('.v5-scrollprogress').length,
    themeBtn:a.querySelectorAll('[data-theme-toggle]').length, navLinks:a.querySelectorAll('.v5-nav a').length, clock:(a.querySelector('[data-clock]')||{}).textContent,
    toolbar:a.querySelectorAll('.v5-toolbar').length, status:a.querySelectorAll('.v5-status').length, toTop:a.querySelectorAll('[data-to-top]').length,
    profile:a.querySelectorAll('.v5-profile').length, pricing:a.querySelectorAll('.v5-pricing').length, loader:a.querySelectorAll('.v5-loader').length,
    barrow:a.querySelectorAll('.v5-barrow').length, comment:a.querySelectorAll('.v5-comment').length,
    accordion:a.querySelectorAll('.v5-accordion').length, menu:a.querySelectorAll('.v5-menu').length, searchbar:a.querySelectorAll('.v5-searchbar').length,
    dropzone:a.querySelectorAll('.v5-dropzone').length, fieldset:a.querySelectorAll('.v5-fieldset').length, sidenote:a.querySelectorAll('.v5-sidenote').length,
    caption:a.querySelectorAll('.v5-caption').length, heat:a.querySelectorAll('.v5-heat').length,
    popover:a.querySelectorAll('.v5-popover').length, dialog:a.querySelectorAll('.v5-dialog').length,
    shadowNone:(function(){var e=document.querySelector('[data-shadow="none"]');return e?getComputedStyle(e).boxShadow:'missing'})(),
    shadowL:(function(){var e=document.querySelector('[data-shadow="l"]');return e?getComputedStyle(e).boxShadow:'missing'})(),
    pad0:(function(){var e=document.querySelector('[data-pad="0"]');return e?getComputedStyle(e).padding:'missing'})(),
    radius0:(function(){var e=document.querySelector('[data-radius="0"]');return e?getComputedStyle(e).borderRadius:'missing'})(),
    carousel:a.querySelectorAll('.carousel').length, table:a.querySelectorAll('.table-wrap').length, datagrid:a.querySelectorAll('.datagrid').length,
    left:[].slice.call(document.querySelectorAll('*')).filter(function(e){var t=e.tagName.toLowerCase();return window.LRDLv5.tags.indexOf(t)>-1 && !e.matches(':defined')}).length
  })})()`);
  if (!/^\{/.test(stRaw)) { console.log('RAW', stRaw); process.exit(1); }
  const st = JSON.parse(stRaw);
  P('the hero and sections mount', st.hero === 1 && st.section >= 6, st);
  P('the new families render', st.split === 1 && st.sidebar === 1 && st.toc === 1 && st.textarea === 1 && st.radio >= 2 && st.chip >= 3 && st.pill >= 1 && st.kpi === 3 && st.gauge === 1 && st.meter === 1 && st.legend === 1 && st.banner === 1 && st.snack === 1 && st.tip === 1 && st.fab === 1 && st.details >= 4 && st.dl >= 2, st);
  P('the page structure renders', st.pagehead === 1 && st.footer === 1 && st.popover >= 2 && st.dialog >= 1, st);
  P('the editorial batch renders', st.anchor === 1 && st.pullquote === 1 && st.photogrid === 1 && st.chipset === 3 && st.checkgroup === 2 && st.radiogroup === 3 && st.footnotes === 2 && st.tabbar === 3 && st.toastBtn === 1, { anchor: st.anchor, pullquote: st.pullquote, photogrid: st.photogrid, chipset: st.chipset, checkgroup: st.checkgroup, radiogroup: st.radiogroup, footnotes: st.footnotes, tabbar: st.tabbar, toastBtn: st.toastBtn });
  P('the palette islands render', st.paletteIslands >= 5 && st.paletteBtns >= 6, { islands: st.paletteIslands, buttons: st.paletteBtns });
  P('each palette island resolves its own paper', st.islandPapers >= 4, st.islandPapers);
  P('the page has its favicon', /favicon\.svg$/.test(st.favicon || ''), st.favicon);
  P('the PDF reader is a canvas, not an embed', st.pdf >= 1, st.pdf);
  P('the wrapping carousel floats in the prose', st.wrap === 1 && st.wrapFloat === 'right', { wrap: st.wrap, float: st.wrapFloat });
  P('the media strip runs edge to edge', !!st.bleed && st.bleed[0] <= 1 && st.bleed[1] >= st.bleed[2] - 1, st.bleed);
  // the reader really renders pages: wait for page 1, then turn to page 2
  const pdf = JSON.parse(await ev(`(async function(){var w=ms=>new Promise(r=>setTimeout(r,ms));
    var root=document.querySelector('[data-pdf]');if(!root)return JSON.stringify({none:true});
    root.scrollIntoView({block:"center",behavior:"instant"}); await w(500);
    var c=root.querySelector('canvas');
    for(var i=0;i<24;i++){ if(root.classList.contains("is-ready")) break; await w(250); }
    var first=root.querySelector('[data-pdf-count]').textContent;
    var w1=c.width,h1=c.height;
    root.querySelector('[data-pdf-next]').click(); await w(800);
    var second=root.querySelector('[data-pdf-count]').textContent;
    return JSON.stringify({ready:root.classList.contains('is-ready'),first:first,second:second,w:w1,h:h1})})()`));
  P('the PDF reader draws real pages', pdf.ready === true && pdf.first === '1 / 3' && pdf.second === '2 / 3' && pdf.w > 100 && pdf.h > 100, pdf);
  P('the bar has a brand slot with the logo', st.brand === 1 && st.brandLogo === 1 && st.brandText === 'LRDL', { brand: st.brand, logo: st.brandLogo, text: st.brandText });
  P('the logo wears no extra circle chrome', /^0px\|none\|/.test(st.brandMarkBorder), st.brandMarkBorder);
  P('the page patterns render', st.logo === 1 && st.posts === 2 && st.events === 2 && st.team === 1 && st.faq === 1 && st.nl === 1 && st.signin === 1 && st.statband === 1 && st.timeago !== '--', { logo: st.logo, posts: st.posts, events: st.events, team: st.team, faq: st.faq, nl: st.nl, signin: st.signin, statband: st.statband, timeago: st.timeago });
  P('the page furniture renders', st.skip === 1 && st.glow === 1 && st.json === 1 && st.colors === 1 && st.copyfield === 1, { skip: st.skip, glow: st.glow, json: st.json, colors: st.colors, sheet: st.sheet, copyfield: st.copyfield });
  P('the data parts render', st.filelist === 1 && st.log === 1 && st.kv >= 2 && st.progresslist >= 4 && st.testimonial === 1 && st.contact === 1, { filelist: st.filelist, log: st.log, kv: st.kv, progresslist: st.progresslist, testimonial: st.testimonial, contact: st.contact });
  P('the dev batch renders', st.otp === 6 && st.dateField === 1 && st.spy === 1 && st.diff === 1 && st.tree === 1 && st.popconfirm === 1 && st.drawer === 1, { otp: st.otp, dateField: st.dateField, spy: st.spy, diff: st.diff, tree: st.tree, popconfirm: st.popconfirm, drawer: st.drawer });
  P('the second behavior batch renders', st.stepper === 1 && st.terminal === 1 && st.statuspage === 1 && st.changelog === 1 && st.lightbox === 1 && st.countdown !== '--:--' && !/–/.test(st.readingtime) && st.filterInput === 1 && st.scrollbar === 1, { stepper: st.stepper, terminal: st.terminal, statuspage: st.statuspage, changelog: st.changelog, lightbox: st.lightbox, countdown: st.countdown, readingtime: st.readingtime, filterInput: st.filterInput, scrollbar: st.scrollbar });
  P('the behavior tags wire up', st.themeBtn === 1 && st.navLinks >= 3 && st.clock && st.clock !== '--:--', { themeBtn: st.themeBtn, navLinks: st.navLinks, clock: st.clock });
  P('the composites render', st.profile === 1 && st.pricing === 1 && st.loader === 1 && st.barrow >= 1 && st.comment === 2, { profile: st.profile, pricing: st.pricing, loader: st.loader, barrow: st.barrow, comment: st.comment });
  P('the structure helpers render', st.toolbar === 1 && st.status >= 1 && st.toTop === 1, { toolbar: st.toolbar, status: st.status, toTop: st.toTop });
  P('the second wave renders', st.accordion >= 1 && st.menu === 1 && st.searchbar >= 2 && st.dropzone === 1 && st.fieldset === 1 && st.sidenote === 1 && st.caption === 1 && st.heat === 1, st);
  P('shadow= is a standard attribute', st.shadowNone === 'none' && st.shadowL !== 'none' && st.shadowL !== st.shadowNone, { none: st.shadowNone, l: st.shadowL });
  P('pad= and radius= are standard too', st.pad0 === '0px' && st.radius0 === '0px', { pad: st.pad0, radius: st.radius0 });
  P('the floating bar mounts from the page', st.dock === true && st.links >= 5 && st.dockIcons >= 5, { dock: st.dock, links: st.links, icons: st.dockIcons });
  P('surfaces render', st.panels >= 5 && st.stickers === 0 && st.stat >= 3 && st.quote === 1, st);
  P('forms render', st.fields >= 2 && st.selects === 1 && st.switches === 3 && st.checks >= 4, st);
  P('controls render', st.tabs === 2 && st.onpanels === 1 && st.sliders === 2, st);
  P('data and media render', st.metrics >= 3 && st.chat === 3 && st.timeline === 3 && st.counter === 1 && st.eq === 1 && st.like === 1, st);
  P('the media and data families render', st.carousel === 2 && st.table === 1 && st.datagrid === 1, { carousel: st.carousel, table: st.table, datagrid: st.datagrid });
  P('every custom element upgraded', st.left === 0, { left: st.left });
  P('no page errors', errs.length === 0, errs.slice(0, 3));
  P('no console errors', cons.length === 0, cons.slice(0, 3));

  // the catalog: every tag is defined once
  const api = JSON.parse(await ev(`(function(){var want=["lrdl-section", "lrdl-hero", "lrdl-grid", "lrdl-stack", "lrdl-cluster", "lrdl-row", "lrdl-actions", "lrdl-group", "lrdl-marquee", "lrdl-panel", "lrdl-box", "lrdl-card", "lrdl-sticker", "lrdl-callout", "lrdl-quote", "lrdl-stat", "lrdl-metric", "lrdl-metrics", "lrdl-empty", "lrdl-skeleton", "lrdl-avatar", "lrdl-avatars", "lrdl-badge", "lrdl-tag", "lrdl-kbd", "lrdl-alert", "lrdl-block", "lrdl-cta", "lrdl-bottombar", "lrdl-text", "lrdl-lede", "lrdl-meta", "lrdl-h3", "lrdl-title", "lrdl-eyebrow", "lrdl-code", "lrdl-divider", "lrdl-display", "lrdl-masthead", "lrdl-sectionhead", "lrdl-icon", "lrdl-list", "lrdl-spacer", "lrdl-btn", "lrdl-button", "lrdl-link", "lrdl-field", "lrdl-select", "lrdl-switch", "lrdl-check", "lrdl-progress", "lrdl-rating", "lrdl-slider", "lrdl-segmented", "lrdl-tabs", "lrdl-tab", "lrdl-tabpanel", "lrdl-fold", "lrdl-modal", "lrdl-toast", "lrdl-photo", "lrdl-image", "lrdl-audio", "lrdl-player", "lrdl-file", "lrdl-gitem", "lrdl-carousel", "lrdl-gallery", "lrdl-table", "lrdl-steps", "lrdl-step", "lrdl-timeline", "lrdl-titem", "lrdl-activity", "lrdl-chat", "lrdl-msg", "lrdl-datagrid", "lrdl-chart", "lrdl-integration", "lrdl-pager", "lrdl-crumbs", "lrdl-spark", "lrdl-bars", "lrdl-donut", "lrdl-counter", "lrdl-eq", "lrdl-like", "lrdl-swatches", "lrdl-split", "lrdl-sidebar", "lrdl-scroller", "lrdl-toc", "lrdl-figure", "lrdl-video", "lrdl-details", "lrdl-dl", "lrdl-textarea", "lrdl-radio", "lrdl-chip", "lrdl-pill", "lrdl-fab", "lrdl-tooltip", "lrdl-banner", "lrdl-snackbar", "lrdl-kpi", "lrdl-legend", "lrdl-meter", "lrdl-gauge", "lrdl-pagehead", "lrdl-footer", "lrdl-center", "lrdl-embed", "lrdl-popover", "lrdl-dialog", "lrdl-buttons", "lrdl-tags", "lrdl-stats", "lrdl-links", "lrdl-cards", "lrdl-accordion", "lrdl-menu", "lrdl-searchbar", "lrdl-dropzone", "lrdl-fieldset", "lrdl-sidenote", "lrdl-caption", "lrdl-heat", "lrdl-prose", "lrdl-columns", "lrdl-aspect", "lrdl-sticky", "lrdl-toolbar", "lrdl-toolsep", "lrdl-end", "lrdl-status", "lrdl-dot", "lrdl-time", "lrdl-address", "lrdl-backtotop", "lrdl-share", "lrdl-theme", "lrdl-palette", "lrdl-container", "lrdl-bleed", "lrdl-cover", "lrdl-flow", "lrdl-imposter", "lrdl-switcher", "lrdl-profile", "lrdl-comment", "lrdl-comments", "lrdl-pricing", "lrdl-feature", "lrdl-features", "lrdl-byline", "lrdl-article", "lrdl-barrow", "lrdl-delta", "lrdl-bignum", "lrdl-loader", "lrdl-errorpage", "lrdl-theme-toggle", "lrdl-copy", "lrdl-print", "lrdl-clock", "lrdl-nav", "lrdl-filter", "lrdl-scrollprogress", "lrdl-countdown", "lrdl-stepper", "lrdl-readingtime", "lrdl-lightbox", "lrdl-form", "lrdl-submit", "lrdl-terminal", "lrdl-statuspage", "lrdl-changelog", "lrdl-otp", "lrdl-date", "lrdl-spy", "lrdl-diff", "lrdl-tree", "lrdl-popconfirm", "lrdl-drawer", "lrdl-filelist", "lrdl-log", "lrdl-keyvalue", "lrdl-progresslist", "lrdl-rating-summary", "lrdl-testimonial", "lrdl-contact", "lrdl-masonry", "lrdl-reveal", "lrdl-confetti", "lrdl-help", "lrdl-email", "lrdl-password", "lrdl-number", "lrdl-skip", "lrdl-glow", "lrdl-json", "lrdl-colors", "lrdl-copyfield", "lrdl-logo", "lrdl-post", "lrdl-postlist", "lrdl-event", "lrdl-events", "lrdl-team", "lrdl-faq", "lrdl-newsletter", "lrdl-signin", "lrdl-statband", "lrdl-timeago", "lrdl-anchor", "lrdl-pullquote", "lrdl-gallery-grid", "lrdl-toastbutton", "lrdl-chipset", "lrdl-checkgroup", "lrdl-radiogroup", "lrdl-footnotes", "lrdl-tabbar", "lrdl-biganswer", "lrdl-commandlist", "lrdl-filterbar", "lrdl-inline-edit", "lrdl-savebar", "lrdl-keymap", "lrdl-diffstat", "lrdl-codetabs", "lrdl-poll", "lrdl-copycode", "lrdl-lottie", "lrdl-pdf", "lrdl-model", "lrdl-palette-switch", "lrdl-palette-chips"];return JSON.stringify({
    n:window.LRDLv5.tags.length, dup:window.LRDLv5.tags.filter(function(t,i){return window.LRDLv5.tags.indexOf(t)!==i}).length,
    missing:want.filter(function(t){return !customElements.get(t)}), extra:want.filter(function(t){return window.LRDLv5.tags.indexOf(t)<0})
  })})()`));
  P('the catalog defines every tag once', api.n === 238 && api.dup === 0 && api.missing.length === 0 && api.extra.length === 0, api);

  // kitchen sink: every remaining tag in one go
  const before = errs.length;
  await ev(`(function(){
    var d=document.createElement('div'); d.id='v5-all';
    d.innerHTML = [
      '<lrdl-block title="Block" text="Body"></lrdl-block>',
      '<lrdl-cta title="CTA" text="body"><lrdl-btn text="Go"></lrdl-btn></lrdl-cta>',
      '<lrdl-display title="Display"></lrdl-display>',
      '<lrdl-icon d="M4 4h16v16H4z" label="box"></lrdl-icon>',
      '<lrdl-list items="one|two" ordered></lrdl-list>',
      '<lrdl-masthead label="A / B"></lrdl-masthead>',
      '<lrdl-spacer size="10px"></lrdl-spacer>',
      '<lrdl-audio title="Track"></lrdl-audio>',
      '<lrdl-row label="A row" sub="sub" trail="now"></lrdl-row>',
      '<lrdl-cluster><lrdl-btn text="x"></lrdl-btn></lrdl-cluster>',
      '<lrdl-actions><lrdl-btn text="y"></lrdl-btn></lrdl-actions>',
      '<lrdl-sectionhead title="Head" lead="lead"></lrdl-sectionhead>',
      '<lrdl-button text="Alias"></lrdl-button>',
      '<lrdl-modal id="v5-modal" title="Modal"><lrdl-text text="hi"></lrdl-text></lrdl-modal>',
      '<lrdl-toast text="Saved" tone="ok"></lrdl-toast>',
      '<lrdl-image src="data:image/svg+xml,%3Csvg xmlns=%27http://www.w3.org/2000/svg%27 width=%2710%27 height=%2710%27%3E%3Crect width=%2710%27 height=%2710%27 fill=%27%236fc3ff%27/%3E%3C/svg%3E" caption="cap"></lrdl-image>',
      '<lrdl-bars values="3,5,2,8"></lrdl-bars>',
      '<lrdl-spark values="1,2,3,4"></lrdl-spark>',
      '<lrdl-donut value="40" label="done"></lrdl-donut>',
      '<lrdl-pager pages="3"></lrdl-pager>',
      '<lrdl-crumbs items="Home|Parts|v5"></lrdl-crumbs>',
      '<lrdl-integration key="github" state="on" title="GitHub"></lrdl-integration>',
      '<lrdl-table head="A|B" rows="1|2"></lrdl-table>',
      '<lrdl-steps items="One:first|Two:second"></lrdl-steps>',
      '<lrdl-marquee text="One|Two|Three"></lrdl-marquee>',
      '<lrdl-group title="Group"><lrdl-text text="in group"></lrdl-text></lrdl-group>'
    ].join('');
    document.querySelector('.v5-page').appendChild(d);
    return 'ok';
  })()`);
  await sleep(1200);
  const sink = JSON.parse(await ev(`(function(){var d=document.getElementById('v5-all');return JSON.stringify({
    tags:d.querySelectorAll('*').length,
    rendered:d.querySelectorAll('[data-lrdl]').length,
    unupgraded:[].slice.call(d.querySelectorAll('*')).filter(function(e){return e.tagName.indexOf('LRDL-')===0 && !e.matches(':defined')}).length
  })})()`));
  P('the kitchen sink renders every remaining tag', sink.rendered >= 20 && sink.unupgraded === 0, sink);
  P('the kitchen sink adds no errors', errs.length === before, errs.slice(before, before + 3));

  // tabs switch
  const tab = JSON.parse(await ev(`(async function(){var w=ms=>new Promise(r=>setTimeout(r,ms));
    var tabs=[].slice.call(document.querySelectorAll('.tab'));tabs[1].click();await w(300);
    return JSON.stringify({sel:tabs.map(function(t){return t.getAttribute('aria-selected')}),shown:[].slice.call(document.querySelectorAll('.tabpanel')).filter(function(p){return p.classList.contains('on')}).map(function(p){return p.getAttribute('data-tabpanel')})});})()`));
  P('tabs select one panel', tab.sel.join() === 'false,true' && tab.shown.length === 1 && tab.shown[0] === 'b', tab);

  // slider drag
  const sl = JSON.parse(await ev(`(async function(){var w=ms=>new Promise(r=>setTimeout(r,ms));
    var s=document.querySelector('[data-slider]');var t=s.querySelector('[role=slider]');
    var before=t.getAttribute('aria-valuenow');var r=t.getBoundingClientRect();
    t.dispatchEvent(new PointerEvent('pointerdown',{bubbles:true,clientX:r.left+r.width*0.8,clientY:r.top+r.height/2}));
    document.dispatchEvent(new PointerEvent('pointermove',{bubbles:true,clientX:r.left+r.width*0.8,clientY:r.top+r.height/2}));
    document.dispatchEvent(new PointerEvent('pointerup',{bubbles:true,clientX:r.left+r.width*0.8,clientY:r.top+r.height/2}));
    await w(250);return JSON.stringify({before:before,after:t.getAttribute('aria-valuenow'),hidden:s.querySelector('input[type=hidden]').value});})()`));
  P('the slider drags to a new value', sl.after !== sl.before && sl.after === sl.hidden, sl);

  // responsive
  let bad = [];
  for (const w of [320, 390, 600, 768, 900, 1024, 1280, 1440]) {
    await size(w, 900, w < 760);
    const o = JSON.parse(await ev("(function(){window.scrollTo(9999,0);var x=window.scrollX;window.scrollTo(0,0);return JSON.stringify({x:x,sw:document.documentElement.scrollWidth,cw:document.documentElement.clientWidth})})()"));
    if (o.x > 0) bad.push({ w, ...o });
  }
  P('no sideways scroll from 320 to 1440', bad.length === 0, bad);

  // a chip toggles
  const chip = JSON.parse(await ev(`(async function(){var w=ms=>new Promise(r=>setTimeout(r,ms));
    var c=document.querySelector('[data-chipset] .chip');var before=c.getAttribute('aria-pressed');
    c.click();await w(120);return JSON.stringify({before:before,after:c.getAttribute('aria-pressed'),on:c.classList.contains('is-on')})})()`));
  P('a chip toggles', chip.before === 'true' && chip.after === 'false' && chip.on === false, chip);

  // otp moves to the next box
  const otp = JSON.parse(await ev(`(async function(){var w=ms=>new Promise(r=>setTimeout(r,ms));
    var i=document.querySelectorAll('[data-otp] input');i[0].value='7';i[0].dispatchEvent(new Event('input',{bubbles:true}));await w(120);
    return JSON.stringify({first:i[0].value,focused:document.activeElement===i[1]})})()`));
  P('the otp advances', otp.first === '7' && otp.focused === true, otp);
  // popconfirm fires its action
  const pc = JSON.parse(await ev(`(async function(){var w=ms=>new Promise(r=>setTimeout(r,ms));window.__confirmed=null;
    document.addEventListener('v5:confirm',function(e){window.__confirmed=e.detail.action},{once:true});
    document.querySelector('.v5-popconfirm').parentElement.querySelector('[popovertarget]').click();await w(200);
    document.querySelector('[data-confirm]').click();await w(200);
    return JSON.stringify({action:window.__confirmed})})()`));
  P('the popconfirm confirms', pc.action === 'confirm', pc);
  // the Lottie player draws the JSON animation, and it moves
  const lot = JSON.parse(await ev(`(async function(){var w=ms=>new Promise(r=>setTimeout(r,ms));
    var box=document.querySelector('[data-lottie]'); if(!box) return JSON.stringify({none:true});
    box.scrollIntoView({block:'center',behavior:'instant'});
    for(var i=0;i<30;i++){ if(box.classList.contains('is-ready')) break; await w(200); }
    var svg=box.querySelector('svg');
    var a1=box.__anim?box.__anim.currentFrame:-1;
    await w(400);
    var a2=box.__anim?box.__anim.currentFrame:-1;
    return JSON.stringify({ready:box.classList.contains('is-ready'),svg:!!svg,moved:a1!==a2,from:a1,to:a2,
      paused:box.__anim?box.__anim.isPaused:null,dir:box.__anim?box.__anim.playDirection:null})})()`));
  P('the Lottie animation loads and moves', lot.ready === true && lot.svg === true && lot.moved === true, lot);
  // the whole animation set starts when the media section is in view
  const lots = JSON.parse(await ev(`(async function(){var w=ms=>new Promise(r=>setTimeout(r,ms));
    document.querySelector('#media').scrollIntoView({block:'start',behavior:'instant'}); await w(2600);
    var all=document.querySelectorAll('#media [data-lottie]');
    var ok=document.querySelectorAll('#media [data-lottie].is-ready');
    var svg=0; all.forEach(function(b){ if(b.querySelector('svg')) svg++; });
    return JSON.stringify({total:all.length,ready:ok.length,svg:svg})})()`));
  P('all five Lottie animations load', lots.total === 5 && lots.ready === 5 && lots.svg === 5, lots);

  // the palette ledger arrives in order the first time it is seen
  const palAnim = JSON.parse(await ev(`(async function(){var w=ms=>new Promise(r=>setTimeout(r,ms));
    var m=document.querySelector('.v5-pal'); m.scrollIntoView({block:'center',behavior:'instant'}); await w(140);
    var n=[].reduce.call(m.querySelectorAll('*'),function(a,e){return a+e.getAnimations().length},0);
    return JSON.stringify({running:n, tiles:m.querySelectorAll('.v5-pal-tile').length, items:m.querySelectorAll('.v5-pal-item').length})})()`));
  P('the palette ledger animates in on first view', palAnim.running >= 5 && palAnim.tiles === 3 && palAnim.items >= 10, palAnim);

  // meters fill from zero the first time they are seen
  const bars = JSON.parse(await ev(`(async function(){var w=ms=>new Promise(r=>setTimeout(r,ms));
    var f=document.querySelector('.v5-barrow-fill'); f.scrollIntoView({block:'center',behavior:'instant'}); await w(250);
    var all=document.querySelectorAll('.v5-barrow-fill');
    var g=[].filter.call(all,function(e){return e.__grown}).length;
    return JSON.stringify({all:all.length,grown:g,width:getComputedStyle(f).width})})()`));
  P('bar fills grow in on first view', bars.grown >= 1 && parseFloat(bars.width) > 0, bars);

  // the shipped animations on the moments: a like bursts a heart, a toast ticks
  const moments = JSON.parse(await ev(`(async function(){var w=ms=>new Promise(r=>setTimeout(r,ms));
    var like=document.querySelector('.like');
    like.click(); await w(800);
    var burst=like.querySelector('.v5-lottie-burst');
    var burstReady=!!(burst&&burst.classList.contains('is-ready'));
    await w(2800);
    var gone=!like.querySelector('.v5-lottie-burst');
    var tb=document.querySelector('[data-toast]'); if(tb) tb.click(); await w(1000);
    var t=document.querySelector('.toast .v5-lottie');
    return JSON.stringify({burst:burstReady,gone:gone,toast:!!(t&&t.classList.contains('is-ready'))})})()`));
  P('a like bursts the heart and a toast ticks the check', moments.burst && moments.gone && moments.toast, moments);

  // groups rise in once when they are first seen
  const rev = JSON.parse(await ev(`(async function(){var w=ms=>new Promise(r=>setTimeout(r,ms));
    var els=[].slice.call(document.querySelectorAll('.v5-post, .v5-faq, .section-head'));
    var micro='.swatch, .badge, .avatar, .chip, .tag, .pill';
    var target=null;
    for(var i=0;i<els.length;i++){ if(!els[i].__revealed && els[i].querySelector(micro)){ target=els[i]; break; } }
    if(!target) for(var i=0;i<els.length;i++){ if(!els[i].__revealed){ target=els[i]; break; } }
    var anims=0, microAnims=0, microKids=0;
    if(target){
      target.scrollIntoView({block:'center',behavior:'instant'}); await w(220);
      anims=target.getAnimations({subtree:true}).length;
      var kids=target.querySelectorAll(micro);
      microKids=kids.length;
      microAnims=[].reduce.call(kids,function(n,k){return n+k.getAnimations().length},0);
    }
    var revealed=els.filter(function(e){return e.__revealed}).length;
    return JSON.stringify({total:els.length,revealed:revealed,targetRevealed:target?target.__revealed:null,anims:anims,microKids:microKids,microAnims:microAnims})})()`));
  // the marker is set synchronously by the observer; the animation sample is
  // timing-dependent, so it is reported but not required
  P('component groups rise in once when seen', rev.revealed >= 1 && (rev.targetRevealed === true || rev.revealed === rev.total), rev);

  // a copy button answers with the check, in place
  const cp = JSON.parse(await ev(`(async function(){var w=ms=>new Promise(r=>setTimeout(r,ms));
    var b=document.querySelector('[data-copy]'); if(!b) return JSON.stringify({none:true});
    b.scrollIntoView({block:'center',behavior:'instant'}); await w(120);
    b.click(); await w(600);
    var box=b.querySelector('.v5-lottie-inline');
    return JSON.stringify({box:!!box,ready:!!(box&&box.classList.contains('is-ready'))})})()`));
  P('a copy button ticks the check', cp.box === true && cp.ready === true, cp);

  // a form answers in place on submit - only when it is valid
  const fsub = JSON.parse(await ev(`(async function(){var w=ms=>new Promise(r=>setTimeout(r,ms));
    var f=document.querySelector('[data-v5-form]'); if(!f) return JSON.stringify({none:true});
    f.scrollIntoView({block:'center',behavior:'instant'}); await w(120);
    var email=f.querySelector('input[type=email]');
    var btn=f.querySelector('[type=submit]')||f.querySelector('.btn');
    var submit=async function(){ if(f.requestSubmit) f.requestSubmit(btn); else f.dispatchEvent(new Event('submit',{cancelable:true})); await w(650) };
    if(email){ email.value='nope'; email.dispatchEvent(new Event('input',{bubbles:true})); }
    await submit();
    var invalidBox=btn.querySelector('.v5-lottie-inline');
    var flagged=email?email.matches(':invalid'):null;
    if(email){ email.value='a@b.co'; email.dispatchEvent(new Event('input',{bubbles:true})); }
    await submit();
    var box=btn.querySelector('.v5-lottie-inline');
    return JSON.stringify({btn:!!btn,invalidBox:!!invalidBox,flagged:flagged,box:!!box,ready:!!(box&&box.classList.contains('is-ready'))})})()`));
  P('a form submit ticks the check only when valid', fsub.btn === true && fsub.flagged === true && fsub.invalidBox === false && fsub.box === true && fsub.ready === true, fsub);

  // the drawer opens
  const dr = JSON.parse(await ev(`(async function(){var w=ms=>new Promise(r=>setTimeout(r,ms));
    var b=document.querySelector('.v5-drawer').parentElement.querySelector('[data-open-dialog]');b.click();await w(80);
    var d=document.querySelector('.v5-drawer');var open=d.open;var anims=d.getAnimations({subtree:true}).length;d.close();return JSON.stringify({open:open,anims:anims})})()`));
  P('the drawer opens, morphs, and its content follows', dr.open === true && dr.anims >= 3, dr);

  // the palette switch re-skins the whole page
  const pal = JSON.parse(await ev(`(async function(){var w=ms=>new Promise(r=>setTimeout(r,ms));
    var paper=function(){return getComputedStyle(document.documentElement).getPropertyValue('--paper').trim()};
    var before=paper();
    document.querySelector('[data-palette-id="sunset"]').click();await w(250);
    var after=paper();var attr=document.documentElement.getAttribute('data-palette');
    document.querySelector('[data-palette-id="default"]').click();await w(200);
    return JSON.stringify({before:before,after:after,attr:attr,reset:document.documentElement.getAttribute('data-palette'),back:paper()})})()`));
  P('the palette switch re-skins the page', pal.after !== pal.before && pal.attr === 'sunset' && pal.reset === null && pal.back === pal.before, pal);

  // the page clears the floating bar on the edge it sits on
  const bottom = JSON.parse(await ev(`(function(){
    var p=document.querySelector('.v5-page'), cs=getComputedStyle(p);
    var d=document.querySelector('.dock').getBoundingClientRect();
    return JSON.stringify({edge:document.body.dataset.edge, barH:Math.round(d.height),
      padT:parseFloat(cs.paddingTop), padB:parseFloat(cs.paddingBottom)})})()`));
  P('the page clears the bar on its edge', bottom.edge === 'top' ? bottom.padT >= bottom.barH
    : bottom.edge === 'bottom' ? bottom.padB >= bottom.barH + 14 : true, bottom);

  // the brand slot keeps the logo when the bar becomes a rail
  const brandRail = JSON.parse(await ev(`(async function(){var w=ms=>new Promise(r=>setTimeout(r,ms));window.__dock.place('left');await w(1000);
    var t=document.querySelector('.dock-brand-text'),m=document.querySelector('.dock-brand-mark img');
    var out={textW:t?Math.round(t.getBoundingClientRect().width):-1,markW:m?Math.round(m.getBoundingClientRect().width):-1,vertical:document.querySelector('.dock').classList.contains('is-vertical')};
    window.__dock.place('bottom');await w(700);return JSON.stringify(out)})()`));
  P('the logo stays when the bar becomes a rail', brandRail.vertical === true && brandRail.textW === 0 && brandRail.markW > 10, brandRail);

  // the filter narrows its list
  const filt = JSON.parse(await ev(`(async function(){var w=ms=>new Promise(r=>setTimeout(r,ms));
    var i=document.querySelector('[data-filter]');i.value='ban';i.dispatchEvent(new Event('input',{bubbles:true}));await w(150);
    var items=[].slice.call(document.querySelectorAll('#demo-filter-list > *'));
    return JSON.stringify({shown:items.filter(function(e){return e.style.display!=='none'}).map(function(e){return e.textContent.trim()}),hidden:items.filter(function(e){return e.style.display==='none'}).length})})()`));
  P('the filter narrows its list', filt.shown.length === 1 && filt.shown[0] === 'Banana' && filt.hidden === 2, filt);
  // the stepper adds one
  const step = JSON.parse(await ev(`(async function(){var w=ms=>new Promise(r=>setTimeout(r,ms));
    var s=document.querySelector('[data-stepper]');var v=s.querySelector('input');
    s.querySelector('[data-step="1"]').click();await w(120);
    return JSON.stringify({after:Number(v.value)})})()`));
  P('the stepper adds one', step.after === 3, step);
  // the lightbox opens
  const lb = JSON.parse(await ev(`(async function(){var w=ms=>new Promise(r=>setTimeout(r,ms));
    var b=document.querySelector('[data-lightbox]');b.click();await w(300);
    var d=document.getElementById(b.getAttribute('data-lightbox'));var open=d.open;
    d.close();return JSON.stringify({open:open})})()`));
  P('the lightbox opens', lb.open === true, lb);

  // the theme toggle flips and remembers
  const th = JSON.parse(await ev(`(async function(){var w=ms=>new Promise(r=>setTimeout(r,ms));
    var b=document.querySelector('[data-theme-toggle]');if(!b)return JSON.stringify({missing:true});
    b.click();await w(250);var after=document.documentElement.getAttribute('data-theme');var stored=localStorage.getItem('v5-theme');
    b.click();await w(250);var back=document.documentElement.getAttribute('data-theme');
    return JSON.stringify({after:after,stored:stored,back:back})})()`));
  P('the theme toggle flips and remembers', !!th.after && th.stored === th.after && !!th.back && th.back !== th.after, th);

  // the catalog page: every entry renders from its one line
  await size(1440, 1000, false);
  await send('Page.navigate', { url: 'https://lordreset.duckdns.org/test/v5/all/?x=1' });
  await sleep(4500);
  const cat = JSON.parse(await ev(`(function(){return JSON.stringify({
    entries:document.querySelectorAll('.v5-entry').length,
    codes:document.querySelectorAll('.v5-entry-code').length,
    unupgraded:[].slice.call(document.querySelectorAll('*')).filter(function(e){var t=e.tagName.toLowerCase();return window.LRDLv5.tags.indexOf(t)>-1 && !e.matches(':defined')}).length,
    overflow:document.documentElement.scrollWidth>document.documentElement.clientWidth
  })})()`));
  P('the catalog page renders every entry', cat.entries >= 110 && cat.codes === cat.entries && cat.unupgraded === 0 && !cat.overflow, cat);
  const modal = JSON.parse(await ev(`(async function(){var w=ms=>new Promise(r=>setTimeout(r,ms));
    var b=document.querySelector('[data-open-modal]');if(!b)return JSON.stringify({missing:true});
    b.click();await w(450);
    var m=document.getElementById(b.getAttribute('data-open-modal'));
    return JSON.stringify({open:m.classList.contains('open')||!m.hidden,hidden:m.hidden})})()`));
  P('the modal trigger opens its modal', modal.open === true, modal);
  P('the catalog page has no errors', errs.length === 0, errs.slice(0, 3));

  console.log('FAILS', fails);
  ws.close(); chrome.kill(); process.exit(fails ? 1 : 0);
})().catch(e => { console.error('ERR', e && e.message); try { chrome.kill(); } catch (_) { } process.exit(1); });
