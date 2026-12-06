const { spawn } = require('child_process');
const PORT=11880;
const chrome=spawn('google-chrome',['--headless=new','--disable-gpu','--no-sandbox','--disable-extensions','--hide-scrollbars','--remote-debugging-port='+PORT,'--remote-allow-origins=*','--user-data-dir=/tmp/ar2-'+Date.now(),'--window-size=1440,900','about:blank'],{stdio:'ignore'});
const sleep=(ms)=>new Promise(r=>setTimeout(r,ms));
let fails=0;const P=(n,ok,x)=>{console.log((ok?'PASS':'FAIL')+' '+n+(x?'  '+JSON.stringify(x):''));if(!ok)fails++;};
(async()=>{
 await sleep(2400);
 const l=await(await fetch('http://127.0.0.1:'+PORT+'/json/list')).json();const p=l.find(t=>t.type==='page');
 const ws=new WebSocket(p.webSocketDebuggerUrl);let id=0;const pend=new Map();
 ws.onmessage=e=>{const m=JSON.parse(e.data);if(m.id&&pend.has(m.id)){pend.get(m.id)(m);pend.delete(m.id);}};
 await new Promise((r,j)=>{ws.onopen=r;ws.onerror=j;});
 const send=(m,pa={})=>new Promise((r,j)=>{const i=++id;pend.set(i,x=>x.error?j(new Error(JSON.stringify(x.error))):r(x.result));ws.send(JSON.stringify({id:i,method:m,params:pa}));setTimeout(()=>{if(pend.has(i)){pend.delete(i);j(new Error('t'));}},12000);});
 const ev=async x=>{const r=await send('Runtime.evaluate',{expression:x,returnByValue:true,awaitPromise:true});if(r.exceptionDetails)return 'ERR '+((r.exceptionDetails.exception&&r.exceptionDetails.exception.description)||'');return r.result&&r.result.value;};
 await send('Page.enable');await send('Runtime.enable');
 await send('Emulation.setDeviceMetricsOverride',{width:1440,height:900,deviceScaleFactor:1,mobile:false});
 await send('Page.navigate',{url:'https://lordreset.duckdns.org/test/'});
 for(let i=0;i<120;i++){if((await ev("document.querySelectorAll('#app .section').length"))>=6)break;await sleep(120);}await sleep(900);
 await ev("window.__dock.place('right')");await sleep(1100);
 // put the carousel level with the rail (the rail is vertically centred), so
// the arrows are actually beside it — a section offset drifts with the page
await ev("document.documentElement.style.scrollBehavior='auto';(function(){var c=document.querySelector('#media .carousel');var r=c.getBoundingClientRect();window.scrollTo(0,Math.round(scrollY+r.top-(innerHeight-r.height)/2))})()");await sleep(700);
 const s=JSON.parse(await ev(`(function(){var c=document.querySelector('#media .carousel'),p=c.querySelector('.carousel-nav.prev'),n=c.querySelector('.carousel-nav.next'),rail=document.querySelector('.dock').getBoundingClientRect(),r=c.getBoundingClientRect();
   return JSON.stringify({prev:[Math.round(p.getBoundingClientRect().left),Math.round(p.getBoundingClientRect().right)],next:[Math.round(n.getBoundingClientRect().left),Math.round(n.getBoundingClientRect().right)],rail:[Math.round(rail.left),Math.round(rail.right)],car:[Math.round(r.left),Math.round(r.right)],pos:getComputedStyle(p).position,z:getComputedStyle(p).zIndex,inCarousel:c.contains(p)&&c.contains(n),
     targetP:p.classList.contains('lrdl-lane-target'),targetN:n.classList.contains('lrdl-lane-target'),laneP:Math.round(p.__insetX||0),laneN:Math.round(n.__insetX||0),besideN:n.className})})()`));
 P('the two arrows are inside the carousel', s.inCarousel);
 P('they are ordinary absolutely-positioned components', s.pos==='absolute' && Number(s.z)>=2, s);
 P('they are dodge targets like any other component', s.targetP && s.targetN, s);
 P('the arrow beside the rail dodges out of it', s.laneN > 20 && s.next[1] <= s.rail[0]-8, s);
 P('the far arrow stays where it is', s.laneP === 0 && s.prev[0] === 14, s);
 // the lane is the shared one, so the arrow settles with the same bias
 await ev("window.__dock.place('left')");await sleep(400);await ev("window.__dock.refresh && window.__dock.refresh()");await sleep(200);
 // let the 300ms lane transition land before reading the settled geometry
 await ev(`(function(){return new Promise(function(res){var p=document.querySelector('#media .carousel-nav.prev');
   var since=performance.now(),settled=-1,t0=performance.now();
   (function tick(){
     var x=Math.round(p.getBoundingClientRect().left);
     if(x!==settled){settled=x;since=performance.now();}
     else if(performance.now()-since>600)return res(x);
     if(performance.now()-t0>4000)return res(x);
     requestAnimationFrame(tick)})()})})()`);
 const l2=JSON.parse(await ev(`(function(){var p=document.querySelector('#media .carousel-nav.prev');var rail=document.querySelector('.dock').getBoundingClientRect();return JSON.stringify({prev:[Math.round(p.getBoundingClientRect().left),Math.round(p.getBoundingClientRect().right)],rail:[Math.round(rail.left),Math.round(rail.right)],lane:Math.round(p.__insetX||0)})})()`));
 P('and the other arrow dodges when the rail moves to its side', l2.lane > 20 && l2.prev[0] > l2.rail[1] + 8, l2);
 console.log('FAILS',fails);
 ws.close();chrome.kill();process.exit(fails?1:0);
})().catch(e=>{console.error('ERR',e&&e.message);try{chrome.kill();}catch(_){}process.exit(1);});
