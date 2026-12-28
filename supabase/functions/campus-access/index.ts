import { liveKeyConfigured, signingConfigured, liveReadAccess } from '../_shared/stripe-live.mjs';
import { verificationConfigured } from '../_shared/turnstile.mjs';
// Account activation is separate from the private classroom invitation. No
// user address, proof, password, account ID or provider response is logged.
import { serviceKey, databaseHeaders } from '../_shared/credentials.mjs';

const allowed = new Set(['https://ash-tra.com', 'https://www.ash-tra.com']);
const claimPattern = /^[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/i;
const read = (name: string) => Deno.env.get(name);

Deno.serve(async (request: Request) => {
  const origin = request.headers.get('Origin') || '';
  const headers = {
    'Cache-Control': 'no-store',
    Vary: 'Origin',
    'Access-Control-Allow-Origin': allowed.has(origin) ? origin : 'https://ash-tra.com',
    'Access-Control-Allow-Methods': 'POST,OPTIONS',
    'Access-Control-Allow-Headers': 'authorization,apikey,content-type',
  };
  const reply = (status: number, body: object = { ok: false }) => Response.json(body, { status, headers });
  if (!allowed.has(origin)) return reply(403);
  if (request.method === 'OPTIONS') return new Response(null, { status: 204, headers });
  if (request.method !== 'POST') return reply(405);
  if (!request.headers.get('content-type')?.startsWith('application/json')) return reply(415);
  if (Number(request.headers.get('content-length')) > 1500) return reply(413);
  const host = read('SUPABASE_URL');
  const key = serviceKey(read);
  if (!host || !key) return reply(503);
  try {
    const raw = await request.text();
    if (raw.length > 1500) return reply(413);
    const input = JSON.parse(raw);
    const send = (path: string, data: object, auth: Record<string, string> = databaseHeaders(key)) =>
      fetch(host + path, {
        method: 'POST',
        headers: auth,
        redirect: 'error',
        signal: AbortSignal.timeout(7000),
        body: JSON.stringify(data),
      });
    // Return only booleans, only after the existing HQ allowlist accepts the JWT.
    if (input?.action === 'health') {
      const bearer = request.headers.get('Authorization');
      const apikey = request.headers.get('apikey');
      if (!bearer?.startsWith('Bearer ') || !apikey) return reply(403);
      const admin = await send(
        '/rest/v1/rpc/ashtra_school_is_admin',
        {},
        {
          apikey,
          'Content-Type': 'application/json',
          Authorization: bearer,
        },
      );
      if (!admin.ok || (await admin.json()) !== true) return reply(403);
      const live = read('ASHTRA_STRIPE_LIVE_KEY');
      const [turnstile, liveRead, liveOffer] = await Promise.all([
        verificationConfigured(host, read('TURNSTILE_SECRET_KEY')),
        liveReadAccess(live),
        send('/rest/v1/rpc/ashtra_sales_ready', {})
          .then(async result => result.ok && await result.json() === true).catch(() => false),
      ]);
      return reply(200, {
        turnstile, liveRead, liveOffer,
        liveKey: liveKeyConfigured(live),
        liveWebhook: signingConfigured(read('ASHTRA_STRIPE_LIVE_SIGNING_SECRET'), read('ASHTRA_STRIPE_TEST_SIGNING_SECRET')),
        liveSwitch: read('ASHTRA_STRIPE_LIVE_PACKAGES_ENABLED') === 'true',
        testCheckout: read('ASHTRA_STRIPE_TEST_BOOKING_ENABLED') === 'true',
        testKey: Boolean(read('ASHTRA_STRIPE_TEST_KEY')?.startsWith('sk_test_')),
        webhook: Boolean(read('ASHTRA_STRIPE_TEST_SIGNING_SECRET')?.startsWith('whsec_')),
        emailKey: Boolean(read('RESEND_API_KEY')),
        sender: Boolean(read('ASHTRA_RESEND_FROM')),
        automation: (read('ASHTRA_AUTOMATION_TOKEN')?.length || 0) >= 32,
      });
    }
    const email = typeof input?.email === 'string' ? input.email.trim().toLowerCase() : '';
    if (
      input?.action !== 'activate' ||
      typeof input.claim !== 'string' ||
      !claimPattern.test(input.claim) ||
      !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) ||
      email.length > 254 ||
      typeof input.password !== 'string' ||
      input.password.length < 12 ||
      new TextEncoder().encode(input.password).length > 72
    )
      return reply(400);
    const check = await send('/rest/v1/rpc/ashtra_invitation_valid', {
      p_claim: input.claim,
      p_email: email,
    });
    if (!check.ok || (await check.json()) !== true) return reply(409);
    // Only the address bound to the expiring email claim. Never change the
    // password or permissions of an existing user. Normal login consumes the
    // claim under the verified user's own JWT in ashtra_school_desk.
    const created = await send('/auth/v1/admin/users', {
      email,
      password: input.password,
      email_confirm: true,
    });
    if (!created.ok) return reply(409);
    return reply(201, { ok: true });
  } catch {
    return reply(503);
  }
});
