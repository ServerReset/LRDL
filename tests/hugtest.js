const { spawn } = require('child_process');const fs=require('fs');
const PORT=12130;
const chrome=spawn('google-chrome',['--headless=new','--disable-gpu','--no-sandbox','--disable-extensions','--hide-scrollbars','--remote-debugging-port='+PORT,'--remote-allow-origins=*','--user-data-dir=/tmp/hg-'+Date.now(),'--window-size=1024,980','about:blank'],{stdio:'ignore'});
const sleep=(ms)=>new Promise(r=>setTimeout(r,ms));
let fails=0;const P=(n,ok,x)=>{console.log((ok?'PASS':'FAIL')+' '+n+(x?'  '+JSON.stringify(x):''));if(!ok)fails++;};
(async()=>{
 await sleep(2400);
 const l=await(await fetch('http://127.0.0.1:'+PORT+'/json/list')).json();const p=l.find(t=>t.type==='page');
 const ws=new WebSocket(p.webSocketDebuggerUrl);let id=0;const pend=new Map();
 ws.onmessage=e=>{const m=JSON.parse(e.data);if(m.id&&pend.has(m.id)){pend.get(m.id)(m);pend.delete(m.id);}};
 await new Promise((r,j)=>{ws.onopen=r;ws.onerror=j;});
 const send=(m,pa={})=>new Promise((r,j)=>{const i=++id;pend.set(i,x=>x.error?j(new Error(JSON.stringify(x.error))):r(x.result));ws.send(JSON.stringify({id:i,method:m,params:pa}));setTimeout(()=>{if(pend.has(i)){pend.delete(i);j(new Error('t'));}},15000);});
 const ev=async x=>{const r=await send('Runtime.evaluate',{expression:x,returnByValue:true,awaitPromise:true});if(r.exceptionDetails)return 'ERR '+((r.exceptionDetails.exception&&r.exceptionDetails.exception.description)||'');return r.result&&r.result.value;};
 await send('Page.enable');await send('Runtime.enable');
 await send('Emulation.setDeviceMetricsOverride',{width:1024,height:980,deviceScaleFactor:1,mobile:false});
 await send('Page.navigate',{url:'https://lordreset.duckdns.org/test/'});
 for(let i=0;i<120;i++){if((await ev("document.querySelectorAll('#app .section').length"))>=7)break;await sleep(120);}await sleep(900);
 await ev("window.__dock.place('left')");await sleep(1200);
 await ev("document.documentElement.style.scrollBehavior='auto';window.scrollTo(0,document.getElementById('parts').offsetTop-260)");await sleep(900);
 // the rail reserves a page lane, so no line ever needs a float to hug it
 const s=JSON.parse(await ev(`(function(){var h=document.querySelector('#parts .h2'),rail=document.querySelector('.dock').getBoundingClientRect();
   var w=document.querySelector('#parts .wrap'),wr=w.getBoundingClientRect(),cs=getComputedStyle(w);
   return JSON.stringify({hug:document.querySelectorAll('.rail-hug').length,pushes:document.querySelectorAll('.rail-push').length,
     rail:[Math.round(rail.left),Math.round(rail.right)],h2:[Math.round(h.getBoundingClientRect().left),Math.round(h.getBoundingClientRect().right)],
     wrap:[Math.round(wr.left),Math.round(wr.right)],pad:Math.round(parseFloat(cs.paddingLeft)),lane:document.body.dataset.lrdlLane||null})})()`));
 console.log('left',s);
 P('left rail: the column reserves the lane (no text floated around the bar)', s.pushes===0 && s.lane==='left' && s.pad>40, s);
 P('and the heading starts after the rail', s.h2[0] >= s.rail[1] + 10, s);
 P('the column ends at the page edge, not under the bar', Math.abs(s.wrap[1]-s.h2[1]) < 340, s);

 const shot=async(f)=>{const r=await send('Page.captureScreenshot',{format:'png'});fs.writeFileSync(f,Buffer.from(r.data,'base64'));};
 await shot('/tmp/opencode/hug-left.png');
 await ev("window.__dock.place('right')");await sleep(1200);
 const r2=JSON.parse(await ev(`(function(){var h=document.querySelector('#parts .h2'),rail=document.querySelector('.dock').getBoundingClientRect();
   var w=document.querySelector('#parts .wrap'),cs=getComputedStyle(w);
   return JSON.stringify({pushes:document.querySelectorAll('.rail-push').length,h2R:Math.round(h.getBoundingClientRect().right),
     rail:[Math.round(rail.left),Math.round(rail.right)],pad:Math.round(parseFloat(cs.paddingRight)),lane:document.body.dataset.lrdlLane||null})})()`));
 console.log('right',r2);
 P('the right rail reserves its side and the block stops before it', r2.pushes===0 && r2.lane==='right' && r2.pad>40 && r2.h2R <= r2.rail[0]-10, r2);
 // picked up: the lane is released at once, so the page widens under the bar
 await ev("(function(){var n=document.querySelector('.dock'),r=n.getBoundingClientRect();window.__pd=0;n.addEventListener('pointerdown',function(){window.__pd++});var e=new PointerEvent('pointerdown',{bubbles:true,button:0,buttons:1,pointerId:7,isPrimary:true,clientX:r.left+3,clientY:r.top+3,pointerType:'mouse'});n.dispatchEvent(e);var m=new PointerEvent('pointermove',{bubbles:true,button:0,buttons:1,pointerId:7,isPrimary:true,clientX:r.left+40,clientY:r.top+20,pointerType:'mouse'});document.dispatchEvent(m)})()");
 await sleep(700);
 const held=JSON.parse(await ev(`(function(){var w=document.querySelector('#parts .wrap'),cs=getComputedStyle(w);return JSON.stringify({pad:Math.round(parseFloat(cs.paddingRight)),lane:document.body.dataset.lrdlLane||null,floating:document.querySelector('.dock').classList.contains('is-floating')})})()`));
 console.log('held',held);
 P('a bar in your hand gives the column back (no lane while held)', held.floating && Math.round(held.pad)===0 && (held.lane===null||held.lane==='0'), held);
 await ev("(function(){window.__dock.drop ? window.__dock.drop() : null;var e=new PointerEvent('pointerup',{bubbles:true,button:0,pointerId:7,isPrimary:true,clientX:100,clientY:100,pointerType:'mouse'});document.dispatchEvent(e)})()");
 await sleep(1400);
 const dropped=JSON.parse(await ev(`(function(){var w=document.querySelector('#parts .wrap'),cs=getComputedStyle(w);return JSON.stringify({pad:Math.round(parseFloat(cs.paddingRight)),padL:Math.round(parseFloat(cs.paddingLeft)),lane:document.body.dataset.lrdlLane||null})})()`));
 console.log('dropped',dropped);
 P('dropping it reserves the lane again', dropped.lane!==null && Math.max(dropped.pad,dropped.padL)>40, dropped);
 console.log('FAILS',fails);ws.close();chrome.kill();process.exit(fails?1:0);
})().catch(e=>{console.error('ERR',e&&e.message);try{chrome.kill();}catch(_){}process.exit(1);});
