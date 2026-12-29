import test from 'node:test';
import assert from 'node:assert/strict';
import { createLessonCheckoutHandler } from '../../../supabase/functions/lesson-checkout/lesson-checkout.mjs';

const handle = '8b67c972-28da-4b2c-9189-8d0c52bfdf56';
const now = Date.parse('2026-12-26T12:00:00.000Z');
const testGateExpiry = new Date(now + 10 * 60 * 1000).toISOString();
const env = {
  SUPABASE_URL: 'https://project.supabase.co',
  ASHTRA_BROWSER_KEY: 'sb_publishable_test',
  ASHTRA_SUPABASE_SECRET_KEY: 'test-service-key',
  INTAKE_VERIFICATION_SET: 'true',
  ASHTRA_STRIPE_TEST_BOOKING_ENABLED: 'true',
  ASHTRA_STRIPE_TEST_BOOKING_EXPIRES_AT: testGateExpiry,
  ASHTRA_STRIPE_TEST_KEY: 'sk_test_fixture',
  ASHTRA_STRIPE_TEST_SIGNING_SECRET: 'whsec_fixture',
};
const packageEnv = {
  ...env,
  ASHTRA_STRIPE_TEST_PACKAGE_ENABLED: 'true',
  ASHTRA_STRIPE_TEST_PACKAGE_EXPIRES_AT: testGateExpiry,
};

function createHarness({
  liveMode = false,
  confirmed = 'confirmed',
  env: configuredEnv = env,
  syncCalendar = async () => {},
  logger = { error() {} },
} = {}) {
  const db = {
    confirmed,
    calls: [],
    details: {
      reservation_status: 'held',
      hold_expires_at: new Date(now + 60 * 60 * 1000).toISOString(),
      stripe_session_id: null,
      student_email: 'student@example.invalid',
      teacher_name: 'Ashlyn',
      programme_key: 'ielts-preparation',
      price_currency: 'USD',
      price_cents: 2500,
      starts_at: '2026-12-28T10:00:00.000Z',
    },
  };
  let session = null;
  const refunded = [];
  const stripe = {
    checkout: { sessions: {
      create: async (options, requestOptions) => {
        db.calls.push(['stripe.create', options, requestOptions]);
        session = {
          ...options,
          id: liveMode ? 'cs_live_fixture123' : 'cs_test_fixture123',
          livemode: liveMode,
          url: 'https://checkout.stripe.com/c/pay/cs_test_fixture123',
          status: 'open',
          amount_total: options.line_items[0].price_data.unit_amount,
          currency: 'usd',
        };
        return session;
      },
      retrieve: async id => {
        db.calls.push(['stripe.retrieve', id]);
        if (!session || session.id !== id) throw new Error('missing session');
        return session;
      },
      expire: async id => {
        if (session?.id === id) session.status = 'expired';
        return session;
      },
    } },
    paymentIntents: { retrieve: async () => session.payment_intent },
    refunds: { create: async (options, requestOptions) => {
      refunded.push({ options, requestOptions });
      return { id: 're_test_fixture123', livemode: false, amount: options.amount, status: 'succeeded' };
    } },
    webhooks: { constructEventAsync: async (raw, signature, secret) => {
      if (signature !== 'signature-fixture' || secret !== (liveMode ? configuredEnv.ASHTRA_STRIPE_LIVE_SIGNING_SECRET : env.ASHTRA_STRIPE_TEST_SIGNING_SECRET))
        throw new Error('signature');
      return JSON.parse(raw);
    } },
  };
  const fetchImpl = async (url, options) => {
    const functionName = new URL(url).pathname.split('/').at(-1);
    if (functionName==='google-calendar') {
      assert.equal(options.headers,undefined);
      assert.equal(new URL(url).searchParams.get('school'),'english');
      return Response.json({calendar_checked:db.checked!==false,
        slots:[{teacher_id:db.otherTeacher?'other':handle,starts_at:new Date(now+86400000).toISOString()}]});
    }
    const params = JSON.parse(options.body);
    db.calls.push([functionName, params]);
    if (functionName==='ashtra_checkout_rehearsal') {
      if (!db.rehearsal || options.headers.Authorization!=='Bearer learner' ||
          (params.p_order!==null && params.p_order!==handle)) return Response.json({});
      return Response.json({quantity:1,teacher:handle,expires:db.rehearsal});
    }
    if (functionName==='ashtra_sales_ready') return Response.json(db.approved===true);
    if (functionName==='ashtra_school_desk') {
      assert.equal(options.headers.apikey,env.ASHTRA_BROWSER_KEY);
      assert.deepEqual(params,{p_action:'order_status',p_input:{id:handle}});
      if (options.headers.Authorization!=='Bearer learner') return new Response(null,{status:403});
      return Response.json({test:db.overrideMode ?? !liveMode,order:handle,state:db.orderState||'pending',total:db.orderTotal||25000});
    }
    if (functionName === 'ashtra_checkout_exception') return Response.json('recorded');
    if (functionName === (liveMode ? 'ashtra_live_pack_checkout' : 'ashtra_pack_checkout')) {
      if (params.p_action === 'details') return Response.json({ quantity: db.units||10, total: 2500*(db.units||10),
        teacher:handle,school:'english',
        expires: now / 1000 + 3600, email: 'test@example.invalid' });
      return Response.json(({bind:'bound',settle:'confirmed',expired:'expired',failed:'failed'})[params.p_action]);
    }
    if (functionName === 'ashtra_lesson_checkout_details')
      return Response.json(params.p_checkout_handle === handle ? [db.details] : []);
    if (functionName === 'ashtra_bind_lesson_checkout') {
      db.details.stripe_session_id = params.p_stripe_session_id;
      return Response.json('bound');
    }
    if (functionName === 'ashtra_lesson_checkout_status')
      return Response.json(db.status || 'pending');
    if (functionName === 'ashtra_confirm_lesson_checkout')
      return Response.json(db.confirmed);
    if (functionName === 'ashtra_expire_lesson_checkout')
      return Response.json('expired');
    throw new Error('unexpected RPC');
  };
  return {
    db, stripe, refunded,
    handler: createLessonCheckoutHandler({ stripe, liveMode, env: configuredEnv, fetchImpl, now: () => now, syncCalendar, logger }),
    setSession(value) { session = value; },
    getSession() { return session; },
  };
}

