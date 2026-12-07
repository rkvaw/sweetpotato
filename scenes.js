'use strict';
// Supplied golden-hour video loops plus existing pixel atlases. Local assets only.
// GIF originals remain in the package; video provides real pause and smaller downloads.
(() => {
  const world = document.querySelector('.scene-world');
  const canvas = document.getElementById('scene-canvas');
  const context = canvas.getContext('2d', { alpha: false });
  const video = document.getElementById('scene-video');
  const poster = document.getElementById('scene-poster');
  const select = document.getElementById('scene-select');
  const play = document.getElementById('motion-toggle');
  const label = document.getElementById('motion-label');
  const status = document.getElementById('scene-status');
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)');
  const names = {
    cafe: 'rainy café', train: 'night train', desk: 'late-night desk',
    sunrise: 'sunrise café', sunset: 'sunset train', golden: 'golden-hour desk',
    'mg-road': 'MG Road Metro', 'kr-market': 'KR Market', lalbagh: 'Lalbagh Glass House',
    'mg-gold': 'MG Road · golden hour', 'market-gold': 'KR Market · golden hour',
    'lalbagh-gold': 'Lalbagh · golden hour'
  };
  const supplied = { 'mg-gold': 'mg-road-metro', 'market-gold': 'kr-market', 'lalbagh-gold': 'lalbagh-glass-house' };
  const ids = Object.keys(names);
  const cache = new Map();
  let current = 'mg-gold';
  let atlas = null;
  let running = false;
  let pending = false;
  let failed = false;
  let animation = null;
  let elapsed = 0;
  let last = 0;
  let request = 0;
  let playAttempt = 0;
  video.muted = true;
  context && (context.imageSmoothingEnabled = false);

  function draw() {
    if (!context || !atlas || supplied[current]) return;
    const frame = Math.floor(elapsed / 4000 * 48) % 48;
    const { width, height } = canvas;
    context.drawImage(atlas, (frame % 8) * width, Math.floor(frame / 8) * height, width, height, 0, 0, width, height);
    canvas.dataset.frame = String(frame);
    canvas.dataset.scene = current;
  }
  function tick(time) {
    animation = null;
    if (!running || document.hidden || pending || reduced.matches || supplied[current]) { last = 0; return; }
    if (last) elapsed = (elapsed + Math.min(time - last, 200)) % 4000;
    last = time;
    draw();
    animation = requestAnimationFrame(tick);
  }
  function sync() {
    if (animation !== null) cancelAnimationFrame(animation);
    animation = null;
    last = 0;
    play.disabled = reduced.matches || (!supplied[current] && !context) || pending || failed;
    play.setAttribute('aria-pressed', String(running));
    label.textContent = reduced.matches ? 'motion reduced' : pending ? 'loading…' : failed ? 'still image' : running ? 'pause loop' : 'play loop';
    status.textContent = `${names[current]} / ${pending ? 'loading' : failed ? 'still image' : running ? 'playing' : 'paused'}`;
    if (!running || document.hidden || reduced.matches) video.pause();
    draw();
    if (running && !document.hidden && !pending && !reduced.matches && !supplied[current]) animation = requestAnimationFrame(tick);
  }
  function image(url) {
    return new Promise((resolve, reject) => {
      const result = new Image();
      result.onload = () => resolve(result);
      result.onerror = () => reject(new Error('Scene image unavailable'));
      result.src = url;
    });
  }
  function loadAtlas(id) {
    if (!cache.has(id)) cache.set(id, image(`./assets/scenes/${id}-atlas.webp`));
    const result = cache.get(id);
    cache.delete(id); cache.set(id, result);
    if (cache.size > 3) cache.delete(cache.keys().next().value);
    return result;
  }
  function clearVideo() {
    video.pause();
    video.style.opacity = '0';
    if (video.childElementCount || video.hasAttribute('src')) {
      video.removeAttribute('src'); video.replaceChildren(); video.load();
    }
    video.dataset.scene = '';
  }
  async function startVideo() {
    if (!supplied[current] || reduced.matches || document.hidden || !running) return;
    const token = request;
    const attempt = ++playAttempt;
    if (video.dataset.scene !== current) {
      clearVideo();
      video.dataset.scene = current;
      const basename = supplied[current];
      for (const [extension, type] of [['webm', 'video/webm'], ['mp4', 'video/mp4']]) {
        const source = document.createElement('source');
        source.src = `./assets/custom-scenes/scenes/${basename}.${extension}`;
        source.type = type;
        video.append(source);
      }
      video.load();
    }
    pending = true; sync();
    try {
      await video.play();
      if (token !== request || attempt !== playAttempt) return;
      pending = false;
      if (!running || reduced.matches || document.hidden) { video.pause(); sync(); return; }
      video.style.opacity = '1';
      world.dataset.renderer = 'video';
      sync();
    } catch {
      if (token !== request || attempt !== playAttempt) return;
      pending = false; running = false;
      // Keep the poster and permit another click rather than an unhandled rejection.
      video.style.opacity = '0'; sync();
      status.textContent = `${names[current]} / playback unavailable; still image shown`;
    }
  }
  async function change(id) {
    if (!names[id]) return;
    const token = ++request;
    playAttempt++;
    current = id; select.value = id; elapsed = 0;
    pending = true; failed = false; atlas = null;
    world.dataset.ready = ''; world.dataset.scene = id; world.dataset.renderer = 'poster';
    canvas.style.opacity = '0'; clearVideo();
    const url = supplied[id] ? `./assets/custom-scenes/scenes/${supplied[id]}-poster.webp` : `./assets/scenes/${id}.png`;
    poster.style.backgroundImage = `url("${url}")`;
    document.body.dataset.scene = id;
    document.body.classList.toggle('scene-golden', id.endsWith('-gold'));
    sync();
    try {
      if (supplied[id]) {
        await image(url);
        if (token !== request) return;
        pending = false; world.dataset.ready = id; sync();
        // No video requested while paused. Previous user-initiated playback can continue.
        if (running) startVideo();
      } else {
        if (!context) throw new Error('Canvas unavailable');
        const result = await loadAtlas(id);
        if (token !== request) return;
        atlas = result; canvas.width = result.naturalWidth / 8; canvas.height = result.naturalHeight / 6;
        context.imageSmoothingEnabled = false;
        pending = false; canvas.style.opacity = '1';
        world.dataset.ready = id; world.dataset.renderer = 'atlas'; sync();
      }
    } catch {
      if (token !== request) return;
      pending = false; failed = true; running = false; cache.delete(id);
      world.dataset.ready = id; world.dataset.renderer = 'poster'; sync();
    }
  }
  select.addEventListener('change', () => change(select.value));
  function step(direction) { change(ids[(ids.indexOf(current) + direction + ids.length) % ids.length]); }
  document.getElementById('scene-prev').addEventListener('click', () => step(-1));
  document.getElementById('scene-next').addEventListener('click', () => step(1));
  play.addEventListener('click', () => {
    if (reduced.matches || pending || failed) return;
    running = !running;
    if (running && supplied[current]) startVideo(); else { playAttempt++; sync(); }
  });
  document.getElementById('scanline-toggle').addEventListener('click', event => {
    const on = event.currentTarget.getAttribute('aria-pressed') !== 'true';
    event.currentTarget.setAttribute('aria-pressed', String(on));
    document.getElementById('scanline-layer').hidden = !on;
  });
  document.getElementById('focus-toggle').addEventListener('click', event => {
    const on = event.currentTarget.getAttribute('aria-pressed') !== 'true';
    event.currentTarget.setAttribute('aria-pressed', String(on));
    document.body.classList.toggle('scene-focus', on);
  });
  reduced.addEventListener('change', () => {
    if (reduced.matches) { running = false; playAttempt++; video.pause(); video.style.opacity = '0'; }
    sync();
  });
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) { playAttempt++; video.pause(); pending = false; sync(); }
    else if (running && supplied[current] && !reduced.matches) startVideo();
    else sync();
  });
  window.addEventListener('pagehide', () => { running = false; playAttempt++; video.pause(); sync(); });
  document.querySelector('.scene-controls').hidden = false;
  change('mg-gold');
})();
