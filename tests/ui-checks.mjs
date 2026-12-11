export async function runChecks(t) {
  const {assert,send,evaluate:E,settle,delay,until,navigate,viewport,click,key,screenshot,report,requests}=t;
  await viewport(1440); await navigate();
  assert.deepEqual(await E('[...document.querySelectorAll("main>section")].map(x=>x.id)'),['home','about','projects','ar-particulate']);
  assert.deepEqual(await E('[...document.querySelectorAll(".site-header nav a")].map(x=>x.textContent)'),['Main','About Me','Projects','AR Particulate']);
  assert.equal(await E('document.querySelectorAll("form,textarea,.small-tool,.wordmark,.pixel-kicker,footer,.player-dock").length'),0);
  assert.equal(await E('/Meta|Capgemini|ramesh\\.exe|Quiet Workbench|SMMU|@gmail|Make a postcard|Surprise me/i.test(document.body.innerText)'),false);
  assert.equal(await E('document.querySelectorAll("h1").length'),1);
  const ids=await E('[...document.querySelectorAll("[id]")].map(x=>x.id)'); assert.equal(ids.length,new Set(ids).size);
  assert.equal(await E('[...document.querySelectorAll("a[href]")].filter(a=>a.getAttribute("href").startsWith("#")&&!document.getElementById(a.hash.slice(1))).length'),0);
  assert.ok(await E('[...document.querySelectorAll("a[target]")].every(x=>x.rel.includes("noopener")&&x.rel.includes("noreferrer"))'));
  report('Complete one-page site, résumé sections, and rejected tool fully removed');
  assert.equal(await E('document.getElementById("ar-enable").tagName'),'BUTTON');
  assert.equal(await E('document.getElementById("ar-camera").open'),false);
  assert.equal(await E('document.querySelectorAll("iframe").length'),0);
  assert.deepEqual(await E('window.__portfolioMediaCalls'),[]);
  assert.ok(!requests.some(url=>url.includes('/ar-particulate/')));
  report('AR Particulate has an opt-in inline panel; portfolio makes no camera request before clicking');
  assert.equal(await E('getComputedStyle(document.body).backgroundColor'),'rgb(246, 242, 233)');
  assert.ok(await E('getComputedStyle(document.getElementById("hero-title")).fontFamily.includes("Journal Serif")'));
  await E('document.fonts.ready');
  assert.ok(await E('document.fonts.check("16px \\\"Journal Serif\\\"")'));
  assert.ok(await E('parseFloat(getComputedStyle(document.querySelector(".intro-copy")).fontSize)<=14'));
  const positions=await E('(()=>{const h=document.getElementById("home").getBoundingClientRect(),a=document.querySelector(".music-player").getBoundingClientRect(),s=document.querySelector(".scene-world").getBoundingClientRect(),c=document.querySelector(".home-content").getBoundingClientRect();return {audioRight:a.left>h.left+h.width/2,audioTop:a.bottom<s.top,audioSmall:a.width<240,sceneRight:s.left>c.right,sceneWidth:s.width}})()');
  assert.ok(positions.audioRight&&positions.audioTop&&positions.audioSmall&&positions.sceneRight&&positions.sceneWidth>350);
  report('Local serif headings, clean small text, cream paper, and compact upper-right music');
  await key('Tab'); assert.equal(await E('document.activeElement.className'),'skip-link');
  const ax=await send('Accessibility.getFullAXTree');
  assert.equal(ax.nodes.filter(x=>!x.ignored&&['button','slider','combobox'].includes(x.role?.value)&&!x.name?.value).length,0);
  report('Keyboard skip link, safe external links, and accessible controls');
  await until('!document.getElementById("scene-video").paused && document.getElementById("scene-video").currentTime>.15 && document.querySelector(".scene-world").dataset.renderer === "video"');
  assert.equal(await E('document.getElementById("scene-video").muted'),true);
  assert.equal(await E('document.getElementById("motion-label").textContent'),'Pause scene');
  assert.equal(await E('document.getElementById("scene-video").loop'),true);
  assert.ok(!requests.some(x=>/\.gif($|\?)/.test(x)));
  await E('document.getElementById("motion-toggle").click()');
  const entryPosition=await E('document.getElementById("scene-video").currentTime'); await delay(120);
  assert.equal(await E('document.getElementById("scene-video").currentTime'),entryPosition);
  report('Muted scene autoplays on entry and Pause stops the playhead');
  await until('document.getElementById("music-toggle").dataset.autoplay === "settled"');
  assert.equal(await E('document.getElementById("music-volume").value'),'3');
  assert.equal(await E('document.getElementById("music-volume").getAttribute("aria-valuetext")'),'3 percent');
  assert.ok(await E('document.getElementById("background-music").paused || Math.abs(document.getElementById("background-music").volume - .03) < .00001'));
  if (process.env.TEST_AUTOPLAY === 'allow') {
    await until('!document.getElementById("background-music").paused && document.getElementById("background-music").currentTime>.15');
    assert.equal(await E('document.getElementById("music-toggle").getAttribute("aria-pressed")'),'true');
    await click('music-toggle'); await delay(450);
    assert.equal(await E('document.getElementById("background-music").paused'),true);
    report('When permitted, autoplay starts at 3% and the Pause button works');
  } else {
    assert.equal(await E('document.getElementById("background-music").paused'),true);
    assert.equal(await E('document.getElementById("music-toggle").getAttribute("aria-pressed")'),'false');
    assert.ok(await E('document.getElementById("music-status").textContent.includes("Autoplay blocked")'));
    report('Blocked autoplay returns to Play with a clear message at 3%');
  }
  report('Only the selected scene video loads automatically; original GIFs are not fetched');
  await click('music-toggle'); await until('!document.getElementById("background-music").paused && document.getElementById("background-music").currentTime>.15 && document.getElementById("music-status").textContent.startsWith("Playing")');
  assert.ok(await E('Math.abs(document.getElementById("background-music").duration-240)<1'));
  await E('document.getElementById("music-volume").value="0"; document.getElementById("music-volume").dispatchEvent(new Event("input"))');
  assert.equal(await E('document.getElementById("music-volume-value").textContent'),'0%');
  await E('document.getElementById("music-volume").value="3"; document.getElementById("music-volume").dispatchEvent(new Event("input"))');
  await click('music-toggle'); await delay(450);
  assert.equal(await E('document.getElementById("background-music").paused'),true);
  const pos=await E('document.getElementById("background-music").currentTime'); await delay(100);
  assert.equal(await E('document.getElementById("background-music").currentTime'),pos);
  await E('document.getElementById("music-toggle").focus()'); await key('Enter'); await delay(300);
  assert.equal(await E('document.getElementById("background-music").paused'),false);
  const target=await send('Target.createTarget',{url:'about:blank'},true); await send('Target.activateTarget',{targetId:target.targetId},true);
  await send('Page.setWebLifecycleState',{state:'frozen'}); await send('Page.setWebLifecycleState',{state:'active'}); await send('Page.bringToFront'); await settle();
  assert.equal(await E('document.getElementById("background-music").paused'),true); await send('Target.closeTarget',{targetId:target.targetId},true);
  report('Real music playback, volume/mute, pause, keyboard resume, and tab-hidden stop');
  // Initial autoplay was paused earlier; preserve that setting for scene-by-scene tests.
  if (await E('document.getElementById("motion-toggle").getAttribute("aria-pressed") === "true"')) {
    await E('document.getElementById("motion-toggle").click()');
  }
  for(const [id,label] of [['market-gold','11 · KR Market'],['lalbagh-gold','12 · Lalbagh'],['vidhana-soudha','13 · Vidhana Soudha'],['vashi-station','14 · Vashi Station'],['mg-gold','10 · MG Road']]) {
    await E('document.getElementById("change-area").click()'); await until(`document.querySelector('.scene-world').dataset.ready==='${id}'`);
    assert.equal(await E('document.getElementById("area-name").textContent'),label);
    await E('document.getElementById("motion-toggle").click()'); await until('!document.getElementById("scene-video").paused && document.getElementById("scene-video").currentTime>.12');
    assert.equal(await E('document.getElementById("scene-video").muted'),true);
    await E('document.getElementById("motion-toggle").click()'); const videoPos=await E('document.getElementById("scene-video").currentTime'); await delay(100);
    assert.equal(await E('document.getElementById("scene-video").currentTime'),videoPos);
  }
  report('All five supplied scenes play, pause, and cycle inside the paper frame');
  for(let index=0;index<4;index++) await E('document.getElementById("change-area").click()');
  await until('document.querySelector(".scene-world").dataset.ready==="vashi-station"');
  await E('document.getElementById("scanline-toggle").click(); document.getElementById("motion-toggle").click()');
  await until('!document.getElementById("scene-video").paused && document.getElementById("scene-video").currentSrc.endsWith("vashi-station-crt.webm")');
  assert.equal(await E('document.getElementById("scanline-layer").hidden'),true);
  await E('document.getElementById("scanline-toggle").click()');
  await until('!document.getElementById("scene-video").paused && document.getElementById("scene-video").currentSrc.endsWith("vashi-station-clean.webm")');
  await E('document.getElementById("motion-toggle").click(); document.getElementById("change-area").click()');
  await until('document.querySelector(".scene-world").dataset.ready==="mg-gold"');
  report('Vashi CRT/clean switching preserves the supplied videos without stacked scanlines');
  await E('document.getElementById("motion-toggle").click()'); await send('Emulation.setEmulatedMedia',{features:[{name:'prefers-reduced-motion',value:'reduce'}]}); await settle();
  assert.equal(await E('document.getElementById("scene-video").paused'),true);
  assert.equal(await E('document.getElementById("motion-toggle").disabled'),true);
  await send('Emulation.setEmulatedMedia',{features:[{name:'prefers-reduced-motion',value:'no-preference'}]}); await settle();
  assert.equal(await E('document.getElementById("scene-video").paused'),true);
  report('Reduced-motion forces still scenery and never automatically restarts');
  await send('Emulation.setEmulatedMedia',{features:[{name:'prefers-reduced-motion',value:'reduce'}]});
  await navigate();
  assert.equal(await E('document.getElementById("scene-video").childElementCount'),0);
  assert.equal(await E('document.getElementById("scene-video").paused'),true);
  assert.equal(await E('document.getElementById("motion-toggle").disabled'),true);
  assert.equal(await E('document.getElementById("motion-label").textContent'),'Motion reduced');
  await send('Emulation.setEmulatedMedia',{features:[{name:'prefers-reduced-motion',value:'no-preference'}]}); await settle();
  assert.equal(await E('document.getElementById("scene-video").paused'),true);
  report('Entry with reduced-motion loads a still poster, not a video, with no automatic restart');
  for(const filter of ['wearables','sensing','all']) {
    await E(`document.querySelector('[data-filter="${filter}"]').click()`);
    assert.equal(await E('[...document.querySelectorAll(".project")].filter(x=>!x.hidden).length'),filter==='all'?4:2);
  }
  for(let index=0;index<4;index++) {
    await E(`document.querySelectorAll('.project-details summary')[${index}].click()`);
    assert.equal(await E(`document.querySelectorAll('.project-details')[${index}].open`),true);
    assert.ok(await E(`document.querySelectorAll('.project-details')[${index}].querySelectorAll('li').length>=3`));
    await E(`document.querySelectorAll('.project-details summary')[${index}].click()`);
  }
  report('All four project summaries, contributions, and filters work');
  for(const section of ['home','about','projects','ar-particulate']) {
    await E(`scrollTo({top:document.getElementById('${section}').offsetTop-document.querySelector('.site-header').offsetHeight-10,behavior:'instant'})`); await settle();
    assert.equal(await E('document.querySelector(".site-header nav [aria-current]").getAttribute("href")'),`#${section}`);
  }
  report('One-page navigation tracks Main, About Me, and Projects');
  for(const width of [320,375,390,600,768,1024,1440,1920]) {
    await viewport(width,width<600?844:1000);
    assert.ok(await E('document.documentElement.scrollWidth<=innerWidth+1'));
    assert.ok(await E('parseFloat(getComputedStyle(document.querySelector(".intro-copy")).fontSize)>=13'));
    const r=await E('(()=>{const r=document.querySelector(".music-player").getBoundingClientRect();return{l:r.left,r:r.right,w:r.width}})()');
    assert.ok(r.l>=0&&r.r<=width&&r.w<240);
    report(`Responsive ${width}px: no overflow, readable text and compact music controls`);
  }
  await viewport(1440,1000); await E('scrollTo({top:0,behavior:"instant"}); document.activeElement.blur()'); await settle();
  await screenshot('desktop-hero.png'); await screenshot('desktop.png',true);
  await E('document.getElementById("about").scrollIntoView({behavior:"instant"})'); await settle(); await screenshot('about.png');
  await E('document.getElementById("projects").scrollIntoView({behavior:"instant"})'); await settle(); await screenshot('projects.png');
  await E('document.getElementById("ar-particulate").scrollIntoView({behavior:"instant"})'); await settle(); await screenshot('ar-section.png');
  await viewport(390,844); await E('scrollTo({top:0,behavior:"instant"})'); await settle(); await screenshot('mobile-hero.png'); await screenshot('mobile.png',true);
  report('Actual full-site desktop/mobile, About, and Projects screenshots saved');
  await navigate(); await until('document.getElementById("music-toggle").dataset.autoplay === "settled"');
  assert.equal(await E('document.getElementById("music-volume").value'),'3');
  if (process.env.TEST_AUTOPLAY !== 'allow') assert.equal(await E('document.getElementById("background-music").paused'),true);
  await until('!document.getElementById("scene-video").paused && document.getElementById("scene-video").currentTime>.12');
  assert.equal(await E('document.getElementById("motion-label").textContent'),'Pause scene');
  report('Reload attempts 3% music and restarts the muted scene animation');
  await send('Emulation.setScriptExecutionDisabled',{value:true}); await navigate(false);
  await send('DOM.enable');const tree=await send('DOM.getDocument');const summary=await send('DOM.querySelector',{nodeId:tree.root.nodeId,selector:'.project-details summary'});
  await send('DOM.focus',{nodeId:summary.nodeId});
  await send('Input.dispatchKeyEvent',{type:'rawKeyDown',key:'Enter',code:'Enter',windowsVirtualKeyCode:13}); await send('Input.dispatchKeyEvent',{type:'char',key:'Enter',code:'Enter',text:'\r',windowsVirtualKeyCode:13}); await send('Input.dispatchKeyEvent',{type:'keyUp',key:'Enter',code:'Enter',windowsVirtualKeyCode:13});
  const detail=await send('DOM.querySelector',{nodeId:tree.root.nodeId,selector:'.project-details'});const attrs=await send('DOM.getAttributes',{nodeId:detail.nodeId});assert.ok(attrs.attributes.includes('open'));
  const snapshot=await send('DOMSnapshot.captureSnapshot',{computedStyles:[]});assert.ok(snapshot.strings.some(x=>x.includes('portfolio and project links work without JavaScript')));
  report('Without JavaScript, poster, navigation, and native project details still work');
}
