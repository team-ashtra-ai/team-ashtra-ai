// Explicit, read-only probes of the deployed student journey. No credentials,
// submissions, payments, Google writes, room joins or email deliveries.
import { readFile } from 'node:fs/promises';
import {privateAssets,privateVersion,versionSource} from './private-assets.mjs';
import {readFileSync} from 'node:fs';
import { createHash } from 'node:crypto';

const site = 'https://ash-tra.com';
const api = 'https://girhytnjqizlklfpynkk.supabase.co';
const publishableKey = 'sb_publishable_O7ivqw2NZAkH_tfFu-cq5g_g9cgFGB9';
const calendar = api + '/functions/v1/google-calendar';
const checks = [];
const expectLive = process.argv.includes('--expect-live');
const local = path => readFile(new URL('..' + path, import.meta.url), 'utf8');
const hash = data => createHash('sha256').update(data).digest('hex');
const requireCheck = (ok, message) => { if (!ok) throw new Error(message); };
function check(label, run) { checks.push({label, run}); }

async function probe(url, expected = 200, method = 'GET') {
  const result = await fetch(url, {
    credentials: 'omit', redirect: 'error', cache: 'no-store', method,
    headers: url.startsWith(api + '/') ? { Origin: site } : {},
    signal: AbortSignal.timeout(25000),
  });
  requireCheck(result.status === expected, 'received HTTP ' + result.status + ', expected ' + expected);
  if (url.startsWith(api + '/')) {
    requireCheck(result.headers.get('access-control-allow-origin') === site, 'missing production origin');
  }
  return result;
}

check('Pages release', async () => {
  const source = JSON.parse(await local('/release.json'));
  const live = await (await probe(site + '/release.json')).json();
  requireCheck(live.release === source.release, 'published release differs from this checkout');
  return source.release;
});

const privateKey=privateVersion(file=>readFileSync(new URL('../'+file,import.meta.url),'utf8'));
for (const file of privateAssets) {
  check(file, async () => {
    const path = '/' + file;
    const published = hash(await (await probe(site + path + privateKey)).text());
    requireCheck(published === hash(versionSource(await local(path),privateKey)),
      'served asset differs from the current Pages build');
    return 'matches build ' + published.slice(0,12);
  });
}

for (const [from, to] of [['/pt-br/campus/', '/campus/?lang=pt'], ['/portal/login/', '/campus/']]) {
  check(from, async () => {
    const response = await fetch(site + from, {redirect: 'manual', credentials: 'omit',
      cache: 'no-store', signal: AbortSignal.timeout(12000)});
    requireCheck([301,302,307,308].includes(response.status) &&
      new URL(response.headers.get('location'), site).href === site + to, 'incorrect Campus destination');
    return to;
  });
}

