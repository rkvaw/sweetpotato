// Pure policy tests: no browser or physical camera required.
import assert from 'node:assert/strict';
import {cameraOptions,createPreviewBudget,faceMatrix,isPhonePreview,overlayScale} from '../ar-object/preview-budget.js';
import {createFrameSampler} from '../ar-object/frame-sampler.js';

assert.ok(isPhonePreview({navigator:{userAgent:'Mozilla (iPhone; CPU iPhone OS 18_2) AppleWebKit Safari'}}));
assert.ok(isPhonePreview({navigator:{userAgent:'Mozilla (Linux; Android 15; Pixel 8) Chrome/129 Mobile Safari'}}));
assert.ok(isPhonePreview({navigator:{userAgent:'Desktop mode'},screen:{width:430,height:932},matchMedia:()=>({matches:true})}));
assert.equal(isPhonePreview({navigator:{userAgent:'Mac Safari'},screen:{width:1440,height:900},matchMedia:()=>({matches:false})}),false);
assert.deepEqual(cameraOptions('user',true,true),{facingMode:{exact:'user'},width:{ideal:1280},height:{ideal:720},frameRate:{ideal:30,max:30}});
assert.equal(cameraOptions('environment',false,false).width.ideal,1920);
const p=createPreviewBudget(true),d=createPreviewBudget(false);
let now=0;
const step=(count,ms)=>{for(let i=0;i<count;i++){p.observe(now+=ms);d.observe(now);}};
assert.equal(p.profile().name,'phone');assert.equal(overlayScale(p.profile(),3,430,932),1.25);
step(35,16.7);step(1,250);step(50,16.7);assert.equal(p.profile().name,'phone','a single stall is not enough');
step(65,34);assert.equal(p.profile().name,'phone-light');assert.equal(overlayScale(p.profile(),3,430,932),1);
assert.ok(p.profile().detectEdge<480&&p.profile().faceMs>155&&p.profile().paintMs>42);
step(90,16);assert.equal(p.profile().name,'phone-light','brief recovery does not immediately raise workload');
step(200,16);assert.equal(p.profile().name,'phone');assert.equal(d.profile().name,'desktop');assert.equal(overlayScale(d.profile(),3,1280,720),2);
p.reset();assert.equal(p.profile().name,'phone');
console.log('PASS Android/iPhone classification, 720p vs 1080p requests, isolated adaptive backoff and recovery');

const rect={x:-350,y:-180,sw:1700,sh:956.25},base={x:0,y:0,sw:1280,sh:720};
function matrix(s){return s.match(/^matrix\(([^)]+)\)$/)[1].split(',').map(Number);}
const [s,,,sy,x,y]=matrix(faceMatrix(base,rect,false));
assert.equal(x,rect.x);assert.equal(y,rect.y);assert.equal(s,sy);assert.ok(Math.abs(s*base.sw-rect.sw)<.01);
const [m,,,,mx]=matrix(faceMatrix(base,rect,true));
assert.ok(m<0);assert.ok(Math.abs(mx+m*base.sw-rect.x)<.01,'mirroring swaps visual edges without moving the crop');
console.log('PASS transform-only crop and mirror geometry match the draw/export coordinate system');

const source={name:'video'},calls=[],surfaces=[];
const makeCanvas=()=>{
  const c={width:0,height:0,getContext:()=>({clearRect(){},drawImage(...args){calls.push(args);}})};
  surfaces.push(c);return c;
};
const full={width:1280,height:720,closed:false,close(){this.closed=true;}};
let directTries=0;
const sampler=createFrameSampler({makeCanvas,imageBitmap:async (node,options)=>{
  if(node===source){directTries++;assert.equal(options.resizeWidth,480);return full;}
  return {width:node.width,height:node.height,close(){}};
}});
assert.deepEqual([...(await sampler.sample(source,1280,720,480)&&[surfaces[0].width,surfaces[0].height])],[480,270]);
assert.ok(full.closed);const again=await sampler.sample(source,1280,720,320);
assert.deepEqual([again.width,again.height],[320,180]);assert.equal(directTries,1);assert.equal(surfaces.length,1);
assert.deepEqual(calls[1],[source,0,0,320,180]);sampler.clear();assert.equal(surfaces[0].width,1);
const rejected=createFrameSampler({makeCanvas,imageBitmap:async node=>{if(node===source)throw TypeError('HTMLVideoElement not supported');return {width:node.width,height:node.height,close(){}};}});
const fallback=await rejected.sample(source,720,1280,288);assert.deepEqual([fallback.width,fallback.height],[162,288]);
let finish;
const stale=createFrameSampler({makeCanvas,imageBitmap:()=>new Promise(resolve=>finish=resolve)});
const pending=stale.sample(source,1280,720,480);stale.clear();
const closing={width:480,height:270,closed:false,close(){this.closed=true;}};
finish(closing);await assert.rejects(pending,/cancelled/);assert.ok(closing.closed);
console.log('PASS bounded canvas fallback for rejected or oversized video bitmaps, reusable scratch, and cancelled bitmap disposal');
