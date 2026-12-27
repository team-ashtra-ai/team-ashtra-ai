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
    const checked = await fetch('https://challenges.cloudflare.com/turnstile/v0/siteverify', {
      method: 'POST', redirect: 'error', signal: AbortSignal.timeout(5000),
      body: new URLSearchParams({ secret, response }),
    });
    if (!checked.ok) return reply(503);
    const { success, hostname, action, 'error-codes': codes } = await checked.json();
    if (codes?.some(code => ['invalid-input-secret','missing-input-secret','internal-error'].includes(code)))
      return reply(503);
    if (success !== true || action !== 'student_intake' || !['ash-tra.com','www.ash-tra.com'].includes(hostname))
      return reply(200);
    return reply(200, { success, hostname, action });
  } catch {
    return reply(503);
  }
}
