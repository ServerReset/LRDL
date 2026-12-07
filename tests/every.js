const { spawn } = require('child_process');
const PORT=11730;
const chrome=spawn('google-chrome',['--headless=new','--disable-gpu','--no-sandbox','--disable-extensions','--hide-scrollbars','--remote-debugging-port='+PORT,'--remote-allow-origins=*','--user-data-dir=/tmp/ev-'+Date.now(),'--window-size=1440,900','about:blank'],{stdio:'ignore'});
const sleep=(ms)=>new Promise(r=>setTimeout(r,ms));
let fails=0;const P=(n,ok,x)=>{console.log((ok?'PASS':'FAIL')+' '+n+(x?'  '+JSON.stringify(x):''));if(!ok)fails++;};
(async()=>{
 await sleep(2500);
 const l=await(await fetch('http://127.0.0.1:'+PORT+'/json/list')).json();
 const p=l.find(t=>t.type==='page');
 const ws=new WebSocket(p.webSocketDebuggerUrl);let id=0;const pend=new Map();const errs=[];
 ws.onmessage=e=>{const m=JSON.parse(e.data);if(m.id&&pend.has(m.id)){pend.get(m.id)(m);pend.delete(m.id);}
   if(m.method==='Runtime.exceptionThrown')errs.push(((m.params.exceptionDetails.exception&&m.params.exceptionDetails.exception.description)||'').slice(0,140));};
 await new Promise((r,j)=>{ws.onopen=r;ws.onerror=j;});
 const send=(m,pa={})=>new Promise((r,j)=>{const i=++id;pend.set(i,x=>x.error?j(new Error(JSON.stringify(x.error))):r(x.result));ws.send(JSON.stringify({id:i,method:m,params:pa}));setTimeout(()=>{if(pend.has(i)){pend.delete(i);j(new Error('t'));}},12000);});
 const ev=async x=>{const r=await send('Runtime.evaluate',{expression:x,returnByValue:true,awaitPromise:true});if(r.exceptionDetails)return 'ERR '+((r.exceptionDetails.exception&&r.exceptionDetails.exception.description)||'');return r.result&&r.result.value;};
 const size=async (w,wait=400)=>{await send('Emulation.setDeviceMetricsOverride',{width:w,height:900,deviceScaleFactor:1,mobile:false});await sleep(wait);};
 await size(1024);
 await send('Page.enable');await send('Runtime.enable');
 await send('Page.navigate',{url:'https://lordreset.duckdns.org/test/'});
 for(let i=0;i<120;i++){if((await ev("document.querySelectorAll('#app .section').length"))>=6)break;await sleep(120);}await sleep(900);
 for (const edge of ['left','right']) {
   if (edge) { await ev("window.__dock.place('"+edge+"')");await sleep(1100); }
   let bad=[];
   const H=await ev("document.body.scrollHeight");
   for(let y=0;y<H-900;y+=420){
     await ev("window.scrollTo(0,"+y+")");await sleep(520);
     const r=JSON.parse(await ev(`(function(){var n=document.querySelector('.dock').getBoundingClientRect();var out=[];
       document.querySelectorAll('#app [data-lrdl], #app .carousel-nav').forEach(function(e){
         if(e.closest('.dock')||e.closest('.v4-hero')||e.hasAttribute('data-bleed')||(e.closest('.is-bleed')&&!e.matches('.carousel-nav'))||e.classList.contains('section-head')||e.classList.contains('rail-hug'))return;
         var b=e.getBoundingClientRect();if(!b.width||b.height<4||b.bottom<=0||b.top>=innerHeight)return;
         var hit=b.bottom>n.top+1&&b.top<n.bottom-1&&(n.left<innerWidth/2?b.left<n.right+1:b.right>n.left-1);
         if(hit&&!(e.__insetX>0))out.push(String(e.className).slice(0,26));
       });return JSON.stringify(out.slice(0,4))})()`));
     if(r.length) bad.push({y,r});
   }
   P(edge+' rail: every component reacts (none sits under it)', bad.length===0, bad.slice(0,2));
 }
 const audit = `(function(){
   var words=[].slice.call(document.querySelectorAll('#app .rfw')).filter(function(w){var r=w.getBoundingClientRect();return r.width>0&&r.height>0&&r.bottom>0&&r.top<innerHeight&&!w.closest('.chart, [data-int]')});
   var comps=[].slice.call(document.querySelectorAll('#app .panel, #app .sticker, #app .stat, #app .metrics, #app .callout, #app .cta, #app .carousel, #app .media-player, #app .file-viewer, #app .empty-state, #app .seg, #app .slider-field, #app .rating, #app .swatches, #app .chat, #app .timeline, #app .steps, #app .code, #app .table-wrap, #app .photo-tile, #app .datagrid, #app .counter, #app .eq, #app .like, #app .pager, #app .crumbs, #app .activity, #app .btn, #app .kicker, #app .masthead')).filter(function(c){var r=c.getBoundingClientRect();return r.width>0&&r.height>0&&r.bottom>0&&r.top<innerHeight});
   var t=performance.now();
   var wa=words.filter(function(w){return w.__reflowAt&&t-w.__reflowAt<1600}).length;
   var ca=comps.filter(function(c){return c.__reflowAt&&t-c.__reflowAt<1600}).length;
   var delays={};words.forEach(function(w){if(w.__reflowAt&&t-w.__reflowAt<1600)delays[Math.round(w.__reflowDelay||0)]=1});
   var missing=words.filter(function(w){return !(w.__reflowAt&&t-w.__reflowAt<1600)}).slice(0,6).map(function(w){var r=w.getBoundingClientRect();return {t:w.textContent,cls:String(w.className),top:Math.round(r.top),par:String(w.parentElement.className).slice(0,26)};});
   return JSON.stringify({words:words.length,wordAnims:wa,comps:comps.length,compAnims:ca,lines:Object.keys(delays).length,missing:missing});
 })()`;
 for (const w of [1024, 390]) {
   await size(w);
   await ev("window.scrollTo(0,0)");await sleep(300);
   const H=await ev("document.body.scrollHeight");
   const stops=[0, Math.round((H-900)*0.35), Math.round((H-900)*0.7), Math.max(0,H-900)];
   for (const y of stops) {
     await ev("window.scrollTo(0,"+y+")");await sleep(620);
     await size(w+48, 40);
     await sleep(240);
     const r=JSON.parse(await ev(audit));
     P(w+'px y='+y+': every visible word reflows', r.wordAnims === r.words && r.words>0, r);
     P(w+'px y='+y+': every visible component reflows', r.compAnims === r.comps, r);
     if (r.words > 20) P(w+'px y='+y+': words cascade line by line', r.lines >= 2, {lines:r.lines});
     await size(w);await sleep(760);
     const w0=await ev("Math.round(document.querySelector('#app .wrap').getBoundingClientRect().width)");
     await ev("(function(){var s=window.__dock.state();if(!s.expanded)window.__dock.open()})()");
     await sleep(240);
     const w1=await ev("Math.round(document.querySelector('#app .wrap').getBoundingClientRect().width)");
     if (w1 !== w0) {
       const c=JSON.parse(await ev(audit));
       P(w+'px y='+y+': the side card reflows every word', c.wordAnims === c.words && c.words>0, c);
       P(w+'px y='+y+': the side card reflows every component', c.compAnims === c.comps, c);
     }
     await ev("window.__dock.close()");await sleep(760);
   }
 }
 P('no page errors', errs.length===0, errs.slice(0,2));
 console.log('FAILS',fails);
 ws.close();chrome.kill();process.exit(fails?1:0);
})().catch(e=>{console.error('ERR',e&&e.message);try{chrome.kill();}catch(_){}process.exit(1);});
