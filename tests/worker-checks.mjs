import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {performance} from 'node:perf_hooks';
import vm from 'node:vm';

// Run with: node tests/worker-checks.mjs
// No camera, dependencies, browser, services or renderer are involved.
const source = readFileSync(new URL('../ar-worker.js', import.meta.url), 'utf8');
const W = 112, H = 84, timings = [], checks = [];
function adapter() {
  const replies = [];
  const self = {postMessage: value => replies.push(JSON.parse(JSON.stringify(value)))};
  const context = vm.createContext({self, performance});
  vm.runInContext(source, context, {filename: 'ar-worker.js'});
  return {
    send(data) {
      const before = replies.length;
      self.onmessage({data});
      return replies.length > before ? replies.at(-1) : undefined;
    },
    frame(pixels, options = {}) {
      const result = this.send({type: 'frame', generation: 7, pixels: pixels.buffer, w: W, h: H, limit: 34, ...options});
      assert.ok(result, 'frame must reply');
      timings.push(result.ms);
      validate(result);
      return result;
    },
    reset() { assert.equal(this.send({type: 'reset'}), undefined, 'reset is silent'); }
  };
}
function validate(r) {
  assert.deepEqual(Object.keys(r).sort(), ['generation', 'pan', 'trust', 'gesture', 'anchors', 'contours', 'ms'].sort());
  assert.equal(typeof r.trust, 'boolean');
  assert.equal(r.pan.length, 2);
  for (const x of r.pan) assert.ok(Number.isFinite(x) && Math.abs(x) <= 1);
  assert.ok(Number.isFinite(r.ms) && r.ms >= 0);
  assert.ok(r.anchors.length <= 40, 'anchor budget');
  assert.ok(r.contours.length <= 34, 'contour budget');
  assert.equal(new Set(r.anchors.map(p => p.id)).size, r.anchors.length, 'unique anchor IDs');
  assert.equal(new Set(r.contours.map(p => p.id)).size, r.contours.length, 'unique contour IDs');
  for (const p of r.anchors) {
    assert.deepEqual(Object.keys(p).sort(), ['id', 'x', 'y', 'angle', 'dx', 'dy', 'motion', 'stability', 'quality'].sort());
    assert.ok(Number.isInteger(p.id) && p.id > 0);
    for (const key of ['x', 'y', 'motion', 'stability', 'quality']) unit(p[key], `anchor.${key}`);
    for (const key of ['dx', 'dy']) assert.ok(Number.isFinite(p[key]) && Math.abs(p[key]) <= 1);
    assert.ok(Number.isFinite(p.angle) && Math.abs(p.angle) <= Math.PI);
  }
  for (const c of r.contours) {
    assert.deepEqual(Object.keys(c).sort(), ['id', 'points', 'quality', 'age'].sort());
    assert.ok(Number.isInteger(c.id) && c.id > 0);
    assert.ok(Number.isInteger(c.age) && c.age >= 1 && c.age <= 8);
    assert.ok(c.points.length >= 6 && c.points.length <= 151);
    unit(c.quality, 'contour.quality');
    for (const p of c.points) {
      assert.equal(p.length, 2);
      p.forEach(x => unit(x, 'contour point'));
    }
  }
  assert.deepEqual(Object.keys(r.gesture).sort(), ['dx', 'dy', 'cx', 'cy', 'energy', 'trust'].sort());
  for (const key of ['cx', 'cy', 'energy']) unit(r.gesture[key], `gesture.${key}`);
  for (const key of ['dx', 'dy']) assert.ok(Number.isFinite(r.gesture[key]) && Math.abs(r.gesture[key]) <= 1);
  assert.equal(typeof r.gesture.trust, 'boolean');
}
function unit(x, label) { assert.ok(Number.isFinite(x) && x >= 0 && x <= 1, `${label}: ${x}`); }
function near(a, b, epsilon = 1e-9) { assert.ok(Math.abs(a - b) <= epsilon, `${a} should be within ${epsilon} of ${b}`); }
function quiet(r) {
  assert.deepEqual(r.gesture, {dx: 0, dy: 0, cx: .5, cy: .5, energy: 0, trust: false});
}
function hash(x, y, seed = 1) {
  let n = Math.imul(x, 374761393) ^ Math.imul(y, 668265263) ^ Math.imul(seed, 1274126177);
  n = Math.imul(n ^ (n >>> 13), 1274126177);
  return ((n ^ (n >>> 16)) >>> 0) & 255;
}
function texture(x, y, seed = 1) {
  // Deterministic, unique but spatially correlated texture, not isolated dots.
  return Math.round((hash(x, y, seed) * 4 + hash(x - 1, y, seed) + hash(x + 1, y, seed) + hash(x, y - 1, seed) + hash(x, y + 1, seed)) / 8);
}
function raster(sample, w = W, h = H) {
  const rgba = new Uint8ClampedArray(w * h * 4);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const i = (y * w + x) * 4, z = sample(x, y);
    rgba[i] = rgba[i + 1] = rgba[i + 2] = z; rgba[i + 3] = 255;
  }
  return rgba;
}
const translated = (dx = 0, dy = 0, seed = 1) => raster((x, y) => texture(x - dx, y - dy, seed));
const flat = (z = 110) => raster(() => z);
function scene({panX = 0, panY = 0, localX = 0, localY = 0, background = true} = {}) {
  return raster((x, y) => {
    const wx = x - panX, wy = y - panY;
    const fx = wx - 33 - localX, fy = wy - 25 - localY;
    if (fx >= 0 && fx < 38 && fy >= 0 && fy < 32) return texture(fx, fy, 91);
    return background ? texture(wx, wy, 1) : 100;
  });
}
function test(name, fn) {
  try { const detail = fn(); checks.push(name); console.log(`PASS ${name}${detail ? ` — ${detail}` : ''}`); }
  catch (error) { console.error(`FAIL ${name}`); throw error; }
}

