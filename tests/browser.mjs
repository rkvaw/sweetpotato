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
const types = { '.html': 'text/html', '.css': 'text/css', '.js': 'application/javascript', '.svg': 'image/svg+xml' };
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
  const navigate = async () => { const loaded = once('Page.loadEventFired'); await send('Page.navigate', { url: base }); await loaded; };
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
  await evaluate('document.getElementById("gpio-toggle").click()');
  assert.equal(await evaluate('document.getElementById("gpio-value").textContent'), 'LOW');
  assert.equal(await evaluate('document.querySelector(".board-panel").classList.contains("led-off")'), true);
  await evaluate('document.getElementById("gpio-toggle").focus()');
  await send('Input.dispatchKeyEvent', { type: 'rawKeyDown', key: 'Enter', code: 'Enter', windowsVirtualKeyCode: 13 });
  await send('Input.dispatchKeyEvent', { type: 'char', key: 'Enter', code: 'Enter', text: '\r', unmodifiedText: '\r', windowsVirtualKeyCode: 13 });
  await send('Input.dispatchKeyEvent', { type: 'keyUp', key: 'Enter', code: 'Enter', windowsVirtualKeyCode: 13 });
  assert.equal(await evaluate('document.getElementById("gpio-value").textContent'), 'HIGH');
  report('Simulated LED works by click and keyboard');
  for (const category of ['wearables', 'sensing', 'all']) {
    await evaluate(`document.querySelector('[data-filter="${category}"]').click()`);
    assert.equal(await evaluate('[...document.querySelectorAll(".project-card")].filter(p => !p.hidden).length'), category === 'all' ? 4 : 2);
    assert.equal(await evaluate('[...document.querySelectorAll("[data-filter]")].filter(button => button.getAttribute("aria-pressed") === "true").length'), 1);
  }
  report('Project filters and selection states');
  for (const section of ['home', 'about', 'projects']) {
    await evaluate(`scrollTo({ top: document.getElementById('${section}').offsetTop - 105, behavior: 'instant' })`);
    await settle();
    assert.equal(await evaluate('document.querySelector(".site-header nav [aria-current]").getAttribute("href")'), `#${section}`);
  }
  report('Current navigation follows scroll position on the same page');
  await evaluate('document.querySelector(".project-details summary").click()');
  assert.equal(await evaluate('document.querySelector(".project-details").open'), true);
  await evaluate('document.querySelector(".project-details summary").click()');
  assert.equal(await evaluate('document.querySelector(".project-details").open'), false);
  report('Project contributions expand and collapse inline');
  assert.equal(await evaluate('document.getElementById("lab").open'), false);
  await evaluate('document.querySelector(".playground > summary").click(); document.getElementById("lab").scrollIntoView({ behavior: "instant" });'); await settle();
  assert.ok(await evaluate('document.getElementById("waveform").width > 0'));
  report('Optional playground opens with correctly resized canvas');
  assert.equal(await evaluate('document.getElementById("scope-status").textContent'), 'LIVE');
  await evaluate('document.getElementById("play-toggle").click()');
  assert.equal(await evaluate('document.getElementById("scope-status").textContent'), 'PAUSED');
  const before = await evaluate('document.getElementById("waveform").toDataURL()');
  for (const type of ['sine', 'triangle', 'square']) {
    await evaluate(`(() => { const input = document.getElementById('wave-type'); input.value = '${type}'; input.dispatchEvent(new Event('input', { bubbles: true })); })()`);
    assert.equal(await evaluate('document.getElementById("duty").disabled'), type !== 'square');
    assert.equal(await evaluate('document.getElementById("scope-wave-label").textContent'), `${type.toUpperCase()} WAVE`);
  }
  await evaluate('const f = document.getElementById("frequency"); f.value = "9"; f.dispatchEvent(new Event("input")); const d = document.getElementById("duty"); d.value = "75"; d.dispatchEvent(new Event("input"));');
  assert.equal(await evaluate('document.getElementById("signal-readout").textContent'), 'square / 9 Hz / duty 75%');
  assert.notEqual(await evaluate('document.getElementById("waveform").toDataURL()'), before);
  report('Waveforms, frequency, duty cycle, and rendered canvas update');
  await evaluate('document.getElementById("scope-reset").click()');
  assert.equal(await evaluate('document.getElementById("signal-readout").textContent'), 'square / 3 Hz / duty 50%');
  assert.equal(await evaluate('document.getElementById("scope-status").textContent'), 'LIVE');
  report('Reset restores defaults and playback');
  await send('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-reduced-motion', value: 'reduce' }] }); await settle();
  assert.equal(await evaluate('document.getElementById("scope-status").textContent'), 'PAUSED');
  await navigate(); await settle();
  await evaluate('document.getElementById("lab").open = true'); await settle();
  assert.equal(await evaluate('document.getElementById("scope-status").textContent'), 'PAUSED');
  await evaluate('document.getElementById("play-toggle").click()');
  assert.equal(await evaluate('document.getElementById("scope-status").textContent'), 'LIVE');
  await evaluate('document.getElementById("scope-reset").click()');
  assert.equal(await evaluate('document.getElementById("scope-status").textContent'), 'PAUSED');
  report('Reduced motion pauses initially, respects explicit play, and resets paused');
  for (const width of [320, 390, 540, 768, 820, 1024, 1440, 1920]) {
    await viewport(width);
    const layout = await evaluate('({ viewport: innerWidth, scroll: document.documentElement.scrollWidth, overflowing: [...document.querySelectorAll("body *")].filter(e => { const r = e.getBoundingClientRect(); return r.width > 0 && (r.right > innerWidth + 1 || r.left < -1) && !e.classList.contains("sr-only"); }).map(e => e.tagName + "." + e.className).slice(0, 8) })');
    assert.ok(layout.scroll <= layout.viewport + 1, `Horizontal page overflow at ${width}: ${JSON.stringify(layout)}`);
    report('Responsive viewport', `${width}px without horizontal page overflow`);
  }
  await evaluate('document.getElementById("lab").open = false');
  await viewport(1440, 1000); await evaluate('scrollTo({ top: 0, behavior: "instant" })'); await settle();
  await screenshot('desktop.png'); await screenshot('desktop-hero.png', false);
  await viewport(390, 844); await evaluate('scrollTo(0,0)'); await settle();
  await screenshot('mobile.png');
  report('Desktop and mobile screenshots saved');
  await send('Emulation.setScriptExecutionDisabled', { value: true }); await navigate();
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
