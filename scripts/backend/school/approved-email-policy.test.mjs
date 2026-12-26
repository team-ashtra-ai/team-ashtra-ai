import test from 'node:test';
import assert from 'node:assert/strict';
import { canDeliverMessage } from '../../../supabase/functions/send-approved-email/policy.mjs';

const approved = {
  status: 'approved', approved_by: 'named-operator', approved_at: '2026-12-26T22:00:00Z',
  channel: 'email', category: 'transactional', template_key: 'lesson_confirmation',
  payload: { subject: 'Lesson confirmation', text: 'Details', test_only: false },
};

test('lesson confirmation requires named approval and a non-test record', () => {
  assert.equal(canDeliverMessage(approved), true);
  assert.equal(canDeliverMessage({ ...approved, payload: { ...approved.payload, test_only: true } }), false);
  assert.equal(canDeliverMessage({ ...approved, status: 'draft' }), false);
  assert.equal(canDeliverMessage({ ...approved, approved_by: '   ' }), false);
  assert.equal(canDeliverMessage({ ...approved, category: 'marketing' }), false);
  assert.equal(canDeliverMessage({ ...approved, template_key: 'unknown' }), false);
});

test('existing approved transactional templates remain eligible', () => {
  assert.equal(canDeliverMessage({ ...approved, template_key: 'lead_received' }), true);
});