const post = (handler, body, origin = 'https://ash-tra.com', bearer = '') => handler(new Request(
  'https://project.supabase.co/functions/v1/lesson-checkout', {
    method: 'POST',
    headers: { Origin: origin, 'Content-Type': 'application/json', ...(bearer?{Authorization:bearer}:{}) },
    body: JSON.stringify(body),
  },
));

test('keeps lesson checkout unavailable until test secrets and server access exist', async () => {
  const handler = createLessonCheckoutHandler({
    stripe: null, env: { ...env, ASHTRA_STRIPE_TEST_KEY: 'sk_live_never' },
    fetchImpl: async () => { throw new Error('database must not be called'); },
  });
  const response = await post(handler, { action: 'checkout', checkout_handle: handle });
  assert.equal(response.status, 503);
  assert.deepEqual(await response.json(), { configured: false });
});

test('keeps the public test booking path off by default even with valid test Stripe keys', async () => {
  const handler = createLessonCheckoutHandler({
    stripe: {}, env: { ...env, ASHTRA_STRIPE_TEST_BOOKING_ENABLED: 'false' },
    fetchImpl: async () => { throw new Error('database must not be called'); },
  });
  const response = await post(handler, { action: 'checkout', checkout_handle: handle });
  assert.equal(response.status, 503);
  assert.deepEqual(await response.json(), { configured: false });
});

test('accepts signed sandbox webhooks while public test booking remains disabled', async () => {
  let signatureChecks = 0;
  let databaseCalls = 0;
  const event = {
    id: 'evt_orphanfixture123',
    type: 'checkout.session.expired',
    livemode: false,
    data: { object: { id: 'cs_test_orphanfixture123', metadata: {} } },
  };
  const handler = createLessonCheckoutHandler({
    stripe: {
      webhooks: {
        constructEventAsync: async (raw, signature, secret) => {
          signatureChecks++;
          if (signature !== 'signature-fixture' || secret !== env.ASHTRA_STRIPE_TEST_SIGNING_SECRET)
            throw new Error('signature');
          return JSON.parse(raw);
        },
      },
    },
    env: { ...env, ASHTRA_STRIPE_TEST_BOOKING_ENABLED: 'false' },
    fetchImpl: async () => {
      databaseCalls++;
      throw new Error('An unmatched expiry event must not touch the database');
    },
  });
  const response = await handler(new Request('https://project.supabase.co/functions/v1/lesson-checkout', {
    method: 'POST',
    headers: { 'stripe-signature': 'signature-fixture' },
    body: JSON.stringify(event),
  }));
  assert.equal(response.status, 200);
  assert.deepEqual(await response.json(), { result: 'ignored' });
  assert.equal(signatureChecks, 1);
  assert.equal(databaseCalls, 0);
});

