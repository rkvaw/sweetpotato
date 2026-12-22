// Mobile effect compositor. Process alpha only when the segmenter supplies a new
// mask; live video colour is drawn with Canvas2D, never read back into JavaScript.
const clamp=(v,a,b)=>Math.min(b,Math.max(a,v));
const random=seed=>{let n=seed>>>0;return ()=>((n=(Math.imul(n,1664525)+1013904223)>>>0)/4294967296);};

export function createStripCompositor(makeCanvas=()=>document.createElement('canvas')){
  let alpha=null,foreground=null,output=null,ac=null,fc=null,oc=null,lastMask=null,alphaData=null,meanY=.5,hasMask=false;
  const size=(canvas,w,h)=>{if(canvas.width!==w)canvas.width=w;if(canvas.height!==h)canvas.height=h;};
  function init(){
    alpha=makeCanvas();foreground=makeCanvas();output=makeCanvas();
    ac=alpha.getContext('2d');fc=foreground.getContext('2d');oc=output.getContext('2d');
    if(!ac||!fc||!oc)throw Error('Canvas2D compositor unavailable');
  }
  function upload(mask){
    const key=mask.pixels;
    if(lastMask===key)return hasMask;
    const {width:w,height:h,pixels}=mask;
    if(!Number.isInteger(w)||!Number.isInteger(h)||w<1||h<1||pixels?.length!==w*h||w*h>640*640)return false;
    size(alpha,w,h);
    if(alphaData?.width!==w||alphaData.height!==h)alphaData=ac.createImageData(w,h);
    let visible=0,sumY=0;
    for(let i=0;i<pixels.length;i++){
      const yes=pixels[i]>=160;
      alphaData.data[i*4+3]=yes?255:0;
      if(yes){visible++;sumY+=Math.floor(i/w)+.5;}
    }
    ac.putImageData(alphaData,0,0);lastMask=key;
    hasMask=Boolean(visible);meanY=visible?sumY/visible/h:.5;return hasMask;
  }
  function draw({image,sourceWidth,sourceHeight,box,mask,edge,strength,seed}){
    if(!mask||!box||!image||!strength)return null;
    if(!alpha)init();
    if(!upload(mask))return null;
    const sw=box.w*sourceWidth,sh=box.h*sourceHeight,k=Math.min(1,edge/Math.max(sw,sh));
    const w=Math.max(1,Math.round(sw*k)),h=Math.max(1,Math.round(sh*k));
    if(w<5||h<5)return null;
    size(foreground,w,h);size(output,w,h);
    const dx=mask.dx||0,dy=mask.dy||0;
    const mx=(box.x-dx)*alpha.width,my=(box.y-dy)*alpha.height,mw=box.w*alpha.width,mh=box.h*alpha.height;
    const clipMask=ctx=>{ctx.globalCompositeOperation='destination-in';ctx.imageSmoothingEnabled=false;ctx.drawImage(alpha,mx,my,mw,mh,0,0,w,h);ctx.globalCompositeOperation='source-over';};
    fc.clearRect(0,0,w,h);fc.drawImage(image,box.x*sourceWidth,box.y*sourceHeight,sw,sh,0,0,w,h);
    clipMask(fc); // Don't use any background pixels as the source for a shift.
    oc.clearRect(0,0,w,h);oc.save();
    oc.beginPath();oc.rect(2,2,w-4,h-4);oc.clip();
    const r=random(seed),n=4+Math.floor(strength*5),tints=['#a063f4','#428af8'];
    for(let i=0;i<n;i++){
      const bandH=Math.max(1,Math.round(h*(.012+r()*.025)));
      const y=clamp(Math.round(i===0?(meanY+dy-box.y)/box.h*h:(i-1+r())/(n-1)*h),2,h-bandH-2);
      const shift=Math.max(1,Math.round((.015+r()*.05)*w*strength))*(i%2?1:-1);
      const sliceX=i%3===0?Math.floor(w*r()*.32):0;
      const sliceW=i%3===0?Math.max(1,Math.floor((w-sliceX)*(.45+r()*.48))):w;
      oc.drawImage(foreground,sliceX,y,sliceW,bandH,sliceX+shift,y,sliceW,bandH);
      oc.globalCompositeOperation='source-atop';oc.globalAlpha=.33*strength;
      oc.fillStyle=tints[i%2];oc.fillRect(sliceX+shift,y,sliceW,bandH);
      oc.globalAlpha=1;oc.globalCompositeOperation='source-over';
    }
    oc.restore();clipMask(oc); // Keep every output pixel inside the measured foreground.
    return output;
  }
  function reset(){
    for(const c of [alpha,foreground,output])if(c)c.width=c.height=1;
    lastMask=null;alphaData=null;hasMask=false;
  }
  return {draw,reset};
}
