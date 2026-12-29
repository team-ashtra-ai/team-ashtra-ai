// Only the school room can issue a single-use capability. This endpoint
// receives no login cookie, student email, room link or lesson identifier.
const site = 'https://ash-tra.com';
const service = 'https://girhytnjqizlklfpynkk.supabase.co/rest/v1/rpc/ashtra_room_relay';
const apikey = 'sb_publishable_O7ivqw2NZAkH_tfFu-cq5g_g9cgFGB9';
const headers = { 'Cache-Control':'private, no-store', 'X-Content-Type-Options':'nosniff' };
const reply = (status, body = {}) => Response.json(body,{status,headers});
const configured = env => /^[a-f0-9]{32}$/i.test(env.TURN_KEY_ID || '') &&
  Boolean(env.TURN_KEY_API_TOKEN) && ['sandbox','all'].includes(env.ASHTRA_RELAY_SCOPE);

export function onRequestHead({env}) {
  return new Response(null,{status:configured(env)?204:503,headers});
}

export async function onRequestPost({request,env}) {
  if (new URL(request.url).origin !== site || request.headers.get('Origin') !== site ||
      request.headers.get('Content-Type') !== 'application/json') return reply(403);
  if (Number(request.headers.get('Content-Length')) > 120) return reply(413);
  try {
    const raw = await request.text();
    if (raw.length > 120) return reply(413);
    const {ticket} = JSON.parse(raw);
    if (typeof ticket !== 'string' || !/^[a-f0-9]{64}$/.test(ticket)) return reply(403);
    if (!configured(env)) return reply(503);
    const options = {method:'POST',redirect:'manual',signal:AbortSignal.timeout(4000)};
    const access = await fetch(service,{...options,headers:{apikey,'Content-Type':'application/json'},
      body:JSON.stringify({p_ticket:ticket})});
    if (!access.ok) return reply(403);
    const {ttl,test} = await access.json();
    if (!Number.isInteger(ttl) || ttl<60 || ttl>5100 || typeof test!=='boolean' ||
        (!test && env.ASHTRA_RELAY_SCOPE !== 'all')) return reply(403);
    const target='https://rtc.live.cloudflare.com/v1/turn/keys/'+env.TURN_KEY_ID+'/credentials/generate-ice-servers';
    const result=await fetch(target,{...options,headers:{
      Authorization:'Bearer '+env.TURN_KEY_API_TOKEN,'Content-Type':'application/json',
    },body:JSON.stringify({ttl})});
    if (!result.ok) return reply(503);
    const {iceServers}=await result.json();
    if (!Array.isArray(iceServers)) return reply(503);
    const servers=[];
    for (const server of iceServers) {
      const urls=[].concat(server?.urls||[]).filter(url=>typeof url==='string' &&
        /^turns?:turn\.cloudflare\.com:(?:80|443|3478|5349)(?:\?transport=(?:tcp|udp))?$/.test(url));
      if (urls.length && typeof server.username==='string' && typeof server.credential==='string')
        servers.push({urls,username:server.username,credential:server.credential});
    }
    return servers.length ? reply(200,{servers}) : reply(503);
  } catch { return reply(503); }
}
