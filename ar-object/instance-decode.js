import {iou} from './overlay.js?v=5';
export const labels=['person','bicycle','car','motorcycle','airplane','bus','train','truck','boat','traffic light','fire hydrant','stop sign','parking meter','bench','bird','cat','dog','horse','sheep','cow','elephant','bear','zebra','giraffe','backpack','umbrella','handbag','tie','suitcase','frisbee','skis','snowboard','sports ball','kite','baseball bat','baseball glove','skateboard','surfboard','tennis racket','bottle','wine glass','cup','fork','knife','spoon','bowl','banana','apple','sandwich','orange','broccoli','carrot','hot dog','pizza','donut','cake','chair','couch','potted plant','bed','dining table','toilet','tv','laptop','mouse','remote','keyboard','cell phone','microwave','oven','toaster','sink','refrigerator','book','clock','vase','scissors','teddy bear','hair drier','toothbrush'];
const clamp=n=>Math.max(0,Math.min(1,n));
const ranking=p=>p.score+.14*Math.min(1,Math.sqrt(p.box.w*p.box.h)*2.4)-.20*Math.hypot(p.box.x+p.box.w/2-.5,p.box.y+p.box.h/2-.5);
export function decodeInstances({boxes,scores,masks,proto},preferred){
 const [,n,d]=boxes.dims,[,classes,count]=scores.dims,[,height,width,depth]=proto.dims;
 if(d!==4||n!==count||classes!==labels.length||masks.dims[1]!==n||masks.dims[2]!==depth)throw Error('Unexpected segmentation model output shapes.');
 const proposals=[];
 for(let j=0;j<n;j++){
  let c=0,s=scores.data[j];
  for(let k=1;k<classes;k++){const v=scores.data[k*n+j];if(v>s){s=v;c=k;}}
  if(c===0||!Number.isFinite(s)||s<(c===79?.69:.43))continue;
  const [x1,y1,x2,y2]=boxes.data.subarray(j*4,j*4+4),x=clamp(x1),y=clamp(y1);
  const box={x,y,w:clamp(x2)-x,h:clamp(y2)-y},area=box.w*box.h;
  if(!Number.isFinite(area)||box.w<.023||box.h<.023||area<.0016||area>.85)continue;
  proposals.push({j,label:labels[c],score:s,box});
 }
 proposals.sort((a,b)=>b.score-a.score);
 const keep=[];
 for(const p of proposals){if(keep.some(q=>iou(p.box,q.box)>.55))continue;keep.push(p);if(keep.length===12)break;}
 keep.sort((a,b)=>ranking(b)-ranking(a));
 if(preferred){let p=keep.findIndex(o=>iou(preferred,o.box)>.23);if(p>0)keep.unshift(...keep.splice(p,1));}
 const output=[];
 for(const p of keep){
  const {x,y,w,h}=p.box, coeff=masks.data.subarray(p.j*depth,p.j*depth+depth);
  const pixels=new Uint8Array(width*height);
  const x0=Math.max(0,Math.ceil(x*width-.5)),y0=Math.max(0,Math.ceil(y*height-.5));
  const x1=Math.min(width,Math.ceil((x+w)*width-.5)),y1=Math.min(height,Math.ceil((y+h)*height-.5));
  let area=0;
  for(let j=y0;j<y1;j++)for(let i=x0;i<x1;i++){
   const idx=j*width+i,off=idx*depth;let logit=0;
   for(let c=0;c<depth;c++)logit+=coeff[c]*proto.data[off+c];
   if(logit>.10){pixels[idx]=255;area++;}
  }
  const region=(x1-x0)*(y1-y0);
  if(area<12||area/region<.08||area/region>.993)continue;
  output.push({label:p.label,score:p.score,box:p.box,mask:{width,height,pixels:pixels.buffer}});
  if(output.length===3)break;
 }
 return output;
}
