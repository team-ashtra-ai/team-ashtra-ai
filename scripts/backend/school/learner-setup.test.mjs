import test from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { sendLearnerSetup } from '../../../supabase/functions/send-approved-email/learner-setup.mjs';
import { canDeliverMessage } from '../../../supabase/functions/send-approved-email/policy.mjs';

const config={project:'https://test.supabase.co',key:'sb_secret_fixture',resend:'re_fixture',sender:'test@example.invalid',replyTo:'reply@example.invalid'};
const ticket='b'.repeat(64), url=config.project+'/functions/v1/send-approved-email/learner-setup';
const request=(headers={},body)=>new Request(url,{method:'POST',headers:{Authorization:'Bearer setup_'+ticket,...headers},body});

test('only one delivery for the approved pending learner, no session, password, email code or BCC in the ledger',async t=>{
  const previous=globalThis.fetch;
  t.after(()=>{globalThis.fetch=previous;});
  const job={id:crypto.randomUUID(),account:crypto.randomUUID(),recipient:'learner@example.invalid',locale:'pt-BR'};
  let claimed=false, calls=0, codeRequests=0;
  const deliveries=[],writes=[],provider=crypto.randomUUID();
  globalThis.fetch=async (endpoint,opts)=>{
    calls++;
    assert.equal(opts.redirect,'error');
    const body=JSON.parse(opts.body);
    if (endpoint==='https://api.resend.com/emails'){
      assert.equal(opts.headers['Idempotency-Key'],'ashtra-message-'+job.id);
      deliveries.push(body);
      return Response.json({id:provider});
    }
    assert.equal(opts.headers.apikey,config.key);
    if (endpoint.endsWith('/ashtra_claim_learner_setup')){
      assert.deepEqual(body,{p_digest:createHash('sha256').update(ticket).digest('hex')});
      if(claimed)return Response.json(null);
      claimed=true;
      return Response.json(job);
    }
    if (endpoint.endsWith('/auth/v1/admin/generate_link')){
      codeRequests++;
      assert.deepEqual(body,{type:'signup',email:job.recipient,redirect_to:'https://ash-tra.com/campus/'});
      return Response.json({id:job.account,email:job.recipient,verification_type:'signup',email_otp:'01234567',action_link:'never-send-this'});
    }
    assert.equal(opts.method,'PATCH');
    assert.ok(endpoint.includes(job.id+'&status=eq.sending&provider_message_id=is.null'));
    writes.push(body);
    return Response.json([{id:job.id}]);
  };
  assert.equal(await sendLearnerSetup(request({Authorization:'Bearer other'}),config),401);
  assert.equal(await sendLearnerSetup(request({Origin:'https://ash-tra.com'}),config),401);
  assert.equal(await sendLearnerSetup(request({},'{"recipient":"other@example.invalid"}'),config),401);
  assert.equal(calls,0);
  assert.equal(await sendLearnerSetup(request(),config),200);
  assert.equal(await sendLearnerSetup(request(),config),401);
  assert.equal(deliveries.length,1);
  assert.equal(codeRequests,1);
  const mail=deliveries[0];
  assert.deepEqual(mail.to,[job.recipient]);
  assert.equal(mail.bcc,undefined);
  assert.equal(mail.cc,undefined);
  assert.ok(mail.html.includes('href="https://ash-tra.com/campus/?setup=code&amp;lang=pt"'));
  assert.ok(mail.html.includes('01234567') && mail.text.includes('01234567'));
  assert.ok(!JSON.stringify(mail).includes('never-send-this'));
  assert.equal(writes.length,1);
  assert.deepEqual(writes[0],{status:'sent',provider_message_id:provider,sent_at:writes[0].sent_at});
  assert.equal(canDeliverMessage({...job,template_key:'learner_setup',status:'approved',category:'transactional',
    channel:'email',approved_at:'today',approved_by:'operator',payload:{}}),false);
});

test('mismatched identity, confirmed identity or Auth error cannot trigger an email',async t=>{
  const previous=globalThis.fetch;
  t.after(()=>{globalThis.fetch=previous;});
  const job={id:crypto.randomUUID(),account:crypto.randomUUID(),recipient:'learner@example.invalid',locale:'en'};
  for (const change of [{id:crypto.randomUUID()},{email:'other@example.invalid'},{email_confirmed_at:'today'},
                          {verification_type:'recovery'},{email_otp:'xx'},null]) {
    let failed=false;
    globalThis.fetch=async(endpoint,opts)=>{
      if (endpoint.endsWith('/ashtra_claim_learner_setup'))return Response.json(job);
      if (endpoint.endsWith('/auth/v1/admin/generate_link'))return change===null?new Response(null,{status:422}):
        Response.json({id:job.account,email:job.recipient,verification_type:'signup',email_otp:'123456',...change});
      assert.equal(opts.method,'PATCH');
      assert.deepEqual(JSON.parse(opts.body),{status:'failed'});
      failed=true;
      return Response.json([{id:job.id}]);
    };
    assert.equal(await sendLearnerSetup(request(),config),503);
    assert.ok(failed);
  }
});
