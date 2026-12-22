// Isolated browser smoke. Reference recordings are never served or bundled.
import assert from 'node:assert/strict';
import {spawn} from 'node:child_process';
import {createServer} from 'node:http';
import {readFile,mkdtemp,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join,resolve,extname,sep} from 'node:path';
import {fileURLToPath} from 'node:url';
const root=fileURLToPath(new URL('../',import.meta.url)), fixture=process.env.AR_FIXTURES;
const mime={'.js':'text/javascript','.mjs':'text/javascript','.wasm':'application/wasm','.html':'text/html','.png':'image/png','.jpg':'image/jpeg'};
let done;const result=new Promise(ok=>done=ok);
const calls=[];
const server=createServer(async(req,res)=>{try{
 const u=new URL(req.url,'http://localhost');calls.push(u.pathname);
 if(req.method==='POST'&&u.pathname==='/result'){let s='';for await(const c of req){s+=c;if(s.length>16000)throw Error('large result');}res.writeHead(204).end();done(JSON.parse(s));return;}
 if(u.pathname==='/'){const html=await readFile(join(root,'index.html'),'utf8');res.writeHead(200,{'Content-Type':'text/html'}).end(html.replace('</body>','<script type="module" src="/tests/fixture-v33.mjs"></script></body>'));return;}
 const base=resolve(root),path=resolve(base,'.'+u.pathname);
 if(!path.startsWith(base+sep))throw Error('outside root');
 const test=fixture&&['/face.png','/hand.jpg'].includes(u.pathname);
 const file=await readFile(test?join(fixture,u.pathname.slice(1)):path);
 res.writeHead(200,{'Content-Type':mime[extname(path)]||'application/octet-stream'}).end(file);
}catch{res.writeHead(404).end();}});
await new Promise(ok=>server.listen(0,'127.0.0.1',ok));
const temp=await mkdtemp(join(tmpdir(),'ar31-'));let child,timer,err='';
try{
 const flags=['--headless','--window-size=1024,768','--no-first-run','--autoplay-policy=no-user-gesture-required','--disable-background-networking','--disable-component-update','--disable-sync','--disable-dev-shm-usage','--enable-unsafe-swiftshader','--use-angle=swiftshader'];
 if(process.env.AR_CHROME_NO_SANDBOX==='1')flags.push('--no-sandbox');
 if(process.argv.includes('--phone'))flags.push('--user-agent=Mozilla/5.0 (Linux; Android 14; Pixel 7) AppleWebKit/537.36 Chrome/131.0.0.0 Mobile Safari/537.36','--window-size=430,850');
 child=spawn(process.env.AR_CHROME||'chromium',[...flags,`--user-data-dir=${temp}`,`http://127.0.0.1:${server.address().port}/?landmarks=${fixture?1:0}`],{stdio:['ignore','ignore','pipe']});
 child.stderr.on('data',b=>err=(err+b).slice(-1800));
 const deadline=new Promise((_,no)=>{timer=setTimeout(()=>no(Error('Browser test timed out: '+err+' '+JSON.stringify(calls))),42000);child.once('error',no);});
 const r=await Promise.race([result,deadline]);console.log(JSON.stringify(r));assert.ok(!r.error,r.error);
 assert.equal(r.version,'v0.0.33');assert.ok(r.pixels&&r.calm&&r.returns&&r.closed&&r.locked&&r.localized&&r.localPixels&&r.released);assert.equal(r.requests,1);
 if(fixture){assert.ok(r.face&&r.hand&&r.cleared,'real landmark models both respond and release');}
 assert.equal(calls.some(s=>s.endsWith('.onnx')),false);
 if(!fixture)assert.equal(calls.some(s=>s.endsWith('.task')||s.endsWith('.wasm')),false);
}finally{clearTimeout(timer);child?.kill();await new Promise(ok=>server.close(ok));await rm(temp,{recursive:true,force:true}).catch(()=>{});}
