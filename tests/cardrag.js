const { spawn } = require('child_process');
const PORT=11470;
const chrome=spawn('google-chrome',['--headless=new','--disable-gpu','--no-sandbox','--disable-extensions','--hide-scrollbars','--remote-debugging-port='+PORT,'--remote-allow-origins=*','--user-data-dir=/tmp/cd-'+Date.now(),'--window-size=1024,800','about:blank'],{stdio:'ignore'});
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
 const mouse=async(type,x,y,buttons=0)=>{await send('Input.dispatchMouseEvent',{type,x,y,button:type==='mouseMoved'&&!buttons?'none':'left',buttons,clickCount:type==='mousePressed'?1:0,clickCount:type==='mousePressed'?1:0});};
 await send('Emulation.setDeviceMetricsOverride',{width:1024,height:800,deviceScaleFactor:1,mobile:false});
 await send('Page.navigate',{url:'https://lordreset.duckdns.org/test/'});
 for(let i=0;i<120;i++){if((await ev("document.querySelectorAll('#app .section').length"))>=6)break;await sleep(120);}await sleep(900);
 await ev("document.documentElement.style.scrollBehavior='auto';document.getElementById('media').scrollIntoView({block:'start'})");await sleep(900);
 const state=()=>ev(`(function(){var c=document.querySelector('#media .carousel');var t=c.querySelector('.carousel-track');var vis=null,best=1e9;
   c.querySelectorAll('.carousel-slide').forEach(function(s){var r=s.getBoundingClientRect();var d=Math.abs(r.left-20);if(r.width&&d<best){best=d;vis={label:(s.querySelector('figcaption b')||{}).textContent||'',l:Math.round(r.left)}}});
   return JSON.stringify({x:Math.round(t.scrollLeft),vis:vis,snap:getComputedStyle(t).scrollSnapType,safe:Math.round(parseFloat(c.style.getPropertyValue('--safe-l')))})})()`);
 console.log('start', await state());
 const r=JSON.parse(await ev("(function(){var b=document.querySelector('#media .carousel-track').getBoundingClientRect();return JSON.stringify([Math.round(b.left+300),Math.round(b.top+b.height/2)])})()"));
 await mouse('mousePressed',r[0],r[1],1); await sleep(60);
 for(let i=1;i<=10;i++){await mouse('mouseMoved',r[0]-i*30,r[1],1);await sleep(30);}
 await mouse('mouseReleased',r[0]-300,r[1],0); await sleep(1000);
 const after=JSON.parse(await state());
 // the photo snaps at the page edge so it can run under a side rail; the
 // safe column is what its caption keeps, not what the strip stops at
 P('dragging the strip moves it and snaps to a slide', after.vis.l<=after.safe && after.vis.label && after.x!==1728, after);
 P('snap is restored after the drag', after.snap.indexOf('mandatory')>=0, after);
 const click=JSON.parse(await ev(`(async function(){var w=ms=>new Promise(r=>setTimeout(r,ms));var t=document.querySelector('#media .carousel-track');var y=scrollY;var b=document.querySelector('#media .carousel-slide.is-video');var before=document.querySelector('#media .carousel-slide.is-video video').paused;if(b)b.click();await w(300);var v=document.querySelector('#media .carousel-slide.is-video video');return JSON.stringify({paused:v.paused,before:before})})()`));
 P('a click still reaches the slide controls (not swallowed)', click.paused===false, click);
 console.log('FAILS',fails);
 ws.close();chrome.kill();process.exit(fails?1:0);
})().catch(e=>{console.error('ERR',e&&e.message);try{chrome.kill();}catch(_){}process.exit(1);});
