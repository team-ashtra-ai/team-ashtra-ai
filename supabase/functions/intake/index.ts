import { serviceKey, databaseHeaders } from "../_shared/credentials.mjs";
import { buildLessonHoldRequest } from "./lesson-booking.mjs";
declare const Deno: { env: { get(name: string): string | undefined }; serve(handler: (request: Request) => Promise<Response>): void };
// ASH-TRA public intake with Turnstile-gated lesson holds.
// Requires a server database credential and TURNSTILE_SECRET_KEY in Edge secrets.
// Public lesson intake is test-only, default-off, and creates an isolated test reservation.
// It requires ASHTRA_STRIPE_TEST_BOOKING_ENABLED=true and both Stripe test secrets.
// Deploy only to Supabase project girhytnjqizlklfpynkk, verify_jwt=false.
// Lesson intake creates a temporary reservation. This function does not charge or send email.
const ORIGINS = new Set(["https://ash-tra.com", "https://www.ash-tra.com"]);
const SOURCES = new Set(["contact", "consultation", "application", "interest", "lesson"]);
const FIELDS = new Set([
  "full-name", "full-legal-name", "preferred-name", "email", "whatsapp",
  "nationality", "current-location", "location", "programme", "current-level",
  "weeks", "preferred-start", "format", "school-documents", "goals",
  "message", "topic", "meeting-language", "source", "accurate-information",
  "no-legal-advice", "privacy-consent", "consent", "consent-marketing",
  "documentation-required", "quote-summary", "teacher-id", "programme-key", "lesson-start",
]);
const LIMIT = 9000;

function reply(status: number, body: object, origin: string | null): Response {
  const headers: Record<string, string> = {
    "Content-Type": "application/json", "Cache-Control": "no-store",
    "Vary": "Origin", "X-Content-Type-Options": "nosniff",
  };
  if (origin && ORIGINS.has(origin)) headers["Access-Control-Allow-Origin"] = origin;
  return new Response(JSON.stringify(body), { status, headers });
}
function cleanFields(input: unknown): Record<string, string> | null {
  if (!input || typeof input !== "object" || Array.isArray(input)) return null;
  const result: Record<string, string> = {};
  for (const [key, val] of Object.entries(input)) {
    if (!FIELDS.has(key) || typeof val !== "string" || val.length > 2000) return null;
    result[key] = val;
  }
  return result;
}

