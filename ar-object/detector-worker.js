// SPDX-License-Identifier: Apache-2.0
// Local MediaPipe detector. The bounded centre probe reuses the same graph and bitmap.
import { FilesetResolver, ObjectDetector } from './vendor/mediapipe/vision_bundle.mjs';

const asset = path => new URL(path, import.meta.url).href;
const clamp = n => Math.max(0, Math.min(1, n));
const MAX_RESULTS = 8, PROBE_INTERVAL_MS = 1150;
let detector = null, graphCanvas = null, crop = null;
let lastRequest = -Infinity, lastGraph = -Infinity, lastProbe = -Infinity;
let closing = false, queue = Promise.resolve();

async function initialise() {
  if (!detector) {
    if (typeof OffscreenCanvas !== 'function') throw new Error('Object detection requires OffscreenCanvas.');
    const files = await FilesetResolver.forVisionTasks(asset('./vendor/mediapipe/wasm'), true);
    files.crossOriginStorage = false;
    graphCanvas = new OffscreenCanvas(1, 1);
    try {
      detector = await ObjectDetector.createFromOptions(files, {
        baseOptions: {modelAssetPath: asset('./models/efficientdet_lite0_uint8.tflite'), delegate: 'CPU'},
        canvas: graphCanvas, runningMode: 'VIDEO', maxResults: MAX_RESULTS, scoreThreshold: .28,
      });
    } catch (error) {
      graphCanvas.width = graphCanvas.height = 0; graphCanvas = null;
      throw error;
    }
    lastRequest = lastGraph = lastProbe = -Infinity;
  }
  self.postMessage({type: 'ready'});
}

function detectionsAt(image, stamp, width, height, region) {
  // MediaPipe's VIDEO clock also advances during an optional second pass.
  lastGraph = Math.max(stamp, lastGraph + .01);
  const result = detector.detectForVideo(image, lastGraph);
  return result.detections.slice(0, MAX_RESULTS).map(detection => {
    const category = detection.categories.reduce((best, current) => !best || current.score > best.score ? current : best, null);
    const box = detection.boundingBox, label = category?.categoryName || category?.displayName;
    if (!label || !Number.isFinite(category.score) || !box ||
        ![box.originX, box.originY, box.width, box.height].every(Number.isFinite) || box.width <= 0 || box.height <= 0) return null;
    if (region && (label === 'person' || category.score < (label === 'toothbrush' ? .63 : .42) || box.originX <= 1 || box.originY <= 1 ||
        box.originX + box.width >= region.w - 1 || box.originY + box.height >= region.h - 1)) return null;
    const left = box.originX + (region?.x || 0), top = box.originY + (region?.y || 0);
    const x = clamp(left / width), y = clamp(top / height);
    const w = Math.max(0, clamp((left + box.width) / width) - x), h = Math.max(0, clamp((top + box.height) / height) - y);
    return w > .005 && h > .005 ? {label, score: category.score, box: {x,y,w,h}} : null;
  }).filter(Boolean);
}
function overlap(a, b) {
  const intersection = Math.max(0, Math.min(a.x+a.w,b.x+b.w)-Math.max(a.x,b.x)) * Math.max(0, Math.min(a.y+a.h,b.y+b.h)-Math.max(a.y,b.y));
  return intersection / (a.w*a.h+b.w*b.h-intersection || 1);
}
function detect({bitmap, timestamp, generation, allowProbe = true}) {
  try {
    if (!detector) throw new Error('Send init and wait for ready before detect.');
    if (!(bitmap instanceof ImageBitmap) || bitmap.width <= 0 || bitmap.height <= 0) throw new Error('Expected a live ImageBitmap.');
    if (!Number.isFinite(timestamp) || timestamp < 0 || timestamp <= lastRequest) throw new Error('Timestamps must strictly increase.');
    if (!Number.isFinite(generation)) throw new Error('Invalid source generation.');
    lastRequest = timestamp;
    const {width, height} = bitmap, start = performance.now();
    const detections = detectionsAt(bitmap, timestamp, width, height);
    const clearObject = detections.some(p => p.label !== 'person' && p.score >= (p.label === 'toothbrush' ? .82 : .48) && p.box.w*p.box.h < .7);
    if (allowProbe && !clearObject && timestamp - lastProbe >= PROBE_INTERVAL_MS && Math.min(width, height) >= 96) {
      lastProbe = timestamp;
      try {
        const x = Math.floor(width * .16), y = Math.floor(height * .16);
        const w = width - x*2, h = height - y*2;
        crop ??= new OffscreenCanvas(w, h);
        if (crop.width !== w) crop.width = w;
        if (crop.height !== h) crop.height = h;
        const ctx = crop.getContext('2d');
        if (ctx) {
          ctx.clearRect(0,0,w,h); ctx.drawImage(bitmap,x,y,w,h,0,0,w,h);
          for (const p of detectionsAt(crop, timestamp, width, height, {x,y,w,h})) {
            if (!detections.some(q => q.label === p.label && overlap(p.box,q.box) > .45)) detections.push(p);
          }
        }
      } catch { // A failed optional probe must not discard the full-frame detections.
      }
    }
    detections.sort((a,b) => b.score-a.score);
    self.postMessage({type: 'detections', generation, detections: detections.slice(0, MAX_RESULTS), ms: performance.now() - start});
  } finally { if (bitmap instanceof ImageBitmap) bitmap.close(); }
}
function dispose() {
  try { detector?.close(); }
  finally {
    detector = null;
    if (graphCanvas) graphCanvas.width = graphCanvas.height = 0;
    if (crop) crop.width = crop.height = 0;
    graphCanvas = crop = null;
    self.close();
  }
}
self.addEventListener('message', ({ data }) => {
  if (closing) { if (data?.bitmap instanceof ImageBitmap) data.bitmap.close(); return; }
  if (data?.type === 'close') closing = true;
  queue = queue.then(async () => {
    switch (data?.type) {
      case 'init': await initialise(); break;
      case 'detect': detect(data); break;
      case 'close': dispose(); break;
      default:
        if (data?.bitmap instanceof ImageBitmap) data.bitmap.close();
        throw new Error('Unknown detector message type.');
    }
  }).catch(error => self.postMessage({type: 'error', message: error instanceof Error ? error.message : String(error)}));
});
