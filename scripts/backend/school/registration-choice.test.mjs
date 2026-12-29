import test from 'node:test';
import assert from 'node:assert/strict';
import {lessonPreference} from '../../../assets/js/lesson-availability.mjs';

const now=Date.UTC(2026,11,29);
const base={view:'credits',teacher:'11111111-1111-4111-8111-111111111111',
  programme:'celpe',start:new Date(now+3600000).toISOString()};
test('both schools carry only public coordinates into Campus',()=>{
  for (const programme of ['celpe','ielts-preparation']) {
    const choice={...base,programme};
    const result=lessonPreference({...choice,code:'private',order:'other',redirect:'https://example.invalid'},now);
    assert.deepEqual(Object.fromEntries(new URLSearchParams(result)),choice);
    assert.equal(lessonPreference(result,now),result);
  }
});
test('invalid, incomplete and expired preferences are ignored',()=>{
  for (const change of [{view:'admin'},{teacher:'x'},{programme:'constructor'},{start:'bad'},
      {start:new Date(now).toISOString()}]) assert.equal(lessonPreference({...base,...change},now),'');
  assert.equal(lessonPreference(undefined,now),'');
});

import {registrationPath} from '../../../assets/js/lesson-availability.mjs';
test('device handoff and resend paths drop all verification and checkout data',()=>{
  const choice={...base,code:'secret',access_token:'private',order:'example',setup:'code',email:'student'};
  assert.equal(registrationPath(choice,true,now),'/portal/register/?'+new URLSearchParams(base)+'&lang=pt');
  assert.equal(registrationPath(choice,false,now+3600000),'/portal/register/');
  assert.equal(registrationPath('redirect=https://example.invalid',true,now),'/portal/register/?lang=pt');
});
