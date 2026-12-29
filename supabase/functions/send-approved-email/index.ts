// Transactional mail only. HQ and the operator may select approved messages.
// Scheduled delivery redeems a single-use grant for one server-selected record.
import { sendLearnerSetup } from "./learner-setup.mjs";
import { canDeliverMessage, meetForNotice } from "./policy.mjs";
import { serviceKey, databaseHeaders } from "../_shared/credentials.mjs";
import { catalogue, families } from "./catalogue.mjs";
import { forDelivery, sample, calendarAttachment } from "./template.mjs";
declare const Deno: { env: { get(name: string): string | undefined }; serve(handler: (req: Request) => Promise<Response>): void };

const PROJECT = "https://girhytnjqizlklfpynkk.supabase.co";
const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const allowedOrigins = new Set(["https://ash-tra.com", "https://www.ash-tra.com"]);
function output(code: number, body: object, origin: string | null = null): Response {
  const headers: Record<string, string> = {
    "Content-Type": "application/json", "Cache-Control": "no-store",
    "Access-Control-Allow-Headers": "authorization, apikey, content-type",
    "Access-Control-Allow-Methods": "POST, OPTIONS", "Vary": "Origin",
  };
  if (origin && allowedOrigins.has(origin)) headers["Access-Control-Allow-Origin"] = origin;
  return new Response(JSON.stringify(body), { status: code,
    headers });
}
async function equal(a: string, b: string): Promise<boolean> {
  const encode = new TextEncoder();
  const [x, y] = await Promise.all([a, b].map(v => crypto.subtle.digest("SHA-256", encode.encode(v))));
  const xBytes = new Uint8Array(x), yBytes = new Uint8Array(y);
  let mismatch = 0;
  for (let i = 0; i < xBytes.length; i++) mismatch |= xBytes[i] ^ yBytes[i];
  return mismatch === 0;
}

