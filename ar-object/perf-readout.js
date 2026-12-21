// Optional local diagnostic counters, not telemetry. No identities or frame pixels.
export function createPerfReadout(){
  let active=false,start=0,frames=0,lastVideo=null;
  const presented=video=>{
    if(!video?.getVideoPlaybackQuality)return null;
    try{const q=video.getVideoPlaybackQuality();return Number.isFinite(q.totalVideoFrames)&&q.totalVideoFrames>0?q.totalVideoFrames-(q.droppedVideoFrames||0):null;}
    catch{return null;}
  };
  function reset(){active=false;start=0;frames=0;lastVideo=null;}
  function tick(now,open,video){
    if(!open){if(active)reset();return null;}
    if(!active){active=true;start=now;lastVideo=presented(video);return null;}
    frames++;
    const elapsed=now-start;
    if(elapsed<900)return null;
    const total=presented(video),rate=lastVideo===null||total===null||total<lastVideo?null:Math.round((total-lastVideo)*1000/elapsed);
    const result={ui:Math.round(frames*1000/elapsed),video:rate};
    lastVideo=total;start=now;frames=0;return result;
  }
  return {reset,tick};
}
