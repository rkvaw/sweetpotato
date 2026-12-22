const $=id=>document.getElementById(id),view=$('ar-view'),surface=$('ar-effects'),video=$('ar-video');
const pause=ms=>new Promise(r=>setTimeout(r,ms));
async function until(fn,ms=16000){const end=performance.now()+ms;while(performance.now()<end){if(fn())return true;await pause(26);}return false;}
const r={version:$('site-version').textContent,requests:0};let loop,stream;
try{
 const landmarks=new URLSearchParams(location.search).get('landmarks')==='1';
 async function load(src){const i=new Image();i.src=src;await i.decode();return i;}
 const images=landmarks?await Promise.all([load('/face.png'),load('/hand.jpg')]):[];
 const src=document.createElement('canvas');src.width=800;src.height=480;const ctx=src.getContext('2d');let fixture='busy';
 function render(){
  ctx.fillStyle='#7f95a4';ctx.fillRect(0,0,800,480);
  if(fixture==='blank')return;
  if(fixture==='subject'){
   ctx.save();ctx.beginPath();ctx.ellipse(400,240,145,132,0,0,Math.PI*2);ctx.clip();ctx.fillStyle='#232948';ctx.fillRect(250,100,300,280);
   for(let i=0;i<10;i++){ctx.fillStyle=i%2?'#e3a879':'#324957';ctx.fillRect(258+i*30,100,13,280);}ctx.restore();return;
  }
  if(fixture==='face')ctx.drawImage(images[0],150,0,490,490);
  else if(fixture==='hand')ctx.drawImage(images[1],175,0,450,480);
  else for(let i=0;i<14;i++){ctx.fillStyle=`hsl(${i*23} 40% 47%)`;ctx.fillRect(i*60,0,41,480);}
 }
 let reduced=false;const original=window.matchMedia.bind(window),fake=new EventTarget();Object.defineProperty(fake,'matches',{get:()=>reduced});
 window.matchMedia=q=>q.includes('prefers-reduced-motion')?fake:original(q);
 const scan=inner=>{
  const W=surface.width,H=surface.height,c=surface.getContext('2d'),a=c.getImageData(0,0,W,H).data;
  const scale=Math.min(W/800,H/480),cx=W*.5,cy=H*.5,rx=105*scale,ry=95*scale;let n=0;
  for(let y=0;y<H;y++)for(let x=0;x<W;x++)if(a[(y*W+x)*4+3]&&(!inner||((x-cx)/rx)**2+((y-cy)/ry)**2<1))n++;
  return n;
 };
 render();stream=src.captureStream(24);loop=setInterval(render,41);
 Object.defineProperty(navigator.mediaDevices,'getUserMedia',{value:async()=>{r.requests++;return stream;}});
 $('ar-enable').click();if(!await until(()=>view.dataset.mode==='live',6000))throw Error($('ar-entry-error').textContent||'No camera');
 r.pixels=await until(()=>view.dataset.signalScope==='frame'&&scan(false)>100,4500);
 r.returns=await until(()=>view.dataset.signalBurst==='false'&&scan(false)===0,1300);
 fixture='subject';r.locked=await until(()=>view.dataset.edgeLocked==='true',2750);
 r.localized=await until(()=>view.dataset.signalScope==='subject',4600);
 // The first upstream Quick keyframe is intentionally invisible/neutral.
 r.localPixels=await until(()=>view.dataset.signalScope==='subject'&&scan(true)>100,4500);
 fixture='blank';r.released=await until(()=>view.dataset.edgeLocked==='false',860);
 reduced=true;fake.dispatchEvent(new Event('change'));$('ar-fx').click();$('ar-fx').click();await pause(700);
 r.calm=view.dataset.signalBurst==='false'&&scan(false)===0;
 reduced=false;fake.dispatchEvent(new Event('change'));
 if(landmarks){
  fixture='face';$('ar-night').click();r.face=await until(()=>view.dataset.faceTraced==='true',13000);
  fixture='hand';r.hand=await until(()=>Number(view.dataset.handsTraced)>0,9000);
  fixture='blank';r.cleared=await until(()=>view.dataset.faceTraced==='false'&&view.dataset.handsTraced==='0',2600);
  r.landmarkStatus=$('ar-object-status').textContent;
 }
 $('ar-close').click();r.closed=!$('ar-camera').open&&stream.getTracks().every(t=>t.readyState==='ended')&&video.srcObject===null;
}catch(e){r.error=String(e);r.camera=$('ar-entry-error').textContent;r.styleStatus=$('ar-object-status').textContent;}
finally{clearInterval(loop);stream?.getTracks().forEach(t=>t.stop());}
await fetch('/result',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(r)});
