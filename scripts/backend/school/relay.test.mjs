import test from 'node:test';
import assert from 'node:assert/strict';
import {onRequestPost,onRequestHead} from '../../../functions/api/class-relay.js';

const origin='https://ash-tra.com';
const ticket='a'.repeat(64);
const env={TURN_KEY_ID:'b'.repeat(32),TURN_KEY_API_TOKEN:'server-only-fixture',ASHTRA_RELAY_SCOPE:'sandbox'};
const call=(body={ticket},source=origin,config=env)=>onRequestPost({env:config,request:new Request(origin+'/api/class-relay',{
  method:'POST',headers:{origin:source,'Content-Type':'application/json',authorization:'Bearer user'},
  body:JSON.stringify(body)})});

test('relay requires a one-use room ticket, enforces environment and never returns the server key',async t=>{
  const saved=globalThis.fetch;
  t.after(()=>{globalThis.fetch=saved;});
  let grant={},used=0;
  globalThis.fetch=async(url,opt)=>{
    if(url.endsWith('/ashtra_room_relay')){
      assert.equal(opt.headers.Authorization,undefined);
      assert.deepEqual(JSON.parse(opt.body),{p_ticket:ticket});
      return Response.json(grant);
    }
    assert.equal(url,'https://rtc.live.cloudflare.com/v1/turn/keys/'+env.TURN_KEY_ID+'/credentials/generate-ice-servers');
    assert.equal(opt.headers.Authorization,'Bearer '+env.TURN_KEY_API_TOKEN);
    assert.deepEqual(JSON.parse(opt.body),{ttl:3200});
    used++;
    return Response.json({iceServers:[
      {urls:['stun:stun.cloudflare.com:3478']},
      {urls:['turns:turn.cloudflare.com:443?transport=tcp','turn:other.invalid:80'],username:'user',credential:'limited'},
    ],internal:env});
  };
  assert.equal(onRequestHead({env:{}}).status,503);
  assert.equal(onRequestHead({env}).status,204);
  assert.equal((await call({ticket},'https://other.invalid')).status,403);
  assert.equal((await call({ticket:'x'})).status,403);
  assert.equal((await call()).status,403);
  grant={test:false,ttl:3200};
  assert.equal((await call()).status,403);
  grant={test:true,ttl:99999};
  assert.equal((await call()).status,403);
  assert.equal(used,0);
  grant={test:true,ttl:3200};
  const result=await call();
  assert.equal(result.status,200);
  assert.ok(result.headers.get('cache-control').includes('no-store'));
  assert.deepEqual(await result.json(),{servers:[{urls:['turns:turn.cloudflare.com:443?transport=tcp'],username:'user',credential:'limited'}]});
  assert.equal(used,1);
});


test('optional coturn issues expiring opaque credentials only after authorised sandbox ticket',async t=>{
  const saved=globalThis.fetch;t.after(()=>globalThis.fetch=saved);
  const {createHmac}=await import('node:crypto');
  const cfg={ASHTRA_RELAY_PROVIDER:'coturn',ASHTRA_RELAY_SCOPE:'sandbox',
    ASHTRA_COTURN_URLS:'turn:turn.ash-tra.com:3478?transport=udp,turns:turn.ash-tra.com:5349?transport=tcp',
    ASHTRA_COTURN_SECRET:'fixture-only-secret-at-least-32-bytes'};
  let grant={test:true,ttl:1200},calls=0;
  globalThis.fetch=async (url,opts)=>{
    calls++;
    assert.ok(url.endsWith('/ashtra_room_relay'));
    assert.deepEqual(JSON.parse(opts.body),{p_ticket:ticket});
    return Response.json(grant);
  };
  assert.equal(onRequestHead({env:cfg}).status,204);
  assert.equal(onRequestHead({env:{...cfg,ASHTRA_COTURN_URLS:'turn:other.invalid:3478'}}).status,503);
  assert.equal(onRequestHead({env:{...cfg,ASHTRA_COTURN_SECRET:'weak'}}).status,503);
  assert.equal((await call({ticket},origin,{...cfg,ASHTRA_COTURN_URLS:'turn:other.invalid:3478'})).status,503);
  assert.equal(calls,0);
  grant={test:false,ttl:1200};assert.equal((await call({ticket},origin,cfg)).status,403);
  grant={test:true,ttl:1200};
  const start=Math.floor(Date.now()/1000),res=await call({ticket},origin,cfg);
  assert.equal(res.status,200);assert.match(res.headers.get('cache-control'),/no-store/);
  const {servers}=await res.json(),[ice]=servers;
  assert.equal(servers.length,1);assert.deepEqual(ice.urls,cfg.ASHTRA_COTURN_URLS.split(','));
  const expires=Number(ice.username.split(':')[0]);assert.ok(expires>=start+1200&&expires<=start+1201);
  assert.equal(ice.credential,createHmac('sha1',cfg.ASHTRA_COTURN_SECRET).update(ice.username).digest('base64'));
  assert.ok(!JSON.stringify(servers).includes(cfg.ASHTRA_COTURN_SECRET));
  assert.equal(calls,2);
});
