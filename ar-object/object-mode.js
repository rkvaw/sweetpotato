// A single instance-segmentation job returns a box and its own verified mask.
import {iou} from './overlay.js?v=5';
import {createObjectGlitch} from './glitch.js?v=29';
import {DESKTOP_PREVIEW} from './preview-budget.js?v=28';
import {createFrameSampler} from './frame-sampler.js?v=28';
import {createMotionSampler,followMotion,seedMotion} from './mask-motion.js?v=30';

const bounds=p=>p&&[p.x,p.y,p.w,p.h].every(Number.isFinite)&&p.x>=0&&p.y>=0&&p.w>0&&p.h>0&&p.x+p.w<=1.00001&&p.y+p.h<=1.00001;
const shiftedBox=(b,p)=>{
 const x=Math.max(0,b.x+p.x),y=Math.max(0,b.y+p.y);
 return {x,y,w:Math.min(1,b.x+b.w+p.x)-x,h:Math.min(1,b.y+b.h+p.y)-y};
};
const score=p=>p.score + .16*Math.min(1,Math.sqrt(p.box.w*p.box.h)*2.4)-.23*Math.hypot(p.box.x+p.box.w/2-.5,p.box.y+p.box.h/2-.5);
export function chooseTarget(items, prior){
 const pool=items.filter(p=>p.label!=='person'&&p.score>=.33&&bounds(p.box));
 if(prior){
  const match=pool.filter(p=>p.label===prior.label&&iou(p.box,prior.box)>.23).sort((a,b)=>iou(b.box,prior.box)-iou(a.box,prior.box))[0];
  if(match)return match;
 }
 return [...pool].sort((a,b)=>score(b)-score(a))[0]||null;
}
export function createObjectMode({panel,frame,reduced,invalidate,getProfile=()=>DESKTOP_PREVIEW}){
 const $=id=>panel.querySelector(`#ar-object-${id}`),enabled=$('glitch'),strength=$('strength'),coords=$('coords');
 const glitch=createObjectGlitch(),sampler=createFrameSampler(),motionSampler=createMotionSampler();
 let input=null,still=false,paused=false,worker=null,state='idle',generation=0,job=null,timer=0;
 let target=null, candidates=[],serial=0, hasResult=false,lastRequest=-Infinity,lastFrame=-1,ms=0,failures=0,misses=0;
 let motion=null,lastMotion=-Infinity,motionFrame=-1,anchorFrame=null,motionMisses=0;
 function closeScene(a,b){
  if(!a||!b||a.width!==b.width||a.height!==b.height)return false;
  let error=0,samples=0;
  for(let i=0;i<a.pixels.length;i+=5){error+=Math.abs(a.pixels[i]-b.pixels[i]);samples++;}
  return error/samples<9;
 }
 function dimensions(){return still?[input?.naturalWidth,input?.naturalHeight]:[input?.videoWidth,input?.videoHeight];}
 function wantsGlitch(){return enabled.checked&&Number(strength.value)>0&&!reduced.matches;}
 function fresh(now){return target&&(still||now-target.checkedAt<Math.min(2000,Math.max(650,ms*1.7+250)));}
 function text(el,s){if(el.textContent!==s)el.textContent=s;}
 function refresh(){
  const p=fresh(performance.now())?target:null, [w,h]=dimensions();
  frame.dataset.objectDetector=state;frame.dataset.objectMask=String(Boolean(p));
  frame.dataset.objectCount=String(candidates.length);frame.dataset.objectTracking=p?'locked':'searching';
  frame.dataset.objectTarget=p?String(p.id):'';frame.dataset.objectDx=String(p?.mask.dx||0);
  text($('readout'),p?`${p.label} · ${Math.round(p.score*100)}%${coords.checked?` · ${Math.round(p.box.x*w)}, ${Math.round(p.box.y*h)} px`:''}`:'');
  text($('status'),paused?'Effects paused.':!input?'':state==='failed'?'Object Glitch couldn’t start in this browser.':!hasResult?'Starting object segmentation…':p&&reduced.matches?'Glitch off for reduced motion.':p&&wantsGlitch()?'Object mask active.':'');
 }
 function clearTarget(){target=motion=anchorFrame=null;motionMisses=0;glitch.reset();}
 function stop({effectsPaused=false}={}){
  generation++;clearTimeout(timer);worker?.terminate();worker=job=null;state='idle';input=null;still=false;paused=effectsPaused;
  clearTarget();sampler.clear();motionSampler.reset();candidates=[];hasResult=false;
  lastRequest=lastMotion=-Infinity;lastFrame=motionFrame=-1;ms=failures=misses=0;
  frame.dataset.objectGlitch='false';refresh();
 }
 function fail(){clearTimeout(timer);worker?.terminate();worker=job=null;state='failed';clearTarget();candidates=[];refresh();invalidate(true);}
 function receive(own,data){
  if(own!==worker)return;
  if(data.type==='ready'){clearTimeout(timer);state='ready';refresh();return;}
  if(data.type==='error'){fail();return;}
  if(data.type!=='instances'||!job||job.token!==data.token)return;
  const previous=job;job=null;clearTimeout(timer);
  const now=performance.now(),elapsed=now-previous.time;
  ms=ms?ms*.65+elapsed*.35:elapsed;hasResult=true;failures=0;
  frame.dataset.objectLatency=String(Math.round(elapsed));
  frame.dataset.objectLabels=data.items.map(p=>p.label).join(',');
  candidates=data.items.filter(p=>p.mask?.pixels instanceof ArrayBuffer&&p.mask.width*p.mask.height===p.mask.pixels.byteLength&&bounds(p.box));
  let pick=chooseTarget(candidates,target),reveal=false;
  const matches=p=>target&&target.label===p?.label&&iou(p.box,target.box)>.23;
  if(target&&!matches(pick)&&fresh(now)&&++misses<2){refresh();return;}
  if(pick){
   const mask={...pick.mask,pixels:new Uint8Array(pick.mask.pixels),time:previous.time};
   const seed=still?null:seedMotion(previous.reference,mask,pick.box);
   const current=still?null:motionSampler.sample(input,...dimensions());
   const shift=seed&&followMotion(seed,current);
   // A delayed model response must match the current video before it can paint.
   if(!still&&elapsed>240&&!shift&&!closeScene(previous.reference,current)){
    if(!fresh(now))clearTarget();
    refresh();return;
   }
   const same=matches(pick),id=same?target.id:++serial;
   if(!same)glitch.reset();
   mask.targetId=id;
   if(shift){mask.dx=shift.x;mask.dy=shift.y;pick={...pick,box:shiftedBox(pick.box,shift)};}
   reveal=!fresh(now);target={...pick,id,mask,checkedAt:now};misses=0;
   motion=seed;anchorFrame=previous.reference;motionMisses=0;
   lastMotion=now;motionFrame=input.currentTime;
  }else clearTarget();
  refresh();invalidate(reveal);
 }
 function prime(){
  if(worker||document.hidden)return;
  state='loading';
  try{
    const own=new Worker(new URL('./instances-worker.js?v=30',import.meta.url),{type:'module'});worker=own;
    own.onmessage=({data})=>receive(own,data);
    own.onerror=e=>{e.preventDefault();if(worker===own)fail();};own.onmessageerror=()=>{if(worker===own)fail();};
    timer=setTimeout(fail,30000);own.postMessage({type:'init'});
  }catch{fail();}
 }
 function start(image,isStill=false){
  if(input===image&&still===isStill)return;
  if(input||state==='failed')stop();
  input=image;still=isStill;paused=false;prime();refresh();
 }
 let token=0;
 async function capture(current,image,w,h){
  let bitmap;
  try{
   bitmap=await sampler.sample(image,w,h,still?640:getProfile().name==='phone-light'?416:550);
   if(job!==current||current.generation!==generation)return;
   if(!still&&bitmap.width&&bitmap.height)current.reference=motionSampler.sample(bitmap,w,h);
   timer=setTimeout(fail,8000);
   worker.postMessage({type:'segment',token:current.token,bitmap,preferred:target?.box||null},[bitmap]);bitmap=null;
  }catch{
   if(job===current){job=null;clearTimeout(timer);if(++failures>=3)fail();}
  }finally{bitmap?.close();}
 }
 function track(now){
  if(!target||!anchorFrame||now-lastMotion<85||input.currentTime===motionFrame)return;
  motionFrame=input.currentTime;lastMotion=now;
  const current=motionSampler.sample(input,...dimensions()),shift=followMotion(motion,current);
  if(!shift){
   if(closeScene(anchorFrame,current)){motionMisses=0;return;}
  if(++motionMisses>=3){clearTarget();refresh();}
   return;
  }
  motionMisses=0;
  target.box=shiftedBox(motion.box,shift);
  target.mask.dx=shift.x;target.mask.dy=shift.y;
 }
 function tick(now){
  if(!input||document.hidden||!still&&input.readyState<2)return;
  if(fresh(now))track(now);else if(target){clearTarget();refresh();}
  if(!wantsGlitch()||state!=='ready'||job||still&&hasResult)return;
  if(!still&&input.currentTime===lastFrame)return;
  const p=getProfile(),interval=Math.max(p.name==='desktop'?155:p.name==='phone-light'?275:205,Math.min(900,ms*1.24));
  if(now-lastRequest<interval)return;
  const [w,h]=dimensions();if(!w||!h)return;
  lastRequest=now;lastFrame=input.currentTime;
  job={token:++token,generation,time:performance.now(),reference:null};capture(job,input,w,h);
 }
 function draw(ctx,now,{rect,width,height,mirrored,amount}){
  const [w,h]=dimensions();if(!w||!h)return;
  const p=fresh(now)?target:null,profile=getProfile();
  let crop=null;
  try{crop=glitch.draw(ctx,{image:input,sourceWidth:w,sourceHeight:h,target:p,mask:p?.mask,
   rect:{x:rect.x,y:rect.y,w:rect.sw,h:rect.sh},mirrored,width,height,strength:amount*Number(strength.value)/100,
   time:now,enabled:wantsGlitch(),reduced:reduced.matches,edge:profile.glitchEdge,refreshMs:Math.min(profile.glitchMs,50),fast:!still});}
  catch{glitch.reset();}
  frame.dataset.objectGlitch=String(Boolean(crop));
  if(!crop||!p)return;
  frame.dataset.objectDx=String(p.mask.dx||0);
  const label=coords.checked?`${p.label} · ${Math.round(p.box.x*w)}, ${Math.round(p.box.y*h)} px`:`${p.label} · ${Math.round(p.score*100)}%`;
  ctx.save();ctx.font='11px ui-monospace, monospace';ctx.strokeStyle='#081721';ctx.lineWidth=2.5;ctx.fillStyle='#e5f4ed';
  const x=Math.max(8,Math.min(crop.x+4,width-ctx.measureText(label).width-8)),y=Math.max(18,Math.min(crop.y-7,height-12));
  ctx.strokeText(label,x,y);ctx.fillText(label,x,y);ctx.restore();
 }
 function onOptions(){refresh();invalidate(true);}
 enabled.addEventListener('change',onOptions);coords.addEventListener('change',onOptions);
 strength.addEventListener('input',()=>{text($('level'),`${strength.value}%`);onOptions();});
 reduced.addEventListener('change',onOptions);
 const cameraStats=()=>({detector:state,detectMs:Math.round(ms),sampling:failures});
 return {prime,start,stop,tick,draw,cameraStats};
}
