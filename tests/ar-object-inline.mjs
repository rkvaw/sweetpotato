// Run from the portfolio: node tests/ar-object-inline.mjs (Node 22+).
// Synthetic DOM, camera and worker replies: verifies wiring, not browser permission or real inference.
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
const PHONE=process.argv.includes('--phone');

const html = await readFile(new URL('../index.html', import.meta.url), 'utf8');
assert.match(html, /script-src 'self' 'wasm-unsafe-eval'/);
assert.match(html, /<script type="module" src="\.\/ar-loader\.js\?v=28"/);
assert.match(html, /id="site-version">v0\.0\.28</);
assert.doesNotMatch(html, /<iframe\b|focus lens|mode-help|ar-deck-detail|01 \/ Object Glitch|02 \/ Baby Tracing/i);
const flush = async () => {for (let i = 0; i < 8; i++) await Promise.resolve();};
let now = 100, nextRaf = 0, frameId = 0, opened = 0, requests = [], rafs = new Map();
const realPerformance = globalThis.performance;
const gradients = {addColorStop() {}};
function context() {
 return new Proxy({createRadialGradient: () => gradients, createLinearGradient: () => gradients,
  measureText: s => ({width: s.length * 5}), createImageData:(width,height)=>({width,height,data:new Uint8ClampedArray(width*height*4)}), getImageData(x, y, w, h) {
   const data = new Uint8ClampedArray(w * h * 4);
   for (let i = 0; i < data.length; i += 4) {data[i] = i * 9 % 256; data[i+1] = i * 23 % 256; data[i+2] = i * 37 % 256; data[i+3] = 255;}
   return {data};
  }}, {get: (obj,key) => key in obj ? obj[key] : () => {}});
}
class FakeElement extends EventTarget {
 constructor(id='') {super(); this.id=id; this.dataset={}; this.style={}; this.hidden=false; this.value=''; this.checked=false; this.open=false; this.attributes=new Map(); this.classList={add(){},remove(){}}; this.ctx=context();}
 showModal(){this.open=true;opened++;}
 close(){this.open=false;}
 getBoundingClientRect(){return {left:0,top:0,width:1280,height:720};}
 setAttribute(k,v){this.attributes.set(k,v);}
 querySelector(q){return get(q.slice(1));}
 querySelectorAll(q){assert.equal(q,'[data-ar-mode]'); return modeButtons;}
 getContext(){return this.ctx;}
 replaceChildren(...options){this.options=options; this.value=options[0]?.value;}
 closest(){return null;}
 focus(){document.activeElement=this;}
 click(){this.dispatchEvent(new Event('click'));}
 pause(){}
 play(){return Promise.resolve();}
}
const elements = new Map([...html.matchAll(/\bid="([^"]+)"/g)].map(([,id])=>[id,new FakeElement(id)]));
const get = id => {assert.ok(elements.has(id), `expected #${id} in index.html`); return elements.get(id);};
for (const [id, value] of [['ar-object-target','auto'],['ar-object-strength','35'],['ar-trace-detail','balanced']]) get(id).value=value;
get('ar-object-glitch').checked=true;
get('ar-popover').hidden=true;
const modeButtons = [...html.matchAll(/data-ar-mode="(\w+)"/g)].map(([,mode])=>Object.assign(new FakeElement(),{dataset:{arMode:mode}}));
const camera = Object.assign(get('ar-video'), {readyState:4,videoWidth:1280,videoHeight:720,currentTime:0,srcObject:null});
Object.defineProperty(globalThis,'document',{configurable:true,value:Object.assign(new EventTarget(),{hidden:false,body:new FakeElement(),getElementById:get,createElement:()=>new FakeElement()})});
globalThis.window = Object.assign(new EventTarget(),{isSecureContext:true, open(){assert.fail('no popup');}}); window.self=window.top=window;
globalThis.HTMLCanvasElement=FakeElement;
globalThis.devicePixelRatio=1;
globalThis.Option=class {constructor(text,value){this.text=text;this.value=value;}};
globalThis.ResizeObserver=class {observe(){}};
const reduced=Object.assign(new EventTarget(),{matches:false}); globalThis.matchMedia=()=>reduced;
globalThis.Image=class {constructor(){this.naturalWidth=1280; this.naturalHeight=960;} decode(){return Promise.resolve();}};
globalThis.requestAnimationFrame=cb=>{rafs.set(++nextRaf,cb);return nextRaf;};
globalThis.cancelAnimationFrame=id=>rafs.delete(id);
Object.defineProperty(globalThis,'performance',{configurable:true,value:{now:()=>now}});
Object.defineProperty(globalThis,'navigator',{configurable:true,value:{userAgent:PHONE?'Mozilla/5.0 (Linux; Android 15; Pixel 8) Mobile Safari/537.36':'Desktop',mediaDevices:{getUserMedia(options){
 const request={options};requests.push(request);return new Promise((resolve,reject)=>Object.assign(request,{resolve,reject}));
}}}});
function fakeTrack(facingMode='environment'){
 return Object.assign(new EventTarget(),{stopped:false,stop(){this.stopped=true;},getSettings:()=>({facingMode})});
}
const makeStream=track=>({getTracks:()=>[track],getVideoTracks:()=>[track]});
const workers=[];
globalThis.Worker=window.Worker=class extends EventTarget {
 constructor(url,opts){super(); this.url=url.href;this.opts=opts;this.sent=[];workers.push(this);}
 postMessage(message,transfer){this.sent.push({message,transfer});}
 terminate(){this.terminated=true;}
 emit(data){this.onmessage?.({data});}
};
globalThis.createImageBitmap=async(source,opts)=>({source,opts,close(){this.closed=true;}});
const advance = async (ms=20) => {
 now+=ms; camera.currentTime=++frameId/30;
 const work=[...rafs.values()];rafs.clear();for (const cb of work) cb(now);
 await flush();
};
const view=get('ar-view'), select=get('ar-object-target'), dialog=get('ar-camera');
const clickMode = mode => modeButtons.find(b=>b.dataset.arMode===mode).click();
const findWorker = name => workers.filter(w=>w.url.includes(`/${name}-worker.js`)).at(-1);
const last = w => w.sent.at(-1);
const targets=[{label:'person',score:.99,box:{x:.1,y:.1,w:.25,h:.7}},{label:'cup',score:.86,box:{x:.35,y:.3,w:.2,h:.3}},{label:'bottle',score:.79,box:{x:.6,y:.2,w:.16,h:.55}}];
const say = msg => console.log(`PASS ${msg}`);
function replyMask(worker, job) {
 const width=16,height=12,pixels=new Uint8Array(width*height).fill(200);
 worker.emit({type:'mask',targetId:job.targetId,generation:job.generation,width,height,pixels:pixels.buffer,coverage:.1});
}
await import('../ar-loader.js');
assert.deepEqual([requests.length, workers.length, dialog.open],[0,0,false]);
get('ar-enable').click();
assert.deepEqual([requests.length,workers.length,dialog.open,opened,view.dataset.effect],[1,PHONE?1:0,true,1,'object']);
assert.deepEqual(modeButtons.map(b=>b.dataset.arMode),['object','baby']);
assert.equal(view.dataset.mode,'opening');assert.equal(get('ar-launch').hidden,true);assert.equal(get('ar-scene').hidden,true);
await advance(1000);assert.equal(get('ar-launch').hidden,true);assert.equal(view.dataset.mode,'opening');
assert.ok(workers.every(w=>w.sent.every(({message})=>message.type==='init')),'no frames while permission is pending');
assert.equal(requests[0].options.audio,false);
assert.equal(requests[0].options.video.width.ideal,PHONE?1280:1920);
assert.equal(requests[0].options.video.height.ideal,PHONE?720:1080);
assert.equal(view.dataset.preview,PHONE?'phone':'desktop');
const firstTrack=fakeTrack(), first=makeStream(firstTrack);
requests[0].resolve(first);await flush();
assert.equal(view.dataset.mode,'live'); assert.equal(camera.srcObject,first);assert.equal(get('ar-status').textContent,'');assert.equal(get('ar-launch').hidden,true);
const detector=findWorker('detector');assert.equal(detector.opts.type,'module');assert.equal(last(detector).message.type,'init');
assert.equal(workers.length,PHONE?1:2);
detector.emit({type:'ready'});await advance();
assert.equal(last(findWorker('mask')).message.type,'init');say('inline opening, camera profile and desktop/phone worker warmup order');
const detect=last(detector);assert.equal(detect.message.type,'detect');assert.equal(detect.message.bitmap.source,camera);assert.deepEqual(detect.transfer,[detect.message.bitmap]);assert.equal(detect.message.bitmap.opts.resizeWidth,PHONE?480:576);
await advance(75);assert.equal(last(detector),detect);
detector.emit({type:'detections',generation:detect.message.generation,detections:targets});
assert.equal(view.dataset.objectCount,'3');assert.match(get('ar-object-readout').textContent,/^cup · 86%/);
await advance();const mask=findWorker('mask');assert.equal(last(mask).message.type,'init');mask.emit({type:'ready'});await advance();
const firstMask=last(mask).message;assert.equal(firstMask.type,'segment');
select.value=select.options.find(o=>o.text.startsWith('bottle')).value;select.dispatchEvent(new Event('change'));
assert.match(get('ar-object-readout').textContent,/^bottle/);replyMask(mask,firstMask);
assert.equal(view.dataset.objectMask,'false');await advance();
const secondMask=last(mask).message;assert.notEqual(secondMask.targetId,firstMask.targetId);replyMask(mask,secondMask);
if(PHONE)await advance(45);
assert.equal(view.dataset.objectMask,'true');assert.equal(view.dataset.objectGlitch,'true');say('auto targeting prefers a non-person object, manual choice overrides it, and stale masks are ignored');

const tap=new Event('pointerdown');Object.defineProperties(tap,{clientX:{value:1280*.665},clientY:{value:720*.4}});view.dispatchEvent(tap);
await advance();const refined=last(mask).message;assert.equal(refined.targetId,secondMask.targetId);assert.ok(Math.abs(refined.point.x-.665)<1e-8);assert.ok(Math.abs(refined.point.y-.4)<1e-8);
mask.emit({type:'error',generation:refined.generation,targetId:refined.targetId,code:'NO_VALID_MASK'});
if(PHONE)await advance(45);
assert.equal(view.dataset.objectGlitch,'false');assert.match(get('ar-object-status').textContent,/No reliable mask/);
get('ar-object-coords').checked=true;get('ar-object-coords').dispatchEvent(new Event('change'));assert.match(get('ar-object-readout').textContent,/\d+, \d+ px/);
await advance(800);assert.equal(view.dataset.objectTarget,'');assert.match(get('ar-object-status').textContent,/Selected object lost/);say('a tap maps into source coordinates, a rejected mask never draws a rectangle, and manual targets can go lost');

clickMode('baby');assert.equal(camera.srcObject,first);assert.equal(requests.length,1);assert.ok(detector.terminated&&mask.terminated);
clickMode('object');const secondDetector=findWorker('detector');assert.notEqual(secondDetector,detector);assert.equal(camera.srcObject,first);
assert.equal(findWorker('face'),undefined,'Face Follow is off until selected');
const follow=get('ar-face-follow');follow.click();assert.equal(follow.attributes.get('aria-pressed'),'true');
const face=findWorker('face');assert.equal(last(face).message.type,'init');face.emit({type:'ready'});await advance();
const faceFrame=last(face).message;assert.equal(faceFrame.type,'frame');assert.equal(faceFrame.bitmap.opts.resizeWidth,PHONE?288:320);
face.emit({type:'faces',time:faceFrame.time,faces:[{x:.55,y:.22,w:.18,h:.25,score:.95}]});
for(let i=0;i<8;i++)await advance(50);
assert.equal(camera.style.width,'1280px','video layout width stays fixed');
const matrix=camera.style.transform.match(/^matrix\(([^)]+)\)$/)[1].split(',').map(Number);
assert.ok(matrix[0]>1.2&&matrix[4]<0,'Face Follow eases via a transform');
follow.click();assert.equal(camera.style.width,'');assert.equal(camera.style.transform,'');assert.ok(face.terminated);assert.equal(camera.srcObject,first);
follow.click();const secondFace=findWorker('face');get('ar-close').click();
assert.ok(firstTrack.stopped&&secondDetector.terminated&&secondFace.terminated);assert.equal(camera.srcObject,null);assert.equal(dialog.open,false);assert.equal(rafs.size,0);assert.equal(document.activeElement,get('ar-enable'));say('modes and opt-in Face Follow reuse the stream; Close stops the camera and all workers');

