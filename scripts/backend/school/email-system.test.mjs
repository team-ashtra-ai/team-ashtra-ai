import test from 'node:test';
import assert from 'node:assert/strict';
import {catalogue,families} from '../../../supabase/functions/send-approved-email/catalogue.mjs';
import brand from '../../../supabase/functions/send-approved-email/brand.json' with {type:'json'};
import {sample,compose,forDelivery} from '../../../supabase/functions/send-approved-email/template.mjs';
import {readFileSync} from 'node:fs';
import {authTemplates} from './auth-email.mjs';

test('offline exports and the six published contact cards use the sender identity', () => {
  const read = path => readFileSync(new URL(path, import.meta.url), 'utf8');
  const catalog = read('../../brand/catalog.py');
  assert.ok(catalog.includes('parents[2] / "supabase/functions/send-approved-email"'));
  assert.ok(catalog.includes('SOURCE / "brand.json"'));
  assert.match(read('../../brand/identity.py'), /from catalog import BRAND/);
  for (const [school, config] of Object.entries(brand.schools)) {
    for (const locale of ['en', 'pt-BR']) {
      const lines = read(`../../../assets/brand/cards/${school}-${locale}.vcf`).trim().split(/\r?\n/);
      const name = config.name[locale];
      const url = brand.site + (locale === 'en' ? '' : '/pt-br') + config.route;
      assert.deepEqual(lines, ['BEGIN:VCARD', 'VERSION:3.0', 'FN:' + name, 'ORG:' + name,
        'EMAIL;TYPE=INTERNET:' + brand.email, 'TEL;TYPE=WORK,VOICE:' + brand.whatsapp.replace(/[ -]/g, ''),
        'URL:' + url, 'END:VCARD']);
    }
  }
});

