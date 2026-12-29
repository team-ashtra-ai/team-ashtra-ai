// Only the production origin can persist a refresh token. Never log requests.
const origin = 'https://ash-tra.com';
const api = 'https://girhytnjqizlklfpynkk.supabase.co/auth/v1/token?grant_type=refresh_token';
const apikey = 'sb_publishable_O7ivqw2NZAkH_tfFu-cq5g_g9cgFGB9';

export async function onRequestPost({request}) {
  const headers = new Headers({'Cache-Control':'private, no-store'});
  const reply = (status, body = {}) => Response.json(body, {status, headers});
  if (new URL(request.url).origin !== origin || request.headers.get('Origin') !== origin ||
      request.headers.get('Content-Type') !== 'application/json') return reply(403);
  const data = await request.json().catch(() => null);
  if (!['campus','admin'].includes(data?.area)) return reply(400);
  const name = '__Host-ashtra-' + data.area;
  const set = (value, age) => headers.set('Set-Cookie',
    name + '=' + value + '; Path=/; HttpOnly; Secure; SameSite=Strict; Max-Age=' + age);
  // Accept both URL-safe and padded base64. Reject cookie separators,
  // whitespace and control characters on both write and read.
  const valid = value => typeof value === 'string' && value.length <= 2048 &&
    /^[a-zA-Z0-9._~+/-]{8,}={0,2}$/.test(value);
  if (data.action === 'clear') {
    set('', 0);
    return reply(200);
  }
  if (data.action === 'save' && valid(data.refresh)) {
    set(data.refresh, 604800);
    return reply(200);
  }
  if (!['resume','check'].includes(data.action)) return reply(400);
  const refresh = request.headers.get('Cookie')?.split(/;\s*/).find(c => c.startsWith(name+'='))?.slice(name.length+1);
  if (!valid(refresh)) return reply(401);
  if (data.action === 'check') return reply(200, {present:true});
  try {
    const response = await fetch(api, {
      method:'POST', redirect:'manual', signal:AbortSignal.timeout(10000),
      headers:{apikey,'Content-Type':'application/json'},
      body:JSON.stringify({refresh_token:refresh}),
    });
    // Never follow a redirect or pass it back to the browser.
    if (response.status >= 300 && response.status < 400) return reply(502);
    if (!response.ok) {
      if ([400,401].includes(response.status)) set('',0);
      return reply(response.status);
    }
    const session = await response.json();
    if (!valid(session.refresh_token) || !session.access_token) return reply(502);
    set(session.refresh_token,604800);
    return reply(200,{access_token:session.access_token,expires_in:session.expires_in});
  } catch { return reply(503); }
}