get('ar-enable').click();const staleTrack=fakeTrack();get('ar-close').click();requests[1].resolve(makeStream(staleTrack));await flush();assert.ok(staleTrack.stopped);assert.equal(dialog.open,false);
get('ar-enable').click();requests[2].reject(Object.assign(new Error(),{name:'NotAllowedError'}));await flush();assert.match(get('ar-entry-error').textContent,/permission was denied/);
get('ar-demo').click();await flush();assert.equal(view.dataset.mode,'demo');assert.match(get('ar-status').textContent,/Object sample/);
const sampleDetector=findWorker('detector');sampleDetector.emit({type:'ready'});await advance();const sample=last(sampleDetector).message;
assert.match(sample.bitmap.source.src,/\/ar-object\/assets\/sample\.png$/);assert.equal(sample.bitmap.opts.resizeWidth,640);
sampleDetector.emit({type:'detections',generation:sample.generation,detections:targets});await advance();const sampleMask=findWorker('mask');sampleMask.emit({type:'ready'});await advance();replyMask(sampleMask,last(sampleMask).message);
await advance(1000);assert.equal(view.dataset.objectGlitch,'true');
reduced.matches=true;reduced.dispatchEvent(new Event('change'));if(PHONE)await advance(140);
assert.equal(view.dataset.objectGlitch,'false');assert.match(get('ar-object-status').textContent,/reduced motion/);
document.hidden=true;document.dispatchEvent(new Event('visibilitychange'));assert.equal(dialog.open,false);assert.ok(sampleDetector.terminated&&sampleMask.terminated);say('permission denial offers a same-page sample; reduced motion suppresses distortion and hiding the tab clears processing');
if(PHONE){
 document.hidden=false;get('ar-enable').click();const stable=fakeTrack();requests[3].resolve(makeStream(stable));await flush();
 assert.equal(view.dataset.previewTier,'phone');
 for(let i=0;i<52;i++)await advance(34);
 assert.equal(view.dataset.previewTier,'phone-light');assert.equal(camera.srcObject.getVideoTracks()[0],stable);assert.equal(requests.length,4);
 for(let i=0;i<240;i++)await advance(16);
 assert.equal(view.dataset.previewTier,'phone');assert.equal(requests.length,4);
 get('ar-close').click();assert.ok(stable.stopped);say('adaptive phone preview backs off and recovers without restarting the camera');
 // Compare exact scheduler decisions, not wall-clock phone benchmarking.
 reduced.matches=false;reduced.dispatchEvent(new Event('change'));
 get('ar-enable').click();const earlyDetector=findWorker('detector');
 assert.equal(last(earlyDetector).message.type,'init');earlyDetector.emit({type:'ready'});
 const earlyMask=findWorker('mask');assert.notEqual(earlyMask,sampleMask);earlyMask.emit({type:'ready'});
 await advance(400);
 assert.deepEqual(earlyDetector.sent.map(x=>x.message.type),['init']);
 assert.deepEqual(earlyMask.sent.map(x=>x.message.type),['init']);
 const quickTrack=fakeTrack();requests.at(-1).resolve(makeStream(quickTrack));await flush();
 assert.equal(findWorker('detector'),earlyDetector);assert.equal(findWorker('mask'),earlyMask);
 await advance(16);
 const a=last(earlyDetector).message;assert.equal(a.allowProbe,false);assert.equal(a.type,'detect');
 const weakCup={...targets[1],score:.62};
 earlyDetector.emit({type:'detections',generation:a.generation,detections:[weakCup]});
 assert.equal(view.dataset.objectTarget,'');
 await advance(100);assert.equal(last(earlyDetector).message,a);
 await advance(25);const b=last(earlyDetector).message;
 assert.equal(b.timestamp-a.timestamp,125);assert.equal(b.allowProbe,true);
 earlyDetector.emit({type:'detections',generation:b.generation,detections:[weakCup]});
 assert.ok(view.dataset.objectTarget,'first label still requires confirmation');
 await advance(16);
 const m1=last(earlyMask).message;assert.equal(m1.type,'segment');assert.equal(m1.point,undefined);assert.equal(m1.bitmap.opts.resizeWidth,320);
 function miss(m){earlyMask.emit({type:'error',generation:m.generation,targetId:m.targetId,code:'NO_VALID_MASK'});}
 miss(m1);assert.equal(view.dataset.objectGlitch,'false');
 await advance(110);assert.equal(last(earlyMask).message,m1);
 await advance(24);const m2=last(earlyMask).message;
 assert.notEqual(m1,m2);assert.equal(m1.targetId,m2.targetId);assert.deepEqual(m1.box,m2.box);assert.ok(m2.point.y>m1.box.y+m1.box.h*.5);
 miss(m2);await advance(135);const m3=last(earlyMask).message;
 assert.notEqual(m2,m3);assert.equal(m3.targetId,m1.targetId);assert.notDeepEqual(m3.point,m2.point);
 replyMask(earlyMask,m3);
 assert.equal(view.dataset.objectMask,'true');assert.equal(view.dataset.objectGlitch,'true','first valid mask paints without waiting for next frame');
 const tapOnly=get('ar-object-tap-only');tapOnly.checked=true;tapOnly.dispatchEvent(new Event('change'));
 assert.ok(earlyDetector.terminated);assert.equal(camera.srcObject.getVideoTracks()[0],quickTrack);
 assert.equal(view.dataset.objectDetector,'tap-only');const lightMask=findWorker('mask');assert.notEqual(lightMask,earlyMask);lightMask.emit({type:'ready'});
 const tapArea=new Event('pointerdown');Object.defineProperties(tapArea,{clientX:{value:1280*.22},clientY:{value:720*.62}});
 view.dispatchEvent(tapArea);await advance(16);
 const tapped=last(lightMask).message;assert.equal(tapped.type,'segment');assert.ok(Math.abs(tapped.point.x-.22)<1e-8&&Math.abs(tapped.point.y-.62)<1e-8);
 replyMask(lightMask,tapped);assert.equal(view.dataset.objectGlitch,'true');
 get('ar-settings').click();get('ar-performance').open=true;for(let i=0;i<60;i++)await advance(16);
 assert.match(get('ar-performance-info').textContent,/Detector off \(tap-only\)/);
 get('ar-close').click();assert.ok(quickTrack.stopped&&earlyMask.terminated&&lightMask.terminated);
 say('permission-time priming reads no frames; fast first paint, tap-only mask and optional diagnostics retain the same stream');
}
Object.defineProperty(globalThis,'performance',{configurable:true,value:realPerformance});