test('creates a price-locked test Checkout Session from the protected hold and reuses it', async () => {
  const { db, handler } = createHarness();
  const first = await post(handler, { action: 'checkout', checkout_handle: handle, price_cents: 1 });
  assert.equal(first.status, 200);
  const firstBody = await first.json();
  assert.equal(firstBody.url, 'https://checkout.stripe.com/c/pay/cs_test_fixture123');
  assert.equal(firstBody.session_id, 'cs_test_fixture123');
  const [, options, requestOptions] = db.calls.find(call => call[0] === 'stripe.create');
  assert.equal(options.line_items[0].price_data.unit_amount, 2500);
  assert.equal(options.customer_email, 'student@example.invalid');
  assert.deepEqual(options.allowed_payment_method_types, ['card']);
  assert.equal(Object.hasOwn(options, 'payment_method_types'), false);
  assert.equal(options.client_reference_id, handle);
  assert.equal(options.metadata.ashtra_lesson_handle, handle);
  assert.equal(options.payment_intent_data.metadata.ashtra_lesson_handle, handle);
  assert.equal(new URL(options.success_url).searchParams.get('payment'), 'returned');
  assert.equal(options.cancel_url, 'https://ash-tra.com/book/?payment=cancelled');
  assert.equal(requestOptions.idempotencyKey, 'ashtra-lesson-v2/' + handle);
  assert.equal(db.details.stripe_session_id, 'cs_test_fixture123');

  const replay = await post(handler, { action: 'checkout', checkout_handle: handle });
  assert.equal(replay.status, 200);
  assert.equal(db.calls.filter(call => call[0] === 'stripe.create').length, 1);
  db.status = 'confirmed';
  const status = await post(handler, { action: 'status', session_id: 'cs_test_fixture123' });
  assert.deepEqual(await status.json(), { ok: true, status: 'confirmed' });
});

test('logs safe diagnostics for checkout provider failures without exposing the error message', async () => {
  const failures = [];
  const { handler, stripe } = createHarness({
    logger: { error: (message, details) => failures.push({ message, details }) },
  });
  stripe.checkout.sessions.create = async () => {
    const error = new Error('Secret key and student@example.invalid were rejected');
    error.type = 'StripeAuthenticationError';
    error.code = 'api_key_invalid';
    error.param = 'line_items[0][price_data][unit_amount]';
    error.statusCode = 401;
    error.requestId = 'req_fixture123';
    throw error;
  };

  const response = await post(handler, { action: 'checkout', checkout_handle: handle });
  assert.equal(response.status, 503);
  assert.deepEqual(failures, [{
    message: 'Lesson checkout operation failed',
    details: {
      operation: 'checkout',
      name: 'Error',
      type: 'StripeAuthenticationError',
      code: 'api_key_invalid',
      param: 'line_items[0][price_data][unit_amount]',
      statusCode: 401,
      requestId: 'req_fixture123',
    },
  }]);
  assert.doesNotMatch(JSON.stringify(failures), /Secret key|student@example\.invalid/);
});

test('omits provider parameter values from checkout failure diagnostics', async () => {
  const failures = [];
  const { handler, stripe } = createHarness({
    logger: { error: (message, details) => failures.push({ message, details }) },
  });
  stripe.checkout.sessions.create = async () => {
    const error = new Error('Invalid parameter');
    error.type = 'StripeInvalidRequestError';
    error.param = 'customer_email=student@example.invalid';
    error.statusCode = 400;
    throw error;
  };

  const response = await post(handler, { action: 'checkout', checkout_handle: handle });
  assert.equal(response.status, 503);
  assert.equal(failures.length, 1);
  assert.equal(failures[0].details.param, undefined);
  assert.doesNotMatch(JSON.stringify(failures), /student@example\.invalid/);
});

test('logs the protected RPC and HTTP status without exposing its response body', async () => {
  const failures = [];
  const handler = createLessonCheckoutHandler({
    stripe: {},
    env,
    now: () => now,
    fetchImpl: async () => new Response('private database response', { status: 503 }),
    logger: { error: (message, details) => failures.push({ message, details }) },
  });

  const response = await post(handler, { action: 'checkout', checkout_handle: handle });
  assert.equal(response.status, 503);
  assert.deepEqual(failures, [{
    message: 'Lesson checkout operation failed',
    details: {
      operation: 'checkout',
      name: 'SupabaseRpcError',
      rpc: 'ashtra_lesson_checkout_details',
      statusCode: 503,
    },
  }]);
  assert.doesNotMatch(JSON.stringify(failures), /private database response/);
});

