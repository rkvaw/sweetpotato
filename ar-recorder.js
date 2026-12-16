// Local-only camera/effect recording. No microphone, upload, network, or persistence.
export const MAX_RECORDING_MS=10000;
// Leave encoder headroom so the final playable clip remains under ten seconds.
export const CAPTURE_WINDOW_MS=9700;
function recordingTypes(Recorder){
 const types=['video/mp4','video/webm;codecs=vp9','video/webm;codecs=vp8','video/webm'];
 return types.filter(type=>Recorder.isTypeSupported(type));
}
export const MAX_VIDEO_EDGE=1920;
export const VIDEO_FRAME_RATE=30;
export const VIDEO_BITS_PER_SECOND=12000000;
const CAPTURE_LIMIT_BYTES=24*1024*1024;
export function selectRecordingType(Recorder=globalThis.MediaRecorder){
 if(!Recorder||typeof Recorder.isTypeSupported!=='function')return null;
 return recordingTypes(Recorder)[0]||null;
}
export function createLocalRecorder({record,discard,download,status,canRecord,paint,width,height}){
 let recorder=null,capture=null,track=null,canvas=null,parts=[],url=null,blob=null,mime='',started=0,lastFrame=0,raf=0,deadline=0,finishing=false,cancelled=false,failure='';
 const available=typeof MediaRecorder!=='undefined'&&typeof HTMLCanvasElement.prototype.captureStream==='function'&&Boolean(selectRecordingType());
 const text=value=>{status.textContent=value;};
 const active=()=>recorder&&recorder.state==='recording';
 function ui(){
  record.disabled=!available||finishing;record.textContent=finishing?'Preparing video…':active()?'Stop recording':'Record video · 10s max';
  record.setAttribute('aria-pressed',String(Boolean(active())));
  discard.disabled=!active()&&!blob&&!finishing;discard.textContent=active()||finishing?'Cancel recording':'Discard video';
  download.disabled=!blob||finishing;download.hidden=false;
 }
 function releaseCapture(){
  if(raf)cancelAnimationFrame(raf);raf=0;if(deadline)clearTimeout(deadline);deadline=0;
  if(capture)capture.getTracks().forEach(t=>t.stop());capture=null;track=null;canvas=null;
 }
 function clearClip(){if(url)URL.revokeObjectURL(url);url=null;blob=null;}
 function finish(discarded=false,reason=''){
  if(!recorder)return;
  cancelled=cancelled||discarded;if(raf)cancelAnimationFrame(raf);raf=0;if(deadline)clearTimeout(deadline);deadline=0;
  if(recorder.state!=='inactive'){
   finishing=true;ui();text(discarded?'Discarding recording…':'Preparing your local video…');
   try{recorder.stop();}catch{releaseCapture();parts=[];recorder=null;finishing=false;ui();text('Recording could not be finalised. Try again.');}
  }
  if(reason)status.dataset.stopReason=reason;
 }
 function frame(now){
  raf=0;if(!active())return;
  const elapsed=now-started;
  if(elapsed>=CAPTURE_WINDOW_MS){finish(false,'limit');return;}
  if(!canRecord()||document.hidden){finish(true,'camera-away');return;}
  if(now-lastFrame>=1000/VIDEO_FRAME_RATE-.5){
   try{paint(canvas);if(typeof track?.requestFrame==='function')track.requestFrame();lastFrame=now;}
   catch{finish(true,'paint-error');return;}
  }
  // Update an ordinary output, not a repeatedly speaking live region.
  const seconds=Math.min(10,Math.floor(elapsed/1000)+1);status.textContent=`Recording ${seconds}/10 s · saved only on this device`;
  raf=requestAnimationFrame(frame);
 }
 function start(){
  if(active()||finishing)return;
  if(!available){text('This browser cannot record this camera canvas. Try an up-to-date Chrome, Edge, or Safari.');return;}
  if(!canRecord()){text('Enable the camera or sample first, then record.');return;}
  let nextRecorder,nextCapture,nextCanvas;
  try{
   nextCanvas=document.createElement('canvas');const w=Math.max(2,width()),h=Math.max(2,height()),scale=Math.min(2,MAX_VIDEO_EDGE/Math.max(w,h));
   nextCanvas.width=Math.max(2,Math.floor(w*scale/2)*2);nextCanvas.height=Math.max(2,Math.floor(h*scale/2)*2);paint(nextCanvas);
   nextCapture=nextCanvas.captureStream(0);let nextTrack=nextCapture.getVideoTracks()[0];
   if(!nextTrack)throw Error('No recording track');
   if(typeof nextTrack.requestFrame!=='function'){nextCapture.getTracks().forEach(t=>t.stop());nextCapture=nextCanvas.captureStream(VIDEO_FRAME_RATE);nextTrack=nextCapture.getVideoTracks()[0];}
   mime=selectRecordingType();nextRecorder=new MediaRecorder(nextCapture,{mimeType:mime,videoBitsPerSecond:VIDEO_BITS_PER_SECOND});
   canvas=nextCanvas;capture=nextCapture;track=nextTrack;recorder=nextRecorder;parts=[];cancelled=false;failure='';finishing=false;lastFrame=0;
   nextRecorder.addEventListener('dataavailable',event=>{
    if(recorder!==nextRecorder||cancelled||!event.data.size)return;
    if(parts.reduce((total,part)=>total+part.size,0)+event.data.size>CAPTURE_LIMIT_BYTES){failure='Recording exceeded the local memory limit. Try a shorter clip.';finish(true,'size-limit');return;}
    parts.push(event.data);
   });
   nextRecorder.addEventListener('error',()=>{if(recorder!==nextRecorder)return;failure='Recording failed in this browser. Try again or use another browser.';cancelled=true;finish(true,'recorder-error');});
   nextRecorder.addEventListener('stop',()=>{
    if(recorder!==nextRecorder)return;
    const bytes=parts;parts=[];const wasCancelled=cancelled;releaseCapture();recorder=null;finishing=false;
    if(wasCancelled){clearClip();text(failure||'Recording discarded. Nothing was uploaded or saved.');}
    else if(bytes.length){
     blob=new Blob(bytes,{type:nextRecorder.mimeType||mime});url=URL.createObjectURL(blob);
     status.dataset.mime=blob.type;status.dataset.bytes=String(blob.size);status.dataset.durationLimit='10';status.dataset.width=String(nextCanvas.width);status.dataset.height=String(nextCanvas.height);
     const format=blob.type.startsWith('video/mp4')?'MP4':'WebM';
     download.textContent=`Download ${format}`;
     text(`${format} video ready · choose Download ${format} to save it to your device.${format==='MP4'&&blob.type.includes('vp9')?' This browser used VP9; some phone video players may not support that codec.':''}`);
    }else{text('No video frames were recorded. Try again.');}
    ui();
   });
   nextRecorder.start(250);started=performance.now();clearClip();status.dataset.stopReason='';status.dataset.mime='';status.dataset.bytes='';
   deadline=setTimeout(()=>finish(false,'limit'),CAPTURE_WINDOW_MS);raf=requestAnimationFrame(frame);
       if(typeof track.requestFrame==='function')track.requestFrame();ui();
    const format=selectRecordingType()?.startsWith('video/mp4')?'MP4':'WebM';
    text(`Recording 1/10 s · ${format} · high quality · local only`);
  }catch(error){
   if(nextRecorder&&nextRecorder.state!=='inactive'){try{nextRecorder.stop();}catch{}}
   if(nextCapture)nextCapture.getTracks().forEach(t=>t.stop());releaseCapture();recorder=null;finishing=false;parts=[];ui();text('This browser could not start video recording. Try Chrome, Edge, or Safari.');
  }
 }
 function save(){
  if(!blob||!url||finishing)return;
  const extension=blob.type.startsWith('video/mp4')?'mp4':'webm';
  const link=document.createElement('a');link.href=url;link.download=`ar-particulate-${new Date().toISOString().replace(/[:.]/g,'-')}.${extension}`;link.rel='noopener';
  document.body.append(link);link.click();link.remove();
  text('Download requested. Check Downloads or Files; on some phones the browser may open a preview—use its Save/Share control.');
 }
 function cancel(){if(active()||finishing)finish(true,'cancel');else{clearClip();ui();text('Video discarded from this page.');}}
 record.addEventListener('click',()=>active()?finish(false,'manual'):start());discard.addEventListener('click',cancel);download.addEventListener('click',save);
 document.addEventListener('visibilitychange',()=>{if(document.hidden&&(active()||finishing))finish(true,'hidden');});
 window.addEventListener('pagehide',()=>{if(active()||finishing)finish(true,'pagehide');clearClip();});
 ui();text(available?`${selectRecordingType().startsWith('video/mp4')?'MP4 preferred':'MP4 unsupported here · WebM available'} · high quality · 10s max · local download`:'Video recording is unavailable in this browser.');
 return {cancelActive(){if(active()||finishing)finish(true,'camera-close');},isRecording:()=>Boolean(active()),refresh:ui};
}
