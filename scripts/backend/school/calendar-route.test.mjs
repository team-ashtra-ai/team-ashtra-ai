import test from 'node:test';
import assert from 'node:assert/strict';
const origin = 'https://ash-tra.com';
const api = 'https://school.example';
const email = 'team.ashtra.ai@gmail.com';
const callback = api + '/functions/v1/google-calendar/callback';

async function calendarFixture(t, send) {
  const saved = globalThis.fetch;
  let handle;
  const settings = {
    SUPABASE_URL: api,
    SUPABASE_SECRET_KEYS: JSON.stringify({ default: 'sb_secret_fixture' }),
    SUPABASE_PUBLISHABLE_KEYS: JSON.stringify({ default: 'sb_publishable_fixture' }),
    GOOGLE_OAUTH_CLIENT_ID: 'client', GOOGLE_OAUTH_CLIENT_SECRET: 'fixture',
    GOOGLE_CALENDAR_REDIRECT_URI: callback,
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
