import test from 'node:test';
import assert from 'node:assert/strict';
import {screenSession} from '../../../assets/js/lesson-room.mjs';

function fixture() {
  const track={stop(){this.stopped=true;}};
  const capture={getTracks:()=>[track],getVideoTracks:()=>[track]};
  const sent=[], previews=[];
  const sender={replaceTrack:async t=>{sent.push(t);}};
  const camera={enabled:false};
  return {capture,track,sent,previews,sender,camera};
}
test('late screen picker after reconnect stops the old capture and cannot affect a new share',async()=>{
  const a=fixture(), b=fixture();
  let finish, count=0;
  const s=screenSession(()=>++count===1?new Promise(resolve=>{finish=resolve;}):b.capture,()=>{},assert.fail);
  const pending=s.toggle(a.sender,a.camera);
  await s.toggle(a.sender,a.camera);
  assert.equal(count,1);
  await s.cancel();
  await s.toggle(b.sender,b.camera);
  finish(a.capture);
  await pending;
  assert.equal(a.track.stopped,true);
  assert.deepEqual(a.sent,[]);
  assert.deepEqual(b.sent,[b.track]);
  assert.ok(!b.track.stopped);
  await s.cancel();
});
test('browser stop immediately releases capture and restores the same disabled camera',async()=>{
  const {capture,track,sent,previews,sender,camera}=fixture();
  const s=screenSession(()=>capture,value=>previews.push(value),assert.fail);
  await s.toggle(sender,camera);
  track.onended();
  assert.equal(track.stopped,true);
  assert.deepEqual(sent,[track,camera]);
  assert.equal(camera.enabled,false);
  assert.deepEqual(previews,[capture,null]);
});
