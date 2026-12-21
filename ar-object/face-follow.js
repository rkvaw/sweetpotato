import {createFaceFraming} from './face-framing.js?v=25';

export function createFaceFollow(onFailure) {
  const framing=createFaceFraming();
  let worker=null, ready=false, generation=0, request=null, timer=0, last=-Infinity,lastFrame=-1;
  function stop(){
    generation++;clearTimeout(timer);timer=0;worker?.terminate();worker=null;
    ready=false;request=null;last=-Infinity;lastFrame=-1;framing.reset();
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
      const k=Math.min(1,320/Math.max(camera.videoWidth,camera.videoHeight));
      bitmap=await createImageBitmap(camera,{resizeWidth:Math.max(2,Math.round(camera.videoWidth*k)),resizeHeight:Math.max(2,Math.round(camera.videoHeight*k))});
      if(worker!==own||request!==job)return;
      timer=setTimeout(()=>{if(worker===own&&request===job){stop();onFailure();}},3000);
      own.postMessage({type:'frame',time:job.time,bitmap},[bitmap]);bitmap=null;
    }catch{if(worker===own&&request===job){stop();onFailure();}}
    finally{bitmap?.close();}
  }
  function tick(now,camera){
    if(!ready||!worker||request||document.hidden||now-last<125||camera.readyState<2||!camera.videoWidth||!camera.videoHeight||camera.currentTime===lastFrame)return;
    last=now;lastFrame=camera.currentTime;request={time:now};capture(camera,request,worker);
  }
  return {start,stop,tick,view:framing.view};
}
