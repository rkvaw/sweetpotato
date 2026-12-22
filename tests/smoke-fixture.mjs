const $=id=>document.getElementById(id), view=$('ar-view');
const delay=ms=>new Promise(ok=>setTimeout(ok,ms));
const state=()=>({mode:view.dataset.mode,status:$('ar-object-status').textContent,label:$('ar-object-readout').textContent,detector:view.dataset.objectDetector,
  count:view.dataset.objectCount,mask:view.dataset.objectMask,locked:view.dataset.objectTracking,glitch:view.dataset.objectGlitch,latency:view.dataset.objectLatency,labels:view.dataset.objectLabels});
const result={done:true,version:$('site-version').textContent};
let loop,stream;
try{
 const name=new URLSearchParams(location.search).get('case');
 const image=new Image(); image.src=name==='sample'?'/ar-object/assets/sample.png':'/fixtures/'+name;await image.decode();
 const canvas=document.createElement('canvas');canvas.width=640;canvas.height=480;
 const ctx=canvas.getContext('2d');let offset=0,blank=false;
 function paint(){ctx.fillStyle='#314b44';ctx.fillRect(0,0,640,480);if(!blank){const k=Math.min(640/image.naturalWidth,480/image.naturalHeight),w=image.naturalWidth*k,h=image.naturalHeight*k;ctx.drawImage(image,(640-w)/2+offset,(480-h)/2,w,h);}}
 paint();stream=canvas.captureStream(24);loop=setInterval(paint,1000/24);
 Object.defineProperty(navigator.mediaDevices,'getUserMedia',{value:async ()=>stream});
 const started=performance.now(); $('ar-enable').click();
 const deadline=started+(name==='sample'?18000:8000);let earliest=null;
 while(performance.now()<deadline){
  if(view.dataset.objectGlitch==='true')earliest??=performance.now()-started;
  if(earliest!==null&&view.dataset.objectTracking==='locked')break;
  await delay(35);
 }
 result.painted=earliest!==null;result.firstGlitchMs=Math.round(earliest??0);result.locked=view.dataset.objectTracking==='locked';result.acquired=state();
 for(let n=0;n<5;n++){
  offset+=6;await delay(110);
  if(Number(view.dataset.objectDx)>.01&&view.dataset.objectGlitch==='true')result.followed=true;
  (result.shiftSamples??=[]).push(Number(view.dataset.objectDx||0));
 }
 result.moved=state();blank=true;await delay(550);
 result.lost=view.dataset.objectTracking!=='locked'&&view.dataset.objectGlitch==='false';result.hidden=state();
 await delay(600);
 result.remainedClear=view.dataset.objectGlitch==='false';
 $('ar-close').click();result.stopped=stream.getTracks().every(t=>t.readyState==='ended');
}catch(e){result.error=String(e);result.atError=state();}
finally{clearInterval(loop);stream?.getTracks().forEach(t=>t.stop());}
await fetch('/result',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(result)});