test('stationary: stable IDs, zero motion, increasing stability', () => {
  const worker = adapter(), image = translated();
  const first = worker.frame(image);
  assert.ok(first.anchors.length >= 30);
  assert.equal(first.trust, false); quiet(first);
  let last;
  for (let i = 0; i < 7; i++) {
    last = worker.frame(image);
    assert.deepEqual(last.anchors.map(p => p.id), first.anchors.map(p => p.id));
    assert.equal(last.trust, true);
    assert.deepEqual(last.pan, [0, 0]); quiet(last);
    last.anchors.forEach(p => { near(p.dx, 0); near(p.dy, 0); near(p.motion, 0); });
  }
  last.anchors.forEach(p => near(p.stability, 1));
  return `${last.anchors.length} IDs retained over 7 repeats`;
});

test('small translations in both directions preserve measured feature IDs', () => {
  const worker = adapter(); let previous = worker.frame(translated()), x = 0, y = 0;
  let retained = 0, eligible = 0;
  for (const [dx, dy] of [[3, 2], [-2, -3], [2, -1], [-3, 2]]) {
    x += dx; y += dy;
    const next = worker.frame(translated(x, y));
    assert.equal(next.trust, true); near(next.pan[0], dx / W); near(next.pan[1], dy / H); quiet(next);
    const ids = new Map(next.anchors.map(p => [p.id, p]));
    const visible = previous.anchors.filter(p => p.x > .1 && p.x < .9 && p.y > .13 && p.y < .87);
    let count = 0;
    for (const p of visible) {
      const q = ids.get(p.id); if (!q) continue;
      count++; near(q.x - p.x, dx / W); near(q.y - p.y, dy / H);
      near(q.dx, dx / W); near(q.dy, dy / H); near(q.motion, 0);
      assert.ok(q.stability >= p.stability);
    }
    assert.ok(count / visible.length >= .9, `retained ${count}/${visible.length} visible IDs`);
    retained += count; eligible += visible.length; previous = next;
  }
  return `${retained}/${eligible} eligible frame-to-frame IDs retained`;
});

test('blank frames immediately remove anchors and contours without stale gestures', () => {
  const worker = adapter(), initial = worker.frame(translated());
  const maxId = Math.max(...initial.anchors.map(p => p.id));
  for (const z of [0, 110, 255]) {
    const next = worker.frame(flat(z));
    assert.deepEqual(next.anchors, []); assert.deepEqual(next.contours, []);
    assert.equal(next.trust, false); quiet(next);
  }
  const returnFrame = worker.frame(translated());
  assert.ok(returnFrame.anchors.length >= 30);
  assert.ok(returnFrame.anchors.every(p => p.id > maxId && p.stability === .2));
  assert.equal(returnFrame.trust, false); quiet(returnFrame);
});

test('unrelated texture cannot inherit nearby feature IDs', () => {
  const worker = adapter(), first = worker.frame(translated()), ids = new Set(first.anchors.map(p => p.id));
  const next = worker.frame(translated(0, 0, 773));
  assert.equal(next.anchors.filter(p => ids.has(p.id)).length, 0);
  assert.equal(next.trust, false); quiet(next);
});

test('reset restarts IDs and all motion/contour histories; generation is echoed', () => {
  const worker = adapter(), image = translated(), first = worker.frame(image, {generation: 'camera-a'});
  worker.frame(translated(3, 0), {generation: 'camera-a'});
  worker.reset();
  const next = worker.frame(image, {generation: 'camera-b'});
  assert.equal(next.generation, 'camera-b');
  assert.deepEqual(next.anchors, first.anchors); assert.deepEqual(next.contours, first.contours);
  assert.equal(next.trust, false); quiet(next);
  const switched = worker.frame(translated(2, 0), {generation: 'camera-c'});
  assert.equal(switched.trust, false); quiet(switched);
  assert.ok(switched.anchors.every(p => p.stability === .2));
});