Deno.serve(async (request: Request) => {
  const origin = request.headers.get("Origin");
  if (request.method === "OPTIONS") {
    if (!origin || !allowedOrigins.has(origin)) return output(403, { error: "Origin not allowed" });
    return new Response(null, { status: 204, headers: {
      "Access-Control-Allow-Origin": origin,
      "Access-Control-Allow-Headers": "authorization, apikey, content-type",
      "Access-Control-Allow-Methods": "POST, OPTIONS", "Vary": "Origin",
    } });
  }
  if (origin && !allowedOrigins.has(origin)) return output(403, { error: "Origin not allowed" });
  if (request.method !== "POST") return output(405, { error: "Method not allowed" }, origin);
  const token = Deno.env.get("ASHTRA_AUTOMATION_TOKEN");
  const key = serviceKey((name: string) => Deno.env.get(name));
  const resend = Deno.env.get("RESEND_API_KEY");
  const sender = Deno.env.get("ASHTRA_RESEND_FROM");
  const replyTo = Deno.env.get("ASHTRA_REPLY_TO") || "ashtra.hq@gmail.com";
  if (![replyTo].every(value => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value)))
    return output(503, { error: "School inbox is not configured correctly" }, origin);
  if (!key || !resend || !sender) {
    console.warn("Sender unavailable", { missingAutomation: !token || token.length < 32,
      missingDatabase: !key, missingResend: !resend, missingSender: !sender });
    return output(503, { error: "Email delivery not configured" }, origin);
  }
  // A database operator can trigger one approved learner setup delivery.
  // This route cannot select recipients or invoke the general sender.
  if (new URL(request.url).pathname.endsWith("/learner-setup")) {
    try {
      const status = await sendLearnerSetup(request, { project: PROJECT, key, resend, sender, replyTo });
      return output(status, { ok: status === 200 });
    } catch { return output(503, { ok: false }); }
  }
  const incoming = (request.headers.get("Authorization") || "").replace(/^Bearer /i, "");
  const scheduled = new URL(request.url).pathname.endsWith("/scheduled");
  // The observation grant can read the delivery state of one accepted
  // message. It is never exchangeable for the normal scheduler grant.
  const observing = new URL(request.url).pathname.endsWith("/observe");
  let scheduledId: string | null = null;
  if (scheduled || observing) {
    if (origin || !(observing ? /^observe_[a-f0-9]{64}$/ : /^notice_[a-f0-9]{64}$/).test(incoming))
      return output(401, { ok: false });
    try {
      const hash = await crypto.subtle.digest("SHA-256",new TextEncoder().encode(incoming.slice(observing?8:7)));
      const receipt = await fetch(PROJECT + "/rest/v1/rpc/" + (observing?"ashtra_redeem_mail_check":"ashtra_redeem_notice"), {
        method: "POST", headers: databaseHeaders(key), redirect: "error",
        body: JSON.stringify({p_digest:Array.from(new Uint8Array(hash),b=>b.toString(16).padStart(2,"0")).join("")}),
        signal: AbortSignal.timeout(8000),
      });
      if (!receipt.ok) return output(503, { ok: false });
      const approved = await receipt.json();
      if (typeof approved !== "string" || !uuid.test(approved)) return output(401, { ok: false });
      scheduledId = approved;
    } catch { return output(503, { ok: false }); }
  }
  let authorized = Boolean(scheduledId || (token && token.length >= 32 && await equal(incoming, token)));
  let adminHeaders: Record<string,string> | null = null;
  if (!authorized && incoming) {
    const publicKey = (() => {
      try { return JSON.parse(Deno.env.get("SUPABASE_PUBLISHABLE_KEYS") || "{}").default || Deno.env.get("SUPABASE_ANON_KEY") || ""; }
      catch { return Deno.env.get("SUPABASE_ANON_KEY") || ""; }
    })();
    if (publicKey) {
      try {
        const identity = await fetch(PROJECT + "/auth/v1/user", {
          headers: { apikey: publicKey, Authorization: "Bearer " + incoming },
          signal: AbortSignal.timeout(8000),
        });
        if (identity.ok) {
          const user = await identity.json() as { id?: string; email_confirmed_at?: string };
          if (user.id && user.email_confirmed_at) {
            const admin = await fetch(PROJECT + "/rest/v1/rpc/ashtra_school_is_admin", {
              method: "POST", headers: { apikey: publicKey, Authorization: "Bearer " + incoming, "Content-Type": "application/json" },
              body: "{}", signal: AbortSignal.timeout(8000),
            });
            authorized = admin.ok && await admin.json() === true;
            if(authorized)adminHeaders={apikey:publicKey,Authorization:'Bearer '+incoming,'Content-Type':'application/json'};
          }
        }
      } catch { authorized = false; }
    }
  }
  if (!authorized) return output(401, { error: "Not authorized" }, origin);
  if (!request.headers.get("Content-Type")?.startsWith("application/json"))
    return output(415, { error: "JSON required" }, origin);
  let payload: { message_id?: unknown; action?: unknown; template?: string; school?: string; locale?: string; confirm?: boolean };
  try { payload = scheduledId ? { message_id: scheduledId, action: observing?"delivery":"send" } : await request.json(); }
  catch { return output(400, { error: "Invalid JSON" }, origin); }
  if (!payload || typeof payload !== "object") return output(400,{ok:false},origin);
  if (typeof payload.action==="string" && ["catalogue","preview","proof"].includes(payload.action)) {
    // Neither service tokens nor the scheduler can access the proof sender.
    if (!adminHeaders || !origin) return output(403,{ok:false},origin);
    try {
      const {action,locale,school,template}=payload;
      if(action!=="catalogue" && (typeof template!=="string" || !catalogue.has(template) ||
         typeof locale!=="string" || typeof school!=="string" || !["en","pt-BR"].includes(locale) || !["parent","english","portuguese"].includes(school)))
        return output(400,{ok:false},origin);
      if(action==="preview")return output(200,sample(template!,locale!,school!),origin);
      if(action==="proof" && (payload.confirm!==true ||
         Object.keys(payload).some(k=>!["action","locale","school","template","confirm"].includes(k))))
        return output(400,{ok:false},origin);
      const centre=await fetch(PROJECT+"/rest/v1/rpc/ashtra_email_centre",{
        method:"POST",headers:adminHeaders,redirect:"error",signal:AbortSignal.timeout(6000),
        body:JSON.stringify({p_proof:action==="proof"}),
      });
      if(!centre.ok)return output(503,{ok:false},origin);
      const info=await centre.json();
      if(action==="catalogue")return output(200,{...info,families,
        templates:Array.from(catalogue.values(),({id,family,rule,subject})=>({id,family,rule,subject}))},origin);
      if(!info?.recipient)return output(429,{ok:false},origin);
      const example=sample(template!,locale!,school!);
      const notice=locale==="pt-BR"?"PRÉVIA · Dados fictícios. Nenhuma ação necessária.":"PREVIEW · Sample data. No action needed.";
      const proof=await fetch("https://api.resend.com/emails",{
        method:"POST",redirect:"error",headers:{Authorization:"Bearer "+resend,"Content-Type":"application/json",
          "Idempotency-Key":"proof-"+crypto.randomUUID()},
        body:JSON.stringify({from:sender,to:[info.recipient],reply_to:replyTo,
          subject:(locale==="pt-BR"?"[PRÉVIA] ":"[PREVIEW] ")+example.subject,
          text:notice+"\n\n"+example.text.replace(/https:\/\/ash-tra\.com\/\S*#\S+/g,"[demo]"),
          html:example.html.replace(/href="[^"]*#[^"]*"/g,'aria-disabled="true"')
            .replace(/<body[^>]*>/,tag=>tag+"<p align=\"center\"><strong>"+notice+"</strong></p>")}),
        signal:AbortSignal.timeout(8000),
      });
      if(!proof.ok || !uuid.test((await proof.json())?.id||""))return output(503,{ok:false},origin);
      return output(200,{accepted:true},origin);
    } catch {return output(503,{ok:false},origin);}
  }
  const id = payload?.message_id;
  if (typeof id !== "string" || !uuid.test(id)) return output(400, { error: "Invalid message ID" }, origin);
  if (payload.action !== undefined && payload.action !== "send" && payload.action !== "delivery")
    return output(400, { error: "Invalid action" }, origin);
  const headers = databaseHeaders(key);
  try {
    const url = PROJECT + "/rest/v1/ashtra_messages?id=eq." + encodeURIComponent(id);
    const listed = await fetch(url + "&select=id,recipient,channel,category,template_key,payload,status,approved_by,approved_at,provider_message_id", {
      headers, signal: AbortSignal.timeout(8000)
    });
    if (!listed.ok) return output(503, { error: "Queue unavailable" }, origin);
    const rows = await listed.json() as Array<{
      id: string; recipient: string; channel: string; category: string;
      template_key: string; payload: { subject?: unknown; text?: unknown; school?: unknown; locale?: unknown; test_only?: unknown };
      status: string; provider_message_id?: string; approved_by: string | null; approved_at: string | null;
    }>;
    const msg = rows[0];
    // Operator readback never re-enters the send path. A provider ID proves
    // acceptance only. Return the last recorded event without exposing mail.
    if (payload.action === "delivery") {
      const providerId = msg?.provider_message_id;
      if (msg?.id!==id || msg?.status !== "sent" || msg.payload?.test_only===true || !providerId || !uuid.test(providerId))
        return output(409, { error: "No accepted delivery to check" }, origin);
      const receipt = await fetch("https://api.resend.com/emails/" + providerId, {
        headers: { Authorization: "Bearer " + resend }, redirect: "error", signal: AbortSignal.timeout(8000)
      });
      if (!receipt.ok) return output(503, { error: "Delivery check unavailable" }, origin);
      const event = await receipt.json() as { id?: string; last_event?: string };
      if (event.id !== providerId || !/^[a-z_]{2,32}$/.test(event.last_event || ""))
        return output(503, { error: "Provider event unavailable" }, origin);
      const saved = await fetch(PROJECT+'/rest/v1/rpc/ashtra_email_observed',{
        method:'POST',headers,redirect:'error',signal:AbortSignal.timeout(4500),
        body:JSON.stringify({p_id:id,p_provider:providerId,p_event:event.last_event}),
      });
      if (!saved.ok || await saved.json() !== true) return output(503,{error:'Could not record observation'},origin);
      return output(200, { ok: true, message_id: id, event: event.last_event }, origin);
    }
    if (msg?.id !== id || msg?.provider_message_id || !canDeliverMessage(msg) ||
        (scheduled && !["campus_welcome", "lesson_confirmation", "package_payment", "package_refund", "package_renewal", "package_expiry"].includes(msg.template_key)))
      return output(409, { error: "Message has not been approved for transactional delivery" }, origin);
    const subject = msg.payload?.subject;
    let text = msg.payload?.text;
    if (typeof subject !== "string" || !subject.trim() || subject.length > 250 ||
        typeof text !== "string" || !text.trim() || text.length > 12000 ||
        !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(msg.recipient))
      return output(422, { error: "Invalid approved message contents" }, origin);

    if (/\r|\n/.test(subject)) return output(422, { error: "Invalid subject" }, origin);
    const meet = await meetForNotice(msg, async (input: object) => {
      const event = await fetch(PROJECT + "/functions/v1/google-calendar?action=verify-event", {
        method: "POST", redirect: "error", headers: { ...headers, Authorization: "Bearer " + key },
        body: JSON.stringify(input), signal: AbortSignal.timeout(6000),
      });
      return event.ok ? event.json() : null;
    });
    const rendered=forDelivery(msg.template_key,msg.payload,meet.trim().split('\n').at(-1));
    const attachment = msg.template_key === "lesson_confirmation"
      ? calendarAttachment(msg.payload,Date.parse(msg.approved_at!)) : null;
    // Atomic compare-and-set ensures two workers cannot claim the same approved record.
    const claimed = await fetch(url + "&status=eq.approved&provider_message_id=is.null&select=id", {
      method: "PATCH", headers: { ...headers, Prefer: "return=representation" },
      body: JSON.stringify({ status: "sending" }), signal: AbortSignal.timeout(8000)
    });
    if (!claimed.ok) return output(503, { error: "Unable to claim message" }, origin);
    const claimedRows = await claimed.json() as Array<{ id: string }>;
    if (claimedRows.length !== 1) return output(409, { error: "Message already claimed" }, origin);

    // Resend's idempotency key avoids duplicates on replay/retry of this same ID.
    const delivered = await fetch("https://api.resend.com/emails", {
      method: "POST", redirect: "error",
      headers: {
        "Authorization": "Bearer " + resend,
        "Content-Type": "application/json",
        "Idempotency-Key": "ashtra-message-" + id
      },
      body: JSON.stringify({
        from: sender, to: [msg.recipient], reply_to: replyTo,
        ...(attachment ? { attachments: [attachment] } : {}),
        subject:rendered.subject,text:rendered.text,html:rendered.html
      }),
      signal: AbortSignal.timeout(12000)
    });
    if (!delivered.ok) {
      // Retry a scheduled rate-limit rejection with the same payload and
      // idempotency key. Uncertain outcomes need provider reconciliation.
      await fetch(url + "&status=eq.sending", {
        method: "PATCH", headers,
        body: JSON.stringify({ status: scheduled && delivered.status === 429 ? "approved" : "failed" }),
        signal: AbortSignal.timeout(8000)
      });
      return output(503, { error: "Email provider did not confirm delivery" }, origin);
    }
    const provider = await delivered.json() as { id?: string };
    if (!provider.id || !uuid.test(provider.id))
      return output(503, { error: "Delivery uncertain. Review the provider before retrying." }, origin);
    const recorded = await fetch(url + "&status=eq.sending&select=id", {
      method: "PATCH", headers: { ...headers, Prefer: "return=representation" },
      body: JSON.stringify({
        status: "sent", provider_message_id: provider.id,
        sent_at: new Date().toISOString()
      }), signal: AbortSignal.timeout(8000)
    });
    const written = recorded.ok ? await recorded.json() as Array<{id: string}> : [];
    if (written.length !== 1 || written[0]?.id !== id)
      return output(503, { error: "Provider accepted message, ledger update needs review" }, origin);
    return output(200, { ok: true, message_id: id, status: "sent" }, origin);
  } catch {
    // Never print recipient, secrets, approved message content or provider errors.
    return output(503, { error: "Delivery uncertain; inspect ledger manually before retry" }, origin);
  }
});
