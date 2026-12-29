import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const code=readFileSync(new URL('../../../functions/api/session.js',import.meta.url),'utf8');
const {onRequestPost}=await import('data:text/javascript;base64,'+Buffer.from(code).toString('base64'));
function run(action,refresh,cookie='',area='campus',origin='https://ash-tra.com'){
  return onRequestPost({request:new Request('https://ash-tra.com/api/session',{
    method:'POST',headers:{Origin:origin,'Content-Type':'application/json',Cookie:cookie},
    body:JSON.stringify({action,refresh,area})})});
}
test('remembered session check is area specific and never returns the refresh credential',async()=>{
  for(const value of ['fixture_ABCD-123','fixture+abc/def=']){
    const save=await run('save',value);
    assert.equal(save.status,200);
    const set=save.headers.get('set-cookie');
    assert.match(set,/HttpOnly; Secure; SameSite=Strict/);
    const cookie=set.split(';')[0];
    const check=await run('check',null,cookie);
    assert.deepEqual(await check.json(),{present:true});
    assert.equal((await run('check',null,cookie,'admin')).status,401);
    assert.equal((await run('check',null,cookie,'campus','https://example.org')).status,403);
  }
  for(const malformed of ['fixture;path=/','fixture\r\ninvalid','fixture,invalid','A'.repeat(2049)])
    assert.equal((await run('save',malformed)).status,400);
});

test('resume rotates the cookie without following redirects or returning refresh tokens',async t=>{
  const cookie='__Host-ashtra-campus=fixture_previous';
  let redirected=true;
  t.mock.method(globalThis,'fetch',async (url,options)=>{
    assert.equal(options.redirect,'manual');
    assert.equal(JSON.parse(options.body).refresh_token,'fixture_previous');
    if(redirected)return new Response(null,{status:307,headers:{Location:'https://example.org/'}});
    return Response.json({access_token:'fixture_access',refresh_token:'fixture_next',expires_in:3600});
  });
  const failure=await run('resume',null,cookie);
  assert.equal(failure.status,502);
  assert.equal(failure.headers.get('location'),null);
  redirected=false;
  const success=await run('resume',null,cookie);
  assert.deepEqual(await success.json(),{access_token:'fixture_access',expires_in:3600});
  assert.match(success.headers.get('set-cookie'),/^__Host-ashtra-campus=fixture_next;/);
});