const pages = [
  ['/portal/register/', 'data-entry="register"', api + '/auth/v1/'],
  ['/portal/reset-password/', 'data-entry="reset"', api + '/auth/v1/'],
  ...['/learner/','/learner/lessons/','/learner/booking/','/learner/payments/','/learner/progress/',
    '/teacher/','/teacher/lessons/','/teacher/calendar/','/teacher/classroom/']
    .map(path=>[path,'data-campus',api+'/rest/v1/rpc/ashtra_school_desk']),
  ...['/admin/','/admin/lessons/','/admin/learners/','/admin/teachers/','/admin/finance/','/admin/launch/']
    .map(path=>[path,'data-school-admin',api+'/rest/v1/rpc/ashtra_school_desk']),
  ['/payment/success/', 'id="school-workspace"', api + '/rest/v1/rpc/ashtra_school_desk'],
  ['/campus/', 'id="login"', calendar],
  ['/campus/room/', 'data-lesson-room', api + '/rest/v1/rpc/ashtra_lesson_room'],
];
for (const prefix of ['/', '/pt-br/']) {
  pages.push(
    ...['celpe-bras', 'everyday', 'professional'].map(slug => [
      prefix + 'portuguese/' + slug + '/',
      'portuguese/contact/?intent=contact&amp;programme=' + (slug === 'celpe-bras' ? 'celpe' : slug), calendar,
    ]),
    [prefix + 'english/ielts/', 'book/?school=english&amp;programme=ielts-preparation', calendar],
    [prefix + 'book/', 'data-purpose="book"', calendar],
    [prefix + 'availability/', 'data-lesson-results', calendar],
    [prefix + 'english/contact/', 'id="study-request"', api + '/functions/v1/intake'],
    [prefix + 'portuguese/contact/', 'id="study-request"', api + '/functions/v1/intake'],
    ...['learner','teacher'].map(role=>[prefix+role+'/', 'data-campus', api+'/rest/v1/rpc/ashtra_school_desk']),
    [prefix+'admin/', 'data-school-admin', api+'/rest/v1/rpc/ashtra_school_desk'],
    ...['learner/lessons','learner/classroom','teacher/lessons','teacher/calendar']
      .map(route=>[prefix+route+'/', 'data-campus', api+'/rest/v1/rpc/ashtra_school_desk']),
    ...['admin/lessons','admin/launch'].map(route=>[prefix+route+'/', 'data-school-admin', api+'/rest/v1/rpc/ashtra_school_desk']),
  );
}
for (const [path, marker, endpoint] of pages) {
  check(path, async () => {
    const result = await probe(site + path);
    const html = await result.text();
    requireCheck(html.includes(marker), 'wrong route or missing interface');
    const policy = result.headers.get('content-security-policy') || '';
    const connect = policy.match(/\bconnect-src\s+([^;]+)/)?.[1].split(/\s+/) || [];
    requireCheck(connect.includes(endpoint), 'required connection is missing from browser policy');
    if (html.includes('data-campus') || html.includes('data-school-admin') || path==='/campus/room/') {
      for (const file of ['assets/js/site.js','assets/css/site.css'])
        requireCheck(html.includes('/'+file+privateKey+'"'), 'private page asset version mismatch');
    }
    if (html.includes('data-school-admin')) {
      const campus = '/campus/';
      requireCheck(html.includes('class="school-admin-campus" href="'+campus+'"') &&
        connect.includes(api+'/rest/v1/rpc/ashtra_link_invited_teacher'), 'teacher access controls missing');
      requireCheck(connect.includes(api+'/rest/v1/rpc/ashtra_notice_settings') &&
        connect.includes(api+'/functions/v1/send-approved-email'), 'administrator email controls blocked');
    }
    if (html.includes('data-campus')) {
      requireCheck(html.includes('id="school-workspace"') && !html.includes('site-fallback'), 'private workspace missing');
      for (const name of ['school_desk','mail_preferences','campus_profile','campus_progress'])
        requireCheck(connect.includes(api + '/rest/v1/rpc/ashtra_'+name),'blocked Campus service '+name);
    }
    if (path.startsWith('/campus/') || html.includes('data-campus')) {
      const media = result.headers.get('permissions-policy') || '';
      for (const device of ['camera','microphone','display-capture']) {
        requireCheck(media.includes(device + '=(self)') && !media.includes(device + '=()'), 'check ' + device);
      }
    }
    return 'page and browser policy';
  });
}

check('Teacher-owned schedule policy', async () => {
  for (const path of ['/campus/', '/campus/room/']) {
    const result = await probe(site + path);
    const policy = result.headers.get('content-security-policy') || '';
    const connect = policy.match(/\bconnect-src\s+([^;]+)/)?.[1].split(/\s+/) || [];
    requireCheck(connect.includes(api + '/rest/v1/rpc/ashtra_teacher_hours'),
      'teacher hours RPC is missing from ' + path);
    requireCheck(connect.includes(api + '/rest/v1/rpc/ashtra_campus_profile'),
      'learner profile RPC is missing from ' + path);
    requireCheck(connect.includes(api + '/rest/v1/rpc/ashtra_campus_progress'),
      'role-scoped learner progress RPC is missing from ' + path);
  }
  return 'Campus pages allow authenticated weekly-hours, learner-profile and progress RPCs';
});

