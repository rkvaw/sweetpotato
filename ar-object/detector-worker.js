// SPDX-License-Identifier: Apache-2.0
// Local-only MediaPipe adapter. See NOTICE-detector.md for protocol and provenance.
import { FilesetResolver, ObjectDetector } from './vendor/mediapipe/vision_bundle.mjs';

let detector = null;
let canvas = null;
let lastTimestamp = -Infinity;
let closing = false;
let queue = Promise.resolve();

const asset = (path) => new URL(path, import.meta.url).href;
const clamp = (n) => Math.max(0, Math.min(1, n));
const messageOf = (error) => error instanceof Error ? error.message : String(error);

async function initialise() {
  if (detector) {
    self.postMessage({ type: 'ready' });
    return;
  }
  if (typeof OffscreenCanvas !== 'function') {
    throw new Error('Object detection in this worker requires OffscreenCanvas.');
  }
  const files = await FilesetResolver.forVisionTasks(asset('./vendor/mediapipe/wasm'), true);
  files.crossOriginStorage = false;
  canvas = new OffscreenCanvas(1, 1);
  try {
    detector = await ObjectDetector.createFromOptions(files, {
      baseOptions: {
        modelAssetPath: asset('./models/efficientdet_lite0_uint8.tflite'),
        delegate: 'CPU',
      },
      canvas,
      runningMode: 'VIDEO',
      maxResults: 6,
      scoreThreshold: 0.35,
    });
  } catch (error) {
    canvas.width = canvas.height = 0;
    canvas = null;
    throw error;
  }
  lastTimestamp = -Infinity;
  self.postMessage({ type: 'ready' });
}

function detect({ bitmap, timestamp, generation }) {
  try {
    if (!detector) throw new Error('Send init and wait for ready before detect.');
    if (!(bitmap instanceof ImageBitmap) || bitmap.width <= 0 || bitmap.height <= 0) {
      throw new Error('detect requires a live, non-empty ImageBitmap.');
    }
    if (!Number.isFinite(timestamp) || timestamp < 0 || timestamp <= lastTimestamp) {
      throw new Error('timestamp must be finite, non-negative and strictly increasing in milliseconds.');
    }
    if (!Number.isFinite(generation)) throw new Error('generation must be a finite number.');
    const width = bitmap.width;
    const height = bitmap.height;
    // Mark even a failed invocation consumed: MediaPipe may already have advanced its graph clock.
    lastTimestamp = timestamp;
    const start = performance.now();
    const result = detector.detectForVideo(bitmap, timestamp);
    const ms = performance.now() - start;
    const detections = result.detections.slice(0, 6).map((detection) => {
      const category = detection.categories.reduce((best, current) =>
        !best || current.score > best.score ? current : best, null);
      const box = detection.boundingBox;
      const label = category?.categoryName || category?.displayName;
      if (!label || !Number.isFinite(category.score) || !box ||
          ![box.originX, box.originY, box.width, box.height].every(Number.isFinite) ||
          box.width < 0 || box.height < 0) {
        throw new Error('MediaPipe returned a detection without valid model label, score or box.');
      }
      const x = clamp(box.originX / width);
      const y = clamp(box.originY / height);
      const right = clamp((box.originX + box.width) / width);
      const bottom = clamp((box.originY + box.height) / height);
      return {
        label,
        score: category.score,
        box: { x, y, w: Math.max(0, right - x), h: Math.max(0, bottom - y) },
      };
    });
    self.postMessage({ type: 'detections', generation, detections, ms });
  } finally {
    // Ownership transfers to the worker; release on success and on every error path.
    if (bitmap instanceof ImageBitmap) bitmap.close();
  }
}

function dispose() {
  try {
    detector?.close();
  } finally {
    detector = null;
    if (canvas) canvas.width = canvas.height = 0;
    canvas = null;
    self.close();
  }
}

self.addEventListener('message', ({ data }) => {
  if (closing) {
    if (data?.bitmap instanceof ImageBitmap) data.bitmap.close();
    return;
  }
  if (data?.type === 'close') closing = true;
  // Serialize asynchronous init, inference and close, including messages sent during init.
  queue = queue.then(async () => {
    switch (data?.type) {
      case 'init': await initialise(); break;
      case 'detect': detect(data); break;
      case 'close': dispose(); break;
      default:
        if (data?.bitmap instanceof ImageBitmap) data.bitmap.close();
        throw new Error('Unknown detector message type.');
    }
  }).catch((error) => self.postMessage({ type: 'error', message: messageOf(error) }));
});
