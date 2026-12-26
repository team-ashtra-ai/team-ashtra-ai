import test from 'node:test';
import assert from 'node:assert/strict';
import { buildLessonHoldRequest } from '../../../supabase/functions/intake/lesson-booking.mjs';

const valid = () => ({
  submissionId: '8b67c972-28da-4b2c-9189-8d0c52bfdf56',
  origin: 'https://ash-tra.com',
  fields: {
    'full-name': 'Synthetic Student',
    email: 'Student@example.invalid',
    whatsapp: '+55 11 0000 0000',
    'privacy-consent': 'Yes',
    'meeting-language': 'en',
    'consent-marketing': 'No',
    topic: 'lesson',
    'teacher-id': '10000000-0000-4000-8000-000000000001',
    'programme-key': 'synthetic-general',
    'lesson-start': '2027-01-04T13:00:00.000Z',
  },
});

test('builds the service RPC request with a random checkout handle and explicit consent', () => {
  const request = buildLessonHoldRequest(valid());
  assert.equal(request.checkoutHandle, '8b67c972-28da-4b2c-9189-8d0c52bfdf56');
  assert.deepEqual(request.params, {
    p_submission_id: request.checkoutHandle,
    p_full_name: 'Synthetic Student',
    p_email: 'student@example.invalid',
    p_whatsapp: '+55 11 0000 0000',
    p_marketing_consent: false,
    p_fields: { ...valid().fields, 'teacher-id': '10000000-0000-4000-8000-000000000001' },
    p_source_url: 'https://ash-tra.com',
    p_teacher_id: '10000000-0000-4000-8000-000000000001',
    p_programme_key: 'synthetic-general',
    p_starts_at: '2027-01-04T13:00:00.000Z',
  });
});

test('requires an explicit private, timed lesson request', () => {
  for (const change of [
    request => { request.fields['privacy-consent'] = 'No'; },
    request => { request.fields.topic = 'consultation'; },
    request => { request.fields['meeting-language'] = 'fr'; },
    request => { request.fields['teacher-id'] = 'teacher-one'; },
    request => { request.fields['programme-key'] = 'Synthetic General'; },
    request => { request.fields['lesson-start'] = '2027-01-04T13:00:00'; },
    request => { request.fields['lesson-start'] = '2027-02-30T13:00:00.000Z'; },
    request => { request.fields.email = 'not-an-email'; },
  ]) {
    const request = valid();
    change(request);
    assert.throws(() => buildLessonHoldRequest(request), /invalid/i);
  }
  assert.throws(() => buildLessonHoldRequest({ ...valid(), origin: 'https://evil.invalid' }), /invalid/i);
  assert.throws(() => buildLessonHoldRequest({ ...valid(), submissionId: '10000000-0000-1000-8000-000000000001' }), /invalid/i);
});
