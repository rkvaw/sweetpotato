'use strict';
// Measured 2-D image motion only: no recognition, depth, world coordinates or API.
// Displacements are per frame, in image coordinates (right/down positive).
const W = 112, H = 84, N = W * H;
const PATCH = 3, SEARCH = 8, MAX_ANCHORS = 40, MAX_CONTOURS = 34;
let old = null, tracks = [], serial = 0;
let contourHistory = [], contourSerial = 0, generation, frameSize = '';
const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
const median = values => {
  values.sort((a, b) => a - b);
  const i = values.length >> 1;
  return values.length ? (values[i] + values[(values.length - 1) >> 1]) / 2 : 0;
};
const gray = (a, i) => (a[i] * 54 + a[i + 1] * 183 + a[i + 2] * 19) >> 8;
const noGesture = () => ({dx: 0, dy: 0, cx: .5, cy: .5, energy: 0, trust: false});
function clearHistory(resetIds = false) {
  old = null; tracks = []; contourHistory = [];
  if (resetIds) { serial = 0; contourSerial = 0; }
}

// A small structure tensor rejects single edges (the aperture problem). Take a
// candidate in each cell before ranking, so one highly textured object cannot
// monopolise all the background motion samples.
function feature(a, x, y) {
  let xx = 0, yy = 0, xy = 0, gx = 0, gy = 0, strongest = 0;
  for (let v = -1; v <= 1; v++) for (let u = -1; u <= 1; u++) {
    const i = (y + v) * W + x + u;
    const dx = a[i + 1] - a[i - 1], dy = a[i + W] - a[i - W];
    xx += dx * dx; yy += dy * dy; xy += dx * dy;
    if (dx * dx + dy * dy > strongest) {
      strongest = dx * dx + dy * dy; gx = dx; gy = dy;
    }
  }
  const score = Math.sqrt(Math.max(0, (xx + yy - Math.hypot(xx - yy, 2 * xy)) / 18));
  return {x, y, score, angle: Math.atan2(gx, -gy)};
}
function corners(a) {
  const out = [];
  for (let by = 5; by < H - 5; by += 10) for (let bx = 5; bx < W - 5; bx += 10) {
    let best = null;
    for (let y = by; y < Math.min(by + 10, H - 5); y += 2)
      for (let x = bx; x < Math.min(bx + 10, W - 5); x += 2) {
        const p = feature(a, x, y);
        if (p.score >= 12 && (!best || p.score > best.score)) best = p;
      }
    if (best) out.push(best);
  }
  return out.sort((a, b) => b.score - a.score);
}
function patch(a, x, y) {
  if (x < PATCH || y < PATCH || x >= W - PATCH || y >= H - PATCH) return null;
  const values = [], size = (PATCH * 2 + 1) ** 2;
  let sum = 0, sq = 0;
  for (let v = -PATCH; v <= PATCH; v++) for (let u = -PATCH; u <= PATCH; u++) {
    const z = a[(y + v) * W + x + u];
    values.push(z); sum += z; sq += z * z;
  }
  const mean = sum / size, variance = sq / size - mean * mean;
  return variance >= 81 ? {values, mean, variance, size} : null;
}
// Zero-mean normalised SSD permits a modest exposure offset, but also validates
// contrast and mean intensity. A different/random patch is not a correspondence.
function patchError(p, b, x, y) {
  let sum = 0, sq = 0, cross = 0, k = 0;
  for (let v = -PATCH; v <= PATCH; v++) for (let u = -PATCH; u <= PATCH; u++) {
    const z = b[(y + v) * W + x + u];
    sum += z; sq += z * z; cross += p.values[k++] * z;
  }
  const mean = sum / p.size, variance = Math.max(0, sq / p.size - mean * mean);
  if (variance < 81 || variance < p.variance * .3 || variance > p.variance * 3.3 || Math.abs(mean - p.mean) > 45) return Infinity;
  return Math.max(0, (p.variance + variance - 2 * (cross / p.size - p.mean * mean)) / (p.variance + variance));
}
function locate(a, b, x, y) {
  const p = patch(a, x, y);
  if (!p) return null;
  const candidates = [];
  let best = null;
  for (let dy = -SEARCH; dy <= SEARCH; dy++) for (let dx = -SEARCH; dx <= SEARCH; dx++) {
    const nx = x + dx, ny = y + dy;
    if (nx < PATCH || ny < PATCH || nx >= W - PATCH || ny >= H - PATCH) continue;
    const error = patchError(p, b, nx, ny);
    const q = {x: nx, y: ny, dx, dy, error};
    candidates.push(q);
    if (!best || error < best.error || (error === best.error && dx * dx + dy * dy < best.dx * best.dx + best.dy * best.dy)) best = q;
  }
  if (!best || best.error > .24) return null;
  let second = Infinity;
  for (const q of candidates) {
    if (Math.hypot(q.x - best.x, q.y - best.y) > 2) second = Math.min(second, q.error);
  }
  // Reject repetitive patterns and indistinguishable alternatives, including
  // exact repeated patches. Never keep an ID merely because it is nearby.
  if (second <= best.error * 1.4 + .025) return null;
  return {...best, confidence: clamp(1 - best.error / .24, 0, 1)};
}
function correspondence(a, b, p) {
  const q = locate(a, b, p.x, p.y);
  if (!q) return null;
  const back = locate(b, a, q.x, q.y);
  if (!back || Math.hypot(back.x - p.x, back.y - p.y) > 1) return null;
  return {...q, px: p.x, py: p.y, confidence: Math.min(q.confidence, back.confidence)};
}
function cell(x, y) { return Math.floor(x / 16) + Math.floor(y / 14) * 7; }
function panFrom(flow) {
  // One vote per image cell, not per anchor. A translation must be supported
  // across the image; a compact moving foreground is not a camera estimate.
  const cells = new Map();
  for (const p of flow) {
    const k = cell(p.px, p.py), prior = cells.get(k);
    if (!prior || p.confidence > prior.confidence) cells.set(k, p);
  }
  const samples = [...cells.values()];
  let best = [];
  for (const p of samples) {
    const votes = samples.filter(q => Math.hypot(q.dx - p.dx, q.dy - p.dy) <= 1.25);
    if (votes.length > best.length) best = votes;
  }
  if (best.length < 6 || best.length < samples.length * .5) return {x: 0, y: 0, trust: false};
  const xs = best.map(p => p.px), ys = best.map(p => p.py);
  if (Math.max(...xs) - Math.min(...xs) < W * .45 || Math.max(...ys) - Math.min(...ys) < H * .45) return {x: 0, y: 0, trust: false};
  return {x: median(best.map(p => p.dx)), y: median(best.map(p => p.dy)), trust: true};
}
function localGesture(flow, travel) {
  if (!travel.trust) return noGesture();
  const cells = new Map();
  for (const p of flow) {
    const dx = p.dx - travel.x, dy = p.dy - travel.y, length = Math.hypot(dx, dy);
    if (length < 1.25 || p.confidence < .45) continue;
    const q = {...p, rx: dx, ry: dy, length}, k = cell(p.px, p.py);
    if (!cells.has(k) || cells.get(k).confidence < q.confidence) cells.set(k, q);
  }
  const moving = [...cells.values()], used = new Set();
  let best = [];
  for (let i = 0; i < moving.length; i++) {
    if (used.has(i)) continue;
    const group = [], queue = [i]; used.add(i);
    for (let k = 0; k < queue.length; k++) {
      const p = moving[queue[k]]; group.push(p);
      for (let j = 0; j < moving.length; j++) {
        const q = moving[j];
        if (used.has(j) || Math.hypot(p.x - q.x, p.y - q.y) > 27) continue;
        if ((p.rx * q.rx + p.ry * q.ry) / (p.length * q.length) < .8 || Math.hypot(p.rx - q.rx, p.ry - q.ry) > 3) continue;
        used.add(j); queue.push(j);
      }
    }
    if (group.length > best.length) best = group;
  }
  if (best.length < 3) return noGesture();
  const xs = best.map(p => p.x), ys = best.map(p => p.y);
  if (Math.max(...xs) - Math.min(...xs) > W * .65 || Math.max(...ys) - Math.min(...ys) > H * .65) return noGesture();
  let sum = 0, dx = 0, dy = 0, cx = 0, cy = 0;
  for (const p of best) {
    const weight = p.confidence;
    sum += weight; dx += p.rx * weight; dy += p.ry * weight;
    cx += p.x * weight; cy += p.y * weight;
  }
  dx /= sum; dy /= sum;
  const coherence = Math.hypot(dx, dy) / (best.reduce((s, p) => s + p.length * p.confidence, 0) / sum);
  const energy = clamp(Math.hypot(dx, dy) / SEARCH * Math.min(1, best.length / 5) * coherence, 0, 1);
  if (coherence < .85 || energy < .1) return noGesture();
  return {dx: dx / W, dy: dy / H, cx: (cx / sum + .5) / W, cy: (cy / sum + .5) / H, energy, trust: true};
}
function analyse(raw) {
  const a = new Uint8Array(N);
  for (let i = 0; i < N; i++) a[i] = gray(raw, i * 4);
  const features = corners(a), flow = [], fitted = [];
  if (old) {
    for (const t of tracks) {
      const p = correspondence(old, a, t);
      if (!p || fitted.some(q => Math.hypot(q.x - p.x, q.y - p.y) < 4)) continue;
      flow.push(p);
      fitted.push({...feature(a, p.x, p.y), id: t.id, life: t.life + 1, match: p});
    }
    // Extra distributed probes measure background and local flow even when the
    // visible anchor budget has already been filled by high-contrast features.
    for (const t of corners(old)) {
      if (flow.some(p => Math.hypot(p.px - t.x, p.py - t.y) < 6)) continue;
      const p = correspondence(old, a, t);
      if (p) flow.push(p);
    }
  }
  const travel = panFrom(flow), gesture = localGesture(flow, travel);
  for (const p of features) {
    if (fitted.length >= MAX_ANCHORS) break;
    if (fitted.some(t => Math.hypot(t.x - p.x, t.y - p.y) < 7)) continue;
    fitted.push({...p, id: ++serial, life: 1, match: null});
  }
  old = a; tracks = fitted;
  return {
    pan: [travel.x / W, travel.y / H], trust: travel.trust, gesture,
    anchors: fitted.map(p => {
      const dx = p.match ? p.match.dx : 0, dy = p.match ? p.match.dy : 0;
      const confidence = p.match ? p.match.confidence : 1;
      return {
        id: p.id, x: (p.x + .5) / W, y: (p.y + .5) / H, angle: p.angle,
        // Additive fields expose actual per-feature displacement, not pan.
        dx: dx / W, dy: dy / H,
        motion: p.match ? clamp(Math.hypot(dx - (travel.trust ? travel.x : 0), dy - (travel.trust ? travel.y : 0)) / SEARCH, 0, 1) : 0,
        stability: Math.min(p.life / 5, 1) * confidence,
        quality: clamp(p.score / 65, 0, 1) * confidence
      };
    })
  };
}

