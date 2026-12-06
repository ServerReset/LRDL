const { spawn } = require('child_process'); const fs=require('fs');
const PORT=11630;
const chrome=spawn('google-chrome',['--headless=new','--disable-gpu','--no-sandbox','--disable-extensions','--hide-scrollbars','--remote-debugging-port='+PORT,'--remote-allow-origins=*','--user-data-dir=/tmp/rf-'+Date.now(),'--window-size=1440,900','about:blank'],{stdio:'ignore'});
const sleep=(ms)=>new Promise(r=>setTimeout(r,ms));
let fails=0;const P=(n,ok,x)=>{console.log((ok?'PASS':'FAIL')+' '+n+(x?'  '+JSON.stringify(x):''));if(!ok)fails++;};
(async()=>{
 await sleep(2500);
 const l=await(await fetch('http://127.0.0.1:'+PORT+'/json/list')).json();
 const p=l.find(t=>t.type==='page');
 const ws=new WebSocket(p.webSocketDebuggerUrl);let id=0;const pend=new Map();
 ws.onmessage=e=>{const m=JSON.parse(e.data);if(m.id&&pend.has(m.id)){pend.get(m.id)(m);pend.delete(m.id);}};
 await new Promise((r,j)=>{ws.onopen=r;ws.onerror=j;});
 const send=(m,pa={})=>new Promise((r,j)=>{const i=++id;pend.set(i,x=>x.error?j(new Error(JSON.stringify(x.error))):r(x.result));ws.send(JSON.stringify({id:i,method:m,params:pa}));setTimeout(()=>{if(pend.has(i)){pend.delete(i);j(new Error('t'));}},12000);});
 await send('Page.enable');await send('Runtime.enable');
 const ev=async x=>{const r=await send('Runtime.evaluate',{expression:x,returnByValue:true,awaitPromise:true});if(r.exceptionDetails)return 'ERR '+((r.exceptionDetails.exception&&r.exceptionDetails.exception.description)||'');return r.result&&r.result.value;};
 await send('Emulation.setDeviceMetricsOverride',{width:1440,height:900,deviceScaleFactor:1,mobile:false});
 await send('Page.navigate',{url:'https://lordreset.duckdns.org/test/'});
 for(let i=0;i<120;i++){if((await ev("document.querySelectorAll('#app .section').length"))>=6)break;await sleep(120);}await sleep(900);
 const info=await ev("(function(){return JSON.stringify({words:document.querySelectorAll('#app .rfw').length,wrap:Math.round(document.querySelector('#app .wrap').getBoundingClientRect().width)})})()");
 P('the page splits its text into words', JSON.parse(info).words > 200, JSON.parse(info));
 // a word in the first section and a component
 const pick=await ev(`(function(){var w=document.querySelector('#work .h2 .rfw')||document.querySelector('#work .rfw');w.setAttribute('data-test-word','1');var c=document.querySelector('#work .auto-grid > *');return JSON.stringify({word:Math.round(w.getBoundingClientRect().left),card:Math.round(c.getBoundingClientRect().left),wrap:Math.round(document.querySelector('#work .wrap').getBoundingClientRect().width)})})()`);
 const b=JSON.parse(pick);
 await ev("document.querySelector('.dock-gear').click()");
 await sleep(900);
 // a card is a bottom sheet now: an overlay over the page, not a side column
 // that reflows it. The page must stay exactly where it was.
 const mid=JSON.parse(await ev(`(function(){var c=document.querySelector('.dock-settings').getBoundingClientRect();
   return JSON.stringify({top:Math.round(c.top),bottom:Math.round(c.bottom),left:Math.round(c.left),width:Math.round(c.width),
     vh:innerHeight,wrap:Math.round(document.querySelector('#work .wrap').getBoundingClientRect().width),
     scrim:!document.querySelector('.dock-scrim').hidden})})()`));
 // wide screens get the side view, narrow ones a bottom sheet; both overlay
 const isSheet = mid.bottom >= mid.vh-14 && mid.top > mid.vh*0.1;
 const isSide = mid.top <= 14 && mid.bottom >= mid.vh-20;
 P('the card is an overlay (side view, or a bottom sheet on a narrow screen)', isSheet || isSide, mid);
 P('it overlays the page behind a scrim instead of reflowing it', mid.scrim === true && mid.wrap === b.wrap, {mid,b});
 await sleep(300);
 const after=JSON.parse(await ev("(function(){var w=document.querySelector('[data-test-word]');return JSON.stringify({word:Math.round(w.getBoundingClientRect().left),wrap:Math.round(document.querySelector('#work .wrap').getBoundingClientRect().width)})})()"));
 P('the page column and its words did not move under the sheet', after.wrap === b.wrap && after.word === b.word, {before:b,after});
 // close: back to the bar, page unchanged
 await ev("window.__dock.close()");
 await sleep(1400);
 const cend=JSON.parse(await ev("(function(){return JSON.stringify({wrap:Math.round(document.querySelector('#work .wrap').getBoundingClientRect().width),word:Math.round(document.querySelector('[data-test-word]').getBoundingClientRect().left),open:!document.querySelector('.dock-settings').hidden})})()"));
 P('closing returns to the bar and leaves the page where it was', cend.wrap === b.wrap && cend.word === b.word && cend.open === false, {cend,b});
 console.log('FAILS',fails);
 ws.close();chrome.kill();process.exit(fails?1:0);
})().catch(e=>{console.error('ERR',e&&e.message);try{chrome.kill();}catch(_){}process.exit(1);});
