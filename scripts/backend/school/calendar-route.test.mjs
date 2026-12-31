import test from 'node:test';
import assert from 'node:assert/strict';
const origin = 'https://ash-tra.com';
const api = 'https://school.example';
const email = 'team.ashtra.ai@gmail.com';
const callback = api + '/functions/v1/google-calendar/callback';

async function calendarFixture(t, send, extraSettings = {}) {
  const saved = globalThis.fetch;
  let handle;
  const settings = {
    SUPABASE_URL: api,
    SUPABASE_SECRET_KEYS: JSON.stringify({ default: 'sb_secret_fixture' }),
    SUPABASE_PUBLISHABLE_KEYS: JSON.stringify({ default: 'sb_publishable_fixture' }),
    GOOGLE_OAUTH_CLIENT_ID: 'client', GOOGLE_OAUTH_CLIENT_SECRET: 'fixture',
    GOOGLE_CALENDAR_REDIRECT_URI: callback,
    GOOGLE_CALENDAR_SANDBOX_ID: 'sandbox@example.invalid',
    ...extraSettings,
  };
  t.after(() => { globalThis.fetch = saved; delete globalThis.Deno; });
  globalThis.Deno = { env: { get: name => settings[name] }, serve: fn => { handle = fn; } };
  globalThis.fetch = (target, opts) => send(new URL(target),opts);
  await import('../../../supabase/functions/google-calendar/index.ts?fixture=' + crypto.randomUUID());
  return (suffix, options = {}) => handle(new Request(api + '/functions/v1/google-calendar' + suffix,
    { headers: { Origin: origin }, ...options }));
}

test('schedule reads as anon, filters external busy times and discloses no private calendar data', async t => {
  const start = Math.ceil(Date.now()/3600000)*3600000 + 86400000;
  const at = n => new Date(start+n*3600000).toISOString();
  const hours = [0,1,2].map(n => ({school:'english',starts_at:at(n),ends_at:at(n+1)}));
  let connection = false, outage = false, calls = 0;
  const request = await calendarFixture(t, (url, opts) => {
    if (url.pathname.endsWith('/ashtra_lesson_availability')) {
      assert.equal(opts.headers.apikey, 'sb_publishable_fixture');
      assert.equal(opts.headers.Authorization, undefined);
      assert.equal(JSON.parse(opts.body).p_school, 'english');
      return Response.json(hours);
    }
    if (url.pathname.endsWith('/ashtra_google_calendar_private')) {
      assert.equal(opts.headers.apikey, 'sb_secret_fixture');
      assert.equal(opts.headers.Authorization, undefined);
      assert.equal(JSON.parse(opts.body).p_action, 'connection_get');
      return Response.json(connection ? {calendar_id:email,access_token:'fixture',refresh_token:'refresh',
        access_expires_at:at(2)} : {});
    }
    assert.equal(url.pathname, '/calendar/v3/freeBusy');
    const query = JSON.parse(opts.body);
    assert.equal(query.timeMin,at(0));
    assert.equal(query.timeMax,at(3));
    calls++;
    return Response.json({calendars:{[email]: outage ? {errors:[{reason:'notFound'}],busy:[]} :
      {busy:[{start:at(1),end:at(2)}]}}});
  });
  const path = '?action=availability&school=english&days=28';
  assert.deepEqual(await (await request(path)).json(), { slots: hours, calendar_checked:false });
  connection = true;
  assert.deepEqual(await (await request(path)).json(),{ slots:[hours[0],hours[2]],calendar_checked:true });
  outage = true;
  assert.deepEqual(await (await request(path)).json(),{ slots:hours,calendar_checked:false });
  assert.equal(calls,2);
  assert.equal((await request('?action=availability&days=61')).status,400);
});

