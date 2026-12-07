export async function runChecks(t) {
  const {assert,send,evaluate:E,settle,delay,until,navigate,viewport,click,key,screenshot,report,requests}=t;
  const openMenu=async()=>{ await E('document.getElementById("quick-open").click()'); await settle(); };
  const closeMenu=async()=>{ await key('Escape'); };
  await viewport(1440); await navigate();
  assert.deepEqual(await E('[...document.querySelectorAll("main>section")].map(x=>x.id)'),['home','about','projects']);
  assert.deepEqual(await E('[...document.querySelectorAll(".site-header nav a")].map(x=>x.textContent)'),['Main','About Me','Projects']);
  assert.equal(await E('document.querySelectorAll("footer,.wordmark,.pixel-kicker,.music-track,#scene-prev,#scene-next,#scene-select").length'),0);
  assert.equal(await E('/ramesh\\.exe|after hours|Quiet Workbench|Meta|Capgemini|SMMU|@gmail/i.test(document.body.innerText)'),false);
  report('Requested branding, footer, music title, old arrows and selector removed');
  assert.equal(await E('document.querySelectorAll("h1").length'),1);
  const ids=await E('[...document.querySelectorAll("[id]")].map(x=>x.id)'); assert.equal(ids.length,new Set(ids).size);
  assert.equal(await E('[...document.querySelectorAll("a[href]")].filter(a=>a.getAttribute("href").startsWith("#")&&!document.getElementById(a.hash.slice(1))).length'),0);
  assert.ok(await E('[...document.querySelectorAll("a[target]")].every(x=>x.rel.includes("noopener")&&x.rel.includes("noreferrer"))'));
  report('Semantic headings, IDs, anchors, and safe external links');
  await key('Tab'); assert.equal(await E('document.activeElement.classList.contains("skip-link")'),true);
  const ax=await send('Accessibility.getFullAXTree');
  assert.equal(ax.nodes.filter(x=>!x.ignored&&['button','slider','combobox'].includes(x.role?.value)&&!x.name?.value).length,0);
  report('Keyboard skip link and accessible interactive control names');
  assert.equal(await E('document.querySelectorAll(".player-dock").length'),1);
  assert.equal(await E('document.querySelectorAll(".player-dock button").length'),2);
  assert.ok(await E('document.getElementById("music-toggle").closest(".player-dock") === document.getElementById("change-area").closest(".player-dock")'));
  assert.ok(await E('parseFloat(getComputedStyle(document.body).fontSize)>=17 && parseFloat(getComputedStyle(document.querySelector(".intro-copy")).fontSize)>=16'));
  assert.ok(await E('parseFloat(getComputedStyle(document.querySelector(".site-header nav a")).fontSize)>=16'));
  assert.ok(await E('!getComputedStyle(document.body).fontFamily.includes("monospace")'));
  assert.ok(await E('getComputedStyle(document.querySelector(".header-right")).backgroundColor.startsWith("rgba(13, 28, 41")'));
  report('One combined bottom dock; larger sans-serif text and readable navigation');
  assert.equal(await E('document.getElementById("background-music").hasAttribute("src")'),false);
  assert.equal(await E('document.getElementById("scene-video").childElementCount'),0);
  assert.ok(!requests.some(x=>/\.(mp3|gif|webm|mp4)($|\?)/.test(x)));
  report('No audio, video, or GIF download before explicit Play');
  assert.equal(await E('document.getElementById("area-name").textContent'),'10 · MG Road');
  for(const [id,label] of [['market-gold','11 · KR Market'],['lalbagh-gold','12 · Lalbagh'],['vidhana-soudha','13 · Vidhana Soudha'],['vashi-station','14 · Vashi Station'],['mg-gold','10 · MG Road']]) {
    await click('change-area'); await until(`document.querySelector('.scene-world').dataset.ready === '${id}'`);
    assert.equal(await E('document.getElementById("area-name").textContent'),label);
    assert.equal(await E('document.getElementById("scene-video").childElementCount'),0);
  }
  report('One Change area button cycles 10 through 14 and wraps back to 10');
  await openMenu();
  assert.equal(await E('document.activeElement.id'),'quick-search');
  assert.equal(await E('document.querySelector(".scene-settings").getAttribute("role")'),'group');
  await click('motion-toggle'); await until('!document.getElementById("scene-video").paused && document.getElementById("scene-video").currentTime>.15');
  assert.equal(await E('document.getElementById("scene-video").videoWidth'),1280);
  assert.equal(await E('document.getElementById("scene-video").muted'),true);
  assert.ok(await E('Math.abs(document.getElementById("scene-video").duration-4)<.05'));
  await click('motion-toggle'); const paused=await E('document.getElementById("scene-video").currentTime'); await delay(150);
  assert.equal(await E('document.getElementById("scene-video").currentTime'),paused);
  report('Background motion remains pausable in Menu settings, not cluttering the dock');
  await E('document.getElementById("scanline-toggle").click(); document.getElementById("focus-toggle").click()');
  assert.equal(await E('document.getElementById("scanline-layer").hidden'),true);
  assert.equal(await E('document.body.classList.contains("scene-focus")'),true);
  await E('document.getElementById("scanline-toggle").click(); document.getElementById("focus-toggle").click()'); await closeMenu();
  report('Scanline and background dim controls work from Menu settings');
  for(let i=0;i<5;i++) {
    await click('change-area'); await until('document.querySelector(".scene-world").dataset.ready === document.body.dataset.scene');
    await openMenu(); await click('motion-toggle'); await until('!document.getElementById("scene-video").paused && document.getElementById("scene-video").currentTime>.12');
    if (i===2) {
      assert.equal(await E('document.getElementById("scene-video").videoWidth'),640);
      assert.ok(await E('Math.abs(document.getElementById("scene-video").duration-3)<.05'));
      assert.equal(await E('document.getElementById("scene-video").muted'),true);
      assert.equal(await E('document.getElementById("scene-video").childElementCount'),1);
      await closeMenu(); await screenshot('vidhana-hero.png'); await openMenu();
    }
    if (i===3) {
      assert.equal(await E('document.getElementById("scene-video").videoWidth'),1280);
      assert.ok(await E('Math.abs(document.getElementById("scene-video").duration-6.75)<.06'));
      assert.ok(await E('document.getElementById("scene-video").currentSrc.endsWith("vashi-station-crt.webm")'));
      assert.equal(await E('document.getElementById("scanline-layer").hidden'),true);
      await closeMenu(); await screenshot('vashi-hero.png'); await openMenu();
      await click('scanline-toggle');
      await until('!document.getElementById("scene-video").paused && document.getElementById("scene-video").currentTime>.12 && document.getElementById("scene-video").currentSrc.endsWith("vashi-station-clean.webm")');
      assert.equal(await E('document.getElementById("scanline-layer").hidden'),true);
      await click('scanline-toggle');
      await until('!document.getElementById("scene-video").paused && document.getElementById("scene-video").currentTime>.12 && document.getElementById("scene-video").currentSrc.endsWith("vashi-station-crt.webm")');
      report('Vashi 720p slow loop supports supplied CRT/clean variants without double scanlines');
    }
    await click('motion-toggle'); await closeMenu();
  }
  report('All five silent videos decode and play');
  await click('change-area'); await click('change-area'); await click('change-area'); await click('change-area'); await click('change-area');
  await until('document.querySelector(".scene-world").dataset.ready === "mg-gold"');
  assert.equal(await E('document.body.dataset.scene'),'mg-gold');
  report('Rapid background cycling keeps the final area selected');
  await click('music-toggle'); await until('!document.getElementById("background-music").paused && document.getElementById("background-music").currentTime>.15 && document.getElementById("music-status").textContent.startsWith("Playing")');
  assert.equal(await E('document.getElementById("music-label").textContent'),'Pause');
  assert.ok(await E('Math.abs(document.getElementById("background-music").duration-240)<1'));
  assert.equal(await E('document.getElementById("background-music").loop'),true);
  report('Unified Play button starts four-minute local music and changes to Pause');
  await E('document.getElementById("music-volume").value="0"; document.getElementById("music-volume").dispatchEvent(new Event("input"))');
  assert.equal(await E('document.getElementById("music-volume-value").textContent'),'0%');
  await E('document.getElementById("music-volume").value="15"; document.getElementById("music-volume").dispatchEvent(new Event("input"))');
  assert.equal(await E('document.getElementById("music-volume").getAttribute("aria-valuetext")'),'15 percent');
  await click('music-toggle'); await delay(450); assert.equal(await E('document.getElementById("background-music").paused'),true);
  const audioPosition=await E('document.getElementById("background-music").currentTime'); await delay(100);
  assert.equal(await E('document.getElementById("background-music").currentTime'),audioPosition);
  await E('document.getElementById("music-toggle").focus()'); await key('Enter'); await delay(350);
  assert.equal(await E('document.getElementById("background-music").paused'),false);
  assert.ok(await E(`document.getElementById('background-music').currentTime>${audioPosition}`));
  report('Accessible volume, audio pause, and keyboard resume preserve the playhead');
  const target=await send('Target.createTarget',{url:'about:blank'},true); await send('Target.activateTarget',{targetId:target.targetId},true);
  await send('Page.setWebLifecycleState',{state:'frozen'}); await send('Page.setWebLifecycleState',{state:'active'}); await send('Page.bringToFront'); await settle();
  assert.equal(await E('document.getElementById("background-music").paused'),true);
  await send('Target.closeTarget',{targetId:target.targetId},true);
  report('Leaving the tab pauses music; returning does not resume automatically');
  await openMenu(); await E('document.getElementById("quick-search").value="sensor"; document.getElementById("quick-search").dispatchEvent(new Event("input"))');
  assert.equal(await E('document.querySelectorAll(".quick-result").length'),1);
  await key('ArrowDown'); await key('Enter'); assert.equal(await E('document.getElementById("project-3").open'),true);
  await E('document.getElementById("quick-open").focus()'); await key('k','KeyK',2);
  assert.equal(await E('document.getElementById("quick-menu").open'),true);
  await E('document.getElementById("quick-search").value="no-result"; document.getElementById("quick-search").dispatchEvent(new Event("input"))');
  assert.equal(await E('document.getElementById("quick-empty").hidden'),false); await closeMenu();
  assert.equal(await E('document.activeElement.id'),'quick-open');
  report('Quick menu search, project opening, shortcut, empty state, and focus return');
  for(const category of ['wearables','sensing','all']) {
    await E(`document.querySelector('[data-filter="${category}"]').click()`);
    assert.equal(await E('[...document.querySelectorAll(".project")].filter(x=>!x.hidden).length'),category==='all'?4:2);
  }
  await E('document.getElementById("expand-projects").click()'); assert.ok(await E('[...document.querySelectorAll(".project-details")].every(x=>x.open)'));
  await E('document.getElementById("collapse-projects").click()'); assert.ok(await E('[...document.querySelectorAll(".project-details")].every(x=>!x.open)'));
  report('Project filters and expand/collapse controls retained');
  await E('document.getElementById("terminal").open=true; document.getElementById("terminal-input").value="skills"; document.getElementById("terminal-form").requestSubmit()');
  assert.ok(await E('document.getElementById("terminal-output").textContent.includes("Embedded C")'));
  await E('document.getElementById("terminal-input").value="<img src=x onerror=alert(1)>"; document.getElementById("terminal-form").requestSubmit()');
  assert.equal(await E('document.getElementById("terminal-output").querySelector("img")'),null);
  await E('document.getElementById("terminal").open=false');
  report('Mini terminal retained and user commands stay text-only');
  for(const section of ['home','about','projects']) {
    await E(`scrollTo({top:document.getElementById('${section}').offsetTop-document.querySelector('.site-header').offsetHeight-10,behavior:'instant'})`); await settle();
    assert.equal(await E('document.querySelector(".site-header nav [aria-current]").getAttribute("href")'),`#${section}`);
  }
  report('Larger navigation still tracks the correct one-page section');
  await E('document.getElementById("theme-toggle").click()'); assert.equal(await E('document.documentElement.dataset.theme'),'light');
  await E('document.getElementById("theme-toggle").click()'); assert.equal(await E('document.documentElement.dataset.theme'),'dark');
  report('Reading panels still support light/dark themes');
  await openMenu(); await click('motion-toggle'); await delay(100);
  await send('Emulation.setEmulatedMedia',{features:[{name:'prefers-reduced-motion',value:'reduce'}]}); await settle();
  assert.equal(await E('document.getElementById("scene-video").paused'),true);
  assert.equal(await E('document.getElementById("motion-toggle").disabled'),true);
  assert.equal(await E('document.getElementById("scene-video").style.opacity'),'0'); await closeMenu();
  await send('Emulation.setEmulatedMedia',{features:[{name:'prefers-reduced-motion',value:'no-preference'}]}); await settle();
  assert.equal(await E('document.getElementById("scene-video").paused'),true);
  report('Reduced motion forces a still background and never restarts automatically');
  await navigate(); assert.equal(await E('document.getElementById("background-music").hasAttribute("src")'),false);
  for(const width of [320,375,390,540,600,768,1024,1440,1920]) {
    await viewport(width, width<600?844:1000);
    assert.ok(await E('document.documentElement.scrollWidth<=innerWidth+1'));
    assert.ok(await E('(()=>{const r=document.querySelector(".player-dock").getBoundingClientRect();return r.left>=0&&r.right<=innerWidth+1&&r.bottom<=innerHeight&&r.height>40})()'));
    assert.ok(await E('(()=>{const a=document.querySelector(".header-right").getBoundingClientRect(),b=document.querySelector(".player-dock").getBoundingClientRect();return a.bottom<b.top})()'));
    assert.ok(await E('parseFloat(getComputedStyle(document.querySelector(".intro-copy")).fontSize)>=16'));
    assert.ok(await E('parseFloat(getComputedStyle(document.getElementById("music-toggle")).fontSize)>=15'));
    report(`Responsive ${width}px: no overflow, visible menu and bottom controls, readable fonts`);
  }
  await viewport(1440); await E('scrollTo({top:0,behavior:"instant"})'); await settle(); await screenshot('desktop.png',true); await screenshot('desktop-hero.png');
  await openMenu(); await screenshot('menu.png'); await closeMenu();
  await viewport(390,844); await E('scrollTo({top:0,behavior:"instant"})'); await settle(); await screenshot('mobile-hero.png'); await screenshot('mobile.png',true);
  await openMenu(); await screenshot('mobile-menu.png'); await closeMenu();
  report('Desktop/mobile layout and clearer menu screenshots saved');
  await send('Emulation.setScriptExecutionDisabled',{value:true}); await navigate(false);
  await send('DOM.enable'); const tree=await send('DOM.getDocument'); const summary=await send('DOM.querySelector',{nodeId:tree.root.nodeId,selector:'.project-details summary'});
  await send('DOM.focus',{nodeId:summary.nodeId});
  await send('Input.dispatchKeyEvent',{type:'rawKeyDown',key:'Enter',code:'Enter',windowsVirtualKeyCode:13});
  await send('Input.dispatchKeyEvent',{type:'char',key:'Enter',code:'Enter',text:'\r',windowsVirtualKeyCode:13});
  await send('Input.dispatchKeyEvent',{type:'keyUp',key:'Enter',code:'Enter',windowsVirtualKeyCode:13});
  const details=await send('DOM.querySelector',{nodeId:tree.root.nodeId,selector:'.project-details'});
  const attrs=await send('DOM.getAttributes',{nodeId:details.nodeId}); assert.ok(attrs.attributes.includes('open'));
  const snapshot=await send('DOMSnapshot.captureSnapshot',{computedStyles:[]}); assert.ok(snapshot.strings.some(x=>x.includes('portfolio and project links work without JavaScript')));
  report('Without JavaScript: poster and native project details work');
}
