import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {localDay,selectDaily,photoPath,visitorBadgeURL} from '../field-notes.js';
const data=JSON.parse(await readFile(new URL('../on-this-day.json',import.meta.url),'utf8'));
assert.equal(data.length,407);assert.equal(new Set(data.map(x=>x.date)).size,366);
assert.equal(new Set(data.map(x=>x.title)).size,407);
for(let i=0;i<366;i++){
 const day=new Date(2024,0,i+1,12),v=selectDaily(data,day);
 assert.ok(v.exact,`${day} did not have an exact note`);assert.equal(v.note.date,localDay(day));
}
for(const row of data){
 assert.match(row.date,/^\d{2}-\d{2}$/);assert.equal(new Date(`${row.year}-${row.date}T12:00:00Z`).toISOString().slice(5,10),row.date);
 assert.match(row.dateSource,/^https:\/\/en\.wikipedia\.org\/wiki\/.+#Events$/);
 assert.equal(new URL(row.source).protocol,'https:');assert.ok(row.text.length>30&&row.text.length<=205);
}
assert.equal(data.filter(x=>x.credit==='wikimedia').length,307);
assert.equal(selectDaily(data,new Date(2026,11,23)).note.date,'12-23');
assert.equal(selectDaily(data,new Date(2026,0,2)).note.date,'01-02');
assert.equal(selectDaily([{date:'12-25'}],new Date(2026,0,1)).exact,false);
assert.equal(photoPath('assets/photo-pocket/lineup.jpg'),'assets/photo-pocket/lineup.jpg');
for(const s of ['../file.jpg','https://example.com/img.jpg','assets/photo-pocket/unsafe.svg','assets/photo-pocket/../a.pdf','assets/photo-pocket/a%2fb.jpg'])assert.equal(photoPath(s),null);
const live=visitorBadgeURL(new URL('https://rkvaw.github.io/sweetpotato/?view=1#home'));
assert.match(live,/^https:\/\/hits\.sh\/rkvaw\.github\.io\/sweetpotato\.svg\?/);
assert.equal(visitorBadgeURL(new URL('https://rkvaw.github.io/sweetpotato/index.html')),live);
assert.equal(new URL(live).searchParams.get('label'),'Visits');
for(const url of ['https://rkvaw.github.io/unrelated/','http://127.0.0.1:8000/sweetpotato/','https://rkvaw.github.io.not-real.com/sweetpotato/'])assert.equal(visitorBadgeURL(new URL(url)),null);
console.log('PASS 407 sourced notes and exact selection for all 366 local dates; safe photo paths and one canonical live counter.');