test('anonymous calendar callers cannot connect, inspect the account or sync a lesson', async t => {
  const calls = [];
  const request = await calendarFixture(t,(url, opts) => {
    calls.push(url.pathname);
    if(url.pathname === '/auth/v1/user') return Response.json({id:'learner',email_confirmed_at:'2026-12-01'});
    if(url.pathname.endsWith('ashtra_school_is_admin')) return Response.json(false);
    throw new Error('Unexpected service request');
  });
  for (const action of ['status','connect','sync']) {
    const path = '?action='+action;
    assert.equal((await request(path,{method:'POST'})).status,403);
    assert.equal((await request(path)).status,405);
    assert.equal((await request(path,{method:'POST',headers:{Authorization:'Bearer learner'}})).status,403);
  }
  assert.equal(calls.length,6);
  assert.equal((await request('?action=availability',{headers:{Origin:'https://invalid.example'}})).status,403);
  const invalid = await request('/callback?code=fixture&state=short');
  assert.equal(invalid.headers.get('location'), origin+'/school-admin/?calendar=failed');
  assert.equal(calls.length,6);
});

test('admin connects with one-use state and the exact callback, rejects replay and missing grants', async t => {
  const pending = new Set();
  let saved = 0, partial = true;
  const request = await calendarFixture(t,(url,opts) => {
    if(url.pathname === '/auth/v1/user') return Response.json({id:'admin',email_confirmed_at:'2026-12-01'});
    if(url.pathname.endsWith('/ashtra_school_is_admin')) return Response.json(true);
    if(url.hostname === 'oauth2.googleapis.com') {
      assert.equal(new URLSearchParams(opts.body).get('redirect_uri'), callback);
      const access='https://www.googleapis.com/auth/calendar.events';
      return Response.json({scope:partial?access:access+' '+access+'.freebusy',access_token:'fixture',
        refresh_token:'refresh', expires_in:3600});
    }
    if(url.hostname === 'openidconnect.googleapis.com') return Response.json({email,email_verified:true});
    const {p_action:action,p_input:input} = JSON.parse(opts.body);
    if(action==='state_create') {pending.add(input.state_digest);return Response.json({created:true});}
    if(action==='state_consume') return Response.json({user_id:pending.delete(input.state_digest)?'admin':null});
    if(action==='connection_save') { saved++;return Response.json({connected:true}); }
    throw new Error('Unexpected action');
  });
  for(const expected of ['missing-scopes','connected']) {
    const auth = await request('?action=connect',{method:'POST',headers:{Authorization:'Bearer admin'}});
    const u = new URL((await auth.json()).authorization_url);
    assert.equal(u.origin,'https://accounts.google.com');
    assert.equal(u.searchParams.get('redirect_uri'),callback);
    const path = '/callback?code=fixture&state='+u.searchParams.get('state');
    assert.equal((await request(path)).headers.get('location'),origin+'/school-admin/?calendar='+expected);
    assert.equal((await request(path)).headers.get('location'),origin+'/school-admin/?calendar=expired');
    partial = false;
  }
  assert.equal(saved,1);
});

test('test-only lesson sync uses only the sandbox calendar for create, reschedule and cancellation', async t => {
  const lesson = {
    lesson_id: 'b59cf157-0c4a-4ec9-a678-26900b2d9ca9',
    revision: 1,
    status: 'confirmed',
    cancelled: false,
    test_only: true,
    starts_at: '2027-01-05T14:00:00.000Z',
    ends_at: '2027-01-05T15:00:00.000Z',
    student_email: 'student@example.invalid',
    programme_key: 'IELTS preparation',
    teacher_timezone: 'America/Sao_Paulo',
    classroom_platform: 'ashtra_classroom',
    provider_event_id: null,
  };
  const calls = [];
  const request = await calendarFixture(t, async (url, opts) => {
    calls.push({ url, opts });
    if (url.pathname.endsWith('/ashtra_google_calendar_private')) {
      const { p_action: action, p_input: input } = JSON.parse(opts.body);
      if (action === 'lesson_get') return Response.json(lesson);
      if (action === 'connection_get') return Response.json({
        access_token: 'access', refresh_token: 'refresh',
        access_expires_at: new Date(Date.now() + 3600000).toISOString(),
        calendar_id: 'production@example.invalid',
      });
      if (action === 'event_save') {
        lesson.provider_event_id = input.provider_event_id;
        return Response.json({ saved: true });
      }
      if (action === 'event_delete') {
        lesson.provider_event_id = null;
        return Response.json({ deleted: true });
      }
      throw new Error(`Unexpected private action: ${action}`);
    }
    if (url.hostname === 'www.googleapis.com') {
      return opts.method === 'DELETE' ? new Response(null, { status: 204 }) : Response.json({ id: lesson.provider_event_id });
    }
    throw new Error('Unexpected external request');
  });
  const sync = () => request('?action=sync', {
    method: 'POST',
    headers: { Authorization: 'Bearer sb_secret_fixture', 'Content-Type': 'application/json' },
    body: JSON.stringify({ lesson_id: lesson.lesson_id }),
  });

  const created = await sync();
  assert.equal(created.status, 200);
  const createdBody = await created.json();
  assert.equal(createdBody.event_id, 'tb59cf1570c4a4ec9a67826900b2d9ca9');

  lesson.revision++;
  lesson.starts_at = '2027-01-05T15:00:00.000Z';
  lesson.ends_at = '2027-01-05T16:00:00.000Z';
  assert.equal((await sync()).status, 200);

  lesson.cancelled = true;
  lesson.status = 'cancelled';
  assert.equal((await sync()).status, 200);

  const googleRequests = calls.filter(call => call.url.hostname === 'www.googleapis.com');
  assert.deepEqual(googleRequests.map(call => call.opts.method), ['POST', 'PATCH', 'DELETE']);
  assert.ok(googleRequests.every(call => call.url.pathname.includes(encodeURIComponent('sandbox@example.invalid'))));
  assert.ok(googleRequests.every(call => call.url.searchParams.get('sendUpdates') === 'none'));
  const event = JSON.parse(googleRequests[0].opts.body);
  assert.equal(event.summary, '[TEST ONLY] ASH-TRA sandbox lesson');
  assert.equal('attendees' in event, false);
  assert.ok(!googleRequests.some(call => call.url.pathname.includes('production@example.invalid')));
});

