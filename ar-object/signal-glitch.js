// Canvas adapter for PowerGlitch's actual upstream Hover → Quick keyframe generator.
// Reusing the layer data (rather than cloning <video>) also records the effect in exports.
export const QUICK_MS=250;
const clamp=(value,min=0,max=1)=>Math.max(min,Math.min(max,value));
function random(seed){let n=seed>>>0;return()=>((n=(Math.imul(n,1664525)+1013904223)>>>0)/4294967296);}
export function createBurstClock(seed=Math.floor(Math.random()*0xffffffff)){
 const r=random(seed);
 let start=140+r()*180,serial=0,duration=QUICK_MS,gain=1;
 return elapsed=>{
  if(elapsed>=start+duration){
   // Mostly familiar spacing, with an occasional quick repeat or longer pause.
   const pace=r(),gap=pace<.19?570+r()*290:pace>.85?2600+r()*650:900+r()*1450;
   start=Math.max(elapsed,start+duration)+gap;serial++;
   duration=220+r()*60;gain=.90+r()*.20;
  }
  return elapsed>=start?{key:serial,progress:(elapsed-start)/duration,gain}:null;
 };
}
export const heldBurst={key:'still',progress:.57};
export function quickLayers(power=globalThis.PowerGlitch){
 if(!power)return null;
 return power.generateLayers(power.getDefaultOptions('hover')).map((layer,index)=>layer.steps.map(step=>{
  const move=[...String(step.transform).matchAll(/(-?[\d.]+)%/g)].map(m=>Number(m[1])/100);
  const poly=[...String(step.clipPath).matchAll(/(-?[\d.]+)%/g)].map(m=>Number(m[1])/100);
  return {visible:index===0||Number(step.opacity)>0,dx:move[0]||0,dy:move[1]||0,top:index&&poly.length===8?Math.min(poly[1],poly[3],poly[5],poly[7]):0,
   bottom:index&&poly.length===8?Math.max(poly[1],poly[3],poly[5],poly[7]):1,filter:step.filter||'none'};
 }));
}
export function createSignalRenderer(make=()=>document.createElement('canvas'),layers=quickLayers){
 let buffer=null,c=null,source=null,sctx=null,key=null,recipe=null;
 const resize=(canvas,w,h)=>{if(canvas.width!==w)canvas.width=w;if(canvas.height!==h)canvas.height=h;};
 function layerPaint(ctx,image,sw,sh,r,progress,amount){
  ctx.save();ctx.beginPath();ctx.rect(r.x,r.y,r.sw,r.sh);ctx.clip();
  const supportsFilter=typeof ctx.filter==='string';
  for(const [i,steps] of recipe.entries()){
   // PowerGlitch Quick uses discrete steps with jump-start easing.
   const step=steps[Math.min(steps.length-1,Math.floor(clamp(progress)*steps.length))];
   if(!step?.visible||(!i&&!step.dx&&!step.dy))continue;
   const h=step.bottom-step.top;if(h<=0)continue;
   const x=r.x+step.dx*r.sw*amount,y=r.y+(step.top+step.dy*amount)*r.sh;
   ctx.globalAlpha=i?clamp(amount*1.25):clamp(amount*1.15);
   if(supportsFilter)ctx.filter=step.filter;
   ctx.drawImage(image,0,step.top*sh,sw,h*sh,x,y,r.sw,h*r.sh);
  }
  ctx.restore();
 }
 function draw(ctx,{image,sw,sh,rect:r,mirrored=false,burst,amount,target=null}){
  if(!burst||amount<=0||!sw||!sh||!r.sw||!r.sh)return false;
  if(burst.key!==key||!recipe){recipe=layers();if(!recipe)return false;key=burst.key;}
  ctx.save();if(mirrored){ctx.translate(2*r.x+r.sw,0);ctx.scale(-1,1);}
  if(target){
   buffer??=make();c??=buffer.getContext('2d');source??=make();sctx??=source.getContext('2d');
   if(c&&sctx){
    const k=Math.min(1,480/Math.max(sw,sh)),w=Math.max(1,Math.round(sw*k)),h=Math.max(1,Math.round(sh*k));
    resize(buffer,w,h);resize(source,w,h);
    // Gate both the source pixels and the result against the measured shape.
    sctx.clearRect(0,0,w,h);sctx.drawImage(image,0,0,w,h);sctx.save();
    sctx.globalCompositeOperation='destination-in';sctx.imageSmoothingEnabled=false;sctx.drawImage(target.alpha,0,0,w,h);sctx.restore();
    c.clearRect(0,0,w,h);c.save();
    const b=target.box,region={x:b.x*w,y:b.y*h,sw:b.w*w,sh:b.h*h};
    // The Quick layers use a whole-element source. Crop to the subject bounds first.
    const sourceContext=c;
    sourceContext.translate(region.x,region.y);
    const cropped={draw(drawCtx,top,height,x,y,dw,dh){drawCtx.drawImage(source,region.x,region.y+top*region.sh,region.sw,height*region.sh,x,y,dw,dh);}};
    paintCrop(sourceContext,cropped,{x:0,y:0,sw:region.sw,sh:region.sh},burst.progress,amount);
    c.restore();c.save();c.globalCompositeOperation='destination-in';c.imageSmoothingEnabled=false;c.drawImage(target.alpha,0,0,w,h);c.restore();
    ctx.drawImage(buffer,r.x,r.y,r.sw,r.sh);ctx.restore();return true;
   }
  }
  layerPaint(ctx,image,sw,sh,r,burst.progress,amount);ctx.restore();return true;
 }
 function paintCrop(ctx,image,r,progress,amount){
  const supportsFilter=typeof ctx.filter==='string';
  for(const [i,steps] of recipe.entries()){
   const step=steps[Math.min(steps.length-1,Math.floor(clamp(progress)*steps.length))];
   if(!step?.visible||(!i&&!step.dx&&!step.dy))continue;
   const h=step.bottom-step.top;if(h<=0)continue;
   ctx.globalAlpha=clamp(amount*1.25);
   if(supportsFilter)ctx.filter=step.filter;
   image.draw(ctx,step.top,h,step.dx*r.sw*amount,(step.top+step.dy*amount)*r.sh,r.sw,h*r.sh);
  }
 }
 return {draw,reset(){key=null;recipe=null;}};
}
