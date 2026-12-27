// Never relay browser headers, personal fields, or service credentials.
// Only this production project can use the production Pages binding.
const production = 'https://girhytnjqizlklfpynkk.supabase.co';
const verifier = 'https://ash-tra.com/api/turnstile';
const direct = 'https://challenges.cloudflare.com/turnstile/v0/siteverify';

export async function verificationConfigured(endpoint, secret) {
  if (secret) return true;
  if (endpoint !== production) return false;
  try {
    const result = await fetch(verifier, { method: 'HEAD', redirect: 'error', signal: AbortSignal.timeout(3500) });
    return result.status === 204;
  } catch { return false; }
}

export async function verifyChallenge(endpoint, secret, token, origin) {
  if (!secret && endpoint !== production) return 503;
  try {
    const response = await fetch(secret ? direct : verifier, {
      method: 'POST', redirect: 'error', signal: AbortSignal.timeout(7500),
      ...(secret
        ? { body: new URLSearchParams({ secret, response: token }) }
        : { body: token, headers: { 'Content-Type': 'application/octet-stream' } }),
    });
    if (!response.ok || !response.headers.get('content-type')?.startsWith('application/json')) return 503;
    const proof = await response.json();
    return proof.success === true && proof.action === 'student_intake' && proof.hostname === new URL(origin).hostname
      ? 200 : 403;
  } catch { return 503; }
}