test('test-only lesson sync fails closed without sandbox calendar configuration', async t => {
  let externalRequests = 0;
  const request = await calendarFixture(t, async url => {
    if (url.pathname.endsWith('/ashtra_google_calendar_private'))
      return Response.json({ lesson_id: 'lesson', test_only: true });
    externalRequests++;
    throw new Error('A test lesson must not reach any calendar without sandbox configuration');
  }, { GOOGLE_CALENDAR_SANDBOX_ID: '' });
  const result = await request('?action=sync', {
    method: 'POST',
    headers: { Authorization: 'Bearer sb_secret_fixture', 'Content-Type': 'application/json' },
    body: JSON.stringify({ lesson_id: 'lesson' }),
  });
  assert.equal(result.status, 502);
  assert.deepEqual(await result.json(), { error: 'Calendar operation failed' });
  assert.equal(externalRequests, 0);
});

test('ordinary lesson sync continues to use the production calendar and attendee updates', async t => {
  const lesson = {
    lesson_id: 'b59cf157-0c4a-4ec9-a678-26900b2d9ca9',
    revision: 1,
    status: 'confirmed',
    cancelled: false,
    test_only: false,
    starts_at: '2027-01-05T14:00:00.000Z',
    ends_at: '2027-01-05T15:00:00.000Z',
    student_email: 'student@example.invalid',
    programme_key: 'IELTS preparation',
    teacher_timezone: 'America/Sao_Paulo',
    classroom_platform: 'ashtra_classroom',
    provider_event_id: null,
  };
  let googleRequest;
  const request = await calendarFixture(t, async (url, opts) => {
    if (url.pathname.endsWith('/ashtra_google_calendar_private')) {
      const { p_action: action } = JSON.parse(opts.body);
      if (action === 'lesson_get') return Response.json(lesson);
      if (action === 'connection_get') return Response.json({
        access_token: 'access', refresh_token: 'refresh',
        access_expires_at: new Date(Date.now() + 3600000).toISOString(),
        calendar_id: 'production@example.invalid',
      });
      if (action === 'event_save') return Response.json({ saved: true });
      throw new Error(`Unexpected private action: ${action}`);
    }
    if (url.hostname === 'www.googleapis.com') {
      googleRequest = { url, opts };
      return Response.json({ id: lesson.provider_event_id });
    }
    throw new Error('Unexpected external request');
  });
  const result = await request('?action=sync', {
    method: 'POST',
    headers: { Authorization: 'Bearer sb_secret_fixture', 'Content-Type': 'application/json' },
    body: JSON.stringify({ lesson_id: lesson.lesson_id }),
  });
  assert.equal(result.status, 200);
  assert.equal((await result.json()).event_id, 'ab59cf1570c4a4ec9a67826900b2d9ca9');
  assert.ok(googleRequest.url.pathname.includes(encodeURIComponent('production@example.invalid')));
  assert.equal(googleRequest.url.searchParams.get('sendUpdates'), 'all');
  assert.deepEqual(JSON.parse(googleRequest.opts.body).attendees, [{ email: lesson.student_email }]);
});

