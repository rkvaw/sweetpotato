import assert from 'node:assert/strict';
import {traceLayout,labelLayout,createTraceRenderer} from '../ar-trace.js';
const features=Array.from({length:26},(_,i)=>({id:i+1,x:.18+(i%7)*.08,y:.30+Math.floor(i/7)*.1,quality:1-i*.02}));
const contours=Array.from({length:18},(_,i)=>({id:i+1,age:5,quality:.7,points:Array.from({length:12},(_,j)=>[.12+(i%6)*.13+Math.cos(j/11*Math.PI)*.035,.3+Math.floor(i/6)*.18+Math.sin(j/11*Math.PI)*.035])}));
const project=(x,y)=>[x*1440,y*900];
let checks=0;const pass=name=>{checks++;console.log('PASS '+name);};
const a=traceLayout(features,contours,project,1440,900);
assert.ok(a.patches.length>0&&a.patches.length<=14);assert.ok(a.markers.length>0&&a.markers.length<=28);assert.ok(a.wires.length<=16);pass('Balanced trace density is bounded and uses measured features');
for(const p of a.patches)assert.ok(p.rect.x>=7&&p.rect.y>=145&&p.rect.x+p.rect.w<=1433&&p.rect.y+p.rect.h<=810);pass('Contour frames stay within the camera-safe region');
const empty=traceLayout([],[],project,1440,900);assert.deepEqual(empty,{markers:[],patches:[],wires:[]});pass('No measurements means no invented frames, labels or wires');
const bad=traceLayout([{id:1,x:NaN,y:0}], [{id:1,age:4,points:[[NaN,1],[Infinity,0],[0,0],[1,1]]}],project,1440,900);assert.equal(bad.markers.length,0);assert.equal(bad.patches.length,0);pass('Invalid and insufficient points are excluded');
const repeat=traceLayout(features,contours,project,1440,900);assert.deepEqual(repeat,a);pass('Stationary geometry produces deterministic frames and IDs');
const labels=labelLayout(a.markers,1440,900,s=>s.length*6,1280,720);
for(let i=0;i<labels.length;i++){const p=labels[i];assert.ok(p.x>=7&&p.y>=148&&p.x+p.w<=1433&&p.y+p.h<=812);for(let j=0;j<i;j++){const q=labels[j];assert.ok(!(p.x<q.x+q.w&&p.x+p.w>q.x&&p.y<q.y+q.h&&p.y+p.h>q.y));}}
assert.ok(labels.length>0);assert.ok(labels[0].text.includes('230,216'));pass('Compact coordinate labels use source pixels and avoid overlaps');
const mobile=traceLayout(features,contours,(x,y)=>[x*390,y*844],390,844);assert.ok(mobile.markers.length<=16&&mobile.patches.length<=8&&mobile.wires.length<=8);pass('Mobile budgets reduce clutter');
const strokes=[],texts=[];const ctx={save(){},restore(){},beginPath(){},moveTo(){},lineTo(){},stroke(){strokes.push({color:this.strokeStyle,width:this.lineWidth});},strokeRect(){strokes.push({color:this.strokeStyle,width:this.lineWidth});},fillRect(){},fillText(text){texts.push(text);},measureText(text){return {width:text.length*6};}};
const renderer=createTraceRenderer();const drawn=renderer.draw(ctx,features,contours,project,1440,900,1280,720,2,.78,{labels:false,wires:false,edges:false});assert.equal(drawn.labels.length,0);assert.ok(strokes.some(s=>s.color==='#ff625b'));assert.ok(strokes.every(s=>s.width<=1.25));assert.equal(ctx.shadowBlur,0);renderer.reset();pass('Thin no-blur frames and red crosshairs respect visibility toggles');
console.log(`\n${checks} trace layout checks passed.`);
