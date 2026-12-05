const { spawn } = require('child_process');
const fs = require('fs');
const PORT=10710;
const chrome=spawn('google-chrome',['--headless=new','--disable-gpu','--no-sandbox','--disable-extensions','--hide-scrollbars','--remote-debugging-port='+PORT,'--remote-allow-origins=*','--user-data-dir=/tmp/sp-'+Date.now(),'--window-size=1440,1000','about:blank'],{stdio:'ignore'});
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
 const size=async(w,h)=>{await send('Emulation.setDeviceMetricsOverride',{width:w,height:h||1000,deviceScaleFactor:1,mobile:w<700});await sleep(500);};
 const shot=async f=>{const r=await send('Page.captureScreenshot',{format:'png'});fs.writeFileSync(f,Buffer.from(r.data,'base64'));};
 await ev("try{localStorage.removeItem('lrdl')}catch(e){}");
 await send('Page.navigate',{url:'https://lordreset.duckdns.org/test/'});
 for(let i=0;i<120;i++){if((await ev("document.querySelectorAll('#app .section').length"))>=6)break;await sleep(120);}await sleep(1200);
 await size(1440);
 await sleep(500);
 const base=JSON.parse(await ev(`(function(){var root=document.documentElement,app=document.getElementById('app'),n=document.querySelector('.dock').getBoundingClientRect();
   return JSON.stringify({shell:root.classList.contains('v4-shell'),edge:document.body.dataset.edge||null,
     appTop:Math.round(app.getBoundingClientRect().top),appOverflow:getComputedStyle(app).overflowY,
     bodyOverflow:getComputedStyle(document.body).overflow,bar:[Math.round(n.top),Math.round(n.bottom)],frameH:app.clientHeight});})()`));
 P('top bar: the page scrolls in a frame under the bar', base.shell && base.appTop>=base.bar[1] && base.appOverflow==='auto', base);
 P('the frame does not cut the hero', (await ev("Math.round(document.querySelector('.v4-hero').getBoundingClientRect().top)") ) >= 0);

 // nothing can be behind the bar because the frame starts below it
 const under=await ev(`(function(){var app=document.getElementById('app'),a=app.getBoundingClientRect(),n=document.querySelector('.dock').getBoundingClientRect();
   var top=Math.max(a.top,n.top),bot=Math.min(a.bottom,n.bottom);
   var out=[];document.querySelectorAll('#app [data-lrdl]').forEach(function(e){var r=e.getBoundingClientRect();if(!r.width)return;
     if(r.top<bot&&r.bottom>top&&(r.top<a.top+1))out.push(String(e.className).slice(0,22))});
   return JSON.stringify({overlap:[Math.round(top),Math.round(bot)],out:out.slice(0,3)});})()`);
 P('the frame and the bar do not share a line', JSON.parse(under).overlap[1] <= JSON.parse(under).overlap[0], JSON.parse(under));

 // scroll the frame: the nav must follow, and content must clip at the frame edge
 await ev("(function(){var a=document.getElementById('app');var h=document.querySelector('#media');a.scrollTop=h.offsetTop-20})()");
 await sleep(900);
 const scrolled=JSON.parse(await ev(`(function(){var app=document.getElementById('app');var cur=document.querySelector('.dock-link[aria-current="page"]');
   return JSON.stringify({top:Math.round(app.scrollTop),active:cur?cur.textContent.trim():null,mediaTop:Math.round(document.querySelector('#media').getBoundingClientRect().top),appTop:Math.round(app.getBoundingClientRect().top)});})()`));
 P('scrolling the frame moves the page and the bar follows', scrolled.top>500 && /Media/i.test(scrolled.active||'') && scrolled.mediaTop>=scrolled.appTop && scrolled.mediaTop<scrolled.appTop+120, scrolled);
 await shot('/tmp/shell-proof.png');

 // a hash link scrolls the frame
 const hash=JSON.parse(await ev(`(async function(){var w=ms=>new Promise(r=>setTimeout(r,ms));var a=document.getElementById('app');a.scrollTop=0;await w(300);
   location.hash='#forms';await w(900);var t=document.querySelector('#forms').getBoundingClientRect();return JSON.stringify({top:Math.round(t.top),frame:Math.round(document.getElementById('app').getBoundingClientRect().top),scroll:Math.round(a.scrollTop)});})()`));
 P('#forms lands at the frame top', hash.scroll>0 && hash.top<hash.frame+160, hash);

 // the switch turns the frame off, and the page scrolls under the bar again
 await ev("(function(){var i=document.querySelector('[data-setting=\"dodge\"] input');i.click()})()");
 await sleep(1200);
 const off=JSON.parse(await ev("JSON.stringify({shell:document.documentElement.classList.contains('v4-shell'),bodyOverflow:getComputedStyle(document.body).overflow,pad:getComputedStyle(document.body).paddingTop,y:scrollY})"));
 P('dodge off: the frame is gone and the document scrolls', !off.shell && off.bodyOverflow!=='hidden' && parseFloat(off.pad)>0, off);
 await ev("window.scrollTo(0,1600)");await sleep(500);
 P('dodge off: the window really scrolls', (await ev("scrollY"))>1000);
 await ev("(function(){var i=document.querySelector('[data-setting=\"dodge\"] input');i.click()})()");await sleep(1200);
 const back=JSON.parse(await ev(`(function(){var a=document.getElementById('app');return JSON.stringify({shell:document.documentElement.classList.contains('v4-shell'),top:Math.round(a.scrollTop),y:scrollY,forms:Math.round(document.querySelector('#forms').getBoundingClientRect().top)});})()`));
 P('dodge on again: the frame returns at the same reading position', back.shell && Math.abs(back.top-1600)<80, back);

 // side rail: no frame, the lane does it
 await ev("window.__dock.place('left')");await sleep(1100);
 const left=JSON.parse(await ev("JSON.stringify({shell:document.documentElement.classList.contains('v4-shell'),side:document.body.dataset.lrdlSide||null,y:scrollY,appPos:getComputedStyle(document.getElementById('app')).position})"));
 P('side rail: no frame, the page scrolls normally', !left.shell && left.side==='left' && left.appPos!=='fixed', left);

 // phone, bottom bar
 await size(390,844);
 await ev("window.__dock.place('bottom')");await sleep(1000);
 const mob=JSON.parse(await ev(`(function(){var a=document.getElementById('app'),n=document.querySelector('.dock').getBoundingClientRect();
   return JSON.stringify({shell:document.documentElement.classList.contains('v4-shell'),appBottom:Math.round(a.getBoundingClientRect().bottom),barTop:Math.round(n.top),overflow:getComputedStyle(a).overflowY});})()`));
 P('phone bottom bar: the frame ends above the bar', mob.shell && mob.appBottom<=mob.barTop, mob);
 await ev("(function(){var a=document.getElementById('app');a.scrollTop=a.scrollHeight})()");await sleep(800);
 const end=JSON.parse(await ev(`(function(){var a=document.getElementById('app');var c=document.querySelector('#app > *:last-child');
   var r=c.getBoundingClientRect();return JSON.stringify({reached:a.scrollTop>a.scrollHeight-a.clientHeight-4,lastBottom:Math.round(r.bottom),frameBottom:Math.round(a.getBoundingClientRect().bottom)});})()`));
 P('phone: the end of the page is reachable above the bar', end.reached && end.lastBottom<=end.frameBottom+2, end);
 await shot('/tmp/shell-mobile.png');
 console.log('FAILS',fails);
 ws.close();chrome.kill();process.exit(fails?1:0);
})().catch(e=>{console.error('ERR',e&&e.message);try{chrome.kill();}catch(_){}process.exit(1);});
