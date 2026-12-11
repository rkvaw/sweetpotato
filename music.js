'use strict';
// Same-origin audio. Quiet autoplay is attempted once; browser restrictions are respected.
// No embeds, analytics, storage, microphone, or attempts to bypass autoplay policy.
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
    label.textContent = pending ? 'Loading…' : wanted ? 'Pause' : 'Play';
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
  async function play(automatic = false) {
    clearTimeout(pauseTimer);
    const token = ++attempt;
    wanted = true;
    pending = true;
    updateUI();
    try {
      if (!audio.hasAttribute('src')) audio.src = './assets/audio/quiet-workbench.mp3';
      else if (audio.error) audio.load();
      // Native audio for the initial attempt: Web Audio contexts may stay suspended
      // without a gesture. Do not wait on such a context or fake a user click.
      if (!automatic && !context && AudioContextClass) {
        context = new AudioContextClass();
        source = context.createMediaElementSource(audio);
        gain = context.createGain();
        gain.gain.value = 0;
        audio.volume = 1; // Gain controls the user volume, never double-attenuate.
        source.connect(gain);
        gain.connect(context.destination);
      }
      // Initial autoplay may be rejected. Manual calls remain in the Play gesture.
      const resumed = !automatic && context ? context.resume() : Promise.resolve();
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
      pause(true, error.name === 'NotAllowedError' ? 'Autoplay blocked by your browser. Press Play for quiet music.' : 'Could not load music. Press Play to retry.');
    } finally {
      if (automatic) button.dataset.autoplay = 'settled';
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
  document.addEventListener('ar-camera-state', event => { if (event.detail.open) pause(true, 'Paused for camera · press Play to resume'); });
  window.addEventListener('pagehide', () => pause(true, 'Sound off'));
  document.querySelector('.music-player').hidden = false;
  audio.volume = targetVolume();
  button.dataset.autoplay = 'pending';
  if (!document.hidden) play(true);
  else {
    button.dataset.autoplay = 'settled';
    updateUI('Sound off while away. Press Play for quiet music.');
  }
})();
