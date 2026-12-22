const rgba=(r,g,b,a)=>`rgba(${r},${g},${b},${a})`;
const edges=[[0,1],[1,2],[2,3],[3,4],[0,5],[5,6],[6,7],[7,8],[5,9],[9,10],[10,11],[11,12],[9,13],[13,14],[14,15],[15,16],[13,17],[17,18],[18,19],[19,20],[0,17]];
export function drawNight(ctx,{rect:r,width,height,mirrored,amount,data,lines,calm=false}){
 const x=Math.max(0,r.x),y=Math.max(0,r.y),w=Math.min(width,r.x+r.sw)-x,h=Math.min(height,r.y+r.sh)-y;
 if(w<=0||h<=0)return false;
 const p=(v)=>[r.x+(mirrored?1-v[0]:v[0])*r.sw,r.y+v[1]*r.sh];
 const path=(pts,segments)=>{ctx.beginPath();for(const [a,b] of segments){if(pts[a]&&pts[b]){ctx.moveTo(...pts[a]);ctx.lineTo(...pts[b]);}}ctx.stroke();};
 const ink='#dfd7f2';ctx.save();
 ctx.beginPath();ctx.rect(x,y,w,h);ctx.clip();
 ctx.fillStyle=rgba(10,4,36,.57*amount);ctx.fillRect(x,y,w,h);
 ctx.fillStyle=rgba(68,30,145,.23*amount);ctx.fillRect(x,y,w,h);
 if(!data){ctx.restore();return false;}
 const face=(data.face||[]).map(p);
 ctx.strokeStyle=ink;ctx.lineWidth=.9;ctx.globalAlpha=.73*amount;ctx.lineJoin='round';
 for(const g of lines)path(face,g);
 function tags(pts,label){
  if(!pts.length)return;
  const xs=pts.map(v=>v[0]),ys=pts.map(v=>v[1]),l=Math.min(...xs)-7,t=Math.min(...ys)-8,rr=Math.max(...xs)+7,b=Math.max(...ys)+8,len=Math.min(15,(rr-l)*.22,(b-t)*.22);
  if(len<3)return;
  ctx.strokeStyle=ink;ctx.globalAlpha=.7*amount;ctx.lineWidth=1;
  ctx.beginPath();
  for(const [a,f,dx,dy] of [[l,t,1,1],[rr,t,-1,1],[l,b,1,-1],[rr,b,-1,-1]]){ctx.moveTo(a+dx*len,f);ctx.lineTo(a,f);ctx.lineTo(a,f+dy*len);}
  ctx.stroke();ctx.font='9px ui-monospace,monospace';ctx.fillStyle=ink;ctx.fillText(label,l,t-5);
 }
 if(face.length)tags(face,'FACE // TRACE');
 for(const [index,hand] of (data.hands||[]).entries()){
  if(hand.length!==21)continue;
  const pts=hand.map(p),[cx,cy]=pts[0],fingers=[4,8,12,16,20];
  const radius=Math.max(10,Math.min(42,Math.hypot(pts[9][0]-cx,pts[9][1]-cy)*.62));
  if(!calm){
   const [hx,hy]=pts[9];const glow=ctx.createRadialGradient(hx,hy,0,hx,hy,radius*1.9);
   glow.addColorStop(0,rgba(241,37,156,.37*amount));glow.addColorStop(.52,rgba(132,39,232,.22*amount));glow.addColorStop(1,'rgba(118,34,231,0)');
   ctx.globalAlpha=1;ctx.fillStyle=glow;ctx.fillRect(hx-radius*2,hy-radius*2,radius*4,radius*4);
  }
  ctx.strokeStyle=ink;ctx.globalAlpha=.61*amount;ctx.lineWidth=.85;path(pts,edges);
  ctx.globalAlpha=.82*amount;ctx.beginPath();ctx.arc(cx,cy,radius,0,Math.PI*2);ctx.stroke();
  ctx.globalAlpha=.32*amount;ctx.beginPath();for(const i of fingers){ctx.moveTo(cx,cy);ctx.lineTo(...pts[i]);}ctx.stroke();
  ctx.fillStyle=ink;ctx.globalAlpha=.92*amount;for(const i of fingers){ctx.beginPath();ctx.arc(...pts[i],1.6,0,Math.PI*2);ctx.fill();}
  tags(pts,`HAND // 0${index+1}`);
 }
 ctx.restore();return Boolean(face.length||data.hands?.length);
}
