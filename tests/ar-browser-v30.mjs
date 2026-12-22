// Real bundled model smoke test with generated camera frames; localhost only.
import assert from 'node:assert/strict';
import {createServer} from 'node:http';
import {spawn} from 'node:child_process';
import {readFile,mkdtemp,rm} from 'node:fs/promises';
import {resolve,extname,sep} from 'node:path';
import {tmpdir} from 'node:os';
import {fileURLToPath} from 'node:url';
const base=resolve(fileURLToPath(new URL('../',import.meta.url))), results=[];
const chrome=process.env.AR_CHROME||'chromium';
const mime={'.js':'text/javascript','.mjs':'text/javascript','.css':'text/css','.html':'text/html','.wasm':'application/wasm','.png':'image/png'};
const server=createServer(async (req,res)=>{try{
 const url=new URL(req.url,'http://localhost'),path=resolve(base,'.'+url.pathname);
 if(req.method==='POST'&&url.pathname==='/result'){
  let raw='';for await(const chunk of req){raw+=chunk;if(raw.length>20000)throw Error('oversized result');}
  results.push(JSON.parse(raw));res.writeHead(204).end();return;
 }
 if(!path.startsWith(base+sep))throw Error('invalid path');
 if(url.pathname.startsWith('/fixtures/')){const file=await readFile(resolve(base,'../research/fixtures',url.pathname.split('/').at(-1)));res.writeHead(200,{'Content-Type':url.pathname.endsWith('.png')?'image/png':'image/jpeg'}).end(file);return;}
 if(url.pathname==='/smoke.html'){
  const html=await readFile(resolve(base,'index.html'),'utf8');res.writeHead(200,{'Content-Type':'text/html'}).end(html.replace('</body>','<script type="module" src="/tests/smoke-fixture.mjs"></script></body>'));return;
 }
 const data=await readFile(path);res.writeHead(200,{'Content-Type':mime[extname(path)]||'application/octet-stream'}).end(data);
}catch{res.writeHead(404).end();}});
await new Promise(ok=>server.listen(0,'127.0.0.1',ok));
const profile=await mkdtemp(resolve(tmpdir(),'ar-chrome-'));
let child;
try{
 const origin=`http://127.0.0.1:${server.address().port}`;
 const extra=process.env.AR_CHROME_NO_SANDBOX==='1'?['--no-sandbox']:[];
 const mobile=process.argv.includes('--phone');
 if(mobile)extra.push('--user-agent=Mozilla/5.0 (Linux; Android 14; Pixel 7) AppleWebKit/537.36 Chrome/131.0.0.0 Mobile Safari/537.36');
 child=spawn(chrome,[...extra,'--no-first-run','--disable-background-networking','--disable-component-update','--disable-sync','--disable-dev-shm-usage','--enable-unsafe-swiftshader','--use-angle=swiftshader',`--user-data-dir=${profile}`,mobile?'--window-size=412,880':'--window-size=800,700',origin+'/smoke.html?case='+encodeURIComponent(process.env.AR_FIXTURE||'sample')],{stdio:['ignore','ignore','pipe']});
 const result=await new Promise((ok,no)=>{
   let errors=''; child.stderr.on('data',b=>errors=(errors+b).slice(-2800));
   const timer=setTimeout(()=>{clearInterval(monitor);no(Error('Smoke timeout: '+JSON.stringify(results)+' '+errors));},35000);
   const monitor=setInterval(()=>{if(results.some(r=>r.done)){clearInterval(monitor);clearTimeout(timer);ok(results.at(-1));}},100);
   child.on('error',e=>{clearInterval(monitor);clearTimeout(timer);no(e);});
 });
 console.log(JSON.stringify(result));
 const label=result.acquired.label?.split(' · ')[0];
 if(process.env.AR_EXPECT==='none')assert.ok(!result.painted&&result.remainedClear&&!result.error,JSON.stringify(result));
 else {
  assert.ok(result.painted&&result.lost&&result.remainedClear&&!result.error,JSON.stringify(result));
  assert.equal(result.version,'v0.0.30');assert.ok(result.locked,'real silhouette was applied');
  if(!process.env.AR_FIXTURE)assert.ok(result.followed,'tracked silhouette follows synthetic movement');
  if(process.env.AR_EXPECT)assert.ok(process.env.AR_EXPECT.split(',').includes(label),`Unexpected target: ${label}`);
 }
 assert.ok(result.stopped,'closing the dialog stops the source');
}finally{if(child){const closed=child.exitCode!==null?Promise.resolve():new Promise(ok=>child.once('close',ok));child.kill();await closed;}await new Promise(ok=>server.close(ok));await rm(profile,{recursive:true,force:true}).catch(()=>{});}
