'use strict';
// Same-origin audio only, loaded on explicit Play. No embeds, analytics, storage, or microphone.
(() => {
  const audio = document.getElementById('background-music');
  const button = document.getElementById('music-toggle');
  const label = document.getElementById('music-label');
  const icon = document.getElementById('music-icon');
  const status = document.getElementById('music-status');
  const volume = document.getElementById('music-volume');
  const output = document.getElementById('music-volume-value');
  let context = null;
  let gain = null;
  let source = null;
  let wanted = false;
  let pending = false;
  let pauseTimer = null;
  let attempt = 0;
  const AudioContextClass = window.AudioContext || window.webkitAudioContext;

  function targetVolume() { return Number(volume.value) / 100; }
  function ramp(target, seconds) {
    if (gain && context) {
      const now = context.currentTime;
      if (typeof gain.gain.cancelAndHoldAtTime === 'function') gain.gain.cancelAndHoldAtTime(now);
      else { gain.gain.cancelScheduledValues(now); gain.gain.setValueAtTime(gain.gain.value, now); }
      gain.gain.linearRampToValueAtTime(target, now + seconds);
    } else {
      // Native fallback for browsers without Web Audio. Volume may be device-controlled.
      audio.volume = target;
    }
  }
  function updateUI(message) {
    button.setAttribute('aria-pressed', String(wanted));
    button.setAttribute('aria-label', wanted ? 'Pause background music' : 'Play background music');
    icon.textContent = wanted ? 'Ⅱ' : '▶';
    label.textContent = pending ? 'Loading…' : wanted ? 'Pause lo-fi' : 'Play lo-fi';
    status.textContent = message || (pending ? 'Loading local track…' : wanted ? 'Playing · soft volume' : 'Sound off');
  }
  function pause(immediate = false, message = 'Paused') {
    wanted = false;
    pending = false;
    attempt++;
    clearTimeout(pauseTimer);
    ramp(0, immediate ? 0 : .35);
    if (immediate || audio.paused) {
      audio.pause();
      if (context?.state === 'running') context.suspend().catch(() => {});
    } else {
      pauseTimer = setTimeout(() => {
        audio.pause();
        if (context?.state === 'running') context.suspend().catch(() => {});
      }, 380);
    }
    updateUI(message);
  }
  async function play() {
    clearTimeout(pauseTimer);
    const token = ++attempt;
    wanted = true;
    pending = true;
    updateUI();
    try {
      if (!audio.hasAttribute('src')) audio.src = './assets/audio/quiet-workbench.mp3';
      else if (audio.error) audio.load();
      if (!context && AudioContextClass) {
        context = new AudioContextClass();
        source = context.createMediaElementSource(audio);
        gain = context.createGain();
        gain.gain.value = 0;
        source.connect(gain);
        gain.connect(context.destination);
      }
      // Both calls happen in the click gesture, before awaiting (important on mobile).
      const resumed = context ? context.resume() : Promise.resolve();
      if (!gain) audio.volume = targetVolume();
      const started = audio.play();
      await Promise.all([resumed, started]);
      if (token !== attempt || !wanted || document.hidden) {
        if (!wanted || document.hidden) pause(true, 'Paused');
        return;
      }
      pending = false;
      ramp(targetVolume(), .6);
      updateUI();
    } catch (error) {
      if (token !== attempt) return;
      pause(true, error.name === 'NotAllowedError' ? 'Playback blocked. Press Play to retry.' : 'Could not load music. Press Play to retry.');
    }
  }
  button.addEventListener('click', () => { if (wanted) pause(); else play(); });
  volume.addEventListener('input', () => {
    output.textContent = `${volume.value}%`;
    volume.setAttribute('aria-valuetext', `${volume.value} percent`);
    if (wanted && !pending) ramp(targetVolume(), .15);
  });
  audio.addEventListener('error', () => { if (wanted) pause(true, 'Music unavailable. Check the uploaded audio file.'); });
  document.addEventListener('visibilitychange', () => {
    if (document.hidden && (wanted || !audio.paused)) pause(true, 'Paused while away · press Play to resume');
  });
  window.addEventListener('pagehide', () => pause(true, 'Sound off'));
  const sceneControls = document.querySelector('.scene-controls');
  function fitControls() {
    document.documentElement.style.setProperty('--scene-controls-height', `${Math.ceil(sceneControls.getBoundingClientRect().height)}px`);
  }
  if ('ResizeObserver' in window) new ResizeObserver(fitControls).observe(sceneControls);
  window.addEventListener('resize', fitControls);
  fitControls();
  document.querySelector('.music-player').hidden = false;
})();
