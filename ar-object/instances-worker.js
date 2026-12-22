import * as ort from './vendor/ort/ort.wasm.min.mjs';
import {decodeInstances} from './instance-decode.js?v=30';
const EDGE=320;
let session,ctx,tensor,buffer,initialising;
async function modelBytes(){
 const r=await fetch(new URL('./models/yolact-320-int8.onnx',import.meta.url));
 if(!r.ok)throw Error('Object model file missing; check deployment.');
 const model=new Uint8Array(await r.arrayBuffer());
 if(model.length!==8492961)throw Error('Unexpected object model file size.');
 return model;
}
async function init(){
 if(!initialising)initialising=(async()=>{
  ort.env.wasm.numThreads=1;ort.env.wasm.proxy=false;
  ort.env.wasm.wasmPaths=new URL('./vendor/ort/',import.meta.url).href;
  ctx=new OffscreenCanvas(EDGE,EDGE).getContext('2d',{willReadFrequently:true});
  if(!ctx)throw Error('2D worker canvas is unavailable.');
  session=await ort.InferenceSession.create(await modelBytes(),{executionProviders:['wasm'],graphOptimizationLevel:'all'});
  buffer=new Float32Array(3*EDGE*EDGE);tensor=new ort.Tensor('float32',buffer,[1,3,EDGE,EDGE]);
 })();
 await initialising;self.postMessage({type:'ready'});
}
async function run({token,bitmap,preferred}){
 const t=performance.now();
 try{
  if(!session||!bitmap.width||!bitmap.height)throw Error('Invalid model frame.');
  ctx.fillStyle='#777';ctx.fillRect(0,0,EDGE,EDGE);ctx.drawImage(bitmap,0,0,EDGE,EDGE);
  const rgba=ctx.getImageData(0,0,EDGE,EDGE).data,n=EDGE*EDGE;
  // The exported graph normalises the raw RGB (0–255) input itself.
  for(let i=0;i<n;i++){buffer[i]=rgba[i*4];buffer[i+n]=rgba[i*4+1];buffer[i+2*n]=rgba[i*4+2];}
  const tensors=await session.run({input:tensor});
  try{
   const items=decodeInstances(tensors,preferred);
   self.postMessage({type:'instances',token,items,ms:performance.now()-t},items.map(p=>p.mask.pixels));
  }finally{for(const v of Object.values(tensors))v.dispose();}
 }finally{bitmap.close();}
}
self.onmessage=({data})=>{
 const request=data.type==='init'?init():run(data);
 request.catch(error=>self.postMessage({type:'error',message:String(error?.message||error)}));
};
