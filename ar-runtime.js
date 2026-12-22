// User-supplied local webcam renderer, adapted to a native in-page dialog.
import {createTraceRenderer} from './ar-trace.js?v=24';
import {createLocalRecorder} from './ar-recorder.js?v=22';
import {createObjectMode} from './ar-object/reference-mode.js?v=33';
import {createFaceFollow} from './ar-object/face-follow.js?v=28';
import {cameraOptions,createPreviewBudget,faceMatrix,isPhonePreview,overlayScale} from './ar-object/preview-budget.js?v=28';
import {createPerfReadout} from './ar-object/perf-readout.js?v=28';
export function createCameraExperience(dialog){
'use strict';
const TAU=Math.PI*2, clamp=(x,a=0,b=1)=>Math.min(b,Math.max(a,x)), mix=(a,b,t)=>a+(b-a)*t;
const rng=seed=>()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296;};
const noise=n=>{const s=Math.sin(n*127.1+311.7)*43758.5453123;return s-Math.floor(s);};
const palette=['#22ffe1','#39caff','#b17bff','#ff58ce','#baff48','#ffc857'];
const Make=(w,h)=>Object.assign(document.createElement('canvas'),{width:w,height:h});
const MW=1416,MH=870, demoArt=Make(MW,MH), A=demoArt.getContext('2d');
const demoAnchors=[], wideWater=[], demoCurves=[];
function line(c,a,b,d,e){c.beginPath();c.moveTo(a,b);c.lineTo(d,e);c.stroke();}
function blob(c,x,y,rx,ry,col){c.fillStyle=col;c.beginPath();c.ellipse(x,y,rx,ry,0,0,TAU);c.fill();}
function warm(c,x,y,r,inner,outer){const d=c.createRadialGradient(x,y,0,x,y,r);d.addColorStop(0,inner);d.addColorStop(1,outer);c.fillStyle=d;c.fillRect(x-r,y-r,2*r,2*r);}
function buildDemo(){
 const r=rng(902376);
 const sky=A.createLinearGradient(0,0,0,610);sky.addColorStop(0,'#1a2748');sky.addColorStop(.54,'#536184');sky.addColorStop(.83,'#9b8aa7');sky.addColorStop(1,'#e5b8a2');A.fillStyle=sky;A.fillRect(0,0,MW,MH);
 warm(A,893,385,473,'#e6d7a86b','#cabca100');warm(A,320,91,453,'#091d367b','#11294200');
 for(let i=0;i<101;i++){
   const x=r()*MW,y=30+r()*483,rad=24+r()*158;
   warm(A,x,y,rad,i%3?'#abc9c30d':'#d4ce9a16','#d4ce9a00');
 }
 const smudge=Make(MW,420), S=smudge.getContext('2d');
 for(let i=0;i<73;i++){
   const x=r()*MW,y=106+r()*287,rx=38+r()*220,ry=1.3+r()*23,tints=['#abc0ad12','#d2c8a21a','#adc6bf2d','#4d6c711f'];
   S.save();S.translate(x,y);S.scale(1,ry/rx);warm(S,0,0,rx,tints[i%4],'#fff5de00');S.restore();
 }
 A.drawImage(smudge,0,0);
 function ridge(y,amp,color,salt){
   A.fillStyle=color;A.beginPath();A.moveTo(0,MH);
   for(let x=0;x<=MW+4;x+=4){let u=x/MW;let hh=Math.sin(u*7.2+salt)*.49+Math.sin(u*13+salt*.6)*.26+Math.cos(u*28-salt)*.16+Math.sin(u*62+salt)*.063+Math.cos(u*180+salt)*.023;A.lineTo(x,y+amp*hh);}
   A.lineTo(MW,MH);A.closePath();A.fill();
 }
 ridge(471,162,'#77918b',1.3);ridge(494,120,'#5d807b',3.4);ridge(520,67,'#4c7271',2.9);ridge(532,47,'#406763',.33);
 for(let i=0;i<450;i++){
   const x=r()*MW,y=534+r()*13,k=3+(r()**2)*24;
   A.fillStyle=i%3?'#315452c7':'#4b7270c2';A.beginPath();A.moveTo(x-k*.27,y);A.lineTo(x,y-k);A.lineTo(x+k*.21,y);A.fill();
 }
 A.fillStyle='#597d77';A.fillRect(0,541,MW,2);
 const lake=A.createLinearGradient(0,537,0,MH);lake.addColorStop(0,'#78948b');lake.addColorStop(.22,'#638580');lake.addColorStop(.47,'#456a6c');lake.addColorStop(1,'#223f47');A.fillStyle=lake;A.fillRect(0,543,MW,MH-543);
 warm(A,882,570,359,'#c2bd8a6e','#c3bd9000');
 for(let i=0;i<1250;i++){
   const x=r()*MW,y=545+r()**1.4*300,f=(y-540)/MH,w=(.9+r()*72)*(.09+3*f);
   A.strokeStyle=i%4===0?'#d5ded048':i%3===0?'#90b3af35':'#152f3830';A.lineWidth=.45+r()*(.52+f*2);line(A,x,y,x+w,y+(r()-.5)*1.2);
   if(i%33===0&&x>500&&x<1090)wideWater.push([x/MW,y/MH,.25+r()*.45]);
 }
 const leaves=[];
 function branch(x,y,len,angle,thickness,depth){
   const ux=Math.cos(angle),uy=Math.sin(angle),cx=x+ux*len*.51,cy=y+uy*len*.54,dx=x+len*ux,dy=y+len*uy;
   A.strokeStyle=depth>2?'#152e32':'#284844';A.lineWidth=thickness;A.lineCap='round';A.beginPath();A.moveTo(x,y);A.quadraticCurveTo(cx+uy*len*.13,cy-ux*len*.09,dx,dy);A.stroke();
   if(depth>1&&dy>45&&dx<MH*1.54&&dx>720){
     demoAnchors.push({x:dx/MW,y:dy/MH,angle:angle+.1,quality:.29+r()*.67,motion:.16+r()*.17,group:'frond'});
   }
   if(depth>=2&&len>30&&dx>740&&dx<1345&&dy>56){
     demoCurves.push({id:demoCurves.length+1,age:6,quality:.58+noise(dx)*.41,points:Array.from({length:15},(_,i)=>{
       const f=i/14,m=2*f*(1-f),q=(1-f)**2;
       return [(q*x+m*(cx+uy*len*.13)+f*f*dx)/MW,(q*y+m*(cy-ux*len*.09)+f*f*dy)/MH];
     })});
   }
   if(depth===0){leaves.push([dx,dy,6+r()*30]);return;}
   branch(dx,dy,len*(.61+r()*.17),angle+(.08+r()*.33)*(r()>.45?-1:1),thickness*.62,depth-1);
   branch(x+(dx-x)*.71,y+(dy-y)*.71,len*(.53+r()*.19),angle+(.34+r()*.57)*(r()>.46?-1:1),thickness*.51,depth-1);
   if(depth>=3)branch(cx,cy,len*(.35+r()*.30),angle-(.55+r()*.32),thickness*.36,depth-2);
 }
 branch(1245,832,315,-1.82,44,5);branch(1175,605,198,-2.30,22,5);branch(1156,535,230,-1.26,15,4);branch(1139,418,169,-2.45,11,4);branch(1164,634,132,-.70,14,3);
 for(const [x,y,rad] of leaves){
   const pick=['#2d514a','#30574d','#436056','#526e59','#203f3e'];
   for(let i=0;i<29;i++){
     const a=r()*TAU,s=Math.sqrt(r())*rad;blob(A,x+Math.cos(a)*s,y+Math.sin(a)*s*.66,1.1+r()*4.5,.7+r()*2.2,pick[(r()*pick.length)|0]+(i%3?'ab':'df'));
   }
 }
 for(let i=0;i<123;i++){
   const left=i<63,x=left?r()**2*277:MW-r()**2*360,y=MH+17-r()*39,len=14+r()**1.65*151,k=(r()-.53)*len*.78,ex=x+k,ey=y-len;
   A.strokeStyle=['#142d32','#1d393a','#2f4e45','#426056'][i%4];A.lineWidth=.6+r()*2.9;A.beginPath();A.moveTo(x,y);A.quadraticCurveTo(x-k*.19,y-len*.64,ex,ey);A.stroke();
   if(i%3===0){blob(A,ex,ey+4,1.6+r()*2.4,4+r()*4,'#203d37');}
 }
 warm(A,0,MH,400,'#102c38ab','#102c3800');warm(A,MW,MH,490,'#102a33bc','#102a3300');
 for(let i=0;i<25000;i++){const x=r()*MW,y=r()*MH;A.fillStyle=i%2?'#d6e3d30c':'#101d1f0c';A.fillRect(x,y,i%9?1:2,1);}
 demoAnchors.sort((a,b)=>b.quality-a.quality);
 const unique=[];for(const a of demoAnchors){if(unique.every(b=>Math.hypot(a.x-b.x,(a.y-b.y)*.78)>.039))unique.push(a);}
 demoAnchors.splice(0,demoAnchors.length,...unique.slice(0,18));
}
let demoBuilt=false;
function cover(w,h,sw,sh,ax=.57,ay=.50){const k=Math.max(w/sw,h/sh);return {x:(w-sw*k)*ax,y:(h-sh*k)*ay,sw:sw*k,sh:sh*k};}
function bird(t){
 const f=(t%16)/16;
 return [.92-.70*f,.43-.113*Math.sin(f*Math.PI)-f*.067,Math.sin(t*13)];
}
function sampleScene(ctx,w,h,t,reduced){
 const p=cover(w,h,MW,MH),time=t;
 ctx.drawImage(demoArt,p.x,p.y,p.sw,p.sh);
 ctx.save();ctx.translate(p.x,p.y);ctx.scale(p.sw/MW,p.sh/MH);
 for(let i=0;i<wideWater.length;i++){
   const [x,y,s]=wideWater[i],phase=time*s+i*.91,pulse=.5+.5*Math.cos(phase);
   if(pulse<.35)continue;
   const xx=x*MW+Math.sin(phase)*7, yy=y*MH, dx=10+s*(10+14*pulse);
   ctx.globalAlpha=pulse*.29;ctx.strokeStyle=i%3===0?'#e4e9cf':'#c3dfda';ctx.lineWidth=.65+s;line(ctx,xx-dx,yy,xx+dx,yy);
 }
 ctx.globalAlpha=.94;ctx.lineWidth=1.35;ctx.strokeStyle='#132d34';ctx.lineCap='round';
 const [x,y,phase]=bird(time), bx=x*MW,by=y*MH;
 ctx.beginPath();ctx.moveTo(bx-8,by-1);ctx.quadraticCurveTo(bx-2,by-5-phase*3,bx,by);ctx.quadraticCurveTo(bx+3,by-5-phase*3,bx+9,by-2);ctx.stroke();
 ctx.restore();
}

