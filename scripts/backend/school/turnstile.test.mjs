import {test} from 'node:test';
import assert from 'node:assert/strict';
import {onRequest} from '../../../functions/api/turnstile.js';
import {verificationConfigured,verifyChallenge} from '../../../supabase/functions/_shared/turnstile.mjs';
const endpoint='https://girhytnjqizlklfpynkk.supabase.co';
const origin='https://ash-tra.com';
const verifier=origin+'/api/turnstile';
const proof='sample-opaque-challenge';

test('Pages binding keeps form data separate, fails closed and rejects replay', async t=>{
  const old=globalThis.fetch;
  t.after(()=>{globalThis.fetch=old});
  const env={TURNSTILE_SECRET_KEY:'fixture-key'};
  let uses=0;
  globalThis.fetch=async(url,options)=>{
    if(url===verifier){
      assert.equal(options.redirect,'error');
      const request=new Request(url,options);
      if(request.method==='POST'){
        assert.equal(options.body,proof);
        assert.deepEqual(Object.keys(options.headers),['Content-Type']);
        request.headers.set('content-length',String(proof.length));
      }
      return onRequest({request,env});
    }
    assert.equal(url,'https://challenges.cloudflare.com/turnstile/v0/siteverify');
    assert.equal(options.redirect,'manual');
    assert.equal(options.headers['Content-Type'],'application/json');
    assert.deepEqual(JSON.parse(options.body),{secret:env.TURNSTILE_SECRET_KEY,response:proof});
    return Response.json(uses++ ? {success:false,'error-codes':['timeout-or-duplicate']} :
      {success:true,hostname:'ash-tra.com',action:'student_intake'});
  };
  assert.equal(await verificationConfigured(endpoint),true);
  assert.equal(await verifyChallenge(endpoint,null,proof,origin),200);
  assert.equal(await verifyChallenge(endpoint,null,proof,origin),403);
  assert.equal(uses,2);
  env.TURNSTILE_SECRET_KEY='';
  assert.equal(await verifyChallenge(endpoint,null,proof,origin),503);
  assert.equal(await verificationConfigured(endpoint),false);
  assert.equal(await verifyChallenge('https://other.invalid',null,proof,origin),503);
  assert.equal((await onRequest({request:new Request(verifier,{headers:{Origin:origin}}),env})).status,403);
  globalThis.fetch=async()=>new Response('<html>redirect</html>');
  assert.equal(await verifyChallenge(endpoint,null,proof,origin),503);
});

test('Pages distinguishes a rejected token from an unavailable verifier without following redirects', async t=>{
  const old=globalThis.fetch;
  t.after(()=>{globalThis.fetch=old});
  const env={TURNSTILE_SECRET_KEY:'fixture-key'};
  const good={success:true,hostname:'ash-tra.com',action:'student_intake'};
  for(const [status,body,expected] of [
    [400,{success:false,'error-codes':['invalid-input-response']},200],
    [400,{success:false,'error-codes':['invalid-input-secret']},503],
    [200,{success:false,'error-codes':['internal-error']},503],
    [200,{...good,action:'bad-action'},200],
    [200,{...good,hostname:'other.invalid'},200],
    [302,good,502],[400,good,503],[500,good,502]
  ]){
    globalThis.fetch=async()=>Response.json(body,{status});
    const request=new Request(verifier,{method:'POST',body:proof,
      headers:{'Content-Type':'application/octet-stream','Content-Length':String(proof.length)}});
    const result=await onRequest({request,env});
    assert.equal(result.status,expected);
    assert.deepEqual(await result.json(),{success:false});
  }
});
