import {cleanBox,iou} from './overlay.js?v=5';

export const TRACK_TTL_MS = 650;
const center = b=>[b.x+b.w/2,b.y+b.h/2];
const area = b=>b.w*b.h;
function affinity(a,b) {
  const overlap=iou(a,b);
  if(overlap>.16)return overlap+.30;
  const [u,v]=center(a),[x,y]=center(b),dist=Math.hypot(u-x,v-y),ratio=area(b)/area(a);
  const max=Math.min(.092,Math.max(.042,Math.hypot(a.w,a.h)*.32));
  return dist<max&&ratio>.45&&ratio<2.2?(1-dist/max)*.22:0;
}

// Confirm a class independently of per-frame mask quality. IDs are only local geometry.
// A small, low-confidence candidate can't steal Auto on a single frame.
export class ConfirmedObjects {
  items=[];
  serial=0;
  sequence=0;
  clear(){this.items=[];this.serial=0;this.sequence=0;}
  visible(time){return this.items.filter(p=>p.confirmed&&time-p.last<=TRACK_TTL_MS);}
  update(input,time,{still=false}={}){
    this.sequence++;
    this.items=this.items.filter(p=>time-p.last<=TRACK_TTL_MS);
    const samples=input.flatMap(d=>{
      const box=cleanBox(d?.box);
      return box&&typeof d.label==='string'&&Number.isFinite(d.score)&&d.score>=.32?[{label:d.label,score:Math.min(d.score,1),box}]:[];
    }).sort((a,b)=>b.score-a.score).filter((d,i,all)=>!all.slice(0,i).some(q=>iou(d.box,q.box)>.64));
    const pairs=[];
    for(const p of this.items)for(const d of samples){
      const value=p.label===d.label?affinity(p.observed,d.box):0;
      if(value)pairs.push({p,d,value});
    }
    pairs.sort((a,b)=>b.value-a.value||b.d.score-a.d.score);
    const linked=new Map(),claimed=new Set();
    for(const {p,d} of pairs)if(!linked.has(d)&&!claimed.has(p.id)){linked.set(d,p);claimed.add(p.id);}
    for(const d of samples){
      let p=linked.get(d);
      if(p){
        p.hits=p.seq===this.sequence-1?p.hits+1:1;
        p.seq=this.sequence;p.last=time;p.observed=d.box;
        const gain=iou(p.box,d.box)>.75 ? .53 : .87;
        for(const k of ['x','y','w','h'])p.box[k]+=(d.box[k]-p.box[k])*gain;
        p.score=p.score*.42+d.score*.58;
      }else{
        p={id:++this.serial,label:d.label,score:d.score,box:{...d.box},observed:d.box,last:time,seq:this.sequence,hits:1,confirmed:false,auto:false};
        this.items.push(p);
      }
      // Toothbrush is especially easy to confuse with a pen, cable, or other thin feature.
      // Keep plausible manual candidates available, but require strong repeat evidence for Auto.
      const thinMistake=p.label==='toothbrush';
      if(still){p.confirmed=p.score>=.38;p.auto=p.score>=(thinMistake ? .85 : .46);}
      else{
        p.confirmed ||= p.score>=(thinMistake ? .92 : .73)||p.hits>=2&&p.score>=.42;
        p.auto ||= thinMistake ? p.hits>=3&&p.score>=.77 : p.confirmed&&(p.score>=.53||p.hits>=3&&p.score>=.42);
      }
    }
  }
}
