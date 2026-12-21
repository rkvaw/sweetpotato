// SPDX-License-Identifier: Apache-2.0
// Optional on-device face bounding boxes, not recognition. No frames leave this module.
import {FaceDetector, FilesetResolver} from './vendor/mediapipe/vision_bundle.mjs';
const asset = p => new URL(p, import.meta.url).href;
const clamp = n => Math.max(0, Math.min(1,n));
let graph=null, canvas=null, last=-Infinity;
async function init() {
  if (!graph) {
    const files=await FilesetResolver.forVisionTasks(asset('./vendor/mediapipe/wasm'),true);
    files.crossOriginStorage=false;
    canvas=new OffscreenCanvas(1,1);
    graph=await FaceDetector.createFromOptions(files,{canvas,runningMode:'VIDEO',minDetectionConfidence:.58,minSuppressionThreshold:.3,
      baseOptions:{delegate:'CPU',modelAssetPath:asset('./models/blaze_face_short_range.tflite')}});
  }
  self.postMessage({type:'ready'});
}
let queue=Promise.resolve();
self.addEventListener('message', ({data})=>{
  queue=queue.then(async()=>{
    const bitmap=data?.bitmap;
    try {
      if(data?.type==='init'){await init();return;}
      if(data?.type!=='frame'||!graph||!(bitmap instanceof ImageBitmap)||!Number.isFinite(data.time)||data.time<=last)throw Error('Invalid face frame.');
      last=data.time;
      const {width,height}=bitmap;
      const faces=graph.detectForVideo(bitmap,last).detections.slice(0,8).flatMap(d=>{
        const b=d.boundingBox,score=d.categories?.[0]?.score;
        if(!b||![b.originX,b.originY,b.width,b.height,score].every(Number.isFinite))return [];
        const x=clamp(b.originX/width),y=clamp(b.originY/height),w=clamp((b.originX+b.width)/width)-x,h=clamp((b.originY+b.height)/height)-y;
        return w>0&&h>0?[{x,y,w,h,score}]:[];
      });
      self.postMessage({type:'faces',time:data.time,faces});
    }finally{if(bitmap instanceof ImageBitmap)bitmap.close();}
  }).catch(()=>self.postMessage({type:'error'}));
});
