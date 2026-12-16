import assert from 'node:assert/strict';
import {MAX_RECORDING_MS,CAPTURE_WINDOW_MS,MAX_VIDEO_EDGE,VIDEO_FRAME_RATE,VIDEO_BITS_PER_SECOND,selectRecordingType} from '../ar-recorder.js';
assert.equal(MAX_RECORDING_MS,10000);assert.ok(CAPTURE_WINDOW_MS<MAX_RECORDING_MS&&CAPTURE_WINDOW_MS>=9500);
assert.equal(MAX_VIDEO_EDGE,1920);assert.equal(VIDEO_FRAME_RATE,30);assert.equal(VIDEO_BITS_PER_SECOND,12000000);
assert.equal(selectRecordingType({isTypeSupported:()=>true}),'video/mp4');
assert.equal(selectRecordingType({isTypeSupported:t=>t==='video/mp4'}),'video/mp4');
assert.equal(selectRecordingType({isTypeSupported:t=>t==='video/webm;codecs=vp8'}),'video/webm;codecs=vp8');
assert.equal(selectRecordingType({isTypeSupported:()=>false}),null);assert.equal(selectRecordingType(null),null);
console.log('PASS 10-second maximum, encoder headroom, MP4/WebM negotiation, and unsupported capability checks');
