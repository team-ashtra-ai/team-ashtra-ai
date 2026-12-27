import test from 'node:test';
import assert from 'node:assert/strict';
import {onRequestPost} from '../../../functions/api/session.js';

const call = (action, origin='https://ash-tra.com') => onRequestPost({request:
  new Request('https://ash-tra.com/api/session',{method:'POST',
    headers:{origin,'Content-Type':'application/json',cookie:'__Host-ashtra-admin=synthetic_refresh'},
    body:JSON.stringify({action,area:'admin',refresh:'synthetic_refresh'})})});

test('Remembered sessions use a host-only cookie and reject cross-origin writes',async()=>{
  assert.equal((await call('save','https://example.invalid')).status,403);
  const result=await call('save');
  assert.match(result.headers.get('set-cookie'),/^__Host-ashtra-admin=synthetic_refresh; Path=\/; HttpOnly; Secure; SameSite=Strict; Max-Age=604800$/);
  assert.equal(result.headers.get('cache-control'),'private, no-store');
  assert.match((await call('clear')).headers.get('set-cookie'),/Max-Age=0$/);
});
test('Refresh rotates the cookie without returning its contents to JavaScript',async t=>{
  t.mock.method(globalThis,'fetch',async (url,options)=>{
    assert.equal(new URL(url).hostname,'girhytnjqizlklfpynkk.supabase.co');
    assert.equal(JSON.parse(options.body).refresh_token,'synthetic_refresh');
    return Response.json({access_token:'mock',expires_in:3600,refresh_token:'synthetic_rotated'});
  });
  const result=await call('resume');
  assert.deepEqual(await result.json(),{access_token:'mock',expires_in:3600});
  assert.match(result.headers.get('set-cookie'),/synthetic_rotated/);
});
