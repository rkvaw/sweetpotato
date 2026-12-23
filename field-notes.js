import {fetchLiveNotes} from './dated-feed.js?v=37';
const $=id=>document.getElementById(id);
const months=['January','February','March','April','May','June','July','August','September','October','November','December'];
const keyDate=(m,d)=>`${String(m).padStart(2,'0')}-${String(d).padStart(2,'0')}`;
export const localDay=(now=new Date())=>keyDate(now.getMonth()+1,now.getDate());
export function selectDaily(notes,now=new Date()){
 const today=localDay(now),exact=notes.filter(n=>n.date===today);
 if(exact.length)return {note:exact[(now.getFullYear()-2000+exact.length*10000)%exact.length],exact:true};
 const days=[...new Set(notes.map(n=>n.date))].sort();
 const closest=days.findLast(d=>d<today)||days.at(-1);
 return {note:notes.find(n=>n.date===closest),exact:false};
}
function dateLabel(date){const [m,d]=date.split('-').map(Number);return `${d} ${months[m-1]}`;}
async function readJSON(path){const r=await fetch(new URL(path,import.meta.url),{credentials:'same-origin'});if(!r.ok)throw Error('File unavailable');return r.json();}
export function photoPath(path){return typeof path==='string'&&/^assets\/photo-pocket\/(?:[a-z\d_-]+\/)*[a-z\d_-]+\.(?:avif|webp|jpe?g|png|gif|pdf|txt|csv|json|zip)$/i.test(path)?path:null;}
export function visitorBadgeURL(location){
 if(location.origin!=='https://rkvaw.github.io'||!['/sweetpotato','/sweetpotato/','/sweetpotato/index.html'].includes(location.pathname))return null;
 return 'https://hits.sh/rkvaw.github.io/sweetpotato.svg?style=flat-square&label=Visits&color=77543e';
}
function setupNotes(notes){
 if(!Array.isArray(notes)||!notes.length)return;
 let lastDay='',current,exploring=false,todayExtras=[],nextToday=0;
 const more=$('daily-more-today');
 function applyExtras(items){
  todayExtras=items;nextToday=0;more.hidden=!items.length;
  more.title=items.length?`${items.length} more notes for today`:'';
 }
 function fetchToday(now){
  const day=localDay(now);
  applyExtras([]);
  // Request only today's month/day, once per page per calendar date. The existing
  // note is already visible, and a late result must not replace the reader's note.
  fetchLiveNotes(day,notes,now.getFullYear()).then(items=>{
   if(lastDay===day&&localDay()===day)applyExtras(items);
  }).catch(()=>{});
 }
 function show(note,label){
  $('daily-date').textContent=`${label} · ${dateLabel(note.date)} ${note.year}`;
  $('daily-headline').textContent=note.title;$('daily-fact').textContent=note.text;
  $('daily-source').href=note.credit==='wikimedia'?note.dateSource:note.source;
  $('daily-credit').hidden=note.credit!=='wikimedia';
  $('daily-reset').hidden=!exploring;$('daily-actions').hidden=false;
 }
 function today(){
  const now=new Date(),{note,exact}=selectDaily(notes,now);
  const changed=localDay(now)!==lastDay;
  lastDay=localDay(now);current=note;exploring=false;
  if(changed)fetchToday(now);
  show(note,exact?'Happened on this day':`No entry for ${dateLabel(lastDay)} · From the archive`);
 }
 $('daily-count').textContent=`${notes.length} notes`;$('daily-count').hidden=false;today();
 more.addEventListener('click',()=>{
  if(!todayExtras.length)return;
  current=todayExtras[nextToday++%todayExtras.length];exploring=true;show(current,'Also on this day');
 });
 $('daily-next').addEventListener('click',()=>{
  const pool=notes.filter(n=>n!==current);
  if(!pool.length)return;
  current=pool[Math.floor(Math.random()*pool.length)];exploring=true;show(current,'From the archive');
 });
 $('daily-reset').addEventListener('click',()=>{today();$('daily-next').focus();});
 const refresh=()=>{if(localDay()!==lastDay)today();};
 window.addEventListener('pageshow',refresh);document.addEventListener('visibilitychange',()=>{if(!document.hidden)refresh();});
 window.setInterval(refresh,60000);
}
function setupGallery(entries){
 if(!Array.isArray(entries))return;
 const list=$('field-gallery-items');let total=0;
 for(const item of entries.slice(0,24)){
  const path=photoPath(item?.file);if(!path||typeof item.title!=='string'||!item.title.trim())continue;
  const li=document.createElement('li'),link=document.createElement('a');
  const title=item.title.slice(0,120);link.href=new URL(path,import.meta.url);
  if(/\.(?:avif|webp|jpe?g|png|gif)$/i.test(path)){
   if(typeof item.alt!=='string'||!item.alt.trim())continue;
   const figure=document.createElement('figure'),image=document.createElement('img'),caption=document.createElement('figcaption');
   image.alt=item.alt.slice(0,200);image.src=link.href;image.loading='lazy';image.decoding='async';
   link.append(image);caption.textContent=title;figure.append(link,caption);li.append(figure);
  }else{link.download='';link.textContent=`${title} (download)`;li.append(link);}
  list.append(li);total++;
 }
 $('field-gallery').hidden=!total;
}
export function setupCounter(location=window.location){
 const url=visitorBadgeURL(location);if(!url)return;
 const badge=$('visitor-badge'),status=$('visitor-status');
 status.textContent='Loading visits…';
 badge.addEventListener('load',()=>{badge.hidden=false;status.hidden=true;},{once:true});
 badge.addEventListener('error',()=>{status.textContent='Visit count unavailable.';},{once:true});
 badge.src=url;
}
if(typeof document!=='undefined'){
 readJSON('./on-this-day.json').then(setupNotes).catch(()=>{$('daily-fact').textContent='The dated notes are unavailable right now.';});
 readJSON('./field-notes-config.json').then(config=>setupGallery(config.gallery)).catch(()=>{});
 setupCounter();
}