test('rejects other origins and invalid or expired handles before creating a session', async () => {
  const { handler, db } = createHarness();
  assert.equal((await post(handler, { action: 'checkout', checkout_handle: handle }, 'https://evil.invalid')).status, 403);
  assert.equal((await post(handler, { action: 'checkout', checkout_handle: 'bad' })).status, 400);
  db.details.reservation_status = 'expired';
  assert.equal((await post(handler, { action: 'checkout', checkout_handle: handle })).status, 409);
  assert.equal(db.calls.some(call => call[0] === 'stripe.create'), false);
});

test('verifies paid test webhooks, confirms once, and refunds a late paid lesson', async () => {
  const calendarSyncs = [];
  const { db, handler, refunded, getSession } = createHarness({ syncCalendar: async input => calendarSyncs.push(input) });
  const opened = await post(handler, { action: 'checkout', checkout_handle: handle });
  assert.equal(opened.status, 200);
  const session = getSession();
  session.status = 'complete';
  session.payment_status = 'paid';
  session.payment_intent = {
    id: 'pi_test_fixture123', livemode: false, status: 'succeeded', amount_received: 2500, currency: 'usd',
    metadata: { ashtra_lesson_handle: handle },
    latest_charge: {
      paid: true, livemode: false, currency: 'usd', amount_captured: 2500, amount_refunded: 0,
    },
  };
  const event = {
    id: 'evt_paidfixture123', type: 'checkout.session.completed', livemode: false,
    data: { object: {
      id: session.id, client_reference_id: handle, metadata: { ashtra_lesson_handle: handle },
    } },
  };
  const webhook = () => handler(new Request('https://project.supabase.co/functions/v1/lesson-checkout', {
    method: 'POST', headers: { 'stripe-signature': 'signature-fixture' }, body: JSON.stringify(event),
  }));
  const badSignature = await handler(new Request('https://project.supabase.co/functions/v1/lesson-checkout', {
    method: 'POST', headers: { 'stripe-signature': 'invalid' }, body: JSON.stringify(event),
  }));
  assert.equal(badSignature.status, 400);
  assert.equal((await webhook()).status, 200);
  assert.equal(db.calls.filter(call => call[0] === 'ashtra_confirm_lesson_checkout').length, 1);
  assert.deepEqual(calendarSyncs, [{ checkout_handle: handle }]);

  db.confirmed = 'expired';
  event.id = 'evt_latefixture123';
  const late = await webhook();
  assert.equal(late.status, 200);
  assert.deepEqual(await late.json(), { result: 'expired_refunded' });
  assert.equal(refunded.length, 1);
  assert.equal(refunded[0].options.amount, 2500);
  event.id = 'evt_secondnotification';
  await webhook();
  assert.equal(refunded[0].requestOptions.idempotencyKey, refunded[1].requestOptions.idempotencyKey);
  session.payment_intent.latest_charge.amount_refunded = 2500;
  assert.equal((await (await webhook()).json()).result, 'already_refunded');
  assert.equal(refunded.length, 2);
  assert.equal(refunded[0].requestOptions.idempotencyKey, 'ashtra-late-lesson-refund/cs_test_fixture123');
});

test('Campus preflight permits the actual headers and a first credit requires its owner and a checked teacher calendar',async()=>{
  const {handler,db,getSession}=createHarness({env:packageEnv});
  const endpoint='https://project.supabase.co/functions/v1/lesson-checkout';
  const result=await handler(new Request(endpoint,{method:'OPTIONS',headers:{Origin:'https://ash-tra.com',
    'Access-Control-Request-Headers':'apikey,authorization,content-type','Access-Control-Request-Method':'POST'}}));
  assert.equal(result.status,204);
  for (const field of ['apikey','authorization','content-type'])
    assert.ok(result.headers.get('access-control-allow-headers').toLowerCase().split(/, */).includes(field));
  assert.equal((await handler(new Request(endpoint,{method:'OPTIONS',headers:{Origin:'https://other.invalid'}}))).status,403);
  const open=(who='Bearer learner')=>post(handler,{action:'package',order:handle},undefined,who);
  assert.equal((await open('')).status,401);
  assert.equal((await open('Bearer other')).status,404);
  assert.ok(!db.calls.some(([name])=>name==='ashtra_pack_checkout'));
  db.orderState='credited';
  assert.equal((await open()).status,409);
  db.orderState='pending';
  db.orderTotal=2500;
  assert.equal((await open()).status,409);
  db.units=1;
  db.checked=false;
  assert.equal((await open()).status,409);
  db.checked=true;
  db.otherTeacher=true;
  assert.equal((await open()).status,409);
  assert.ok(!getSession());
  db.otherTeacher=false;
  assert.equal((await open()).status,200);
  assert.equal(getSession().amount_total,2500);
  assert.equal(new URL(getSession().success_url).searchParams.get('order'),handle);
});