Deno.serve(async (request: Request) => {
  const origin = request.headers.get("Origin");
  if (!origin || !ORIGINS.has(origin)) return reply(403, { error: "Origin not allowed" }, null);
  if (request.method === "OPTIONS") {
    return new Response(null, { status: 204, headers: {
      "Access-Control-Allow-Origin": origin,
      "Access-Control-Allow-Methods": "POST, OPTIONS",
      "Access-Control-Allow-Headers": "Content-Type",
      "Access-Control-Max-Age": "300", "Vary": "Origin",
    }});
  }
  if (request.method !== "POST") return reply(405, { error: "Method not allowed" }, origin);
  if (!(request.headers.get("Content-Type") || "").toLowerCase().startsWith("application/json"))
    return reply(415, { error: "JSON required" }, origin);
  if (Number(request.headers.get("Content-Length") || "0") > LIMIT)
    return reply(413, { error: "Request too large" }, origin);
  const raw = await request.text();
  if (raw.length > LIMIT) return reply(413, { error: "Request too large" }, origin);
  let body: Record<string, unknown>;
  try { body = JSON.parse(raw); } catch { return reply(400, { error: "Invalid JSON" }, origin); }
  if (!body || typeof body !== "object" || Array.isArray(body))
    return reply(400, { error: "Invalid payload" }, origin);
  const source = body.source;
  const values = cleanFields(body.fields);
  if (typeof source !== "string" || !SOURCES.has(source) || !values)
    return reply(400, { error: "Unsupported form" }, origin);
  const name = (values["full-legal-name"] || values["full-name"] || "").trim();
  const email = (values.email || "").trim().toLowerCase();
  if ((source !== "interest" && (name.length < 2 || name.length > 200)) ||
      !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length > 254)
    return reply(400, { error: "Valid name and email required" }, origin);
  // Distinguish actual privacy consent from unrelated checkboxes:
  // consultation "consent" is a no-legal-advice acknowledgment and
  // quotation "consent" confirms only that prices are estimates.
  // Public interest registration uses its own labelled privacy + marketing
  // agreements; all other enquiries must present the explicit privacy field.
  if (source === "interest") {
    if (values.consent !== "Yes")
      return reply(400, { error: "Privacy agreement required" }, origin);
    if (values["consent-marketing"] !== "Yes")
      return reply(400, { error: "Marketing opt-in required" }, origin);
  } else if (values["privacy-consent"] !== "Yes") {
    return reply(400, { error: "Privacy agreement required" }, origin);
  }
  if (source === "application" && values["accurate-information"] !== "Yes")
    return reply(400, { error: "Application confirmation required" }, origin);
  const submissionId = body.submission_id;
  if (typeof submissionId !== "string" ||
      !/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(submissionId))
    return reply(400, { error: "Invalid submission ID" }, origin);
  let lessonRequest: ReturnType<typeof buildLessonHoldRequest> | undefined;
  if (source === "lesson") {
    try {
      lessonRequest = buildLessonHoldRequest({ submissionId, origin, fields: values });
    } catch {
      return reply(400, { error: "Valid teacher and lesson time required" }, origin);
    }
  }
  const token = body.turnstile_token;
  if (typeof token !== "string" || token.length < 10 || token.length > 2048)
    return reply(400, { error: "Verification required" }, origin);
  const turnstileSecret = Deno.env.get("TURNSTILE_SECRET_KEY");
  const key = serviceKey((name: string) => Deno.env.get(name));
  const endpoint = Deno.env.get("SUPABASE_URL");
  if (!turnstileSecret || !key || !endpoint) {
    // Operator logs only. Never include credentials, tokens or applicant data.
    console.warn("Intake unavailable", { missingTurnstile: !turnstileSecret, missingDatabase: !key || !endpoint });
    return reply(503, { error: "Service not configured" }, origin);
  }
  if (source === "lesson" &&
      Deno.env.get("ASHTRA_STRIPE_TEST_BOOKING_ENABLED") !== "true")
    return reply(503, { error: "Lesson test booking is disabled" }, origin);
  if (source === "lesson" &&
      (!(Deno.env.get("ASHTRA_STRIPE_TEST_KEY") || "").startsWith("sk_test_") ||
       !(Deno.env.get("ASHTRA_STRIPE_TEST_SIGNING_SECRET") || "").startsWith("whsec_")))
    return reply(503, { error: "Lesson checkout is not configured" }, origin);
  try {
    const checked = await fetch("https://challenges.cloudflare.com/turnstile/v0/siteverify", {
      method: "POST",
      redirect: "error",
      body: new URLSearchParams({ secret: turnstileSecret, response: token }),
      signal: AbortSignal.timeout(7000),
    });
    if (!checked.ok) return reply(503, { error: "Verification unavailable" }, origin);
    const proof = await checked.json() as { success?: boolean; hostname?: string; action?: string };
    if (proof.success !== true || proof.action !== "student_intake" || proof.hostname !== new URL(origin).hostname)
      return reply(403, { error: "Verification failed" }, origin);
    if (source === "lesson") {
      if (!lessonRequest) return reply(400, { error: "Valid teacher and lesson time required" }, origin);
      const held = await fetch(new URL("/rest/v1/rpc/ashtra_create_lesson_hold", endpoint), {
        method: "POST", redirect: "error",
        headers: {
          ...databaseHeaders(key),
          "Content-Type": "application/json", Prefer: "return=representation",
        },
        body: JSON.stringify(lessonRequest.params),
        signal: AbortSignal.timeout(7000),
      });
      if (!held.ok) {
        if ([400, 409].includes(held.status))
          return reply(409, { error: "The selected lesson is no longer available" }, origin);
        return reply(503, { error: "Unable to reserve lesson" }, origin);
      }
      const rows = await held.json() as Array<{ reservation_id?: string; status?: string; hold_expires_at?: string }>;
      const reservation = Array.isArray(rows) ? rows[0] : undefined;
      if (!reservation?.reservation_id || !reservation.hold_expires_at)
        return reply(503, { error: "Unable to reserve lesson" }, origin);
      if (reservation.status !== "held")
        return reply(409, { error: "The lesson hold has expired" }, origin);
      return reply(202, {
        ok: true, checkout_handle: lessonRequest.checkoutHandle,
        hold_expires_at: reservation.hold_expires_at,
      }, origin);
    }
    // Secret key remains server-side. Never include it in website JavaScript.
    const stored = await fetch(new URL("/rest/v1/ashtra_leads?on_conflict=external_submission_id", endpoint), {
      method: "POST", redirect: "error",
      headers: { ...databaseHeaders(key), Prefer: "resolution=ignore-duplicates,return=minimal" },
      body: JSON.stringify({
        external_submission_id: submissionId, source,
        full_name: name || null, email,
        whatsapp: (values.whatsapp || "").slice(0, 60) || null,
        consent_privacy: true,
        consent_marketing: values["consent-marketing"] === "Yes",
        source_url: origin,
        data: values,
      }),
      signal: AbortSignal.timeout(7000),
    });
    // A 409 from another database constraint is NOT proof of an earlier successful submission.
    if (!stored.ok) return reply(503, { error: "Unable to save request" }, origin);
    return reply(202, { ok: true, message: "Your request has been recorded for staff review." }, origin);
  } catch {
    // No applicant data, provider failures, tokens or secrets are logged.
    return reply(503, { error: "Service temporarily unavailable" }, origin);
  }
});