const $=id=>document.getElementById(id==='camera'?'ar-camera-switch':'ar-'+id), frame=$('view'), camera=$('video');
const scene=$('scene'), surface=$('effects'), G=scene.getContext('2d'), E=surface.getContext('2d');
const thumb=Make(112,84), thumbctx=thumb.getContext('2d',{willReadFrequently:true});
const reduced=matchMedia('(prefers-reduced-motion: reduce)');
const preview=createPreviewBudget(isPhonePreview()), perf=createPerfReadout();
frame.dataset.preview=preview.mobile?'phone':'desktop';
let W=0,H=0,D=1,mode='entry',effects=true,strength=.78,mirrored=false,facing='environment';
let tracks=new Map(), motes=[], worker=null,pending=false,cancelToken=0,sceneEpoch=0,stream=null,starting=false,analysisAt=-Infinity,lastSource=-1;
let sizeRect=null,faceRect=null,faceWanted=false,faceStyled=false,pan=[0,0],fps=1,lastTick=0,lastRender=0,lastScene=0,timer=0,frameHandle=0;
let sceneRaf=0,fallbackWorker=false;
const startClock=performance.now();
const halos=palette.map(color=>{const c=Make(24,24),g=c.getContext('2d');warm(g,12,12,12,color+'e8',color+'00');return c;});
const normalDraw=()=>mode==='demo'||mode==='entry';
const sampleUrl=new URL('./ar-object/assets/sample.png',import.meta.url).href;
let stillImage=null,stillIsLocal=false,stillUrl=null;
const objectStill=()=>mode==='demo'&&effectMode==='object'?stillImage:null;
function clearStill(){
 if(stillUrl)URL.revokeObjectURL(stillUrl);
 stillUrl=null;stillImage=null;stillIsLocal=false;
}
function report(text='',duration=4100){
 clearTimeout(timer);$('message').textContent=text;
 if(text)timer=setTimeout(()=>{$('message').textContent='';},duration);
}
function setStatus(text,live=false){$('status').textContent=text;$('status').dataset.live=String(live);}
function screen(){
 const active=mode==='live'||mode==='demo';
 frame.dataset.mode=mode;
 frame.setAttribute('aria-busy',String(mode==='opening'));
 $('launch').hidden=mode!=='entry';$('controls').hidden=!active;
 $('camera').hidden=mode!=='live';$('framing').hidden=mode!=='live';camera.hidden=mode!=='live';scene.hidden=!normalDraw();
 $('fx').setAttribute('aria-pressed',String(effects));
 $('controls-live').hidden=mode!=='demo';$('exit').hidden=mode!=='live';
 $('object-panel').hidden=effectMode!=='object'||!active;
 $('trace-panel').hidden=effectMode!=='baby'||!active;
 const sourceName=objectStill()?(stillIsLocal?'Local image':'Object sample'):'Illustrated sample';
 setStatus(mode==='demo'?sourceName:'',mode==='live');
 resize();
}
function resize(){
 if(!dialog.open)return;
 const vw=window.visualViewport?.width||window.innerWidth,vh=window.visualViewport?.height||window.innerHeight;
 if(vw>0&&vh>0){
  const wpx=`${Math.floor(vw)}px`,hpx=`${Math.floor(vh)}px`;
  if(dialog.style.width!==wpx)dialog.style.width=wpx;
  if(dialog.style.height!==hpx)dialog.style.height=hpx;
 }
 if(frame.style.width!==dialog.style.width)frame.style.width=dialog.style.width;
 if(frame.style.height!==dialog.style.height)frame.style.height=dialog.style.height;
 const {width,height}=frame.getBoundingClientRect();
 if(width<1||height<1)return;
 const scale=overlayScale(preview.profile(),devicePixelRatio||1,width,height);
 if(W===width&&H===height&&D===scale)return;
 W=width;H=height;D=scale;
 frame.dataset.previewTier=preview.profile().name;
 for(const s of [scene,surface]){s.width=Math.round(W*D);s.height=Math.round(H*D);}
 G.setTransform(D,0,0,D,0,0);E.setTransform(D,0,0,D,0,0);
 sizeRect=null;lastScene=0;lastRender=0;
}
new ResizeObserver(resize).observe(frame);
window.addEventListener('resize',resize);
window.visualViewport?.addEventListener('resize',resize);
// Trace in camera coordinates so the path stays on the visible curve in both fit modes.
let contours=[];
const contourInk=[['#22ffe1','#39caff','#e0fff7'],['#b17bff','#ff58ce','#fff0ff'],['#39caff','#baff48','#f1ffe0'],['#ffc857','#ff58a0','#fff5d6']];
function drawContours(t,amount){
 const budget=fps<.70?18:29;
 for(let slot=0;slot<Math.min(contours.length,budget);slot++){
  const {id,points,quality,age}=contours[slot];if(points.length<2)continue;
  const coords=points.map(([x,y])=>project(x,y)),start=coords[0],end=coords.at(-1);
  const hue=id%contourInk.length,[a,b,c]=contourInk[hue];
  const grad=E.createLinearGradient(...start,...end);grad.addColorStop(0,a+'b0');grad.addColorStop(.53,b);grad.addColorStop(1,a+'b0');
  const strength=amount*(.59+quality*.35)*(.53+Math.min(age,4)*.1175);
  E.beginPath();E.moveTo(...start);
  for(let j=1;j<coords.length-1;j++){
   const p=coords[j],q=coords[j+1];E.quadraticCurveTo(...p,(p[0]+q[0])*.5,(p[1]+q[1])*.5);
  }
  E.lineTo(...end);E.lineJoin='round';E.lineCap='round';
  // Layered strokes give a brighter halo without per-frame blur filters.
  E.strokeStyle=a;E.lineWidth=8;E.globalAlpha=clamp(strength*.10);E.stroke();
  E.lineWidth=4.5;E.globalAlpha=clamp(strength*.36);E.stroke();
  E.strokeStyle=grad;E.lineWidth=1.8;E.globalAlpha=clamp(strength*1.18);E.stroke();
  if(slot>19)continue;
  const count=coords.length>34?3:coords.length>13?2:1;
  for(let k=0;k<count;k++){
   const f=((t*(.12+noise(id)*.16)+noise(id+8)+k/count)%1)*(coords.length-1),i=f|0;
   const p=coords[i],q=coords[Math.min(i+1,coords.length-1)],x=mix(p[0],q[0],f-i),y=mix(p[1],q[1],f-i);
   E.globalAlpha=clamp(strength*.88);E.drawImage(halos[(id+1)%palette.length],x-9,y-9,18,18);
   E.fillStyle=c;E.globalAlpha=clamp(strength*1.45);E.fillRect(x-1.2,y-1.2,2.4,2.4);
  }
 }
}
function contain(w,h,sw,sh){const k=Math.min(w/sw,h/sh);return {x:(w-sw*k)*.5,y:(h-sh*k)*.5,sw:sw*k,sh:sh*k};}
let fit='full',faceBasis='';
const faceFollow=createFaceFollow(()=>{setFaceFollow(false);report('Face Follow unavailable in this browser.');},preview.profile);
function clearFacePlacement(){
 faceRect=null;faceBasis='';
 if(!faceStyled)return;
 for(const key of ['left','top','right','bottom','width','height','objectFit','transform','transformOrigin','willChange'])camera.style[key]='';
 faceStyled=false;
}
function setFaceFollow(enabled){
 faceWanted=Boolean(enabled)&&mode==='live';
 $('face-follow').setAttribute('aria-pressed',String(faceWanted));
 if(faceWanted)faceFollow.start();
 else{faceFollow.stop();clearFacePlacement();if(mode==='live')render(performance.now(),true);}
}
function updateFace(now){
 if(!faceWanted||!W||!H||!camera.videoWidth||!camera.videoHeight)return;
 faceFollow.tick(now,camera);
 const base=baseCameraRect(),basis=`${base.sw}/${base.sh}`;
 faceRect=faceFollow.view(now,base,W,H,camera.videoWidth,camera.videoHeight,mirrored);
 if(basis!==faceBasis){
  for(const [key,value] of Object.entries({left:'0px',top:'0px',right:'auto',bottom:'auto',width:`${base.sw}px`,height:`${base.sh}px`,objectFit:'fill',transformOrigin:'0 0',willChange:'transform'}))camera.style[key]=value;
  faceBasis=basis;faceStyled=true;
 }
 const matrix=faceMatrix(base,faceRect,mirrored);
 if(camera.style.transform!==matrix)camera.style.transform=matrix;
}
const cameraGrade='saturate(1.22) contrast(1.045) brightness(1.025)';
function setFraming(value){
 if(value!=='full'&&value!=='fill')return;
 fit=value;camera.dataset.fit=value;
 $('fit-full').setAttribute('aria-pressed',String(value==='full'));
 $('fit-fill').setAttribute('aria-pressed',String(value==='fill'));
 sizeRect=null;render(performance.now(),true);
}