test('pack checkout ignores client prices and settles through the dedicated verified callback only', async () => {
  const { handler, db, getSession } = createHarness({env:packageEnv});
  const opened = await post(handler, { action: 'package', order: handle, total: 50, language: 'pt-BR' },undefined,'Bearer learner');
  assert.equal(opened.status, 200);
  const [, , requestOptions] = db.calls.find(call => call[0] === 'stripe.create');
  assert.equal(requestOptions.idempotencyKey, 'ashtra-pack-v2/' + handle);
  const s = getSession();
  assert.equal(s.amount_total, 25000);
  assert.deepEqual(s.allowed_payment_method_types, ['card']);
  assert.equal(Object.hasOwn(s, 'payment_method_types'), false);
  assert.equal(s.metadata.ashtra_product, 'pack');
  assert.match(s.success_url, /campus.*lang=pt/);
  const events = () => db.calls.filter(([name, data]) => name === 'ashtra_pack_checkout' && data.p_action === 'settle');
  assert.equal(events().length, 0);
  s.status = 'complete'; s.payment_status = 'paid';
  s.payment_intent = { id: 'pi_pack', livemode: false, currency: 'usd', status: 'succeeded', amount_received: 25000,
    metadata: { ...s.metadata }, latest_charge: { amount_captured: 25000, paid: true, amount_refunded: 0, currency: 'usd', livemode: false } };
  const notify = () => handler(new Request('https://example.invalid', { method: 'POST',
    headers: { 'stripe-signature': 'signature-fixture' },
    body: JSON.stringify({ id: 'evt_pack1', livemode: false, type: 'checkout.session.completed', data: { object: s } }) }));
  s.payment_intent.latest_charge.disputed = true;
  assert.equal((await notify()).status, 503);
  assert.equal(events().length, 0);
  s.payment_intent.latest_charge.disputed = false;
  assert.equal((await notify()).status, 200);
  assert.equal(events().length, 1);
  assert.equal(events()[0][1].p_amount, 25000);
});

test('a bound open session can resume inside the creation cutoff, with a localised return', async () => {
  const {handler,db,getSession}=createHarness();
  const open=()=>post(handler,{action:'checkout',language:'pt-BR',checkout_handle:handle});
  assert.equal((await open()).status,200);
  assert.match(getSession().cancel_url,/pt-br\/book\/\?payment=cancelled/);
  db.details.hold_expires_at=new Date(now+60_000).toISOString();
  assert.equal((await open()).status,200);
  db.details.stripe_session_id=null;
  assert.equal((await open()).status,409);
  db.details.hold_expires_at=new Date(now-1).toISOString();
  assert.equal((await open()).status,409);
});

test('signed refund and dispute notices require a matching charge and Checkout session',async()=>{
  const {handler,stripe,db,getSession}=createHarness();
  await post(handler,{action:'checkout',checkout_handle:handle});
  const session=getSession();
  Object.assign(session,{payment_intent:'pi_abc',status:'complete',payment_status:'paid'});
  const charge={id:'ch_abc',payment_intent:'pi_abc',paid:true,amount_captured:2500,amount_refunded:500,
    metadata:session.metadata,currency:'usd',livemode:false};
  stripe.charges={retrieve:async()=>charge};
  stripe.checkout.sessions.list=async()=>({data:[session]});
  const notify=(type,object)=>handler(new Request('https://example.invalid/',{
    method:'POST',headers:{'stripe-signature':'signature-fixture'},
    body:JSON.stringify({id:'evt_refund',livemode:false,type,data:{object}})}));
  const refund=()=>notify('charge.refunded',{id:charge.id});
  charge.livemode=true;
  assert.equal((await refund()).status,503);
  charge.livemode=false;
  session.payment_intent='pi_other';
  assert.equal((await refund()).status,503);
  session.payment_intent='pi_abc';
  assert.equal((await refund()).status,200);
  charge.amount_refunded=2500;
  assert.equal((await refund()).status,200);
  charge.disputed=true;
  assert.equal((await notify('charge.dispute.created',{charge:charge.id})).status,200);
  assert.deepEqual(db.calls.filter(([name])=>name==='ashtra_checkout_exception').map(([,v])=>v.p_kind),
    ['partial_refund','refunded','disputed']);
  assert.ok(!db.calls.some(([name])=>name==='ashtra_confirm_lesson_checkout'));
});

