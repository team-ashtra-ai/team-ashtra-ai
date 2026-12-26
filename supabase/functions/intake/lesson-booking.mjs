const UUID_V4 = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const PROGRAMME_KEY = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const UTC_TIME = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/;
const ORIGINS = new Set(["https://ash-tra.com", "https://www.ash-tra.com"]);

export function buildLessonHoldRequest({ submissionId, origin, fields }) {
  if (typeof submissionId !== "string" || !UUID_V4.test(submissionId) || !ORIGINS.has(origin) ||
      !fields || typeof fields !== "object" || Array.isArray(fields) ||
      Object.values(fields).some(value => typeof value !== "string" || value.length > 2000))
    throw new TypeError("Verified lesson request is invalid");
  const teacherId = fields?.["teacher-id"] || "";
  const programmeKey = fields?.["programme-key"] || "";
  const lessonStart = fields?.["lesson-start"] || "";
  const name = (fields?.["full-legal-name"] || fields?.["full-name"] || "").trim();
  const email = (fields?.email || "").trim().toLowerCase();
  if (!UUID_V4.test(teacherId) || !PROGRAMME_KEY.test(programmeKey) ||
      !UTC_TIME.test(lessonStart) || !Number.isFinite(Date.parse(lessonStart)) ||
      new Date(lessonStart).toISOString() !== lessonStart ||
      fields.topic !== "lesson" || fields["privacy-consent"] !== "Yes" ||
      !["en", "pt-BR"].includes(fields["meeting-language"]) ||
      name.length < 2 || name.length > 200 || email.length > 254 ||
      !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email))
    throw new TypeError("Verified lesson request is invalid");

  const handle = submissionId.toLowerCase();
  const storedFields = { ...fields, "teacher-id": teacherId.toLowerCase() };
  return {
    checkoutHandle: handle,
    params: {
      p_submission_id: handle,
      p_full_name: name,
      p_email: email,
      p_whatsapp: (fields.whatsapp || "").slice(0, 60) || null,
      p_marketing_consent: fields["consent-marketing"] === "Yes",
      p_fields: storedFields,
      p_source_url: origin,
      p_teacher_id: teacherId.toLowerCase(),
      p_programme_key: programmeKey,
      p_starts_at: lessonStart,
    },
  };
}
