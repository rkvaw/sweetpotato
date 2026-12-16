// Dependency-free isolated local browser tests; Node.js 22+ and Chromium.
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { createServer } from 'node:http';
import { readFile, writeFile, mkdir, mkdtemp, rm } from 'node:fs/promises';
import { dirname, resolve, extname, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { tmpdir } from 'node:os';
import { runChecks } from './ui-checks.mjs';
import { runCameraChecks } from './camera-checks.mjs';
import { runRecordingChecks } from './recording-checks.mjs';
const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const out = resolve(root, 'test-results');
await mkdir(out, { recursive: true });
const checks = [], errors = [], requests = [], httpErrors = [];
const report = (name) => { checks.push(name); console.log('PASS ' + name); };
const mime = { '.html':'text/html', '.css':'text/css', '.js':'application/javascript', '.svg':'image/svg+xml', '.webp':'image/webp', '.gif':'image/gif', '.mp3':'audio/mpeg', '.webm':'video/webm', '.mp4':'video/mp4', '.ttf':'font/ttf' };
const server = createServer(async (req, res) => {
  try {
    const path = new URL(req.url, 'http://localhost').pathname;
    if (!path.startsWith('/sweetpotato/')) { res.writeHead(404); res.end(); return; }
    const relative = decodeURIComponent(path.slice(13));
    const file = resolve(root, relative.endsWith('/') ? relative + 'index.html' : relative || 'index.html');
    if (!file.startsWith(root + sep)) { res.writeHead(403); res.end(); return; }
    const bytes = await readFile(file);
    res.writeHead(200, { 'Content-Type': mime[extname(file)] || 'application/octet-stream', 'Cache-Control':'no-store' }); res.end(bytes);
  } catch { res.writeHead(404); res.end(); }
});
await new Promise(done => server.listen(0, '127.0.0.1', done));
const origin = `http://127.0.0.1:${server.address().port}`;
const profile = await mkdtemp(resolve(tmpdir(), 'portfolio-chrome-'));
let chrome, socket, send, timer;
try {
  chrome = spawn(process.env.CHROME_BIN || '/usr/bin/chromium-browser', ['--headless',process.env.TEST_AUTOPLAY === 'allow' ? '--autoplay-policy=no-user-gesture-required' : '--autoplay-policy=document-user-activation-required','--use-fake-device-for-media-stream','--no-sandbox','--disable-dev-shm-usage','--remote-debugging-port=0',`--user-data-dir=${profile}`,'--no-first-run','--no-default-browser-check','--disable-background-networking','--disable-component-update','--disable-extensions','--disable-sync','--disable-default-apps','--disable-domain-reliability','--disable-features=MediaRouter','--password-store=basic','about:blank'], { stdio:['ignore','ignore','pipe'] });
  let log = '';
  const endpoint = await new Promise((done, reject) => {
    const timeout = setTimeout(() => reject(new Error('Chromium startup timed out')), 20000);
    chrome.once('error', reject);
    chrome.stderr.on('data', chunk => { log += chunk; const hit = log.match(/DevTools listening on (ws:\/\/[^\s]+)/); if(hit) { clearTimeout(timeout); done(hit[1]); } });
  });
  socket = new WebSocket(endpoint);
  await new Promise((done, reject) => { socket.addEventListener('open',done,{once:true}); socket.addEventListener('error',reject,{once:true}); });
  let counter = 0, session;
  const pending = new Map(), events = new Map();
  const downloadStarts=new Map(),completedDownloads=[],downloadWaiters=[];
  const waitDownload=()=>completedDownloads.length?Promise.resolve(completedDownloads.shift()):new Promise(done=>downloadWaiters.push(done));
  send = (method, params = {}, browser = false) => new Promise((done,reject) => { const id=++counter; pending.set(id,{done,reject}); socket.send(JSON.stringify({id,method,params,...(!browser && session ? {sessionId:session} : {})})); });
  const once = method => new Promise(done => { const list=events.get(method)||[]; list.push(done); events.set(method,list); });
  socket.addEventListener('message', event => {
    const message = JSON.parse(event.data);
    if(message.id) { const p=pending.get(message.id); if(p) { pending.delete(message.id); message.error?p.reject(new Error(JSON.stringify(message.error))):p.done(message.result); } return; }
    if(message.method==='Browser.downloadWillBegin')downloadStarts.set(message.params.guid,message.params);
    if(message.method==='Browser.downloadProgress'&&message.params.state==='completed'){const data={...downloadStarts.get(message.params.guid),...message.params};downloadWaiters.length?downloadWaiters.shift()(data):completedDownloads.push(data);}
    if(message.method==='Runtime.exceptionThrown') errors.push(message.params.exceptionDetails.exception?.description || message.params.exceptionDetails.text);
    if(message.method==='Network.responseReceived' && message.params.response.status>=400) httpErrors.push(message.params.response.url);
    if(message.method==='Fetch.requestPaused') { const {url}=message.params.request; requests.push(url); const local=url.startsWith(origin+'/'); send(local?'Fetch.continueRequest':'Fetch.failRequest',{requestId:message.params.requestId,...(!local?{errorReason:'BlockedByClient'}:{})}).catch(e=>errors.push(e.message)); }
    const callbacks=events.get(message.method); if(callbacks) { events.delete(message.method); callbacks.forEach(fn=>fn(message.params)); }
  });
  const target = await send('Target.createTarget',{url:'about:blank'},true);
  session=(await send('Target.attachToTarget',{targetId:target.targetId,flatten:true},true)).sessionId;
  await send('Page.enable'); await send('Page.bringToFront'); await send('Runtime.enable'); await send('Network.enable');
  await send('Fetch.enable',{patterns:[{urlPattern:'*',requestStage:'Request'}]});
  const evaluate = async expression => { const result=await send('Runtime.evaluate',{expression,awaitPromise:true,returnByValue:true}); if(result.exceptionDetails) throw new Error(result.exceptionDetails.exception?.description || result.exceptionDetails.text); return result.result.value; };
  const settle = () => evaluate('new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)))');
  const delay = ms => evaluate(`new Promise(resolve=>setTimeout(resolve,${ms}))`);
  const until = expression => evaluate(`new Promise((resolve,reject)=>{ const start=performance.now(); const check=()=>{ if(${expression}) resolve(); else if(performance.now()-start>15000) reject(new Error('Condition timed out')); else requestAnimationFrame(check); }; check(); })`);
  const navigate = async (scripts=true) => { const loaded=once('Page.loadEventFired'); await send('Page.navigate',{url:origin+'/sweetpotato/'}); await loaded; if(scripts) { await until('document.querySelector(".scene-world").dataset.ready === "mg-gold"'); await settle(); } };
  const viewport = async (width,height=1000) => { await send('Emulation.setDeviceMetricsOverride',{width,height,deviceScaleFactor:1,mobile:false}); await settle(); };
  const click = async id => { const point=await evaluate(`(()=>{ const r=document.getElementById(${JSON.stringify(id)}).getBoundingClientRect(); return {x:r.x+r.width/2,y:r.y+r.height/2}; })()`); await send('Input.dispatchMouseEvent',{type:'mousePressed',button:'left',clickCount:1,...point}); await send('Input.dispatchMouseEvent',{type:'mouseReleased',button:'left',clickCount:1,...point}); };
  const key = async (name, code=name, modifiers=0) => { const keyCode=({Enter:13,Escape:27,Tab:9,ArrowDown:40,ArrowUp:38,k:75})[name]||0; await send('Input.dispatchKeyEvent',{type:'rawKeyDown',key:name,code,modifiers,windowsVirtualKeyCode:keyCode}); if(name==='Enter') await send('Input.dispatchKeyEvent',{type:'char',key:name,code,text:'\r',windowsVirtualKeyCode:13}); await send('Input.dispatchKeyEvent',{type:'keyUp',key:name,code,modifiers,windowsVirtualKeyCode:keyCode}); await settle(); };
  const screenshot = async (name,full=false) => { const metrics=await send('Page.getLayoutMetrics'); const clip=full?{x:0,y:0,width:metrics.cssContentSize.width,height:metrics.cssContentSize.height,scale:1}:undefined; const data=await send('Page.captureScreenshot',{format:'png',captureBeyondViewport:full,...(clip?{clip}:{})}); await writeFile(resolve(out,name),Buffer.from(data.data,'base64')); };
  timer=setTimeout(()=>chrome.kill('SIGKILL'),240000);
  await mkdir(resolve(out,'downloads'),{recursive:true});
  await send('Browser.setDownloadBehavior',{behavior:'allow',downloadPath:resolve(out,'downloads'),eventsEnabled:true},true);
  await send('Page.addScriptToEvaluateOnNewDocument', { source: `window.__portfolioMediaCalls=[]; if(navigator.mediaDevices?.getUserMedia){const native=navigator.mediaDevices.getUserMedia.bind(navigator.mediaDevices);navigator.mediaDevices.getUserMedia=(options)=>{window.__portfolioMediaCalls.push(options);return native(options);};}` });
  if (!process.env.TEST_RECORD_ONLY) {
    await runChecks({assert,send,evaluate,settle,delay,until,navigate,viewport,click,key,screenshot,report,requests});
    await send('Emulation.setScriptExecutionDisabled', { value: false });
    await runCameraChecks({assert,send,evaluate,settle,delay,until,navigate,viewport,click,key,screenshot,report,requests,once,origin});
  }
  await runRecordingChecks({assert,send,evaluate,settle,delay,until,navigate,viewport,click,key,screenshot,report,requests,once,origin,waitDownload,out});
  assert.deepEqual(errors,[]); assert.deepEqual(httpErrors,[]); assert.ok(requests.every(url=>url.startsWith(origin+'/')));
  report('No JavaScript exceptions, HTTP errors, or third-party runtime requests');
  await writeFile(resolve(out,'report.json'),JSON.stringify({passed:true,checks,errors,httpErrors,localOnly:true},null,2));
  console.log(`\n${checks.length} checks passed.`);
} catch(error) {
  let diagnostic=null;
  try{diagnostic=await send('Runtime.evaluate',{expression:`(()=>({mode:document.getElementById('ar-view')?.dataset.mode,status:document.getElementById('ar-record-status')?.textContent,recordData:{...document.getElementById('ar-record-status')?.dataset},record:document.getElementById('ar-record')?.outerHTML,supported:typeof MediaRecorder!=='undefined'?['video/mp4;codecs=avc1.42E01E','video/mp4','video/webm;codecs=vp8'].map(t=>[t,MediaRecorder.isTypeSupported(t)]):null}))()`,returnByValue:true});}catch{}
  await writeFile(resolve(out,'report.json'),JSON.stringify({passed:false,checks,errors,httpErrors,failure:error.message,diagnostic},null,2)); console.error(JSON.stringify(diagnostic)); throw error;
} finally {
  clearTimeout(timer);
  if(socket?.readyState===WebSocket.OPEN) { try { await send('Browser.close',{},true); } catch{} socket.close(); }
  if(chrome?.exitCode===null) chrome.kill();
  await new Promise(done=>server.close(done));
  await rm(profile,{recursive:true,force:true}).catch(()=>{});
}