test('asynchronous failure releases only a verified unpaid test session',async()=>{
  const {handler,getSession,db}=createHarness();
  await post(handler,{action:'checkout',checkout_handle:handle});
  const session=getSession();
  Object.assign(session,{status:'complete',payment_status:'unpaid'});
  const result=await handler(new Request('https://example.invalid/',{method:'POST',
    headers:{'stripe-signature':'signature-fixture'},
    body:JSON.stringify({id:'evt_fail',livemode:false,type:'checkout.session.async_payment_failed',data:{object:session}})}));
  assert.deepEqual(await result.json(),{result:'failed'});
  assert.deepEqual(db.calls.slice(-2).map(([name])=>name),['ashtra_checkout_exception','ashtra_expire_lesson_checkout']);
});

test('public and Campus readiness are independently gated and time bounded',async()=>{
  for(const flag of ['true','false']) {
    const handler=createLessonCheckoutHandler({stripe:{},env:{...env,INTAKE_VERIFICATION_SET:flag},now:()=>now});
    const r=await handler(new Request('https://project.supabase.co/functions/v1/lesson-checkout?availability=1',
      {method:'POST',headers:{Origin:'https://ash-tra.com'}}));
    assert.deepEqual(await r.json(),{enabled:flag==='true'});
  }
  const packageHandler=createLessonCheckoutHandler({
    stripe:{},env:{...packageEnv,ASHTRA_STRIPE_TEST_BOOKING_ENABLED:'false'},now:()=>now,
  });
  const publicReady=await packageHandler(new Request(
    'https://project.supabase.co/functions/v1/lesson-checkout?availability=1',
    {method:'POST',headers:{Origin:'https://ash-tra.com'}}));
  const campusReady=await packageHandler(new Request(
    'https://project.supabase.co/functions/v1/lesson-checkout?availability=1&scope=package',
    {method:'POST',headers:{Origin:'https://ash-tra.com'}}));
  assert.deepEqual(await publicReady.json(),{enabled:false});
  assert.deepEqual(await campusReady.json(),{enabled:true});
  const verificationMissing=createLessonCheckoutHandler({
    stripe:{},env:{...env,INTAKE_VERIFICATION_SET:'false'},now:()=>now,
  });
  const unverifiedPublicReady=await verificationMissing(new Request(
    'https://project.supabase.co/functions/v1/lesson-checkout?availability=1',
    {method:'POST',headers:{Origin:'https://ash-tra.com'}}));
  assert.deepEqual(await unverifiedPublicReady.json(),{enabled:false});
  const packageOnly=createHarness({
    env:{...packageEnv,ASHTRA_STRIPE_TEST_BOOKING_ENABLED:'false',INTAKE_VERIFICATION_SET:'false'},
  });
  assert.equal((await post(packageOnly.handler,{action:'package',order:handle},
    undefined,'Bearer learner')).status,200);
  assert.equal((await post(packageOnly.handler,{action:'checkout',checkout_handle:handle})).status,503);
  const packageClosed=createHarness({
    env:{...packageEnv,ASHTRA_STRIPE_TEST_PACKAGE_ENABLED:'false'},
  });
  assert.equal((await post(packageClosed.handler,{action:'package',order:handle},
    undefined,'Bearer learner')).status,503);
  const expiredHandler=createLessonCheckoutHandler({
    stripe:{},env:{...packageEnv,ASHTRA_STRIPE_TEST_PACKAGE_EXPIRES_AT:new Date(now-1).toISOString()},
    now:()=>now,
  });
  const expiredReady=await expiredHandler(new Request(
    'https://project.supabase.co/functions/v1/lesson-checkout?availability=1&scope=package',
    {method:'POST',headers:{Origin:'https://ash-tra.com'}}));
  assert.deepEqual(await expiredReady.json(),{enabled:false});
  const overlongHandler=createLessonCheckoutHandler({
    stripe:{},env:{...packageEnv,ASHTRA_STRIPE_TEST_PACKAGE_EXPIRES_AT:new Date(now+16*60*1000).toISOString()},
    now:()=>now,
  });
  const overlongReady=await overlongHandler(new Request(
    'https://project.supabase.co/functions/v1/lesson-checkout?availability=1&scope=package',
    {method:'POST',headers:{Origin:'https://ash-tra.com'}}));
  assert.deepEqual(await overlongReady.json(),{enabled:false});
});

