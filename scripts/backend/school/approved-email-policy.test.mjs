import test from 'node:test';
import assert from 'node:assert/strict';
import { canDeliverMessage } from '../../../supabase/functions/send-approved-email/policy.mjs';

const approved = {
  status: 'approved', approved_by: 'named-operator', approved_at: '2026-12-26T22:00:00Z',
  channel: 'email', category: 'transactional', template_key: 'lesson_confirmation',
  payload: { subject: 'Lesson confirmation', text: 'Details', test_only: false },
};

test('lesson confirmation requires named approval and a non-test record', () => {
  assert.equal(canDeliverMessage(approved), true);
  assert.equal(canDeliverMessage({ ...approved, payload: { ...approved.payload, test_only: true } }), false);
  assert.equal(canDeliverMessage({ ...approved, template_key: 'package_renewal', payload: { test_only: false } }), true);
  assert.equal(canDeliverMessage({ ...approved, template_key: 'package_renewal', payload: { test_only: true } }), false);
  assert.equal(canDeliverMessage({ ...approved, template_key: 'package_renewal', payload: {} }), false);
  assert.equal(canDeliverMessage({ ...approved, status: 'draft' }), false);
  assert.equal(canDeliverMessage({ ...approved, approved_by: '   ' }), false);
  assert.equal(canDeliverMessage({ ...approved, category: 'marketing' }), false);
  assert.equal(canDeliverMessage({ ...approved, template_key: 'unknown' }), false);
});

test('existing approved transactional templates remain eligible', () => {
  assert.equal(canDeliverMessage({ ...approved, template_key: 'lead_received' }), true);
});

import { brandedHtml, calendarAttachment, forDelivery } from '../../../supabase/functions/send-approved-email/template.mjs';
import { lessonCalendar } from '../../../assets/js/school-desk.mjs';

test('only official one-click actions render, calendars are private, revision-aware and match Campus',()=>{
  const id=crypto.randomUUID(), invitation=crypto.randomUUID();
  const link='https://ash-tra.com/campus/room/?lang=pt#join='+invitation;
  const html=brandedHtml('Sua aula',link+'\nhttps://example.invalid/\n<a onclick="bad()">click</a>',{locale:'pt-BR'});
  assert.ok(html.includes('href="'+link+'">Abrir sala de aula'));
  assert.ok(!html.includes('href="https://example.invalid'));
  assert.ok(!html.includes('<a onclick'));
  const lesson={id,revision:3,status:'cancelled',start:'2027-02-05T10:00:00Z',end:'2027-02-05T11:00:00Z'};
  const data={kind:'cancelled',revision:3,school_lesson:id,starts_at:lesson.start,ends_at:lesson.end,join_url:link};
  const now=Date.now();
  assert.equal(atob(calendarAttachment(data,now).content),lessonCalendar(lesson,now));
  assert.equal(calendarAttachment({...data,school_lesson:'bad\r\n'}),null);
  assert.equal(calendarAttachment({...data,kind:'hour'}),null);
  assert.equal(canDeliverMessage({...approved,payload:{test_only:'false'}}),false);
  assert.equal(canDeliverMessage({...approved,payload:{}}),false);
});

