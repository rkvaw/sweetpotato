import {createFaceFraming} from './face-framing.js?v=25';
import {DESKTOP_PREVIEW} from './preview-budget.js?v=26';
import {createFrameSampler} from './frame-sampler.js?v=26';

export function createFaceFollow(onFailure,getProfile=()=>DESKTOP_PREVIEW) {
  const framing=createFaceFraming(),sampler=createFrameSampler();
  let worker=null, ready=false, generation=0, request=null, timer=0, last=-Infinity,lastFrame=-1;
  function stop(){
    generation++;clearTimeout(timer);timer=0;worker?.terminate();worker=null;
    ready=false;request=null;last=-Infinity;lastFrame=-1;framing.reset();sampler.clear();
  }
  function start(){
    stop();const token=generation;
    function fail(){if(token!==generation)return;stop();onFailure();}
    try{
      const own=new Worker(new URL('./face-worker.js?v=25',import.meta.url),{type:'module'});
      worker=own;
      own.onmessage=({data})=>{
        if(worker!==own)return;
        if(data.type==='error'){fail();return;}
        if(data.type==='ready'){clearTimeout(timer);ready=true;return;}
        if(data.type!=='faces'||!request||request.time!==data.time)return;
        clearTimeout(timer);request=null;
        if(Array.isArray(data.faces)&&performance.now()-data.time<400)framing.observe(data.faces,data.time);
      };
      own.onerror=e=>{e.preventDefault();fail();};own.onmessageerror=fail;
      timer=setTimeout(fail,25000);own.postMessage({type:'init'});
    }catch{fail();}
  }
  async function capture(camera,job,own){
    let bitmap;
    try{
      bitmap=await sampler.sample(camera,camera.videoWidth,camera.videoHeight,job.edge);
      if(worker!==own||request!==job)return;
      timer=setTimeout(()=>{if(worker===own&&request===job){stop();onFailure();}},3000);
      own.postMessage({type:'frame',time:job.time,bitmap},[bitmap]);bitmap=null;
    }catch{if(worker===own&&request===job){stop();onFailure();}}
    finally{bitmap?.close();}
  }
  function tick(now,camera){
    const p=getProfile();
    if(!ready||!worker||request||document.hidden||now-last<p.faceMs||camera.readyState<2||!camera.videoWidth||!camera.videoHeight||camera.currentTime===lastFrame)return;
    last=now;lastFrame=camera.currentTime;request={time:now,edge:p.faceEdge};capture(camera,request,worker);
  }
  return {start,stop,tick,view:framing.view};
}
