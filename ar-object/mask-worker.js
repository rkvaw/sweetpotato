// SPDX-License-Identifier: Apache-2.0
// Object-prompted MagicTouch v1, CPU only. See NOTICE-mask.md (no rectangle fallback).
import { InteractiveSegmenter } from './models/mask/mediapipe-0.10.21/vision_bundle.mjs';
import ModuleFactory from './models/mask/mediapipe-0.10.21/vision_wasm_module.mjs';

const MAX_SIDE = 512;
const MAX_PIXELS = 4 * 1024 * 1024;
const FOREGROUND = 160;
const asset = path => new URL(path, import.meta.url).href;
let segmenter = null;
let canvas = null;
let graphCanvas = null;
let context = null;
let closing = false;
let queue = Promise.resolve();

function fail(code, message) { const error = new Error(message); error.code = code; throw error; }
const isBitmap = bitmap => typeof ImageBitmap === 'function' && bitmap instanceof ImageBitmap;
function release(bitmap) { if (isBitmap(bitmap)) bitmap.close(); }

async function initialise() {
  if (!segmenter) {
    if (typeof OffscreenCanvas !== 'function') fail('UNSUPPORTED', 'OffscreenCanvas is required.');
    // 0.10.21's stock loader uses importScripts; preload its patched ES module factory
    // instead. No eval, global importScripts replacement, CDN, GPU, or vendor changes.
    self.ModuleFactory = ModuleFactory;
    graphCanvas = new OffscreenCanvas(1, 1);
    try {
      segmenter = await InteractiveSegmenter.createFromOptions({
        wasmBinaryPath: asset('./models/mask/mediapipe-0.10.21/vision_wasm_internal.wasm'),
      }, {
        baseOptions: { modelAssetPath: asset('./models/mask/magic_touch.tflite'), delegate: 'CPU' },
        canvas: graphCanvas, outputConfidenceMasks: true, outputCategoryMask: false,
      });
      // MediaPipe owns the graph's WebGL upload canvas even with CPU inference.
      // Use a separate 2D canvas for resizing/input statistics.
      canvas = new OffscreenCanvas(1, 1);
      context = canvas.getContext('2d', { willReadFrequently: true });
      if (!context) fail('UNSUPPORTED', 'A worker 2D context is required.');
    } catch (error) {
      segmenter?.close(); segmenter = null;
      if (canvas) canvas.width = canvas.height = 0;
      graphCanvas.width = graphCanvas.height = 0; canvas = graphCanvas = context = null;
      throw error;
    } finally { self.ModuleFactory = self.Module = undefined; }
  }
  self.postMessage({ type: 'ready' });
}

function validate({ bitmap, generation, targetId, box, point }) {
  if (!segmenter) fail('NOT_READY', 'Send init and wait for ready before segment.');
  if (!isBitmap(bitmap) || bitmap.width < 1 || bitmap.height < 1 || bitmap.width * bitmap.height > MAX_PIXELS)
    fail('INVALID_REQUEST', 'segment requires a live ImageBitmap of at most 4,194,304 pixels.');
  if (!Number.isSafeInteger(generation) || generation < 0)
    fail('INVALID_REQUEST', 'generation must be a non-negative safe integer.');
  if (!(typeof targetId === 'string' && targetId.length > 0 && targetId.length <= 256) &&
      !(typeof targetId === 'number' && Number.isSafeInteger(targetId)))
    fail('INVALID_REQUEST', 'targetId must be a non-empty string or safe integer.');
  if (!box || ![box.x, box.y, box.w, box.h].every(Number.isFinite) ||
      box.x < 0 || box.y < 0 || box.w <= 0 || box.h <= 0 ||
      box.x + box.w > 1.000001 || box.y + box.h > 1.000001)
    fail('INVALID_REQUEST', 'box must be positive and normalized to the full bitmap.');
  const prompt = point === undefined ? { x: box.x + box.w / 2, y: box.y + box.h / 2 } : point;
  if (!prompt || ![prompt.x, prompt.y].every(Number.isFinite) ||
      prompt.x < 0 || prompt.x >= 1 || prompt.y < 0 || prompt.y >= 1 ||
      prompt.x < box.x || prompt.x > box.x + box.w || prompt.y < box.y || prompt.y > box.y + box.h)
    fail('INVALID_REQUEST', 'point must lie inside the normalized target box and bitmap.');
  return prompt;
}

function prepare(bitmap) {
  const scale = Math.min(1, MAX_SIDE / Math.max(bitmap.width, bitmap.height));
  canvas.width = Math.max(1, Math.round(bitmap.width * scale));
  canvas.height = Math.max(1, Math.round(bitmap.height * scale));
  context.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  const rgba = context.getImageData(0, 0, canvas.width, canvas.height).data;
  let min = 255, max = 0, opaque = 0;
  for (let i = 0; i < rgba.length; i += 4) {
    if (rgba[i + 3] < 128) continue;
    ++opaque;
    const luma = (77 * rgba[i] + 150 * rgba[i + 1] + 29 * rgba[i + 2]) / 256;
    min = Math.min(min, luma); max = Math.max(max, luma);
  }
  if (opaque < canvas.width * canvas.height * 0.95 || max - min < 8)
    fail('NO_VALID_MASK', 'Blank, transparent or near-uniform input has no reliable object mask.');
}