test('test-only event mapping cannot be used to touch the production calendar', async t => {
  let googleRequests = 0;
  const request = await calendarFixture(t, async (url, opts) => {
    if (url.pathname.endsWith('/ashtra_google_calendar_private')) {
      const { p_action: action } = JSON.parse(opts.body);
      if (action === 'lesson_get') return Response.json({
        lesson_id: 'b59cf157-0c4a-4ec9-a678-26900b2d9ca9', revision: 1, status: 'confirmed', cancelled: false,
        test_only: true, classroom_platform:'ashtra_classroom', provider_event_id: 'a' + 'b'.repeat(32),
      });
      throw new Error(`Unexpected private action: ${action}`);
    }
    googleRequests++;
    throw new Error('Mismatched calendar event IDs must not reach Google');
  });
  const result = await request('?action=sync', {
    method: 'POST',
    headers: { Authorization: 'Bearer sb_secret_fixture', 'Content-Type': 'application/json' },
    body: JSON.stringify({ lesson_id: 'b59cf157-0c4a-4ec9-a678-26900b2d9ca9' }),
  });
  assert.equal(result.status, 502);
  assert.equal(googleRequests, 0);
});

test('a scheduled calendar write needs a one-use ticket and the latest credit booking revision', async t => {
  let claimed=false;
  const request=await calendarFixture(t, (url,opts)=>{
    if(url.pathname.endsWith('/ashtra_claim_calendar_job')){
      assert.match(JSON.parse(opts.body).p_digest,/^[a-f0-9]{64}$/);
      if(claimed)return Response.json({});
      claimed=true;return Response.json({lesson_id:'db-lesson',revision:1});
    }
    assert.equal(JSON.parse(opts.body).p_input.lesson_id,'db-lesson');
    return Response.json({lesson_id:'db-lesson',revision:2,test_only:true});
  });
  const run=token=>request('?action=scheduled',{method:'POST',headers:{Authorization:'Bearer '+token},
    body:JSON.stringify({lesson_id:'untrusted-selection'})});
  assert.equal((await run('improper')).status,403);
  const ticket='calendar_'+'e'.repeat(64);
  assert.equal((await run(ticket)).status,409);
  assert.equal((await run(ticket)).status,403);
});

test('a slot check binds the verified caller to one exact opening and fails closed on a conflict or outage',async t=>{
  const start=new Date(Date.now()+86400000).toISOString(),end=new Date(Date.now()+90000000).toISOString();
  const teacher=crypto.randomUUID(),account=crypto.randomUUID();
  let checks=0, state='busy';
  const request=await calendarFixture(t,(url,opts)=>{
    if(url.pathname.endsWith('/user')) return Response.json({id:account,email_confirmed_at:start});
    if(url.pathname.endsWith('/ashtra_lesson_availability'))
      return Response.json([{teacher_id:teacher,programme_key:'everyday',starts_at:start,ends_at:end}]);
    if(url.pathname.endsWith('/ashtra_google_calendar_private'))
      return Response.json({calendar_id:email,access_token:'fixture',refresh_token:'refresh',access_expires_at:end});
    if(url.pathname.endsWith('/freeBusy')) return Response.json({calendars:{[email]:state==='down'?
      {errors:[{reason:'notFound'}]}:{busy:state==='busy'?[{start,end}]:[]}}});
    assert.ok(url.pathname.endsWith('/ashtra_checked_slot'));
    assert.equal(opts.headers.apikey,'sb_secret_fixture');
    assert.deepEqual(JSON.parse(opts.body),{p_account:account,p_teacher:teacher,p_programme:'everyday',p_starts:start});
    checks++;
    return Response.json('fixtureproof');
  });
  const verify=(overrides={},auth=true)=>request('?action=check-slot',{method:'POST',
    headers:auth?{authorization:'Bearer fixture',origin}:{origin},
    body:JSON.stringify({teacher,start,programme:'everyday',school:'portuguese',account:'untrusted',...overrides})});
  assert.equal((await verify({},false)).status,403);
  assert.equal((await verify()).status,409);
  state='down';
  assert.equal((await verify()).status,409);
  state='free';
  assert.equal((await verify({teacher:crypto.randomUUID()})).status,409);
  assert.equal((await verify({programme:'celpe'})).status,409);
  assert.deepEqual(await (await verify()).json(),{proof:'fixtureproof'});
  assert.equal(checks,1);
});

