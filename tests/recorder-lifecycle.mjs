import assert from 'node:assert/strict';
import {createLocalRecorder,selectRecordingType,CAPTURE_WINDOW_MS} from '../ar-recorder.js';
const events=new Map(),timers=new Map(),raf=new Map(),revoked=[],stopped=[];let serial=0,time=0,latest;
class Button{constructor(){this.listeners={};this.disabled=false;this.hidden=false;}addEventListener(n,f){this.listeners[n]=f;}setAttribute(n,v){this[n]=v;}click(){this.listeners.click();}}
class FakeRecorder{static isTypeSupported(t){return t==='video/webm;codecs=vp8';}constructor(stream,options){this.stream=stream;this.mimeType=options.mimeType;this.listeners={};this.state='inactive';latest=this;}addEventListener(n,f){this.listeners[n]=f;}start(){this.state='recording';}stop(){this.state='inactive';this.listeners.dataavailable({data:new Blob(['mock video'],{type:this.mimeType})});this.listeners.stop();}}
class Canvas{constructor(){this.width=0;this.height=0;}captureStream(){const track={kind:'video',requestFrame(){},stop(){stopped.push(track);}};return {getVideoTracks:()=>[track],getTracks:()=>[track]};}}
globalThis.MediaRecorder=FakeRecorder;globalThis.HTMLCanvasElement=Canvas;
globalThis.document={hidden:false,addEventListener(n,f){events.set(n,f);},createElement(tag){if(tag==='canvas')return new Canvas();return {click(){},remove(){}};},body:{append(){}}};globalThis.window={addEventListener(n,f){events.set(n,f);}};
globalThis.requestAnimationFrame=f=>{const id=++serial;raf.set(id,f);return id;};globalThis.cancelAnimationFrame=id=>raf.delete(id);
globalThis.setTimeout=(f,ms)=>{const id=++serial;timers.set(id,{f,ms});return id;};globalThis.clearTimeout=id=>timers.delete(id);
globalThis.performance={now:()=>time};URL.createObjectURL=()=>`blob:test-${++serial}`;URL.revokeObjectURL=url=>revoked.push(url);
const record=new Button(),discard=new Button(),download=new Button(),status={dataset:{},textContent:''};let available=true,paints=0;
const api=createLocalRecorder({record,discard,download,status,canRecord:()=>available,paint(){paints++;},width:()=>1600,height:()=>900});
assert.equal(download.disabled,true);record.click();assert.equal(latest.state,'recording');assert.ok([...timers.values()].some(t=>t.ms===CAPTURE_WINDOW_MS));assert.equal(api.isRecording(),true);assert.equal(latest.stream.getVideoTracks()[0].kind,'video');
time=CAPTURE_WINDOW_MS;const callback=[...raf.values()][0];raf.clear();callback(time);assert.equal(download.disabled,false);assert.equal(status.dataset.stopReason,'limit');assert.equal(stopped.length,1);
discard.click();assert.equal(download.disabled,true);assert.equal(revoked.length,1);
record.click();discard.click();assert.equal(download.disabled,true);assert.ok(status.textContent.startsWith('Recording discarded'));assert.equal(api.isRecording(),false);
record.click();document.hidden=true;events.get('visibilitychange')();assert.equal(download.disabled,true);assert.equal(api.isRecording(),false);document.hidden=false;
record.click();latest.listeners.error();assert.ok(status.textContent.startsWith('Recording failed'));assert.equal(download.disabled,true);
record.click();api.cancelActive();assert.equal(download.disabled,true);assert.equal(latest.state,'inactive');
available=false;record.click();assert.ok(status.textContent.startsWith('Enable the camera'));assert.equal(timers.size,0);assert.equal(raf.size,0);
assert.ok(paints>=5);assert.equal(selectRecordingType(FakeRecorder),'video/webm;codecs=vp8');
console.log('PASS Recorder lifecycle: timed cap, video-only stream, local Blob, discard/revoke, cancel, tab hide, encoder error, close cleanup and camera readiness');
