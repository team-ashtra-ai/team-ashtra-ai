import { liveKeyConfigured, signingConfigured } from '../_shared/stripe-live.mjs';
import { databaseHeaders } from '../_shared/credentials.mjs';
const ORIGINS = new Set(['https://ash-tra.com', 'https://www.ash-tra.com']);
const HANDLE = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const EVENT = /^evt_[A-Za-z0-9]+$/;
const MAX_BODY = 16_000;
const MIN_SESSION_LIFETIME = 32 * 60 * 1000;
const MAX_TEST_GATE_LIFETIME = 15 * 60 * 1000;
const PROGRAMMES = {
  'ielts-preparation': 'IELTS preparation',
  'academic-english': 'Academic English',
  'professional-english': 'Professional English',
  'english-conversation': 'English conversation',
  everyday: 'Everyday Portuguese',
  professional: 'Professional Portuguese',
  study: 'Intensive Portuguese',
  celpe: 'Celpe-Bras preparation',
};

function reply(status, body, origin = '') {
  const headers = {
    'Content-Type': 'application/json',
    'Cache-Control': 'no-store',
    'Vary': 'Origin',
    'X-Content-Type-Options': 'nosniff',
  };
  if (ORIGINS.has(origin)) headers['Access-Control-Allow-Origin'] = origin;
  return new Response(JSON.stringify(body), { status, headers });
}

function safeFailureDetails(error) {
  if (!error || typeof error !== 'object') return { thrownType: typeof error };
  const details = {};
  for (const property of ['name', 'type', 'code', 'rpc']) {
    const value = error[property];
    if (typeof value === 'string' && /^[A-Za-z0-9_.-]{1,80}$/.test(value))
      details[property] = value;
  }
  if (typeof error.param === 'string' && /^[A-Za-z0-9_.\[\]-]{1,120}$/.test(error.param))
    details.param = error.param;
  if (Number.isInteger(error.statusCode) && error.statusCode >= 100 && error.statusCode <= 599)
    details.statusCode = error.statusCode;
  if (typeof error.requestId === 'string' && /^req_[A-Za-z0-9]+$/.test(error.requestId))
    details.requestId = error.requestId;
  return details;
}

// This is the original charge's processor balance entry, never a bank payout.
// Refunded amounts use presentment currency; refund balance entries are separate.
export function chargeFinanceFacts(charge, balance) {
  const integer = Number.isSafeInteger;
  if (!/^ch_[A-Za-z0-9]+$/.test(charge?.id || '') ||
      !/^txn_[A-Za-z0-9]+$/.test(balance?.id || '') ||
      (typeof balance.source === 'string' ? balance.source : balance.source?.id) !== charge.id ||
      !['charge','payment'].includes(balance.type) ||
      !/^[a-z]{3}$/.test(balance.currency || '') ||
      !['pending','available'].includes(balance.status) ||
      ![balance.amount,balance.fee,balance.net,balance.available_on,charge.amount_refunded].every(integer) ||
      balance.amount <= 0 || balance.fee < 0 || balance.amount - balance.fee !== balance.net ||
      balance.available_on <= 0 || charge.amount_refunded < 0 ||
      charge.amount_refunded > charge.amount_captured || typeof charge.disputed !== 'boolean' ||
      (balance.exchange_rate != null && (!Number.isFinite(balance.exchange_rate) || balance.exchange_rate <= 0))) return null;
  return {charge:charge.id,balance_transaction:balance.id,gross:balance.amount,fee:balance.fee,
    net:balance.net,currency:balance.currency,status:balance.status,available_on:balance.available_on,
    refunded:charge.amount_refunded,disputed:charge.disputed,exchange_rate:balance.exchange_rate ?? null};
}