function baseCameraRect(){
 if(!sizeRect)sizeRect=(fit==='fill'?cover:contain)(W,H,camera.videoWidth||4,camera.videoHeight||3,.5,.5);
 return sizeRect;
}
function sourceRect(){
 const still=objectStill();
 if(still)return contain(W,H,still.naturalWidth,still.naturalHeight);
 if(mode!=='live')return cover(W,H,MW,MH);
 return faceRect||baseCameraRect();
}
function project(x,y){const a=sourceRect();return [a.x+(mirrored&&mode==='live'?1-x:x)*a.sw,a.y+y*a.sh];}
function resetScene(){
 sceneEpoch++;tracks.clear();motes=[];contours=[];pan=[0,0];pending=false;lastSource=-1;analysisAt=-Infinity;
 if(worker)worker.postMessage({type:'reset'});
}
function dissolveTrack(id,o,t){
 for(let j=0;j<3;j++)mote(o,t,j,id+7);
}
function makeWorker(){
 if(worker)return true;
 if(!window.Worker){fallbackWorker=true;return false;}
 try{
  worker=new Worker(new URL('./ar-worker.js?v=22',import.meta.url));
  worker.addEventListener('message',({data:r})=>{
   if(r.generation!==sceneEpoch||mode!=='live')return;
   pending=false;if(!effects||!strength)return;
   const time=performance.now();lastAnalysis=time;pan=r.pan;contours=r.contours;
   const confirmed=new Set();
   for(const a of r.anchors){
    const p=tracks.get(a.id);
    if(p){
      p.u=a.x;p.v=a.y;p.angle=a.angle;p.motion+=(a.motion-p.motion)*.44;p.quality=a.quality;p.stability=a.stability;p.last=time;
      p.release=-1;p.x=a.x;p.y=a.y;
    }else{tracks.set(a.id,{...a,u:a.x,v:a.y,born:time,last:time,release:-1,next:time+70+noise(a.id)*800});}
    confirmed.add(a.id);
   }
   const snapshot=Array.from(tracks);
   for(const [id,p] of snapshot)if(!confirmed.has(id)&&time-p.last>165&&p.release<0){p.release=time;if(!reduced.matches)dissolveTrack(id,p,time);}
   if(r.trust&&(Math.abs(pan[0])+Math.abs(pan[1])>.001))for(const m of motes){m.x+=pan[0]*.75;m.y+=pan[1]*.75;}
   render(time);
  });
  worker.addEventListener('error',()=>{pending=false;fallbackWorker=true;worker?.terminate();worker=null;if(mode==='live')report('Camera is active, but this browser could not start the effects worker.');});
  return true;
 }catch(_){fallbackWorker=true;return false;}
}
function scheduleVideo(){
 if(mode!=='live'||frameHandle)return;
 const token=cancelToken;
 const tick=(now)=>{
  frameHandle=0;if(mode!=='live'||token!==cancelToken)return;
  scheduleVideo();
  if(!effects||strength===0||pending||camera.readyState<2||camera.currentTime===lastSource||fallbackWorker)return;
  const p=preview.profile();
  if(now-analysisAt<(reduced.matches?190:Math.max(p.traceMs,fps<.67?115:75)))return;
  if(!makeWorker())return;
  analysisAt=now;lastSource=camera.currentTime;pending=true;
  try{
   const long=Math.min(p.traceEdge,fps<.67?224:288),vw=camera.videoWidth,vh=camera.videoHeight;
   const w=Math.max(48,Math.round(vw*long/Math.max(vw,vh))),h=Math.max(48,Math.round(vh*long/Math.max(vw,vh)));
   if(thumb.width!==w||thumb.height!==h){thumb.width=w;thumb.height=h;}
   thumbctx.drawImage(camera,0,0,w,h);
   const a=thumbctx.getImageData(0,0,w,h).data;
   worker.postMessage({type:'frame',generation:sceneEpoch,pixels:a.buffer,w,h,limit:Math.min(p.traceLimit,fps<.67?22:34)},[a.buffer]);
  }catch(_){pending=false;report('This browser could not read the camera frames.');}
 };
 frameHandle=camera.requestVideoFrameCallback?camera.requestVideoFrameCallback(tick):requestAnimationFrame(tick);
}
function stopEdge(){
 if(frameHandle){camera.cancelVideoFrameCallback?camera.cancelVideoFrameCallback(frameHandle):cancelAnimationFrame(frameHandle);frameHandle=0;}
 if(worker)worker.terminate();worker=null;fallbackWorker=false;resetScene();
}
function cancelCapture(){
 localRecording.cancelActive();
 objectMode.stop();stopEdge();faceFollow.stop();clearFacePlacement();preview.reset();
 if(stream){stream.getTracks().forEach(track=>track.stop());stream=null;}
 camera.pause();camera.srcObject=null;
}
function stopCamera(){
 cancelToken++;cancelCapture();starting=false;faceWanted=false;
 $('face-follow').setAttribute('aria-pressed','false');
 $('start').disabled=false;$('camera').disabled=false;$('start').textContent='Enable camera';
}
function closeControls(){ $('popover').hidden=true;$('settings').setAttribute('aria-expanded','false'); }
function demoMode(){
 if(effectMode==='object'){showObjectStill();return;}
 stopCamera();clearStill();closeControls();report();$('entry-error').textContent='';mode='demo';mirrored=false;screen();
}
async function showObjectStill(file){
 if(file&&(!['image/png','image/jpeg','image/webp'].includes(file.type)||file.size>25*1024*1024)){
  const message='Choose a PNG, JPEG or WebP under 25 MB.';
  if(mode==='entry')$('entry-error').textContent=message;else report(message);
  return;
 }
 stopCamera();clearStill();closeControls();report();
 const token=cancelToken,image=new Image();
 mode='demo';mirrored=false;$('entry-error').textContent='';
 setEffectMode('object',false);setStatus(file?'Opening local image…':'Loading object sample…');
 try{
  stillUrl=file?URL.createObjectURL(file):null;image.src=stillUrl||sampleUrl;await image.decode();
  if(token!==cancelToken||!dialog.open)return;
  if(!image.naturalWidth||image.naturalWidth*image.naturalHeight>24e6)throw Error('Image size');
  stillImage=image;stillIsLocal=Boolean(file);screen();syncPipelines();render(performance.now(),true);
 }catch{
  if(token!==cancelToken)return;
  clearStill();mode='entry';screen();
  $('entry-error').textContent=file?'Image could not open. Try a smaller PNG, JPEG or WebP.':'Object sample could not load. Try a local image or the camera.';
 }
}
function leave(){closePanel();}
function cameraPolicyBlocked(){
 const policy=document.permissionsPolicy||document.featurePolicy;
 try{return policy?.allowsFeature('camera')===false;}catch(_){return false;}
}
function cameraError(e){
 if(e.name==='NotFoundError'||e.name==='DevicesNotFoundError')return 'No camera was found. Connect or enable a camera, then try again.';
 if(e.name==='NotReadableError'||e.name==='TrackStartError'||e.name==='AbortError')return 'The camera is busy or unavailable. Close other camera apps and try again.';
 if(e.name==='NotAllowedError'||e.name==='SecurityError')return 'Camera permission was denied. Allow Camera in your browser and in your device’s privacy settings, then try again.';
 if(e.name==='CameraFrameTimeout')return 'The camera opened but sent no frames. Close other camera apps or refresh this page.';
 if(e.name==='OverconstrainedError')return 'That camera is not available on this device.';
 return 'The camera could not start. Try opening this HTTPS page directly in Chrome or Edge.';
}
function waitForCameraFrame(){
 if(camera.readyState>=2&&camera.videoWidth)return Promise.resolve();
 return new Promise((resolve,reject)=>{
  const clean=()=>{clearTimeout(watch);camera.removeEventListener('loadeddata',ready);camera.removeEventListener('playing',ready);camera.removeEventListener('error',failed);};
  const ready=()=>{if(camera.videoWidth&&camera.readyState>=2){clean();resolve();}};
  const failed=()=>{clean();reject(Object.assign(Error('Video failed to play'),{name:'NotReadableError'}));};
  const watch=setTimeout(()=>{clean();reject(Object.assign(Error('Camera frame timeout'),{name:'CameraFrameTimeout'}));},7000);
  camera.addEventListener('loadeddata',ready);camera.addEventListener('playing',ready);camera.addEventListener('error',failed);ready();
 });
}
async function requestCamera(next,switching=false){
 if(mode==='demo'){clearStill();closeControls();}
 if(!switching){mode='opening';screen();}
 const media=navigator.mediaDevices;
 if(cameraPolicyBlocked()||!window.isSecureContext||!media?.getUserMedia){
  if(!switching){mode='entry';screen();}
  $('entry-error').textContent=window.top!==window.self?'This preview cannot use your camera. Open the portfolio directly rather than inside an embedded preview.':'This window cannot use a camera. Open the portfolio over HTTPS in Chrome or Edge, or use localhost for a local preview.';
  return false;
 }
 const prior=facing,token=++cancelToken;starting=true;
 $('entry-error').textContent='';
 $('start').textContent='Cancel camera request';$('start').disabled=false;$('camera').disabled=true;
 cancelCapture();
 try{
  const options=cameraOptions(next,switching,preview.mobile);
  let result;
  try{
   const pending=media.getUserMedia({video:options,audio:false});
   // Start the native prompt first. On phones the local models can warm while
   // permission/camera startup is pending; no frames are read until live.
   if(preview.mobile&&effectMode==='object'&&effects&&strength>0)objectMode.prime();
   result=await pending;
  }
  catch(e){
   if(token!==cancelToken||switching||!['NotFoundError','OverconstrainedError'].includes(e.name))throw e;
   result=await media.getUserMedia({video:true,audio:false});
  }
  if(token!==cancelToken){result.getTracks().forEach(t=>t.stop());return false;}
  stream=result;const track=result.getVideoTracks()[0],settings=track.getSettings?.()||{};
  facing=settings.facingMode||next;mirrored=facing==='user';camera.dataset.mirror=String(mirrored);camera.srcObject=result;camera.hidden=false;
  const frameReady=waitForCameraFrame();
  let playing;
  try{playing=camera.play();}catch(e){playing=Promise.reject(e);}
  await Promise.all([playing,frameReady]);if(token!==cancelToken)return false;
  track.addEventListener('ended',()=>{if(token===cancelToken){leave();$('entry-error').textContent='The camera disconnected.';}});
  $('entry-error').textContent='';mode='live';resetScene();screen();syncPipelines();if(faceWanted)faceFollow.start();return true;
 }catch(e){
  if(token!==cancelToken)return false;
  cancelCapture();
  if(switching&&['NotFoundError','OverconstrainedError','DevicesNotFoundError'].includes(e.name)){
   if(await requestCamera(prior,false))report('No second camera found. The previous camera is still active.');
  }else{mode='entry';screen();$('entry-error').textContent=cameraError(e);}
  return false;
 }finally{if(token===cancelToken){starting=false;$('start').disabled=false;$('camera').disabled=false;$('start').textContent='Enable camera';}}
}
function mote(a,now,i,id){
 if(motes.length>=195)return;
 const salt=id*15.67+i*7.29+Math.floor(now/110), q=noise(salt),r=noise(salt+8), theta=a.angle+(r-.5)*1.7;
 motes.push({x:a.x,y:a.y,dx:Math.cos(theta)*(.004+q*.017),dy:Math.sin(theta)*(.004+r*.014)-.012,b:now,ttl:680+r*1250,size:1.1+q*2.1,color:(id+i)%palette.length});
}
function filament(x,y,id,o,t,alpha,sample){
 const phase=noise(id+7)*TAU, quality=clamp(o.quality,.15,1),motion=reduced.matches?0:o.motion||0;
 const theta=(mirrored&&mode==='live'?Math.PI-o.angle:o.angle), angle=theta+Math.cos(phase+t*.47)*.24;
 const size=clamp(Math.min(W,H)*.056,20,58)*(quality*.58+.73), dx=Math.cos(angle),dy=Math.sin(angle);
 const color=palette[(id+2)%palette.length], bend=Math.sin(phase+t*.64)*.37;
 E.lineCap='round';
 for(let side=-1;side<=1;side+=2){
  const px=x+side*dx*size,py=y+side*dy*size;
  const bx=x+side*dx*size*.53-dy*bend*size,by=y+side*dy*size*.53+dx*bend*size;
  E.strokeStyle=color;E.globalAlpha=clamp(alpha*(.42+quality*.28));E.lineWidth=.95;
  E.beginPath();E.moveTo(x,y);E.quadraticCurveTo(bx,by,px,py);E.stroke();
  for(let sprig=0;sprig<2;sprig++){
   if(!sample&&quality<.55&&sprig===1)continue;
   const f=.26+sprig*.27, qq=f*(1-f)*2, fx=mix(x,px,f)+qq*(bx-mix(x,px,.5)),fy=mix(y,py,f)+qq*(by-mix(y,py,.5));
   const a=angle+(side<0?Math.PI:0)+(sprig===0?-1:1)*(.57+motion*.23);
   const rx=Math.cos(a)*size*(.20+quality*.25),ry=Math.sin(a)*size*(.20+quality*.25);
   E.globalAlpha=clamp(alpha*(.30+quality*.18));E.beginPath();E.moveTo(fx,fy);E.quadraticCurveTo(fx+rx*.30-dy*2,fy+ry*.48+dx*2,fx+rx,fy+ry);E.stroke();
  }
  for(let i=0;i<4;i++){
   const f=(t*(.151+motion*.15)+i*.235+noise(id)*.73+(side>0?.17:0))%1,j=2*f*(1-f);
   const tx=(1-f)**2*x+j*bx+f*f*px,ty=(1-f)**2*y+j*by+f*f*py;
   const a=(.43+.57*Math.sin(f*Math.PI))*alpha;
   if(i===1&&quality>.63){E.globalAlpha=clamp(a*.73);E.drawImage(halos[(id+2)%palette.length],tx-9,ty-9,18,18);}
   E.globalAlpha=clamp(a*.35);E.fillStyle=color;E.fillRect(tx-2.5,ty-2.5,5,5);
   E.globalAlpha=clamp(a*1.15);E.fillRect(tx-1,ty-1,2,2);
  }
 }
 E.globalAlpha=clamp(alpha*(.40+.40*quality));E.fillStyle=color;E.fillRect(x-1.1,y-1.1,2.2,2.2);
}
function wave(x,y,id,t,en){
 const q=(t*.36+noise(id+75))%1;
 if(q>.84)return;
 const a=(1-q)**2*en;E.globalAlpha=a*.68;E.strokeStyle=palette[id%palette.length];E.lineWidth=.65;
 E.beginPath();E.ellipse(x,y,2+q*33,1+q*8,0,.10,Math.PI-.10);E.stroke();
 E.globalAlpha=a*.44;E.beginPath();E.ellipse(x,y-1,3+q*24,1+q*4,0,Math.PI+.17,TAU-.17);E.stroke();
}
function demoEffects(t,str){
 const en=(mode==='entry'?.88:1)*str;
 const saved=contours;contours=demoCurves;drawContours(t,en*.81);contours=saved;
 demoAnchors.forEach((o,i)=>{const [x,y]=project(o.x,o.y);if(x<-15||x>W+15||y<0||y>H)return;filament(x,y,13+i,o,t,en*(.46+.50*o.quality),true);});
 wideWater.forEach(([u,v,s],i)=>{if(i%3)return;const [x,y]=project(u,v);if(x>0&&x<W&&y>0&&y<H)wave(x,y,i,t,en*s);});
 const phase=(t%16);
 for(let k=1;k<=31;k++){
  const time=t-k*.049;if(time<0||phase<k*.049)continue;
  const p=bird(time),a=(1-k/32)**1.45,en2=(noise(k*7)*.62+.28)*a*en;
  const [x,y]=project(p[0]+k*.00013,p[1]+Math.sin(k*.78+t*5)*k*.00016);
  E.globalAlpha=en2;E.fillStyle=palette[k%palette.length];E.fillRect(x,y,k%5===0?2.25:1.25,k%5===0?2.25:1.25);
 }
}
function liveEffects(now,t,str){
 const budget=fps<.70?12:20;
 drawContours(t,str);
 let budgetUsed=0;
 const arranged=Array.from(tracks).sort(([,a],[,b])=>(b.stability+b.quality+b.motion*.12)-(a.stability+a.quality+a.motion*.12));
 for(const [id,p] of arranged){
  if(p.release>0&&now-p.release>870){tracks.delete(id);continue;}
  p.x+=(p.u-p.x)*.25;p.y+=(p.v-p.y)*.25;
  const [x,y]=project(p.x,p.y);
  if(x<-12||x>W+12||y<0||y>H||budgetUsed>=budget)continue;
  const show=clamp((now-p.born)/580)*(p.release<0?1:1-clamp((now-p.release)/870))*(.48+p.stability*.52);
  if(show<.045)continue;
  const alpha=show*str*(.48+p.quality*.42);
  budgetUsed++;
  if(p.motion>.16){E.fillStyle=palette[id%palette.length];E.globalAlpha=clamp(alpha*.78);E.fillRect(x-1.2,y-1.2,2.4,2.4);}
  if(!reduced.matches&&p.motion>.19&&now>p.next&&p.release<0){mote(p,now,0,id);p.next=now+420+noise(id)*780;}
  if(p.motion>.51&&!reduced.matches)wave(x,y,id,t,alpha*.39);
 }
 for(let i=motes.length-1;i>=0;i--){
  const p=motes[i],age=now-p.b,f=age/p.ttl;
  if(f>=1){motes.splice(i,1);continue;}
  if(reduced.matches)continue;
  const dt=age/1000,[x,y]=project(p.x+p.dx*dt+noise(i)*.001*Math.sin(dt*2),p.y+p.dy*dt);
  const opacity=clamp((1-f)**1.8*str*.93);
  E.globalAlpha=opacity*.52;E.drawImage(halos[p.color],x-7,y-7,14,14);
  E.globalAlpha=opacity;E.fillStyle=palette[p.color];E.fillRect(x-p.size*.5,y-p.size*.39,p.size,p.size*.78);
 }
}
// Object Glitch runs the bundled models; Baby Tracing measures 2D image features.
let effectMode='object',lastAnalysis=0;
const traceRenderer=createTraceRenderer();
const objectMode=createObjectMode({panel:$('object-panel'),frame,reduced,getProfile:preview.profile,
 invalidate:(firstMask=false)=>render(performance.now(),firstMask||!preview.mobile)});
