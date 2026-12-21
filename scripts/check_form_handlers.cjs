// Check the original layout, both header copies and the Project 002 adapter.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const read = path=>fs.readFileSync(path,'utf8');
const source=read('assets/js/site.js');
const endpoint='https://girhytnjqizlklfpynkk.supabase.co/functions/v1/intake';
const config={window:{}};
vm.runInNewContext(read('assets/js/site-config.js'),config);
assert.equal(config.window.ASHTRA_CONFIG.emailProvider,'resend');
assert.equal(config.window.ASHTRA_CONFIG.intakeEndpoint,endpoint);
assert.ok(read('project002/intake.js').includes(endpoint));
assert.equal(source.match(/addEventListener\(["']submit["']/g).length,1);
const pages=['contact','apply','consultation','prices','partials/site-header'].map(p=>read((p.startsWith('partials/')?'':'project002/original/')+p+'/index.html'));
for(const page of [...pages,source]){
  const form=page.match(/<form\b[\s\S]*?<\/form>/)[0];
  assert.match(form,/data-ashtra-intake=/);
  assert.match(form,/type="submit" disabled/);
  assert.doesNotMatch(form,/action=|data-whatsapp-summary|mailto:/);
  assert.match(form,/name="privacy-consent"|name="consent-marketing"/);
}
for (const file of [...pages,source,read('_headers'),read('project002/intake.js'),read('project002/school.js')]){
  assert.doesNotMatch(file,new RegExp('form'+'(submit|spree)','i'));
}
const handler=source.slice(source.indexOf('// HQ intake'));
let send;
const sent=[];
const form={dataset:{ashtraIntake:'contact',ashtraReady:'true'},elements:[],reportValidity:()=>true,
  reset(){this.cleared=true;},querySelector:()=>null};
let result=503;
let name='First';
vm.runInNewContext(handler,{
  location:{origin:'https://ash-tra.com'},crypto:require('node:crypto').webcrypto,AbortSignal,
  window:{ASHTRA_CONFIG:{intakeEndpoint:endpoint,turnstileSiteKey:'test'},turnstile:{reset(){},getResponse:()=>'dummy'}},
  MutationObserver:class{observe(){}},document:{querySelectorAll:()=>[],addEventListener:(k,v)=>{if(k==='submit')send=v;}},
  FormData:class{entries(){return [['full-name',name],['cf-turnstile-response','dummy']];}},
  fetch:async(url,req)=>{assert.equal(url,endpoint);sent.push(JSON.parse(req.body));return {status:result,json:async()=>({ok:true})};}
});
(async()=>{
  const submit=()=>send({target:{closest:()=>form},preventDefault(){},stopImmediatePropagation(){}});
  await Promise.all([submit(),submit()]);
  assert.equal(sent.length,1);
  await submit();
  assert.equal(sent[0].submission_id,sent[1].submission_id);
  assert.equal(sent[0].fields['cf-turnstile-response'],undefined);
  assert.ok(!form.cleared);
  result=202;name='Second';await submit();
  assert.notEqual(sent[1].submission_id,sent[2].submission_id);
  assert.ok(form.cleared);
  console.log('Single intake, consent, verification and retry checks passed.');
})().catch(err=>{console.error(err);process.exitCode=1;});

// Check the generated bilingual enquiry flow as well as the archived adapter.
const bundle = read('requests.js');
assert.equal(bundle.split(endpoint).length - 1, 1);
assert.ok(bundle.includes('https://challenges.cloudflare.com/turnstile/'));
assert.doesNotMatch(bundle, /api\.resend\.com|mailto:|__INBOX__/i);
for (const language of ['', 'pt-br/']) {
  for (const page of ['english/contact','portuguese/contact','consultation','apply']) {
    const markup = read(language + page + '/index.html');
    assert.equal(markup.match(/src="\/requests\.js\?v=[0-9a-f]+"/g)?.length, 1);
    assert.match(markup, /id="request-desk"[^>]*data-key="[^"]+"[^>]*hidden/);
    assert.match(markup, /id="verification"/);
    assert.match(markup, /id="request-result" role="status"/);
    assert.match(markup, /name="privacy"[^>]*required/);
    assert.doesNotMatch(markup, /<form[^>]*action=/i);
  }
}
