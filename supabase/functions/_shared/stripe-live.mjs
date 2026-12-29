// Restricted keys may create Checkout Sessions without granting payout access.
export const liveKeyConfigured = key => typeof key === 'string' && /^(?:rk|sk)_live_[A-Za-z0-9]+$/.test(key);
export const signingConfigured = (live, test) =>
  typeof live === 'string' && /^whsec_[A-Za-z0-9]+$/.test(live) && live !== test;

// Only run after the HQ admin check. The date filter rules out customer records.
// This proves read permission only. Never create a session as a diagnostic.
export async function liveReadAccess(key, fetchImpl = fetch) {
  if (!liveKeyConfigured(key)) return false;
  try {
    const result = await fetchImpl('https://api.stripe.com/v1/checkout/sessions?limit=1&created%5Blt%5D=1', {
      method: 'GET', headers: { Authorization: 'Bearer ' + key }, redirect: 'error',
      credentials: 'omit', cache: 'no-store', signal: AbortSignal.timeout(4500),
    });
    if (!result.ok) return false;
    const page = await result.json();
    return page?.object === 'list' && Array.isArray(page.data) && page.data.length === 0;
  } catch { return false; }
}
