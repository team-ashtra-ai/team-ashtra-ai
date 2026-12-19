// Included only in an explicitly prepared HQ build. Never put a secret in this file.
async function submitToSchool(school, data, proof) {
  const programmes = {english:'english_with_ashlyn',portuguese:'ashtra_portuguese'};
  if (!['english','portuguese'].includes(school) || !data.privacy ||
      (data.intent==='application' && !data.accurate) || !proof) throw Error('Incomplete request');
  // Interest in a course does not grant marketing permission.
  const source = ['application','consultation'].includes(data.intent) ? data.intent : 'contact';
  const fields = {
    'full-name':data.name.trim(), email:data.email.trim(), 'privacy-consent':'Yes',
    goals:data.goal.trim(), programme:programmes[school]+'/'+data.service,
    'meeting-language':data.locale, topic:data.intent, 'preferred-start':data.window || '',
    message:data.detail || ''
  };
  if (school==='portuguese') fields['school-documents']=data.documents;
  if (source==='application') fields['accurate-information']='Yes';
  if (fields.goals.length<3 || fields['full-name'].length<2) return 400;
  const response=await fetch('https://girhytnjqizlklfpynkk.supabase.co/functions/v1/intake',{
    method:'POST', credentials:'omit', redirect:'error', headers:{'Content-Type':'application/json'},
    body:JSON.stringify({submission_id:data.id,source,fields,turnstile_token:proof}),
    signal:AbortSignal.timeout(20000)
  });
  if (response.status===202 && (await response.json()).ok===true) return 202;
  if ([400,403,413].includes(response.status)) return response.status;
  throw Error('No receipt');
}