check('Purchase checks require administration', async () => {
  const response = await fetch(api + '/rest/v1/rpc/ashtra_purchase_check', {
    method:'POST', credentials:'omit', redirect:'error', cache:'no-store',
    headers:{ Origin:site, apikey:publishableKey,'Content-Type':'application/json' },
    body:JSON.stringify({p_order:null,p_refresh:false}),signal:AbortSignal.timeout(12000),
  });
  requireCheck([401,403].includes(response.status),'anonymous purchase check not denied');
  for (const path of ['/admin/','/pt-br/admin/']) {
    const policy=(await probe(site + path)).headers.get('content-security-policy') || '';
    requireCheck(policy.includes(api+'/rest/v1/rpc/ashtra_purchase_check'),'blocked check in '+path);
  }
  return 'EN/PT allow HQ checks and reject anonymous reads';
});
check('Administrator email settings', async () => {
  const response = await fetch(api + '/rest/v1/rpc/ashtra_notice_settings', {
    method: 'POST', credentials: 'omit', redirect: 'error', cache: 'no-store',
    headers: { Origin: site, apikey: publishableKey, 'Content-Type': 'application/json' },
    body: '{}', signal: AbortSignal.timeout(12000),
  });
  requireCheck([401,403].includes(response.status), 'anonymous mail settings were not denied');
  return 'anonymous mail settings read denied';
});

check('Learner profile access policy', async () => {
  const response = await fetch(api + '/rest/v1/rpc/ashtra_campus_profile', {
    method: 'POST', credentials: 'omit', redirect: 'error', cache: 'no-store',
    headers: { Origin: site, apikey: publishableKey, 'Content-Type': 'application/json' },
    body: JSON.stringify({ p_action: 'read', p_input: {} }),
    signal: AbortSignal.timeout(12000),
  });
  requireCheck([401,403].includes(response.status), 'anonymous profile read was not denied');
  requireCheck(response.headers.get('access-control-allow-origin') === site, 'missing production origin');
  return 'anonymous profile read denied';
});

check('Campus progress access policy', async () => {
  const response = await fetch(api + '/rest/v1/rpc/ashtra_campus_progress', {
    method: 'POST', credentials: 'omit', redirect: 'error', cache: 'no-store',
    headers: { Origin: site, apikey: publishableKey, 'Content-Type': 'application/json' },
    body: JSON.stringify({ p_input: {} }),
    signal: AbortSignal.timeout(12000),
  });
  requireCheck([401,403].includes(response.status), 'anonymous progress read was not denied');
  requireCheck(response.headers.get('access-control-allow-origin') === site, 'missing production origin');
  return 'anonymous progress read denied';
});

