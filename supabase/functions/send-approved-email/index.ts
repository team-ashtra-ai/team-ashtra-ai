// Operator-only, explicitly approved transactional email sender.
// No auto-send: invoked manually through authorized HQ/n8n with scoped secret.
// Needs ASHTRA_AUTOMATION_TOKEN, ASHTRA_SUPABASE_SECRET_KEY, RESEND_API_KEY.
// Must NEVER be invoked directly from a website browser.
import { canDeliverMessage } from "./policy.mjs";
declare const Deno: { env: { get(name: string): string | undefined }; serve(handler: (req: Request) => Promise<Response>): void };

const PROJECT = "https://girhytnjqizlklfpynkk.supabase.co";
const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
function output(code: number, body: object): Response {
  return new Response(JSON.stringify(body), { status: code,
    headers: { "Content-Type": "application/json", "Cache-Control": "no-store" } });
}
async function equal(a: string, b: string): Promise<boolean> {
  const encode = new TextEncoder();
  const [x, y] = await Promise.all([a, b].map(v => crypto.subtle.digest("SHA-256", encode.encode(v))));
  const xBytes = new Uint8Array(x), yBytes = new Uint8Array(y);
  let mismatch = 0;
  for (let i = 0; i < xBytes.length; i++) mismatch |= xBytes[i] ^ yBytes[i];
  return mismatch === 0;
}

