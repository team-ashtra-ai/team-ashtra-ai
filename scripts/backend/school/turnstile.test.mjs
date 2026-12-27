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
    assert.equal(options.redirect,'error');
    if(url===verifier){
      const request=new Request(url,options);
      if(request.method==='POST'){
        assert.equal(options.body,proof);
        assert.deepEqual(Object.keys(options.headers),['Content-Type']);
        request.headers.set('content-length',String(proof.length));
      }
      return onRequest({request,env});
    }
    assert.equal(url,'https://challenges.cloudflare.com/turnstile/v0/siteverify');
    assert.equal(options.body.get('secret'),env.TURNSTILE_SECRET_KEY);
    assert.equal(options.body.get('response'),proof);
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
