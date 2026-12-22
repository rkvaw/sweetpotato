import {createSignalRenderer,createBurstClock,heldBurst} from './signal-glitch.js?v=34';
import {createSilhouette,drawOutline} from './silhouette.js?v=32';
import {drawNight} from './night-trace.js?v=31';
import {createFrameSampler} from './frame-sampler.js?v=28';
export function createObjectMode({panel,frame,reduced,invalidate,getProfile}){
 const $=id=>panel.querySelector(`#ar-object-${id}`),enabled=$('glitch'),strength=$('strength'),style=$('style'),outlined=$('outline');
 const sampler=createFrameSampler(),roles=['face','hand'],signal=createSignalRenderer();
 let silhouette, burstClock=createBurstClock();
 function resetSignal(){startTime=performance.now();burstClock=createBurstClock();signal.reset();silhouette?.reset();frame.dataset.edgeLocked='false';}
 let input=null,still=false,startTime=0,engines={},activeJob=null,generation=0,serial=0,jobTimer=0,last=-Infinity,lastFrame=-1,average=0,turn=0,lines=[];
 const night=()=>style.value==='night';
 const on=()=>enabled.checked&&Number(strength.value)>0;
 const dims=()=>still?[input?.naturalWidth,input?.naturalHeight]:[input?.videoWidth,input?.videoHeight];
 const state=()=>roles.some(k=>engines[k]?.state==='loading')?'loading':roles.some(k=>engines[k]?.state==='ready')?'ready':Object.keys(engines).length?'failed':'idle';
 function ui(){
  const s=state(), unavailable=roles.filter(k=>engines[k]?.state==='failed');
  frame.dataset.signalStyle=night()?'night':'signal';frame.dataset.objectDetector=s;
  const status=night()&&input&&on()?(s==='loading'?'Loading trace…':s==='failed'?'Landmarks unavailable · night colour only':unavailable.length===1?`${unavailable[0]==='hand'?'Face':'Hand'} trace only`:''):'';
  if($('status').textContent!==status)$('status').textContent=status;
 }
 function stopWorkers(){
  generation++;clearTimeout(jobTimer);activeJob=null;
  for(const e of Object.values(engines)){clearTimeout(e.timer);e.worker?.terminate();}
  engines={};lines=[];last=-Infinity;lastFrame=-1;average=turn=0;sampler.clear();
  frame.dataset.faceTraced='false';frame.dataset.handsTraced='0';
 }
 function load(role){
  const e={role,state:'loading',worker:null,timer:0,result:null};engines[role]=e;ui();
  function failed(){
   if(engines[role]!==e)return;
   clearTimeout(e.timer);e.worker?.terminate();e.state='failed';e.result=null;
   if(activeJob?.e===e){clearTimeout(jobTimer);activeJob=null;}
   if(role==='face'&&!engines.hand)load('hand');ui();invalidate(true);
  }
  e.fail=failed;
  try{
   e.worker=new Worker(new URL(`./night-worker.js?v=31&role=${role}`,import.meta.url),{type:'module'});
   e.worker.onmessage=({data:m})=>{
    if(engines[role]!==e)return;
    if(m.type==='ready'){
     clearTimeout(e.timer);e.state='ready';if(role==='face'){lines=m.lines;if(!engines.hand)load('hand');}ui();
    }else if(m.type==='error')failed();
    else if(activeJob?.id===m.token&&activeJob.e===e){
     const started=activeJob.now;clearTimeout(jobTimer);activeJob=null;
     if(!Array.isArray(m.points))return;
     average=average?average*.65+(performance.now()-started)*.35:performance.now()-started;
     e.result={points:m.points,time:performance.now()};invalidate(false);
    }
   };
   e.worker.onerror=event=>{event.preventDefault();failed();};e.worker.onmessageerror=failed;
   e.timer=setTimeout(failed,22000);e.worker.postMessage({type:'init',still});
  }catch{failed();}
 }
 function ensure(){if(input&&night()&&on()&&!engines.face)load('face');}
 function start(image,isStill=false){
  if(input===image&&still===isStill)return;
  stopWorkers();input=image;still=isStill;resetSignal();ensure();ui();
 }
 function stop(){stopWorkers();input=null;resetSignal();frame.dataset.signalBurst='false';ui();}
 async function capture(job,w,h){
  let bitmap;
  try{
   bitmap=await sampler.sample(input,w,h,still?640:getProfile().name==='phone-light'?256:384);
   if(activeJob!==job||job.g!==generation)return;
   jobTimer=setTimeout(()=>{if(activeJob===job)job.e.fail();},5000);
   job.e.worker.postMessage({type:'frame',bitmap,token:job.id,time:job.now},[bitmap]);bitmap=null;
  }catch{if(activeJob===job)job.e.fail();}finally{bitmap?.close();}
 }
 function tick(now){
  if(input&&on()&&!night()&&outlined.checked&&!document.hidden&&(still||input.readyState>=2)){
   silhouette??=createSilhouette();silhouette.update(input,...dims(),now,still);
  }
  if(!on()||!night()||document.hidden||activeJob)return;
  if(!input||!still&&(input.readyState<2||input.currentTime===lastFrame))return;
  const ready=roles.map(k=>engines[k]).filter(e=>e?.state==='ready'&&(!still||!e.result));if(!ready.length)return;
  const spacing=Math.max(getProfile().name==='desktop'?85:118,average*1.18);
  if(now-last<spacing)return;
  const [w,h]=dims();if(!w||!h)return;
  last=now;lastFrame=input.currentTime;activeJob={e:ready[turn++%ready.length],id:++serial,g:generation,now:performance.now()};capture(activeJob,w,h);
 }
 function draw(ctx,now,{rect,width,height,mirrored,amount}){
  const a=amount*Number(strength.value)/100,[sw,sh]=dims();
  if(!input||!sw||!sh||!on()){frame.dataset.signalBurst='false';return;}
  if(night()){
   const visible=k=>{const r=engines[k]?.result;return r&&(still||now-r.time<Math.min(740,Math.max(360,average*3.2)))?r.points:[];};
   const data={face:visible('face'),hands:visible('hand')};
   drawNight(ctx,{rect,width,height,mirrored,amount:a,data,lines,calm:reduced.matches});
   frame.dataset.faceTraced=String(Boolean(data.face.length));frame.dataset.handsTraced=String(data.hands.length);
  }
  const target=!night()&&outlined.checked&&silhouette?.current(now,still)||null;
  const event=!reduced.matches&&(still&&!night()?heldBurst:burstClock(now-startTime));
  const burst=event&&signal.draw(ctx,{image:input,sw,sh,rect,mirrored,burst:event,amount:a*(night()?.62:1)*(event.gain??1),width,height,target});
  if(target)drawOutline(ctx,target,rect,mirrored,a,Boolean(burst));
  frame.dataset.signalBurst=String(Boolean(burst));
  frame.dataset.edgeLocked=String(Boolean(target));
  frame.dataset.signalScope=burst?(target?'subject':'frame'):'none';
 }
 style.addEventListener('change',()=>{stopWorkers();resetSignal();ensure();ui();invalidate(true);});
 enabled.addEventListener('change',()=>{if(!on())stopWorkers();else{resetSignal();ensure();}ui();invalidate(true);});
 strength.addEventListener('input',()=>{const output=$('level');output.textContent=`${strength.value}%`;if(!on())stopWorkers();else ensure();ui();invalidate(true);});
 outlined.addEventListener('change',()=>{silhouette?.reset();invalidate(true);});
 reduced.addEventListener('change',()=>invalidate(true));
 return {prime(){},start,stop,tick,draw,cameraStats:()=>({detector:night()?state():'not used · signal only',detectMs:Math.round(average),sampling:0})};
}
