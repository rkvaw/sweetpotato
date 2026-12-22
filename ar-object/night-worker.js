import {FaceLandmarker,HandLandmarker,FilesetResolver} from './vendor/mediapipe/vision_bundle.mjs';
const asset=p=>new URL(p,import.meta.url).href;
const role=new URL(import.meta.url).searchParams.get('role');
let task,mode,queue=Promise.resolve(),last=-Infinity;
const groups=[FaceLandmarker.FACE_LANDMARKS_FACE_OVAL,FaceLandmarker.FACE_LANDMARKS_LEFT_EYE,FaceLandmarker.FACE_LANDMARKS_RIGHT_EYE,FaceLandmarker.FACE_LANDMARKS_LIPS,FaceLandmarker.FACE_LANDMARKS_LEFT_EYEBROW,FaceLandmarker.FACE_LANDMARKS_RIGHT_EYEBROW];
const indices=[...new Set(groups.flatMap(g=>g.flatMap(c=>[c.start,c.end])))];
const lines=groups.map(g=>g.map(({start,end})=>[indices.indexOf(start),indices.indexOf(end)]));
async function initialise(still){
 mode=still?'IMAGE':'VIDEO';
 const files=await FilesetResolver.forVisionTasks(asset('./vendor/mediapipe/wasm'),true);
 files.crossOriginStorage=false;
 const options=path=>({runningMode:mode,canvas:new OffscreenCanvas(1,1),baseOptions:{delegate:'CPU',modelAssetPath:asset(path)}});
 task=role==='face'?await FaceLandmarker.createFromOptions(files,{...options('./models/face_landmarker.task'),numFaces:1,minFaceDetectionConfidence:.55,minTrackingConfidence:.55,outputFaceBlendshapes:false,outputFacialTransformationMatrixes:false}):await HandLandmarker.createFromOptions(files,{...options('./models/hand_landmarker.task'),numHands:2,minHandDetectionConfidence:.56,minTrackingConfidence:.56});
 self.postMessage({type:'ready',lines:role==='face'?lines:[]});
}
const pts=g=>g.map(p=>[p.x,p.y]);
function run({bitmap,token,time}){
 try{
  if(!bitmap?.width||!task||!Number.isFinite(time)||time<=last)throw Error('Invalid landmark frame');
  last=time;
  const r=mode==='IMAGE'?task.detect(bitmap):task.detectForVideo(bitmap,time);
  const f=r.faceLandmarks?.[0];
  self.postMessage({type:'result',token,points:role==='face'?(f?pts(indices.map(i=>f[i])):[]):r.landmarks.map(pts)});
 }finally{bitmap?.close();}
}
self.onmessage=({data})=>{queue=queue.then(()=>data.type==='init'?initialise(data.still):run(data)).catch(()=>self.postMessage({type:'error'}));};
