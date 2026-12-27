const AUTHORIZATION_ENDPOINT = 'https://accounts.google.com/o/oauth2/v2/auth';
const TOKEN_ENDPOINT = 'https://oauth2.googleapis.com/token';
const API_ROOT = 'https://www.googleapis.com/calendar/v3';

export const CALENDAR_SCOPES = Object.freeze([
  'openid',
  'email',
  'https://www.googleapis.com/auth/calendar.events',
  'https://www.googleapis.com/auth/calendar.events.freebusy',
  'https://www.googleapis.com/auth/calendar.calendarlist.readonly',
]);

function required(value, name) {
  if (typeof value !== 'string' || !value.trim()) throw new TypeError(`${name} is required`);
  return value.trim();
}

export function buildAuthorizationUrl({ clientId, redirectUri, state }) {
  const url = new URL(AUTHORIZATION_ENDPOINT);
  url.search = new URLSearchParams({
    client_id: required(clientId, 'clientId'),
    redirect_uri: required(redirectUri, 'redirectUri'),
    response_type: 'code',
    scope: CALENDAR_SCOPES.join(' '),
    access_type: 'offline',
    prompt: 'consent',
    include_granted_scopes: 'true',
    state: required(state, 'state'),
  }).toString();
  return url.toString();
}

async function tokenRequest(fields, fetchImpl) {
  const response = await fetchImpl(TOKEN_ENDPOINT, {
    method: 'POST',
    redirect: 'error',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams(fields),
    signal: AbortSignal.timeout(10000),
  });
  if (!response.ok) throw new Error('Google token exchange failed');
  const token = await response.json();
  if (typeof token.access_token !== 'string' || !token.access_token ||
      !Number.isFinite(Number(token.expires_in)) || Number(token.expires_in) <= 0) {
    throw new Error('Google token response is incomplete');
  }
  return {
    accessToken: token.access_token,
    expiresIn: Number(token.expires_in),
    refreshToken: typeof token.refresh_token === 'string' && token.refresh_token
      ? token.refresh_token : null,
    scope: typeof token.scope === 'string' ? token.scope : '',
    tokenType: token.token_type,
  };
}

export function exchangeAuthorizationCode({ code, clientId, clientSecret, redirectUri, fetchImpl = fetch }) {
  return tokenRequest({
    code: required(code, 'code'),
    client_id: required(clientId, 'clientId'),
    client_secret: required(clientSecret, 'clientSecret'),
    redirect_uri: required(redirectUri, 'redirectUri'),
    grant_type: 'authorization_code',
  }, fetchImpl);
}

export function refreshGoogleAccessToken({ refreshToken, clientId, clientSecret, fetchImpl = fetch }) {
  return tokenRequest({
    refresh_token: required(refreshToken, 'refreshToken'),
    client_id: required(clientId, 'clientId'),
    client_secret: required(clientSecret, 'clientSecret'),
    grant_type: 'refresh_token',
  }, fetchImpl);
}

async function calendarRequest(path, { accessToken, method = 'GET', body, fetchImpl = fetch }) {
  const response = await fetchImpl(`${API_ROOT}${path}`, {
    method,
    redirect: 'error',
    headers: {
      Authorization: `Bearer ${required(accessToken, 'accessToken')}`,
      ...(body === undefined ? {} : { 'Content-Type': 'application/json' }),
    },
    ...(body === undefined ? {} : { body: JSON.stringify(body) }),
    signal: AbortSignal.timeout(12000),
  });
  if (response.status === 204) return null;
  const value = await response.json().catch(() => null);
  if (!response.ok) {
    const error = new Error('Google Calendar request failed');
    error.status = response.status;
    throw error;
  }
  return value;
}

export async function queryFreeBusy({ accessToken, calendarId, timeMin, timeMax, fetchImpl = fetch }) {
  const start = Date.parse(timeMin), end = Date.parse(timeMax);
  if (!Number.isFinite(start) || !Number.isFinite(end) || start >= end || end - start > 32 * 86400000)
    throw new TypeError('Free/busy range is invalid');
  const result = await calendarRequest('/freeBusy', {
    accessToken, method: 'POST', fetchImpl,
    body: { timeMin: new Date(start).toISOString(), timeMax: new Date(end).toISOString(),
      timeZone: 'America/Sao_Paulo', items: [{ id: required(calendarId, 'calendarId') }] },
  });
  const calendar = result?.calendars?.[calendarId];
  if (calendar?.errors?.length || !Array.isArray(calendar?.busy)) throw new Error('Google Calendar free/busy response is incomplete');
  return calendar.busy.map((item) => {
    const from = Date.parse(item.start), to = Date.parse(item.end);
    if (!Number.isFinite(from) || !Number.isFinite(to) || from >= to)
      throw new Error('Google Calendar returned an invalid busy interval');
    return { start: new Date(from).toISOString(), end: new Date(to).toISOString() };
  });
}

export function lessonEventId(lessonId) {
  const id = required(lessonId, 'lessonId').replaceAll('-', '').toLowerCase();
  if (!/^[0-9a-f]{32}$/.test(id)) throw new TypeError('lessonId must be a UUID');
  return `a${id}`;
}

export function lessonEvent({ lessonId, startsAt, endsAt, studentEmail, programme, timezone = 'America/Sao_Paulo' }) {
  const start = Date.parse(startsAt), end = Date.parse(endsAt);
  if (!Number.isFinite(start) || !Number.isFinite(end) || start >= end || end - start !== 3600000)
    throw new TypeError('A lesson event must have a valid 60-minute time');
  const email = required(studentEmail, 'studentEmail').toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw new TypeError('studentEmail is invalid');
  return {
    id: lessonEventId(lessonId),
    summary: 'ASH-TRA lesson',
    description: `Programme: ${required(programme, 'programme')}\nReference: ${lessonId}`,
    start: { dateTime: new Date(start).toISOString(), timeZone: timezone },
    end: { dateTime: new Date(end).toISOString(), timeZone: timezone },
    attendees: [{ email }],
    guestsCanModify: false,
    guestsCanInviteOthers: false,
    guestsCanSeeOtherGuests: false,
    reminders: { useDefault: true },
  };
}

export function insertLessonEvent({ accessToken, calendarId, event, fetchImpl = fetch }) {
  return calendarRequest(`/calendars/${encodeURIComponent(required(calendarId, 'calendarId'))}/events?sendUpdates=all`, {
    accessToken, method: 'POST', body: event, fetchImpl,
  });
}

export function patchLessonEvent({ accessToken, calendarId, eventId, event, fetchImpl = fetch }) {
  return calendarRequest(`/calendars/${encodeURIComponent(required(calendarId, 'calendarId'))}/events/${encodeURIComponent(required(eventId, 'eventId'))}?sendUpdates=all`, {
    accessToken, method: 'PATCH', body: event, fetchImpl,
  });
}

export function deleteLessonEvent({ accessToken, calendarId, eventId, fetchImpl = fetch }) {
  return calendarRequest(`/calendars/${encodeURIComponent(required(calendarId, 'calendarId'))}/events/${encodeURIComponent(required(eventId, 'eventId'))}?sendUpdates=all`, {
    accessToken, method: 'DELETE', fetchImpl,
  });
}
