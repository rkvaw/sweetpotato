// Irregular, bounded motion bursts; a fresh seed is chosen on each camera session.
const clamp=(n,a=0,b=1)=>Math.min(b,Math.max(a,n));
function random(seed){let n=seed>>>0;return()=>((n=(Math.imul(n,1664525)+1013904223)>>>0)/4294967296);}
export function createBurstClock(seed=Math.floor(Math.random()*0xffffffff)){
 const r=random(seed);let burst,at;
 function next(time){
  at=time;const key=Math.floor(r()*0xffffffff),duration=265+r()*185,variant=Math.floor(r()*3);
  burst={start:at,end:at+duration,key,variant};
 }
 next(370+r()*220);
 return elapsed=>{
  // Avoid re-playing missed events when the browser was suspended.
  if(elapsed>burst.end+4400)next(elapsed+380);
  else if(elapsed>=burst.end)next(burst.end+700+r()*2050);
  const f=(elapsed-burst.start)/(burst.end-burst.start);
  if(f<0||f>=1)return null;
  return {...burst,power:clamp(Math.min((f+.15)/.31,(1-f)/.42)),phase:Math.min(3,Math.floor(f*4))};
 };
}
export const heldBurst={power:.91,phase:2,key:163,variant:1};
function tears(ctx,{image,sw,sh,rect:r,amount,burst,box:b}){
 const gain=clamp(amount*burst.power),r1=random(burst.key+burst.phase*9803);
 const n=[8,12,9][burst.variant],palette=['#ae80f4','#5dd3fa','#eaa2e8'];
 for(let i=0;i<n;i++){
  const y=b.y+b.h*(i+.2+r1()*.6)/n;
  const h=Math.min(1-y,b.h*(.013+r1()*(burst.variant===1?.11:.065)));
  const x=b.x+b.w*r1()*.34, slice=Math.min(1-x,b.w*(.51+r1()*.55));
  if(h<=0||slice<=0)continue;
  const shift=b.w*(.042+r1()*.15)*gain*(r1()>.5?1:-1);
  const dy=(r1()-.5)*b.h*.105*gain;
  const destX=r.x+(x+shift)*r.sw,destY=r.y+y*r.sh,dw=slice*r.sw,dh=h*r.sh;
  ctx.globalAlpha=.39+gain*.6;
  ctx.drawImage(image,x*sw,clamp(y+dy,0,1-h)*sh,slice*sw,h*sh,destX,destY,dw,dh);
  if(i%2===0||burst.variant===2){ctx.globalAlpha=.17+gain*.27;ctx.fillStyle=palette[(i+burst.variant)%3];ctx.fillRect(destX,destY,dw*(.18+r1()*.35),Math.max(1,dh*(.22+r1()*.28)));}
 }
}
export function createSignalRenderer(make=()=>document.createElement('canvas')){
 let buffer=null,c=null;
 function draw(ctx,{image,sw,sh,rect:r,mirrored=false,burst,amount,width,height,target=null}){
  if(!burst||amount<=0||!sw||!sh||!r.sw||!r.sh)return false;
  if(target){
   // Composite in source coordinates, clip to the measured alpha silhouette,
   // then mirror together with the camera. Never draw a fake rectangle.
   buffer??=make();c??=buffer.getContext('2d');
   if(c){
    const k=Math.min(1,480/Math.max(sw,sh)),w=Math.max(1,Math.round(sw*k)),h=Math.max(1,Math.round(sh*k));
    if(buffer.width!==w)buffer.width=w;if(buffer.height!==h)buffer.height=h;
    const b=target.box;
    c.clearRect(0,0,w,h);c.save();
    tears(c,{image,sw,sh,rect:{x:0,y:0,sw:w,sh:h},amount,burst,box:b});
    c.globalAlpha=1;c.globalCompositeOperation='destination-in';c.imageSmoothingEnabled=false;c.drawImage(target.alpha,0,0,w,h);c.restore();
    ctx.save();if(mirrored){ctx.translate(2*r.x+r.sw,0);ctx.scale(-1,1);}ctx.drawImage(buffer,r.x,r.y,r.sw,r.sh);ctx.restore();return true;
   }
  }
  const t=clamp((height*.24-r.y)/r.sh),b=clamp((height*.83-r.y)/r.sh),x=clamp((width*.05-r.x)/r.sw),rr=clamp((width*.95-r.x)/r.sw);
  ctx.save();
  if(mirrored){ctx.translate(2*r.x+r.sw,0);ctx.scale(-1,1);}
  ctx.beginPath();ctx.rect(r.x,r.y,r.sw,r.sh);ctx.clip();
  tears(ctx,{image,sw,sh,rect:r,amount,burst,box:{x,y:t,w:rr-x,h:b-t}});
  ctx.fillStyle='#becdf5';ctx.globalAlpha=.18*amount*burst.power;
  ctx.fillRect(r.x,r.y+(t+.55*(b-t))*r.sh,r.sw,1);
  ctx.restore();return true;
 }
 return {draw};
}