test('captured school mail claims an approved row once and never copies private links to the school inbox', async t=>{
  const prev=globalThis.fetch;
  t.after(()=>{globalThis.fetch=prev;delete globalThis.Deno});
  const env={ASHTRA_AUTOMATION_TOKEN:'x'.repeat(36),SUPABASE_SERVICE_ROLE_KEY:'eyJfixture',RESEND_API_KEY:'fixture',ASHTRA_RESEND_FROM:'mail@example.invalid'};
  let handle,claimed=false;
  const providerId=crypto.randomUUID();
  const id=crypto.randomUUID();
  const msg={...approved,id,recipient:'student@example.invalid',payload:{...approved.payload,kind:'invitation',revision:1,
    text:'Join\nhttps://ash-tra.com/campus/room/#join='+crypto.randomUUID(),
    starts_at:'2027-01-04T15:00:00Z',ends_at:'2027-01-04T16:00:00Z',school_lesson:crypto.randomUUID()}};
  const sent=[];
  globalThis.Deno={env:{get:key=>env[key]},serve:fn=>handle=fn};
  globalThis.fetch=async (url,opts)=>{
    if(new URL(url).hostname==='api.resend.com'){
      if (url.endsWith('/'+providerId)) {
        assert.equal(opts.method,undefined);
        return Response.json({id:providerId,last_event:'delivered'});
      }
      sent.push(JSON.parse(opts.body));
      return Response.json({id:providerId});
    }
    if(url.endsWith('/rpc/ashtra_email_observed')){
      assert.deepEqual(JSON.parse(opts.body),{p_id:id,p_provider:providerId,p_event:'delivered'});
      return Response.json(true);
    }
    if(!opts.method)return Response.json([msg]);
    if(url.includes('status=eq.approved')){
      if(claimed)return Response.json([]);
      claimed=true;return Response.json([{id}]);
    }
    assert.ok(url.includes('status=eq.sending'));
    Object.assign(msg,JSON.parse(opts.body));
    return Response.json([{id}]);
  };
  await import('../../../supabase/functions/send-approved-email/index.ts');
  const invoke=action=>handle(new Request('https://example.invalid/',{method:'POST',
    headers:{'Content-Type':'application/json',Authorization:'Bearer '+env.ASHTRA_AUTOMATION_TOKEN},
    body:JSON.stringify({message_id:id,action})}));
  assert.equal((await invoke()).status,200);
  assert.equal((await invoke()).status,409);
  assert.equal((await (await invoke('delivery')).json()).event,'delivered');
  assert.equal((await invoke('unknown')).status,400);
  assert.equal(sent.length,1);
  assert.equal(sent[0].bcc,undefined);
  assert.deepEqual(sent[0].to,['student@example.invalid']);
  assert.equal(sent[0].attachments[0].filename,'ash-tra.ics');
  assert.ok(!atob(sent[0].attachments[0].content).includes('#join'));
});

test('scheduled notices use a single server-selected message and reject other roles, test data and replay', async t=>{
  const previous=globalThis.fetch;
  const deno=globalThis.Deno;
  t.after(()=>{globalThis.fetch=previous;if (deno) globalThis.Deno=deno; else delete globalThis.Deno;});
  const env={SUPABASE_SERVICE_ROLE_KEY:'eyJfixture',RESEND_API_KEY:'fixture',ASHTRA_RESEND_FROM:'mail@example.invalid'};
  let handler,valid=true, claims=0, rateLimited=true;
  globalThis.Deno={env:{get:name=>env[name]},serve:fn=>handler=fn};
  const id=crypto.randomUUID(), provider=crypto.randomUUID(), messages=[];
  const mail={...approved,id,recipient:'learner@example.invalid',template_key:'campus_welcome',
    payload:{subject:'Welcome',text:'Open Campus\nhttps://ash-tra.com/campus/',test_only:false}};
  const ticket='a'.repeat(64);
  const digest=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(ticket));
  globalThis.fetch=async(url,options)=>{
    if(url.endsWith('/rpc/ashtra_redeem_notice')){
      claims++;
      assert.deepEqual(JSON.parse(options.body),{p_digest:Buffer.from(digest).toString('hex')});
      const authorized=valid;
      valid=false;
      return Response.json(authorized?id:null);
    }
    if(url==='https://api.resend.com/emails'){
      assert.equal(options.headers['Idempotency-Key'],'ashtra-message-'+id);
      messages.push(JSON.parse(options.body));
      return rateLimited?new Response(null,{status:429}):Response.json({id:provider});
    }
    assert.ok(url.includes('ashtra_messages?id=eq.'+id));
    if(!options.method)return Response.json([mail]);
    const change=JSON.parse(options.body);
    assert.ok(url.includes('status=eq.'+mail.status));
    Object.assign(mail,change);
    return Response.json([{id}]);
  };
  await import('../../../supabase/functions/send-approved-email/index.ts?notice-fixture');
  const invoke=(headers={})=>handler(new Request('https://example.invalid/send-approved-email/scheduled',{
    method:'POST',headers:{'Content-Type':'application/json',Authorization:'Bearer notice_'+ticket,...headers},
    body:JSON.stringify({message_id:crypto.randomUUID(),recipient:'elsewhere@example.invalid',action:'delivery'})}));
  assert.equal((await invoke({Origin:'https://ash-tra.com'})).status,401);
  assert.equal((await invoke({Authorization:'Bearer operator'})).status,401);
  assert.equal(claims,0);
  assert.equal((await invoke()).status,503);
  assert.equal(mail.status,'approved');
  assert.equal((await invoke()).status,401);
  valid=true;
  mail.payload.test_only=true;
  assert.equal((await invoke()).status,409);
  valid=true;
  mail.payload.test_only=false;
  rateLimited=false;
  assert.equal((await invoke()).status,200);
  assert.equal(mail.status,'sent');
  assert.equal(mail.provider_message_id,provider);
  assert.equal(messages.length,2);
  assert.deepEqual(messages[1],messages[0]);
  assert.deepEqual(messages[0].to,[mail.recipient]);
  assert.equal(messages[0].bcc,undefined);
  assert.ok(messages[0].html.includes('href="https://ash-tra.com/campus/"'));
});

