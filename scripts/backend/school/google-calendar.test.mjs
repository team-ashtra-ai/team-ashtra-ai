import test from 'node:test';
import assert from 'node:assert/strict';
import {
  CALENDAR_SCOPES, buildAuthorizationUrl, exchangeAuthorizationCode,
  refreshGoogleAccessToken, queryFreeBusy, lessonEventId, lessonEvent,
  insertLessonEvent, patchLessonEvent, deleteLessonEvent,
} from '../../../supabase/functions/google-calendar/calendar.mjs';

const base = {
  lessonId: 'b59cf157-0c4a-4ec9-a678-26900b2d9ca9',
  startsAt: '2027-01-05T14:00:00.000Z',
  endsAt: '2027-01-05T15:00:00.000Z',
  studentEmail: 'student@example.invalid',
  programme: 'IELTS preparation',
};

test('authorization requests offline access with narrow event, free/busy and calendar-list scopes', () => {
  const url = new URL(buildAuthorizationUrl({
    clientId: 'client-id', redirectUri: 'https://school.example/callback', state: 'one-time-state',
  }));
  assert.equal(url.origin, 'https://accounts.google.com');
  assert.equal(url.searchParams.get('access_type'), 'offline');
  assert.equal(url.searchParams.get('prompt'), 'consent');
  assert.equal(url.searchParams.get('redirect_uri'), 'https://school.example/callback');
  assert.equal(url.searchParams.get('state'), 'one-time-state');
  for (const scope of CALENDAR_SCOPES) assert.ok(url.searchParams.get('scope').split(' ').includes(scope));
  assert.equal(url.searchParams.has('client_secret'), false);
});

test('authorization code exchange keeps client credentials in the POST body and requires usable tokens', async () => {
  let request;
  const result = await exchangeAuthorizationCode({
    code: 'one-use-code', clientId: 'client-id', clientSecret: 'private-client-secret',
    redirectUri: 'https://school.example/callback',
    fetchImpl: async (url, init) => {
      request = { url: String(url), init };
      return Response.json({ access_token: 'access', refresh_token: 'refresh', expires_in: 3600, scope: 'calendar' });
    },
  });
  assert.equal(request.url, 'https://oauth2.googleapis.com/token');
  assert.equal(request.init.method, 'POST');
  assert.equal(request.init.redirect, 'error');
  assert.equal(request.init.headers['Content-Type'], 'application/x-www-form-urlencoded');
  const form = new URLSearchParams(request.init.body);
  assert.equal(form.get('code'), 'one-use-code');
  assert.equal(form.get('client_secret'), 'private-client-secret');
  assert.equal(result.refreshToken, 'refresh');
  assert.equal(result.expiresIn, 3600);
});

test('refresh exchange uses the stored refresh token and rejects failed refreshes', async () => {
  let body;
  const result = await refreshGoogleAccessToken({
    refreshToken: 'refresh', clientId: 'client-id', clientSecret: 'private-client-secret',
    fetchImpl: async (_url, init) => {
      body = new URLSearchParams(init.body);
      return Response.json({ access_token: 'next-access', expires_in: 1800 });
    },
  });
  assert.equal(body.get('grant_type'), 'refresh_token');
  assert.equal(body.get('refresh_token'), 'refresh');
  assert.equal(result.accessToken, 'next-access');
  await assert.rejects(refreshGoogleAccessToken({
    refreshToken: 'refresh', clientId: 'client-id', clientSecret: 'private-client-secret',
    fetchImpl: async () => new Response('failure', { status: 401 }),
  }), /token exchange failed/);
});

test('free/busy returns only validated UTC intervals and rejects invalid ranges or API errors', async () => {
  let payload;
  const busy = await queryFreeBusy({
    accessToken: 'access', calendarId: 'team.ashtra.ai@gmail.com',
    timeMin: '2027-01-05T12:00:00Z', timeMax: '2027-01-06T12:00:00Z',
    fetchImpl: async (_url, init) => {
      payload = JSON.parse(init.body);
      return Response.json({ calendars: { 'team.ashtra.ai@gmail.com': { busy: [
        { start: '2027-01-05T14:00:00Z', end: '2027-01-05T15:00:00Z' },
      ] } } });
    },
  });
  assert.equal(payload.timeZone, 'America/Sao_Paulo');
  assert.deepEqual(payload.items, [{ id: 'team.ashtra.ai@gmail.com' }]);
  assert.deepEqual(busy, [{ start: '2027-01-05T14:00:00.000Z', end: '2027-01-05T15:00:00.000Z' }]);
  await assert.rejects(queryFreeBusy({ accessToken: 'access', calendarId: 'x',
    timeMin: '2027-01-06T12:00:00Z', timeMax: '2027-01-05T12:00:00Z' }), /range is invalid/);
  await assert.rejects(queryFreeBusy({ accessToken: 'access', calendarId: 'x',
    timeMin: '2027-01-05T12:00:00Z', timeMax: '2027-01-06T12:00:00Z',
    fetchImpl: async () => Response.json({ calendars: {} }),
  }), /response is incomplete/);
});

