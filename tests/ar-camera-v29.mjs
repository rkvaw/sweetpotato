import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {seedMotion,followMotion} from '../ar-object/mask-motion.js';
const w=104,h=78,box={x:20/w,y:18/h,w:46/w,h:39/h};
const testMask=new Uint8Array(w*h), image=new Uint8Array(w*h);
let n=81;for(let i=0;i<image.length;i++){n=(Math.imul(n,1664525)+1013904223)>>>0;image[i]=(n>>>25)+48;}
for(let y=18;y<57;y++)for(let x=20;x<66;x++)if(((x-43)/22)**2+((y-37)/18)**2<=1)testMask[y*w+x]=240;
const frame=pixels=>({pixels,width:w,height:h});
const mask={pixels:testMask,width:w,height:h};
const lock=seedMotion(frame(image),mask,box);assert.ok(lock?.anchors.length>=3);
assert.deepEqual(followMotion(lock,frame(image)),{x:0,y:0});
function translate(dx,dy){
 const p=new Uint8Array(w*h).fill(30);
 for(let y=0;y<h;y++)for(let x=0;x<w;x++)if(testMask[y*w+x]&&x+dx>=0&&x+dx<w&&y+dy>=0&&y+dy<h)p[(y+dy)*w+x+dx]=image[y*w+x]+20;
 return frame(p);
}
assert.deepEqual(followMotion(lock,translate(5,3)),{x:5/w,y:3/h});
assert.deepEqual(followMotion(lock,translate(11,6)),{x:11/w,y:6/h});
assert.equal(followMotion(lock,frame(new Uint8Array(w*h).fill(120))),null);
assert.equal(seedMotion(frame(new Uint8Array(w*h).fill(120)),mask,box),null);
assert.equal(seedMotion(frame(image),{...mask,pixels:new Uint8Array(w*h)},box),null);
assert.equal(followMotion(lock,translate(29,0)),null);
const narrow={width:w,height:h,x:0,y:0,box,anchors:lock.anchors.filter(p=>p.x>24&&p.x<63).slice(0,3).map((p,i)=>({...p,x:35+i*11,y:24+i*11}))};
const duplicated=new Uint8Array(w*h).fill(20);
const coords=[[-2,-2],[0,-2],[2,-2],[-2,0],[0,0],[2,0],[-2,2],[0,2],[2,2]];
for(const p of narrow.anchors)for(const [i,[x,y]] of coords.entries())for(const shift of [-5,5])duplicated[(p.y+y)*w+(p.x+x+shift)]=Math.round(100+p.v[i]);
assert.equal(narrow.anchors.length,3);
assert.equal(followMotion(narrow,frame(duplicated)),null);
const html=await readFile(new URL('../index.html',import.meta.url),'utf8');
assert.match(html,/id="site-version">v0\.0\.29</);assert.doesNotMatch(html,/Tap-only|<iframe/i);
console.log('PASS foreground texture moves the mask; flat, absent, ambiguous, and jumped features do not produce a lock');
