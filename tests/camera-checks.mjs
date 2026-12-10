import { readFile } from 'node:fs/promises';
import { resolve } from 'node:path';
// Only synthetic frames are used. No real hardware, account data, or outbound writes.
export async function runCameraChecks(t) {
  const {assert,send,evaluate:E,settle,delay,until,viewport,key,screenshot,report,requests,once,origin}=t;
  const hook=await send('Page.addScriptToEvaluateOnNewDocument',{source:`
    window.__mediaCalls=[]; window.__mediaTracks=[];
    const media=navigator.mediaDevices;
    if(media?.getUserMedia){const original=media.getUserMedia.bind(media);media.getUserMedia=async options=>{
      window.__mediaCalls.push(options);
      const stream=await original(options);window.__mediaTracks.push(...stream.getTracks());return stream;
    };}
  `});
  const go=async()=>{const loaded=once('Page.loadEventFired');await send('Page.navigate',{url:origin+'/sweetpotato/ar-particulate/'});await loaded;await settle();};
  await send('Browser.setPermission',{permission:{name:'camera'},setting:'denied',origin},true);
  await viewport(1440,900);await go();
  assert.equal(await E('document.title'),'AR Particulate — Living Digital Reality');
  assert.deepEqual(await E('window.__mediaCalls'),[]);
  assert.equal(await E('document.body.dataset.view'),'entry');
  assert.ok(await E('document.querySelector(".portfolio-return").getAttribute("href").endsWith("index.html#ar-particulate")'));
  assert.ok(await E('document.querySelector(".privacy-note").textContent.includes("no microphone")'));
  report('AR page opens without camera access and provides privacy copy and a return link');
  await E('document.getElementById("demo").click()');await settle();
  assert.equal(await E('document.body.dataset.view'),'demo');
  assert.deepEqual(await E('window.__mediaCalls'),[]);
  assert.ok(await E('document.getElementById("effects").toDataURL().length>10000'));
  assert.equal(await E('document.getElementById("amount").value'),'78');
  await send('Emulation.setEmulatedMedia',{features:[{name:'prefers-reduced-motion',value:'reduce'}]});
  const measure=async value=>{
    await E(`document.getElementById('amount').value='${value}';document.getElementById('amount').dispatchEvent(new Event('input'));`);
    return E(`(()=>{const c=document.getElementById('effects'),p=c.getContext('2d').getImageData(0,0,c.width,c.height).data;let energy=0,colour=0;for(let i=0;i<p.length;i+=4){const hi=Math.max(p[i],p[i+1],p[i+2]),lo=Math.min(p[i],p[i+1],p[i+2]);energy+=hi*p[i+3]/255;if(hi>200&&hi-lo>70&&p[i+3]>45)colour++;}return {energy,colour};})()`);
  };
  const low=await measure(20),bright=await measure(78);
  assert.ok(bright.energy>low.energy*2);
  assert.ok(bright.colour>100);
  assert.equal(await E('document.getElementById("level").textContent'),'78%');
  report('Vivid saturated particles are rendered and intensity changes brightness without new camera access');
  await send('Emulation.setEmulatedMedia',{features:[{name:'prefers-reduced-motion',value:'no-preference'}]});
  await screenshot('ar-sample.png');
  await E('document.getElementById("settings").click();document.getElementById("exit").click()');
  assert.equal(await E('document.body.dataset.view'),'entry');
  report('Illustrated AR sample runs with no camera or microphone request');
  await E('document.getElementById("start").click()');
  await until('document.getElementById("entry-error").textContent.includes("denied")');
  assert.equal(await E('document.body.dataset.view'),'entry');
  assert.ok(await E('window.__mediaCalls.every(call=>call.audio===false)'));
  assert.ok(await E('window.__mediaTracks.every(track=>track.readyState==="ended")'));
  assert.equal(await E('document.getElementById("start").disabled'),false);
  report('Camera denial stays at entry with retry guidance and no bypass');
  await send('Browser.setPermission',{permission:{name:'camera'},setting:'granted',origin},true);
  await go();
  await E('document.getElementById("start").click()');
  await until('document.body.dataset.view==="live"&&document.getElementById("video").videoWidth>0');
  await until('document.getElementById("effects").toDataURL().length>10000');
  assert.ok(await E('window.__mediaCalls.every(call=>call.audio===false)'));
  assert.ok(await E('window.__mediaTracks.length>0&&window.__mediaTracks.every(track=>track.kind==="video")'));
  assert.ok(await E('document.getElementById("video").srcObject.active'));
  assert.equal(await E('document.getElementById("fit-full").getAttribute("aria-pressed")'),'true');
  assert.equal(await E('getComputedStyle(document.getElementById("video")).objectFit'),'contain');
  await screenshot('ar-camera.png');
  report('Synthetic webcam starts only after Enable camera; effect worker draws locally with video-only tracks');
  await E('document.getElementById("fx").click()');
  assert.equal(await E('document.getElementById("fx").getAttribute("aria-pressed")'),'false');
  await E('document.getElementById("fx").click();document.getElementById("settings").click()');
  assert.equal(await E('document.getElementById("popover").hidden'),false);
  await E('document.getElementById("amount").value="20";document.getElementById("amount").dispatchEvent(new Event("input"));document.getElementById("fit-fill").click()');
  assert.equal(await E('document.getElementById("level").textContent'),'20%');
  assert.equal(await E('document.getElementById("video").dataset.fit'),'fill');
  await E('document.getElementById("fit-full").click()');
  assert.equal(await E('document.getElementById("video").dataset.fit'),'full');
  await E('document.getElementById("exit").click()');
  assert.equal(await E('document.body.dataset.view'),'entry');
  assert.equal(await E('document.getElementById("video").srcObject'),null);
  assert.ok(await E('window.__mediaTracks.every(track=>track.readyState==="ended")'));
  report('Effect pause/intensity/framing work and Back to intro releases camera tracks');
  await E('document.getElementById("start").click()');
  await until('document.body.dataset.view==="live"');
  const other=await send('Target.createTarget',{url:'about:blank'},true);await send('Target.activateTarget',{targetId:other.targetId},true);
  await send('Page.setWebLifecycleState',{state:'frozen'});await send('Page.setWebLifecycleState',{state:'active'});await send('Page.bringToFront');await settle();
  assert.equal(await E('document.body.dataset.view'),'entry');
  assert.equal(await E('document.getElementById("video").srcObject'),null);
  assert.ok(await E('window.__mediaTracks.every(track=>track.readyState==="ended")'));
  await send('Target.closeTarget',{targetId:other.targetId},true);
  report('Hiding the tab stops capture; returning never reopens the camera');
  for(const [w,h] of [[320,720],[390,844],[768,1000],[844,390]]){
    await viewport(w,h);
    assert.ok(await E('document.documentElement.scrollWidth<=innerWidth+1'));
    assert.ok(await E('(()=>{const r=document.getElementById("start").getBoundingClientRect();return r.left>=0&&r.right<=innerWidth&&r.top>=0&&r.bottom<=innerHeight})()'));
    assert.ok(await E('(()=>{const r=document.querySelector(".portfolio-return").getBoundingClientRect();return r.left>=0&&r.right<=innerWidth&&r.top>=0&&r.bottom<=innerHeight})()'));
  }
  await viewport(390,844);await screenshot('ar-mobile.png');
  report('AR entry and return controls fit mobile portrait, tablet, and landscape viewports');
  await E('document.getElementById("start").click()');await until('document.body.dataset.view==="live"');
  // Verify navigation is handled by the app and returns to the portfolio without reopening capture.
  await E('document.querySelector(".portfolio-return").click()');
  await until('document.getElementById("ar-particulate")!==null');
  assert.ok(await E('document.getElementById("ar-particulate").textContent.includes("AR Particulate")'));
  assert.deepEqual(await E('window.__mediaCalls'),[]);
  report('Return link leaves the experience and lands on the portfolio AR section');
  await send('Page.removeScriptToEvaluateOnNewDocument',{identifier:hook.identifier});
}
