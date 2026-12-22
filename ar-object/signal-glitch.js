// Reference-inspired signal tearing. No classifier, pixel readback, or shader dependency.
const clamp=(n,a=0,b=1)=>Math.min(b,Math.max(a,n));
const noise=n=>{const f=Math.sin(n*127.1+39.71)*43758.5453;return f-Math.floor(f);};
export function signalEnvelope(ms){
 const elapsed=Math.max(0,ms),first=480,length=235,period=3650;
 if(elapsed<first)return 0;
 const p=(elapsed-first)%period;
 if(p>=length)return 0;
 return Math.min(1,(p+28)/75,(length-p)/62);
}
export function drawSignal(ctx,{image,sw,sh,rect:r,mirrored=false,elapsed,amount,still=false,width,height}){
 const pulse=still?.96:signalEnvelope(elapsed);
 if(!pulse||amount<=0||!sw||!sh||!r.sw||!r.sh)return false;
 const power=clamp(amount*pulse),cycle=still?0:Math.floor((elapsed-480)/3650), phase=still?3:Math.min(3,Math.floor(((elapsed-480)%3650)/55)%4);
 const cuts=[ [.07,.24,.023,-.064], [.22,.48,.039,.075], [.01,.56,.026,-.039], [.30,.62,.051,.085], [.10,.72,.035,-.076], [.28,.79,.045,.062], [.18,.89,.029,-.039] ];
 ctx.save();
 if(mirrored){ctx.translate(2*r.x+r.sw,0);ctx.scale(-1,1);}
 ctx.beginPath();ctx.rect(r.x,r.y,r.sw,r.sh);ctx.clip();
 const y0=clamp((height*.23-r.y)/r.sh), y1=clamp((height*.76-r.y)/r.sh),x0=clamp((width*.07-r.x)/r.sw),x1=clamp((width*.93-r.x)/r.sw);
 for(let i=0;i<cuts.length;i++){
  const [u,v,h,shift]=cuts[i],seed=cycle*19+i*3+phase*.43;
  const x=x0+u*(x1-x0),y=y0+v*(y1-y0)+(noise(seed)-.5)*.032;
  const slice=Math.min(1-x,.57+noise(seed+4)*.32),dx=shift*power*(.8+noise(seed+7)*.45),dy=(noise(seed+4)-.5)*.030*power;
  const sy=clamp(y+dy,0,1-h),destX=r.x+(x+dx)*r.sw,destY=r.y+y*r.sh,dw=slice*r.sw,dh=h*r.sh;
  ctx.globalAlpha=clamp(.32+power*.67);ctx.drawImage(image,x*sw,sy*sh,slice*sw,h*sh,destX,destY,dw,dh);
  if(i%2===0){ctx.globalAlpha=.24+power*.3;ctx.fillStyle=i%4===0?'#8d78f3':'#55c6ef';ctx.fillRect(destX,destY,Math.max(2,dw*.16),Math.max(1,dh*.24));}
 }
 ctx.fillStyle='#bdcce6';ctx.globalAlpha=.12+.22*power;
 ctx.fillRect(r.x,r.y+(y0+.52*(y1-y0))*r.sh,r.sw,1);
 const sx=width*.26,sy=height*.41;
 for(const [i,color] of ['#596bc4','#855ab4','#7665da','#62b9dc'].entries()){
  ctx.fillStyle=color;ctx.globalAlpha=.40+power*.35;ctx.fillRect(sx+i*Math.max(3,width*.012),sy,Math.max(3,width*.012),Math.max(2,height*.008));
 }
 ctx.restore();return true;
}
