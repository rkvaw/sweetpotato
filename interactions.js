'use strict';
// Extra UI only. No eval, shell execution, APIs, tracking, cookies, or persistent storage.
(() => {
  const themeButton = document.getElementById('theme-toggle');
  function toggleTheme() {
    const dark = document.documentElement.dataset.theme !== 'dark';
    document.documentElement.dataset.theme = dark ? 'dark' : 'light';
    themeButton.setAttribute('aria-pressed', String(dark));
    themeButton.setAttribute('aria-label', dark ? 'Switch to light panels' : 'Switch to dark panels');
    document.querySelector('meta[name="theme-color"]').content = dark ? '#0b1220' : '#e7e4d1';
    return dark ? 'Dark panels enabled.' : 'Light panels enabled.';
  }
  themeButton.addEventListener('click', toggleTheme);
  document.querySelector('.header-tools').hidden = false;

  // Progress follows actual document height, including expanded/filtered projects.
  const progress = document.getElementById('reading-fill');
  let progressFrame = null;
  function updateProgress() {
    progressFrame = null;
    const distance = document.documentElement.scrollHeight - window.innerHeight;
    const fraction = distance > 0 ? Math.max(0, Math.min(1, window.scrollY / distance)) : 0;
    progress.style.transform = `scaleX(${fraction})`;
  }
  function queueProgress() {
    if (progressFrame === null) progressFrame = window.requestAnimationFrame(updateProgress);
  }
  window.addEventListener('scroll', queueProgress, { passive: true });
  window.addEventListener('resize', queueProgress);
  document.addEventListener('toggle', queueProgress, true);
  if ('ResizeObserver' in window) new ResizeObserver(queueProgress).observe(document.body);
  document.querySelector('.reading-progress').hidden = false;
  updateProgress();

  const projects = [...document.querySelectorAll('.project-details')];
  const allFilter = document.querySelector('[data-filter="all"]');
  function goTo(id) {
    const target = document.getElementById(id);
    if (!target) return;
    if (target.tagName === 'DETAILS') {
      allFilter.click();
      target.open = true;
    }
    const focusTarget = target.tagName === 'DETAILS' ? target.querySelector('summary') : target;
    if (!focusTarget.hasAttribute('tabindex') && focusTarget.tagName !== 'SUMMARY') focusTarget.setAttribute('tabindex', '-1');
    focusTarget.focus({ preventScroll: true });
    target.scrollIntoView({ behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth', block: 'start' });
  }
  projects.forEach((project, index) => { project.id = `project-${index + 1}`; });
  document.getElementById('expand-projects').addEventListener('click', () => {
    projects.filter(project => !project.closest('.project').hidden).forEach(project => { project.open = true; });
  });
  document.getElementById('collapse-projects').addEventListener('click', () => { projects.forEach(project => { project.open = false; }); });
  document.querySelector('.project-tools-row').hidden = false;

  // Native dialog traps focus and restores the opener on Escape/close.
  const menu = document.getElementById('quick-menu');
  const opener = document.getElementById('quick-open');
  const search = document.getElementById('quick-search');
  const results = document.getElementById('quick-results');
  const actions = [
    { title: 'Main', note: 'Back to the introduction', run: () => goTo('home') },
    { title: 'About Me', note: 'Bio, skills, experience', run: () => goTo('about') },
    { title: 'Projects', note: 'Explore selected work', run: () => goTo('projects') },
    ...projects.map((project, index) => ({ title: project.querySelector('h3').textContent, note: `Open project ${index + 1}`, run: () => goTo(project.id) })),
    { title: 'Switch theme', note: 'Light / dark', run: toggleTheme },
    { title: 'Mini terminal', note: 'A playful local portfolio guide', run: () => {
      document.getElementById('terminal').open = true;
      goTo('terminal');
      document.getElementById('terminal-input').focus({ preventScroll: true });
    } },
    { title: 'Change area', note: 'Cycle MG Road, KR Market, Lalbagh, Vidhana Soudha, Vashi Station', run: () => document.getElementById('change-area').click() },
    { title: 'Background motion', note: 'Play / pause the silent scene', run: () => document.getElementById('motion-toggle').click() }
  ];
  function filterMenu() {
    const terms = search.value.toLowerCase().trim().split(/\s+/).filter(Boolean);
    results.replaceChildren();
    let count = 0;
    actions.forEach(action => {
      if (!terms.every(term => `${action.title} ${action.note}`.toLowerCase().includes(term))) return;
      const button = document.createElement('button');
      button.type = 'button';
      button.className = 'quick-result';
      const title = document.createElement('span');
      title.textContent = action.title;
      const note = document.createElement('span');
      note.className = 'quick-note';
      note.textContent = action.note;
      button.append(title, note);
      button.addEventListener('click', () => { menu.close(); action.run(); });
      results.append(button);
      count++;
    });
    document.getElementById('quick-empty').hidden = count > 0;
  }
  function openMenu() {
    if (menu.open || typeof menu.showModal !== 'function') return;
    search.value = '';
    filterMenu();
    menu.showModal();
    search.focus();
  }
  opener.addEventListener('click', openMenu);
  menu.addEventListener('keydown', event => {
    if (event.key === 'Escape' && !event.isComposing) { event.preventDefault(); menu.close(); }
  });
  document.getElementById('quick-close').addEventListener('click', () => menu.close());
  search.addEventListener('input', filterMenu);
  search.addEventListener('keydown', event => {
    if (event.isComposing) return;
    const first = results.querySelector('button');
    if (event.key === 'ArrowDown' && first) { event.preventDefault(); first.focus(); }
    if (event.key === 'Enter') { event.preventDefault(); if (first) first.click(); }
  });
  results.addEventListener('keydown', event => {
    if (event.key !== 'ArrowDown' && event.key !== 'ArrowUp') return;
    const buttons = [...results.querySelectorAll('button')];
    const index = buttons.indexOf(document.activeElement);
    if (index < 0) return;
    event.preventDefault();
    const next = index + (event.key === 'ArrowDown' ? 1 : -1);
    if (next < 0) search.focus();
    else buttons[next % buttons.length].focus();
  });
  document.addEventListener('keydown', event => {
    if (!event.isComposing && !event.repeat && (event.metaKey || event.ctrlKey) && !event.altKey && event.key.toLowerCase() === 'k') {
      event.preventDefault();
      if (menu.open) menu.close(); else openMenu();
    }
  });
  menu.addEventListener('click', event => {
    const bounds = menu.getBoundingClientRect();
    if (event.target === menu && (event.clientX < bounds.left || event.clientX > bounds.right || event.clientY < bounds.top || event.clientY > bounds.bottom)) menu.close();
  });
  if (typeof menu.showModal !== 'function') opener.hidden = true;

  // Whitelisted, text-only commands. User input is never interpreted as code.
  const terminal = document.getElementById('terminal');
  const form = document.getElementById('terminal-form');
  const input = document.getElementById('terminal-input');
  const output = document.getElementById('terminal-output');
  const commandHistory = [];
  let historyPosition = 0;
  let draft = '';
  function line(text, className = '') {
    const entry = document.createElement('p');
    entry.className = className;
    entry.textContent = text;
    output.append(entry);
    while (output.childElementCount > 40) output.firstElementChild.remove();
    output.scrollTop = output.scrollHeight;
  }
  line('Hello, visitor. Try help, whoami, skills, projects, or open 1.');
  function execute(raw) {
    const command = raw.trim().slice(0, 120);
    if (!command) return;
    if (commandHistory.at(-1) !== command) commandHistory.push(command);
    if (commandHistory.length > 30) commandHistory.shift();
    historyPosition = commandHistory.length;
    draft = '';
    line(`$ ${command}`, 'terminal-echo');
    const normalised = command.toLowerCase().replace(/\s+/g, ' ');
    if (normalised === 'clear') { output.replaceChildren(); line('Cleared. Type help to start again.'); }
    else if (normalised === 'help') line('help · whoami · skills · projects · open 1–4 · theme · clear\nUse ↑ / ↓ for your command history. No actual shell commands run here.');
    else if (normalised === 'whoami') line('Ramesh Vawadra — Firmware Developer.\nEmbedded software, device drivers, board bring-up, and debugging.');
    else if (normalised === 'skills') line([...document.querySelectorAll('.toolkit dl > div')].map(row => `${row.querySelector('dt').textContent}: ${row.querySelector('dd').textContent}`).join('\n'));
    else if (normalised === 'projects') line(projects.map((project, index) => `${index + 1}. ${project.querySelector('h3').textContent}`).join('\n') + '\nTry open 1 to read a contribution.');
    else if (/^open [1-4]$/.test(normalised)) {
      const project = projects[Number(normalised.slice(-1)) - 1];
      line(`Opening ${project.querySelector('h3').textContent}.`);
      goTo(project.id);
    }
    else if (normalised === 'theme') line(toggleTheme());
    else line(`Unknown command: ${command}\nTry help. This is a portfolio UI, not a shell.`);
    input.value = '';
  }
  form.addEventListener('submit', event => { event.preventDefault(); execute(input.value); });
  document.querySelectorAll('[data-command]').forEach(button => button.addEventListener('click', () => {
    execute(button.dataset.command);
    input.focus({ preventScroll: true });
  }));
  input.addEventListener('keydown', event => {
    if (event.isComposing || !['ArrowUp', 'ArrowDown'].includes(event.key) || !commandHistory.length) return;
    event.preventDefault();
    if (historyPosition === commandHistory.length) draft = input.value;
    historyPosition = Math.max(0, Math.min(commandHistory.length, historyPosition + (event.key === 'ArrowUp' ? -1 : 1)));
    input.value = historyPosition === commandHistory.length ? draft : commandHistory[historyPosition];
  });
  terminal.hidden = false;
})();
