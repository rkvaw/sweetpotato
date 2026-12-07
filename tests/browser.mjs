// Dependency-free localhost browser tests. Node.js 22+ and Chromium required.
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { createServer } from 'node:http';
import { readFile, writeFile, mkdir, mkdtemp, rm } from 'node:fs/promises';
import { dirname, resolve, extname, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { tmpdir } from 'node:os';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const results = resolve(root, 'test-results');
await mkdir(results, { recursive: true });
const checks = [];
const errors = [];
const requested = [];
const failedResponses = [];
const report = (name, detail = '') => { checks.push({ name, detail, passed: true }); console.log(`PASS ${name}${detail ? ': ' + detail : ''}`); };
const types = { '.html': 'text/html', '.css': 'text/css', '.js': 'application/javascript', '.svg': 'image/svg+xml', '.png': 'image/png', '.webp': 'image/webp', '.gif': 'image/gif', '.json': 'application/json', '.mp3': 'audio/mpeg', '.webm': 'video/webm', '.mp4': 'video/mp4' };
const server = createServer(async (req, res) => {
  try {
    const url = new URL(req.url, 'http://localhost');
    if (!url.pathname.startsWith('/sweetpotato/')) { res.writeHead(404); res.end(); return; }
    const relative = decodeURIComponent(url.pathname.slice('/sweetpotato/'.length)) || 'index.html';
    const path = resolve(root, relative);
    if (!path.startsWith(root + sep)) { res.writeHead(403); res.end(); return; }
    const data = await readFile(path);
    res.writeHead(200, { 'Content-Type': types[extname(path)] || 'application/octet-stream', 'Cache-Control': 'no-store' });
    res.end(data);
  } catch { res.writeHead(404); res.end(); }
});
await new Promise(done => server.listen(0, '127.0.0.1', done));
const base = `http://127.0.0.1:${server.address().port}/sweetpotato/`;
const profile = await mkdtemp(resolve(tmpdir(), 'portfolio-chrome-'));
let chrome;
let socket;
let send;
let evaluate;
let chromiumLog = '';
let timeout;
try {
  chrome = spawn(process.env.CHROME_BIN || '/usr/bin/chromium-browser', [
    '--headless', '--no-sandbox', '--disable-dev-shm-usage', '--remote-debugging-port=0',
    `--user-data-dir=${profile}`, '--no-first-run', '--no-default-browser-check',
    '--disable-background-networking', '--disable-component-update', '--disable-extensions',
    '--disable-sync', '--disable-default-apps', '--disable-domain-reliability',
    '--disable-features=MediaRouter', '--password-store=basic', 'about:blank'
  ], { stdio: ['ignore', 'ignore', 'pipe'] });
  const endpoint = await new Promise((done, reject) => {
    const timer = setTimeout(() => reject(new Error('Chromium did not start: ' + chromiumLog.slice(-1800))), 20000);
    chrome.once('error', error => { clearTimeout(timer); reject(error); });
    chrome.once('exit', code => { clearTimeout(timer); reject(new Error('Chromium exited: ' + code)); });
    chrome.stderr.on('data', chunk => {
      chromiumLog += chunk.toString();
      const match = chromiumLog.match(/DevTools listening on (ws:\/\/[^\s]+)/);
      if (match) { clearTimeout(timer); done(match[1]); }
    });
  });
  socket = new WebSocket(endpoint);
  await new Promise((done, reject) => { socket.addEventListener('open', done, { once: true }); socket.addEventListener('error', reject, { once: true }); });
  let counter = 0;
  const pending = new Map();
  let session;
  const events = new Map();
  send = (method, params = {}, browser = false) => new Promise((done, reject) => {
    const id = ++counter;
    pending.set(id, { done, reject });
    socket.send(JSON.stringify({ id, method, params, ...(!browser && session ? { sessionId: session } : {}) }));
  });
  const once = method => new Promise(done => {
    const callbacks = events.get(method) || [];
    callbacks.push(done); events.set(method, callbacks);
  });
  socket.addEventListener('message', event => {
    const message = JSON.parse(event.data);
    if (message.id) {
      const request = pending.get(message.id);
      if (request) { pending.delete(message.id); message.error ? request.reject(new Error(JSON.stringify(message.error))) : request.done(message.result); }
    } else {
      if (message.method === 'Runtime.exceptionThrown') errors.push(message.params.exceptionDetails.exception?.description || message.params.exceptionDetails.text);
      if (message.method === 'Network.responseReceived' && message.params.response.status >= 400) failedResponses.push(message.params.response.url);
      if (message.method === 'Fetch.requestPaused') {
        const url = message.params.request.url;
        requested.push(url);
        const local = url.startsWith(`http://127.0.0.1:${server.address().port}/`);
        send(local ? 'Fetch.continueRequest' : 'Fetch.failRequest', { requestId: message.params.requestId, ...(!local ? { errorReason: 'BlockedByClient' } : {}) }).catch(error => errors.push(error.message));
      }
      const callbacks = events.get(message.method);
      if (callbacks) { events.delete(message.method); callbacks.forEach(done => done(message.params)); }
    }
  });
  const { targetId } = await send('Target.createTarget', { url: 'about:blank' }, true);
  session = (await send('Target.attachToTarget', { targetId, flatten: true }, true)).sessionId;
  await send('Page.enable'); await send('Page.bringToFront'); await send('Runtime.enable'); await send('Network.enable');
  await send('Fetch.enable', { patterns: [{ urlPattern: '*', requestStage: 'Request' }] });
  evaluate = async expression => {
    const result = await send('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true });
    if (result.exceptionDetails) throw new Error(result.exceptionDetails.exception?.description || result.exceptionDetails.text);
    return result.result.value;
  };
  const navigate = async (waitForScenes = true) => { const loaded = once('Page.loadEventFired'); await send('Page.navigate', { url: base }); await loaded; if (waitForScenes) await evaluate('new Promise(resolve => { const check = () => document.querySelector(".scene-world").dataset.ready === "mg-gold" ? resolve() : requestAnimationFrame(check); check(); })'); };
  const settle = () => evaluate('new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)))');
  const viewport = async (width, height = 1000) => { await send('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 1, mobile: false }); await settle(); };
  const screenshot = async (name, full = true) => {
    const metrics = await send('Page.getLayoutMetrics');
    const clip = full ? { x: 0, y: 0, width: metrics.cssContentSize.width, height: metrics.cssContentSize.height, scale: 1 } : undefined;
    const capture = await send('Page.captureScreenshot', { format: 'png', captureBeyondViewport: full, ...(clip ? { clip } : {}) });
    await writeFile(resolve(results, name), Buffer.from(capture.data, 'base64'));
  };
  timeout = setTimeout(() => { console.error('Browser tests exceeded 90 seconds'); chrome.kill('SIGKILL'); }, 90000);
  await viewport(1440); await navigate(); await settle();
  await evaluate('new Promise(resolve => { const check = () => document.querySelector(".scene-world").dataset.ready === "mg-gold" ? resolve() : requestAnimationFrame(check); check(); })');
  assert.equal(await evaluate('document.title'), 'Ramesh Vawadra — Personal Portfolio');
  assert.deepEqual(await evaluate('[...document.querySelectorAll("main > section")].map(section => section.id)'), ['home', 'about', 'projects']);
  assert.deepEqual(await evaluate('[...document.querySelectorAll(".site-header nav a")].map(a => a.textContent)'), ['Main', 'About Me', 'Projects']);
  assert.ok(await evaluate('document.getElementById("hero-title").textContent.includes("Ramesh")'));
  assert.equal(await evaluate('/Meta|Capgemini|Silicon Software|SMMU|XCT|Zephyr|95%|@gmail|976857/i.test(document.body.innerText)'), false);
  report('Three one-page sections, resume personalisation, and excluded content check');
  assert.equal(await evaluate('document.querySelectorAll("h1").length'), 1);
  assert.equal(await evaluate('document.querySelectorAll("main").length'), 1);
  assert.deepEqual(await evaluate('[...document.querySelectorAll("a[href]")].filter(a => a.getAttribute("href").startsWith("#") && !document.getElementById(a.hash.slice(1))).map(a => a.hash)'), []);
  report('Semantic structure and section links');
  assert.equal(await evaluate('[...document.querySelectorAll("a[target]")].every(a => a.rel.includes("noopener") && a.rel.includes("noreferrer"))'), true);
  report('External links have safe rel attributes');
  const ids = await evaluate('[...document.querySelectorAll("[id]")].map(node => node.id)');
  assert.equal(ids.length, new Set(ids).size);
  report('No duplicate element IDs');
  const ax = await send('Accessibility.getFullAXTree');
  const unlabelled = ax.nodes.filter(node => !node.ignored && ['button', 'combobox', 'slider'].includes(node.role?.value) && !node.name?.value);
  assert.equal(unlabelled.length, 0);
  report('Interactive controls have accessible names');
  await send('Input.dispatchKeyEvent', { type: 'keyDown', key: 'Tab', code: 'Tab', windowsVirtualKeyCode: 9 });
  await send('Input.dispatchKeyEvent', { type: 'keyUp', key: 'Tab', code: 'Tab', windowsVirtualKeyCode: 9 });
  assert.equal(await evaluate('document.activeElement.classList.contains("skip-link")'), true);
  report('Keyboard skip link is first focus target');
  assert.equal(requested.some(url => /\.(webm|mp4|gif)($|\?)/.test(url)), false);
  assert.equal(requested.some(url => url.endsWith('mg-gold-atlas.webp')), false);
  assert.equal(await evaluate('document.getElementById("scene-video").childElementCount'), 0);
  assert.equal(await evaluate('document.querySelector(".scene-world").dataset.renderer'), 'poster');
  report('Supplied background loads only its poster initially, not GIF/video/large atlas');
  const delay = milliseconds => evaluate(`new Promise(resolve => setTimeout(resolve, ${milliseconds}))`);
  const clickMusic = async () => {
    await evaluate('document.getElementById("music-toggle").scrollIntoView({ behavior: "instant", block: "center" })');
    const point = await evaluate('(() => { const r = document.getElementById("music-toggle").getBoundingClientRect(); return { x: r.x+r.width/2, y: r.y+r.height/2 }; })()');
    await send('Input.dispatchMouseEvent', { type: 'mousePressed', button: 'left', clickCount: 1, ...point });
    await send('Input.dispatchMouseEvent', { type: 'mouseReleased', button: 'left', clickCount: 1, ...point });
  };
  assert.equal(await evaluate('document.getElementById("background-music").hasAttribute("src")'), false);
  assert.equal(requested.some(url => url.includes('.mp3')), false);
  assert.equal(await evaluate('document.getElementById("background-music").paused'), true);
  assert.equal(await evaluate('document.getElementById("music-volume").value'), '12');
  report('Music starts off with quiet default and no audio download on page load');
  await clickMusic();
  await evaluate('new Promise((resolve, reject) => { const check = () => { const a = document.getElementById("background-music"); if (a.error) reject(new Error("Audio decode failed")); else if (!a.paused && a.currentTime > .15 && document.getElementById("music-status").textContent.startsWith("Playing")) resolve(); else requestAnimationFrame(check); }; check(); })');
  assert.ok(requested.some(url => url.endsWith('/assets/audio/quiet-workbench.mp3')));
  assert.ok(await evaluate('document.getElementById("background-music").duration >= 239 && document.getElementById("background-music").duration <= 241'));
  assert.equal(await evaluate('document.getElementById("background-music").loop'), true);
  assert.equal(await evaluate('document.getElementById("music-toggle").getAttribute("aria-pressed")'), 'true');
  await delay(800);
  report('Real click starts decoded four-minute MP3 with looping and active player state');
  await evaluate('document.getElementById("music-volume").value = "0"; document.getElementById("music-volume").dispatchEvent(new Event("input"))');
  assert.equal(await evaluate('document.getElementById("music-volume-value").textContent'), '0%');
  assert.equal(await evaluate('document.getElementById("music-volume").getAttribute("aria-valuetext")'), '0 percent');
  await evaluate('document.getElementById("music-volume").value = "15"; document.getElementById("music-volume").dispatchEvent(new Event("input"))');
  assert.equal(await evaluate('document.getElementById("music-volume-value").textContent'), '15%');
  report('Volume can mute and adjust with accessible numerical readout');
  await clickMusic(); await delay(500);
  assert.equal(await evaluate('document.getElementById("background-music").paused'), true);
  const audioPosition = await evaluate('document.getElementById("background-music").currentTime');
  await delay(150);
  assert.equal(await evaluate('document.getElementById("background-music").currentTime'), audioPosition);
  await clickMusic(); await delay(400);
  assert.equal(await evaluate('document.getElementById("background-music").paused'), false);
  assert.ok(await evaluate(`document.getElementById('background-music').currentTime > ${audioPosition}`));
  report('Pause fades out and stops the playhead; resume continues instead of restarting');
  await clickMusic(); await delay(450);
  await evaluate('document.getElementById("music-toggle").focus()');
  await send('Input.dispatchKeyEvent', { type: 'rawKeyDown', key: 'Enter', code: 'Enter', windowsVirtualKeyCode: 13 });
  await send('Input.dispatchKeyEvent', { type: 'char', key: 'Enter', code: 'Enter', text: '\r', unmodifiedText: '\r', windowsVirtualKeyCode: 13 });
  await send('Input.dispatchKeyEvent', { type: 'keyUp', key: 'Enter', code: 'Enter', windowsVirtualKeyCode: 13 });
  await delay(400);
  assert.equal(await evaluate('document.getElementById("background-music").paused'), false);
  report('Music playback is keyboard-operable');
  const backgroundTarget = await send('Target.createTarget', { url: 'about:blank' }, true);
  await send('Target.activateTarget', { targetId: backgroundTarget.targetId }, true);
  await send('Page.setWebLifecycleState', { state: 'frozen' });
  await send('Page.setWebLifecycleState', { state: 'active' });
  await send('Page.bringToFront'); await settle();
  assert.equal(await evaluate('document.getElementById("background-music").paused'), true);
  assert.equal(await evaluate('document.getElementById("music-toggle").getAttribute("aria-pressed")'), 'false');
  await send('Target.closeTarget', { targetId: backgroundTarget.targetId }, true);
  report('Backgrounded tab pauses music and returning does not auto-resume');
  await navigate(); await settle();
  assert.equal(await evaluate('document.getElementById("background-music").hasAttribute("src")'), false);
  report('Reload leaves audio off again with no saved listening state');
  await evaluate('HTMLMediaElement.prototype.play = function() { return Promise.reject(new DOMException("blocked in isolated test", "NotAllowedError")); }');
  await clickMusic(); await settle();
  assert.equal(await evaluate('document.getElementById("music-toggle").getAttribute("aria-pressed")'), 'false');
  assert.ok(await evaluate('document.getElementById("music-status").textContent.includes("Playback blocked")'));
  await navigate(); await settle();
  report('Rejected playback gives a retry message and resets the player state');
  assert.equal(await evaluate('document.getElementById("motion-toggle").getAttribute("aria-pressed")'), 'false');
  assert.equal(await evaluate('document.getElementById("scene-video").paused'), true);
  await evaluate('document.getElementById("motion-toggle").click()');
  await evaluate('new Promise((resolve, reject) => { const check = () => { const v = document.getElementById("scene-video"); if(v.error) reject(new Error("Video decoding failed")); else if (!v.paused && v.currentTime > .12 && document.querySelector(".scene-world").dataset.renderer === "video") resolve(); else requestAnimationFrame(check); }; check(); })');
  assert.equal(await evaluate('document.getElementById("scene-video").muted'), true);
  assert.equal(await evaluate('document.getElementById("scene-video").videoWidth'), 1280);
  assert.equal(await evaluate('document.getElementById("scene-video").videoHeight'), 720);
  assert.ok(await evaluate('Math.abs(document.getElementById("scene-video").duration - 4) < .05'));
  assert.equal(await evaluate('document.getElementById("scene-video").loop'), true);
  await evaluate('document.getElementById("motion-toggle").click()');
  const pausedPosition = await evaluate('document.getElementById("scene-video").currentTime');
  await delay(200);
  assert.equal(await evaluate('document.getElementById("scene-video").currentTime'), pausedPosition);
  report('Supplied 1280x720 four-second silent video plays and really pauses');
  await evaluate('document.getElementById("motion-toggle").focus()');
  await send('Input.dispatchKeyEvent', { type: 'rawKeyDown', key: 'Enter', code: 'Enter', windowsVirtualKeyCode: 13 });
  await send('Input.dispatchKeyEvent', { type: 'char', key: 'Enter', code: 'Enter', text: '\r', unmodifiedText: '\r', windowsVirtualKeyCode: 13 });
  await send('Input.dispatchKeyEvent', { type: 'keyUp', key: 'Enter', code: 'Enter', windowsVirtualKeyCode: 13 });
  await delay(120);
  assert.equal(await evaluate('document.getElementById("scene-video").paused'), false);
  assert.ok(await evaluate(`document.getElementById('scene-video').currentTime > ${pausedPosition}`));
  await evaluate('document.getElementById("motion-toggle").click()');
  report('Keyboard playback resumes the same supplied video');
  for (const scene of ['cafe', 'train', 'desk', 'sunrise', 'sunset', 'golden', 'mg-road', 'kr-market', 'lalbagh', 'market-gold', 'lalbagh-gold', 'mg-gold']) {
    await evaluate(`document.getElementById('scene-select').value = '${scene}'; document.getElementById('scene-select').dispatchEvent(new Event('change'));`);
    await evaluate(`new Promise(resolve => { const check = () => document.querySelector('.scene-world').dataset.ready === '${scene}' ? resolve() : requestAnimationFrame(check); check(); })`);
    assert.equal(await evaluate('document.body.dataset.scene'), scene);
    if (['mg-gold','market-gold','lalbagh-gold'].includes(scene)) {
      assert.equal(await evaluate('document.querySelector(".scene-world").dataset.renderer'), 'poster');
      assert.equal(await evaluate('document.getElementById("scene-video").childElementCount'), 0);
    } else assert.ok(await evaluate('document.getElementById("scene-canvas").toDataURL().length > 10000'));
  }
  report('All twelve backgrounds load: nine atlases plus three supplied video posters');
  for (const scene of ['market-gold', 'lalbagh-gold', 'mg-gold']) {
    await evaluate(`document.getElementById('scene-select').value = '${scene}'; document.getElementById('scene-select').dispatchEvent(new Event('change'));`);
    await evaluate(`new Promise(resolve => { const check = () => document.querySelector('.scene-world').dataset.ready === '${scene}' ? resolve() : requestAnimationFrame(check); check(); })`);
    await evaluate('document.getElementById("motion-toggle").click()');
    await evaluate('new Promise((resolve, reject) => { const check = () => { const v=document.getElementById("scene-video"); if(v.error) reject(new Error("Video decode failed")); else if(!v.paused && v.currentTime>.12 && document.querySelector(".scene-world").dataset.renderer === "video") resolve(); else requestAnimationFrame(check); }; check(); })');
    await evaluate('document.getElementById("motion-toggle").click()');
    assert.equal(await evaluate('document.getElementById("scene-video").paused'), true);
  }
  report('Each uploaded scene decodes as video and has independent playback control');
  await evaluate('document.getElementById("scene-select").value = "cafe"; document.getElementById("scene-select").dispatchEvent(new Event("change")); document.getElementById("scene-select").value = "market-gold"; document.getElementById("scene-select").dispatchEvent(new Event("change")); document.getElementById("scene-select").value = "mg-gold"; document.getElementById("scene-select").dispatchEvent(new Event("change"));');
  await evaluate('new Promise(resolve => { const check = () => document.querySelector(".scene-world").dataset.ready === "mg-gold" ? resolve() : requestAnimationFrame(check); check(); })');
  assert.equal(await evaluate('document.querySelector(".scene-world").dataset.scene'), 'mg-gold');
  assert.equal(await evaluate('document.getElementById("scene-video").childElementCount'), 0);
  await evaluate('HTMLMediaElement.prototype.play = function() { return Promise.reject(new DOMException("blocked in isolated test", "NotAllowedError")); }; document.getElementById("motion-toggle").click()'); await settle();
  assert.equal(await evaluate('document.getElementById("motion-toggle").getAttribute("aria-pressed")'), 'false');
  assert.equal(await evaluate('document.getElementById("motion-toggle").disabled'), false);
  assert.ok(await evaluate('document.getElementById("scene-status").textContent.includes("playback unavailable")'));
  await navigate(); await settle();
  report('Rapid scene changes select the final poster; rejected video playback leaves a retry control');
  assert.equal(await evaluate('document.querySelectorAll("#scene-select option").length'), 12);
  assert.equal(await evaluate('document.querySelector("#scene-select optgroup:last-child").label'), 'Bengaluru golden hour');
  await evaluate('document.getElementById("scene-prev").click()'); await settle();
  assert.equal(await evaluate('document.getElementById("scene-select").value'), 'lalbagh');
  await evaluate('document.getElementById("scene-next").click()'); await settle();
  assert.equal(await evaluate('document.getElementById("scene-select").value'), 'mg-gold');
  await evaluate('document.getElementById("scene-next").click()'); await settle();
  assert.equal(await evaluate('document.getElementById("scene-select").value'), 'market-gold');
  await evaluate('document.getElementById("scene-prev").click()'); await settle();
  assert.equal(await evaluate('document.getElementById("scene-select").value'), 'mg-gold');
  await evaluate('document.getElementById("scanline-toggle").click(); document.getElementById("focus-toggle").click()');
  assert.equal(await evaluate('document.getElementById("scanline-layer").hidden'), true);
  assert.equal(await evaluate('document.body.classList.contains("scene-focus")'), true);
  await evaluate('document.getElementById("scanline-toggle").click(); document.getElementById("focus-toggle").click()');
  report('Previous/next wrap, scanline toggle, and focus dimming');
  for (const category of ['wearables', 'sensing', 'all']) {
    await evaluate(`document.querySelector('[data-filter="${category}"]').click()`);
    assert.equal(await evaluate('[...document.querySelectorAll(".project")].filter(p => !p.hidden).length'), category === 'all' ? 4 : 2);
    assert.equal(await evaluate('[...document.querySelectorAll("[data-filter]")].filter(button => button.getAttribute("aria-pressed") === "true").length'), 1);
  }
  report('Project filters and selection states');
  for (const section of ['home', 'about', 'projects']) {
    await evaluate(`scrollTo({ top: document.getElementById('${section}').offsetTop - document.querySelector('.site-header').offsetHeight - 10, behavior: 'instant' })`);
    await settle();
    assert.equal(await evaluate('document.querySelector(".site-header nav [aria-current]").getAttribute("href")'), `#${section}`);
  }
  report('Current navigation follows scroll position on the same page');
  assert.equal(await evaluate('document.querySelector(".site-header").classList.contains("is-scrolled")'), true);
  report('Header gains a readable background on scroll');
  for (let index = 0; index < 4; index++) {
    await evaluate(`document.querySelectorAll('.project-details summary')[${index}].click()`);
    assert.equal(await evaluate(`document.querySelectorAll('.project-details')[${index}].open`), true);
    assert.ok(await evaluate(`document.querySelectorAll('.project-details')[${index}].querySelector('li').textContent.length > 10`));
    await evaluate(`document.querySelectorAll('.project-details summary')[${index}].click()`);
    assert.equal(await evaluate(`document.querySelectorAll('.project-details')[${index}].open`), false);
  }
  report('All four projects expand and collapse with resume contribution details');
  const key = async (name, code = name, modifiers = 0) => {
    await send('Input.dispatchKeyEvent', { type: 'rawKeyDown', key: name, code, modifiers, windowsVirtualKeyCode: ({ Escape: 27, Tab: 9, ArrowDown: 40, ArrowUp: 38, k: 75 })[name] || 0 });
    await send('Input.dispatchKeyEvent', { type: 'keyUp', key: name, code, modifiers, windowsVirtualKeyCode: ({ Escape: 27, Tab: 9, ArrowDown: 40, ArrowUp: 38, k: 75 })[name] || 0 });
    await settle();
  };
  await evaluate('document.getElementById("theme-toggle").click()');
  assert.equal(await evaluate('document.documentElement.dataset.theme'), 'light');
  assert.equal(await evaluate('document.getElementById("theme-toggle").getAttribute("aria-pressed")'), 'false');
  assert.equal(await evaluate('getComputedStyle(document.documentElement).colorScheme'), 'light');
  await navigate(); await settle();
  assert.equal(await evaluate('document.documentElement.dataset.theme'), 'dark');
  report('Readable light panels toggle and reload restores dark scene default');
  await evaluate('document.getElementById("quick-open").focus(); document.getElementById("quick-open").click()');
  assert.equal(await evaluate('document.getElementById("quick-menu").open'), true);
  assert.equal(await evaluate('document.activeElement.id'), 'quick-search');
  await evaluate('document.getElementById("quick-search").value = "sensor"; document.getElementById("quick-search").dispatchEvent(new Event("input"))');
  assert.equal(await evaluate('document.querySelectorAll(".quick-result").length'), 1);
  assert.equal(await evaluate('document.querySelector(".quick-result").firstElementChild.textContent'), 'Wireless sensor system');
  await key('ArrowDown');
  assert.equal(await evaluate('document.activeElement.className'), 'quick-result');
  await evaluate('document.activeElement.click()'); await settle();
  assert.equal(await evaluate('document.getElementById("quick-menu").open'), false);
  assert.equal(await evaluate('document.getElementById("project-3").open'), true);
  assert.equal(await evaluate('document.activeElement.tagName'), 'SUMMARY');
  report('Quick menu search, arrow navigation, and project opening');
  await evaluate('document.getElementById("quick-open").focus()');
  await key('k', 'KeyK', 2);
  assert.equal(await evaluate('document.getElementById("quick-menu").open'), true);
  await evaluate('document.getElementById("quick-search").value = "not-found-anywhere"; document.getElementById("quick-search").dispatchEvent(new Event("input"))');
  assert.equal(await evaluate('document.getElementById("quick-empty").hidden'), false);
  assert.equal(await evaluate('document.querySelectorAll(".quick-result").length'), 0);
  await key('Escape');
  assert.equal(await evaluate('document.getElementById("quick-menu").open'), false);
  assert.equal(await evaluate('document.activeElement.id'), 'quick-open');
  report('Ctrl+K, empty search state, Escape, and focus restoration');
  await evaluate('document.getElementById("quick-open").click()');
  await evaluate('document.getElementById("quick-close").focus()');
  await key('Tab');
  assert.equal(await evaluate('document.activeElement.id'), 'quick-search');
  for (let index = 0; index < 13; index++) await key('Tab');
  assert.equal(await evaluate('document.getElementById("quick-menu").contains(document.activeElement)'), true);
  await key('Escape');
  report('Native modal keeps keyboard focus inside the menu');
  await evaluate('document.getElementById("expand-projects").click()');
  assert.equal(await evaluate('[...document.querySelectorAll(".project-details")].every(p => p.open)'), true);
  await evaluate('document.getElementById("collapse-projects").click()');
  assert.equal(await evaluate('[...document.querySelectorAll(".project-details")].every(p => !p.open)'), true);
  report('Expand and collapse all project details');
  await evaluate('document.getElementById("terminal").open = true'); await settle();
  const command = async text => {
    await evaluate(`(() => { const input = document.getElementById('terminal-input'); input.value = ${JSON.stringify(text)}; document.getElementById('terminal-form').requestSubmit(); })()`);
  };
  await command('whoami');
  assert.ok(await evaluate('document.getElementById("terminal-output").textContent.includes("Ramesh Vawadra")'));
  await command('skills');
  assert.ok(await evaluate('document.getElementById("terminal-output").textContent.includes("Embedded C")'));
  await command('projects');
  assert.ok(await evaluate('document.getElementById("terminal-output").textContent.includes("4. AirMouse")'));
  await command('open 2');
  assert.equal(await evaluate('document.getElementById("project-2").open'), true);
  await command('theme');
  assert.equal(await evaluate('document.documentElement.dataset.theme'), 'light');
  await command('theme');
  assert.equal(await evaluate('document.documentElement.dataset.theme'), 'dark');
  report('Terminal bio, skills, project list, navigation, and theme commands');
  await command('<img src=x onerror="window.injected=true">');
  assert.equal(await evaluate('document.getElementById("terminal-output").querySelector("img")'), null);
  assert.equal(await evaluate('Boolean(window.injected)'), false);
  assert.ok(await evaluate('document.getElementById("terminal-output").textContent.includes("Unknown command")'));
  await evaluate('document.getElementById("terminal-input").focus()');
  await key('ArrowUp');
  assert.ok(await evaluate('document.getElementById("terminal-input").value.startsWith("<img")'));
  await key('ArrowDown');
  assert.equal(await evaluate('document.getElementById("terminal-input").value'), '');
  await evaluate('document.querySelector("[data-command=skills]").click()');
  assert.equal(await evaluate('document.activeElement.id'), 'terminal-input');
  await command('clear');
  assert.equal(await evaluate('document.getElementById("terminal-output").childElementCount'), 1);
  for (let index = 0; index < 24; index++) await command('help');
  assert.ok(await evaluate('document.getElementById("terminal-output").childElementCount <= 40'));
  await command('clear');
  report('Terminal input is text-only; command history, presets, clear, and bounded output');
  await evaluate('scrollTo({ top: 0, behavior: "instant" })'); await settle(); await settle();
  assert.ok(await evaluate('Math.abs(new DOMMatrix(getComputedStyle(document.getElementById("reading-fill")).transform).a - scrollY / (document.documentElement.scrollHeight - innerHeight)) < .002'));
  await evaluate('scrollTo({ top: document.documentElement.scrollHeight, behavior: "instant" })'); await settle(); await settle();
  assert.ok(await evaluate('new DOMMatrix(getComputedStyle(document.getElementById("reading-fill")).transform).a > .998'));
  report('Reading progress matches scroll position and reaches full at bottom');
  await evaluate('document.getElementById("collapse-projects").click(); document.getElementById("terminal").open = false; document.getElementById("motion-toggle").click()');
  await send('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-reduced-motion', value: 'reduce' }] }); await settle();
  assert.equal(await evaluate('document.getElementById("motion-toggle").getAttribute("aria-pressed")'), 'false');
  assert.equal(await evaluate('document.getElementById("motion-toggle").disabled'), true);
  await navigate(); await settle();
  assert.equal(await evaluate('document.getElementById("motion-label").textContent'), 'motion reduced');
  await send('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-reduced-motion', value: 'no-preference' }] }); await settle();
  await evaluate('new Promise(resolve => { const check = () => document.querySelector(".scene-world").dataset.ready === "mg-gold" ? resolve() : requestAnimationFrame(check); check(); })');
  assert.equal(await evaluate('document.getElementById("motion-toggle").getAttribute("aria-pressed")'), 'false');
  assert.equal(await evaluate('document.getElementById("motion-toggle").disabled'), false);
  report('Reduced motion stops pixel playback and never automatically restarts it');
  for (const width of [320, 375, 390, 540, 768, 820, 1024, 1440, 1920]) {
    await viewport(width);
    const layout = await evaluate('({ viewport: innerWidth, scroll: document.documentElement.scrollWidth, overflowing: [...document.querySelectorAll("body *")].filter(e => { const r = e.getBoundingClientRect(); return r.width > 0 && (r.right > innerWidth + 1 || r.left < -1) && !e.classList.contains("sr-only"); }).map(e => e.tagName + "." + e.className).slice(0, 8) })');
    assert.ok(layout.scroll <= layout.viewport + 1, `Horizontal page overflow at ${width}: ${JSON.stringify(layout)}`);
    report('Responsive viewport', `${width}px without horizontal page overflow`);
  }
  await viewport(1440, 1000); await evaluate('scrollTo({ top: 0, behavior: "instant" })'); await settle();
  await screenshot('desktop.png'); await screenshot('desktop-hero.png', false);
  for (const scene of ['cafe', 'train', 'desk', 'sunrise', 'sunset', 'golden', 'mg-road', 'kr-market', 'lalbagh', 'market-gold', 'lalbagh-gold', 'mg-gold']) {
    await evaluate(`document.getElementById('scene-select').value = '${scene}'; document.getElementById('scene-select').dispatchEvent(new Event('change'));`);
    await evaluate(`new Promise(resolve => { const check = () => document.querySelector('.scene-world').dataset.ready === '${scene}' ? resolve() : requestAnimationFrame(check); check(); })`);
    await screenshot(`${scene}-hero.png`, false);
  }
  await viewport(390, 844); await evaluate('scrollTo({ top: 0, behavior: "instant" })'); await settle();
  await screenshot('mobile.png');
  await evaluate('document.getElementById("theme-toggle").click(); document.getElementById("terminal").open = true'); await settle();
  for (const width of [320, 390, 768, 1440]) {
    await viewport(width);
    assert.ok(await evaluate('document.documentElement.scrollWidth <= innerWidth + 1'));
  }
  await viewport(1440, 1000); await evaluate('scrollTo({ top: 0, behavior: "instant" })'); await settle();
  await screenshot('dark-hero.png', false);
  await evaluate('document.getElementById("quick-open").click()'); await settle();
  await screenshot('quick-menu.png', false);
  await key('Escape');
  await evaluate('document.getElementById("terminal").scrollIntoView({ behavior: "instant" })'); await settle();
  await screenshot('terminal.png', false);
  await evaluate('document.getElementById("theme-toggle").click()');
  report('Light/dark desktop, mobile, menu, and terminal screenshots saved');
  await send('Emulation.setScriptExecutionDisabled', { value: true }); await navigate(false);
  await send('DOM.enable');
  const documentTree = await send('DOM.getDocument');
  const { nodeId: summaryNode } = await send('DOM.querySelector', { nodeId: documentTree.root.nodeId, selector: '.project-details summary' });
  await send('DOM.focus', { nodeId: summaryNode });
  await send('Input.dispatchKeyEvent', { type: 'rawKeyDown', key: 'Enter', code: 'Enter', windowsVirtualKeyCode: 13 });
  await send('Input.dispatchKeyEvent', { type: 'char', key: 'Enter', code: 'Enter', text: '\r', unmodifiedText: '\r', windowsVirtualKeyCode: 13 });
  await send('Input.dispatchKeyEvent', { type: 'keyUp', key: 'Enter', code: 'Enter', windowsVirtualKeyCode: 13 });
  const { nodeId: detailsNode } = await send('DOM.querySelector', { nodeId: documentTree.root.nodeId, selector: '.project-details' });
  const { attributes: detailAttributes } = await send('DOM.getAttributes', { nodeId: detailsNode });
  assert.ok(detailAttributes.includes('open'));
  report('Native project contributions expand by keyboard without JavaScript');
  const snapshot = await send('DOMSnapshot.captureSnapshot', { computedStyles: [] });
  assert.ok(snapshot.strings.some(string => string.includes('portfolio and project links work without JavaScript')));
  report('No-JavaScript fallback is present');
  assert.equal(requested.every(url => url.startsWith(`http://127.0.0.1:${server.address().port}/`)), true, 'Unexpected external runtime request');
  assert.deepEqual(failedResponses, []);
  assert.deepEqual(errors, []);
  report('All runtime assets local; no HTTP failures or JavaScript exceptions');
  await writeFile(resolve(results, 'report.json'), JSON.stringify({ passed: true, checks, errors, failedResponses, localOnly: true }, null, 2));
  console.log(`\n${checks.length} checks passed. Results: ${results}`);
} catch (error) {
  await writeFile(resolve(results, 'report.json'), JSON.stringify({ passed: false, checks, errors, failedResponses, failure: error.message }, null, 2));
  throw error;
} finally {
  clearTimeout(timeout);
  if (socket?.readyState === WebSocket.OPEN) { try { await send('Browser.close', {}, true); } catch {} socket.close(); }
  if (chrome && chrome.exitCode === null) chrome.kill();
  await new Promise(done => server.close(done));
  await rm(profile, { recursive: true, force: true }).catch(() => {});
}
