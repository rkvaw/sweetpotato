// Keep worker inputs bounded even in browsers that cannot snapshot a video element
// with resize options. Each controller owns one scratch canvas; frames stay local.
export function createFrameSampler({imageBitmap=(...args)=>globalThis.createImageBitmap(...args),
  makeCanvas=()=>document.createElement('canvas'), deadlineMs=1000}={}){
  let fallback=false,canvas=null,ctx=null,generation=0;
  function bounded(promise){
    return new Promise((resolve,reject)=>{
      let expired=false;
      const timer=setTimeout(()=>{expired=true;reject(Error('Frame conversion timed out.'));},deadlineMs);
      Promise.resolve(promise).then(bitmap=>{
        clearTimeout(timer);if(expired)bitmap?.close();else resolve(bitmap);
      },error=>{clearTimeout(timer);if(!expired)reject(error);});
    });
  }
  async function sample(source,w,h,maxEdge){
    const token=generation;
    const scale=Math.min(1,maxEdge/Math.max(w,h));
    const width=Math.max(2,Math.round(w*scale)),height=Math.max(2,Math.round(h*scale));
    if(!fallback){
      try{
        const bitmap=await bounded(imageBitmap(source,{resizeWidth:width,resizeHeight:height,resizeQuality:'medium'}));
        if(token!==generation){bitmap.close();throw Error('Frame sampling cancelled.');}
        if(!Number.isFinite(bitmap.width)||bitmap.width===width&&bitmap.height===height)return bitmap;
        bitmap.close();
        // Some implementations accept the options but leave the image unscaled.
        fallback=true;
      }catch(error){if(token!==generation)throw error;fallback=true;}
    }
    if(!canvas){canvas=makeCanvas();ctx=canvas.getContext('2d');}
    if(!ctx)throw Error('No 2D frame-sampling context.');
    if(canvas.width!==width)canvas.width=width;
    if(canvas.height!==height)canvas.height=height;
    ctx.clearRect(0,0,width,height);ctx.drawImage(source,0,0,width,height);
    const bitmap=await bounded(imageBitmap(canvas));
    if(token!==generation){bitmap.close();throw Error('Frame sampling cancelled.');}
    if(Number.isFinite(bitmap.width)&&(bitmap.width!==width||bitmap.height!==height)){
      bitmap.close();throw Error('Browser returned an unbounded image.');
    }
    return bitmap;
  }
  function clear(){generation++;if(canvas){canvas.width=canvas.height=1;}canvas=ctx=null;}
  return {sample,clear};
}
