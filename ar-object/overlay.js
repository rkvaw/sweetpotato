// Monochrome measured overlay. Glitch rendering lives on a separate target-clipped canvas.
export const clamp=(v,a=0,b=1)=>Math.max(a,Math.min(b,v));
export function cleanBox(b){
 if(!b||!['x','y','w','h'].every(k=>Number.isFinite(b[k])))return null;
 const x=clamp(b.x),y=clamp(b.y),w=clamp(b.x+b.w)-x,h=clamp(b.y+b.h)-y;
 return w>.005&&h>.005?{x,y,w,h}:null;
}
export function iou(a,b){const area=Math.max(0,Math.min(a.x+a.w,b.x+b.w)-Math.max(a.x,b.x))*Math.max(0,Math.min(a.y+a.h,b.y+b.h)-Math.max(a.y,b.y));return area/(a.w*a.h+b.w*b.h-area||1);}
export class ObjectTracker{
 constructor(){this.items=[];this.serial=0;}
 update(detections,time){
  const seen=new Set();
  for(const d of [...detections].sort((a,b)=>b.score-a.score)){
   const box=cleanBox(d.box);if(!box||!d.label||!Number.isFinite(d.score))continue;
   let best=null,value=.16;
   for(const item of this.items){if(seen.has(item.id)||item.label!==d.label)continue;const overlap=iou(item.box,box);if(overlap>value){value=overlap;best=item;}}
   if(best){const t=value>.7?.55:.85;for(const k of ['x','y','w','h'])best.box[k]+=(box[k]-best.box[k])*t;best.observed=box;best.score=clamp(d.score);best.last=time;}
   else{best={id:++this.serial,label:String(d.label),score:clamp(d.score),box:{...box},observed:box,last:time};this.items.push(best);}
   seen.add(best.id);
  }
  this.items=this.items.filter(p=>time-p.last<=650);return this.visible(time);
 }
 visible(time){return this.items.filter(p=>time-p.last<=650);}
 clear(){this.items=[];this.serial=0;}
}
export function sourceRect(width,height,sourceWidth,sourceHeight){const scale=Math.max(width/sourceWidth,height/sourceHeight);return {x:(width-sourceWidth*scale)/2,y:(height-sourceHeight*scale)/2,w:sourceWidth*scale,h:sourceHeight*scale};}
export function projectPoint(p,r,mirror=false){return [r.x+(mirror?1-p[0]:p[0])*r.w,r.y+p[1]*r.h];}
export function inside(p,b){return Number.isFinite(p[0])&&Number.isFinite(p[1])&&p[0]>=b.x&&p[0]<=b.x+b.w&&p[1]>=b.y&&p[1]<=b.y+b.h;}
export function localGeometry(box,edges){
 const anchors=(edges?.anchors||[]).filter(p=>p.stability>=.35&&inside([p.x,p.y],box)).slice(0,12);
 const paths=[];
 for(const p of edges?.contours||[]){
  let chain=[];
  const flush=()=>{if(chain.length>=3)paths.push({...p,points:chain});chain=[];};
  for(const q of p.points){if(inside(q,box))chain.push(q);else flush();}flush();
  if(paths.length>=12)break;
 }
 paths.splice(12);
 return {anchors,paths};
}
function path(ctx,points){if(points.length<2)return;ctx.beginPath();ctx.moveTo(...points[0]);for(const p of points.slice(1))ctx.lineTo(...p);}
export function drawOverlay(ctx,{width,height,sourceWidth,sourceHeight,mirrored,objects,edges,mode,opacity,showEdges,coordinates,links,target=null}){
 ctx.clearRect(0,0,width,height);if(!opacity||!sourceWidth||!sourceHeight)return {objects:objects.length,features:0};
 if(mode==='object'){
  if(target&&coordinates){const rect=sourceRect(width,height,sourceWidth,sourceHeight),p=projectPoint([target.box.x,target.box.y],rect,mirrored);ctx.save();ctx.font=`${width<600?10:11}px ui-monospace,monospace`;ctx.fillStyle='#f4f4f4';ctx.globalAlpha=Math.min(1,opacity*1.4);const x=clamp(p[0]+4,8,width-205),y=clamp(p[1]-10,110,height-245);ctx.fillText(`${target.label} · ${Math.round(target.score*100)}% · #${target.id}`,x,y);ctx.fillText(`(${Math.round(target.box.x*sourceWidth)}, ${Math.round(target.box.y*sourceHeight)})`,x,y+15);ctx.restore();}
  return {objects:objects.length,features:0};
 }
 const rect=sourceRect(width,height,sourceWidth,sourceHeight),map=p=>projectPoint(p,rect,mirrored);ctx.save();ctx.font=`${width<600?10:11}px ui-monospace,monospace`;ctx.lineJoin='miter';ctx.shadowBlur=0;ctx.strokeStyle='#eeeeee';ctx.fillStyle='#f4f4f4';
 let features=0;
 const points=(mode==='baby'?edges?.anchors||[]:target?localGeometry(target.box,edges).anchors:[]).filter(p=>p.stability>=.35).slice(0,width<600?10:18);
 const paths=mode==='baby'?edges?.contours||[]:target?localGeometry(target.box,edges).paths:[];
 if(target&&mode==='object'){const p=map([target.box.x,target.box.y]),q=map([target.box.x+target.box.w,target.box.y+target.box.h]),x=Math.min(p[0],q[0]),y=p[1],w=Math.abs(q[0]-p[0]),h=q[1]-p[1];
  ctx.globalAlpha=opacity;ctx.lineWidth=1;
  const tx=clamp(x+4,8,width-205),ty=clamp(y-10,110,height-245);ctx.globalAlpha=Math.min(1,opacity*1.4);ctx.fillText(`${target.label} · ${Math.round(target.score*100)}% · #${target.id}`,tx,ty);
  if(coordinates)ctx.fillText(`(${Math.round(target.box.x*sourceWidth)}, ${Math.round(target.box.y*sourceHeight)})`,tx,ty+15);
 }
 if(mode==='object'){ctx.restore();return {objects:objects.length,features:points.length};}
 ctx.globalAlpha=opacity*.5;ctx.lineWidth=.75;
 if(showEdges)for(const c of paths.slice(0,20)){path(ctx,c.points.map(map));ctx.stroke();}
 for(const [i,p] of points.entries()){const [x,y]=map([p.x,p.y]);if(x<7||x>width-7||y<100||y>height-230)continue;features++;ctx.globalAlpha=opacity;ctx.lineWidth=.9;ctx.beginPath();ctx.moveTo(x-3,y);ctx.lineTo(x+3,y);ctx.moveTo(x,y-3);ctx.lineTo(x,y+3);ctx.stroke();
  if(coordinates)ctx.fillText(`T${p.id} (${Math.round(p.x*sourceWidth)}, ${Math.round(p.y*sourceHeight)})`,clamp(x+8,7,width-145),y-7);
  if(links&&points[i+1]){const q=map([points[i+1].x,points[i+1].y]);if(Math.hypot(q[0]-x,q[1]-y)<140){ctx.globalAlpha=opacity*.25;ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(...q);ctx.stroke();}}
 }
 ctx.restore();return {objects:objects.length,features};
}