function selectMask(mask, box, point) {
  const w = mask.width, h = mask.height;
  if (!Number.isInteger(w) || !Number.isInteger(h) || w < 1 || h < 1 || w * h > MAX_PIXELS)
    fail('NO_VALID_MASK', 'Model returned invalid mask dimensions.');
  const values = mask.getAsFloat32Array();
  if (values.length !== w * h) fail('NO_VALID_MASK', 'Invalid confidence-mask length.');
  const quantized = new Uint8Array(values.length);
  let all = 0;
  for (let i = 0; i < values.length; ++i) {
    if (!Number.isFinite(values[i]) || values[i] < -0.001 || values[i] > 1.001)
      fail('NO_VALID_MASK', 'Model returned invalid confidence values.');
    quantized[i] = Math.round(Math.max(0, Math.min(1, values[i])) * 255);
    if (quantized[i] >= FOREGROUND) ++all;
  }
  if (all < 16 || all / values.length > 0.85)
    fail('NO_VALID_MASK', 'Trivial empty or near-full-frame foreground.');
  const sx = Math.min(w - 1, Math.floor(point.x * w)), sy = Math.min(h - 1, Math.floor(point.y * h));
  const seed = sy * w + sx;
  if (quantized[seed] < FOREGROUND)
    fail('NO_VALID_MASK', 'The prompt is not confidently inside the foreground. Click the object interior.');
  // Only keep the threshold-connected component that contains the actual prompt.
  // This is a model silhouette, not a box-shaped prior or fabricated fallback.
  const seen = new Uint8Array(values.length), pending = new Int32Array(values.length);
  let count = 1, next = 0, inside = 0, minX = sx, maxX = sx, minY = sy, maxY = sy;
  pending[0] = seed; seen[seed] = 1;
  while (next < count) {
    const i = pending[next++], x = i % w, y = Math.floor(i / w);
    minX = Math.min(minX, x); maxX = Math.max(maxX, x); minY = Math.min(minY, y); maxY = Math.max(maxY, y);
    const nx = (x + 0.5) / w, ny = (y + 0.5) / h;
    if (nx >= box.x && nx <= box.x + box.w && ny >= box.y && ny <= box.y + box.h) ++inside;
    for (let dy = -1; dy <= 1; ++dy) for (let dx = -1; dx <= 1; ++dx) {
      const xx = x + dx, yy = y + dy;
      if (xx < 0 || xx >= w || yy < 0 || yy >= h) continue;
      const j = yy * w + xx;
      if (!seen[j] && quantized[j] >= FOREGROUND) { seen[j] = 1; pending[count++] = j; }
    }
  }
  const fill = count / ((maxX - minX + 1) * (maxY - minY + 1));
  const boxPixels = box.w * box.h * w * h;
  if (count < 16 || count / values.length < 0.0005 || count / values.length > 0.8 ||
      inside / count < 0.8 || inside / boxPixels < 0.08 || inside / boxPixels > 0.98 ||
      fill > 0.985 || all > count * 1.5)
    fail('NO_VALID_MASK', 'Foreground is trivial, rectangular, ambiguous or inconsistent with the target box.');
  for (let i = 0; i < quantized.length; ++i) if (!seen[i]) quantized[i] = 0;
  return { pixels: quantized, width: w, height: h };
}

function segment(data) {
  let result;
  try {
    const point = validate(data);
    const width = data.bitmap.width, height = data.bitmap.height, start = performance.now();
    prepare(data.bitmap);
    result = segmenter.segment(canvas, { keypoint: point });
    // MagicTouch v1's InteractiveSegmenter returns ONE foreground confidence mask.
    // Do not assume the two-channel raw TFLite logits are exposed as two masks.
    if (result.confidenceMasks?.length !== 1) fail('NO_VALID_MASK', 'Expected one MagicTouch foreground mask.');
    const selected = selectMask(result.confidenceMasks[0], data.box, point);
    const pixels = new Uint8Array(width * height);
    let count = 0;
    for (let y = 0; y < height; ++y) {
      const row = Math.min(selected.height - 1, Math.floor((y + 0.5) * selected.height / height)) * selected.width;
      for (let x = 0; x < width; ++x) {
        const v = selected.pixels[row + Math.min(selected.width - 1, Math.floor((x + 0.5) * selected.width / width))];
        pixels[y * width + x] = v;
        if (v >= FOREGROUND) ++count;
      }
    }
    self.postMessage({ type: 'mask', generation: data.generation, targetId: data.targetId,
      width, height, pixels: pixels.buffer, ms: performance.now() - start, coverage: count / pixels.length }, [pixels.buffer]);
  } finally { try { result?.close(); } finally { release(data.bitmap); } }
}

function dispose() {
  try { segmenter?.close(); }
  finally { segmenter = null; if (canvas) canvas.width = canvas.height = 0;
    if (graphCanvas) graphCanvas.width = graphCanvas.height = 0;
    canvas = graphCanvas = context = null; self.close(); }
}

self.addEventListener('message', ({ data }) => {
  if (closing) { release(data?.bitmap); return; }
  if (data?.type === 'close') closing = true;
  // Serialize init/inference/close; callers should keep only ONE frame in flight.
  queue = queue.then(async () => {
    switch (data?.type) {
      case 'init': try { await initialise(); } finally { release(data.bitmap); } break;
      case 'segment': segment(data); break;
      case 'close': try { dispose(); } finally { release(data.bitmap); } break;
      default: release(data?.bitmap); fail('INVALID_REQUEST', 'Unknown mask worker message type.');
    }
  }).catch(error => self.postMessage({ type: 'error', generation: data?.generation, targetId: data?.targetId,
    code: error?.code || 'INFERENCE_ERROR', message: error instanceof Error ? error.message : String(error) }));
});