test('every brand, language and subject produces a bounded HTML and text pair',()=>{
  assert.ok(catalogue.size>=251);
  for(const [id,record] of catalogue){
    assert.ok(Object.hasOwn(families,record.family));
    for(const pair of [record.subject,record.body]){
      assert.equal(pair.length,2,id);
      assert.ok(pair.every(s=>s.trim().length>0),id);
    }
    for(const locale of ['en','pt-BR'])for(const school of Object.keys(brand.schools)){
      const {html,text,subject,preheader}=sample(id,locale,school);
      assert.ok(subject&&preheader&&text.includes(subject),id);
      assert.ok(html.includes('<html lang="'+locale+'">')&&html.includes(brand.masthead),id);
      assert.ok(html.includes(brand.cnpj)&&text.includes(brand.email)&&html.includes(brand.schools[school].night),id);
      assert.ok(Buffer.byteLength(html)<80000,id);
      assert.doesNotMatch(html,/<script|javascript:|<link |undefined|Invalid Date|\bNaN\b|<iframe/i,id);
      if(record.family!=='editorial')assert.doesNotMatch(html,/\/media\//);
    }
  }
  assert.match(sample('newsletter','pt-BR','portuguese').html,/Cancelar inscrição/);
  assert.match(sample('partial_refund','en','parent').text,/Refunded · USD 25.00/);
  assert.throws(()=>sample('not-a-message','en','english'));
});
test('timing follows the account zone and copy follows language independently of school',()=>{
  const p={kind:'invitation',teacher:'<Alex & Jo>',school:'english',locale:'pt-BR',programme:'ielts-preparation',
    zone:'America/Sao_Paulo',starts_at:'2035-05-15T15:00:00Z',ends_at:'2035-05-15T16:00:00Z',
    text:'Confirmed in UTC',subject:'Old booking'};
  const message=forDelivery('lesson_confirmation',p,'https://meet.google.com/aaa-bbbb-ccc');
  assert.match(message.html,/&lt;Alex &amp; Jo&gt;/);
  assert.match(message.html,/12:00 – 13:00/);
  assert.match(message.html,/Preparação para o IELTS/);
  assert.match(message.text,/America\/Sao_Paulo · 60 min/);
  assert.match(message.html,/Entrar pelo Google Meet/);
  assert.match(forDelivery('lesson_confirmation',{...p,zone:'unknown'}).text,/Confirmed in UTC/);
  assert.doesNotMatch(forDelivery('lesson_confirmation',{...p,kind:'cancelled'}).html,/#join=|meet.google/);
  assert.doesNotMatch(sample('teacher_invitation','en','parent').html,/#join=/);
  assert.match(sample('payment','pt-BR','portuguese').text,/USD\s125,00/);
  assert.doesNotMatch(sample('refund','en','english').text,/Credits added/);
  assert.throws(()=>compose('setup',{code:'<script>'}));
  assert.doesNotMatch(sample('setup','en','parent').preheader,/024681/);
});
test('Auth export keeps signed links and codes in their proper template',()=>{
  const config=authTemplates();
  assert.equal(Object.keys(config).length,26);
  assert.deepEqual(config,JSON.parse(readFileSync(new URL('../../../assets/brand/email/auth-templates.json',import.meta.url),'utf8')));
  for(const [key,value] of Object.entries(config)){
    assert.match(value,/\.Data.locale/);
    assert.doesNotMatch(value,/024681|auth-preview|DEMO-/);
    if(key.includes('subjects')||key.includes('_notification'))assert.doesNotMatch(value,/\.Token|\.ConfirmationURL/);
  }
  assert.match(config.mailer_templates_invite_content,/portal\/register\//);
  assert.match(config.mailer_templates_invite_content,/\.Email/);
  assert.doesNotMatch(config.mailer_templates_invite_content,/ConfirmationURL/);
  assert.match(config.mailer_templates_email_change_content,/\.NewEmail/);
  assert.match(config.mailer_templates_reauthentication_content,/\.Token/);
  assert.match(config.mailer_templates_recovery_content,/href="{{ .ConfirmationURL }}"/);
});
test('only a verified administrator can send a synthetic proof to their own approved destination',async t=>{
  const previous=globalThis.fetch;
  t.after(()=>{globalThis.fetch=previous;delete globalThis.Deno;});
  let handler,admin=false,granted=true;
  const env={SUPABASE_SERVICE_ROLE_KEY:'eyJfixture',SUPABASE_ANON_KEY:'anon',RESEND_API_KEY:'fixture',ASHTRA_RESEND_FROM:'mail@example.invalid'};
  const sent=[];
  globalThis.Deno={env:{get:key=>env[key]},serve:fn=>handler=fn};
  globalThis.fetch=async(url,opts)=>{
    if(url.endsWith('/auth/v1/user'))return Response.json({id:crypto.randomUUID(),email_confirmed_at:'2030'});
    if(url.endsWith('/rpc/ashtra_school_is_admin'))return Response.json(admin);
    if(url.endsWith('/rpc/ashtra_email_centre')){
      assert.equal(opts.headers.Authorization,'Bearer admin-test');
      if(!JSON.parse(opts.body).p_proof)return Response.json({rules:{},pending:[],recent:[]});
      return Response.json(granted?{recipient:'admin@example.invalid'}:{});
    }
    assert.equal(url,'https://api.resend.com/emails');
    sent.push(JSON.parse(opts.body));return Response.json({id:crypto.randomUUID()});
  };
  await import('../../../supabase/functions/send-approved-email/index.ts?centre');
  const invoke=body=>handler(new Request('https://example.invalid/',{method:'POST',
    headers:{Origin:'https://ash-tra.com','Content-Type':'application/json',Authorization:'Bearer admin-test'},body:JSON.stringify(body)}));
  const proof={action:'proof',template:'invitation',school:'portuguese',locale:'pt-BR',confirm:true};
  assert.equal((await invoke(proof)).status,401);
  admin=true;
  assert.equal((await (await invoke({action:'catalogue'})).json()).templates.length,catalogue.size);
  assert.equal((await invoke({...proof,recipient:'user@example.invalid'})).status,400);
  assert.equal((await invoke({...proof,confirm:false})).status,400);
  assert.deepEqual(await (await invoke({...proof,action:'preview'})).json(),sample('invitation','pt-BR','portuguese'));
  assert.equal(sent.length,0);
  assert.equal((await invoke(proof)).status,200);
  granted=false;
  assert.equal((await invoke(proof)).status,429);
  assert.equal(sent.length,1);
  assert.deepEqual(sent[0].to,['admin@example.invalid']);
  assert.match(sent[0].subject,/PRÉVIA/);
  assert.doesNotMatch(sent[0].html+sent[0].text,/#join=|#claim=/);
});

test('an observation grant can only read its accepted message, even with a malicious send body',async t=>{
  const before=globalThis.fetch;
  t.after(()=>{globalThis.fetch=before;delete globalThis.Deno;});
  const env={SUPABASE_SERVICE_ROLE_KEY:'eyJfixture',RESEND_API_KEY:'fixture',ASHTRA_RESEND_FROM:'mail@example.invalid'};
  let handle,redeemed=false,checks=0;
  const id=crypto.randomUUID(),provider=crypto.randomUUID(),ticket='1'.repeat(64);
  globalThis.Deno={env:{get:k=>env[k]},serve:fn=>handle=fn};
  globalThis.fetch=async(url,opts)=>{
    if(url.endsWith('/rpc/ashtra_redeem_mail_check')){
      const result=redeemed?null:id;
      redeemed=true;return Response.json(result);
    }
    if(url.includes('ashtra_messages?id=eq.'+id)){
      assert.equal(opts.method,undefined);
      return Response.json([{id,provider_message_id:provider,status:'sent',payload:{test_only:false}}]);
    }
    if(url.endsWith('/rpc/ashtra_email_observed')){
      assert.deepEqual(JSON.parse(opts.body),{p_id:id,p_provider:provider,p_event:'bounced'});
      checks++;return Response.json(true);
    }
    assert.equal(url,'https://api.resend.com/emails/'+provider);
    assert.equal(opts.method,undefined);
    return Response.json({id:provider,last_event:'bounced'});
  };
  await import('../../../supabase/functions/send-approved-email/index.ts?observe');
  const call=(route,prefix)=>handle(new Request('https://example.invalid/'+route,{method:'POST',
    headers:{Authorization:'Bearer '+prefix+ticket,'Content-Type':'application/json'},
    body:JSON.stringify({action:'send',message_id:crypto.randomUUID()})}));
  assert.equal((await call('scheduled','observe_')).status,401);
  assert.equal((await call('observe','notice_')).status,401);
  assert.equal((await call('observe','observe_')).status,200);
  assert.equal((await call('observe','observe_')).status,401);
  assert.equal(checks,1);
});
