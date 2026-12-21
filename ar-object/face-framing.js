// Center the current face geometrically; never compare identities or store images.
const clamp = (n, min, max) => Math.min(max, Math.max(min, n));
const centre = b => [b.x + b.w / 2, b.y + b.h / 2];
const area = b => b.w * b.h;

export function faceCrop(box, width, height, sourceWidth, sourceHeight, mirrored = false) {
  const [px, py] = centre(box);
  const x = (mirrored ? 1 - px : px) * sourceWidth, y = py * sourceHeight;
  const cover = Math.max(width / sourceWidth, height / sourceHeight);
  // A head-and-shoulders composition: face height around 48% of the viewport.
  const scale = clamp(height * .48 / (box.h * sourceHeight), cover, cover * 3.5);
  const sw = sourceWidth * scale, sh = sourceHeight * scale;
  return {x: clamp(width * .5 - x * scale, width - sw, 0),
    y: clamp(height * .465 - y * scale, height - sh, 0), sw, sh};
}

export function createFaceFraming() {
  let lock = null, seen = -Infinity, previous = null, last = 0, key = '';
  function observe(faces, time) {
    const candidates = faces.filter(p => p && [p.x,p.y,p.w,p.h,p.score].every(Number.isFinite) &&
      p.x >= 0 && p.y >= 0 && p.w > 0 && p.h > 0 && p.x+p.w <= 1.000001 && p.y+p.h <= 1.000001 && p.score >= .58 && area(p) >= .004);
    if (!candidates.length) return;
    let chosen;
    if (lock && time - seen < 850) {
      const [x,y] = centre(lock);
      chosen = candidates.map(b => {
        const [u,v] = centre(b), gap = Math.hypot(u-x,v-y);
        return {b,gap,cost:gap + .04*Math.abs(Math.log(area(b)/area(lock)))};
      }).filter(a => a.gap < Math.max(.17,Math.min(.27,lock.w*.85))).sort((a,b)=>a.cost-b.cost)[0]?.b;
      if (!chosen) return; // A new person elsewhere must not immediately steal the crop.
    } else {
      const rank = b => {const [x,y]=centre(b);return Math.sqrt(area(b))*b.score-.15*Math.hypot(x-.5,y-.46);};
      chosen = [...candidates].sort((a,b)=>rank(b)-rank(a))[0];
    }
    lock = chosen; seen = time;
  }
  function view(now, base, width, height, sourceWidth, sourceHeight, mirrored) {
    const nextKey = [width,height,sourceWidth,sourceHeight,mirrored].join('/');
    if (key !== nextKey) { previous = {...base}; last = now; key = nextKey; }
    const tracking = Boolean(lock && now-seen < 550);
    const goal = tracking ? faceCrop(lock,width,height,sourceWidth,sourceHeight,mirrored) : base;
    const dt = clamp(now-last,1,65), mix = 1-Math.exp(-dt/(tracking ? 155 : 255));
    last = now;
    for (const k of ['x','y','sw','sh']) previous[k] += (goal[k]-previous[k])*mix;
    previous.sh = previous.sw * sourceHeight / sourceWidth;
    if (!tracking && ['x','y','sw','sh'].every(k=>Math.abs(previous[k]-goal[k])<.35)) previous={...goal};
    return previous;
  }
  function reset() {lock=null;seen=-Infinity;previous=null;last=0;key='';}
  return {observe, view, reset};
}