// Generated from ASH-TRA's project002/communications_brand.json, version 002.3.
// Content remains the approved plain-text message; no arbitrary HTML, tracking or new actions.
const BRAND = {
  "version": "002.3",
  "name": "ASH-TRA",
  "site": "https://ash-tra.com",
  "logo": "https://ash-tra.com/assets/brand/ash-tra-logo.png",
  "email": "ashtra.hq@gmail.com",
  "whatsapp": "+55 43 99132-4028",
  "tagline": {
    "en": "Education. Culture. Discovery.",
    "pt-BR": "Educação. Cultura. Descoberta."
  },
  "schools": {
    "parent": {
      "name": {
        "en": "ASH-TRA",
        "pt-BR": "ASH-TRA"
      },
      "night": "#17141C",
      "surface": "#292330",
      "accent": "#C5A574",
      "paper": "#F2EDE4",
      "ink": "#292330",
      "route": "/"
    },
    "english": {
      "name": {
        "en": "ASH-TRA English School",
        "pt-BR": "ASH-TRA Escola de Inglês"
      },
      "night": "#111D19",
      "surface": "#1B3027",
      "accent": "#BE9266",
      "paper": "#EFEEE4",
      "ink": "#1B3027",
      "route": "/english/"
    },
    "portuguese": {
      "name": {
        "en": "ASH-TRA Portuguese School",
        "pt-BR": "ASH-TRA Escola de Português"
      },
      "night": "#101D27",
      "surface": "#193441",
      "accent": "#D4AE68",
      "paper": "#F0E8D8",
      "ink": "#193441",
      "route": "/portuguese/"
    }
  }
} as const;
function escapeHtml(value: string): string {
  return value.replace(/[&<>"']/g, char => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[char] || char));
}
function brandedHtml(subject: string, text: string, metadata: { school?: unknown; locale?: unknown }): string {
  const first = text.split(/\r?\n/, 1)[0].toLowerCase();
  const lang = metadata.locale === "pt-BR" || /escola de|português/.test(first) ? "pt-BR" : "en";
  const school = metadata.school === "english" || metadata.school === "portuguese" || metadata.school === "parent"
    ? metadata.school : /english school|escola de inglês/.test(first) ? "english"
    : /portuguese school|escola de português/.test(first) ? "portuguese" : "parent";
  const b = BRAND.schools[school];
  const paras = text.split(/\r?\n\s*\r?\n/).map(p =>
    '<p style="margin:0 0 16px;overflow-wrap:anywhere">' + escapeHtml(p).replace(/\r?\n/g, "<br>") + "</p>").join("");
  return '<!doctype html><html lang="' + lang + '"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"></head>' +
    '<body style="margin:0;background:' + b.paper + ';color:' + b.ink + ';font:16px/1.6 Arial,sans-serif">' +
    '<table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background:' + b.paper + '"><tr><td align="center">' +
    '<table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:620px;background:#fff;color:' + b.ink + '">' +
    '<tr><td style="padding:24px 28px;background:' + b.night + ';color:' + b.paper + ';border-bottom:4px solid ' + b.accent + '">' +
    '<img src="' + BRAND.site + '/assets/brand/email/' + school + '.png" width="48" height="48" alt="" style="vertical-align:middle;object-fit:contain"> ' +
    '<strong style="font:normal 25px Georgia,serif">' + b.name[lang] + '</strong><p style="margin:12px 0 0;font-size:14px">' + BRAND.tagline[lang] + '</p></td></tr>' +
    '<tr><td style="padding:28px"><h1 style="font:normal 29px/1.2 Georgia,serif;margin:0 0 24px">' + escapeHtml(subject) + '</h1>' + paras + '</td></tr>' +
    '<tr><td style="border-top:1px solid ' + b.accent + ';padding:20px 28px;font:13px/1.6 Arial,sans-serif;color:' + b.ink + '">ASH-TRA · Londrina, Paraná, Brasil<br>' +
    '<a style="color:inherit" href="' + BRAND.site + '">ash-tra.com</a></td></tr></table></td></tr></table></body></html>';
}

Deno.serve(async (request: Request) => {
  if (request.method !== "POST") return output(405, { error: "Method not allowed" });
  const token = Deno.env.get("ASHTRA_AUTOMATION_TOKEN");
  const key = Deno.env.get("ASHTRA_SUPABASE_SECRET_KEY");
  const resend = Deno.env.get("RESEND_API_KEY");
  const sender = Deno.env.get("ASHTRA_RESEND_FROM");
  const replyTo = Deno.env.get("ASHTRA_REPLY_TO") || "ashtra.hq@gmail.com";
  const schoolInbox = Deno.env.get("ASHTRA_NOTIFICATION_TO") || "ashtra.hq@gmail.com";
  if (![replyTo, schoolInbox].every(value => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value)))
    return output(503, { error: "School inbox is not configured correctly" });
  if (!token || token.length < 32 || !key || !resend || !sender)
    return output(503, { error: "Email delivery not configured" });
  const incoming = (request.headers.get("Authorization") || "").replace(/^Bearer /i, "");
  if (!await equal(incoming, token)) return output(401, { error: "Not authorized" });
  if (!request.headers.get("Content-Type")?.startsWith("application/json"))
    return output(415, { error: "JSON required" });
  let payload: { message_id?: unknown };
  try { payload = await request.json(); }
  catch { return output(400, { error: "Invalid JSON" }); }
  const id = payload?.message_id;
  if (typeof id !== "string" || !uuid.test(id)) return output(400, { error: "Invalid message ID" });
  const headers = { "apikey": key, "Content-Type": "application/json" };
  try {
    const url = PROJECT + "/rest/v1/ashtra_messages?id=eq." + encodeURIComponent(id);
    const listed = await fetch(url + "&select=id,recipient,channel,category,template_key,payload,status,approved_by,approved_at", {
      headers, signal: AbortSignal.timeout(8000)
    });
    if (!listed.ok) return output(503, { error: "Queue unavailable" });
    const rows = await listed.json() as Array<{
      id: string; recipient: string; channel: string; category: string;
      template_key: string; payload: { subject?: unknown; text?: unknown; school?: unknown; locale?: unknown; test_only?: unknown };
      status: string; approved_by: string | null; approved_at: string | null;
    }>;
    const msg = rows[0];
    if (!canDeliverMessage(msg))
      return output(409, { error: "Message has not been approved for transactional delivery" });
    const subject = msg.payload?.subject, text = msg.payload?.text;
    if (typeof subject !== "string" || !subject.trim() || subject.length > 250 ||
        typeof text !== "string" || !text.trim() || text.length > 12000 ||
        !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(msg.recipient))
      return output(422, { error: "Invalid approved message contents" });

    // Atomic compare-and-set ensures two workers cannot claim the same approved record.
    const claimed = await fetch(url + "&status=eq.approved&select=id", {
      method: "PATCH", headers: { ...headers, Prefer: "return=representation" },
      body: JSON.stringify({ status: "sending" }), signal: AbortSignal.timeout(8000)
    });
    if (!claimed.ok) return output(503, { error: "Unable to claim message" });
    const claimedRows = await claimed.json() as Array<{ id: string }>;
    if (claimedRows.length !== 1) return output(409, { error: "Message already claimed" });

    // Resend's idempotency key avoids duplicates on replay/retry of this same ID.
    const delivered = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        "Authorization": "Bearer " + resend,
        "Content-Type": "application/json",
        "Idempotency-Key": "ashtra-message-" + id
      },
      body: JSON.stringify({
        from: sender, to: [msg.recipient], reply_to: replyTo,
        ...(msg.recipient.toLowerCase() !== schoolInbox.toLowerCase() ? { bcc: [schoolInbox] } : {}),
        subject, text, html: brandedHtml(subject, text, msg.payload)
      }),
      signal: AbortSignal.timeout(12000)
    });
    if (!delivered.ok) {
      // Leave this in manual-review FAILED state: never auto-retry a possibly accepted send.
      await fetch(url + "&status=eq.sending", {
        method: "PATCH", headers,
        body: JSON.stringify({ status: "failed" }),
        signal: AbortSignal.timeout(8000)
      });
      return output(503, { error: "Email provider did not confirm delivery" });
    }
    const provider = await delivered.json() as { id?: string };
    const recorded = await fetch(url + "&status=eq.sending", {
      method: "PATCH", headers,
      body: JSON.stringify({
        status: "sent", provider_message_id: provider.id || null,
        sent_at: new Date().toISOString()
      }), signal: AbortSignal.timeout(8000)
    });
    if (!recorded.ok) return output(503, { error: "Provider accepted message, ledger update needs review" });
    return output(200, { ok: true, message_id: id, status: "sent" });
  } catch {
    // Never print recipient, secrets, approved message content or provider errors.
    return output(503, { error: "Delivery uncertain; inspect ledger manually before retry" });
  }
});