test('verified expired and failed Campus payments close the bound order without a credit',async()=>{
  for(const [type,phase,action] of [['checkout.session.expired','expired','expired'],
    ['checkout.session.async_payment_failed','complete','failed']]){
    const {handler,db,getSession}=createHarness({env:packageEnv});
    const opened=await post(handler,{action:'package',order:handle},undefined,'Bearer learner');
    assert.equal(opened.status,200);
    const session=getSession();
    session.status=phase;
    session.payment_status='unpaid';
    const event={id:'evt_close',type,livemode:false,data:{object:session}};
    const response=await handler(new Request('https://example.invalid/',{method:'POST',
      headers:{'stripe-signature':'signature-fixture'},body:JSON.stringify(event)}));
    assert.equal(response.status,200);
    const actions=db.calls.filter(([fn])=>fn==='ashtra_pack_checkout').map(([,args])=>args.p_action);
    assert.deepEqual(actions,['details','bind',action]);
  }
});

test('private checkout only admits the approved learner and order during their window',async()=>{
  const {handler,db}=createHarness({env:{...env,ASHTRA_STRIPE_TEST_BOOKING_ENABLED:'false'}});
  db.orderTotal=2500; db.units=1; db.rehearsal=testGateExpiry;
  const ready=async (who)=> (await handler(new Request(
    'https://project.supabase.co/functions/v1/lesson-checkout?availability=1&scope=package',
    {method:'POST',headers:{Origin:'https://ash-tra.com',Authorization:'Bearer '+who}}))).json();
  assert.deepEqual(await ready('other'),{enabled:false});
  assert.deepEqual(await ready('learner'),{enabled:true,teacher:handle,quantity:1});
  assert.equal((await post(handler,{action:'package',order:handle},undefined,'Bearer other')).status,503);
  assert.equal((await post(handler,{action:'package',order:handle},undefined,'Bearer learner')).status,200);
  db.rehearsal=new Date(now-1000).toISOString();
  assert.deepEqual(await ready('learner'),{enabled:false});
  assert.equal((await post(handler,{action:'package',order:handle},undefined,'Bearer learner')).status,503);
});

test('live packages require separate secrets, active terms, ownership and a matching signed capture even after pausing',async()=>{
  const config={...packageEnv,ASHTRA_STRIPE_LIVE_KEY:'sk_live_fixture',
    ASHTRA_STRIPE_LIVE_SIGNING_SECRET:'whsec_liveFixture',ASHTRA_STRIPE_LIVE_PACKAGES_ENABLED:'true'};
  const open=h=>post(h,{action:'package',order:handle},undefined,'Bearer learner');
  for (const overrides of [{ASHTRA_STRIPE_LIVE_KEY:env.ASHTRA_STRIPE_TEST_KEY},
    {ASHTRA_STRIPE_LIVE_SIGNING_SECRET:env.ASHTRA_STRIPE_TEST_SIGNING_SECRET},
    {ASHTRA_STRIPE_LIVE_PACKAGES_ENABLED:undefined}]) {
    const {handler,db}=createHarness({env:{...config,...overrides},liveMode:true});
    db.approved=true;
    assert.equal((await open(handler)).status,503);
  }
  const {handler,db,getSession,refunded}=createHarness({env:config,liveMode:true});
  assert.equal((await open(handler)).status,503);
  db.approved=true;
  assert.equal((await post(handler,{action:'checkout',checkout_handle:handle})).status,503);
  db.overrideMode=true;
  assert.equal((await open(handler)).status,409);
  db.overrideMode=false;
  assert.equal((await open(handler)).status,200);
  const session=getSession();
  const grants=()=>db.calls.filter(([name,d])=>name==='ashtra_live_pack_checkout'&&d.p_action==='settle').length;
  assert.equal(grants(),0);
  session.status='complete'; session.payment_status='paid';
  session.payment_intent={id:'pi_pack',livemode:true,currency:'usd',status:'succeeded',amount_received:25000,
    metadata:session.metadata,latest_charge:{amount_captured:25000,paid:true,amount_refunded:0,currency:'usd',livemode:false}};
  const notify=(live=true,signature='signature-fixture')=>handler(new Request('https://example.invalid?mode=live',{
    method:'POST',headers:{'stripe-signature':signature},body:JSON.stringify({id:'evt_fixture',livemode:live,
      type:'checkout.session.completed',data:{object:session}})}));
  config.ASHTRA_STRIPE_LIVE_PACKAGES_ENABLED='false';
  assert.equal((await notify(true,'invalid')).status,400);
  assert.equal((await (await notify(false)).json()).result,'ignored');
  assert.equal((await notify()).status,503);
  assert.equal(grants(),0);
  session.payment_intent.latest_charge.livemode=true;
  assert.equal((await (await notify()).json()).result,'confirmed');
  assert.equal(grants(),1);
  assert.equal(refunded.length,0);
  assert.ok(!db.calls.some(([name])=>name==='ashtra_pack_checkout'));
});

