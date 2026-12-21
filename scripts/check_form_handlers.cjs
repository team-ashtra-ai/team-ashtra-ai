// Check the current bilingual public intake, its protected adapter and receipt.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const read = path=>fs.readFileSync(path,'utf8');
const endpoint='https://girhytnjqizlklfpynkk.supabase.co/functions/v1/intake';
const config={window:{}};
vm.runInNewContext(read('assets/js/site-config.js'),config);
assert.equal(config.window.ASHTRA_CONFIG.emailProvider,'resend');
assert.equal(config.window.ASHTRA_CONFIG.intakeEndpoint,endpoint);

const requests=read('requests.js');
assert.equal(requests.split(endpoint).length-1,1);
assert.ok(requests.includes('https://challenges.cloudflare.com/turnstile/'));
assert.doesNotMatch(requests,/api\.resend\.com|mailto:|__INBOX__/i);
for (const language of ['', 'pt-br/']) {
  for (const page of ['english/contact','portuguese/contact','consultation','apply']) {
    const markup=read(language+page+'/index.html');
    assert.equal(markup.match(/src="\/requests\.js\?v=[0-9a-f]+"/g)?.length,1);
    assert.match(markup,/<form id="study-request"[^>]*method="post"/);
    assert.match(markup,/id="request-desk"[^>]*data-key="[^"]+"[^>]*hidden/);
    assert.match(markup,/id="verification"/);
    assert.match(markup,/id="request-result" role="status"/);
    assert.match(markup,/name="privacy"[^>]*required/);
    assert.doesNotMatch(markup,/<form[^>]*action=/i);
  }
}

const adapter=read('project002/intake.js');
assert.ok(adapter.includes(endpoint));
const calls=[];
let status=503;
const context={AbortSignal,fetch:async(url,request)=>{
  assert.equal(url,endpoint);
  calls.push(JSON.parse(request.body));
  return {status,json:async()=>({ok:true})};
}};
vm.runInNewContext(adapter,context);
const data={id:'form-test-id',intent:'lesson',service:'celpe',name:'Test Student',email:'student@example.invalid',
  goal:'CELPE-Bras preparation',privacy:true,locale:'pt-BR'};
(async()=>{
  await assert.rejects(context.submitToSchool('portuguese',data,''));
  await assert.rejects(context.submitToSchool('portuguese',data,'verified-test'));
  assert.equal(calls[0].submission_id,data.id);
  assert.equal(calls[0].fields['consent-marketing'],undefined);
  assert.equal(calls[0].turnstile_token,'verified-test');
  status=202;
  assert.equal(await context.submitToSchool('portuguese',data,'verified-test'),202);
  console.log('Bilingual intake markup, verification, privacy and affirmative receipt checks passed.');
})().catch(error=>{console.error(error);process.exitCode=1;});
