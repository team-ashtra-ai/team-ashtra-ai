import { test } from 'node:test';
import assert from 'node:assert/strict';
import { serviceKey, databaseHeaders } from '../../../supabase/functions/_shared/credentials.mjs';

test('Edge database credentials support both generations of Supabase keys', () => {
  const env = {SUPABASE_SERVICE_ROLE_KEY:'eyJfake.payload.test'};
  const read = name => env[name];
  assert.equal(databaseHeaders(serviceKey(read)).Authorization, 'Bearer eyJfake.payload.test');
  env.SUPABASE_SECRET_KEYS = '{"default":"sb_secret_fixture"}';
  assert.equal(serviceKey(read), 'sb_secret_fixture');
  assert.equal(databaseHeaders(serviceKey(read)).Authorization, undefined);
  env.ASHTRA_SUPABASE_SECRET_KEY = 'custom';
  assert.equal(serviceKey(read),'custom');
  assert.throws(()=>databaseHeaders(serviceKey(()=>undefined)));
});

test('actual TypeScript intake entrypoint keeps provider gates and verifies hostname before database writes', async t => {
  const env = {SUPABASE_URL:'https://example.supabase.co', SUPABASE_SECRET_KEYS:'{"default":"sb_secret_fixture"}'};
  let handle, hostname='elsewhere.invalid', action='student_intake', success=true, writes=0;
  const previous = globalThis.fetch;
  t.after(()=>{globalThis.fetch=previous;delete globalThis.Deno});
  globalThis.Deno={env:{get:name=>env[name]},serve:fn=>{handle=fn}};
  globalThis.fetch=async(url,opts)=>{
    if(String(url).includes('challenges.cloudflare.com')) return Response.json({success,hostname,action});
    assert.equal(new URL(url).hostname,'example.supabase.co');
    assert.equal(opts.headers.apikey,'sb_secret_fixture');
    assert.equal(opts.redirect,'error');
    writes++;
    return new Response(null,{status:201});
  };
  await import('../../../supabase/functions/intake/index.ts');
  const request=source=>handle(new Request('https://example.invalid/',{
    method:'POST',headers:{Origin:'https://ash-tra.com','Content-Type':'application/json'},
    body:JSON.stringify({source,submission_id:crypto.randomUUID(),turnstile_token:'fixture-proof',
      fields:{'full-name':'Sample Student',email:'test@example.invalid','privacy-consent':'Yes',
       'meeting-language':'en','teacher-id':crypto.randomUUID(),'programme-key':'ielts',
       'lesson-start':'2030-01-07T10:00:00.000Z',topic:'lesson'}})
  }));
  assert.equal((await request('contact')).status,503);
  env.TURNSTILE_SECRET_KEY='fixture';
  assert.equal((await request('contact')).status,403);
  hostname='www.ash-tra.com';
  assert.equal((await request('contact')).status,403);
  hostname='ash-tra.com';
  action='other_action';
  assert.equal((await request('contact')).status,403);
  action='student_intake';
  success=false; // Siteverify rejects expired or consumed tokens.
  assert.equal((await request('contact')).status,403);
  success=true;
  assert.equal((await request('lesson')).status,503);
  env.ASHTRA_STRIPE_TEST_BOOKING_ENABLED='true';
  env.ASHTRA_STRIPE_TEST_KEY='sk_live_fixture';
  env.ASHTRA_STRIPE_TEST_SIGNING_SECRET='whsec_fixture';
  assert.equal((await request('lesson')).status,503);
  assert.equal(writes,0);
  assert.equal((await request('contact')).status,202);
  assert.equal(writes,1);
});