test('provider check reads a single ticket-bound purchase without replaying settlement or leaking provider data',async()=>{
  const saved=[];
  let claimed=false;
  const ticket='a'.repeat(64);
  const metadata={ashtra_product:'pack',ashtra_lesson_handle:handle};
  const stripe={checkout:{sessions:{retrieve:async id=>({
    id,livemode:false,amount_total:2500,currency:'usd',status:'complete',payment_status:'paid',
    mode:'payment',client_reference_id:handle,metadata,payment_intent:{
      amount_received:2500,livemode:false,metadata,currency:'usd',status:'succeeded',latest_charge:{
        amount_captured:2500,amount_refunded:0,paid:true,livemode:false,currency:'usd',disputed:false}}})}}};
  const handler=createLessonCheckoutHandler({stripe,env,fetchImpl:async(url,options)=>{
    const args=JSON.parse(options.body);
    if(url.pathname.endsWith('/ashtra_claim_purchase_check')){
      assert.equal(args.p_test,true);
      assert.match(args.p_digest,/^[0-9a-f]{64}$/);
      assert.notEqual(args.p_digest,ticket);
      if(claimed)return Response.json({});
      claimed=true;
      return Response.json({order:handle,attempt:handle,valid:true,session:'cs_test_order',amount:2500,booking:{lesson_id:handle}});
    }
    if(url.pathname.endsWith('/google-calendar')){
      assert.equal(url.search,'?action=verify-event');
      return Response.json({matched:true});
    }
    assert.ok(url.pathname.endsWith('/ashtra_finish_purchase_check'));
    saved.push(args);
    return Response.json(true);
  }});
  const run=headers=>handler(new Request('https://school.example/?audit=1',{method:'POST',headers:{
    authorization:'Bearer audit_'+ticket,...headers}}));
  assert.equal((await run({Origin:'https://ash-tra.com'})).status,403);
  assert.equal((await run({authorization:'Bearer random'})).status,403);
  assert.deepEqual(await (await run()).json(),{ok:true});
  assert.equal((await run()).status,403);
  assert.deepEqual(saved,[{p_attempt:handle,p_payment:'matched',p_calendar:'matched'}]);
});

test('restricted live keys work only with a separate live secret and approved sale',async()=>{
  const config={...packageEnv, ASHTRA_STRIPE_LIVE_SIGNING_SECRET:'whsec_liveFixture', ASHTRA_STRIPE_LIVE_PACKAGES_ENABLED:'true'};
  for (const key of ['rk_live_fixture','rk_test_fixture','rk_live_','pk_live_fixture','rk_live_bad key']) {
    const {handler,db}=createHarness({env:{...config,ASHTRA_STRIPE_LIVE_KEY:key},liveMode:true});
    const open=()=>post(handler,{action:'package',order:handle},undefined,'Bearer learner');
    assert.equal((await open()).status,503);
    db.approved=true;
    assert.equal((await open()).status,key==='rk_live_fixture'?200:503);
    assert.equal(db.calls.filter(([name])=>name==='stripe.create').length,key==='rk_live_fixture'?1:0);
  }
});

test('provider errors, unrelated data and malformed lists cannot verify live checkout access',async()=>{
  const {liveReadAccess}=await import('../../../supabase/functions/_shared/stripe-live.mjs');
  for (const reply of [()=>{throw Error('offline')},()=>new Response(null,{status:403}),
    ()=>Response.json({data:[]}),()=>Response.json({object:'list',data:[{customer:'fixture'}]})])
    assert.equal(await liveReadAccess('rk_live_fixture',reply),false);
});
