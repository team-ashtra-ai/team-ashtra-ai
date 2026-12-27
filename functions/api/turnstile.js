// Cloudflare Pages owns the encrypted widget binding. This route verifies one
// challenge only. It has no database access and receives no applicant fields.
const headers = { 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff' };
const reply = (status, result = { success: false }) => Response.json(result, { status, headers });

export async function onRequest({ request, env }) {
  if (new URL(request.url).hostname !== 'ash-tra.com' || request.headers.has('Origin'))
    return reply(403);
  const secret = env.TURNSTILE_SECRET_KEY;
  if (!secret) return reply(503);
  if (request.method === 'HEAD') return new Response(null, { status: 204, headers });
  if (request.method !== 'POST') return reply(405);
  if (request.headers.get('content-type') !== 'application/octet-stream') return reply(415);
  const bytes = Number(request.headers.get('content-length'));
  if (!Number.isInteger(bytes) || bytes < 10 || bytes > 2048) return reply(400);
  try {
    const response = await request.text();
    if (response.length !== bytes || !/^[!-~]+$/.test(response)) return reply(400);
    // Workers supports manual redirects. Never follow one with the secret.
    const checked = await fetch('https://challenges.cloudflare.com/turnstile/v0/siteverify', {
      method: 'POST', redirect: 'manual', signal: AbortSignal.timeout(5000),
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ secret, response }),
    });
    if (checked.status !== 200 && checked.status !== 400) return reply(502);
    const { success, hostname, action, 'error-codes': codes } = await checked.json();
    if (success === false && Array.isArray(codes) && codes.length &&
        codes.every(code => ['invalid-input-response', 'timeout-or-duplicate'].includes(code)))
      return reply(200);
    if (checked.status !== 200 || success !== true || codes?.length) return reply(503);
    if (action !== 'student_intake' || !['ash-tra.com','www.ash-tra.com'].includes(hostname))
      return reply(200);
    return reply(200, { success, hostname, action });
  } catch (error) {
    return reply(error?.name === 'TimeoutError' ? 504 : 502);
  }
}
