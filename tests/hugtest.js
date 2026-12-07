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
 await ev("window.scrollTo(0,document.getElementById('parts').offsetTop-260)");await sleep(900);
 const s=JSON.parse(await ev(`(function(){var h=document.querySelector('#parts .h2'),f=h.querySelector('.rail-push'),rail=document.querySelector('.dock').getBoundingClientRect();
   var words=[].slice.call(h.querySelectorAll('.rfw'));var line1=words.filter(function(w){var r=w.getBoundingClientRect();return r.top>=h.getBoundingClientRect().top-1&&r.top<=h.getBoundingClientRect().top+30})[0]||words[0];
   var lead=document.querySelector('#parts .section-lead'),lf=lead&&lead.querySelector('.rail-push');
   return JSON.stringify({hug:document.querySelectorAll('.rail-hug').length,float:!!f,floatW:f?Math.round(f.getBoundingClientRect().width):0,floatH:f?Math.round(f.getBoundingClientRect().height):0,rail:[Math.round(rail.left),Math.round(rail.right)],h2:[Math.round(h.getBoundingClientRect().left),Math.round(h.getBoundingClientRect().right)],first:[Math.round(line1.getBoundingClientRect().left),Math.round(line1.getBoundingClientRect().right)],lead:!!lf,leadFirst:lead?Math.round(lead.getBoundingClientRect().left):null})})()`));
 console.log('left',s);
 P('left rail: text that already clears it is left alone', s.float===false, s);
 P('and the heading is clear of the rail', s.h2[0] >= s.rail[1] + 10, s);

 const shot=async(f)=>{const r=await send('Page.captureScreenshot',{format:'png'});fs.writeFileSync(f,Buffer.from(r.data,'base64'));};
 await shot('/tmp/opencode/hug-left.png');
 await ev("window.__dock.place('right')");await sleep(1200);
 const r2=JSON.parse(await ev(`(function(){var h=document.querySelector('#parts .h2'),f=h.querySelector('.rail-push'),rail=document.querySelector('.dock').getBoundingClientRect();return JSON.stringify({float:!!f,floatW:f?Math.round(f.getBoundingClientRect().width):0,h2R:Math.round(h.getBoundingClientRect().right),rail:[Math.round(rail.left),Math.round(rail.right)],side:f?getComputedStyle(f).float:null})})()`));
 console.log('right',r2);
 P('on the right the lines hug from the other side', r2.float===true && r2.side==='right' && r2.h2R - r2.rail[0] > 0, r2);
 // pick up -> floats go, drop -> they come back
 await ev("(function(){var n=document.querySelector('.dock'),r=n.getBoundingClientRect();window.__pd=0;n.addEventListener('pointerdown',function(){window.__pd++});var e=new PointerEvent('pointerdown',{bubbles:true,button:0,buttons:1,pointerId:7,isPrimary:true,clientX:r.left+3,clientY:r.top+3,pointerType:'mouse'});n.dispatchEvent(e);var m=new PointerEvent('pointermove',{bubbles:true,button:0,buttons:1,pointerId:7,isPrimary:true,clientX:r.left+40,clientY:r.top+20,pointerType:'mouse'});document.dispatchEvent(m)})()");
 // the spacer shrinks on its own transition, then is removed
 await sleep(900);
 P('a bar in hand keeps the push at the edge it would drop on', (await ev("document.querySelectorAll('.rail-push').length"))>0);
 await ev("(function(){var e=new PointerEvent('pointerup',{bubbles:true,button:0,pointerId:7,isPrimary:true,clientX:100,clientY:100,pointerType:'mouse'});document.dispatchEvent(e)})()");
 await sleep(1200);
 P('and the push is still there after the drop', (await ev("document.querySelectorAll('.rail-push').length"))>0);
 console.log('FAILS',fails);ws.close();chrome.kill();process.exit(fails?1:0);
})().catch(e=>{console.error('ERR',e&&e.message);try{chrome.kill();}catch(_){}process.exit(1);});
