// Isolated synthetic-camera tests. No physical camera or user data is accessed.
export async function runCameraChecks(t){
 const {assert,send,evaluate:E,settle,delay,until,navigate,viewport,click,key,screenshot,report,origin}=t;
 const hook=await send('Page.addScriptToEvaluateOnNewDocument',{source:`
 window.__mediaCalls=[];window.__mediaTracks=[];window.__lastTracking=null;
 const media=navigator.mediaDevices;
 if(media?.getUserMedia){const native=media.getUserMedia.bind(media);media.getUserMedia=async options=>{window.__mediaCalls.push(options);const s=await native(options);window.__mediaTracks.push(...s.getTracks());return s;};}
 const NativeWorker=window.Worker;window.Worker=class extends NativeWorker{constructor(...a){super(...a);window.__trackingWorker=this;this.addEventListener('message',e=>window.__lastTracking=e.data);}};
 `});
 await send('Browser.setPermission',{permission:{name:'camera'},setting:'denied',origin},true);
 await viewport(1440,900);await navigate();
 const location=await E('location.href');
 assert.deepEqual(await E('window.__mediaCalls'),[]);
 assert.equal(await E('document.getElementById("ar-camera").open'),false);
 await E('document.getElementById("ar-enable").scrollIntoView({behavior:"instant"})');await settle();await click('ar-enable');
 await until('document.getElementById("ar-camera").open && document.getElementById("ar-entry-error").textContent.includes("denied")');
 assert.equal(await E('location.href'),location);
 assert.equal(await E('document.getElementById("ar-view").dataset.effect'),'baby');
 assert.ok(await E('window.__mediaCalls.length===1&&window.__mediaCalls.every(call=>call.audio===false)'));
 assert.equal(await E('document.getElementById("ar-start").disabled'),false);
 report('One Enable camera click opens an inline panel, requests video only, and handles permission denial without navigation');
 await E('document.getElementById("ar-demo").click()');assert.equal(await E('document.getElementById("ar-view").dataset.mode'),'demo');
 await settle();await screenshot('ar-sample-baby.png');
 await E('document.querySelector("[data-ar-mode=element]").click()');await settle();await screenshot('ar-sample-element.png');
 await E('document.querySelector("[data-ar-mode=focus]").click()');await settle();await screenshot('ar-sample-modes.png');
 assert.equal(await E('window.__mediaCalls.length'),1);
 await click('ar-close');assert.equal(await E('document.getElementById("ar-camera").open'),false);
 await send('Browser.setPermission',{permission:{name:'camera'},setting:'granted',origin},true);
 await click('ar-enable');await until('document.getElementById("ar-view").dataset.mode==="live"');
 await until('document.getElementById("ar-view").dataset.featureCount>0');
 assert.equal(await E('location.href'),location);
 assert.equal(await E('document.querySelector("[data-ar-mode=baby]").getAttribute("aria-pressed")'),'true');
 assert.equal(await E('document.getElementById("scene-video").paused'),true);
 assert.equal(await E('document.getElementById("background-music").paused'),true);
 assert.ok(await E('window.__lastTracking.anchors.length>0&&window.__lastTracking.contours.length>0'));
 assert.ok(await E('window.__mediaTracks.every(t=>t.kind==="video")'));
 await screenshot('ar-baby-tracing.png');
 report('Baby Tracing defaults on and draws measured features/contours; portfolio music and scenes pause behind it');
 await E('document.querySelector("[data-ar-mode=focus]").click()');
 assert.equal(await E('document.getElementById("ar-focus-panel").hidden'),false);
 await until('window.__lastTracking?.anchors.some(a=>a.stability>=.4)');
 const point=await E(`(()=>{const v=document.getElementById('ar-video'),r=document.getElementById('ar-view').getBoundingClientRect(),scale=Math.min(r.width/v.videoWidth,r.height/v.videoHeight),x0=(r.width-v.videoWidth*scale)/2,y0=(r.height-v.videoHeight*scale)/2;const points=window.__lastTracking.anchors.filter(a=>a.stability>=.4).map(a=>({x:r.x+x0+a.x*v.videoWidth*scale,y:r.y+y0+a.y*v.videoHeight*scale}));return points.find(p=>p.x>80&&p.x<r.width-260&&p.y>170&&p.y<r.height-130)||points[0];})()`);
 assert.ok(point);await send('Input.dispatchMouseEvent',{type:'mousePressed',button:'left',clickCount:1,...point});await send('Input.dispatchMouseEvent',{type:'mouseReleased',button:'left',clickCount:1,...point});
 await until('document.getElementById("ar-focus-status").textContent.startsWith("Following")');
 await E('document.getElementById("ar-zoom").value="3";document.getElementById("ar-zoom").dispatchEvent(new Event("input"));document.getElementById("ar-filter").value="invert";document.getElementById("ar-filter").dispatchEvent(new Event("change"));');
 assert.equal(await E('document.getElementById("ar-zoom-value").textContent'),'3.0×');
 await screenshot('ar-focus-lens.png');
 for(const value of ['normal','mono','invert','thermal','edge']){
  await E(`document.getElementById('ar-filter').value='${value}';document.getElementById('ar-filter').dispatchEvent(new Event('change'));`);await settle();
 }
 const callsBefore=await E('window.__mediaCalls.length');
 await E(`(()=>{const d=window.__lastTracking;window.__trackingWorker.terminate();window.__trackingWorker.dispatchEvent(new MessageEvent('message',{data:{...d,anchors:[],contours:[]}}));})()`);
 await until('document.getElementById("ar-focus-status").textContent.includes("lost")');
 await E('document.getElementById("ar-clear-focus").click()');assert.ok(await E('document.getElementById("ar-focus-status").textContent.includes("Tap")'));
 report('Focus Lens selects a real tracked feature, follows it, changes zoom/filter, and clears selection');
 await E('document.querySelector("[data-ar-mode=element]").click()');
 for(const [i,symbol] of ['H','He','C','Ne','Fe','Au'].entries()){
  await E(`document.querySelector('[data-element="${i}"]').click()`);await settle();assert.equal(await E('document.getElementById("ar-view").dataset.element'),symbol);
 }
 await screenshot('ar-element-lab.png');
 await E(`document.querySelector('[data-element="0"]').click()`);
 // Synthetic message injection tests UI swipe accumulation, not real hand recognition.
 await E(`(()=>{const data=window.__lastTracking;for(let i=0;i<3;i++)window.__trackingWorker.dispatchEvent(new MessageEvent('message',{data:{...data,gesture:{dx:.04,dy:0,cx:.5,cy:.5,energy:.2,trust:true}}}));})()`);
 await until('document.getElementById("ar-element-name").textContent.includes("Helium")');
 await E(`document.getElementById('ar-gestures').checked=false;document.querySelector('[data-element="0"]').click()`);
 await E(`(()=>{const data=window.__lastTracking;for(let i=0;i<6;i++)window.__trackingWorker.dispatchEvent(new MessageEvent('message',{data:{...data,gesture:{dx:.04,dy:0,cx:.5,cy:.5,energy:.2,trust:true}}}));})()`);
 assert.ok(await E('document.getElementById("ar-element-name").textContent.includes("Hydrogen")'));
 report('Six periodic elements switch with buttons; synthetic motion messages exercise swipe selection and opt-out');
 assert.equal(await E('window.__mediaCalls.length'),callsBefore);
 await send('Emulation.setEmulatedMedia',{features:[{name:'prefers-reduced-motion',value:'reduce'}]});await settle();
 await E('document.querySelector("[data-ar-mode=baby]").click()');await settle();
 assert.ok(await E('document.getElementById("ar-camera").open'));
 await send('Emulation.setEmulatedMedia',{features:[{name:'prefers-reduced-motion',value:'no-preference'}]});
 report('Mode switching reuses the same video stream and reduced-motion keeps the camera controls available');
 await E('document.getElementById("ar-settings").click();document.getElementById("ar-amount").value="20";document.getElementById("ar-amount").dispatchEvent(new Event("input"));document.getElementById("ar-fit-fill").click()');
 assert.equal(await E('document.getElementById("ar-level").textContent'),'20%');assert.equal(await E('document.getElementById("ar-video").dataset.fit'),'fill');
 await E('document.getElementById("ar-fit-full").click();document.getElementById("ar-fx").click()');assert.equal(await E('document.getElementById("ar-fx").getAttribute("aria-pressed")'),'false');
 await E('document.getElementById("ar-fx").click()');await click('ar-close');
 assert.equal(await E('document.getElementById("ar-video").srcObject'),null);assert.ok(await E('window.__mediaTracks.every(t=>t.readyState==="ended")'));
 await click('ar-enable');await until('document.getElementById("ar-view").dataset.mode==="live"');assert.equal(await E('document.getElementById("ar-view").dataset.effect'),'baby');
 await key('Escape');assert.equal(await E('document.getElementById("ar-camera").open'),false);assert.ok(await E('window.__mediaTracks.every(t=>t.readyState==="ended")'));
 report('Intensity/framing/effect controls work; Close and Escape stop tracks; reopen resets to Baby Tracing');
 await click('ar-enable');await until('document.getElementById("ar-view").dataset.mode==="live"');
 const other=await send('Target.createTarget',{url:'about:blank'},true);await send('Target.activateTarget',{targetId:other.targetId},true);await send('Page.setWebLifecycleState',{state:'frozen'});await send('Page.setWebLifecycleState',{state:'active'});await send('Page.bringToFront');await settle();
 assert.equal(await E('document.getElementById("ar-camera").open'),false);assert.ok(await E('window.__mediaTracks.every(t=>t.readyState==="ended")'));await send('Target.closeTarget',{targetId:other.targetId},true);
 report('Tab hiding closes capture; returning never automatically reopens camera');
 for(const [w,h] of [[320,720],[390,844],[768,1000],[844,390]]){
  await viewport(w,h);await E('document.getElementById("ar-enable").scrollIntoView({behavior:"instant"})');await click('ar-enable');await until('document.getElementById("ar-view").dataset.mode==="live"');
  assert.ok(await E('document.documentElement.scrollWidth<=innerWidth+1'));
  assert.ok(await E('[...document.querySelectorAll(".mode-bar button,#ar-close")].every(b=>{const r=b.getBoundingClientRect();return r.left>=0&&r.right<=innerWidth&&r.top>=0&&r.bottom<=innerHeight;})'));
  if(w===390){await screenshot('ar-inline-mobile.png');}
  await click('ar-close');
 }
 assert.equal(await E('location.href'),location);report('Inline mode and close controls fit mobile portrait, tablet and landscape; URL never changes');
 await send('Page.removeScriptToEvaluateOnNewDocument',{identifier:hook.identifier});
}