export function createLessonCheckoutHandler({
  stripe,
  liveMode = false,
  env,
  fetchImpl = fetch,
  now = () => Date.now(),
  cryptoProvider,
  syncCalendar = async () => {},
  logger = console,
}) {
  const endpoint = env?.SUPABASE_URL || '';
  const serviceKey = env?.ASHTRA_SUPABASE_SECRET_KEY || '';
  const SESSION = liveMode ? /^cs_live_[A-Za-z0-9]+$/ : /^cs_test_[A-Za-z0-9]+$/;
  const packRpc = liveMode ? 'ashtra_live_pack_checkout' : 'ashtra_pack_checkout';
  const apiSecret = (liveMode ? env?.ASHTRA_STRIPE_LIVE_KEY : env?.ASHTRA_STRIPE_TEST_KEY) || '';
  const signingSecret = (liveMode ? env?.ASHTRA_STRIPE_LIVE_SIGNING_SECRET : env?.ASHTRA_STRIPE_TEST_SIGNING_SECRET) || '';
  const webhookConfigured = Boolean(
    stripe && endpoint.startsWith('https://') && serviceKey &&
    (liveMode
      ? liveKeyConfigured(apiSecret) && signingConfigured(signingSecret, env?.ASHTRA_STRIPE_TEST_SIGNING_SECRET)
      : apiSecret.startsWith('sk_test_') && signingSecret.startsWith('whsec_')),
  );
  function gateActive(enabled, expiresAt) {
    const current = now();
    const expiry = Date.parse(expiresAt || '');
    return enabled === 'true' && Number.isFinite(expiry) &&
      expiry > current && expiry <= current + MAX_TEST_GATE_LIFETIME;
  }
  const publicCheckoutConfigured = () => gateActive(
    env?.ASHTRA_STRIPE_TEST_BOOKING_ENABLED,
    env?.ASHTRA_STRIPE_TEST_BOOKING_EXPIRES_AT,
  ) && webhookConfigured && env?.INTAKE_VERIFICATION_SET === 'true';
  const testPackageCheckoutConfigured = () => gateActive(
    env?.ASHTRA_STRIPE_TEST_PACKAGE_ENABLED,
    env?.ASHTRA_STRIPE_TEST_PACKAGE_EXPIRES_AT,
  ) && webhookConfigured;

  async function rehearsal(request, order = null) {
    const bearer = request.headers.get('authorization');
    if (!webhookConfigured || !env.ASHTRA_BROWSER_KEY || !bearer?.startsWith('Bearer ') ||
        bearer.length > 8192 || (order !== null && !HANDLE.test(order))) return null;
    try {
      const response = await fetchImpl(new URL('/rest/v1/rpc/ashtra_checkout_rehearsal', endpoint), {
        method:'POST', credentials:'omit', redirect:'error', cache:'no-store',
        headers:{ apikey:env.ASHTRA_BROWSER_KEY, Authorization:bearer, 'Content-Type':'application/json' },
        body:JSON.stringify({p_order:order}), signal:AbortSignal.timeout(4000),
      });
      if (!response.ok) return null;
      const window = await response.json();
      if (window?.quantity !== 1 || !HANDLE.test(window.teacher) || !gateActive('true',window.expires)) return null;
      return {teacher:window.teacher, quantity:1};
    } catch { return null; }
  }

  async function rpc(name, params) {
    const response = await fetchImpl(new URL(`/rest/v1/rpc/${name}`, endpoint), {
      method: 'POST',
      redirect: 'error',
      headers: databaseHeaders(serviceKey),
      body: JSON.stringify(params),
      signal: AbortSignal.timeout(10_000),
    });
    if (!response.ok) {
      const error = new Error('Protected lesson RPC failed');
      error.name = 'SupabaseRpcError';
      error.rpc = name;
      error.statusCode = response.status;
      throw error;
    }
    return response.json();
  }

  function validSession(session, handle, amount, expectedStatus) {
    return Boolean(
      session && SESSION.test(session.id || '') && session.livemode === liveMode &&
      session.mode === 'payment' && session.status === expectedStatus &&
      session.client_reference_id === handle &&
      session.metadata?.ashtra_lesson_handle === handle &&
      session.currency === 'usd' && session.amount_total === amount,
    );
  }

  async function checkout(handle, origin, language) {
    if (!HANDLE.test(handle || '')) return reply(400, { ok: false }, origin);
    const rows = await rpc('ashtra_lesson_checkout_details', { p_checkout_handle: handle });
    const details = Array.isArray(rows) ? rows[0] : null;
    if (!details) return reply(404, { ok: false }, origin);
    if (details.reservation_status !== 'held')
      return reply(409, { ok: false, status: details.reservation_status }, origin);
    if (!Number.isSafeInteger(details.price_cents) || details.price_cents < 50 ||
        details.price_currency !== 'USD' || !Number.isFinite(Date.parse(details.hold_expires_at)))
      return reply(409, { ok: false }, origin);

    const expiryMs = Date.parse(details.hold_expires_at);
    if (expiryMs <= now() || (!details.stripe_session_id && expiryMs - now() < MIN_SESSION_LIFETIME))
      return reply(409, { ok: false, status: 'expired' }, origin);

    const amount = details.price_cents;
    const returnPath = language === 'pt-BR' ? '/pt-br/book/' : '/book/';
    const sessionOptions = {
      branding_settings: ashtraCheckoutBranding(env, liveMode),
      mode: 'payment',
      adaptive_pricing: { enabled: false },
      allowed_payment_method_types: ['card'],
      client_reference_id: handle,
      customer_email: details.student_email,
      metadata: { ashtra_lesson_handle: handle },
      payment_intent_data: { metadata: { ashtra_lesson_handle: handle } },
      expires_at: Math.floor(expiryMs / 1000),
      success_url: `${origin}${returnPath}?payment=returned&session_id={CHECKOUT_SESSION_ID}`,
      cancel_url: `${origin}${returnPath}?payment=cancelled`,
      line_items: [{
        quantity: 1,
        price_data: {
          currency: 'usd',
          unit_amount: amount,
          product_data: {
            name: `ASH-TRA · Private lesson · ${Object.hasOwn(PROGRAMMES, details.programme_key) ? PROGRAMMES[details.programme_key] : '60 minutes'}`,
          },
        },
      }],
    };
    const session = details.stripe_session_id
      ? await stripe.checkout.sessions.retrieve(details.stripe_session_id)
      : await stripe.checkout.sessions.create(sessionOptions, { idempotencyKey: `ashtra-lesson-v2/${handle}` });

    if (!validSession(session, handle, amount, 'open') ||
        !session.url || new URL(session.url).origin !== 'https://checkout.stripe.com')
      return reply(409, { ok: false }, origin);

    const bound = await rpc('ashtra_bind_lesson_checkout', {
      p_checkout_handle: handle,
      p_stripe_session_id: session.id,
      p_amount_cents: amount,
      p_currency: 'usd',
    });
    if (bound !== 'bound') {
      try { await stripe.checkout.sessions.expire(session.id); } catch { /* session may already have completed */ }
      return reply(409, { ok: false, status: bound }, origin);
    }
    return reply(200, { ok: true, url: session.url, session_id: session.id }, origin);
  }

  // A handle alone cannot open a Checkout Session. Resolve ownership as the
  // learner before retrieving the frozen order with the server credential.
  async function packageCheckout(order, origin, language, bearer) {
    if (!HANDLE.test(order || '')) return reply(400, { ok: false }, origin);
    if (!bearer?.startsWith('Bearer ') || bearer.length>8192) return reply(401, { ok:false }, origin);
    if (!env.ASHTRA_BROWSER_KEY) return reply(503, { ok:false }, origin);
    const owner = await fetchImpl(new URL('/rest/v1/rpc/ashtra_school_desk', endpoint), {
      method:'POST', credentials:'omit', redirect:'error', cache:'no-store',
      headers:{ apikey:env.ASHTRA_BROWSER_KEY, Authorization:bearer, 'Content-Type':'application/json' },
      body:JSON.stringify({ p_action:'order_status', p_input:{ id:order } }), signal:AbortSignal.timeout(7000),
    });
    if (!owner.ok) return reply(owner.status===401?401:404, { ok:false }, origin);
    const state=await owner.json();
    if (state?.order!==order || state.test !== !liveMode || state.state!=='pending')
      return reply(409, { ok:false }, origin);
    const purchase = await rpc(packRpc, { p_action: 'details', p_order: order });
    if (![1, 5, 10, 15, 20].includes(purchase.quantity) || !Number.isSafeInteger(purchase.total) ||
        purchase.total!==state.total || !HANDLE.test(purchase.teacher) || !['english','portuguese'].includes(purchase.school) ||
        purchase.total < 50 || !Number.isSafeInteger(purchase.expires) || purchase.expires * 1000 <= now() ||
        (!purchase.session && purchase.expires * 1000 - now() < MIN_SESSION_LIFETIME))
      return reply(409, { ok: false }, origin);
    const calendar=new URL('/functions/v1/google-calendar',endpoint);
    calendar.search=new URLSearchParams({ action:'availability', school:purchase.school, days:'28' });
    const schedule=await fetchImpl(calendar,{method:'GET',credentials:'omit',redirect:'error',cache:'no-store',
      signal:AbortSignal.timeout(12000)});
    const availability=schedule.ok ? await schedule.json() : null;
    if (availability?.calendar_checked!==true || !Array.isArray(availability.slots) ||
       !availability.slots.some(s=>s.teacher_id===purchase.teacher && Date.parse(s.starts_at)>now()))
      return reply(409, {ok:false, status:'calendar_unavailable'}, origin);
    const metadata = { ashtra_lesson_handle: order, ashtra_product: 'pack' };
    const back = origin + '/campus/?' + (language === 'pt-BR' ? 'lang=pt&' : '');
    const session = purchase.session ? await stripe.checkout.sessions.retrieve(purchase.session)
      : await stripe.checkout.sessions.create({
        branding_settings: ashtraCheckoutBranding(env, liveMode),
        mode: 'payment', adaptive_pricing: { enabled: false }, allowed_payment_method_types: ['card'], client_reference_id: order,
        customer_email: purchase.email, metadata, payment_intent_data: { metadata },
        expires_at: purchase.expires, success_url: back + 'pack=returned&order='+order, cancel_url: back + 'pack=cancelled&order='+order,
        line_items: [{ quantity: 1, price_data: {
          currency: 'usd', unit_amount: purchase.total,
          product_data: { name: 'ASH-TRA · ' + purchase.quantity + (purchase.quantity===1
            ? (language==='pt-BR'?' aula':' lesson') : (language==='pt-BR'?' aulas':' lessons')) },
        } }],
      }, { idempotencyKey: (liveMode ? 'ashtra-live-pack-v1/' : 'ashtra-pack-v2/') + order });
    if (!validSession(session, order, purchase.total, 'open') || session.metadata.ashtra_product !== 'pack' ||
        !session.url || new URL(session.url).origin !== 'https://checkout.stripe.com')
      return reply(409, { ok: false }, origin);
    const bound = await rpc(packRpc, { p_action: 'bind', p_order: order,
      p_session: session.id, p_amount: purchase.total });
    if (bound !== 'bound') {
      try { await stripe.checkout.sessions.expire(session.id); } catch { /* already closed */ }
      return reply(409, { ok: false }, origin);
    }
    return reply(200, { ok: true, url: session.url }, origin);
  }

  async function status(sessionId, origin) {
    if (!SESSION.test(sessionId || '')) return reply(400, { ok: false }, origin);
    const value = await rpc('ashtra_lesson_checkout_status', { p_stripe_session_id: sessionId });
    if (!['confirmed', 'pending', 'expired', 'unknown'].includes(value))
      return reply(503, { ok: false }, origin);
    return reply(200, { ok: true, status: value }, origin);
  }

  async function exception(event, session, kind, refunded = 0) {
    const result = await rpc(liveMode ? 'ashtra_live_exception' : 'ashtra_checkout_exception', {
      p_event: event.id, p_session: session.id, p_kind: kind,
      p_amount: session.amount_total, p_refunded: refunded,
    });
    if (!['recorded', 'duplicate'].includes(result)) throw new Error('Exception not reconciled');
    return result;
  }

  // Charge and dispute events have no Checkout Session ID. Retrieve the
  // charge and link it to the matching test session before recording anything.
  async function reviewCharge(event) {
    const object = event.data?.object;
    const dispute = event.type === 'charge.dispute.created';
    const id = dispute ? object?.charge : object?.id;
    if (!/^ch_[A-Za-z0-9]+$/.test(id)) return 'ignored';
    const charge = await stripe.charges.retrieve(id);
    const handle = charge?.metadata?.ashtra_lesson_handle;
    if (!HANDLE.test(handle || '')) return 'ignored';
    if (charge.id !== id || charge.livemode !== liveMode || !charge.paid || charge.currency !== 'usd' ||
        !Number.isSafeInteger(charge.amount_captured) || !Number.isSafeInteger(charge.amount_refunded) ||
        charge.amount_refunded < 0 || charge.amount_refunded > charge.amount_captured ||
        !/^pi_[A-Za-z0-9]+$/.test(charge.payment_intent)) throw new Error('Unverified charge');
    const { data } = await stripe.checkout.sessions.list({ payment_intent: charge.payment_intent, limit: 2 });
    const session = data?.[0];
    if (data?.length !== 1 || !validSession(session, handle, charge.amount_captured, 'complete') ||
        session.payment_intent !== charge.payment_intent) throw new Error('Unverified session');
    if (liveMode && session.metadata.ashtra_product !== 'pack') return 'ignored';
    if (dispute && charge.disputed !== true) return 'ignored';
    if (!dispute && !charge.amount_refunded) throw new Error('Refund pending');
    const kind = dispute ? 'disputed' : charge.amount_refunded === charge.amount_captured ? 'refunded' : 'partial_refund';
    return exception(event, session, kind, charge.amount_refunded);
  }

  async function receive(event) {
    if (!event || event.livemode !== liveMode || !EVENT.test(event.id || '')) return 'ignored';
    if (event.type === 'charge.refunded' || event.type === 'charge.dispute.created') return reviewCharge(event);
    const supported = new Set([
      'checkout.session.async_payment_failed',
      'checkout.session.completed',
      'checkout.session.expired',
      'checkout.session.async_payment_succeeded',
    ]);
    if (!supported.has(event.type)) return 'ignored';
    const object = event.data?.object;
    const sessionId = object?.id || '';
    const handle = object?.metadata?.ashtra_lesson_handle || '';
    if (!SESSION.test(sessionId) || !HANDLE.test(handle) || object?.client_reference_id !== handle)
      return 'ignored';

    const session = await stripe.checkout.sessions.retrieve(sessionId, {
      expand: ['payment_intent.latest_charge'],
    });
    if (session.id !== sessionId || !Number.isSafeInteger(session.amount_total) ||
        !validSession(session, handle, session.amount_total, session.status))
      throw new Error('Stripe session verification failed');
    const pack = session.metadata.ashtra_product === 'pack';
    if (liveMode && !pack) return 'ignored';
    if (session.status === 'expired' && session.payment_status !== 'paid') {
      if (pack) return rpc(packRpc, { p_action:'expired', p_order:handle,
        p_session:session.id, p_event:event.id, p_amount:session.amount_total });
      const expired = await rpc('ashtra_expire_lesson_checkout', {
        p_checkout_handle: handle, p_stripe_session_id: session.id,
      });
      return expired;
    }
    if (event.type === 'checkout.session.async_payment_failed' && session.payment_status === 'unpaid') {
      await exception(event, session, 'failed');
      if (pack) return rpc(packRpc, { p_action:'failed', p_order:handle,
        p_session:session.id, p_event:event.id, p_amount:session.amount_total });
      await rpc('ashtra_expire_lesson_checkout', {
        p_checkout_handle: handle, p_stripe_session_id: session.id,
      });
      return 'failed';
    }
    if (session.status !== 'complete' || session.payment_status !== 'paid') return 'waiting';

    let intent = session.payment_intent;
    if (typeof intent === 'string')
      intent = await stripe.paymentIntents.retrieve(intent, { expand: ['latest_charge'] });
    const charge = typeof intent?.latest_charge === 'object' ? intent.latest_charge : null;
    if (!intent || intent.status !== 'succeeded' || intent.amount_received !== session.amount_total ||
        intent.currency !== 'usd' || intent.metadata?.ashtra_lesson_handle !== handle ||
        intent.livemode !== liveMode || !charge || charge.disputed || charge.livemode !== liveMode || !charge.paid || charge.currency !== 'usd' ||
        charge.amount_captured !== session.amount_total)
      throw new Error('Stripe payment verification failed');

    // Never fulfil a previously refunded capture on a replay.
    if (charge.amount_refunded > 0) return 'already_refunded';
    if (charge.amount_refunded !== 0) throw new Error('Missing refund status');
    if (pack !== (intent.metadata.ashtra_product === 'pack')) throw new Error('Product mismatch');
    const result = pack ? await rpc(packRpc, {
      p_action: 'settle', p_order: handle, p_event: event.id, p_session: session.id, p_amount: session.amount_total,
    }) : await rpc('ashtra_confirm_lesson_checkout', {
      p_checkout_handle: handle,
      p_event_id: event.id,
      p_stripe_session_id: session.id,
      p_amount_cents: session.amount_total,
      p_currency: 'usd',
    });
    if (result === 'expired') {
      if (liveMode) throw new Error('Live capture needs review');
      const refund = await stripe.refunds.create({
        payment_intent: intent.id,
        amount: session.amount_total,
        reason: 'requested_by_customer',
        metadata: { ashtra_lesson_late_payment: session.id },
      }, { idempotencyKey: `ashtra-late-lesson-refund/${session.id}` });
      if (refund.livemode !== false || refund.amount !== session.amount_total || refund.status === 'failed')
        throw new Error('Late payment refund verification failed');
      return refund.status === 'succeeded' ? 'expired_refunded' : 'refund_pending';
    }
    if (result === 'review') return 'review';
    if (result !== 'confirmed') throw new Error('Lesson payment was not confirmed');
    if (!pack) await syncCalendar({ checkout_handle: handle });
    return 'confirmed';
  }

  async function audit(request) {
    const ticket=request.headers.get('Authorization')?.match(/^Bearer audit_([a-f0-9]{64})$/)?.[1];
    if (request.headers.has('Origin') || !ticket || request.method!=='POST') return reply(403,{ok:false});
    if (!webhookConfigured) return reply(503,{ok:false});
    const bytes=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(ticket));
    const digest=Array.from(new Uint8Array(bytes),b=>b.toString(16).padStart(2,'0')).join('');
    const q=await rpc('ashtra_claim_purchase_check',{p_digest:digest,p_test:!liveMode});
    if (!HANDLE.test(q?.attempt) || !HANDLE.test(q.order) || !SESSION.test(q.session)) return reply(403,{ok:false});
    let payment='unavailable', calendar=q.booking?'unavailable':'none';
    try {
      const session=await stripe.checkout.sessions.retrieve(q.session,{expand:['payment_intent.latest_charge']});
      const intent=session?.payment_intent, charge=intent?.latest_charge;
      const identityMatched=session?.id===q.session && validSession(session,q.order,q.amount,'complete') &&
        session.payment_status==='paid' && session.metadata.ashtra_product==='pack' &&
        intent?.status==='succeeded' && intent.livemode===liveMode && intent.amount_received===q.amount &&
        intent.currency==='usd' && intent.metadata?.ashtra_product==='pack' &&
        intent.metadata.ashtra_lesson_handle===q.order && charge?.paid===true && charge.livemode===liveMode &&
        charge.amount_captured===q.amount && charge.currency==='usd';
      payment=q.valid===true && identityMatched && charge.amount_refunded===0 &&
        charge.disputed===false ? 'matched':'review';
      if (identityMatched && charge.balance_transaction) {
        try {
          const balance = typeof charge.balance_transaction === 'string'
            ? await stripe.balanceTransactions.retrieve(charge.balance_transaction)
            : charge.balance_transaction;
          const facts=chargeFinanceFacts(charge,balance);
          if (facts) await rpc('ashtra_record_purchase_finance',{p_attempt:q.attempt,p_facts:facts});
        } catch { /* A restricted key or unavailable processor balance must not invalidate the payment check. */ }
      }
    } catch { /* Keep unavailable separate from a returned mismatch. */ }
    if (q.booking) {
      try {
        const event=await fetchImpl(new URL('/functions/v1/google-calendar?action=verify-event',endpoint),{
          method:'POST',redirect:'error',cache:'no-store',signal:AbortSignal.timeout(18000),
          headers:{...databaseHeaders(serviceKey),Authorization:'Bearer '+serviceKey},body:JSON.stringify(q.booking),
        });
        if (event.ok) calendar=(await event.json()).matched===true?'matched':'review';
      } catch { /* The payment check still counts if Calendar is offline. */ }
    }
    const ok=await rpc('ashtra_finish_purchase_check',{p_attempt:q.attempt,p_payment:payment,p_calendar:calendar});
    return reply(ok===true?200:409,{ok:ok===true});
  }

  return async function handle(request) {
    if (new URL(request.url).searchParams.get('audit')==='1') {
      try { return await audit(request); } catch { return reply(503,{ok:false}); }
    }
    const origin = request.headers.get('Origin') || '';
    const signature = request.headers.get('stripe-signature');
    if (signature) {
      if (request.method !== 'POST') return reply(405, { ok: false });
      if (!webhookConfigured) return reply(503, { configured: false });
      const length = Number(request.headers.get('Content-Length') || '0');
      if (length > MAX_BODY) return reply(413, { ok: false });
      const raw = await request.text();
      if (raw.length > MAX_BODY) return reply(413, { ok: false });
      let event;
      try {
        event = await stripe.webhooks.constructEventAsync(raw, signature, signingSecret, 300, cryptoProvider);
      } catch {
        return reply(400, { ok: false });
      }
      try { return reply(200, { result: await receive(event) }); }
      catch (error) {
        logger.error('Lesson checkout operation failed', {
          operation: 'webhook',
          ...safeFailureDetails(error),
        });
        return reply(503, { ok: false });
      }
    }

    if (!ORIGINS.has(origin)) return reply(403, { ok: false });
    if (request.method === 'OPTIONS')
      return new Response(null, { status: 204, headers: {
        'Access-Control-Allow-Origin': origin,
        'Access-Control-Allow-Headers': 'Content-Type, apikey, authorization',
        'Access-Control-Allow-Methods': 'POST, OPTIONS',
        'Access-Control-Max-Age': '300',
        'Cache-Control': 'no-store',
        'Vary': 'Origin',
      } });
    if (request.method !== 'POST') return reply(405, { ok: false }, origin);
    const requestUrl = new URL(request.url);
    if (liveMode) {
      const enabled = Boolean(webhookConfigured && env.ASHTRA_BROWSER_KEY &&
        env.ASHTRA_STRIPE_LIVE_PACKAGES_ENABLED === 'true' &&
        await rpc('ashtra_sales_ready', {}).catch(() => false) === true);
      if (requestUrl.searchParams.get('availability') === '1')
        return reply(200, { enabled: enabled && requestUrl.searchParams.get('scope') === 'package', live: true }, origin);
      if (!enabled) return reply(503, { configured: false }, origin);
    }
    // Readiness responses expose no provider configuration or key details.
    if (requestUrl.searchParams.get('availability') === '1') {
      const scope = requestUrl.searchParams.get('scope');
      if (scope === 'package' && !testPackageCheckoutConfigured()) {
        const grant = await rehearsal(request);
        return reply(200, grant ? {enabled:true,...grant} : {enabled:false},origin);
      }
      const enabled = scope === 'package'
        ? testPackageCheckoutConfigured()
        : scope === null && publicCheckoutConfigured();
      return reply(200, { enabled }, origin);
    }
    if (!(request.headers.get('Content-Type') || '').toLowerCase().startsWith('application/json'))
      return reply(415, { ok: false }, origin);
    if (Number(request.headers.get('Content-Length') || '0') > MAX_BODY)
      return reply(413, { ok: false }, origin);
    let body;
    try {
      const raw = await request.text();
      if (raw.length > MAX_BODY) return reply(413, { ok: false }, origin);
      body = JSON.parse(raw);
    } catch { return reply(400, { ok: false }, origin); }
    if (!body || typeof body !== 'object' || Array.isArray(body)) return reply(400, { ok: false }, origin);
    const gateOpen = liveMode ? body.action === 'package' : body.action === 'package'
      ? testPackageCheckoutConfigured() || (typeof body.order === 'string' && await rehearsal(request,body.order))
      : publicCheckoutConfigured();
    if (!gateOpen) return reply(503, { configured: false }, origin);
    try {
      if (body.action === 'status') return await status(body.session_id, origin);
      if (body.action === 'package') return await packageCheckout(body.order, origin, body.language,
        request.headers.get('Authorization'));
      if (body.action === 'checkout') return await checkout(body.checkout_handle, origin, body.language);
      return reply(400, { ok: false }, origin);
    } catch (error) {
      logger.error('Lesson checkout operation failed', {
        operation: body.action,
        ...safeFailureDetails(error),
      });
      return reply(503, { ok: false }, origin);
    }
  };
}


// Shared ASH-TRA Checkout branding.
// Colours follow the official parent organisation design tokens.
// Stripe file references are isolated between sandbox and live mode.
function ashtraCheckoutBranding(env, liveMode) {
  const logo = liveMode
    ? env.STRIPE_LIVE_BRAND_LOGO_ID
    : env.STRIPE_TEST_BRAND_LOGO_ID;

  const icon = liveMode
    ? env.STRIPE_LIVE_BRAND_ICON_ID
    : env.STRIPE_TEST_BRAND_ICON_ID;

  return {
    display_name: 'ASH-TRA',
    background_color: '#F2EDE4',
    button_color: '#503D4D',
    border_style: 'rectangular',
    ...(logo ? { logo: { type: 'file', file: logo } } : {}),
    ...(icon ? { icon: { type: 'file', file: icon } } : {}),
  };
}
