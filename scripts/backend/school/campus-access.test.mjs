import { test } from 'node:test';
import assert from 'node:assert/strict';

test('Campus account activation binds a separate email proof, cannot reset existing users and never returns credentials', async (t) => {
  const previous = globalThis.fetch;
  t.after(() => {
    globalThis.fetch = previous;
    delete globalThis.Deno;
  });
  const vars = {
    SUPABASE_URL: 'https://example.invalid',
    SUPABASE_SERVICE_ROLE_KEY: 'eyJfixture',
    RESEND_API_KEY: 'private',
    ASHTRA_STRIPE_LIVE_KEY: 'rk_live_fixture',
    ASHTRA_STRIPE_LIVE_SIGNING_SECRET: 'whsec_production',
    ASHTRA_STRIPE_TEST_SIGNING_SECRET: 'whsec_sandbox',
  };
  let handle,
    admin = false,
    exists = false;
  globalThis.Deno = { serve: (fn) => (handle = fn), env: { get: (k) => vars[k] } };
  const claim = crypto.randomUUID(),
    email = 'user@example.invalid';
  let writes = 0, reads = 0;
  globalThis.fetch = async (url, opts) => {
    if (url.startsWith('https://api.stripe.com/')) {
      reads++;
      assert.equal(opts.method, 'GET');
      assert.equal(opts.redirect, 'error');
      assert.equal(opts.headers.Authorization,'Bearer rk_live_fixture');
      assert.equal(new URL(url).searchParams.get('created[lt]'),'1');
      return Response.json({object:'list',data:[]});
    }
    const data = JSON.parse(opts.body);
    assert.equal(opts.redirect, 'error');
    assert.equal(opts.method, 'POST');
    if (url.endsWith('ashtra_school_is_admin')) {
      assert.equal(opts.headers.Authorization, 'Bearer user');
      return Response.json(admin);
    }
    assert.equal(opts.headers.apikey, 'eyJfixture');
    if (url.endsWith('ashtra_sales_ready')) return Response.json(true);
    if (url.endsWith('ashtra_invitation_valid'))
      return Response.json(data.p_claim === claim && data.p_email === email);
    assert.equal(url, 'https://example.invalid/auth/v1/admin/users');
    assert.equal(data.email_confirm, true);
    assert.deepEqual(Object.keys(data).sort(), ['email', 'email_confirm', 'password']);
    if (exists) return Response.json({ error: 'existing' }, { status: 422 });
    writes++;
    exists = true;
    return Response.json({ id: 'sensitive-id' });
  };
  await import('../../../supabase/functions/campus-access/index.ts');
  const call = (body, origin = 'https://ash-tra.com') =>
    handle(
      new Request('https://example.invalid/', {
        method: 'POST',
        headers: {
          Origin: origin,
          'Content-Type': 'application/json',
          apikey: 'public',
          Authorization: 'Bearer user',
        },
        body: JSON.stringify(body),
      }),
    );
  const valid = { action: 'activate', claim, email, password: 'synthetic only', role: 'admin' };
  assert.equal((await call(valid, 'https://example.invalid')).status, 403);
  assert.equal((await call({ ...valid, claim: crypto.randomUUID() })).status, 409);
  assert.equal((await call({ ...valid, email: 'other@example.invalid' })).status, 409);
  assert.equal((await call({ ...valid, password: 'short' })).status, 400);
  assert.equal(writes, 0);
  assert.deepEqual(await (await call(valid)).json(), { ok: true });
  assert.equal((await call(valid)).status, 409);
  assert.equal(writes, 1);
  assert.equal((await call({ action: 'health' })).status, 403);
  assert.equal(reads,0);
  admin = true;
  const response = await (await call({ action: 'health' })).json();
  assert.equal(response.emailKey, true);
  assert.equal(reads,1);
  assert.equal(response.liveKey,true);
  assert.equal(response.liveRead,true);
  assert.equal(response.liveWebhook,true);
  assert.equal(response.liveSwitch,false);
  assert.equal(response.liveOffer,true);
  vars.ASHTRA_STRIPE_LIVE_SIGNING_SECRET=vars.ASHTRA_STRIPE_TEST_SIGNING_SECRET;
  vars.ASHTRA_STRIPE_LIVE_KEY='sk_test_fixture';
  const wrong=await (await call({action:'health'})).json();
  assert.equal(wrong.liveWebhook,false);
  assert.equal(wrong.liveKey,false);
  assert.equal(wrong.liveRead,false);
  assert.equal(reads,1);
  assert.ok(Object.values(response).every((v) => typeof v === 'boolean'));
});
