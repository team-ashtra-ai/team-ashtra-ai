const templates = new Set([
  'lead_received',
  'campus_welcome',
  'consultation_confirmed',
  'enrollment_invite',
  'course_notice',
  'document_ready',
  'lesson_confirmation',
  'package_renewal',
  'package_payment',
  'package_refund',
  'confirm_subscription',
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
    (['campus_welcome', 'lesson_confirmation', 'package_payment', 'package_refund', 'package_renewal', 'confirm_subscription'].includes(message.template_key)
      ? payload.test_only === false
      : (payload.test_only === undefined || payload.test_only === false));
}