test('receipts and refunds must have explicit production provenance and transactional approval',()=>{
  for (const template_key of ['package_payment','package_refund']) {
    assert.equal(canDeliverMessage({...approved,template_key}),true);
    for (const payload of [{},{test_only:true},{test_only:'false'}])
      assert.equal(canDeliverMessage({...approved,template_key,payload}),false);
    assert.equal(canDeliverMessage({...approved,template_key,status:'draft'}),false);
  }
});

test('only a current live invitation or reminder can include a verified Meet link',async()=>{
  const {meetForNotice}=await import('../../../supabase/functions/send-approved-email/policy.mjs');
  const event={matched:true,meet:'https://meet.google.com/abc-defg-hij'};
  const payload={kind:'invitation',audience:'learner',test_only:false,revision:2,school_lesson:'fixture'};
  const check=(overrides,lookup)=>meetForNotice({...approved,payload:{...payload,...overrides}},lookup);
  for(const kind of ['invitation','day','hour','ten','moved'])
    for(const audience of ['teacher','learner'])
      assert.ok((await check({kind,audience},async p=>p.revision===2&&p.include_meet?event:null)).includes(event.meet));
  let reads=0;
  for(const change of [{test_only:true},{kind:'cancelled'},{kind:'feedback'},{kind:'submission'}])
    assert.equal(await check(change,async()=>{reads++;return event;}),'');
  assert.equal(reads,0);
  for(const result of [null,{...event,matched:false},{...event,meet:event.meet+'.example.org'}])
    assert.equal(await check({},async()=>result),'');
  assert.equal(await check({},async()=>{throw Error('pending')}),'');
});

test('booking emails render the saved platform as primary and preserve the other route',()=>{
  const meet='https://meet.google.com/abc-defg-hij';
  const join='https://ash-tra.com/campus/room/#join='+crypto.randomUUID();
  const base={kind:'invitation',audience:'learner',locale:'en',test_only:false,school:'english',
    teacher:'Teacher fixture',programme:'english-conversation',starts_at:'2027-02-05T10:00:00Z',
    ends_at:'2027-02-05T11:00:00Z',zone:'America/Sao_Paulo',join_url:join};
  const meetPrimary=forDelivery('lesson_confirmation',{...base,classroom_platform:'google_meet'},meet);
  assert.match(meetPrimary.text,/Google Meet · Primary/);
  assert.match(meetPrimary.html,/href="https:\/\/meet\.google\.com\/abc-defg-hij">Join with Google Meet/);
  assert.ok(meetPrimary.html.includes('href="'+join+'">Open classroom'));
  const classroomPrimary=forDelivery('lesson_confirmation',{...base,classroom_platform:'ashtra_classroom'},meet);
  assert.match(classroomPrimary.text,/Google Meet · Alternative/);
  assert.match(classroomPrimary.html,/Join with Google Meet/);
});
