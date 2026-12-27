import test from 'node:test';
import assert from 'node:assert/strict';
import { formatSlot, getZones, lessonRequestUrl, programmeLabel } from '../../../assets/js/lesson-availability.mjs';

test('formats the same UTC lesson in the selected local time zone', () => {
  const slot = { starts_at: '2026-12-28T10:00:00.000Z' };
  assert.deepEqual(formatSlot(slot, 'America/Sao_Paulo', 'en'), {
    date: 'Monday, 28 December 2026', time: '07:00', key: 'Monday, 28 December 2026',
  });
  const island = formatSlot(slot, 'Pacific/Kiritimati', 'en');
  assert.match(island.date, /Tuesday, 29 December 2026/);
  assert.equal(island.time, '00:00');
});

test('uses IANA timezone rules across daylight saving changes', () => {
  const before = formatSlot({ starts_at: '2027-03-14T09:30:00.000Z' }, 'America/New_York', 'en');
  const after = formatSlot({ starts_at: '2027-03-14T10:30:00.000Z' }, 'America/New_York', 'en');
  assert.equal(before.time, '05:30');
  assert.equal(after.time, '06:30');
});

test('builds a bilingual contact link with the selected teacher, programme and school-local time', () => {
  const href = lessonRequestUrl({
    school: 'english', teacher_id: '10000000-0000-4000-8000-000000000001',
    teacher_slug: 'ashlyn', teacher_timezone: 'America/Sao_Paulo',
    starts_at: '2026-12-28T10:00:00.000Z',
  }, 'ielts-preparation', 'Pacific/Kiritimati', 'pt-BR');
  assert.match(href, /^\/pt-br\/english\/contact\/\?/);
  const params = new URL(href, 'https://ash-tra.com').searchParams;
  assert.equal(params.get('intent'), 'lesson');
  assert.equal(params.get('day'), '2026-12-28');
  assert.equal(params.get('hour'), '07:00');
  assert.equal(params.get('zone'), 'Pacific/Kiritimati');
  assert.equal(params.get('programme'), 'ielts-preparation');
  assert.equal(params.get('teacher'), 'ashlyn');
  assert.equal(params.get('teacher-id'), '10000000-0000-4000-8000-000000000001');
  assert.equal(params.get('lesson-start'), '2026-12-28T10:00:00.000Z');
});

test('labels public programmes in English and Brazilian Portuguese', () => {
  assert.equal(programmeLabel('ielts-preparation'), 'IELTS preparation');
  assert.equal(programmeLabel('ielts-preparation', 'pt-BR'), 'Preparação para o IELTS');
  assert.deepEqual(getZones('Etc/GMT+3').slice(0, 3), ['Etc/GMT+3', 'America/Sao_Paulo', 'UTC']);
});

import { selectedSlot } from '../../../assets/js/lesson-availability.mjs';
test('ambiguous links and stale teacher selections never default to another teacher', () => {
  const time = '2030-01-07T10:00:00Z';
  const rows = ['one','two'].map(teacher_id => ({teacher_id,starts_at:time,school:'portuguese'}));
  assert.equal(selectedSlot(rows,time,'two'),rows[1]);
  assert.equal(selectedSlot(rows,time,'missing'),undefined);
  assert.equal(selectedSlot(rows,time),undefined);
  assert.equal(selectedSlot(rows,'invalid','two'),undefined);
  assert.equal(selectedSlot(rows.slice(0,1),time),rows[0]);
});

import { readAvailability } from '../../../assets/js/lesson-availability.mjs';
test('loads free slots from the server side calendar filter', async () => {
  let calls = 0;
  const send = async (url, init) => {
    calls++;
    assert.equal(new URL(url).pathname, '/functions/v1/google-calendar');
    assert.equal(new URL(url).searchParams.get('action'), 'availability');
    assert.equal(new URL(url).searchParams.get('school'), 'portuguese');
    assert.equal(init.method, 'GET');
    assert.equal(init.credentials, 'omit');
    assert.equal(init.body, undefined);
    return Response.json({ slots: [{ teacher_id: 'teacher-a', starts_at: '2030-01-07T10:00:00Z', programme_key: 'celpe' }] });
  };
  assert.deepEqual((await readAvailability('portuguese', send)).map(r=>r.teacher_id), ['teacher-a']);
  assert.equal(calls, 1);
});

import { readSchedule, enquiryUrl } from '../../../assets/js/lesson-availability.mjs';
import { readFileSync } from 'node:fs';

test('a failed calendar check can only return published hours for an enquiry', async () => {
  const slot = { school: 'english', teacher_id: 'teacher-a', teacher_slug: 'ashlyn',
    starts_at: '2030-01-07T10:00:00Z', programme_key: 'ielts-preparation' };
  const seen = [];
  const result = await readSchedule('english', async (url, init) => {
    seen.push(url.pathname);
    if (init.method === 'GET') return new Response(null, {status: 503});
    assert.match(init.headers.apikey, /^sb_publishable_/);
    assert.equal(init.headers.Authorization, undefined);
    assert.equal(JSON.parse(init.body).p_school,'english');
    return Response.json([slot]);
  });
  assert.deepEqual(seen, ['/functions/v1/google-calendar', '/rest/v1/rpc/ashtra_lesson_availability']);
  assert.deepEqual(result, { slots: [slot], checked: false });
  const link = new URL(enquiryUrl(slot, slot.programme_key, 'Europe/Dublin', 'pt-BR'), 'https://ash-tra.com');
  assert.equal(link.pathname, '/pt-br/english/contact/');
  assert.equal(link.searchParams.get('teacher'), 'ashlyn');
  assert.equal(link.searchParams.get('zone'), 'Europe/Dublin');
  assert.equal(link.searchParams.get('hour'), '07:00');
  assert.equal(link.searchParams.has('lesson-start'), false);
  assert.equal(link.searchParams.has('teacher-id'), false);
  await assert.rejects(readSchedule('english', async () => new Response(null,{status:503})), /Schedule unavailable/);
});

test('a valid empty calendar stays empty, and missing verification never implies checked', async () => {
  for (const flag of [undefined, false, 'true', true]) {
    let calls = 0;
    const result = await readSchedule('english', async () => {
      calls++;
      return Response.json({slots: [], calendar_checked: flag});
    });
    assert.equal(calls, 1);
    assert.deepEqual(result, { slots: [], checked: flag === true });
  }
});

test('the public, Campus and both admin policies permit the exact calendar endpoint', () => {
  const headers = readFileSync(new URL('../../../_headers',import.meta.url),'utf8');
  for (const path of ['/*', '/campus/*', '/school-admin/*', '/pt-br/school-admin/*']) {
    const section = headers.split(/\n(?=\/)/).find(s => s.startsWith(path+'\n'));
    const sources = section.match(/connect-src ([^;]+)/)[1].split(' ');
    assert.ok(sources.includes('https://girhytnjqizlklfpynkk.supabase.co/functions/v1/google-calendar'), path);
    assert.ok(!sources.includes('*'));
  }
});
