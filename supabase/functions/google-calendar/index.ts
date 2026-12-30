import { serviceKey, databaseHeaders } from '../_shared/credentials.mjs';
import {
  buildAuthorizationUrl, exchangeAuthorizationCode, refreshGoogleAccessToken,
  queryFreeBusy, readLessonEvent, lessonEventId, lessonEvent, insertLessonEvent, patchLessonEvent, deleteLessonEvent,
} from './calendar.mjs';

declare const Deno: { env: { get(name: string): string | undefined }; serve(handler: (request: Request) => Promise<Response>): void };

// Public reads use the same anon role as the browser. The private RPC is service-only.
function publicKey() {
  try {
    const key = JSON.parse(Deno.env.get('SUPABASE_PUBLISHABLE_KEYS') || '{}')?.default;
    if (typeof key === 'string' && key.startsWith('sb_publishable_')) return key;
  } catch { /* Legacy projects provide SUPABASE_ANON_KEY instead. */ }
  return Deno.env.get('SUPABASE_ANON_KEY') || '';
}
const env = {
  publicKey: publicKey(),
  url: Deno.env.get('SUPABASE_URL') || '',
  key: serviceKey((name: string) => Deno.env.get(name)),
  clientId: Deno.env.get('GOOGLE_OAUTH_CLIENT_ID') || '',
  clientSecret: Deno.env.get('GOOGLE_OAUTH_CLIENT_SECRET') || '',
  redirectUri: Deno.env.get('GOOGLE_CALENDAR_REDIRECT_URI') || '',
  calendarId: Deno.env.get('GOOGLE_CALENDAR_ID') || 'team.ashtra.ai@gmail.com',
  sandboxCalendarId: Deno.env.get('GOOGLE_CALENDAR_SANDBOX_ID') || '',
  ownerEmail: Deno.env.get('GOOGLE_CALENDAR_OWNER_EMAIL') || 'team.ashtra.ai@gmail.com',
};
const allowedOrigins = new Set(['https://ash-tra.com', 'https://www.ash-tra.com']);
const jsonHeaders = { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' };
const cors = (origin: string | null) => ({
  'Access-Control-Allow-Origin': origin && allowedOrigins.has(origin) ? origin : 'https://ash-tra.com',
  'Access-Control-Allow-Headers': 'authorization, apikey, content-type',
  'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
  'Vary': 'Origin',
});
function response(body: unknown, status = 200, origin: string | null = null) {
  return new Response(JSON.stringify(body), { status, headers: { ...jsonHeaders, ...cors(origin) } });
}
function redirect(location: string) { return new Response(null, { status: 303, headers: { Location: location, 'Cache-Control': 'no-store' } }); }
async function rpc(name: string, args: Record<string, unknown>) {
  const result = await fetch(`${env.url}/rest/v1/rpc/${name}`, {
    method: 'POST', redirect: 'error', headers: databaseHeaders(env.key),
    body: JSON.stringify(args), signal: AbortSignal.timeout(10000),
  });
  if (!result.ok) throw new Error(`Supabase RPC ${name} failed (${result.status})`);
  return result.json();
}
async function verifiedUser(request: Request) {
  const authorization = request.headers.get('authorization') || '';
  if (authorization.length > 8192 || !/^Bearer\s+\S+$/i.test(authorization)) return null;
  const token = authorization.replace(/^Bearer\s+/i, '');
  const result = await fetch(`${env.url}/auth/v1/user`, { headers: { apikey: env.publicKey, Authorization: `Bearer ${token}` }, signal: AbortSignal.timeout(8000) });
  if (!result.ok) return null;
  const user = await result.json();
  if (!user?.id || !user.email_confirmed_at) return null;
  return { id: user.id, token };
}
async function userFrom(request: Request) {
  const user = await verifiedUser(request);
  if (!user) return null;
  const { token } = user;
  const adminResult = await fetch(`${env.url}/rest/v1/rpc/ashtra_school_is_admin`, { method: 'POST', headers: { apikey: env.publicKey, Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' }, body: '{}', signal: AbortSignal.timeout(8000) });
  return adminResult.ok && (await adminResult.json()) === true ? { id: user.id, token } : null;
}
async function connection() { return await rpc('ashtra_google_calendar_private', { p_action: 'connection_get', p_input: {} }); }
async function liveAccessToken() {
  const stored = await connection();
  if (!stored.refresh_token) throw new Error('Google Calendar is not connected');
  if (stored.access_token && Date.parse(stored.access_expires_at) > Date.now() + 120000) return { token: stored.access_token, calendarId: stored.calendar_id };
  const refreshed = await refreshGoogleAccessToken({ refreshToken: stored.refresh_token, clientId: env.clientId, clientSecret: env.clientSecret });
  const expires = new Date(Date.now() + refreshed.expiresIn * 1000).toISOString();
  await rpc('ashtra_google_calendar_private', { p_action: 'connection_access_update', p_input: { access_token: refreshed.accessToken, access_expires_at: expires } });
  return { token: refreshed.accessToken, calendarId: stored.calendar_id };
}
async function syncLesson(input: Record<string, unknown>) {
  const lesson = await rpc('ashtra_google_calendar_private', { p_action: 'lesson_get', p_input: input });
  if (!lesson.lesson_id) return { synced: false, reason: 'lesson_not_found' };
  if (typeof lesson.test_only !== 'boolean') throw new Error('Lesson environment is unavailable');
  if (input.revision !== undefined && input.revision !== lesson.revision)
    return { synced: false, reason: 'changed' };
  const testOnly = lesson.test_only;
  if (testOnly && !env.sandboxCalendarId) throw new Error('Sandbox calendar is not configured');
  if (lesson.provider_event_id && lesson.provider_event_id !== lessonEventId(lesson.lesson_id, testOnly))
    throw new Error('Calendar event mapping mismatch');
  const access = await liveAccessToken();
  const calendarId = testOnly ? env.sandboxCalendarId : access.calendarId;
  if (testOnly && (calendarId.trim().toLowerCase() === 'primary' ||
      [access.calendarId,env.ownerEmail,env.calendarId].some(id => id?.toLowerCase()===calendarId.trim().toLowerCase())))
    throw new Error('Sandbox needs a separate calendar');
  if (input.audit === true) {
    if (input.test_only !== testOnly || lesson.status !== 'confirmed' || !lesson.provider_event_id)
      return {synced:false};
    const stored = await readLessonEvent({accessToken:access.token,calendarId,eventId:lesson.provider_event_id});
    const attendees = stored?.attendees || [];
    const correctAudience = testOnly ? attendees.length === 0 :
      attendees.some((item: {email?:string})=>item.email?.toLowerCase()===lesson.student_email?.toLowerCase());
    return {meet:stored?.hangoutLink, synced: stored?.id===lesson.provider_event_id && stored.status==='confirmed' && correctAudience &&
      Date.parse(stored.start?.dateTime)===Date.parse(lesson.starts_at) &&
      Date.parse(stored.end?.dateTime)===Date.parse(lesson.ends_at)};
  }
  if (lesson.cancelled || lesson.status === 'cancelled') {
    // Google may have created the event just before a mapping write failed.
    if (lesson.provider_event_id || input.revision !== undefined) {
      try { await deleteLessonEvent({ accessToken: access.token, calendarId, eventId: lesson.provider_event_id || lessonEventId(lesson.lesson_id, testOnly), testOnly }); }
      catch (error) { if (![404,410].includes((error as { status?: number }).status || 0)) throw error; }
    }
    await rpc('ashtra_google_calendar_private', { p_action: 'event_delete', p_input: { lesson_id: lesson.lesson_id } });
    return { synced: true, cancelled: true };
  }
  if (lesson.status !== 'confirmed' || (!testOnly && !lesson.student_email)) return { synced: false, reason: 'lesson_not_confirmed' };
  const classroomPlatform=lesson.classroom_platform;
  if (!['ashtra_classroom','google_meet'].includes(classroomPlatform))
    throw new Error('Lesson platform is unavailable');
  const event = lessonEvent({ lessonId: lesson.lesson_id, startsAt: lesson.starts_at, endsAt: lesson.ends_at,
    studentEmail: lesson.student_email, programme: lesson.programme_key, timezone: lesson.teacher_timezone || 'America/Sao_Paulo',
    testOnly, classroomPlatform });
  if (lesson.provider_event_id) await patchLessonEvent({ accessToken: access.token, calendarId, eventId: lesson.provider_event_id, event, testOnly });
  else {
    try { await insertLessonEvent({ accessToken: access.token, calendarId, event, testOnly }); }
    catch (error) {
      // Stable IDs make retries idempotent when Google accepted an insert but
      // the following database mapping write did not complete.
      if ((error as { status?: number }).status !== 409) throw error;
      await patchLessonEvent({ accessToken: access.token, calendarId, eventId: event.id, event, testOnly });
    }
  }
  await rpc('ashtra_google_calendar_private', { p_action: 'event_save', p_input: { lesson_id: lesson.lesson_id, provider_event_id: event.id, revision: lesson.revision } });
  return { synced: true, event_id: event.id };
}

// Google redirects and the public schedule do not carry a Supabase user JWT.
// All other routes authenticate their caller before reading or mutating private data.
async function availability(params: URLSearchParams, origin: string | null) {
  const school = params.get('school') || 'english';
  const from = params.get('from') || null;
  const days = Number(params.get('days') || 28);
  if (!['english', 'portuguese'].includes(school) || !Number.isInteger(days) || days < 1 || days > 31 ||
      (from && !/^\d{4}-\d{2}-\d{2}$/.test(from))) {
    return response({ error: 'Invalid schedule request' }, 400, origin);
  }
  const rows: Array<{starts_at: string; ends_at: string}> = [];
  const signal = AbortSignal.timeout(8000);
  for (let page = 0; page < 24; page++) {
    const url = new URL(env.url + '/rest/v1/rpc/ashtra_lesson_availability');
    url.searchParams.set('limit', '1000');
    url.searchParams.set('offset', String(rows.length));
    const result = await fetch(url, {
      method: 'POST', redirect: 'error', headers: databaseHeaders(env.publicKey),
      body: JSON.stringify({ p_school: school, p_from: from, p_days: days }), signal,
    });
    if (!result.ok) return response({ error: 'Schedule unavailable' }, 502, origin);
    const batch = await result.json();
    if (!Array.isArray(batch)) throw new Error('Invalid schedule');
    rows.push(...batch);
    if (batch.length < 1000) break;
    if (page === 23) throw new Error('Schedule is too large');
  }
  const active = rows.filter(row => Date.parse(row.starts_at) > Date.now() &&
    Date.parse(row.ends_at) > Date.parse(row.starts_at));
  if (!active.length) return response({ slots: [], calendar_checked: false }, 200, origin);
  // Published teaching hours are preferences only if free/busy cannot be verified.
  // Never return event data, calendar identifiers, error details or OAuth fields.
  try {
    const access = await liveAccessToken();
    const start = active.reduce((min, row) => Math.min(min, Date.parse(row.starts_at)), Infinity);
    const end = active.reduce((max, row) => Math.max(max, Date.parse(row.ends_at)), -Infinity);
    const busy = await queryFreeBusy({
      accessToken: access.token, calendarId: access.calendarId,
      timeMin: new Date(start).toISOString(), timeMax: new Date(end).toISOString(),
    });
    const slots = active.filter(row => !busy.some((interval: { start: string; end: string }) =>
      Date.parse(row.starts_at) < Date.parse(interval.end) && Date.parse(row.ends_at) > Date.parse(interval.start)));
    return response({ slots, calendar_checked: true }, 200, origin);
  } catch {
    return response({ slots: active, calendar_checked: false }, 200, origin);
  }
}

Deno.serve(async (request) => {
  const origin = request.headers.get('origin');
  if (request.method === 'OPTIONS') return new Response(null, { status: 204, headers: cors(origin) });
  const url = new URL(request.url);
  try {
    if (!env.url || !env.key) return response({ error: 'Calendar service is not configured' }, 503, origin);
    const callback = url.pathname.endsWith('/callback');
    if (!callback && origin && !allowedOrigins.has(origin))
      return response({ error: 'Origin not allowed' }, 403, origin);
    if (callback) {
      if (request.method !== 'GET') return response({ error: 'Method not allowed' }, 405, origin);
      const error = url.searchParams.get('error');
      const code = url.searchParams.get('code');
      const state = url.searchParams.get('state') || '';
      if (error || !code || !/^[A-Za-z0-9_-]{40,100}$/.test(state)) return redirect('https://ash-tra.com/school-admin/?calendar=failed');
      const digest = Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(state))), (byte) => byte.toString(16).padStart(2, '0')).join('');
      const consumed = await rpc('ashtra_google_calendar_private', { p_action: 'state_consume', p_input: { state_digest: digest } });
      if (!consumed.user_id) return redirect('https://ash-tra.com/school-admin/?calendar=expired');
      if (!env.clientId || !env.clientSecret || !env.redirectUri)
        return redirect('https://ash-tra.com/school-admin/?calendar=failed');
      const token = await exchangeAuthorizationCode({ code, clientId: env.clientId, clientSecret: env.clientSecret, redirectUri: env.redirectUri });
      const granted = new Set(token.scope.split(/\s+/));
      if (!granted.has('https://www.googleapis.com/auth/calendar.events') ||
          !granted.has('https://www.googleapis.com/auth/calendar.events.freebusy'))
        return redirect('https://ash-tra.com/school-admin/?calendar=missing-scopes');
      const who = await fetch('https://openidconnect.googleapis.com/v1/userinfo', { headers: { Authorization: `Bearer ${token.accessToken}` }, signal: AbortSignal.timeout(8000) });
      const profile = who.ok ? await who.json() : {};
      if (String(profile.email || '').toLowerCase() !== env.ownerEmail.toLowerCase() || profile.email_verified !== true) return redirect('https://ash-tra.com/school-admin/?calendar=wrong-account');
      let refreshToken = token.refreshToken;
      if (!refreshToken) refreshToken = (await connection()).refresh_token;
      if (!refreshToken) return redirect('https://ash-tra.com/school-admin/?calendar=missing-refresh');
      await rpc('ashtra_google_calendar_private', { p_action: 'connection_save', p_input: {
        calendar_id: env.calendarId, connected_email: profile.email, refresh_token: refreshToken,
        access_token: token.accessToken, access_expires_at: new Date(Date.now() + token.expiresIn * 1000).toISOString(),
        granted_scopes: token.scope, connected_by: consumed.user_id,
      } });
      return redirect('https://ash-tra.com/school-admin/?calendar=connected');
    }
    const action = url.searchParams.get('action') || 'status';
    if (action === 'availability' && request.method === 'GET')
      return await availability(url.searchParams, origin);
    if (request.method !== 'POST') return response({ error: 'Method not allowed' }, 405, origin);
    if (action === 'check-slot') {
      const user = await verifiedUser(request);
      if (!user) return response({ error: 'Sign in required' }, 403, origin);
      const raw = await request.text();
      const input = raw.length <= 1024 ? JSON.parse(raw || '{}') : {};
      if (!['english', 'portuguese'].includes(input?.school) ||
          !/^[a-f0-9-]{36}$/i.test(input?.teacher || '') ||
          !/^[a-z0-9-]{1,80}$/.test(input?.programme || '') ||
          typeof input?.start !== 'string' || !(Date.parse(input.start) > Date.now()))
        return response({ error: 'Invalid slot' }, 400, origin);
      const check = await availability(new URLSearchParams({school:input.school, days:'28'}), origin);
      const schedule = check.ok ? await check.json() : null;
      const slot = schedule?.calendar_checked === true && schedule.slots.find(
        (row: {teacher_id:string; programme_key:string; starts_at:string}) =>
          row.teacher_id === input.teacher && row.programme_key === input.programme &&
          Date.parse(row.starts_at) === Date.parse(input.start));
      if (!slot) return response({ error: 'Choose a new time' }, 409, origin);
      const proof = await rpc('ashtra_checked_slot', {
        p_account:user.id, p_teacher:slot.teacher_id, p_programme:slot.programme_key, p_starts:slot.starts_at,
      });
      return response({proof}, 200, origin);
    }
    // Resolve the fallback only for an assigned, signed-in participant in the
    // current open lesson. Authorisation uses the existing user-scoped desk RPC,
    // not a client-supplied role, email, test mode or calendar/event identifier.
    if (action === 'join-options') {
      const user = await verifiedUser(request);
      if (!user) return response({error:'Sign in required'},403,origin);
      const raw = await request.text();
      let input;
      try { input = raw.length <= 512 ? JSON.parse(raw) : null; }
      catch { return response({error:'Invalid lesson'},400,origin); }
      if (!input || !/^[a-f0-9]{8}-(?:[a-f0-9]{4}-){3}[a-f0-9]{12}$/i.test(input.lesson_id || '') ||
          !Number.isSafeInteger(input.revision) || input.revision<1 ||
          !Number.isSafeInteger(input.page) || input.page<0 || input.page>10000)
        return response({error:'Invalid lesson'},400,origin);
      const scoped = await fetch(env.url+'/rest/v1/rpc/ashtra_school_desk', {
        method:'POST', redirect:'error', signal:AbortSignal.timeout(10000),
        headers:{apikey:env.publicKey,Authorization:'Bearer '+user.token,'Content-Type':'application/json'},
        body:JSON.stringify({p_action:'overview',p_input:{page:input.page}}),
      });
      if (!scoped.ok) return response({error:'Lesson unavailable'},403,origin);
      const desk=await scoped.json();
      const lesson=Array.isArray(desk?.lessons) && desk.lessons.find((item:Record<string,unknown>) =>
        item.id===input.lesson_id && item.revision===input.revision && item.status==='confirmed' &&
        item.open===true && item.paymentReview===false && (item.own===true || item.teaching===true) &&
        typeof item.test==='boolean');
      if (!lesson) return response({error:'Lesson unavailable'},403,origin);
      const verified=await syncLesson({lesson_id:lesson.id,revision:lesson.revision,test_only:lesson.test,audit:true});
      const meet='meet' in verified && verified.meet;
      return response({meet:verified.synced===true && typeof meet==='string' &&
        /^https:\/\/meet\.google\.com\/[a-z]{3}-[a-z]{4}-[a-z]{3}$/.test(meet)?meet:null},200,origin);
    }
    if (action === 'sync-participant') {
      const user=await verifiedUser(request);
      if(!user)return response({error:'Sign in required'},403,origin);
      const raw=await request.text();
      let input;
      try { input=raw.length<=512?JSON.parse(raw):null; }
      catch { return response({error:'Invalid lesson'},400,origin); }
      if(!input||!/^[a-f0-9]{8}-(?:[a-f0-9]{4}-){3}[a-f0-9]{12}$/i.test(input.lesson_id||'')||
        !Number.isSafeInteger(input.revision)||input.revision<1||!Number.isSafeInteger(input.page)||input.page<0||input.page>10000)
        return response({error:'Invalid lesson'},400,origin);
      const scoped=await fetch(env.url+'/rest/v1/rpc/ashtra_school_desk',{
        method:'POST',redirect:'error',signal:AbortSignal.timeout(10000),
        headers:{apikey:env.publicKey,Authorization:'Bearer '+user.token,'Content-Type':'application/json'},
        body:JSON.stringify({p_action:'overview',p_input:{page:input.page}}),
      });
      if(!scoped.ok)return response({error:'Lesson unavailable'},403,origin);
      const desk=await scoped.json();
      const lesson=Array.isArray(desk?.lessons)&&desk.lessons.find((item:Record<string,unknown>)=>
        item.id===input.lesson_id&&item.revision===input.revision&&item.status==='confirmed'&&
        (item.own===true||item.teaching===true||desk.role==='admin'));
      if(!lesson)return response({error:'Lesson unavailable'},403,origin);
      const result=await syncLesson({lesson_id:lesson.id,revision:lesson.revision});
      if(result.synced===true){
        // Platform changes also enqueue the credit-backed Calendar job. Mark
        // it finished after this signed-in participant sync to avoid a second
        // identical Calendar patch and duplicate attendee update email.
        await rpc('ashtra_finish_calendar_job',
          {p_lesson:lesson.id,p_revision:lesson.revision});
      }
      return response({synced:result.synced===true},result.synced===true?200:409,origin);
    }
    if (action === 'connect') {
      const user = await userFrom(request);
      if (!user) return response({ error: 'Administrator access required' }, 403, origin);
      if (!env.clientId || !env.clientSecret || !env.redirectUri) return response({ error: 'Google OAuth is not configured' }, 503, origin);
      const state = Array.from(crypto.getRandomValues(new Uint8Array(32)), (byte) => byte.toString(16).padStart(2, '0')).join('');
      const digest = Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(state))), (byte) => byte.toString(16).padStart(2, '0')).join('');
      await rpc('ashtra_google_calendar_private', { p_action: 'state_create', p_input: { state_digest: digest, user_id: user.id } });
      return response({ authorization_url: buildAuthorizationUrl({ clientId: env.clientId, redirectUri: env.redirectUri, state }) }, 200, origin);
    }
    if (action === 'status') {
      const user = await userFrom(request);
      if (!user) return response({ error: 'Administrator access required' }, 403, origin);
      return response(await rpc('ashtra_google_calendar_private', { p_action: 'status', p_input: {} }), 200, origin);
    }
    if (action === 'scheduled') {
      const ticket = request.headers.get('authorization')?.match(/^Bearer calendar_([a-f0-9]{64})$/)?.[1];
      if (!ticket) return response({ synced:false },403,origin);
      const digest = Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(ticket))),
        byte => byte.toString(16).padStart(2,'0')).join('');
      const job = await rpc('ashtra_claim_calendar_job',{ p_digest:digest });
      if (!job?.lesson_id || !Number.isInteger(job.revision)) return response({ synced:false },403,origin);
      const saved = await syncLesson({lesson_id:job.lesson_id,revision:job.revision});
      const done = saved.synced && await rpc('ashtra_finish_calendar_job',
        { p_lesson:job.lesson_id,p_revision:job.revision });
      return response({synced:done===true},done===true?200:409,origin);
    }
    if (action === 'verify-event') {
      if (origin || request.headers.get('authorization') !== 'Bearer '+env.key) return response({ok:false},403,origin);
      const input = await request.json();
      if (!input?.lesson_id || typeof input.test_only!=='boolean' || !Number.isInteger(input.revision))
        return response({ok:false},400,origin);
      const result = await syncLesson({lesson_id:input.lesson_id,revision:input.revision,test_only:input.test_only,audit:true});
      return response({matched:result.synced===true,
        ...(input.include_meet===true && input.test_only===false && result.synced===true && 'meet' in result
          ? {meet:result.meet} : {})});
    }
    if (action === 'sync') {
      const internal = request.headers.get('authorization') === `Bearer ${env.key}`;
      if (!internal && !(await userFrom(request))) return response({ error: 'Administrator access required' }, 403, origin);
      const payload = await request.json().catch(() => ({}));
      if (!payload?.lesson_id && !payload?.checkout_handle)
        return response({ error: 'Missing lesson reference' }, 400, origin);
      return response(await syncLesson({ lesson_id: payload.lesson_id, checkout_handle: payload.checkout_handle }), 200, origin);
    }
    return response({ error: 'Unsupported calendar action' }, 400, origin);
  } catch {
    // OAuth errors and request URLs can contain sensitive data.
    console.error('Google Calendar operation failed');
    if (url.pathname.endsWith('/callback')) return redirect('https://ash-tra.com/school-admin/?calendar=failed');
    return response({ error: 'Calendar operation failed' }, 502, origin);
  }
});