test('lesson event ids are stable and event details keep the event private to attendees', () => {
  assert.equal(lessonEventId(base.lessonId), 'ab59cf1570c4a4ec9a67826900b2d9ca9');
  const event = lessonEvent(base);
  assert.equal(event.summary, 'ASH-TRA lesson');
  assert.deepEqual(event.attendees, [{ email: 'student@example.invalid' }]);
  assert.equal(event.guestsCanSeeOtherGuests, false);
  assert.equal(event.start.timeZone, 'America/Sao_Paulo');
  assert.equal(event.description.includes(base.studentEmail), false);
  assert.match(event.description,/Primary classroom \/ Sala principal: https:\/\/ash-tra\.com\/portal\/lessons\//);
  assert.match(event.description,/Google Meet is an optional alternative/);
  assert.throws(() => lessonEvent({ ...base, endsAt: '2027-01-05T14:30:00Z' }), /60-minute/);
});

test('sandbox events are clearly marked, have isolated ids and never include attendees', () => {
  const event = lessonEvent({ ...base, studentEmail: undefined, testOnly: true });
  assert.equal(lessonEventId(base.lessonId, true), 'tb59cf1570c4a4ec9a67826900b2d9ca9');
  assert.equal(event.id, lessonEventId(base.lessonId, true));
  assert.equal(event.summary, '[TEST ONLY] ASH-TRA sandbox lesson');
  assert.match(event.description, /^TEST ONLY - no customer entitlement or live lesson\./);
  assert.equal('attendees' in event, false);
});

test('Google Meet selection is explicit in the private event and invalid platforms fail closed',()=>{
  const event=lessonEvent({...base,classroomPlatform:'google_meet'});
  assert.match(event.description,/Primary platform \/ Plataforma principal: Google Meet/);
  assert.match(event.description,/ASH-TRA Classroom remains available in Campus/);
  const native=lessonEvent(base);
  assert.match(native.description,/Google Meet is an optional alternative/);
  assert.throws(()=>lessonEvent({...base,classroomPlatform:'unexpected'}),/platform is invalid/);
});

test('event create, reschedule and cancellation notify the calendar attendee', async () => {
  const requests = [];
  const fetchImpl = async (url, init) => {
    requests.push({ url: String(url), init });
    return init.method === 'DELETE' ? new Response(null, { status: 204 }) : Response.json({ id: 'event' });
  };
  const event = lessonEvent(base);
  await insertLessonEvent({ accessToken: 'access', calendarId: 'team.ashtra.ai@gmail.com', event, fetchImpl });
  await patchLessonEvent({ accessToken: 'access', calendarId: 'team.ashtra.ai@gmail.com', eventId: event.id, event, fetchImpl });
  await deleteLessonEvent({ accessToken: 'access', calendarId: 'team.ashtra.ai@gmail.com', eventId: event.id, fetchImpl });
  assert.deepEqual(requests.map(x => x.init.method), ['POST', 'PATCH', 'DELETE']);
  assert.ok(requests.every(x => x.url.includes('sendUpdates=all')));
  assert.ok(requests.every(x => x.init.headers.Authorization === 'Bearer access'));
});

test('sandbox create, reschedule and cancellation never send attendee updates', async () => {
  const requests = [];
  const fetchImpl = async (url, init) => {
    requests.push({ url: String(url), init });
    return init.method === 'DELETE' ? new Response(null, { status: 204 }) : Response.json({ id: 'event' });
  };
  const event = lessonEvent({ ...base, studentEmail: undefined, testOnly: true });
  await insertLessonEvent({ accessToken: 'access', calendarId: 'sandbox@example.invalid', event, testOnly: true, fetchImpl });
  await patchLessonEvent({ accessToken: 'access', calendarId: 'sandbox@example.invalid', eventId: event.id, event, testOnly: true, fetchImpl });
  await deleteLessonEvent({ accessToken: 'access', calendarId: 'sandbox@example.invalid', eventId: event.id, testOnly: true, fetchImpl });
  assert.deepEqual(requests.map(x => x.init.method), ['POST', 'PATCH', 'DELETE']);
  assert.ok(requests.every(x => new URL(x.url).searchParams.get('sendUpdates') === 'none'));
  assert.ok(requests.every(x => x.url.includes(encodeURIComponent('sandbox@example.invalid'))));
});

test('each lesson requests a new Meet conference and a move preserves the existing room',async()=>{
  const calls=[];
  const fetchImpl=async(url,init)=>{
    assert.equal(new URL(url).searchParams.get('conferenceDataVersion'),'1');
    calls.push(JSON.parse(init.body));
    return Response.json({id:'fixture'});
  };
  const options={accessToken:'fixture',calendarId:'fixture',event:lessonEvent(base),fetchImpl};
  await insertLessonEvent(options);
  await insertLessonEvent({...options,event:lessonEvent({...base,testOnly:true}),testOnly:true});
  await patchLessonEvent({...options,eventId:options.event.id});
  const [a,b]=calls.map(c=>c.conferenceData?.createRequest);
  assert.equal(a.conferenceSolutionKey.type,'hangoutsMeet');
  assert.notEqual(a.requestId,b.requestId);
  assert.equal(calls[2].conferenceData,undefined);
});