function syncPipelines(){
 const active=effects&&strength>0&&dialog.open&&!document.hidden;
 if(effectMode==='object'){
  const still=objectStill();
  if(active&&mode==='live'&&stream&&camera.readyState>=2)objectMode.start(camera);
  else if(active&&still)objectMode.start(still,true);
  else objectMode.stop({effectsPaused:!effects||strength===0});
 }else if(active&&mode==='live'&&stream){
  if(!makeWorker())report('Camera is active, but this browser cannot run the effects worker.');
  else scheduleVideo();
 }
}
function setEffectMode(next,loadSample=true){
 if(next!=='object'&&next!=='baby')return;
 const changed=effectMode!==next;
 if(changed){objectMode.stop();stopEdge();lastAnalysis=0;traceRenderer.reset();}
 effectMode=next;frame.dataset.effect=next;
 syncStyleButtons();
 if(mode==='demo'&&next==='object'&&!stillImage&&loadSample){showObjectStill();return;}
 screen();syncPipelines();if(mode==='live'||mode==='demo')render(performance.now(),true);
}
function measuredFeatures(now){
 if(mode==='demo')return demoAnchors.map((p,i)=>({...p,id:i+1,x:p.x,y:p.y,u:p.x,v:p.y,stability:1,last:now,born:now-1000,release:-1}));
 if(now-lastAnalysis>450)return [];
 return [...tracks.values()].filter(p=>p.release<0&&now-p.last<320&&p.stability>=.35);
}
function drawBaby(now,str){
 const live=mode==='live',features=measuredFeatures(now),paths=live?(now-lastAnalysis<400?contours:[]):demoCurves;
 const layout=traceRenderer.draw(E,features,paths,project,W,H,live?camera.videoWidth:MW,live?camera.videoHeight:MH,D,str,{
  labels:$('trace-labels').checked,wires:$('trace-wires').checked,edges:$('trace-edges').checked,detail:$('trace-detail').value
 });
 frame.dataset.featureCount=String(layout.markers.length);frame.dataset.contourCount=String(paths.length);
 frame.dataset.regionCount=String(layout.patches.length);frame.dataset.labelCount=String(layout.labels.length);
}
function drawMode(now,str){
 if(effectMode==='object')objectMode.draw(E,now,{rect:sourceRect(),width:W,height:H,mirrored:mirrored&&mode==='live',amount:str});
 else drawBaby(now,str);
}
function syncStyleButtons(){
 const night=$('object-style').value==='night';
 dialog.querySelector('[data-ar-mode=object]').setAttribute('aria-pressed',String(effectMode==='object'&&!night));
 dialog.querySelector('[data-ar-mode=baby]').setAttribute('aria-pressed',String(effectMode==='baby'));
 $('night').setAttribute('aria-pressed',String(effectMode==='object'&&night));
}
function selectStyle(value){
 if($('object-style').value!==value){$('object-style').value=value;$('object-style').dispatchEvent(new Event('change'));}
 setEffectMode('object');
}
function bindModes(){
 dialog.querySelector('[data-ar-mode=object]').addEventListener('click',()=>selectStyle('signal'));
 dialog.querySelector('[data-ar-mode=baby]').addEventListener('click',()=>setEffectMode('baby'));
 $('night').addEventListener('click',()=>selectStyle('night'));
 $('object-style').addEventListener('change',syncStyleButtons);
 for(const id of ['trace-labels','trace-wires','trace-edges','trace-detail'])$(id).addEventListener('change',()=>render(performance.now(),true));
}

