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
test('loads every teacher after the first page without duplicating a boundary slot', async () => {
  const calls=[];
  const page = async (url, init) => {
    const offset = Number(new URL(url).searchParams.get('offset'));
    calls.push(offset);
    assert.equal(JSON.parse(init.body).p_school,'portuguese');
    const ids = offset ? ['teacher-b','teacher-c'] : ['teacher-a','teacher-b'];
    return Response.json(ids.map(teacher_id=>({teacher_id,starts_at:'2030-01-07T10:00:00Z',programme_key:'celpe'})),
      {headers:{'Content-Range':offset?'2-3/4':'0-1/4'}});
  };
  assert.deepEqual((await readAvailability('portuguese', page)).map(r=>r.teacher_id),['teacher-a','teacher-b','teacher-c']);
  assert.deepEqual(calls,[0,2]);
});
