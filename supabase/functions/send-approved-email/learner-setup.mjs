// Single-purpose, server-to-server delivery. There is no recipient in the
// request. A short-lived operator ticket claims one pending signup, once.
// Neither the ticket nor the Auth code is returned to the calling operator.
import { databaseHeaders } from '../_shared/credentials.mjs';
import { brandedHtml } from './template.mjs';

const uuid=/^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i;

export async function sendLearnerSetup(request, { project, key, resend, sender, replyTo }) {
  const ticket=/^Bearer setup_([0-9a-f]{64})$/.exec(request.headers.get('Authorization')||'')?.[1];
  if (!ticket || request.headers.has('Origin') || request.body !== null && (await request.body.getReader().read()).value?.length)
    return 401;
  const headers=databaseHeaders(key);
  const sum=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(ticket));
  const digest=Array.from(new Uint8Array(sum),b=>b.toString(16).padStart(2,'0')).join('');
  const call=(url,options)=>fetch(url,{...options,redirect:'error',signal:AbortSignal.timeout(10000)});
  const claim=await call(project+'/rest/v1/rpc/ashtra_claim_learner_setup',{
    method:'POST',headers,body:JSON.stringify({p_digest:digest}),
  });
  if (!claim.ok) return 503;
  const job=await claim.json();
  if (!job) return 401;
  if (!uuid.test(job.id)||!uuid.test(job.account)||!['en','pt-BR'].includes(job.locale)||
      !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(job.recipient)) return 409;
  const close=async data=>{
    const response=await call(project+'/rest/v1/ashtra_messages?id=eq.'+job.id+
        '&status=eq.sending&provider_message_id=is.null&select=id',{
      method:'PATCH',headers:{...headers,Prefer:'return=representation'},body:JSON.stringify(data),
    });
    const rows=response.ok?await response.json():[];
    return rows.length===1 && rows[0].id===job.id;
  };
  const fail=async()=>{await close({status:'failed'});return 503;};
  // Signup (not recovery) refuses a confirmed account. No password is
  // supplied, so a removed identity cannot silently be created here.
  const generated=await call(project+'/auth/v1/admin/generate_link',{
    method:'POST',headers,body:JSON.stringify({type:'signup',email:job.recipient,redirect_to:'https://ash-tra.com/campus/'}),
  });
  if (!generated.ok) return fail();
  const result=await generated.json();
  if (result.id!==job.account || result.email!==job.recipient || result.email_confirmed_at ||
      result.verification_type!=='signup' || typeof result.email_otp!=='string' || !/^[0-9]{6,10}$/.test(result.email_otp))
    return fail();
  const pt=job.locale==='pt-BR';
  const subject=pt?'Seu código de confirmação do Campus ASH-TRA':'Your ASH-TRA Campus verification code';
  const text=[
    pt?'Confirme seu e-mail no Campus com este código de uso único.':'Use this one-time code to verify your Campus email.',
    result.email_otp,
    pt?'Digite o código no Campus com o endereço que recebeu esta mensagem.':'Enter it in Campus with the email address that received this message.',
    'https://ash-tra.com/campus/?setup=code'+(pt?'&lang=pt':''),
    pt?'Não compartilhe este código. Se não solicitou o cadastro, ignore esta mensagem.':
      'Keep this code private. If you did not request an account, ignore this message.',
  ].join('\n\n');
  // An ambiguous provider response remains in sending for manual review.
  const receipt=await call('https://api.resend.com/emails',{
    method:'POST',headers:{Authorization:'Bearer '+resend,'Content-Type':'application/json',
      'Idempotency-Key':'ashtra-message-'+job.id},
    body:JSON.stringify({from:sender,to:[job.recipient],reply_to:replyTo,subject,text,
      html:brandedHtml(subject,text,{locale:job.locale,school:'parent'})}),
  });
  if (!receipt.ok) return fail();
  const provider=await receipt.json();
  if (!uuid.test(provider?.id)) return 503;
  return await close({status:'sent',provider_message_id:provider.id,sent_at:new Date().toISOString()})?200:503;
}