function render(now,force=false){
 if(!W||!H||mode==='opening')return;
 const titleTime=(now-startClock)/1000+5.7,t=reduced.matches?5.7:titleTime;
 const sceneMs=Math.max(mode==='entry'?58:38,preview.profile().paintMs),still=objectStill();
 if(still){
  if(force||lastScene===0){
   const v=sourceRect();G.fillStyle='#08141c';G.fillRect(0,0,W,H);G.drawImage(still,v.x,v.y,v.sw,v.sh);lastScene=now;
  }
 }else if(normalDraw()&&(force||lastScene===0||(!reduced.matches&&now-lastScene>sceneMs))){
  if(!demoBuilt){buildDemo();demoBuilt=true;}
  sampleScene(G,W,H,t,reduced.matches);lastScene=now;
 }
 const paintMs=Math.max(preview.profile().paintMs,reduced.matches?135:effectMode==='object'&&mode!=='entry'?33:mode==='entry'?44:28);
 if(!force&&now-lastRender<paintMs)return;
 lastRender=now;E.clearRect(0,0,W,H);
 if(!effects||strength<=0)return;
 E.save();
 if(mode==='live'||still){
  const v=sourceRect();E.beginPath();E.rect(v.x,v.y,v.sw,v.sh);E.clip();drawMode(now,strength);
 }
 else if(mode==='demo')drawMode(now,strength);else demoEffects(t,strength);
 E.restore();
}
function readPerformance(now){
 const p=perf.tick(now,mode==='live'&&!$('popover').hidden&&$('performance').open,camera);
 if(!p)return;
 const s=objectMode.cameraStats();
 const worker=(state,ms)=>`${state}${ms?` · ~${ms} ms`:''}`;
 $('performance-info').textContent=`${camera.videoWidth}×${camera.videoHeight} · ${preview.profile().name}\nPreview ${p.video===null?'—':`${p.video} fps`} · UI ${p.ui} fps\nTrace pipeline ${worker(s.detector,s.detectMs)}${s.sampling?'\nFrame conversion retrying':''}`;
}
function tick(now){
 if(lastTick){const ratio=clamp(16.7/(now-lastTick),.1,1);fps+=.075*(ratio-fps);}
 lastTick=now;
 if(!document.hidden){
  if(mode==='live'&&stream){if(preview.observe(now))resize();updateFace(now);}
  if(effectMode==='object')objectMode.tick(now);
  render(now);readPerformance(now);
 }
 sceneRaf=requestAnimationFrame(tick);
}
function paintExport(output){
 const C=output.getContext('2d'),scale=Math.min(output.width/W,output.height/H),ox=(output.width-W*scale)/2,oy=(output.height-H*scale)/2;
 C.setTransform(1,0,0,1,0,0);C.clearRect(0,0,output.width,output.height);C.fillStyle='#0a1522';C.fillRect(0,0,output.width,output.height);
 C.save();C.translate(ox,oy);C.scale(scale,scale);
 if(mode==='live'){
  if(camera.readyState<2){C.restore();throw Error('Camera not ready');}
  const r=sourceRect();C.save();if('filter' in C&&effectMode!=='object'&&!preview.mobile)C.filter=cameraGrade;if(mirrored){C.translate(2*r.x+r.sw,0);C.scale(-1,1);}C.drawImage(camera,r.x,r.y,r.sw,r.sh);C.restore();
 }else C.drawImage(scene,0,0,W,H);
 C.drawImage(surface,0,0,W,H);C.restore();
}
function photo(){
 const p=Make(Math.round(W*D),Math.round(H*D));
 try{paintExport(p);}catch{report('Wait for the camera to finish opening.');return;}
 p.toBlob(blob=>{
  if(!blob){report('The browser could not save this image.');return;}
  const href=URL.createObjectURL(blob),a=document.createElement('a');a.href=href;a.download='living-digital-reality.jpg';a.click();setTimeout(()=>URL.revokeObjectURL(href),6000);
  report('Photo exported.');
 },'image/jpeg',.94);
 if(!reduced.matches){const f=$('flash');f.classList.remove('flash');requestAnimationFrame(()=>f.classList.add('flash'));}
}
$('start').addEventListener('click',()=>{if(starting){stopCamera();camera.hidden=true;$('entry-error').textContent='Camera request cancelled.';}else requestCamera('environment');});
for(const id of ['demo','controls-demo'])$(id).addEventListener('click',demoMode);
for(const id of ['pick-image','controls-image'])$(id).addEventListener('click',()=>$('image-input').click());
$('image-input').addEventListener('change',()=>{const file=$('image-input').files?.[0];$('image-input').value='';if(file)showObjectStill(file);});
$('controls-live').addEventListener('click',()=>{if(!starting)requestCamera('environment');});
$('camera').addEventListener('click',()=>{if(!starting&&mode==='live')requestCamera(facing==='user'?'environment':'user',true);});
$('fx').addEventListener('click',()=>{effects=!effects;$('fx').setAttribute('aria-pressed',String(effects));if(!effects)stopEdge();syncPipelines();render(performance.now(),true);});
$('settings').addEventListener('click',()=>{const p=$('popover');p.hidden=!p.hidden;$('settings').setAttribute('aria-expanded',String(!p.hidden));});
$('amount').addEventListener('input',e=>{const wasOn=strength>0;strength=Number(e.target.value)/100;$('level').textContent=e.target.value+'%';if(wasOn!==(strength>0)){if(!strength)stopEdge();syncPipelines();}render(performance.now(),true);});
$('fit-full').addEventListener('click',()=>setFraming('full'));
$('fit-fill').addEventListener('click',()=>setFraming('fill'));
$('face-follow').addEventListener('click',()=>setFaceFollow(!faceWanted));
camera.addEventListener('resize',()=>{sizeRect=null;faceRect=null;});
$('photo').addEventListener('click',photo);$('exit').addEventListener('click',leave);
frame.addEventListener('keydown',e=>{if(e.key==='Escape'&&!$('popover').hidden){e.preventDefault();closeControls();$('settings').focus();}});
document.addEventListener('visibilitychange',()=>{if(document.hidden&&dialog.open&&(stream||starting||mode==='demo'))leave();lastTick=0;});
window.addEventListener('pagehide',()=>{if(dialog.open)closePanel();});
window.addEventListener('pageshow',e=>{if(e.persisted&&dialog.open)closePanel();});
const localRecording=createLocalRecorder({record:$('record'),discard:$('discard-video'),download:$('download-video'),status:$('record-status'),
 canRecord:()=>dialog.open&&(mode==='live'?camera.readyState>=2:mode==='demo'&&(effectMode!=='object'||Boolean(objectStill()))),paint:paintExport,width:()=>W,height:()=>H});
bindModes();screen();

function closePanel(){
 stopCamera();clearStill();mode='entry';lastAnalysis=0;traceRenderer.reset();
 if(sceneRaf){cancelAnimationFrame(sceneRaf);sceneRaf=0;}
 closeControls();$('object-details').open=false;report();
 if(dialog.open)dialog.close();document.body.classList.remove('ar-open');screen();
 document.dispatchEvent(new CustomEvent('ar-camera-state',{detail:{open:false}}));
 document.getElementById('ar-enable').focus();
}
function open(){
 if(dialog.open)return;
 mode='opening';
 dialog.showModal();document.body.classList.add('ar-open');
 $('object-style').value='signal';
 setEffectMode('object',false);
 requestCamera('environment'); // One click requests native browser permission on this page.
 sceneRaf=requestAnimationFrame(tick);
 document.dispatchEvent(new CustomEvent('ar-camera-state',{detail:{open:true}}));
}
$('close').addEventListener('click',closePanel);
dialog.addEventListener('cancel',e=>{e.preventDefault();closePanel();});
return {open,close:closePanel};

}
