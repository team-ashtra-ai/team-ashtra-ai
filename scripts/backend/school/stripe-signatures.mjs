// Local-only signature contract. Import the same pinned SDK as the Edge Function.
// Run with deno run --node-modules-dir=none --allow-env --allow-read --allow-sys scripts/backend/school/stripe-signatures.mjs
import Stripe from 'npm:stripe@23.4.0';
import assert from 'node:assert/strict';
import { createLessonCheckoutHandler } from '../../../supabase/functions/lesson-checkout/lesson-checkout.mjs';

const key = 'sk_test_' + crypto.randomUUID();
const secret = 'whsec_' + crypto.randomUUID();
const sdk = new Stripe(key, { httpClient: Stripe.createFetchHttpClient() });
const cryptoProvider = Stripe.createSubtleCryptoProvider();
const handle = createLessonCheckoutHandler({
  stripe: sdk, cryptoProvider,
  env: {
    SUPABASE_URL: 'https://example.invalid', ASHTRA_SUPABASE_SECRET_KEY: 'fixture',
    ASHTRA_STRIPE_TEST_KEY: key, ASHTRA_STRIPE_TEST_SIGNING_SECRET: secret,
    ASHTRA_STRIPE_TEST_BOOKING_ENABLED: 'true',
  },
  fetchImpl: () => { throw Error('Unexpected database call'); },
});
const payload = JSON.stringify({id:'evt_contract', type:'unrelated.event', livemode:false});
const signed = (timestamp) => sdk.webhooks.generateTestHeaderStringAsync({payload,secret,timestamp,cryptoProvider});
const post = (signature,body=payload) => handle(new Request('https://example.invalid/', {
  method:'POST', body, headers:{'stripe-signature':signature},
}));
const now = Math.floor(Date.now()/1000);
const signature = await signed(now);
const response = await post(signature);
assert.equal(response.status, 200);
assert.deepEqual(await response.json(), {result:'ignored'});
assert.equal((await post(signature, payload+' ')).status, 400);
assert.equal((await post(await signed(now-600))).status, 400);
console.log('Stripe SDK locally signed raw body accepted, modified body and stale signature rejected.');
