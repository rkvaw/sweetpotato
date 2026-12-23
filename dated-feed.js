// The public Wikimedia dated-event feed, used only for extra notes.
const interesting=/\b(?:invent\w*|patent\w*|discover\w*|scient\w*|telescope\w*|astronom\w*|mathematic\w*|experiment\w*|engineer\w*|premiere\w*|publishe\w*|first|prototype|museum\w*|novel\w*|exhibition\w*|aircraft|bicycle|satellite\w*|radio|computer\w*|conservation|railway|university|spacecraft|observatory|national park|expedition)\b/i;
const stronger=/\b(?:patent\w*|invent\w*|discover\w*|mathematic\w*|astronom\w*|experiment\w*|prototype)\b/i;
const skip=/\b(?:assassin\w*|massacre\w*|murder\w*|kill\w*|fatal\w*|battle\w*|war|bomb\w*|terror\w*|crash\w*|coup\w*|hostage\w*|earthquake\w*|tornado\w*|tsunami\w*|hurricane\w*|genocide|abuse|rape|dies|death\w*|invad\w*|eruption\w*|shooting\w*|epidemic|prison\w*|protest\w*|military|weapon\w*|election\w*|arrest\w*|lawsuit\w*|invasion\w*|ban\w*|Gregor\w* calendar|Julian calendar)\b/i;
const months=['January','February','March','April','May','June','July','August','September','October','November','December'];
const filler=new Set(['United States','United Kingdom','Soviet Union','China','Japan','NASA','England','World War II','Europe','Paris','London','New York City','Space Race','Space Shuttle program']);
const clean=(s)=>typeof s==='string'?s.replace(/\s+/g,' ').trim():'';
function topic(ev){
 const pages=Array.isArray(ev.pages)?ev.pages.slice(0,12):[];
 for(const p of pages){
  const name=clean(p?.normalizedtitle||p?.title?.replaceAll?.('_',' '));
  if(name.length>=4&&name.length<=62&&!filler.has(name)&&!/^(?:List of|File:|History of|Timeline of)/.test(name))return name;
 }
 return null;
}
export function pickLiveNotes(payload,date,bundled,thisYear){
 if(typeof date!=='string'||!/^(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])$/.test(date))return [];
 const events=payload?.events;if(!Array.isArray(events))return [];
 const years=new Set(bundled.filter(row=>row.date===date).map(row=>row.year));
 const titles=new Set(bundled.filter(row=>row.date===date).map(row=>row.title.toLowerCase()));
 const [m,d]=date.split('-').map(Number),source=`https://en.wikipedia.org/wiki/${months[m-1]}_${d}#Events`;
 const choices=[];
 for(const ev of events.slice(0,80)){
  const text=clean(ev?.text),year=ev?.year;
  if(!Number.isInteger(year)||year<1000||year>=thisYear||years.has(year)||text.length<42||text.length>190||!/[.!?]$/.test(text)||/[<>]/.test(text)||!interesting.test(text)||skip.test(text))continue;
  const title=topic(ev);if(!title||/[<>]/.test(title)||titles.has(title.toLowerCase()))continue;
  choices.push({score:Number(stronger.test(text))*2+Number(text.length<135),note:{date,year,title,text,source,dateSource:source,credit:'wikimedia'}});
 }
 choices.sort((a,b)=>b.score-a.score||b.note.year-a.note.year);
 const picked=[];
 for(const {note:n} of choices){
  if(titles.has(n.title.toLowerCase())||years.has(n.year))continue;
  titles.add(n.title.toLowerCase());years.add(n.year);picked.push(n);
  if(picked.length===8)break;
 }
 return picked;
}
export async function fetchLiveNotes(date,bundled,thisYear,send=fetch){
 if(typeof date!=='string'||!/^(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])$/.test(date))return [];
 const response=await send(`https://en.wikipedia.org/api/rest_v1/feed/onthisday/events/${date.replace('-','/')}`,{
  credentials:'omit',referrerPolicy:'no-referrer',signal:AbortSignal.timeout(4200)
 });
 if(!response.ok)throw Error('Public feed unavailable');
 return pickLiveNotes(await response.json(),date,bundled,thisYear);
}