test('a purchase check can only read the bound event, and rejects an unexpected sandbox attendee',async t=>{
  const start=new Date(Date.now()+86400000).toISOString(),end=new Date(Date.now()+90000000).toISOString();
  const lesson_id=crypto.randomUUID(), id='t'+lesson_id.replaceAll('-','');
  let attendees=[];
  const request=await calendarFixture(t,(url,opts)=>{
    if(url.pathname.endsWith('/ashtra_google_calendar_private')){
      const {p_action}=JSON.parse(opts.body);
      if(p_action==='lesson_get')return Response.json({lesson_id,provider_event_id:id,revision:1,
        test_only:true,status:'confirmed',classroom_platform:'ashtra_classroom',starts_at:start,ends_at:end});
      assert.equal(p_action,'connection_get');
      return Response.json({calendar_id:email,access_token:'fixture',refresh_token:'refresh',access_expires_at:end});
    }
    assert.equal(opts.method,'GET');
    assert.ok(url.pathname.endsWith('/sandbox%40example.invalid/events/'+id));
    return Response.json({id,status:'confirmed',start:{dateTime:start},end:{dateTime:end},attendees});
  });
  const verify=(auth='sb_secret_fixture')=>request('?action=verify-event',{method:'POST',
    headers:{authorization:'Bearer '+auth},body:JSON.stringify({lesson_id,revision:1,test_only:true})});
  assert.equal((await verify('unprivileged')).status,403);
  assert.deepEqual(await (await verify()).json(),{matched:true});
  attendees=[{email:'unexpected@example.invalid'}];
  assert.deepEqual(await (await verify()).json(),{matched:false});
});


test('Meet fallback requires the current authorised open lesson; sandbox stays isolated', async t => {
  const id='b59cf157-0c4a-4ec9-a678-26900b2d9ca9', meet='https://meet.google.com/abc-defg-hij';
  const start='2027-01-05T14:00:00Z', end='2027-01-05T15:00:00Z';
  const record={id,revision:1,status:'confirmed',open:true,paymentReview:false,own:true,teaching:false,test:true};
  let row={...record}, requests=0, link=meet, revision=1;
  const request=await calendarFixture(t,(url,opts)=>{
    if(url.pathname==='/auth/v1/user') return Response.json({id:'participant',email_confirmed_at:'2026-12-01'});
    if(url.pathname.endsWith('/ashtra_school_desk')) {
      assert.equal(opts.headers.Authorization,'Bearer participant');
      assert.equal(opts.headers.apikey,'sb_publishable_fixture');
      assert.deepEqual(JSON.parse(opts.body),{p_action:'overview',p_input:{page:0}});
      return Response.json({lessons:row?[row]:[]});
    }
    if(url.pathname.endsWith('/ashtra_google_calendar_private')){
      const {p_action:action}=JSON.parse(opts.body);
      if(action==='lesson_get')return Response.json({lesson_id:id,revision,status:'confirmed',test_only:true,
        classroom_platform:'ashtra_classroom',starts_at:start,ends_at:end,provider_event_id:'t'+id.replaceAll('-','')});
      if(action==='connection_get')return Response.json({calendar_id:email,access_token:'access',
        refresh_token:'refresh',access_expires_at:new Date(Date.now()+3600000).toISOString()});
    }
    assert.equal(url.hostname,'www.googleapis.com');
    assert.equal(opts.method,'GET');
    assert.ok(url.pathname.includes(encodeURIComponent('sandbox@example.invalid')));
    requests++;
    return Response.json({id:'t'+id.replaceAll('-',''),status:'confirmed',start:{dateTime:start},end:{dateTime:end},
      attendees:[],hangoutLink:link});
  });
  const call=(body={lesson_id:id,revision:1,page:0},headers={Authorization:'Bearer participant'})=>
    request('?action=join-options',{method:'POST',headers,body:JSON.stringify(body)});
  assert.equal((await call(undefined,{})).status,403);
  for(const candidate of [null,{...record,own:false},{...record,open:false},{...record,revision:2},
    {...record,paymentReview:true},{...record,status:'cancelled'},{...record,id:crypto.randomUUID()}]){
    row=candidate;
    assert.equal((await call()).status,403);
  }
  assert.equal(requests,0);
  row={...record};
  assert.deepEqual(await (await call()).json(),{meet});
  row={...record,own:false,teaching:true};
  assert.deepEqual(await (await call()).json(),{meet});
  link=meet+'.invalid';
  assert.deepEqual(await (await call()).json(),{meet:null});
  revision=2;
  assert.deepEqual(await (await call()).json(),{meet:null});
  assert.equal(requests,3);
  assert.equal((await call({lesson_id:id,revision:1,page:-1})).status,400);
});

