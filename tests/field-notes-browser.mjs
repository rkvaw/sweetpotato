import assert from 'node:assert/strict';
import {spawn} from 'node:child_process';
import {once} from 'node:events';
import {createServer} from 'node:http';
import {readFile,mkdtemp,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join,resolve,sep,extname} from 'node:path';
import {fileURLToPath} from 'node:url';
const root=resolve(fileURLToPath(new URL('../',import.meta.url)));
const mime={'.js':'text/javascript','.mjs':'text/javascript','.css':'text/css','.html':'text/html','.json':'application/json','.png':'image/png'};
const fakeDate=`const RealDate=Date; globalThis.Date=class extends RealDate {constructor(...args){super(...(args.length?args:[2026,location.pathname.includes('archive')?0:11,location.pathname.includes('archive')?2:23,12]));}};
const request=window.fetch.bind(window);window.wikiCalls=[];window.wikiSettled=false;
window.fetch=async (url,opts)=>{
 if(!String(url).startsWith('https://en.wikipedia.org/api/'))return request(url,opts);
 window.wikiCalls.push(String(url));await new Promise(r=>setTimeout(r,140));window.wikiSettled=true;
 if(location.pathname==='/archive')return new Response('',{status:503});
 return Response.json({events:[{year:1901,text:'Scientists demonstrate a new telescope designed for observing the far side of a mountain.',pages:[{normalizedtitle:'Fixture telescope'}]}, {year:1902,text:'Engineers patent a prototype radio suitable for transmitting signals across an island.',pages:[{normalizedtitle:'Fixture radio'}]}]});
};`;
const checker=`import {setupCounter} from '/field-notes.js?v=37';const $=id=>document.getElementById(id);const wait=ms=>new Promise(ok=>setTimeout(ok,ms));
for(let i=0;i<90&&$('daily-actions').hidden;i++)await wait(25);
const before=$('daily-date').textContent,head=$('daily-headline').textContent;const source=$('daily-source').href;
for(let i=0;i<70&&!window.wikiSettled;i++)await wait(25);
await wait(35);
const retained=$('daily-headline').textContent===head;
const more=$('daily-more-today'),liveVisible=!more.hidden;
let bonus,bonusHead,nextBonus,bonusSource,liveCredit;
if(liveVisible){more.click();bonus=$('daily-date').textContent;bonusHead=$('daily-headline').textContent;bonusSource=$('daily-source').href;liveCredit=!$('daily-credit').hidden;more.click();nextBonus=$('daily-headline').textContent;$('daily-reset').click();}
const returned=$('daily-date').textContent===before;
$('daily-next').click();const after=$('daily-date').textContent,swapped=$('daily-headline').textContent!==head;
$('daily-reset').click();const back=$('daily-date').textContent===before;
for(let i=0;i<50&&document.getElementById('fixture-gallery')&&$('field-gallery').hidden;i++)await wait(25);
const badge=$('visitor-badge'),previewNoHit=!badge.getAttribute('src');let requested='';
const descriptor=Object.getOwnPropertyDescriptor(HTMLImageElement.prototype,'src');
Object.defineProperty(badge,'src',{set(v){requested=v;descriptor.set.call(this,location.pathname==='/exact'?'/mock-badge.svg':'/404-for-badge.svg');}});
setupCounter(new URL('https://rkvaw.github.io/sweetpotato/'));
for(let i=0;i<60&&!$('visitor-status').hidden&&$('visitor-status').textContent.startsWith('Loading');i++)await wait(25);
await fetch('/result',{method:'POST',body:JSON.stringify({before,after,swapped,back,source,retained,liveVisible,bonus,bonusHead,nextBonus,bonusSource,liveCredit,returned,wikiCalls:window.wikiCalls,count:$('daily-count').textContent,visitor:!badge.hidden,previewNoHit,requested,statusHidden:$('visitor-status').hidden,status:$('visitor-status').textContent,gallery:$('field-gallery').hidden,items:$('field-gallery-items').children.length,alt:$('field-gallery-items').querySelector('img')?.alt,within:document.documentElement.scrollWidth<=innerWidth+1,visible:getComputedStyle($('daily-actions')).display!=='none'})});`;
let resolveResult;
const server=createServer(async(req,res)=>{try{
 const u=new URL(req.url,'http://localhost');
 const reply=(type,body)=>res.writeHead(200,{'Content-Type':type}).end(body);
 if(u.pathname==='/result'&&req.method==='POST'){let s='';for await(const c of req){s+=c;if(s.length>10000)throw Error('too long');}res.writeHead(204).end();resolveResult(JSON.parse(s));return;}
 if(u.pathname==='/mock-badge.svg')return reply('image/svg+xml','<svg xmlns="http://www.w3.org/2000/svg" width="65" height="20"><rect width="65" height="20" fill="tan"/><text x="3" y="15">Visits 3</text></svg>');
 if(u.pathname==='/mock-now.js')return reply(mime['.js'],fakeDate);
 if(u.pathname==='/test-check.js')return reply(mime['.js'],checker);
 if(['/exact','/archive'].includes(u.pathname)){
  const html=await readFile(join(root,'index.html'),'utf8');
  return reply(mime['.html'],html.replace('</head>','<script src="/mock-now.js"></script></head>').replace('</body>',`${u.pathname==='/archive'?'<span id="fixture-gallery" hidden></span>':''}<script type="module" src="/test-check.js"></script></body>`));
 }
 // Gallery smoke uses the existing, local object-test image, not personal imagery.
 if(u.pathname==='/field-notes-config.json'&&req.headers.referer?.endsWith('/archive'))return reply(mime['.json'],JSON.stringify({gallery:[{file:'assets/photo-pocket/workbench.png',title:'Bench',alt:'A sample workbench scene'},{file:'assets/photo-pocket/notes.pdf',title:'Notes'},{file:'javascript:alert(1)',title:'Skip'}]}));
 if(u.pathname==='/assets/photo-pocket/workbench.png')return reply(mime['.png'],await readFile(join(root,'ar-object/assets/sample.png')));
 const p=resolve(root,'.'+u.pathname);if(!p.startsWith(root+sep))throw Error('outside fixture');
 reply(mime[extname(p)]||'application/octet-stream',await readFile(p));
}catch{res.writeHead(404).end();}});
await new Promise(ok=>server.listen(0,'127.0.0.1',ok));
try{
 for(const [page,size] of [['exact','1060,860'],['archive','375,820']]){
  const temp=await mkdtemp(join(tmpdir(),'journal35-'));let child,timer,stderr='';
  try{
   const path=`http://127.0.0.1:${server.address().port}/${page}`;
   const flags=['--headless',`--window-size=${size}`,'--disable-background-networking','--disable-component-update','--disable-sync','--disable-dev-shm-usage','--no-first-run',`--user-data-dir=${temp}`];
   if(process.env.AR_CHROME_NO_SANDBOX==='1')flags.push('--no-sandbox');
   const result=new Promise((ok,no)=>{resolveResult=ok;timer=setTimeout(()=>no(Error(`Timeout (${page}): ${stderr}`)),12000);});
   child=spawn(process.env.AR_CHROME||'chromium',[...flags,path],{stdio:['ignore','ignore','pipe']});
   child.stderr.on('data',d=>stderr=(stderr+d).slice(-1800));
   const r=await Promise.race([result,once(child,'error').then(([e])=>{throw e;})]);
   assert.ok(r.swapped&&r.back&&r.retained&&r.returned&&r.previewNoHit&&r.within&&r.visible,JSON.stringify(r));assert.equal(r.count,'407 notes');assert.match(r.requested,/^https:\/\/hits\.sh\/rkvaw\.github\.io/);
   assert.equal(new URL(r.source).protocol,'https:');
   if(page==='exact'){
    assert.match(r.before,/^Happened on this day · 23 December/);assert.ok(r.gallery&&r.visitor&&r.statusHidden);
    assert.ok(r.liveVisible&&r.liveCredit);assert.match(r.bonus,/^Also on this day · 23 December/);
    assert.notEqual(r.bonusHead,r.nextBonus);assert.equal(r.bonusSource,'https://en.wikipedia.org/wiki/December_23#Events');
    assert.deepEqual(r.wikiCalls,['https://en.wikipedia.org/api/rest_v1/feed/onthisday/events/12/23']);
   }else{
    assert.match(r.before,/^Happened on this day · 2 January/);assert.equal(r.items,2);assert.equal(r.alt,'A sample workbench scene');assert.ok(!r.gallery&&!r.visitor&&!r.liveVisible);assert.equal(r.status,'Visit count unavailable.');
    assert.deepEqual(r.wikiCalls,['https://en.wikipedia.org/api/rest_v1/feed/onthisday/events/01/02']);
   }
   assert.match(r.after,/^From the archive/);console.log('PASS browser',page,JSON.stringify(r));
  }finally{clearTimeout(timer);if(child){const closed=child.exitCode!==null?Promise.resolve():once(child,'close');child.kill();await closed;}await rm(temp,{force:true,recursive:true});}
 }
}finally{await new Promise(ok=>server.close(ok));}
