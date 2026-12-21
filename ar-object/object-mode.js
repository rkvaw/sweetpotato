// Local Object Glitch controller. Workers only receive downscaled ImageBitmaps;
// camera permission, source swapping and exports are owned by the portfolio dialog.
import {inside, iou} from './overlay.js?v=5';
import {ConfirmedObjects,TRACK_TTL_MS} from './confirmed-objects.js?v=25';
import {MainTarget, createObjectGlitch, validObjectMask} from './glitch.js?v=28';
import {DESKTOP_PREVIEW} from './preview-budget.js?v=28';
import {createFrameSampler} from './frame-sampler.js?v=28';

const MODEL_TIMEOUT_MS = 30000;
const FIRST_MASK_POINTS = [null,{x:.5,y:.63},{x:.62,y:.45}];
const objectArea = p => p.box.w * p.box.h;
const clamp = (value, min, max) => Math.max(min, Math.min(max, value));

export function createObjectMode({panel, frame, reduced, invalidate, getProfile=()=>DESKTOP_PREVIEW}) {
  const $ = id => panel.querySelector(`#ar-object-${id}`);
  const select = $('target'), enabled = $('glitch'), strength = $('strength'), coords = $('coords'), tapMode=$('tap-only');
  const tracker = new ConfirmedObjects(), selection = new MainTarget(), glitch = createObjectGlitch(), sampler = createFrameSampler();
  let input = null, still = false, paused = false, generation = 0, selectionVersion = 0, tapTarget=null, tapSerial=0;
  let detector = null, segmenter = null, busy = null, objectMask = null, relativePoint = null;
  let detectionDone = false, lastDetection = -Infinity, lastMask = -Infinity, lastFrame = -1;
  let maskAttempted = false, maskRejected = false, maskAttempts = 0, firstMaskReady = false, detectBurst = 0;
  let lastUI = -Infinity, optionsKey = '', paintFailed = false, lastJob = '', latency = {detect:0,mask:0}, captureMisses={detect:0,mask:0};

  const dimensions = () => still ? [input?.naturalWidth, input?.naturalHeight] : [input?.videoWidth, input?.videoHeight];
  const wantsGlitch = () => enabled.checked && Number(strength.value) > 0 && !reduced.matches;
  const objectsAt = now => tapMode.checked ? [] : tracker.visible(still ? lastDetection : now);
  const targetAt = now => tapMode.checked ? tapTarget : selection.choose(objectsAt(now), still ? lastDetection : now);
  const cameraStats = () => ({detector:tapMode.checked?'off (tap-only)':detector?.state||'idle', mask:segmenter?.state||'idle',
    detectMs:Math.round(latency.detect),maskMs:Math.round(latency.mask),sampling:captureMisses.detect+captureMisses.mask});
  const setText = (el, text) => { if (el.textContent !== text) el.textContent = text; };

  function currentMask(target, now) {
    return validObjectMask(objectMask, target, now, still);
  }
  function refresh(now = performance.now(), force = false) {
    if (!force && now - lastUI < 150) return;
    lastUI = now;
    const objects = objectsAt(now), target = targetAt(now), mask = currentMask(target, now);
    const options = objects.map(p => [String(p.id), `${p.label} · #${p.id}`]);
    if (selection.manual && !objects.some(p => p.id === selection.id)) options.push([String(selection.id), 'Selected object lost']);
    const key = JSON.stringify(options);
    if (key !== optionsKey) {
      select.replaceChildren(new Option('Auto · prefer objects', 'auto'), ...options.map(([id, text]) => new Option(text, id)));
      optionsKey = key;
    }
    const chosen = selection.manual ? String(selection.id) : 'auto';
    if (select.value !== chosen) select.value = chosen;
    select.disabled = !input || !options.length;
    $('auto').disabled=tapMode.checked;
    frame.dataset.objectDetector = tapMode.checked?'tap-only':detector?.state || 'idle';
    frame.dataset.objectCount = String(objects.length);
    frame.dataset.objectTarget = target ? String(target.id) : '';
    frame.dataset.objectMask = String(Boolean(mask));
    const [w, h] = dimensions();
    const box = target?.box;
    const objectText=target&&(tapMode.checked?'Tap mask':`${target.label} · ${Math.round(target.score * 100)}% · #${target.id}`);
    setText($('readout'), target ? `${objectText}${coords.checked ? ` · ${Math.round(box.x * w)}, ${Math.round(box.y * h)} px` : ''}` : '');
    let text;
    if (paused) text = 'Effects paused.';
    else if (!input) text = 'Enable the camera or choose a sample or image.';
    else if (tapMode.checked&&segmenter?.state==='failed') text = 'Object mask unavailable in this browser.';
    else if (tapMode.checked&&!target) text = 'Tap inside an object. Keep it near the tap.';
    else if (!tapMode.checked&&detector?.state === 'failed') text = 'Object detector unavailable. Try Tap-only under Object controls.';
    else if (!tapMode.checked&&(detector?.state !== 'ready' || !detectionDone)) text = 'Loading local object detection…';
    else if (!target) text = selection.manual ? 'Selected object lost. Choose Auto target to continue.' : '';
    else if (objectArea(target) >= .7) text = 'Target fills the view. Move back to use the effect.';
    else if (reduced.matches) text = 'Object detected · glitch off for reduced motion.';
    else if (!wantsGlitch()) text = 'Object detected · glitch off.';
    else if (paintFailed || segmenter?.state === 'failed') text = 'Object mask unavailable. No rectangle fallback.';
    else if (mask) text = 'Object mask active.';
    else if (maskRejected) text = 'No reliable mask. Tap inside the object to refine it.';
    else text = 'Estimating object mask…';
    setText($('status'), text);
  }

  function invalidateMask() {
    selectionVersion++;
    objectMask = null; maskAttempted = false; maskRejected = false; maskAttempts = 0; firstMaskReady = false;
    lastMask = -Infinity; paintFailed = false; glitch.reset();
  }
  function release(worker) {
    if (!worker) return;
    clearTimeout(worker.timer);
    worker.instance?.terminate();
  }
  function stop({effectsPaused = false} = {}) {
    generation++;
    input = null; still = false; paused = effectsPaused;
    release(detector); release(segmenter); clearTimeout(busy?.timer);sampler.clear();
    detector = segmenter = null; busy = null;
    frame.dataset.objectGlitch = 'false';
    tracker.clear(); selection.clear(); relativePoint = null; tapTarget=null;
    invalidateMask(); detectionDone = false; detectBurst = 0; lastJob = ''; latency = {detect:0,mask:0};captureMisses={detect:0,mask:0};
    lastDetection = lastFrame = -Infinity;
    refresh(performance.now(), true);
  }
  function fail(worker) {
    if (worker !== detector && worker !== segmenter) return;
    release(worker); worker.state = 'failed';
    if (busy?.worker === worker) { clearTimeout(busy.timer); busy = null; }
    if (worker === segmenter) invalidateMask();
    refresh(performance.now(), true); invalidate();
  }
  function reply(worker, data) {
    if (worker !== detector && worker !== segmenter) return;
    let reveal = false;
    if (data.type === 'ready') {
      clearTimeout(worker.timer); worker.state = 'ready';
      if(worker===detector&&!getProfile().parallelWarmup&&wantsGlitch()&&!segmenter)workerFor('mask');
    } else if (worker.state === 'loading' || data.type === 'error' && data.code !== 'NO_VALID_MASK') {
      fail(worker); return;
    } else {
      const job = busy;
      if (!job || job.worker !== worker || data.generation !== generation) return;
      clearTimeout(job.timer); busy = null;
      const now = performance.now(), elapsed = now-job.time;
      latency[job.kind] = latency[job.kind] ? latency[job.kind]*.65+elapsed*.35 : elapsed;
      if (data.type === 'detections' && job.kind === 'detect') {
        if (still || elapsed < TRACK_TTL_MS) {
          const previous = selection.id;
          tracker.update(data.detections, job.time, {still});
          detectionDone = true;
          if (targetAt(now)?.id !== previous) { relativePoint = selection.manual ? relativePoint : null; invalidateMask(); }
        }
      } else if (job.kind === 'mask' && job.version === selectionVersion) {
        const target = targetAt(now), pixels = data.pixels instanceof ArrayBuffer ? new Uint8Array(data.pixels) : null;
        const same = target?.id === job.id && iou(job.box, target.box) > .78 && (still || now - job.time < 850);
        if (data.type === 'mask' && data.targetId === job.id && same && pixels?.length === data.width * data.height && data.coverage > .001 && data.coverage < .9) {
          objectMask = {targetId: job.id, width: data.width, height: data.height, pixels, box: job.box, time: job.time};
          reveal = !firstMaskReady;
          firstMaskReady = true;
          maskRejected = false;
        } else if (data.type === 'error' || same) {
          // Keep only a still-fresh mask for this same target through a missed refresh.
          // A lost/moved target or expired mask is immediately ineligible to draw.
          if (!currentMask(target, now)) { objectMask = null; maskRejected = true; }
        }
      }
    }
    refresh(performance.now(), true); invalidate(reveal);
  }
  function workerFor(kind) {
    const worker = {state: 'loading', instance: null, timer: 0};
    if (kind === 'detect') detector = worker; else segmenter = worker;
    try {
      const url = kind === 'detect' ? new URL('./detector-worker.js?v=27', import.meta.url) : new URL('./mask-worker.js?v=5', import.meta.url);
      worker.instance = new Worker(url, {type: 'module'});
      worker.instance.onmessage = ({data}) => reply(worker, data);
      worker.instance.onerror = event => { event.preventDefault(); fail(worker); };
      worker.instance.onmessageerror = () => fail(worker);
      worker.timer = setTimeout(() => fail(worker), MODEL_TIMEOUT_MS);
      worker.instance.postMessage({type: 'init'});
    } catch { fail(worker); }
    return worker;
  }
  function prime() {
    if(document.hidden)return;
    if(tapMode.checked){if(!segmenter&&wantsGlitch())workerFor('mask');return;}
    if(detector)return;
    workerFor('detect');
    // A phone warms the mask graph as soon as detection is ready, avoiding two
    // simultaneous initialisations. Priming needs no camera or picture frames.
    if(getProfile().parallelWarmup&&wantsGlitch()&&detector.state!=='failed')workerFor('mask');
  }
  function start(image, isStill = false) {
    if (input === image && still === isStill) return;
    // A browser may throttle the worker behind a long permission prompt.
    // Retry a failed speculative initialisation once when the source opens.
    if(input||detector?.state==='failed')stop();
    if(segmenter?.state==='failed'){release(segmenter);segmenter=null;}
    input = image; still = isStill; paused = false;
    prime();
    if(detector?.state==='ready'&&wantsGlitch()&&!segmenter)workerFor('mask');
    refresh(performance.now(), true);
  }
  async function capture(job, image, w, h) {
    let bitmap,submitting=false;
    try {
      bitmap = await sampler.sample(image,w,h,job.edge);
      if (busy !== job || generation !== job.generation) return;
      captureMisses[job.kind]=0;
      if (job.kind === 'mask' && (job.version !== selectionVersion || !wantsGlitch())) { busy = null; return; }
      submitting=true;job.timer = setTimeout(() => fail(job.worker), 10000);
      const request = job.kind === 'detect' ? {type: 'detect', timestamp: job.time, allowProbe:job.allowProbe} : {type: 'segment', targetId: job.id, box: job.box, point: job.point};
      job.worker.instance.postMessage({...request, bitmap, generation: job.generation}, [bitmap]);
      bitmap = null;
    } catch {
      if(busy===job){
        if(submitting||++captureMisses[job.kind]>=3)fail(job.worker);
        else{busy=null;if(still&&job.kind==='mask')maskAttempted=false;}
      }
    } finally { bitmap?.close(); }
  }
  function tick(now) {
    if (!input || document.hidden) return;
    refresh(now);
    if (busy || (!tapMode.checked&&detector?.state!=='ready') || !still && (input.readyState < 2 || input.currentTime === lastFrame)) return;
    const [w, h] = dimensions(); if (!w || !h) return;
    const target = targetAt(now);
    const maskable = target && objectArea(target) < .7 && wantsGlitch() && !paintFailed;
    if (maskable && !segmenter) workerFor('mask');
    const p=getProfile(), phoneLive=p.name!=='desktop'&&!still, light=p.name==='phone-light';
    const acquiring=phoneLive&&!target&&!selection.manual&&detectBurst<3;
    const firstPhoneMask=phoneLive&&!firstMaskReady;
    const quickRetry=firstPhoneMask&&maskRejected&&!relativePoint&&maskAttempts<FIRST_MASK_POINTS.length;
    // Short, bounded acquisition burst. Keep the user's normal adaptive budget
    // once a target exists, and never queue multiple jobs on a slow phone.
    const detectEvery = acquiring ? Math.max(light?165:120,Math.min(375,latency.detect*1.25)) : Math.max(p.detectMs, Math.min(375, latency.detect * 1.7));
    const maskEvery = quickRetry ? Math.max(light?185:130,Math.min(520,latency.mask*1.25)) : Math.max(p.maskMs, Math.min(520, latency.mask * 1.65));
    const detectDue = !tapMode.checked&&(still ? !detectionDone : now - lastDetection >= detectEvery);
    const maskDue = maskable && segmenter?.state === 'ready' && (still ? !maskAttempted : now - lastMask >= maskEvery);
    if (!detectDue && !maskDue) return;
    const kind = maskDue && (!detectDue || !Number.isFinite(lastMask) || quickRetry || lastJob === 'detect') ? 'mask' : 'detect';
    const job = {kind, worker: kind === 'detect' ? detector : segmenter, time: now, generation, timer: 0,
      edge: still ? 640 : kind === 'detect' ? p.detectEdge : firstPhoneMask ? Math.min(320,p.maskEdge) : p.maskEdge};
    if (kind === 'mask') {
      const box = {...(target.observed || target.box)};
      const prompt = relativePoint || (firstPhoneMask ? FIRST_MASK_POINTS[maskAttempts] : null);
      const point = prompt && {x: clamp(box.x + prompt.x * box.w, 0, .999999), y: clamp(box.y + prompt.y * box.h, 0, .999999)};
      Object.assign(job, {id: target.id, box, point: point || undefined, version: selectionVersion});
      maskAttempts++;maskAttempted = true; lastMask = now;
    } else {
      job.allowProbe = !phoneLive || detectBurst!==0;
      detectBurst++;lastDetection = now;
    }
    if (!still) lastFrame = input.currentTime;
    lastJob = kind; busy = job;
    capture(job, input, w, h);
  }
  function draw(ctx, now, {rect, width, height, mirrored, amount}) {
    const [w, h] = dimensions();
    if (!w || !h) return;
    const target = targetAt(now), mask = currentMask(target, now), p=getProfile();
    let crop = null;
    try {
      if (!paintFailed) crop = glitch.draw(ctx, {image: input, sourceWidth: w, sourceHeight: h, target,
        mask: objectAreaSafe(target) < .7 ? mask : null, rect: {x: rect.x, y: rect.y, w: rect.sw, h: rect.sh},
        mirrored, width, height, strength: amount * Number(strength.value) / 100, time: now,
        enabled: wantsGlitch(), reduced: reduced.matches, edge:p.glitchEdge, refreshMs:p.glitchMs,
        fast:!still&&p.name!=='desktop'});
    } catch { paintFailed = true; }
    frame.dataset.objectGlitch = String(Boolean(crop));
    if (!target) return;
    const box = target.box, text = tapMode.checked?'Tap mask':`${target.label} · ${Math.round(target.score * 100)}%`;
    const label = coords.checked ? `${text} · ${Math.round(box.x * w)}, ${Math.round(box.y * h)} px` : text;
    const left = rect.x + (mirrored ? 1 - box.x - box.w : box.x) * rect.sw;
    const top = rect.y + box.y * rect.sh;
    ctx.save(); ctx.font = '11px ui-monospace, monospace';
    const minX = Math.max(8, rect.x + 5), maxX = Math.min(width - 8, rect.x + rect.sw - 5);
    const x = clamp(left + 4, minX, Math.max(minX, maxX - ctx.measureText(label).width));
    const minY = Math.max(18, rect.y + 14), maxY = Math.min(height - 12, rect.y + rect.sh - 6);
    const y = clamp(top - 7, minY, Math.max(minY, maxY));
    ctx.globalAlpha = Math.min(1, amount * 1.3);
    ctx.strokeStyle = '#081721'; ctx.lineWidth = 2.5; ctx.lineJoin = 'round';
    ctx.fillStyle = '#e5f4ed'; ctx.strokeText(label, x, y); ctx.fillText(label, x, y); ctx.restore();
  }
  function objectAreaSafe(target) { return target ? objectArea(target) : 0; }
  function updateSelection() { invalidateMask(); refresh(performance.now(), true); invalidate(); }
  function pick(x, y) {
    if (!input || x < 0 || y < 0 || x >= 1 || y >= 1) return;
    if(tapMode.checked){
      // The rectangle here is only the segmenter's search region. It is never drawn.
      const w=.46,h=.50,box={x:clamp(x-w/2,0,1-w),y:clamp(y-h/2,0,1-h),w,h};
      tapTarget={id:1000000+(++tapSerial),label:'Tap mask',box};
      relativePoint={x:(x-box.x)/w,y:(y-box.y)/h};
      updateSelection();return;
    }
    const now = performance.now(), objects = objectsAt(now).map(p => ({...p, box: p.observed || p.box}));
    if (!selection.select([x, y], objects, still ? lastDetection : now)) return;
    const box = objects.find(p => p.id === selection.id)?.box;
    if (box && inside([x, y], box)) relativePoint = {x: (x - box.x) / box.w, y: (y - box.y) / box.h};
    updateSelection();
  }
  function auto() { selection.clear(); relativePoint = null;tapTarget=null;updateSelection(); }
  tapMode.addEventListener('change',()=>{
    const source=input,wasStill=still;
    if(!source){refresh(performance.now(),true);return;}
    stop();start(source,wasStill);invalidate(true);
  });
  select.addEventListener('change', () => {
    if (select.value === 'auto') { auto(); return; }
    const target = objectsAt(performance.now()).find(p => p.id === Number(select.value));
    if (!target) return;
    selection.manual = true; selection.id = target.id; relativePoint = null; updateSelection();
  });
  $('auto').addEventListener('click', auto);
  enabled.addEventListener('change', updateSelection);
  strength.addEventListener('input', () => {
    setText($('level'), `${strength.value}%`);
    // A zero-strength slider can cancel a mask while its bitmap is in flight.
    // Reset that attempt so still-image masking can resume when strength rises.
    if (!Number(strength.value) || !objectMask) updateSelection();
    else { refresh(performance.now(), true); invalidate(); }
  });
  coords.addEventListener('change', () => { refresh(performance.now(), true); invalidate(); });
  reduced.addEventListener('change', updateSelection);
  return {prime, start, stop, tick, draw, pick, cameraStats};
}
