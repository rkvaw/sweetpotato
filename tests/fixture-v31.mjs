const $=id=>document.getElementById(id),view=$('ar-view'),surface=$('ar-effects');
const pause=ms=>new Promise(r=>setTimeout(r,ms));
async function until(predicate,ms=16000){const end=performance.now()+ms;while(performance.now()<end){if(predicate())return true;await pause(25);}return false;}
const r={version:$('site-version').textContent,requests:0};let loop,stream;
try{
 const landmarks=new URLSearchParams(location.search).get('landmarks')==='1';
 async function load(src){const i=new Image();i.src=src;await i.decode();return i;}
 const images=landmarks?await Promise.all([load('/face.png'),load('/hand.jpg')]):[];
 const src=document.createElement('canvas');src.width=800;src.height=480;const ctx=src.getContext('2d');let blank=false,fixture=0;
 function render(){
  ctx.fillStyle='#7f95a4';ctx.fillRect(0,0,800,480);
  if(blank)return;
  if(images.length){const i=images[fixture];if(fixture===0)ctx.drawImage(i,150,0,490,490);else ctx.drawImage(i,175,0,450,480);}
  else{for(let i=0;i<14;i++){ctx.fillStyle=`hsl(${i*23} 40% 47%)`;ctx.fillRect(i*60,0,41,480);}ctx.fillStyle='#e3a879';ctx.fillRect(320,145,145,235);}
 }
 let reduced=false;const original=window.matchMedia.bind(window),fake=new EventTarget();Object.defineProperty(fake,'matches',{get:()=>reduced});
 window.matchMedia=q=>q.includes('prefers-reduced-motion')?fake:original(q);
 render();stream=src.captureStream(24);loop=setInterval(render,41);
 Object.defineProperty(navigator.mediaDevices,'getUserMedia',{value:async()=>{r.requests++;return stream;}});
 $('ar-enable').click();if(!await until(()=>view.dataset.mode==='live',6000))throw Error($('ar-entry-error').textContent||'No camera');
 if(!await until(()=>view.dataset.signalBurst==='true',2500))throw Error('No signal burst');
 const count=()=>{const a=surface.getContext('2d').getImageData(0,0,surface.width,surface.height).data;let n=0;for(let i=3;i<a.length;i+=4)if(a[i])n++;return n;};
 let maxPixels=0;
 r.pixels=await until(()=>{maxPixels=Math.max(maxPixels,count());return view.dataset.signalBurst==='true'&&maxPixels>100;},4500);
 r.maxPixels=maxPixels;r.surface=[surface.width,surface.height];r.viewport=[innerWidth,innerHeight,document.documentElement.clientHeight,visualViewport?.height];r.layout=[view.getBoundingClientRect().height,$('ar-camera').getBoundingClientRect().height,getComputedStyle($('ar-camera')).height,getComputedStyle(view).height,getComputedStyle(surface).height];
 r.returns=await until(()=>view.dataset.signalBurst==='false'&&count()===0,1000);
 reduced=true;fake.dispatchEvent(new Event('change'));
 $('ar-fx').click();$('ar-fx').click();await pause(550);
 r.calm=view.dataset.signalBurst==='false'&&count()===0;
 reduced=false;fake.dispatchEvent(new Event('change'));
 if(landmarks){
  $('ar-night').click();r.face=await until(()=>view.dataset.faceTraced==='true',13000);
  fixture=1;r.hand=await until(()=>Number(view.dataset.handsTraced)>0,9000);
  blank=true;r.cleared=await until(()=>view.dataset.faceTraced==='false'&&view.dataset.handsTraced==='0',2600);
  r.landmarkStatus=$('ar-object-status').textContent;
  r.workerError=view.dataset.nightWorkerError;
 }
 $('ar-close').click();r.closed=!$('ar-camera').open&&stream.getTracks().every(t=>t.readyState==='ended');
}catch(e){r.error=String(e);r.camera=$('ar-entry-error').textContent;r.styleStatus=$('ar-object-status').textContent;}
finally{clearInterval(loop);stream?.getTracks().forEach(t=>t.stop());}
await fetch('/result',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(r)});
