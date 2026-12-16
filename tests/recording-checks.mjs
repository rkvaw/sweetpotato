import {stat,writeFile,readFile} from 'node:fs/promises';
import {resolve} from 'node:path';
// All clips in this suite contain simulated video only and are written to the test folder.
export async function runRecordingChecks(t){
 const {assert,send,evaluate:E,settle,delay,until,navigate,viewport,click,screenshot,report,origin,waitDownload,out}=t;
 const hook=await send('Page.addScriptToEvaluateOnNewDocument',{source:`
  window.__recordStreams=[];window.__videoBlobs=[];window.__mediaTracks=[];
  const capture=HTMLCanvasElement.prototype.captureStream;HTMLCanvasElement.prototype.captureStream=function(...args){const s=capture.apply(this,args);window.__recordStreams.push(s);return s;};
  const create=URL.createObjectURL.bind(URL);URL.createObjectURL=b=>{const url=create(b);if(b instanceof Blob&&b.type.startsWith('video/'))window.__videoBlobs.push({url,blob:b});return url;};
 const NativeRecorder=window.MediaRecorder;window.MediaRecorder=class extends NativeRecorder{constructor(...args){super(...args);window.__testRecorder=this;}};
  const gum=navigator.mediaDevices.getUserMedia.bind(navigator.mediaDevices);navigator.mediaDevices.getUserMedia=async c=>{const s=await gum(c);window.__mediaTracks.push(...s.getTracks());return s;};
 `});
 await send('Browser.setPermission',{permission:{name:'camera'},setting:'granted',origin},true);
 await viewport(1440,900);await navigate();const page=await E('location.href');
 await E('document.getElementById("ar-enable").scrollIntoView({behavior:"instant"})');await click('ar-enable');await until('document.getElementById("ar-view").dataset.mode==="live"');
 assert.equal(await E('document.getElementById("ar-record").disabled'),false);
 assert.equal(await E('document.getElementById("ar-download-video").disabled'),true);
 await click('ar-record');await until('document.getElementById("ar-record").getAttribute("aria-pressed")==="true"');
 await delay(1500);await screenshot('ar-recording.png');await click('ar-record');
 await until('!document.getElementById("ar-download-video").disabled');
 assert.equal(await E('document.getElementById("ar-record-status").dataset.stopReason'),'manual');
 assert.ok(await E('window.__videoBlobs.at(-1).blob.size>1000'));
 assert.ok(await E('window.__recordStreams.every(s=>s.getTracks().every(t=>t.kind==="video"&&t.readyState==="ended"))'));
 let completed=waitDownload();await click('ar-download-video');const manual=await completed;
 assert.ok(manual.suggestedFilename.endsWith('.mp4'));
 const fileBytes=await readFile(resolve(out,'downloads',manual.suggestedFilename));assert.ok(fileBytes.length>1000);assert.equal(fileBytes.toString('ascii',4,8),'ftyp');
 assert.ok(await E('document.getElementById("ar-record-status").dataset.mime.startsWith("video/mp4")'));
 assert.equal(await E('document.getElementById("ar-download-video").textContent'),'Download MP4');
 report('Manual Stop produces a video-only clip and Download saves an actual local file');
 // Validate video playback and actual duration through the browser-created Blob.
 const duration=async()=>E(`new Promise((resolve,reject)=>{const item=window.__videoBlobs.at(-1),v=document.createElement('video');v.muted=true;v.onloadedmetadata=()=>{if(Number.isFinite(v.duration)){resolve({duration:v.duration,type:item.blob.type,width:v.videoWidth,height:v.videoHeight});v.src='';}else{v.onseeked=()=>{resolve({duration:v.duration,type:item.blob.type,width:v.videoWidth,height:v.videoHeight});v.src='';};v.currentTime=1e6;}};v.onerror=()=>reject(Error('Recorded clip did not decode'));v.src=item.url;})`);
 const short=await duration();assert.ok(short.duration>0&&short.duration<=4,JSON.stringify(short));assert.equal(Math.max(short.width,short.height),1920);assert.ok(short.type.startsWith('video/mp4'));
 report('Genuine MP4 container decodes at the improved 1920-pixel long-edge resolution');
 await click('ar-record');await until('document.getElementById("ar-record").getAttribute("aria-pressed")==="true"');
 await until('!document.getElementById("ar-download-video").disabled');
 assert.equal(await E('document.getElementById("ar-record-status").dataset.stopReason'),'limit');
 const capped=await duration();assert.ok(capped.duration>8&&capped.duration<=10,JSON.stringify(capped));
 completed=waitDownload();await click('ar-download-video');const automatic=await completed;
 assert.ok((await stat(resolve(out,'downloads',automatic.suggestedFilename))).size>1000);
 report('Automatic cutoff records a decodable clip no longer than ten seconds and downloads it locally');
 await writeFile(resolve(out,'video-report.json'),JSON.stringify({manual:{file:manual.suggestedFilename,...short},automatic:{file:automatic.suggestedFilename,...capped}},null,2));
 await click('ar-discard-video');assert.equal(await E('document.getElementById("ar-download-video").disabled'),true);
 await click('ar-record');await delay(250);await click('ar-discard-video');
 await until('document.getElementById("ar-record-status").textContent.startsWith("Recording discarded")');
 assert.equal(await E('document.getElementById("ar-download-video").disabled'),true);
 assert.ok(await E('window.__recordStreams.every(s=>s.getTracks().every(t=>t.readyState==="ended"))'));
 report('Discard completed video and Cancel recording release recording tracks without saving or uploading');
 await click('ar-record');await delay(300);await E('window.__testRecorder.dispatchEvent(new Event("error"))');
 await until('document.getElementById("ar-record-status").textContent.startsWith("Recording failed")');
 assert.equal(await E('document.getElementById("ar-download-video").disabled'),true);
 assert.ok(await E('window.__recordStreams.every(s=>s.getTracks().every(t=>t.readyState==="ended"))'));
 report('Encoder errors discard the failed clip with a clear message and release recording resources');
 await click('ar-record');await delay(300);await click('ar-close');await settle();
 await until('document.getElementById("ar-record-status").textContent.startsWith("Recording discarded")');
 assert.equal(await E('document.getElementById("ar-camera").open'),false);
 assert.ok(await E('window.__mediaTracks.every(t=>t.readyState==="ended")&&window.__recordStreams.every(s=>s.getTracks().every(t=>t.readyState==="ended"))'));
 assert.equal(await E('location.href'),page);
 report('Closing the camera cancels unfinished recording and stops camera/recording tracks');
 await click('ar-enable');await until('document.getElementById("ar-view").dataset.mode==="live"');await click('ar-record');await delay(250);
 const other=await send('Target.createTarget',{url:'about:blank'},true);await send('Target.activateTarget',{targetId:other.targetId},true);
 await send('Page.setWebLifecycleState',{state:'frozen'});await send('Page.setWebLifecycleState',{state:'active'});await send('Page.bringToFront');await settle();
 await until('document.getElementById("ar-record-status").textContent.startsWith("Recording discarded")');
 assert.equal(await E('document.getElementById("ar-camera").open'),false);assert.equal(await E('document.getElementById("ar-download-video").disabled'),true);
 await send('Target.closeTarget',{targetId:other.targetId},true);
 report('Hiding the tab cancels recording and stops the camera without an automatic download');
 // Check all recorder buttons stay reachable on a narrow phone and in landscape.
 for(const [w,h] of [[320,720],[390,844],[844,390]]){
  await viewport(w,h);await E('document.getElementById("ar-enable").scrollIntoView({behavior:"instant"})');await click('ar-enable');await until('document.getElementById("ar-view").dataset.mode==="live"');
  assert.ok(await E('[...document.querySelectorAll("#ar-record,#ar-discard-video,#ar-download-video,#ar-close")].every(b=>{const r=b.getBoundingClientRect();return r.left>=0&&r.right<=innerWidth&&r.top>=0&&r.bottom<=innerHeight;})'));
  if(w===390){await click('ar-record');await delay(350);await screenshot('ar-recording-mobile.png');await click('ar-discard-video');await until('document.getElementById("ar-record-status").textContent.startsWith("Recording discarded")');}
  await click('ar-close');
 }
 report('Record, Cancel and Download controls fit phone portrait and landscape layouts');
 await send('Page.removeScriptToEvaluateOnNewDocument',{identifier:hook.identifier});
 // Unsupported recorder must not break the camera or existing filters.
 const unavailable=await send('Page.addScriptToEvaluateOnNewDocument',{source:'window.MediaRecorder=undefined;'});
 await navigate();await E('document.getElementById("ar-enable").scrollIntoView({behavior:"instant"})');await click('ar-enable');await until('document.getElementById("ar-view").dataset.mode==="live"');
 assert.equal(await E('document.getElementById("ar-record").disabled'),true);
 assert.ok(await E('document.getElementById("ar-record-status").textContent.includes("unavailable")'));
 assert.equal(await E('document.getElementById("ar-video").paused'),false);
 await click('ar-close');await send('Page.removeScriptToEvaluateOnNewDocument',{identifier:unavailable.identifier});
 report('Unsupported recording shows a clear message while camera effects continue to work');
}
