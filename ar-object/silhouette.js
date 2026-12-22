// Class-free foreground outline for a distinct subject against a fairly uniform border.
// Reject busy backgrounds, frame-touching components, and noisy/diffuse guesses.
export function findForeground(rgba,w,h,prior=null){
 if(w<12||h<12||rgba.length!==w*h*4)return null;
 const border=[];
 for(let x=0;x<w;x+=2)border.push(x,(h-1)*w+x);
 for(let y=2;y<h-1;y+=2)border.push(y*w,y*w+w-1);
 const bg=[0,1,2].map(k=>border.map(i=>rgba[i*4+k]).sort((a,b)=>a-b)[border.length>>1]);
 const dist=i=>Math.max(Math.abs(bg[0]-rgba[i*4]),Math.abs(bg[1]-rgba[i*4+1]),Math.abs(bg[2]-rgba[i*4+2]));
 const ordered=border.map(dist).sort((a,b)=>a-b),noise=ordered[Math.floor(.82*ordered.length)];
 if(noise>35)return null;
 const threshold=Math.max(24,noise+16), fg=new Uint8Array(w*h),seen=new Uint8Array(w*h),q=new Int32Array(w*h);
 for(let i=0;i<fg.length;i++)fg[i]=+(dist(i)>=threshold);
 let best=null,bestScore=-Infinity;
 for(let i=0;i<fg.length;i++){
  if(!fg[i]||seen[i])continue;
  let n=1,x0=w,y0=h,x1=0,y1=0,sx=0,sy=0,edge=false;
  q[0]=i;seen[i]=1;
  for(let cur=0;cur<n;cur++){
   const a=q[cur],x=a%w,y=(a/w)|0;
   x0=Math.min(x0,x);x1=Math.max(x1,x);y0=Math.min(y0,y);y1=Math.max(y1,y);sx+=x;sy+=y;
   if(x<=1||y<=1||x>=w-2||y>=h-2)edge=true;
   const push=b=>{if(fg[b]&&!seen[b]){seen[b]=1;q[n++]=b;}};
   if(x>0)push(a-1);if(x<w-1)push(a+1);if(y>0)push(a-w);if(y<h-1)push(a+w);
  }
  const bw=x1-x0+1,bh=y1-y0+1,area=n/(w*h);
  if(edge||area<.014||area>.56||bw<7||bh<7||n/(bw*bh)<.27)continue;
  const cx=(sx/n+.5)/w,cy=(sy/n+.5)/h;
  const score=Math.sqrt(area)*1.7-.36*Math.hypot(cx-.5,cy-.5)+(prior&&Math.hypot(cx-prior.cx,cy-prior.cy)<.20?.15:0);
  if(score<=bestScore)continue;
  const pixels=new Uint8Array(w*h);for(let a=0;a<n;a++)pixels[q[a]]=1;
  bestScore=score;best={pixels,w,h,cx,cy,box:{x:x0/w,y:y0/h,w:bw/w,h:bh/h}};
 }
 if(!best)return null;
 // Emit actual silhouette boundaries, including holes, as normalized grid edges.
 const {pixels}=best, segments=[];
 for(let y=1;y<h-1;y++)for(let x=1;x<w-1;x++){
  const i=y*w+x;if(!pixels[i])continue;
  if(!pixels[i-w])segments.push([x/w,y/h,(x+1)/w,y/h]);
  if(!pixels[i+w])segments.push([x/w,(y+1)/h,(x+1)/w,(y+1)/h]);
  if(!pixels[i-1])segments.push([x/w,y/h,x/w,(y+1)/h]);
  if(!pixels[i+1])segments.push([(x+1)/w,y/h,(x+1)/w,(y+1)/h]);
 }
 if(segments.length>Math.min(600,7*(best.box.w*w+best.box.h*h)))return null;
 return {...best,segments};
}
export function createSilhouette(){
 const sample=document.createElement('canvas'), alpha=document.createElement('canvas');
 const ctx=sample.getContext('2d',{willReadFrequently:true}),mask=alpha.getContext('2d');
 let target=null,last=-Infinity,lastFrame=-1;
 function update(image,sw,sh,now,still){
  if(!sw||!sh||now-last<120||still&&Number.isFinite(last)||!still&&image.currentTime===lastFrame)return;
  last=now;lastFrame=image.currentTime;
  const scale=112/Math.max(sw,sh), w=Math.max(16,Math.round(sw*scale)), h=Math.max(16,Math.round(sh*scale));
  try{
   if(sample.width!==w)sample.width=w;if(sample.height!==h)sample.height=h;
   ctx.drawImage(image,0,0,w,h);
   const next=findForeground(ctx.getImageData(0,0,w,h).data,w,h,target);
   target=next;
   if(!next)return;
   if(alpha.width!==w)alpha.width=w;if(alpha.height!==h)alpha.height=h;
   const a=mask.createImageData(w,h);
   for(let i=0;i<next.pixels.length;i++)if(next.pixels[i])a.data[i*4+3]=255;
   mask.putImageData(a,0,0);
  }catch{target=null;}
 }
 function current(now,still){return target&&(still||now-last<245)?{...target,alpha}:null;}
 function reset(){target=null;last=-Infinity;lastFrame=-1;}
 return {update,current,reset};
}
export function drawOutline(ctx,t,r,mirrored,gain,burst=false){
 const map=x=>r.x+(mirrored?1-x:x)*r.sw,y=v=>r.y+v*r.sh;
 const {box:b}=t,l=Math.min(map(b.x),map(b.x+b.w)),right=Math.max(map(b.x),map(b.x+b.w)),top=y(b.y),bottom=y(b.y+b.h);
 ctx.save();ctx.globalAlpha=.70*gain;ctx.strokeStyle=burst?'#ddd1ff':'#b8dbed';ctx.lineWidth=1;
 ctx.beginPath();for(const [a,b,c,d] of t.segments){ctx.moveTo(map(a),y(b));ctx.lineTo(map(c),y(d));}ctx.stroke();
 const arm=Math.max(4,Math.min(9,(right-l)*.18,(bottom-top)*.18));
 ctx.globalAlpha=.48*gain;ctx.beginPath();
 for(const [x,y,dx,dy] of [[l-5,top-5,1,1],[right+5,top-5,-1,1],[l-5,bottom+5,1,-1],[right+5,bottom+5,-1,-1]]){
  ctx.moveTo(x+dx*arm,y);ctx.lineTo(x,y);ctx.lineTo(x,y+dy*arm);
 }
 ctx.stroke();ctx.font='9px ui-monospace,monospace';ctx.fillStyle='#cce5fa';
 ctx.fillText(`EDGE LOCK / ${Math.round(t.cx*100)},${Math.round(t.cy*100)}`,l,Math.max(12,top-8));ctx.restore();
}
