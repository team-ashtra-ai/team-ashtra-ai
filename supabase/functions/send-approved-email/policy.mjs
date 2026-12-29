const templates = new Set([
  'lead_received',
  'campus_welcome',
  'consultation_confirmed',
  'enrollment_invite',
  'course_notice',
  'document_ready',
  'lesson_confirmation',
  'package_renewal',
  'package_expiry',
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
    (['campus_welcome', 'lesson_confirmation', 'package_payment', 'package_refund', 'package_renewal', 'package_expiry', 'confirm_subscription'].includes(message.template_key)
      ? payload.test_only === false
      : (payload.test_only === undefined || payload.test_only === false));
}

// Calendar may still be creating its conference. Preserve the private Campus
// invitation if provider verification fails or a link isn't ready.
export async function meetForNotice(message, lookup) {
  const p = message.payload;
  if (message.template_key !== 'lesson_confirmation' || p?.test_only !== false ||
      !['invitation','moved','day','hour','ten'].includes(p.kind) ||
      !['teacher','learner'].includes(p.audience) || !Number.isInteger(p.revision) ||
      typeof p.school_lesson !== 'string' || !p.school_lesson) return '';
  try {
    const event = await lookup({lesson_id:p.school_lesson,revision:p.revision,test_only:false,include_meet:true});
    if (event?.matched === true && typeof event.meet === 'string' &&
        /^https:\/\/meet\.google\.com\/[a-z]{3}-[a-z]{4}-[a-z]{3}$/.test(event.meet))
      return '\n\nGoogle Meet\n' + event.meet;
  } catch { /* The Campus link remains usable. */ }
  return '';
}
