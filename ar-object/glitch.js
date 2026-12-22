// Single detector target. Never pretend a bounding box is an object segmentation mask.
import {cleanBox,inside,iou} from './overlay.js?v=5';
import {createStripCompositor} from './strip-compositor.js?v=29';
export function validObjectMask(mask,target,time,staticImage=false){
 return mask&&target&&mask.targetId===target.id&&Number.isFinite(mask.time)&&Number.isFinite(time)&&time>=mask.time&&(staticImage||time-mask.time<850)&&iou(mask.box,target.box)>.78?mask:null;
}
export class MainTarget{
 constructor(){this.id=null;this.manual=false;this.point=null;}
 clear(){this.id=null;this.manual=false;this.point=null;}
 choose(objects,time){
  const fresh=objects.filter(p=>cleanBox(p.box)&&time-p.last<=650&&(this.manual||p.auto!==false));
  const current=fresh.find(p=>p.id===this.id);
  if(current&&(this.manual||current.label!=='person'||!fresh.some(p=>p.label!=='person'&&p.box.w*p.box.h<.7)))return current;
  if(this.manual)return null;
  const foreground=fresh.filter(p=>p.box.w*p.box.h<.7),nonPerson=foreground.filter(p=>p.label!=='person');
  const ranked=(nonPerson.length?nonPerson:foreground).sort((a,b)=>b.score-a.score||a.id-b.id);
  const selected=ranked[0]||null;this.id=selected?.id??null;return selected;
 }
 select(point,objects,time){
  const hits=objects.filter(p=>time-p.last<=650&&inside(point,p.box)).sort((a,b)=>a.box.w*a.box.h-b.box.w*b.box.h||b.score-a.score);
  if(!hits.length)return false;
  this.id=hits[0].id;this.manual=true;this.point={x:point[0],y:point[1]};return true;
 }
}
const bound=(v,min,max)=>Math.max(min,Math.min(max,v));
const random=seed=>{let s=seed>>>0;return ()=>{s=(Math.imul(s,1664525)+1013904223)>>>0;return s/4294967296;};};
// All source lookups are clamped WITHIN THE SAME ROW; no channel writes wrap to another row.
// The source array remains untouched and the output keeps alpha opaque.
// Optional crop alpha comes from a segmentation mask, never a filled bounding rectangle.
export function glitchPixels(source,width,height,strength,seed=1,mask=null){
 if(!Number.isInteger(width)||!Number.isInteger(height)||width<1||height<1||source.length!==width*height*4)throw Error('Invalid pixel geometry');
 if(mask&&mask.length!==width*height)throw Error('Invalid mask geometry');
 const amount=bound(Number.isFinite(strength)?strength:0,0,1),out=new Uint8ClampedArray(source);
 if(!amount){if(mask)for(let p=0;p<mask.length;p++)out[p*4+3]=mask[p]>=160?source[p*4+3]:0;return out;}
 const r=random(seed),shift=Math.max(1,Math.round(1+amount*8));
 const bands=Array.from({length:Math.min(9,2+Math.floor(amount*6))},()=>({y:Math.floor(r()*height),h:1+Math.floor(r()*(2+height*.018)),dx:Math.round((r()*2-1)*shift*2)}));
 const blocks=Array.from({length:Math.floor(amount*5)},()=>({x:Math.floor(r()*width),y:Math.floor(r()*height),w:Math.max(3,Math.floor(width*(.04+r()*.07))),h:Math.max(2,Math.floor(height*(.02+r()*.03))),dx:Math.round((r()*2-1)*shift*2),dy:Math.round((r()*2-1)*3)}));
 const stripeGap=Math.max(6,Math.round(height/12)),stripePhase=Math.floor(r()*stripeGap),stripeWidth=Math.max(1,Math.round(height*.012));
 const violet=[160,99,244],blue=[66,138,248];
 for(let y=0;y<height;y++){
  const band=bands.find(b=>y>=b.y&&y<b.y+b.h);
  const stripe=(y+stripePhase)%stripeGap<stripeWidth;
  const tint=(Math.floor((y+stripePhase)/stripeGap)+(seed&1))%2?violet:blue;
  const activeBlocks=blocks.filter(b=>y>=b.y&&y<b.y+b.h);
  for(let x=0;x<width;x++){
   let block=null;
   for(const b of activeBlocks)if(x>=b.x&&x<b.x+b.w){block=b;break;}
   const sx=bound(x+(block?.dx??band?.dx??0),0,width-1),sy=bound(y+(block?.dy??0),0,height-1);
   const index=(y*width+x)*4,channelShift=Math.round(shift*.7);
   const red=(sy*width+bound(sx+channelShift,0,width-1))*4,green=(sy*width+sx)*4,blueIndex=(sy*width+bound(sx-channelShift,0,width-1))*4;
   const selected=!mask||mask[index/4]>=160;
   out[index]=!mask||mask[red/4]>=160?source[red]:source[index];
   out[index+1]=!mask||mask[green/4]>=160?source[green+1]:source[index+1];
   out[index+2]=!mask||mask[blueIndex/4]>=160?source[blueIndex+2]:source[index+2];
   // A restrained chromatic scan remains visible on a still, flat-colour object.
   // Only a few bands/blocks are coloured, and only inside the measured mask.
   const tintMix=mask&&selected&&(band||block||stripe)?amount*(block ? .4 : .30):0;
   if(tintMix)for(let c=0;c<3;c++)out[index+c]+= (tint[c]-out[index+c])*tintMix;
   const boundary=x>1&&y>1&&x<width-2&&y<height-2;
   const different=Math.abs(out[index]-source[index])+Math.abs(out[index+1]-source[index+1])+Math.abs(out[index+2]-source[index+2])>3;
   out[index+3]=selected&&(!mask||boundary&&different)?Math.round(source[index+3]*(tintMix ? .85 : 1)):0;
  }
 }
 return out;
}
export function cropBox(box,sourceWidth,sourceHeight){
 const b=cleanBox(box);if(!b||sourceWidth<=0||sourceHeight<=0)return null;
 const x=bound(Math.floor(b.x*sourceWidth),0,sourceWidth-1),y=bound(Math.floor(b.y*sourceHeight),0,sourceHeight-1);
 const right=bound(Math.ceil((b.x+b.w)*sourceWidth),x+1,sourceWidth),bottom=bound(Math.ceil((b.y+b.h)*sourceHeight),y+1,sourceHeight);
 return {x,y,w:right-x,h:bottom-y};
}
export function cropMask(mask,box,width,height){
 if(!mask||!Number.isInteger(mask.width)||!Number.isInteger(mask.height)||mask.width<1||mask.height<1||mask.pixels?.length!==mask.width*mask.height)throw Error('Invalid source mask');
 const out=new Uint8Array(width*height);
 for(let y=0;y<height;y++)for(let x=0;x<width;x++){
  const u=box.x+(x+.5)/width*box.w-(mask.dx||0),v=box.y+(y+.5)/height*box.h-(mask.dy||0);
  if(u<0||v<0||u>=1||v>=1)continue;
  const mx=bound(Math.floor(u*mask.width),0,mask.width-1),my=bound(Math.floor(v*mask.height),0,mask.height-1);
  out[y*width+x]=mask.pixels[my*mask.width+mx];
 }
 return out;
}
export function createObjectGlitch(){
 const crop=document.createElement('canvas'),read=crop.getContext('2d',{willReadFrequently:true}),strips=createStripCompositor();
 let lastKey='',lastTime=-Infinity,texture=null,failedFast=false;
 function reset(){lastKey='';lastTime=-Infinity;texture=null;crop.width=crop.height=1;strips.reset();}
 function draw(ctx,{image,sourceWidth,sourceHeight,target,mask,rect,mirrored,width,height,strength,time,enabled,reduced,edge=384,refreshMs=166,fast=false}){
  ctx.clearRect(0,0,width,height);
  if(!image||!target||!mask||mask.targetId!==target.id||!enabled||reduced||strength<=0){lastKey='';return null;}
  const b=cropBox(target.box,sourceWidth,sourceHeight);if(!b)return null;
  const left=rect.x+(mirrored?1-target.box.x-target.box.w:target.box.x)*rect.w,top=rect.y+target.box.y*rect.h,w=target.box.w*rect.w,h=target.box.h*rect.h;
  if(left+w<=0||left>=width||top+h<=0||top>=height)return null;
  const key=`${target.id}/${sourceWidth}/${sourceHeight}/${strength}/${mask.time}/${edge}/${fast}`;
  // Bounded partial-pixel effect: the live video remains the base image, not a stale crop.
  if(key!==lastKey||time-lastTime>=(fast&&failedFast?Math.max(166,refreshMs):refreshMs)){
   const seed=(target.id*7919+Math.floor(time/500))>>>0;
   if(fast&&!failedFast){
    try{texture=strips.draw({image,sourceWidth,sourceHeight,box:target.box,mask,edge,strength,seed});}
    catch{failedFast=true;strips.reset();}
    if(!failedFast&&!texture){lastKey='';return null;}
   }
   if(!fast||failedFast){
    const scale=Math.min(1,edge/Math.max(b.w,b.h)),cw=Math.max(1,Math.round(b.w*scale)),ch=Math.max(1,Math.round(b.h*scale));
    if(crop.width!==cw)crop.width=cw;
    if(crop.height!==ch)crop.height=ch;
    read.clearRect(0,0,cw,ch);read.drawImage(image,b.x,b.y,b.w,b.h,0,0,cw,ch);
    const pixels=read.getImageData(0,0,crop.width,crop.height),alpha=cropMask(mask,target.box,crop.width,crop.height);
    if(!alpha.some(v=>v>=160)){lastKey='';return null;}
    pixels.data.set(glitchPixels(pixels.data,crop.width,crop.height,strength,seed,alpha));read.putImageData(pixels,0,0);texture=crop;
   }
   lastKey=key;lastTime=time;
  }
  ctx.save();ctx.imageSmoothingEnabled=false;ctx.beginPath();ctx.rect(left,top,w,h);ctx.clip();
  if(mirrored){ctx.translate(left*2+w,0);ctx.scale(-1,1);}
  ctx.drawImage(texture,left,top,w,h);ctx.restore();
  return {x:left,y:top,w,h,id:target.id};
 }
 return {draw,reset};
}
