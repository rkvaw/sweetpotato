// Small model-free motion tracker: match sparse foreground texture from a freshly
// validated model silhouette. Nothing is tracked before a real mask exists.
const PATCH = [[-2,-2],[0,-2],[2,-2],[-2,0],[0,0],[2,0],[-2,2],[0,2],[2,2]];
const radius=8, maxTravel=.19;
function values(frame,x,y){
 const v=PATCH.map(([dx,dy])=>frame.pixels[(y+dy)*frame.width+x+dx]);
 const mean=v.reduce((a,b)=>a+b,0)/v.length;
 return v.map(p=>p-mean);
}
export function seedMotion(frame,mask,box){
 if(!frame||!mask||!box)return null;
 const {width:w,height:h}=frame,points=[];
 const at=(x,y)=>mask.pixels[Math.floor((y+.5)*mask.height/h)*mask.width+Math.floor((x+.5)*mask.width/w)]>=160;
 for(let y=Math.max(3,Math.ceil(box.y*h));y<Math.min(h-3,(box.y+box.h)*h);y+=2){
  for(let x=Math.max(3,Math.ceil(box.x*w));x<Math.min(w-3,(box.x+box.w)*w);x+=2){
   if(!PATCH.every(([dx,dy])=>at(x+dx,y+dy)))continue;
   const v=values(frame,x,y), texture=v.reduce((s,n)=>s+Math.abs(n),0)/v.length;
   if(texture>=12)points.push({x,y,v,texture});
  }
 }
 points.sort((a,b)=>b.texture-a.texture);const anchors=[];
 for(const p of points){if(anchors.every(a=>Math.hypot(a.x-p.x,a.y-p.y)>=5))anchors.push(p);if(anchors.length===10)break;}
 const samples=[],step=Math.max(2,Math.floor(Math.sqrt(box.w*w*box.h*h/175)));
 for(let y=Math.max(0,Math.ceil(box.y*h));y<Math.min(h,(box.y+box.h)*h);y+=step)for(let x=Math.max(0,Math.ceil(box.x*w));x<Math.min(w,(box.x+box.w)*w);x+=step){
  if(at(x,y))samples.push({x,y,v:frame.pixels[y*w+x]});
 }
 const avg=samples.reduce((s,p)=>s+p.v,0)/Math.max(1,samples.length);
 const spread=samples.reduce((s,p)=>s+(p.v-avg)**2,0)/Math.max(1,samples.length);
 if(samples.length<24||spread<115)samples.length=0;
 return anchors.length>=3||samples.length?{anchors,samples,width:w,height:h,x:0,y:0,box:{...box}}:null;
}
function error(frame,x,y,ref){
 const {width:w,height:h,pixels}=frame;
 if(x<2||y<2||x>=w-2||y>=h-2)return Infinity;
 let sum=0;
 for(const [dx,dy] of PATCH)sum+=pixels[(y+dy)*w+x+dx];
 const mean=sum/PATCH.length;let e=0;
 for(let i=0;i<PATCH.length;i++){const [dx,dy]=PATCH[i];e+=Math.abs(pixels[(y+dy)*w+x+dx]-mean-ref[i]);}
 return e/PATCH.length;
}
export function followMotion(lock,frame){
 if(!lock||!frame||frame.width!==lock.width||frame.height!==lock.height)return null;
 // Compare a common displacement for all points. A single lookalike patch is not evidence.
 let best=null, second=Infinity;const candidates=[];
 for(let dy=lock.y-radius;dy<=lock.y+radius;dy++)for(let dx=lock.x-radius;dx<=lock.x+radius;dx++){
  if(Math.abs(dx/frame.width)>maxTravel||Math.abs(dy/frame.height)>maxTravel)continue;
  const box=lock.box,x=box.x+dx/frame.width,y=box.y+dy/frame.height;
  const visibleW=Math.max(0,Math.min(1,x+box.w)-Math.max(0,x)),visibleH=Math.max(0,Math.min(1,y+box.h)-Math.max(0,y));
  if(visibleW*visibleH<box.w*box.h*.79)continue;
  let votes=0,loss=0;
  for(const p of lock.anchors){const e=error(frame,p.x+dx,p.y+dy,p.v);if(e<=13)votes++;loss+=Math.min(24,e);}
  if(votes<Math.max(3,Math.ceil(lock.anchors.length*.6)))continue;
  const cost=loss/lock.anchors.length;
  const ranked=cost+Math.hypot(dx-lock.x,dy-lock.y)*.035;
  const q={dx,dy,ranked,cost};candidates.push(q);
  if(!best||ranked<best.ranked)best=q;
 }
 if(!best||best.cost>9)return denseMotion(lock,frame);
 for(const q of candidates)if(Math.hypot(q.dx-best.dx,q.dy-best.dy)>2)second=Math.min(second,q.cost);
 if(second-best.cost<1.6)return denseMotion(lock,frame);
 lock.x=best.dx;lock.y=best.dy;
 return {x:lock.x/frame.width,y:lock.y/frame.height};
}
function denseMotion(lock,frame){
 if(!lock.samples?.length)return null;
 const {width:w,height:h,pixels}=frame,{box,samples}=lock;
 const ranked=[];let best;
 for(let dy=lock.y-radius;dy<=lock.y+radius;dy++)for(let dx=lock.x-radius;dx<=lock.x+radius;dx++){
  if(Math.abs(dx/w)>maxTravel||Math.abs(dy/h)>maxTravel)continue;
  const x=box.x+dx/w,y=box.y+dy/h;
  if((Math.min(1,x+box.w)-Math.max(0,x))*(Math.min(1,y+box.h)-Math.max(0,y))<box.w*box.h*.79)continue;
  let as=0,bs=0,aa=0,bb=0,ab=0,n=0,err=0;
  for(const p of samples){
   const i=p.x+dx,j=p.y+dy;if(i<0||j<0||i>=w||j>=h)continue;
   const a=p.v,b=pixels[j*w+i];as+=a;bs+=b;aa+=a*a;bb+=b*b;ab+=a*b;n++;err+=Math.abs(a-b);
  }
  if(n<samples.length*.80||err/n>27)continue;
  const av=aa-as*as/n,bv=bb-bs*bs/n;
  if(av/n<75||bv/n<75)continue;
  const corr=(ab-as*bs/n)/Math.sqrt(av*bv);
  if(corr<.88)continue;
  const q={dx,dy,corr};ranked.push(q);if(!best||corr>best.corr)best=q;
 }
 if(!best||ranked.some(q=>Math.hypot(q.dx-best.dx,q.dy-best.dy)>2&&best.corr-q.corr<.023))return null;
 lock.x=best.dx;lock.y=best.dy;return {x:lock.x/w,y:lock.y/h};
}
export function createMotionSampler(make=()=>document.createElement('canvas')){
 let c=null,ctx=null;
 function sample(img,w,h){
  if(!w||!h)return null;
  try{
   c??=make();ctx??=c.getContext('2d',{willReadFrequently:true});
   const s=128/Math.max(w,h),width=Math.max(12,Math.round(w*s)),height=Math.max(12,Math.round(h*s));
   if(c.width!==width)c.width=width;if(c.height!==height)c.height=height;
   ctx.drawImage(img,0,0,width,height);
   const data=ctx.getImageData(0,0,width,height).data,pixels=new Uint8Array(width*height);
   for(let i=0;i<pixels.length;i++)pixels[i]=(54*data[4*i]+183*data[4*i+1]+19*data[4*i+2])>>8;
   return {pixels,width,height};
  }catch{return null;}
 }
 function reset(){if(c)c.width=c.height=1;}
 return {sample,reset};
}
