export function buildLessonHoldRequest(args: {
  submissionId: string;
  origin: string;
  fields: Record<string, string>;
}): {
  checkoutHandle: string;
  params: {
    p_submission_id: string;
    p_full_name: string;
    p_email: string;
    p_whatsapp: string | null;
    p_marketing_consent: boolean;
    p_fields: Record<string, string>;
    p_source_url: string;
    p_teacher_id: string;
    p_programme_key: string;
    p_starts_at: string;
  };
};
