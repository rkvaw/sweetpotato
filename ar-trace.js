// Crisp 2D feature overlays. Bounds describe measured contour patches, never semantic objects.
const clip=(v,a,b)=>Math.max(a,Math.min(b,v));
const finitePoint=p=>p&&p.length===2&&p.every(Number.isFinite);
export function traceLayout(features,contours,project,width,height,detail='balanced'){
 const compact=width<650,budget=detail==='dense'?(compact?13:22):(compact?8:14);
 const markers=features.filter(a=>Number.isFinite(a.x)&&Number.isFinite(a.y)).map(a=>({id:a.id,x:a.x,y:a.y,quality:a.quality||0,stability:a.stability||0,xy:project(a.x,a.y)})).filter(a=>finitePoint(a.xy)&&a.xy[0]>9&&a.xy[0]<width-9&&a.xy[1]>145&&a.xy[1]<height-90).sort((a,b)=>Math.floor(b.stability*3)-Math.floor(a.stability*3)||a.id-b.id).slice(0,compact?16:28);
 const patches=[];
 const candidates=contours.filter(c=>c.age>=2&&c.points?.length>=4).map(c=>{
  const points=c.points.filter(finitePoint).map(p=>project(...p)).filter(finitePoint);
  if(points.length<4)return null;
  const xs=points.map(p=>p[0]),ys=points.map(p=>p[1]),l=Math.min(...xs),r=Math.max(...xs),t=Math.min(...ys),b=Math.max(...ys);
  if(r-l<12||b-t<12||r-l>width*.62||b-t>height*.7)return null;
  const rect={x:clip(l-5,7,width-7),y:clip(t-5,145,height-90),w:0,h:0};rect.w=clip(r+5,7,width-7)-rect.x;rect.h=clip(b+5,145,height-90)-rect.y;
  if(rect.w<15||rect.h<15)return null;
  return {id:c.id,rect,points,quality:c.quality||0,age:c.age};
 }).filter(Boolean).sort((a,b)=>Math.min(b.age,4)-Math.min(a.age,4)||a.id-b.id);
 for(const p of candidates){
  if(patches.length>=budget)break;
  const a=p.rect,area=a.w*a.h;
  if(patches.some(q=>{const b=q.rect,intersection=Math.max(0,Math.min(a.x+a.w,b.x+b.w)-Math.max(a.x,b.x))*Math.max(0,Math.min(a.y+a.h,b.y+b.h)-Math.max(a.y,b.y));return intersection/Math.min(area,b.w*b.h)>.68;}))continue;
  patches.push(p);
 }
 const wires=[],used=new Set();
 for(let i=0;i<markers.length;i++){
  const a=markers[i];let near=null,best=compact?100:190;
  for(let j=i+1;j<markers.length;j++){const b=markers[j],d=Math.hypot(a.xy[0]-b.xy[0],a.xy[1]-b.xy[1]);if(d>22&&d<best){best=d;near=b;}}
  if(near&&wires.length<(compact?8:16)){const key=[a.id,near.id].sort((a,b)=>a-b).join(':');if(!used.has(key)){wires.push([a,near]);used.add(key);}}
 }
 return {markers,patches,wires};
}
export function labelLayout(items,width,height,measure,sourceWidth,sourceHeight){
 const labels=[];
 for(const item of items){
  if(labels.length>=(width<650?8:16))break;
  const text=`${String(item.id).padStart(3,'0')} · ${Math.round(item.x*sourceWidth)},${Math.round(item.y*sourceHeight)}`,w=measure(text)+10,h=15,[x,y]=item.xy;
  const candidates=[[x+10,y-22],[x+10,y+8],[x-w-10,y-22],[x-w-10,y+8],[x-w/2,y-35]];
  for(const [cx,cy] of candidates){
   const a={x:clip(cx,7,Math.max(7,width-w-7)),y:clip(cy,148,Math.max(148,height-h-88)),w,h};
   if(labels.some(b=>a.x<b.x+b.w+5&&a.x+a.w+5>b.x&&a.y<b.y+b.h+4&&a.y+a.h+4>b.y))continue;
   labels.push({...a,text,anchor:[x,y],id:item.id});break;
  }
 }
 return labels;
}
export function createTraceRenderer(){
 const stable=new Map();
 function reset(){stable.clear();}
 function draw(ctx,features,contours,project,width,height,sw,sh,dpr,amount,options={}){
  const layout=traceLayout(features,contours,project,width,height,options.detail);
  const snap=v=>(Math.round(v*dpr)+.5)/dpr;
  ctx.save();ctx.lineJoin='miter';ctx.lineCap='butt';ctx.shadowBlur=0;
  // Fine measured contours: no glow, animated sparkle or invented mesh.
  if(options.edges!==false){ctx.strokeStyle='#ffe6a2';ctx.globalAlpha=amount*.34;ctx.lineWidth=.8;
   for(const p of layout.patches){ctx.beginPath();p.points.forEach(([x,y],i)=>i?ctx.lineTo(x,y):ctx.moveTo(x,y));ctx.stroke();}
  }
  if(options.wires!==false){ctx.strokeStyle='#f0f5e6';ctx.globalAlpha=amount*.34;ctx.lineWidth=.65;
   for(const [a,b] of layout.wires){ctx.beginPath();ctx.moveTo(...a.xy);ctx.lineTo(...b.xy);ctx.stroke();}
  }
  const seen=new Set();
  for(const patch of layout.patches){
   const q=patch.rect,prior=stable.get(patch.id),edge=prior&&Math.hypot(prior.x-q.x,prior.y-q.y)<3?.42:1;
   const rect={};for(const key of ['x','y','w','h'])rect[key]=prior?prior[key]+(q[key]-prior[key])*edge:q[key];stable.set(patch.id,rect);seen.add(patch.id);
   const x=snap(rect.x),y=snap(rect.y),w=Math.round(rect.w*dpr)/dpr,h=Math.round(rect.h*dpr)/dpr;
   ctx.strokeStyle='#e8edd8';ctx.globalAlpha=amount*.6;ctx.lineWidth=.75;ctx.strokeRect(x,y,w,h);
   ctx.globalAlpha=amount;ctx.lineWidth=1.25;const z=6;
   ctx.beginPath();ctx.moveTo(x,y+z);ctx.lineTo(x,y);ctx.lineTo(x+z,y);ctx.moveTo(x+w-z,y);ctx.lineTo(x+w,y);ctx.lineTo(x+w,y+z);ctx.moveTo(x+w,y+h-z);ctx.lineTo(x+w,y+h);ctx.lineTo(x+w-z,y+h);ctx.moveTo(x+z,y+h);ctx.lineTo(x,y+h);ctx.lineTo(x,y+h-z);ctx.stroke();
   ctx.font='9px ui-monospace,monospace';ctx.fillStyle='#fff0b9';ctx.globalAlpha=amount*.85;ctx.fillText(`R${String(patch.id).padStart(3,'0')}`,x+4,y+h-5);
  }
  for(const id of stable.keys())if(!seen.has(id))stable.delete(id);
  ctx.strokeStyle='#ff625b';ctx.globalAlpha=Math.min(1,amount*1.2);ctx.lineWidth=1.1;
  for(const p of layout.markers){const [x,y]=p.xy;ctx.beginPath();ctx.moveTo(x-4,y);ctx.lineTo(x+4,y);ctx.moveTo(x,y-4);ctx.lineTo(x,y+4);ctx.stroke();}
  let labels=[];
  if(options.labels!==false){ctx.font=`${width<650?9:10}px ui-monospace,monospace`;labels=labelLayout(layout.markers,width,height,text=>ctx.measureText(text).width,sw,sh);
   for(const p of labels){ctx.fillStyle='#06141d';ctx.globalAlpha=amount*.82;ctx.fillRect(p.x,p.y,p.w,p.h);ctx.fillStyle='#f4f0d4';ctx.globalAlpha=Math.min(1,amount*1.2);ctx.fillText(p.text,p.x+5,p.y+11);ctx.strokeStyle='#d6dac6';ctx.lineWidth=.6;ctx.globalAlpha=amount*.45;ctx.beginPath();ctx.moveTo(...p.anchor);ctx.lineTo(clip(p.anchor[0],p.x,p.x+p.w),clip(p.anchor[1],p.y,p.y+p.h));ctx.stroke();}
  }
  ctx.restore();return {...layout,labels};
 }
 return {draw,reset};
}
