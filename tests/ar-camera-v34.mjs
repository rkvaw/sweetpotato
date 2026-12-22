import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {runInNewContext} from 'node:vm';
import {QUICK_MS,createBurstClock,quickLayers,createSignalRenderer} from '../ar-object/signal-glitch.js';
const code=await readFile(new URL('../ar-object/vendor/powerglitch/powerglitch.min.js',import.meta.url),'utf8');
const vm={};runInNewContext(code,vm);
const power=vm.window.PowerGlitch,opts=power.getDefaultOptions('hover');
assert.equal(opts.timing.duration,QUICK_MS);assert.equal(opts.timing.iterations,1);assert.equal(opts.slice.count,6);
const layers=quickLayers(power);assert.equal(layers.length,7);
assert.ok(layers.slice(1).flat().some(s=>s.visible&&s.dx!==0&&s.top>0&&s.bottom<1&&s.filter.includes('hue-rotate')));
const clock=createBurstClock(12),events=[];for(let t=0;t<10000;t+=10){const b=clock(t);if(b&&b.key!==events.at(-1)?.key)events.push({...b,t});}
assert.ok(events.length>3);assert.ok(events[0].t>=140&&events[0].t<=330);assert.notEqual(events[1].t-events[0].t,events[2].t-events[1].t);
assert.equal(clock(50000),null);
const varied=createBurstClock(34),durations=new Set(),gains=new Set(),gaps=[];
let prior=null,end=0;
for(let t=0;t<60000;t++){
 const b=varied(t);
 if(!b){if(prior){durations.add(t-end);prior=null;}continue;}
 if(!prior){if(end)gaps.push(t-end);end=t;gains.add(b.gain);}
 assert.ok(b.progress>=0&&b.progress<1&&b.gain>=.90&&b.gain<=1.10);
 prior=b;
}
assert.ok(durations.size>8&&gains.size>8);
assert.ok([...durations].every(v=>v>=220&&v<=281));
assert.ok(gaps.some(v=>v<1100)&&gaps.some(v=>v>2850));
const calls=[];const context=name=>new Proxy({filter:'none'},{get(o,k){return k in o?o[k]:(...args)=>calls.push([name,k,o.globalCompositeOperation,...args]);}});
let i=0;const ctx=context('output'),alpha={},camera={},renderer=createSignalRenderer(()=>({getContext:()=>context(`scratch${++i}`)}),()=>layers);
const args={image:camera,sw:480,sh:384,rect:{x:0,y:0,sw:480,sh:384},burst:{key:1,progress:.58},amount:.8};
assert.equal(renderer.draw(ctx,{...args,burst:null}),false);assert.equal(renderer.draw(ctx,args),true);
assert.ok(calls.some(([kind,op,_,image])=>kind==='output'&&op==='drawImage'&&image===camera));
calls.length=0;
assert.equal(renderer.draw(ctx,{...args,target:{alpha,box:{x:.2,y:.2,w:.4,h:.5}},mirrored:true}),true);
assert.equal(calls.filter(([,op,mode,image])=>op==='drawImage'&&mode==='destination-in'&&image===alpha).length,2);
assert.ok(calls.some(([kind,op,_,x])=>kind==='output'&&op==='scale'&&x===-1));
console.log('PASS actual upstream Quick defaults, automatic irregular playback, camera slices and two-pass silhouette clipping');
