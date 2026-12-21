// Local preview policy: preserve camera playback, then budget optional analysis and paint.
const desktop = Object.freeze({name:'desktop',dpr:2,pixels:Infinity,paintMs:0,
  detectEdge:576,maskEdge:384,detectMs:220,maskMs:300,faceEdge:320,faceMs:125,glitchEdge:384,glitchMs:166,
  traceEdge:288,traceMs:75,traceLimit:34,parallelWarmup:true});
const phone = Object.freeze({name:'phone',dpr:1.25,pixels:1250000,paintMs:42,
  detectEdge:480,maskEdge:352,detectMs:265,maskMs:360,faceEdge:288,faceMs:155,glitchEdge:300,glitchMs:220,
  traceEdge:224,traceMs:110,traceLimit:24,parallelWarmup:false});
const light = Object.freeze({name:'phone-light',dpr:1,pixels:850000,paintMs:56,
  detectEdge:400,maskEdge:320,detectMs:340,maskMs:445,faceEdge:240,faceMs:190,glitchEdge:256,glitchMs:265,
  traceEdge:176,traceMs:150,traceLimit:18,parallelWarmup:false});
export const DESKTOP_PREVIEW = desktop;

export function isPhonePreview(env=globalThis){
  const nav=env.navigator||{},ua=nav.userAgent||'';
  if(nav.userAgentData?.mobile||/iPhone|iPod|Android.*Mobile/i.test(ua))return true;
  const short=Math.min(env.screen?.width||Infinity,env.screen?.height||Infinity);
  return short<=900&&Boolean(env.matchMedia?.('(pointer: coarse) and (hover: none)')?.matches);
}
export function cameraOptions(facing,switching,mobile){
  const options={facingMode:switching?{exact:facing}:{ideal:facing},
    width:{ideal:mobile?1280:1920},height:{ideal:mobile?720:1080},frameRate:{ideal:30,max:30}};
  if(!mobile)options.resizeMode={ideal:'none'};
  return options;
}
export function overlayScale(profile,dpr,width,height){
  return Math.min(dpr||1,profile.dpr,Math.sqrt(profile.pixels/Math.max(1,width*height)));
}
export function faceMatrix(base,rect,mirrored){
  const scale=+(rect.sw/base.sw).toFixed(6),tx=+(rect.x+(mirrored?rect.sw:0)).toFixed(2),ty=+rect.y.toFixed(2);
  return `matrix(${mirrored?'-':''}${scale}, 0, 0, ${scale}, ${tx}, ${ty})`;
}
export function createPreviewBudget(mobile){
  let profile=mobile?phone:desktop,previous=NaN,windowMs=0,frames=0,slow=0,fast=0;
  function reset(){profile=mobile?phone:desktop;previous=NaN;windowMs=frames=slow=fast=0;}
  function observe(now){
    if(!mobile||!Number.isFinite(now))return false;
    const delta=now-previous; previous=now;
    if(!Number.isFinite(delta)||delta<=0)return false;
    // Cap one interruption so a single stall cannot flip the quality tier.
    windowMs+=Math.min(160,delta);frames++;
    if(windowMs<700)return false;
    const mean=windowMs/frames;windowMs=frames=0;
    slow=mean>25?slow+1:0;fast=mean<20?fast+1:0;
    const next=profile===phone&&slow>=2?light:profile===light&&fast>=4?phone:profile;
    if(next===profile)return false;
    profile=next;slow=fast=0;return true;
  }
  return {mobile,profile:()=>profile,observe,reset};
}
