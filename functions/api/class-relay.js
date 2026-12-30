// Only the school room can issue a single-use capability. This endpoint
// receives no login cookie, student email, room link or lesson identifier.
const site = 'https://ash-tra.com';
const service = 'https://girhytnjqizlklfpynkk.supabase.co/rest/v1/rpc/ashtra_room_relay';
const apikey = 'sb_publishable_O7ivqw2NZAkH_tfFu-cq5g_g9cgFGB9';
const headers = { 'Cache-Control':'private, no-store', 'X-Content-Type-Options':'nosniff' };
const reply = (status, body = {}) => Response.json(body,{status,headers});
// Self-hosted coturn is optional; retain the existing managed provider unless
// explicitly configured. Only school-domain TURN hosts are accepted.
const coturnURLs = env => typeof env.ASHTRA_COTURN_URLS==='string' && env.ASHTRA_COTURN_URLS.length<=500
  ? [...new Set(env.ASHTRA_COTURN_URLS.split(',').map(x=>x.trim()))] : [];
const validCoturnURL=url=>/^turns?:[a-z0-9-]+\.ash-tra\.com:(?:443|3478|5349)(?:\?transport=(?:tcp|udp))?$/.test(url);
const provider=env=>env.ASHTRA_RELAY_PROVIDER||'cloudflare';
const configured = env => ['sandbox','all'].includes(env.ASHTRA_RELAY_SCOPE) && (
  provider(env)==='coturn' ? (typeof env.ASHTRA_COTURN_SECRET==='string' && env.ASHTRA_COTURN_SECRET.length>=32 &&
    env.ASHTRA_COTURN_SECRET.length<=256 && coturnURLs(env).length>=1 && coturnURLs(env).length<=4 &&
    coturnURLs(env).every(validCoturnURL)) :
  provider(env)==='cloudflare' && /^[a-f0-9]{32}$/i.test(env.TURN_KEY_ID || '') && Boolean(env.TURN_KEY_API_TOKEN));
async function coturnCredentials(env,ttl) {
  // coturn TURN REST authentication uses HMAC-SHA1 as the protocol-defined MAC,
  // with an expiry timestamp and opaque random ID rather than a learner identity.
  const username=Math.floor(Date.now()/1000+ttl)+':'+crypto.randomUUID();
  const encoder=new TextEncoder();
  const key=await crypto.subtle.importKey('raw',encoder.encode(env.ASHTRA_COTURN_SECRET),{name:'HMAC',hash:'SHA-1'},false,['sign']);
  const signature=new Uint8Array(await crypto.subtle.sign('HMAC',key,encoder.encode(username)));
  return [{urls:coturnURLs(env),username,credential:btoa(String.fromCharCode(...signature))}];
}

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
    if (provider(env)==='coturn') return reply(200,{servers:await coturnCredentials(env,ttl)});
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
