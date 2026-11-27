'use strict';
// All signals are generated locally. No real hardware, network requests, or telemetry.
(() => {
  const navLinks = [...document.querySelectorAll('.site-header nav a')];
  const sections = navLinks.map(link => document.querySelector(link.getAttribute('href')));
  let navigationFrame = null;
  function updateNavigation() {
    navigationFrame = null;
    const threshold = document.querySelector('.site-header').getBoundingClientRect().height + 48;
    let active = sections[0];
    sections.forEach(section => { if (section.getBoundingClientRect().top <= threshold) active = section; });
    navLinks.forEach((link, index) => {
      if (sections[index] === active) link.setAttribute('aria-current', 'location');
      else link.removeAttribute('aria-current');
    });
  }
  function queueNavigation() {
    if (navigationFrame === null) navigationFrame = window.requestAnimationFrame(updateNavigation);
  }
  window.addEventListener('scroll', queueNavigation, { passive: true });
  window.addEventListener('resize', queueNavigation);
  updateNavigation();

  const gpio = document.getElementById('gpio-toggle');
  gpio.addEventListener('click', () => {
    const on = gpio.getAttribute('aria-pressed') !== 'true';
    gpio.setAttribute('aria-pressed', String(on));
    document.querySelector('.board-panel').classList.toggle('led-off', !on);
    document.getElementById('gpio-value').textContent = on ? 'HIGH' : 'LOW';
    document.getElementById('gpio-label').textContent = on ? 'LED ON' : 'LED OFF';
  });

  const filters = [...document.querySelectorAll('[data-filter]')];
  const projects = [...document.querySelectorAll('[data-category]')];
  filters.forEach(button => button.addEventListener('click', () => {
    filters.forEach(filter => {
      const selected = filter === button;
      filter.classList.toggle('active', selected);
      filter.setAttribute('aria-pressed', String(selected));
    });
    let count = 0;
    projects.forEach(project => {
      project.hidden = button.dataset.filter !== 'all' && project.dataset.category !== button.dataset.filter;
      if (!project.hidden) count++;
    });
    document.getElementById('filter-status').textContent = `${count} ${count === 1 ? 'project' : 'projects'} shown`;
  }));

  const canvas = document.getElementById('waveform');
  const context = canvas.getContext('2d');
  const typeInput = document.getElementById('wave-type');
  const frequencyInput = document.getElementById('frequency');
  const dutyInput = document.getElementById('duty');
  const playButton = document.getElementById('play-toggle');
  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
  let playing = !reducedMotion.matches;
  let phase = 0;
  let lastTime = 0;
  let frame = null;
  let width = 0;
  let height = 0;
  let visible = true;

  function signalAt(cycles, type, duty) {
    const position = ((cycles % 1) + 1) % 1;
    if (type === 'sine') return (Math.sin(position * Math.PI * 2) + 1) / 2;
    if (type === 'triangle') return 1 - Math.abs(2 * position - 1);
    return position < duty ? 1 : 0;
  }

  function draw() {
    if (!context || !width || !height) return;
    context.clearRect(0, 0, width, height);
    context.fillStyle = '#0b110b';
    context.fillRect(0, 0, width, height);
    context.strokeStyle = '#1c2a1a';
    context.lineWidth = 1;
    context.beginPath();
    for (let x = 0; x <= width; x += width / 12) { context.moveTo(x, 0); context.lineTo(x, height); }
    for (let y = 0; y <= height; y += height / 6) { context.moveTo(0, y); context.lineTo(width, y); }
    context.stroke();
    context.setLineDash([3, 5]);
    context.strokeStyle = '#35462b';
    context.beginPath(); context.moveTo(0, height / 2); context.lineTo(width, height / 2); context.stroke();
    context.setLineDash([]);
    const amplitude = height * .47;
    const baseline = height * .74;
    const frequency = Number(frequencyInput.value);
    const duty = Number(dutyInput.value) / 100;
    const type = typeInput.value;
    context.strokeStyle = '#c2ee82';
    context.lineWidth = 2;
    context.shadowColor = '#c2ee8260';
    context.shadowBlur = 8;
    context.beginPath();
    let previousY;
    for (let x = 0; x <= width; x++) {
      const y = baseline - signalAt(x / width * frequency + phase, type, duty) * amplitude;
      if (x === 0) context.moveTo(x, y);
      else {
        // Vertical transitions keep a square wave square instead of diagonal.
        if (type === 'square' && y !== previousY) context.lineTo(x, previousY);
        context.lineTo(x, y);
      }
      previousY = y;
    }
    context.stroke();
    context.shadowBlur = 0;
  }

  function canAnimate() { return playing && visible && document.getElementById('lab').open && !document.hidden && Boolean(context); }
  function tick(time) {
    frame = null;
    if (!canAnimate()) { lastTime = 0; return; }
    if (lastTime) phase = (phase + Math.min((time - lastTime) / 1000, .05) * Number(frequencyInput.value) * .15) % 1;
    lastTime = time;
    draw();
    frame = window.requestAnimationFrame(tick);
  }
  function syncAnimation() {
    if (frame !== null) window.cancelAnimationFrame(frame);
    frame = null;
    lastTime = 0;
    draw();
    if (canAnimate()) frame = window.requestAnimationFrame(tick);
  }
  function syncPlayback() {
    playButton.setAttribute('aria-pressed', String(playing));
    document.getElementById('play-label').textContent = playing ? 'Pause' : 'Resume';
    document.getElementById('play-icon').textContent = playing ? 'Ⅱ' : '▷';
    document.getElementById('scope-status').textContent = playing ? 'LIVE' : 'PAUSED';
    document.getElementById('scope-dot').classList.toggle('scope-paused', !playing);
    syncAnimation();
  }
  function syncControls() {
    const square = typeInput.value === 'square';
    document.getElementById('frequency-output').textContent = `${frequencyInput.value} Hz`;
    document.getElementById('duty-output').textContent = square ? `${dutyInput.value}%` : 'N/A';
    dutyInput.disabled = !square;
    document.getElementById('duty-hint').textContent = square ? 'Square-wave control' : 'Only applies to square waves';
    dutyInput.setAttribute('aria-describedby', 'duty-hint');
    document.getElementById('scope-wave-label').textContent = `${typeInput.value.toUpperCase()} WAVE`;
    const description = `${typeInput.value} / ${frequencyInput.value} Hz${square ? ` / duty ${dutyInput.value}%` : ''}`;
    document.getElementById('signal-readout').textContent = description;
    canvas.setAttribute('aria-label', `Simulated ${description}. Voltage range 0 to 3.3 volts. Display spans one second. Animation is decorative and slowed for readability.`);
    draw();
  }
  function resize() {
    const bounds = canvas.getBoundingClientRect();
    width = bounds.width;
    height = bounds.height;
    const ratio = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.round(width * ratio);
    canvas.height = Math.round(height * ratio);
    if (context) context.setTransform(ratio, 0, 0, ratio, 0, 0);
    draw();
  }
  [typeInput, frequencyInput, dutyInput].forEach(input => input.addEventListener('input', syncControls));
  playButton.addEventListener('click', () => { playing = !playing; syncPlayback(); });
  document.getElementById('scope-reset').addEventListener('click', () => {
    typeInput.value = 'square'; frequencyInput.value = '3'; dutyInput.value = '50'; phase = 0;
    playing = !reducedMotion.matches;
    syncControls(); syncPlayback();
  });
  document.addEventListener('visibilitychange', syncAnimation);
  document.getElementById('lab').addEventListener('toggle', () => { resize(); syncAnimation(); });
  reducedMotion.addEventListener('change', event => {
    if (event.matches) { playing = false; syncPlayback(); }
  });
  if ('ResizeObserver' in window) new ResizeObserver(resize).observe(canvas);
  else window.addEventListener('resize', resize);
  if ('IntersectionObserver' in window) {
    new IntersectionObserver(entries => {
      visible = entries[0].isIntersecting;
      syncAnimation();
    }, { rootMargin: '80px' }).observe(canvas);
  }
  if (!context) {
    playing = false;
    playButton.disabled = true;
    document.getElementById('scope-status').textContent = 'CANVAS UNAVAILABLE';
    canvas.setAttribute('aria-label', 'Canvas is unavailable. Use the signal controls and numerical readouts below.');
  }
  resize(); syncControls(); syncPlayback();
})();