test('pure camera pan suppresses local gesture, including near search bounds', () => {
  const worker = adapter(); worker.frame(translated()); let x = 0, y = 0;
  for (const [dx, dy] of [[4, 2], [-4, -2], [7, 0], [-7, 0], [0, 7], [0, -7]]) {
    x += dx; y += dy;
    const next = worker.frame(translated(x, y));
    assert.equal(next.trust, true); near(next.pan[0], dx / W); near(next.pan[1], dy / H);
    quiet(next);
    assert.ok(next.anchors.filter(p => p.stability > .2).every(p => p.motion < 1e-9));
  }
});

test('local moving foreground gives signed horizontal and vertical residual swipes', () => {
  const summaries = [];
  for (const [dx, dy] of [[4, 0], [-4, 0], [0, 4], [0, -4]]) {
    const worker = adapter(); worker.frame(scene());
    const next = worker.frame(scene({localX: dx, localY: dy})), g = next.gesture;
    assert.equal(next.trust, true); assert.deepEqual(next.pan, [0, 0]);
    assert.equal(g.trust, true, `no local gesture for ${dx},${dy}`);
    near(g.dx, dx / W); near(g.dy, dy / H);
    assert.ok(g.cx > .3 && g.cx < .7 && g.cy > .25 && g.cy < .8);
    assert.ok(g.energy >= .2 && g.energy <= 1);
    const moved = next.anchors.filter(p => p.motion > .2);
    assert.ok(moved.length >= 2, 'individual feature displacement is exposed');
    moved.forEach(p => { near(p.dx, dx / W); near(p.dy, dy / H); });
    summaries.push(`${dx},${dy}: energy=${g.energy.toFixed(2)}`);
  }
  return summaries.join('; ');
});

test('local swipe subtracts simultaneous camera pan', () => {
  const worker = adapter(); worker.frame(scene());
  const next = worker.frame(scene({panX: 2, panY: -1, localX: 4}));
  assert.equal(next.trust, true); near(next.pan[0], 2 / W); near(next.pan[1], -1 / H);
  assert.equal(next.gesture.trust, true); near(next.gesture.dx, 4 / W); near(next.gesture.dy, 0);
  assert.ok(next.gesture.energy >= .2);
  return `pan=(${next.pan.map(x => x.toFixed(6))}), residual=(${next.gesture.dx.toFixed(6)},${next.gesture.dy.toFixed(6)})`;
});

test('isolated texture on blank background cannot establish camera suppression', () => {
  const worker = adapter(); worker.frame(scene({background: false}));
  const next = worker.frame(scene({background: false, localX: 4}));
  assert.equal(next.trust, false); quiet(next);
});

test('contours are adjacent measured edge pixels, stay bounded and retain IDs', () => {
  const worker = adapter();
  const image = raster((x, y) => x >= 22 && x < 91 && y >= 17 && y < 68 ? 235 : 20);
  const first = worker.frame(image);
  assert.ok(first.contours.length > 0, 'visible rectangle must produce contours');
  for (const c of first.contours) for (let i = 0; i < c.points.length; i++) {
    const p = c.points[i], x = Math.round(p[0] * W - .5), y = Math.round(p[1] * H - .5);
    near(p[0], (x + .5) / W); near(p[1], (y + .5) / H);
    let min = 255, max = 0;
    for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
      const z = image[((y + dy) * W + x + dx) * 4]; min = Math.min(min, z); max = Math.max(max, z);
    }
    assert.ok(max - min >= 100, 'contour point lies on an actual edge');
    if (i > 0) {
      const q = c.points[i - 1];
      assert.ok(Math.hypot((q[0] - p[0]) * W, (q[1] - p[1]) * H) <= Math.sqrt(8) + 1e-9, 'no invented contour jumps');
    }
  }
  const next = worker.frame(image);
  assert.deepEqual(next.contours.map(c => c.id), first.contours.map(c => c.id));
  next.contours.forEach(c => assert.equal(c.age, 2));
  return `${first.contours.length} measured chains`;
});

test('requested contour limits are clamped to 0..34', () => {
  const worker = adapter(), image = raster((x, y) => (Math.floor(x / 7) + Math.floor(y / 7)) % 2 ? 230 : 20);
  for (const limit of [0, -5, 2, 3.8, 9999, NaN, undefined]) {
    const result = worker.frame(image, {limit});
    const cap = Number.isFinite(limit) ? Math.min(34, Math.max(0, Math.floor(limit))) : 34;
    assert.ok(result.contours.length <= cap);
  }
});

