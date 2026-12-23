import assert from 'node:assert/strict';
import {fetchLiveNotes,pickLiveNotes} from '../dated-feed.js';
const ev=(year,title,text)=>({year,text,pages:[{normalizedtitle:title}]});
const data={events:[ev(1947,'Transistor','Scientists demonstrate a transistor at a laboratory on this very day.'),
 ev(1901,'A radio prototype','Engineers demonstrate a prototype radio for an audience in another country.'),
 ev(1902,'A radio prototype','Engineers patent a radio prototype intended for travelling performers.'),
 ev(1903,'A telescope','Astronomers discover a new way to align a telescope with the stars.'),
 ev(1937,'War','Scientists discover something important during a terrible war.'),
 ev(1904,'<script>','Engineers invent a new machine to restore damaged paintings.'),
 ev(2026,'A current event','Scientists demonstrate a telescope that can swivel around in the early night.'),
 ev(1905,'Bad text','<img> Scientists demonstrate a telescope that can swivel across a courtyard.'),
 ev(1906,'Short','First telescope.'),null]};
const bundled=[{date:'12-23',year:1947,title:'A tiny switch'},{date:'12-22',year:1901,title:'Another note'}];
const actual=pickLiveNotes(data,'12-23',bundled,2026);
assert.deepEqual(actual.map(x=>x.year).sort(),[1902,1903]);
assert.ok(actual.every(x=>x.date==='12-23'&&x.source==='https://en.wikipedia.org/wiki/December_23#Events'&&x.credit==='wikimedia'));
const many={events:Array.from({length:22},(_,i)=>ev(1800+i,`Telescope ${i}`,'Scientists demonstrate a prototype telescope that can pivot along a fixed track.'))};
assert.equal(pickLiveNotes(many,'12-23',[],2026).length,8);
assert.deepEqual(pickLiveNotes({events:{}},'12-23',[],2026),[]);assert.deepEqual(pickLiveNotes(data,'bad',[],2026),[]);
const fixture=async (url,opts)=>{assert.equal(url,'https://en.wikipedia.org/api/rest_v1/feed/onthisday/events/12/23');assert.equal(opts.credentials,'omit');assert.equal(opts.referrerPolicy,'no-referrer');assert.ok(opts.signal instanceof AbortSignal);return new Response(JSON.stringify(data));};
assert.deepEqual(await fetchLiveNotes('12-23',bundled,2026,fixture),actual);
await assert.rejects(fetchLiveNotes('12-23',bundled,2026,async()=>new Response('',{status:503})),/unavailable/);
console.log('PASS today-only Wikimedia request, topic filtering, deduplication, credits, cap and error handling');
