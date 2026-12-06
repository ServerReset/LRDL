const { spawn } = require('child_process'); const fs=require('fs');
const PORT=11350;
const chrome=spawn('google-chrome',['--headless=new','--disable-gpu','--no-sandbox','--disable-extensions','--hide-scrollbars','--remote-debugging-port='+PORT,'--remote-allow-origins=*','--user-data-dir=/tmp/c3-'+Date.now(),'--window-size=1024,800','about:blank'],{stdio:'ignore'});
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
 const shot=async f=>{const r=await send('Page.captureScreenshot',{format:'png'});fs.writeFileSync(f,Buffer.from(r.data,'base64'));};
 await send('Emulation.setDeviceMetricsOverride',{width:1024,height:800,deviceScaleFactor:1,mobile:false});
 await send('Page.navigate',{url:'https://lordreset.duckdns.org/test/'});
 for(let i=0;i<120;i++){if((await ev("document.querySelectorAll('#app .section').length"))>=6)break;await sleep(120);}await sleep(900);
 // one item -> plain image
 const solo=JSON.parse(await ev(`(function(){var w=document.createElement('div');w.innerHTML=UI.photoCarousel({items:[{src:'/test/media/photo-1.png',ratio:1.3333,label:'Solo'}]});var c=w.firstElementChild;return JSON.stringify({cls:c.className,nav:c.querySelectorAll('.carousel-nav').length,track:c.querySelectorAll('.carousel-track').length,slides:c.querySelectorAll('.carousel-slide').length,lane:c.hasAttribute('data-carousel')})})()`));
 P('one item is a plain image (no arrows, no track)', solo.nav===0 && solo.track===0 && solo.slides===1 && !solo.lane, solo);
 await ev("window.__dock.place('right')");await sleep(1100);
 await ev("document.documentElement.style.scrollBehavior='auto';document.getElementById('media').scrollIntoView({block:'start'})");await sleep(900);
 await ev("window.__dock.refresh()");await sleep(500);
 const car=JSON.parse(await ev(`(function(){var c=document.querySelector('#media .carousel');var r=c.getBoundingClientRect();var n=document.querySelector('.dock').getBoundingClientRect();
   var prev=c.querySelector('.carousel-nav.prev').getBoundingClientRect(),next=c.querySelector('.carousel-nav.next').getBoundingClientRect();
   var t=c.querySelector('.carousel-track');var safeL=parseFloat(getComputedStyle(c).getPropertyValue('--safe-l'));var safeR=parseFloat(getComputedStyle(c).getPropertyValue('--safe-r'));
   var firstOriginal=c.querySelectorAll('.carousel-slide')[4].getBoundingClientRect();
   return JSON.stringify({car:[Math.round(r.left),Math.round(r.right)],rail:[Math.round(n.left),Math.round(n.right)],prev:[Math.round(prev.left),Math.round(prev.right)],next:[Math.round(next.left),Math.round(next.right)],safe:[safeL,safeR],current:[Math.round(firstOriginal.left),Math.round(firstOriginal.right)],loop:c.getAttribute('data-loop'),clones:c.querySelectorAll('[data-clone]').length})})()`));
 // the rail reserves a lane, so the strip ends at the column edge instead of
 // running under the bar
 P('the strip stops at the reserved column', car.car[1] <= car.rail[0] - 8, car);
 P('the current image is clear of the rail', car.current[1] <= car.rail[0] - 8, car);
 P('the arrows float over the bar, clear of the rail', car.next[1] <= car.rail[0] - 8 && car.prev[0] >= 12, car);
 P('it loops (clones + data-loop)', car.loop === 'on' && car.clones > 0, car);
 // hop: scroll past the set end and let it wrap
 const hop=JSON.parse(await ev(`(async function(){var w=ms=>new Promise(r=>setTimeout(r,ms));var c=document.querySelector('#media .carousel'),t=c.querySelector('.carousel-track');var before=t.scrollLeft;t.scrollLeft=1e5;await w(600);var mid=t.scrollLeft;return JSON.stringify({before:before,mid:mid,total:t.scrollWidth- t.clientWidth})})()`));
 P('scrolling past the end wraps instead of sticking', hop.mid < 1e5 && hop.mid < hop.total, hop);
 await shot('/tmp/carousel3.png');
 console.log('FAILS',fails);
 ws.close();chrome.kill();process.exit(fails?1:0);
})().catch(e=>{console.error('ERR',e&&e.message);try{chrome.kill();}catch(_){}process.exit(1);});
