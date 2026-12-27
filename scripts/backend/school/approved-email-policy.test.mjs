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
  assert.equal(canDeliverMessage({ ...approved, status: 'draft' }), false);
  assert.equal(canDeliverMessage({ ...approved, approved_by: '   ' }), false);
  assert.equal(canDeliverMessage({ ...approved, category: 'marketing' }), false);
  assert.equal(canDeliverMessage({ ...approved, template_key: 'unknown' }), false);
});

test('existing approved transactional templates remain eligible', () => {
  assert.equal(canDeliverMessage({ ...approved, template_key: 'lead_received' }), true);
});

import { brandedHtml, calendarAttachment } from '../../../supabase/functions/send-approved-email/template.mjs';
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
