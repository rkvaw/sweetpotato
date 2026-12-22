import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {labels,decodeInstances} from '../ar-object/instance-decode.js';
import {chooseTarget} from '../ar-object/object-mode.js';
const n=6,w=32,h=32,d=2;
const boxes=new Float32Array(n*4),scores=new Float32Array(n*80),masks=new Float32Array(n*d),proto=new Float32Array(w*h*d);
const rect=[.2,.25,.6,.75];
function atlas(){return {boxes:t([1,n,4],boxes),scores:t([1,80,n],scores),masks:t([1,n,d],masks),proto:t([1,h,w,d],proto)};}
const at=(i,idx,score,b,mask=[1,0])=>{boxes.set(b,i*4);scores[idx*n+i]=score;masks.set(mask,i*d);};
at(0,0,.98,[.07,.07,.71,.8]);
at(1,41,.86,rect);
at(2,41,.74,[.21,.26,.61,.75]);
at(3,79,.65,[.68,.4,.90,.88]);
at(4,39,.81,[.69,.2,.93,.71],[0,1]);
at(5,39,.88,[0,0,.07,.07],[-1,0]);
for(let y=0;y<h;y++)for(let x=0;x<w;x++){
 const i=(y*w+x)*d;
 proto[i]=((x-12)/5)**2+((y-16)/7)**2>1?-2:2;proto[i+1]=-2;
}
const t=(dims,data)=>({dims,data});
const decoded=decodeInstances(atlas());
assert.equal(labels.length,80);assert.deepEqual(decoded.map(p=>p.label),['cup']);
const silhouette=new Uint8Array(decoded[0].mask.pixels);
let inside=0;for(const [i,v] of silhouette.entries())if(v){assert.ok((i%w+.5)/w>=rect[0]&&(i%w+.5)/w<=rect[2]);assert.ok(((i/w|0)+.5)/h>=rect[1]&&((i/w|0)+.5)/h<=rect[3]);inside++;}
assert.ok(inside>30&&inside<200,'real prototype mask, not the whole box');
const prior=decoded[0],other={label:'book',score:.97,box:{x:.3,y:.25,w:.22,h:.27}};
assert.equal(chooseTarget([other,prior],prior),prior);assert.equal(chooseTarget([{...other,label:'person'}],null),null);
assert.equal(chooseTarget([other],null),other);
const source=await readFile(new URL('../index.html',import.meta.url),'utf8');
assert.match(source,/id="site-version">v0\.0\.30</);assert.doesNotMatch(source,/Tap-only|<iframe/i);
console.log('PASS single-pass class and mask decoding: no person, no weak toothbrush, no duplicate boxes or full-rectangle fallback; existing target stays selected.');