test('modest exposure/noise changes validate patches without inventing local motion', () => {
  const worker = adapter(), first = worker.frame(translated());
  const changed = raster((x, y) => texture(x - 2, y + 1) + 15 + (hash(x, y, 111) % 5 - 2));
  const next = worker.frame(changed);
  assert.equal(next.trust, true); near(next.pan[0], 2 / W); near(next.pan[1], -1 / H); quiet(next);
  const oldIds = new Set(first.anchors.map(p => p.id));
  const retained = next.anchors.filter(p => oldIds.has(p.id));
  assert.ok(retained.length >= 30);
  retained.forEach(p => { near(p.dx, 2 / W); near(p.dy, -1 / H); });
  return `${retained.length}/${first.anchors.length} IDs retained`;
});

test('motion outside the patch search range loses IDs instead of extrapolating', () => {
  const worker = adapter(), first = worker.frame(translated());
  const next = worker.frame(translated(20, 0)), ids = new Set(first.anchors.map(p => p.id));
  assert.equal(next.anchors.filter(p => ids.has(p.id)).length, 0);
  assert.equal(next.trust, false); quiet(next);
  assert.ok(next.anchors.every(p => p.dx === 0 && p.dy === 0 && p.stability === .2));
});

test('a stopped or lost foreground clears the swipe immediately', () => {
  const worker = adapter(); worker.frame(scene());
  const movedImage = scene({localX: 4});
  assert.equal(worker.frame(movedImage).gesture.trust, true);
  const stopped = worker.frame(movedImage);
  assert.equal(stopped.trust, true); quiet(stopped);
  const lost = worker.frame(flat());
  assert.deepEqual(lost.anchors, []); assert.deepEqual(lost.contours, []); quiet(lost);
});

test('repetitive edges do not establish ambiguous feature correspondences', () => {
  const worker = adapter(), checker = raster((x, y) => (Math.floor(x / 2) + Math.floor(y / 2)) % 2 ? 230 : 20);
  const first = worker.frame(checker), next = worker.frame(checker), ids = new Set(first.anchors.map(p => p.id));
  assert.equal(next.trust, false); quiet(next);
  assert.equal(next.anchors.filter(p => ids.has(p.id)).length, 0);
});

test('contour IDs follow a small rectangle translation and restart on reset', () => {
  const worker = adapter();
  const image = raster((x, y) => x >= 22 && x < 91 && y >= 17 && y < 68 ? 235 : 20);
  const first = worker.frame(image);
  const moved = worker.frame(raster((x, y) => x >= 24 && x < 93 && y >= 15 && y < 66 ? 235 : 20));
  assert.deepEqual(moved.contours.map(c => c.id), first.contours.map(c => c.id));
  moved.contours.forEach(c => assert.equal(c.age, 2));
  worker.reset();
  const reset = worker.frame(image);
  assert.deepEqual(reset.contours, first.contours);
  assert.equal(reset.contours[0].id, 1);
});

test('input validation, tiny frames and resizing return finite schema and clear history', () => {
  const worker = adapter(); worker.frame(translated());
  for (const options of [{w: 0}, {w: -1}, {w: NaN}, {h: 3.5}, {w: 5000}, {pixels: new ArrayBuffer(3)}, {pixels: null}]) {
    const result = worker.frame(translated(), options);
    assert.deepEqual(result.anchors, []); assert.deepEqual(result.contours, []);
    assert.equal(result.trust, false); quiet(result);
  }
  worker.frame(translated());
  const tiny = worker.frame(raster(() => 40, 1, 1), {w: 1, h: 1});
  assert.deepEqual(tiny.anchors, []); assert.deepEqual(tiny.contours, []); quiet(tiny);
  const larger = worker.frame(raster((x, y) => texture(Math.floor(x / 4), Math.floor(y / 4)), 448, 336), {w: 448, h: 336});
  assert.equal(larger.trust, false); quiet(larger);
  assert.ok(larger.anchors.length >= 30);
  assert.equal(worker.send({type: 'ignored'}), undefined);
});

console.log(`\n${checks.length}/${checks.length} checks passed; ${timings.length} frames; worker-reported ms: median=${[...timings].sort((a,b)=>a-b)[timings.length >> 1].toFixed(2)}, max=${Math.max(...timings).toFixed(2)} (Node VM, not camera performance).`);
console.log('Schema: {generation, pan:[dx,dy], trust:boolean, gesture:{dx,dy,cx,cy,energy,trust:boolean}, anchors:[{id,x,y,angle,dx,dy,motion,stability,quality}], contours:[{id,points:[[x,y]],quality,age}], ms}');
console.log('Coordinates/displacements are normalized image units; positive x/y is right/down. Anchor dx/dy is measured absolute flow; gesture dx/dy is coherent local flow after subtracting pan. No detection/recognition of hands, subjects, depth or world position.');
