// Pure component checks for the lightweight compositor and offline diagnostics.
import assert from 'node:assert/strict';
import {createStripCompositor} from '../ar-object/strip-compositor.js';
import {createFrameSampler} from '../ar-object/frame-sampler.js';
import {createPerfReadout} from '../ar-object/perf-readout.js';
const calls=[],canvases=[];
function makeCanvas(){
 const c={id:canvases.length,width:1,height:1},ctx={globalCompositeOperation:'source-over',
  createImageData:(w,h)=>({width:w,height:h,data:new Uint8ClampedArray(w*h*4)}),
  putImageData(d){calls.push({op:'upload',id:c.id,alpha:[...d.data].filter((v,i)=>i%4===3)});},
  drawImage(image,...args){calls.push({op:'draw',id:c.id,from:image.id,kind:this.globalCompositeOperation,args});},
  fillRect(){calls.push({op:'tint',style:this.fillStyle,kind:this.globalCompositeOperation});},
  getImageData(){throw Error('video readback is not permitted in the lightweight compositor');},
  save(){},restore(){},beginPath(){},rect(){},clip(){},clearRect(){}};
 c.getContext=()=>ctx;canvases.push(c);return c;
}
const pipe=createStripCompositor(makeCanvas),mask={width:3,height:2,pixels:new Uint8Array([0,160,255,100,0,168])};
const args={image:{id:'video'},sourceWidth:640,sourceHeight:480,box:{x:.15,y:.24,w:.4,h:.45},mask,edge:180,strength:.5,seed:3};
assert.equal(pipe.draw({...args,mask:null}),null);const rendered=pipe.draw(args);assert.equal(rendered.id,2);assert.equal(rendered.width,180);
assert.deepEqual(calls.find(x=>x.op==='upload').alpha,[0,255,255,0,0,255]);
assert.deepEqual(calls.filter(x=>x.kind==='destination-in').map(x=>[x.id,x.from]),[[1,0],[2,0]],'source and destination both gate actual video pixels against the mask');
assert.ok(calls.some(x=>x.op==='tint'&&x.kind==='source-atop'&&x.style==='#a063f4'));
assert.ok(calls.some(x=>x.op==='tint'&&x.kind==='source-atop'&&x.style==='#428af8'));
pipe.draw(args);assert.equal(calls.filter(x=>x.op==='upload').length,1,'same mask remains cached across video frames');
pipe.reset();assert.ok(canvases.every(c=>c.width===1&&c.height===1));
assert.equal(pipe.draw({...args,mask:{...mask,pixels:new Uint8Array(6)}}),null);
console.log('PASS mask cached once, video source and output clipped, violet/blue strips without live pixel readback');

let resolveLate;const camera={},canvas={getContext:()=>({clearRect(){},drawImage(){}})};
const sample=createFrameSampler({makeCanvas:()=>canvas,deadlineMs:12,imageBitmap:src=>src===camera?new Promise(r=>resolveLate=r):Promise.resolve({width:320,height:180,close(){}})});
const result=await sample.sample(camera,640,360,320);assert.equal(result.width,320);
const late={closed:false,width:640,height:360,close(){this.closed=true;}};resolveLate(late);await Promise.resolve();assert.ok(late.closed);
console.log('PASS a hung first video conversion falls back and closes the stale bitmap');

const stats=createPerfReadout();let total=48;const video={getVideoPlaybackQuality:()=>({totalVideoFrames:total,droppedVideoFrames:0})};
assert.equal(stats.tick(0,false,video),null);assert.equal(stats.tick(0,true,video),null);
for(let i=1;i<30;i++)assert.equal(stats.tick(i*30,true,video),null);
total+=27;assert.deepEqual(stats.tick(900,true,video),{ui:33,video:30});
assert.equal(stats.tick(901,false,video),null);assert.equal(stats.tick(1000,true,{}),null);assert.deepEqual(stats.tick(2000,true,{}),{ui:1,video:null});
console.log('PASS diagnostics give separate preview and display cadence only while open');
