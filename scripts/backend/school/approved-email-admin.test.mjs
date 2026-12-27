import test from 'node:test';
import assert from 'node:assert/strict';

test('approved sender accepts verified administrators from the site and rejects other accounts', async t => {
  const previousFetch = globalThis.fetch;
  const previousDeno = globalThis.Deno;
  let handler;
  let allowed = true;
  let queueReads = 0;
  const messageId = '60000000-0000-4000-8000-000000000001';
  const providerId = '70000000-0000-4000-8000-000000000001';
  const env = {
    SUPABASE_SERVICE_ROLE_KEY: 'eyJ.fixture.key',
    SUPABASE_PUBLISHABLE_KEYS: '{"default":"sb_publishable_fixture"}',
    RESEND_API_KEY: 're_fixture',
    ASHTRA_RESEND_FROM: 'ASH-TRA <school@ash-tra.com>',
  };
  const message = {
    id: messageId, recipient: 'teacher@example.invalid', channel: 'email', category: 'transactional',
    template_key: 'enrollment_invite', status: 'approved', approved_by: 'administrator',
    approved_at: new Date().toISOString(), payload: {subject:'Teacher invitation',text:'Register'},
  };
  t.after(() => {
    globalThis.fetch = previousFetch;
    if (previousDeno === undefined) delete globalThis.Deno;
    else globalThis.Deno = previousDeno;
  });
  globalThis.Deno = { env: { get: name => env[name] }, serve: fn => { handler = fn; } };
  globalThis.fetch = async (url, options = {}) => {
    const address = String(url);
    if (address.endsWith('/auth/v1/user'))
      return Response.json({id:'80000000-0000-4000-8000-000000000001',email_confirmed_at:new Date().toISOString()});
    if (address.endsWith('/rest/v1/rpc/ashtra_school_is_admin')) return Response.json(allowed);
    if (address.includes('/rest/v1/ashtra_messages?')) {
      if (!options.method) { queueReads++; return Response.json([message]); }
      if (options.method === 'PATCH' && address.includes('status=eq.approved'))
        return Response.json([{id:messageId}]);
      return Response.json([{id:messageId}]);
    }
    if (address === 'https://api.resend.com/emails') return Response.json({id:providerId});
    throw new Error('Unexpected request ' + address);
  };
  await import('../../../supabase/functions/send-approved-email/index.ts?admin-fixture');

  const request = () => new Request('https://girhytnjqizlklfpynkk.supabase.co/functions/v1/send-approved-email', {
    method:'POST',
    headers:{Origin:'https://ash-tra.com',Authorization:'Bearer verified-session','Content-Type':'application/json'},
    body:JSON.stringify({message_id:messageId,action:'send'}),
  });
  allowed = false;
  assert.equal((await handler(request())).status,401);
  assert.equal(queueReads,0);
  allowed = true;
  const response = await handler(request());
  assert.equal(response.status,200);
  assert.equal(response.headers.get('access-control-allow-origin'),'https://ash-tra.com');
  assert.equal(queueReads,1);
});
