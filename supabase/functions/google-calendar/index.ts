import { serviceKey } from '../_shared/credentials.mjs';
import {
  buildAuthorizationUrl, exchangeAuthorizationCode, refreshGoogleAccessToken,
  queryFreeBusy, lessonEvent, insertLessonEvent, patchLessonEvent, deleteLessonEvent,
} from './calendar.mjs';

declare const Deno: { env: { get(name: string): string | undefined }; serve(handler: (request: Request) => Promise<Response>): void };

const env = {
  url: Deno.env.get('SUPABASE_URL') || '',
  key: serviceKey((name: string) => Deno.env.get(name)),
  clientId: Deno.env.get('GOOGLE_OAUTH_CLIENT_ID') || '',
  clientSecret: Deno.env.get('GOOGLE_OAUTH_CLIENT_SECRET') || '',
  redirectUri: Deno.env.get('GOOGLE_CALENDAR_REDIRECT_URI') || '',
  calendarId: Deno.env.get('GOOGLE_CALENDAR_ID') || 'team.ashtra.ai@gmail.com',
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
async function rpc(name: string, args: Record<string, unknown>, bearer = env.key) {
  const result = await fetch(`${env.url}/rest/v1/rpc/${name}`, {
    method: 'POST', redirect: 'error', headers: { apikey: env.key, Authorization: `Bearer ${bearer}`, 'Content-Type': 'application/json' },
    body: JSON.stringify(args), signal: AbortSignal.timeout(10000),
  });
  if (!result.ok) throw new Error(`Supabase RPC ${name} failed (${result.status})`);
  return result.json();
}
async function userFrom(request: Request) {
  const authorization = request.headers.get('authorization') || '';
  if (!/^Bearer\s+\S+$/i.test(authorization)) return null;
  const token = authorization.replace(/^Bearer\s+/i, '');
  const result = await fetch(`${env.url}/auth/v1/user`, { headers: { apikey: env.key, Authorization: `Bearer ${token}` }, signal: AbortSignal.timeout(8000) });
  if (!result.ok) return null;
  const user = await result.json();
  const adminResult = await fetch(`${env.url}/rest/v1/rpc/ashtra_school_is_admin`, { method: 'POST', headers: { apikey: env.key, Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' }, body: '{}', signal: AbortSignal.timeout(8000) });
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
  if (lesson.test_only) return { synced: false, reason: 'test_lesson' };
  const access = await liveAccessToken();
  if (lesson.cancelled || lesson.status === 'cancelled') {
    if (lesson.provider_event_id) {
      try { await deleteLessonEvent({ accessToken: access.token, calendarId: access.calendarId, eventId: lesson.provider_event_id }); }
      catch (error) { if ((error as { status?: number }).status !== 404) throw error; }
    }
    await rpc('ashtra_google_calendar_private', { p_action: 'event_delete', p_input: { lesson_id: lesson.lesson_id } });
    return { synced: true, cancelled: true };
  }
  if (lesson.status !== 'confirmed' || !lesson.student_email) return { synced: false, reason: 'lesson_not_confirmed' };
  const event = lessonEvent({ lessonId: lesson.lesson_id, startsAt: lesson.starts_at, endsAt: lesson.ends_at,
    studentEmail: lesson.student_email, programme: lesson.programme_key, timezone: lesson.teacher_timezone || 'America/Sao_Paulo' });
  if (lesson.provider_event_id) await patchLessonEvent({ accessToken: access.token, calendarId: access.calendarId, eventId: lesson.provider_event_id, event });
  else {
    try { await insertLessonEvent({ accessToken: access.token, calendarId: access.calendarId, event }); }
    catch (error) {
      // Stable IDs make retries idempotent when Google accepted an insert but
      // the following database mapping write did not complete.
      if ((error as { status?: number }).status !== 409) throw error;
      await patchLessonEvent({ accessToken: access.token, calendarId: access.calendarId, eventId: event.id, event });
    }
  }
  await rpc('ashtra_google_calendar_private', { p_action: 'event_save', p_input: { lesson_id: lesson.lesson_id, provider_event_id: event.id, revision: lesson.revision } });
  return { synced: true, event_id: event.id };
}

Deno.serve(async (request) => {
  const origin = request.headers.get('origin');
  if (request.method === 'OPTIONS') return new Response(null, { status: 204, headers: cors(origin) });
  const url = new URL(request.url);
  try {
    if (!env.url || !env.key) return response({ error: 'Calendar service is not configured' }, 503, origin);
    if (url.pathname.endsWith('/callback')) {
      const error = url.searchParams.get('error');
      const code = url.searchParams.get('code');
      const state = url.searchParams.get('state') || '';
      if (error || !code || !/^[A-Za-z0-9_-]{40,100}$/.test(state)) return redirect('https://ash-tra.com/school-admin/?calendar=failed');
      const digest = Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(state))), (byte) => byte.toString(16).padStart(2, '0')).join('');
      const consumed = await rpc('ashtra_google_calendar_private', { p_action: 'state_consume', p_input: { state_digest: digest } });
      if (!consumed.user_id) return redirect('https://ash-tra.com/school-admin/?calendar=expired');
      const token = await exchangeAuthorizationCode({ code, clientId: env.clientId, clientSecret: env.clientSecret, redirectUri: env.redirectUri });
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
    const action = url.searchParams.get('action') || (request.method === 'POST' ? (await request.clone().json().catch(() => ({}))).action : 'status');
    if (action === 'availability') {
      const school = url.searchParams.get('school') || 'english';
      const from = url.searchParams.get('from') || '';
      const days = Number(url.searchParams.get('days') || 28);
      const rowsResult = await fetch(`${env.url}/rest/v1/rpc/ashtra_lesson_availability`, { method: 'POST', headers: { apikey: env.key, Authorization: `Bearer ${env.key}`, 'Content-Type': 'application/json' }, body: JSON.stringify({ p_school: school, p_from: from || null, p_days: days }), signal: AbortSignal.timeout(10000) });
      if (!rowsResult.ok) return response({ error: 'Availability is unavailable' }, 502, origin);
      const rows = await rowsResult.json();
      const active = rows.filter((row: any) => Date.parse(row.ends_at) > Date.now());
      if (!active.length) return response({ slots: [] }, 200, origin);
      const access = await liveAccessToken();
      const busy = await queryFreeBusy({ accessToken: access.token, calendarId: access.calendarId,
        timeMin: active.reduce((min: number, row: any) => Math.min(min, Date.parse(row.starts_at)), Infinity),
        timeMax: active.reduce((max: number, row: any) => Math.max(max, Date.parse(row.ends_at)), 0) });
      const slots = active.filter((row: any) => !busy.some((interval) => Date.parse(row.starts_at) < Date.parse(interval.end) && Date.parse(row.ends_at) > Date.parse(interval.start)));
      return response({ slots }, 200, origin);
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
    if (action === 'sync') {
      const user = await userFrom(request);
      const payload = request.method === 'POST' ? await request.json().catch(() => ({})) : {};
      const internal = request.headers.get('authorization') === `Bearer ${env.key}`;
      if (!user && !internal) return response({ error: 'Administrator access required' }, 403, origin);
      return response(await syncLesson({ lesson_id: payload.lesson_id, checkout_handle: payload.checkout_handle }), 200, origin);
    }
    return response({ error: 'Unsupported calendar action' }, 400, origin);
  } catch (error) {
    console.error('Google Calendar operation failed', error instanceof Error ? error.message : 'unknown');
    return response({ error: 'Calendar operation failed' }, 502, origin);
  }
});
