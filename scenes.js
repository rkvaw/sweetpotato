'use strict';
// Five supplied areas. Muted scene animation starts on entry unless reduced motion is enabled.
(() => {
  const world = document.querySelector('.scene-world');
  const video = document.getElementById('scene-video');
  const poster = document.getElementById('scene-poster');
  const changeButton = document.getElementById('change-area');
  const areaName = document.getElementById('area-name');
  const play = document.getElementById('motion-toggle');
  const label = document.getElementById('motion-label');
  const status = document.getElementById('scene-status');
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)');
  // Append new approved assets here when supplied; nothing is fetched from third parties.
  const areas = [
    { id: 'mg-gold', number: 10, name: 'MG Road', file: 'mg-road-metro' },
    { id: 'market-gold', number: 11, name: 'KR Market', file: 'kr-market' },
    { id: 'lalbagh-gold', number: 12, name: 'Lalbagh', file: 'lalbagh-glass-house' },
    { id: 'vidhana-soudha', number: 13, name: 'Vidhana Soudha', file: 'vidhana-soudha', formats: [['webm', 'video/webm']] },
    { id: 'vashi-station', number: 14, name: 'Vashi Station', file: 'vashi-station-crt', poster: 'vashi-station', cleanFile: 'vashi-station-clean' }
  ];
  let index = 0;
  let running = !reduced.matches;
  let pending = false;
  let cameraOpen = false;
  let request = 0;
  let playAttempt = 0;
  video.muted = true;
  const current = () => areas[index];
  function sync() {
    play.disabled = reduced.matches;
    play.setAttribute('aria-pressed', String(running));
    label.textContent = reduced.matches ? 'Motion reduced' : pending ? 'Loading scene…' : running ? 'Pause scene' : 'Play scene';
    status.textContent = `${current().name} / ${pending ? 'loading' : running ? 'playing' : 'paused'}`;
    if (!running || reduced.matches || document.hidden || cameraOpen) video.pause();
  }
  function unload() {
    video.pause(); video.style.opacity = '0';
    video.removeAttribute('src'); video.replaceChildren();
    video.load(); video.dataset.scene = '';
  }
  async function start() {
    if (!running || reduced.matches || document.hidden || cameraOpen) return;
    const token = request;
    const attempt = ++playAttempt;
    const area = current();
    const clean = Boolean(area.cleanFile && document.getElementById('scanline-toggle').getAttribute('aria-pressed') !== 'true');
    const file = clean ? area.cleanFile : area.file;
    const sourceKey = `${area.id}/${file}`;
    if (video.dataset.scene !== sourceKey) {
      unload(); video.dataset.scene = sourceKey;
      for (const [ext, type] of clean ? [['webm', 'video/webm']] : area.formats || [['webm', 'video/webm'], ['mp4', 'video/mp4']]) {
        const source = document.createElement('source');
        source.src = `./assets/custom-scenes/scenes/${file}.${ext}`;
        source.type = type; video.append(source);
      }
      video.load();
    } else if (video.error) video.load();
    pending = true; sync();
    try {
      await video.play();
      if (token !== request || attempt !== playAttempt) return;
      pending = false;
      if (!running || reduced.matches || document.hidden || cameraOpen) { video.pause(); sync(); return; }
      video.style.opacity = '1'; world.dataset.renderer = 'video'; sync();
    } catch {
      if (token !== request || attempt !== playAttempt) return;
      pending = false; running = false; video.style.opacity = '0'; sync();
      status.textContent = `${area.name} / video unavailable; still shown. Try Play again.`;
    }
  }
  async function showArea() {
    const token = ++request; playAttempt++;
    const area = current();
    pending = false; unload();
    areaName.textContent = `${area.number} · ${area.name}`;
    changeButton.setAttribute('aria-label', `Change area. Current area: ${area.number}, ${area.name}`);
    world.dataset.scene = area.id; world.dataset.ready = ''; world.dataset.renderer = 'poster';
    document.body.dataset.scene = area.id;
    const url = `./assets/custom-scenes/scenes/${area.poster || area.file}-poster.webp`;
    // Vashi's CRT video has scanlines baked in; do not stack our extra overlay on it.
    document.getElementById('scanline-layer').hidden = Boolean(area.cleanFile) || document.getElementById('scanline-toggle').getAttribute('aria-pressed') !== 'true';
    poster.style.backgroundImage = `url("${url}")`; sync();
    const image = new Image();
    image.onload = () => { if (token === request) world.dataset.ready = area.id; };
    image.onerror = () => { if (token === request) { world.dataset.ready = area.id; status.textContent = `${area.name} / background image unavailable`; } };
    image.src = url;
    if (running) start();
  }
  changeButton.addEventListener('click', () => { index = (index + 1) % areas.length; showArea(); });
  play.addEventListener('click', () => {
    if (reduced.matches) return;
    running = !running;
    if (running) start(); else { playAttempt++; pending = false; sync(); }
  });
  document.getElementById('scanline-toggle').addEventListener('click', event => {
    const on = event.currentTarget.getAttribute('aria-pressed') !== 'true';
    event.currentTarget.setAttribute('aria-pressed', String(on));
    document.getElementById('scanline-layer').hidden = Boolean(current().cleanFile) || !on;
    if (current().cleanFile) {
      playAttempt++; pending = false; unload();
      world.dataset.renderer = 'poster';
      if (running) start(); else sync();
    }
  });
  reduced.addEventListener('change', () => {
    if (reduced.matches) { running = false; playAttempt++; pending = false; video.pause(); video.style.opacity = '0'; }
    sync();
  });
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) { playAttempt++; pending = false; video.pause(); sync(); }
    else if (running && !reduced.matches) start(); else sync();
  });
  document.addEventListener('ar-camera-state', event => {
    cameraOpen = event.detail.open;
    if (cameraOpen) { playAttempt++; pending = false; video.pause(); sync(); }
    else if (running && !reduced.matches && !document.hidden) start();
  });
  window.addEventListener('pagehide', () => { running = false; playAttempt++; pending = false; video.pause(); sync(); });
  document.querySelector('.scene-controls').hidden = false;
  showArea();
})();