for (const school of ['english','portuguese']) {
  check(school + ' schedule', async () => {
    const response = await probe(calendar + '?action=availability&days=28&school=' + school);
    const {slots, calendar_checked: checked} = await response.json();
    requireCheck(Array.isArray(slots) && typeof checked === 'boolean', 'invalid response format');
    requireCheck(slots.every(s => s.school === school && s.teacher_id && s.programme_key &&
      Date.parse(s.ends_at) > Date.parse(s.starts_at)), 'invalid lesson data');
    const count = new Set(slots.map(s => s.teacher_id + '/' + s.starts_at)).size;
    if (!count) return 'REVIEW no published times, confirm the enquiry route';
    return (checked ? 'Google checked ' : 'REVIEW preferences only, Google did not verify ') +
      count + ' teacher times across ' + slots.length + ' programme options';
  });
}
check('Calendar administration', async () => {
  await probe(calendar + '?action=status', 403, 'POST');
  return 'anonymous status request denied';
});
check('Turnstile', async () => {
  await probe(site + '/api/turnstile', 204, 'HEAD');
  return 'verifier configured, intake delivery untested';
});
check('Campus checkout preflight', async () => {
  const headers = ['content-type','apikey','authorization'];
  const response = await fetch(api + '/functions/v1/lesson-checkout', {
    method:'OPTIONS',redirect:'error',credentials:'omit',signal:AbortSignal.timeout(12000),
    headers:{Origin:site,'Access-Control-Request-Method':'POST','Access-Control-Request-Headers':headers.join(', ')},
  });
  const allowed = (response.headers.get('access-control-allow-headers')||'').toLowerCase().split(/,\s*/);
  requireCheck(response.ok && response.headers.get('access-control-allow-origin')===site &&
    headers.every(h=>allowed.includes(h)), 'Campus checkout headers blocked');
  return 'signed-in Campus request headers permitted';
});
check('Room activity and relay RPC access', async () => {
  const call = (rpc, body) => fetch(api + '/rest/v1/rpc/' + rpc, {
    method:'POST', credentials:'omit', redirect:'error', cache:'no-store',
    headers:{Origin:site,apikey:publishableKey,'Content-Type':'application/json'},
    body:JSON.stringify(body),signal:AbortSignal.timeout(12000),
  });
  const activity = await call('ashtra_room_activity',{p_lesson:null});
  requireCheck([401,403].includes(activity.status),'anonymous room activity was not denied');
  const relay = await call('ashtra_room_relay',{p_ticket:'invalid'});
  requireCheck(relay.ok && Object.keys(await relay.json()).length === 0,'invalid relay ticket was not rejected');
  for (const path of ['/campus/','/admin/','/pt-br/admin/']) {
    const policy=(await probe(site+path)).headers.get('content-security-policy') || '';
    requireCheck(policy.includes(api+'/rest/v1/rpc/ashtra_room_activity'),'room activity blocked in '+path);
  }
  return 'anonymous room activity denied; invalid relay ticket cannot mint credentials';
});
check('Classroom relay configuration and access',async()=>{
  const presence=await fetch(site+'/api/class-relay',{method:'HEAD',redirect:'error',signal:AbortSignal.timeout(9000)});
  const denied=await fetch(site+'/api/class-relay',{method:'POST',headers:{Origin:site,'Content-Type':'application/json'},
    body:'{}',redirect:'error',signal:AbortSignal.timeout(9000)});
  requireCheck(denied.status===403, 'relay did not reject missing ticket');
  return presence.status===204?'binding present, empty ticket rejected, media transport unverified':'REVIEW relay binding absent';
});
check('Live package sales', async () => {
  const url = api + '/functions/v1/lesson-checkout?availability=1&scope=package&mode=live';
  const state = await (await probe(url, 200, 'POST')).json();
  requireCheck(state.live === true && typeof state.enabled === 'boolean','live mode could not be distinguished');
  requireCheck(state.enabled === expectLive, expectLive ? 'live sales unexpectedly disabled' : 'UNAUTHORISED live sales enabled; close sales gate before continuing');
  return expectLive ? 'enabled as explicitly expected; settlement requires a separate check' : 'live sales intentionally disabled';
});
check('Slot verification requires a signed-in account', async () => {
  await probe(calendar + '?action=check-slot', 403, 'POST');
  return 'anonymous request denied';
});
check('Sandbox checkout', async () => {
  const [publicResponse, campusResponse] = await Promise.all([
    probe(api + '/functions/v1/lesson-checkout?availability=1', 200, 'POST'),
    probe(api + '/functions/v1/lesson-checkout?availability=1&scope=package', 200, 'POST'),
  ]);
  const [{ enabled: publicEnabled }, { enabled: campusEnabled }] = await Promise.all([
    publicResponse.json(), campusResponse.json(),
  ]);
  requireCheck(typeof publicEnabled === 'boolean' && typeof campusEnabled === 'boolean',
    'unexpected readiness response');
  return publicEnabled || campusEnabled
    ? `REVIEW public=${publicEnabled} Campus-package=${campusEnabled}`
    : 'public and Campus-package test gates are disabled';
});

// Keep diagnostics bounded. Never log response bodies, user identifiers or tokens.
let failed = 0, pending = 0;
for (let i = 0; i < checks.length; i += 5) {
  const batch = checks.slice(i, i + 5);
  const results = await Promise.allSettled(batch.map(c => c.run()));
  for (const [index, result] of results.entries()) {
    const name = batch[index].label;
    if (result.status === 'rejected') {
      failed++;
      console.error('FAIL', name, result.reason.message);
    } else {
      const review = result.value.startsWith('REVIEW');
      if (review) pending++;
      console.log(review ? 'REVIEW' : 'PASS', name, result.value.replace(/^REVIEW /, ''));
    }
  }
}
console.log(checks.length, 'probes,', failed, 'failures,', pending, 'items for review.');
console.log('This check cannot certify a sale, email receipt, video lesson or payout.');
process.exitCode = failed ? 1 : pending ? 2 : 0;