test('participant platform sync is revision-bound, role-scoped and writes only the test calendar for sandbox lessons',async t=>{
  const id='b59cf157-0c4a-4ec9-a678-26900b2d9ca9';
  const startsAtMs=Date.now()+3600000;
  const starts_at=new Date(startsAtMs).toISOString();
  const ends_at=new Date(startsAtMs+3600000).toISOString();
  let row={id,revision:2,status:'confirmed',own:false,teaching:true};
  let eventBody,finishedJob=0;
  const request=await calendarFixture(t,async(url,opts)=>{
    if(url.pathname==='/auth/v1/user')return Response.json({id:'teacher-account',email_confirmed_at:'2026-12-01'});
    if(url.pathname.endsWith('/ashtra_school_desk')){
      assert.equal(opts.headers.Authorization,'Bearer teacher-account');
      return Response.json({role:'staff',lessons:row?[row]:[]});
    }
    if(url.pathname.endsWith('/ashtra_google_calendar_private')){
      const {p_action:action,p_input:input}=JSON.parse(opts.body);
      if(action==='lesson_get')return Response.json({lesson_id:id,revision:2,status:'confirmed',cancelled:false,
        test_only:true,classroom_platform:'google_meet',starts_at,ends_at,student_email:'student@example.invalid',
        programme_key:'IELTS preparation',teacher_timezone:'America/Sao_Paulo',provider_event_id:null});
      if(action==='connection_get')return Response.json({calendar_id:email,access_token:'fixture',refresh_token:'refresh',
        access_expires_at:new Date(Date.now()+3600000).toISOString()});
      if(action==='event_save')return Response.json({saved:input.provider_event_id.startsWith('t')});
    }
    if(url.pathname.endsWith('/ashtra_finish_calendar_job')){
      assert.deepEqual(JSON.parse(opts.body),{p_lesson:id,p_revision:2});
      finishedJob++;
      return Response.json(true);
    }
    if(url.hostname==='www.googleapis.com'){
      assert.equal(opts.method,'POST');
      assert.ok(url.pathname.includes(encodeURIComponent('sandbox@example.invalid')));
      assert.equal(new URL(url).searchParams.get('sendUpdates'),'none');
      eventBody=JSON.parse(opts.body);
      return Response.json({id:eventBody.id});
    }
    throw new Error('Unexpected participant sync request');
  });
  const call=(body={lesson_id:id,revision:2,page:0},headers={Authorization:'Bearer teacher-account'})=>
    request('?action=sync-participant',{method:'POST',headers,body:JSON.stringify(body)});
  assert.equal((await call(undefined,{})).status,403);
  for(const candidate of [null,{...row,own:false,teaching:false},{...row,status:'cancelled'},
    {...row,revision:1},{...row,id:crypto.randomUUID()}]){
    row=candidate;assert.equal((await call()).status,403);
  }
  row={...row,id,revision:2,status:'confirmed',own:false,teaching:true};
  const result=await call();
  assert.equal(result.status,200);
  assert.deepEqual(await result.json(),{synced:true});
  assert.match(eventBody.description,/Primary platform \/ Plataforma principal: Google Meet/);
  assert.equal(eventBody.attendees,undefined);
  assert.equal(finishedJob,1,'the participant sync completes the queued Calendar update');
});
