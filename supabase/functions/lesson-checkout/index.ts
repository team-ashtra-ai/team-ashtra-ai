import { liveKeyConfigured } from '../_shared/stripe-live.mjs';
import { verificationConfigured } from '../_shared/turnstile.mjs';
import { serviceKey } from "../_shared/credentials.mjs";
import Stripe from "npm:stripe@23.4.0";
import { createLessonCheckoutHandler } from "./lesson-checkout.mjs";

declare const Deno: {
  env: { get(name: string): string | undefined };
  serve(handler: (request: Request) => Promise<Response>): void;
};

const env = {
  STRIPE_TEST_BRAND_LOGO_ID: Deno.env.get("STRIPE_TEST_BRAND_LOGO_ID"),
  STRIPE_TEST_BRAND_ICON_ID: Deno.env.get("STRIPE_TEST_BRAND_ICON_ID"),
  STRIPE_LIVE_BRAND_LOGO_ID: Deno.env.get("STRIPE_LIVE_BRAND_LOGO_ID"),
  STRIPE_LIVE_BRAND_ICON_ID: Deno.env.get("STRIPE_LIVE_BRAND_ICON_ID"),
  INTAKE_VERIFICATION_SET: Deno.env.get("ASHTRA_STRIPE_TEST_BOOKING_ENABLED") === "true" &&
    await verificationConfigured(Deno.env.get("SUPABASE_URL"), Deno.env.get("TURNSTILE_SECRET_KEY")) ? "true" : "false",
  SUPABASE_URL: Deno.env.get("SUPABASE_URL"),
  ASHTRA_BROWSER_KEY: (() => {
    try {
      const value = JSON.parse(Deno.env.get("SUPABASE_PUBLISHABLE_KEYS") || "{}").default;
      if (typeof value === "string" && value.startsWith("sb_publishable_")) return value;
    } catch { /* Retain support for the legacy anonymous API key. */ }
    return Deno.env.get("SUPABASE_ANON_KEY");
  })(),
  ASHTRA_SUPABASE_SECRET_KEY: serviceKey((name: string) => Deno.env.get(name)),
  ASHTRA_STRIPE_TEST_BOOKING_ENABLED: Deno.env.get("ASHTRA_STRIPE_TEST_BOOKING_ENABLED"),
  ASHTRA_STRIPE_TEST_BOOKING_EXPIRES_AT: Deno.env.get("ASHTRA_STRIPE_TEST_BOOKING_EXPIRES_AT"),
  ASHTRA_STRIPE_TEST_PACKAGE_ENABLED: Deno.env.get("ASHTRA_STRIPE_TEST_PACKAGE_ENABLED"),
  ASHTRA_STRIPE_TEST_PACKAGE_EXPIRES_AT: Deno.env.get("ASHTRA_STRIPE_TEST_PACKAGE_EXPIRES_AT"),
  ASHTRA_STRIPE_LIVE_PACKAGES_ENABLED: Deno.env.get("ASHTRA_STRIPE_LIVE_PACKAGES_ENABLED"),
  ASHTRA_STRIPE_LIVE_KEY: Deno.env.get("ASHTRA_STRIPE_LIVE_KEY"),
  ASHTRA_STRIPE_LIVE_SIGNING_SECRET: Deno.env.get("ASHTRA_STRIPE_LIVE_SIGNING_SECRET"),
  ASHTRA_STRIPE_TEST_KEY: Deno.env.get("ASHTRA_STRIPE_TEST_KEY"),
  ASHTRA_STRIPE_TEST_SIGNING_SECRET: Deno.env.get("ASHTRA_STRIPE_TEST_SIGNING_SECRET"),
};
const key = env.ASHTRA_STRIPE_TEST_KEY || "";
if (env.ASHTRA_STRIPE_TEST_BOOKING_ENABLED !== "true" || !key.startsWith("sk_test_") ||
    !env.ASHTRA_STRIPE_TEST_SIGNING_SECRET?.startsWith("whsec_") || !env.ASHTRA_SUPABASE_SECRET_KEY) {
  console.warn("Public test checkout unavailable", {
    disabled: env.ASHTRA_STRIPE_TEST_BOOKING_ENABLED !== "true",
    missingTestKey: !key.startsWith("sk_test_"),
    missingSigningKey: !env.ASHTRA_STRIPE_TEST_SIGNING_SECRET?.startsWith("whsec_"),
    missingDatabase: !env.ASHTRA_SUPABASE_SECRET_KEY,
  });
}
const stripe = key.startsWith("sk_test_")
  ? new Stripe(key, {
      httpClient: Stripe.createFetchHttpClient(),
      maxNetworkRetries: 1,
      timeout: 12000,
    })
  : null;

async function syncCalendar(input: { checkout_handle: string }) {
  const response = await fetch(`${env.SUPABASE_URL}/functions/v1/google-calendar?action=sync`, {
    method: 'POST', redirect: 'error', headers: {
      apikey: env.ASHTRA_SUPABASE_SECRET_KEY,
      Authorization: `Bearer ${env.ASHTRA_SUPABASE_SECRET_KEY}`,
      'Content-Type': 'application/json',
    }, body: JSON.stringify(input), signal: AbortSignal.timeout(18000),
  });
  if (!response.ok) throw new Error('Calendar event sync failed');
}

const testCheckout = createLessonCheckoutHandler({
  stripe,
  env,
  cryptoProvider: Stripe.createSubtleCryptoProvider(),
  syncCalendar,
});

// Keep clients, webhook verification and database settlement separate even
// while creation is paused. A disabled storefront still owes paid orders.
const liveKey = env.ASHTRA_STRIPE_LIVE_KEY || "";
const liveCheckout = createLessonCheckoutHandler({
  liveMode: true,
  stripe: liveKeyConfigured(liveKey) ? new Stripe(liveKey, {
    httpClient: Stripe.createFetchHttpClient(), maxNetworkRetries: 1, timeout: 12000,
  }) : null,
  env,
  cryptoProvider: Stripe.createSubtleCryptoProvider(),
});
Deno.serve(request => new URL(request.url).searchParams.get("mode") === "live"
  ? liveCheckout(request) : testCheckout(request));
