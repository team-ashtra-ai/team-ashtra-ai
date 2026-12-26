const templates = new Set([
  'lead_received',
  'consultation_confirmed',
  'enrollment_invite',
  'course_notice',
  'document_ready',
  'lesson_confirmation',
]);

export function canDeliverMessage(message) {
  if (!message || typeof message !== 'object') return false;
  const payload = message.payload;
  return message.status === 'approved' &&
    typeof message.approved_by === 'string' && message.approved_by.trim().length > 0 &&
    Boolean(message.approved_at) &&
    message.channel === 'email' && message.category === 'transactional' &&
    templates.has(message.template_key) &&
    payload !== null && typeof payload === 'object' && !Array.isArray(payload) &&
    payload.test_only !== true;
}