// Spatial non-maximum suppression and hysteresis over Sobel gradients. Paths
// traverse adjacent measured edge pixels; no synthetic anchor-to-anchor wires.
function traceEdges(raw, w, h, travel = [0, 0], limit = MAX_CONTOURS) {
  if (!limit) { contourHistory = []; return []; }
  const n = w * h, l = new Uint8Array(n), m = new Float32Array(n);
  const dir = new Uint8Array(n), thin = new Float32Array(n);
  for (let i = 0; i < n; i++) l[i] = gray(raw, i * 4);
  let mass = 0, count = 0;
  for (let y = 1; y < h - 1; y++) for (let x = 1; x < w - 1; x++) {
    const i = y * w + x, a = l[i - w - 1], b = l[i - w], c = l[i - w + 1];
    const d = l[i - 1], f = l[i + 1], g = l[i + w - 1], j = l[i + w], k = l[i + w + 1];
    const dx = c + 2 * f + k - a - 2 * d - g, dy = g + 2 * j + k - a - 2 * b - c;
    const u = Math.abs(dx), v = Math.abs(dy), mag = u + v;
    m[i] = mag; mass += mag; count++;
    dir[i] = v < u * .414 ? 0 : u < v * .414 ? 2 : dx * dy > 0 ? 1 : 3;
  }
  const low = Math.max(32, Math.min(146, mass / Math.max(1, count) * 1.7)), high = low * 1.66;
  const offsets = [1, w + 1, w, w - 1], seeds = [];
  for (let y = 2; y < h - 2; y++) for (let x = 2; x < w - 2; x++) {
    const i = y * w + x, z = m[i], d = offsets[dir[i]];
    if (z >= low && z >= m[i - d] && z > m[i + d]) {
      thin[i] = z; if (z >= high) seeds.push(i);
    }
  }
  seeds.sort((a, b) => thin[b] - thin[a]);
  const used = new Uint8Array(n), neighbours = [1, w + 1, w, w - 1, -1, -w - 1, -w, 1 - w];
  function walk(first) {
    const leaf = []; let i = first, dx = 0, dy = 0;
    for (let k = 0; k < 150; k++) {
      let best = -1, bestScore = -Infinity, bx = 0, by = 0;
      const ax = i % w, ay = (i / w) | 0, t = (dir[i] + 2) * Math.PI / 4;
      const tx = Math.cos(t), ty = Math.sin(t);
      for (let j = 0; j < 8; j++) {
        const q = i + neighbours[j];
        if (!thin[q] || used[q]) continue;
        const ux = q % w - ax, uy = ((q / w) | 0) - ay;
        if (Math.abs(ux) > 1 || Math.abs(uy) > 1) continue;
        const forward = ux * dx + uy * dy;
        if (forward < -.01) continue;
        const score = Math.min(1, thin[q] / high) * .57 + Math.abs(ux * tx + uy * ty) / Math.hypot(ux, uy) * .77 + forward * .38;
        if (score > bestScore) { bestScore = score; best = q; bx = ux; by = uy; }
      }
      if (best < 0) break;
      used[best] = 1; leaf.push(best); i = best; dx = bx; dy = by;
    }
    return leaf;
  }
  const paths = [];
  for (const seed of seeds) {
    if (used[seed]) continue;
    used[seed] = 1;
    const route = walk(seed).reverse().concat(seed, walk(seed));
    if (route.length < 11) continue;
    const points = []; let cx = 0, cy = 0, len = 0, energy = 0, turn = 0, prev = null;
    for (let j = 0; j < route.length; j += 2) {
      const q = route[j], x = q % w, y = (q / w) | 0, p = [(x + .5) / w, (y + .5) / h];
      if (prev) len += Math.hypot(x - prev[0], y - prev[1]);
      if (points.length >= 2) {
        const a = points[points.length - 2], b = points[points.length - 1];
        turn += Math.abs(Math.atan2((b[0] - a[0]) * (p[1] - b[1]) - (b[1] - a[1]) * (p[0] - b[0]), (b[0] - a[0]) * (p[0] - b[0]) + (b[1] - a[1]) * (p[1] - b[1])));
      }
      prev = [x, y]; points.push(p); cx += p[0]; cy += p[1]; energy += thin[q];
    }
    if (len < 11) continue;
    cx /= points.length; cy /= points.length;
    const quality = Math.min(1, energy / points.length / (high * 2.8));
    paths.push({points, cx, cy, len, quality, score: Math.sqrt(len) * (1 + quality * .33 + Math.min(.24, turn * .022))});
  }
  paths.sort((a, b) => b.score - a.score);
  const next = [], cells = new Map(), claimed = new Set();
  for (const p of paths) {
    if (next.length >= limit) break;
    const cell = Math.floor(p.cx * 5) + Math.floor(p.cy * 5) * 5;
    const density = cells.get(cell) || 0;
    if (density >= 3) continue;
    cells.set(cell, density + 1);
    let best = null, dist = .074;
    for (const h of contourHistory) {
      if (claimed.has(h.id)) continue;
      const d = Math.hypot(p.cx - h.cx - travel[0], p.cy - h.cy - travel[1]) + Math.abs(Math.log(p.len / h.len)) * .021;
      const endpoint = Math.min(...[p.points[0], p.points[p.points.length - 1]].map(a => Math.min(...[h.points[0], h.points[h.points.length - 1]].map(b => Math.hypot(a[0] - b[0] - travel[0], a[1] - b[1] - travel[1])))));
      if (d < dist && endpoint < .085) { best = h; dist = d; }
    }
    p.id = best ? best.id : ++contourSerial;
    p.age = best ? Math.min(best.age + 1, 8) : 1;
    if (best) {
      const a = p.points[0], b = p.points[p.points.length - 1], q = best.points[0];
      if (Math.hypot(b[0] - q[0] - travel[0], b[1] - q[1] - travel[1]) < Math.hypot(a[0] - q[0] - travel[0], a[1] - q[1] - travel[1])) p.points.reverse();
    }
    claimed.add(p.id); next.push(p);
  }
  contourHistory = next;
  return next.map(({id, points, quality, age}) => ({id, points, quality, age}));
}
function scaledFrame(raw, w, h, tw = W, th = H) {
  const small = new Uint8ClampedArray(tw * th * 4);
  for (let y = 0; y < th; y++) for (let x = 0; x < tw; x++) {
    const i = (x + y * tw) * 4;
    const q = (Math.min(w - 1, ((x + .5) * w / tw) | 0) + Math.min(h - 1, ((y + .5) * h / th) | 0) * w) * 4;
    small[i] = raw[q]; small[i + 1] = raw[q + 1]; small[i + 2] = raw[q + 2];
  }
  return small;
}
self.onmessage = ({data: m}) => {
  if (!m) return;
  if (m.type === 'reset') { clearHistory(true); generation = undefined; frameSize = ''; return; }
  if (m.type !== 'frame') return;
  const t = performance.now();
  const validSize = Number.isInteger(m.w) && Number.isInteger(m.h) && m.w > 0 && m.h > 0 && m.w <= 4096 && m.h <= 4096;
  const validBuffer = Object.prototype.toString.call(m.pixels) === '[object ArrayBuffer]';
  if (!validSize || !validBuffer || m.pixels.byteLength !== m.w * m.h * 4) {
    clearHistory();
    self.postMessage({generation: m.generation, pan: [0, 0], trust: false, gesture: noGesture(), anchors: [], contours: [], ms: performance.now() - t});
    return;
  }
  const size = `${m.w}x${m.h}`;
  if (m.generation !== generation || size !== frameSize) clearHistory();
  generation = m.generation; frameSize = size;
  const raw = new Uint8ClampedArray(m.pixels), results = analyse(scaledFrame(raw, m.w, m.h));
  const limit = Number.isFinite(m.limit) ? clamp(Math.floor(m.limit), 0, MAX_CONTOURS) : MAX_CONTOURS;
  // Bound contour work independently of a high-resolution camera capture.
  const scale = Math.min(1, 320 / m.w, 240 / m.h);
  const ew = Math.max(1, Math.floor(m.w * scale)), eh = Math.max(1, Math.floor(m.h * scale));
  const edgeRaw = scale < 1 ? scaledFrame(raw, m.w, m.h, ew, eh) : raw;
  const contours = traceEdges(edgeRaw, ew, eh, results.trust ? results.pan : [0, 0], limit);
  self.postMessage({generation: m.generation, ...results, contours, ms: performance.now() - t});
};
