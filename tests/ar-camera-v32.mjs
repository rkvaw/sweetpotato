import assert from 'node:assert/strict';
import {createBurstClock,createSignalRenderer,heldBurst} from '../ar-object/signal-glitch.js';
import {findForeground,drawOutline} from '../ar-object/silhouette.js';
function events(seed){const tick=createBurstClock(seed),starts=[],keys=new Set(),kinds=new Set();let was=false;for(let t=0;t<30000;t+=10){const e=tick(t);if(e){keys.add(e.key);kinds.add(e.variant);if(!was)starts.push(t);}was=!!e;}return {starts,keys:[...keys],kinds:[...kinds]};}
const a=events(11),b=events(26);
assert.deepEqual(a,events(11));assert.notDeepEqual(a,b);assert.ok(a.starts.length>=8&&a.kinds.length>1);
assert.ok(a.starts[0]>=370&&a.starts[0]<=600);
assert.ok(a.starts.slice(1).every((s,i)=>s-a.starts[i]>=960&&s-a.starts[i]<=3230));
const w=80,h=64;
const image=(dx=0,subject=true,busy=false)=>{
 const out=new Uint8ClampedArray(w*h*4);
 for(let y=0;y<h;y++)for(let x=0;x<w;x++){
  const blob=subject&&((x-39-dx)/17)**2+((y-32)/19)**2<=1, c=blob?22:(busy?60+(x*21+y*3)%130:175);
  out.set([c,c+6,c+14,255],(y*w+x)*4);
 }
 return out;
};
const p=findForeground(image(),w,h), moved=findForeground(image(5),w,h,p);
assert.ok(p&&moved&&moved.cx>p.cx+.05&&p.segments.length>70);
assert.equal(p.pixels[15*w+24],0); // Bounds are not substituted for the oval.
assert.equal(p.pixels[32*w+39],1);
assert.equal(findForeground(image(0,false),w,h),null);
assert.equal(findForeground(image(0,true,true),w,h),null);
assert.equal(findForeground(image(-25),w,h),null);
const calls=[];
const context=name=>new Proxy({},{get(o,k){return k in o?o[k]:(...args)=>calls.push([name,k,o.globalCompositeOperation,...args]);}});
const main=context('output'),tmp=context('scratch');
const renderer=createSignalRenderer(()=>({getContext:()=>tmp})),alpha={},vid={},r={x:0,y:0,sw:480,sh:384};
assert.equal(renderer.draw(main,{image:vid,sw:480,sh:384,rect:r,width:480,height:384,burst:null,amount:.8}),false);
assert.equal(renderer.draw(main,{image:vid,sw:480,sh:384,rect:r,width:480,height:384,burst:heldBurst,amount:.8,target:{...p,alpha}}),true);
assert.ok(calls.some(([t,fn,op,img])=>t==='scratch'&&fn==='drawImage'&&op==='destination-in'&&img===alpha));
assert.ok(calls.some(([t,fn])=>t==='output'&&fn==='drawImage'));
drawOutline(main,p,r,true,.8,true);
assert.ok(calls.some(([t,fn,op,text])=>t==='output'&&fn==='fillText'&&text.startsWith('EDGE LOCK')));
console.log('PASS randomized seeded bursts, bounded cadence, silhouette shape/motion, blank/busy rejection and mask compositing');
