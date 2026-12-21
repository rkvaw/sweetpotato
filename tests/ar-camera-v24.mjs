// v24 rendering and model-adapter regression tests. No real camera, weights or browser needed.
import assert from 'node:assert/strict';
import {registerHooks} from 'node:module';
import {glitchPixels} from '../ar-object/glitch.js';
import {createTraceRenderer} from '../ar-trace.js';

const width=64,height=60,mask=new Uint8Array(width*height),src=new Uint8ClampedArray(width*height*4);
for(let y=0;y<height;y++)for(let x=0;x<width;x++){
 const i=y*width+x; src.set([115,115,115,255],i*4);
 if(((x-31)/26)**2+((y-30)/25)**2<1)mask[i]=240;
}
const rendered=glitchPixels(src,width,height,.35,11,mask);
let violet=0,blue=0,total=0,foreground=0;
for(let i=0;i<mask.length;i++){
 if(mask[i])foreground++;
 if(!rendered[i*4+3])continue;
 assert.ok(mask[i]>0,'nothing draws outside the measured silhouette');
 const [r,g,b]=rendered.subarray(i*4,i*4+3);assert.ok(b>r&&b>g);
 if(r>g)violet++;if(r<g)blue++;total++;
}
assert.ok(violet>10&&blue>10);assert.ok(total<.60*foreground);
assert.deepEqual(rendered,glitchPixels(src,width,height,.35,11,mask));
assert.ok(!glitchPixels(src,width,height,.35,11,new Uint8Array(mask.length)).some((v,i)=>i%4===3&&v));
console.log(`PASS static gray foreground shows sparse blue (${blue}) and violet (${violet}) pixels, never its background`);

const fills=[],strokes=[],texts=[];
const ctx={save(){},restore(){},beginPath(){},moveTo(){},lineTo(){},stroke(){strokes.push(this.strokeStyle);},
 fillRect(...rect){fills.push(rect);},fillText(t){texts.push([t,this.fillStyle]);},measureText(t){return {width:t.length*6};}};
const a=[{id:1,x:.3,y:.45,stability:1},{id:2,x:.4,y:.5,stability:1}];
const traces=createTraceRenderer().draw(ctx,a,[],(x,y)=>[x*800,y*600],800,600,1920,1080,1,.78);
assert.equal(traces.labels.length,2);assert.equal(fills.length,0);assert.ok(strokes.includes('#f0f5e6'));
assert.deepEqual(texts,[['001 · 576,486','#f0f5e6'],['002 · 768,540','#f0f5e6']]);
console.log('PASS Baby Tracing coordinates use the wire ink, no background rectangles');

const calls=[],messages=[];
let options,listener,closed=false;
const pick=(label,score,originX,originY,width,height)=>({categories:[{categoryName:label,score}],boundingBox:{originX,originY,width,height}});
let full=[pick('person',.89,0,25,190,240)], cropped=[pick('cup',.72,24,20,50,80),pick('book',.85,0,30,70,20)];
class Bitmap {constructor(width,height){this.width=width;this.height=height;}close(){this.closed=true;}}
class Canvas {constructor(width,height){this.width=width;this.height=height;}getContext(){return {drawImage(){},clearRect(){}};}}
Object.assign(globalThis,{ImageBitmap:Bitmap,OffscreenCanvas:Canvas,self:{postMessage(v){messages.push(v);},addEventListener(_,cb){listener=cb;},close(){closed=true;}}});
globalThis.__v24Graph={
 FilesetResolver:{async forVisionTasks(){return {};}},
 ObjectDetector:{async createFromOptions(_,v){options=v;return {detectForVideo(image,time){
   calls.push([image instanceof Canvas,time]);return {detections:image instanceof Canvas?cropped:full};
 },close(){}};}}
};
const hooks=registerHooks({load(url,context,nextLoad){
 if(url.endsWith('/vision_bundle.mjs'))return {format:'module',shortCircuit:true,source:'export const {FilesetResolver,ObjectDetector}=globalThis.__v24Graph;'};
 return nextLoad(url,context);
}});
await import('../ar-object/detector-worker.js'); hooks.deregister();
const send = async data=>{listener({data});await new Promise(setImmediate);return messages.at(-1);};
assert.equal((await send({type:'init'})).type,'ready');assert.equal(options.scoreThreshold,.28);
async function detect(time){const bitmap=new Bitmap(400,300),r=await send({type:'detect',bitmap,timestamp:time,generation:4});assert.ok(bitmap.closed);return r;}
const first=await detect(100);
assert.equal(first.generation,4);assert.equal(calls.length,2);assert.equal(calls[1][0],true);assert.ok(calls[1][1]>calls[0][1]);
assert.deepEqual(first.detections.map(p=>p.label),['person','cup']);
assert.ok(Math.abs(first.detections[1].box.x-(24+64)/400)<1e-9);
assert.ok(Math.abs(first.detections[1].box.y-(20+48)/300)<1e-9);
assert.ok(Math.abs(first.detections[1].box.w-.125)<1e-9);
await detect(480);assert.equal(calls.length,3,'fallback is throttled');
full=[pick('cup',.8,86,68,50,80)];await detect(1600);assert.equal(calls.length,4,'no fallback with confident foreground');
assert.equal((await detect(1600)).type,'error');
await send({type:'close'});assert.equal(closed,true);
console.log('PASS detector centres/reprojects an additional candidate, ignores crop-edge boxes, honours cooldown and monotonic timestamps');
