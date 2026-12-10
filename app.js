'use strict';
// Personal portfolio: local UI behaviour only. No network, storage, or telemetry.
(() => {
  const header = document.querySelector('.site-header');
  const links = [...header.querySelectorAll('nav a')];
  const sections = links.map(link => document.querySelector(link.getAttribute('href')));
  let scrollFrame = null;
  function updateNavigation() {
    scrollFrame = null;
    const threshold = header.getBoundingClientRect().height + 50;
    let active = sections[0];
    sections.forEach(section => { if (section.getBoundingClientRect().top <= threshold) active = section; });
    if (window.scrollY > 0 && window.scrollY + window.innerHeight >= document.documentElement.scrollHeight - 3) active = sections.at(-1);
    links.forEach((link, index) => {
      if (sections[index] === active) link.setAttribute('aria-current', 'location');
      else link.removeAttribute('aria-current');
    });
    header.classList.toggle('is-scrolled', window.scrollY > 30);
  }
  function queueNavigation() {
    if (scrollFrame === null) scrollFrame = window.requestAnimationFrame(updateNavigation);
  }
  window.addEventListener('scroll', queueNavigation, { passive: true });
  window.addEventListener('resize', queueNavigation);
  window.addEventListener('pageshow', queueNavigation);
  updateNavigation();

  const filters = [...document.querySelectorAll('[data-filter]')];
  const projects = [...document.querySelectorAll('[data-category]')];
  filters.forEach(button => button.addEventListener('click', () => {
    filters.forEach(filter => filter.setAttribute('aria-pressed', String(filter === button)));
    let count = 0;
    projects.forEach(project => {
      project.hidden = button.dataset.filter !== 'all' && project.dataset.category !== button.dataset.filter;
      if (!project.hidden) count++;
    });
    document.getElementById('filter-status').textContent = `${count} ${count === 1 ? 'project' : 'projects'} shown`;
  }));
  document.querySelector('.filter-row').hidden = false;

  // Scene animation and reduced-motion controls are owned by scenes.js.
})();
