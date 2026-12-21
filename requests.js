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

(() => {
  const desk=document.getElementById('request-desk');
  if(!desk)return;
  const english=document.documentElement.dataset.school==='english';
  const locale=document.documentElement.lang;
  const text=(en,br)=>locale==='en'?en:br;
  const by=id=>document.getElementById(id);
  const form=by('study-request'), review=by('review-request'), fields=form.elements;
  const result=by('request-result'), send=by('confirm-request'), edit=by('edit-request');
  const {intent,service,units,goal,full,email,privacy,accurate,day,hour,alternative}=fields;
  const sitekey=desk.dataset.key;
  if (!sitekey) return;
  const params=new URLSearchParams(location.search);
  const choose=(select,v)=>{if([...select.options].some(o=>o.value===v))select.value=v};
  choose(intent,desk.dataset.intent);
  choose(intent,params.get('intent'));
  choose(service,params.get('service'));
  if(/^\d{1,3}$/.test(params.get('units')))units.value=params.get('units');
  if(intent.value==='lesson'){
    day.value=params.get('day')||'';
    hour.value=params.get('hour')||'';
  }
  const zone=Intl.DateTimeFormat().resolvedOptions().timeZone;
  const brTime=new Intl.DateTimeFormat('en-GB',{timeZone:'America/Sao_Paulo',hour:'2-digit',minute:'2-digit',hourCycle:'h23'});
  let proof='',widget,request,signature='',busy=false;
  const dateParts=new Intl.DateTimeFormat('sv-SE',{timeZone:'America/Sao_Paulo',year:'numeric',month:'2-digit',day:'2-digit'});
  const unitLabel=units.parentElement.firstChild;
  const estimate=by('estimate');
  function timing(){
    day.min=dateParts.format(new Date());
    day.setCustomValidity('');
    by('local-time').textContent='';
    if(day.disabled||!day.value||!hour.value)return;
    const chosen=new Date(day.value+'T'+hour.value+':00-03:00');
    const weekday=new Date(day.value+'T12:00Z').getUTCDay();
    if(!Number.isFinite(+chosen)||chosen<=new Date()||weekday===0||weekday===6||brTime.format(chosen)!==hour.value){
      day.setCustomValidity(text('Choose a future weekday in Brasília.','Escolha um dia útil futuro em Brasília.'));
      return;
    }
    by('local-time').textContent=text('Your local time','Seu horário local')+' · '+new Intl.DateTimeFormat(locale,{dateStyle:'medium',timeStyle:'short',timeZone:zone}).format(chosen)+' · '+zone;
  }
  function update(){
    const schedule=['lesson','consultation'].includes(intent.value);
    by('preferences').hidden=by('preferences').disabled=!schedule;
    day.disabled=hour.disabled=!schedule;
    day.required=schedule&&(intent.value==='lesson'||!!hour.value);
    hour.required=schedule&&(intent.value==='lesson'||!!day.value);
    const quote=intent.value==='quote';
    units.parentElement.hidden=units.disabled=!quote;
    units.required=false;
    const intensive=!english && service.value==='study';
    unitLabel.textContent=intensive?text('Number of weeks','Número de semanas'):text('Teaching hours','Horas de aula');
    units.min=intensive?'12':'1';
    units.max=intensive?'50':'750';
    estimate.textContent='';
    if(quote && intensive)estimate.textContent=text('We’ll confirm the intensive timetable and the full fee with you.','Vamos confirmar a carga horária do intensivo e o valor total com você.');
    else if(quote&&units.value&&units.validity.valid){
      const amount=Number(form.dataset.tuitionRate)*units.valueAsNumber;
      if(amount>0)estimate.textContent=text('Estimated tuition · ','Estimativa das aulas · ')+'US$'+amount.toLocaleString(locale);
    }
    accurate.parentElement.hidden=accurate.disabled=intent.value!=='application';
    accurate.required=!accurate.disabled;
    full.setCustomValidity(full.value&&full.value.trim().length<2?text('Enter your name.','Informe seu nome.'):'');
    goal.setCustomValidity(goal.value&&goal.value.trim().length<3?text('Please add details.','Acrescente detalhes.'):'');
    timing();
  }
  let weekly=service.value==='study';
  service.addEventListener('change',()=>{
    if(weekly!==(service.value==='study'))units.value='';
    weekly=service.value==='study';
  });
  form.addEventListener('input',update);
  form.addEventListener('change',update);
  update();
  const selected=s=>s.selectedOptions[0].textContent;
  const school=english?text('English School','Escola de inglês'):text('Portuguese School','Escola de português');
  
  const failure=text('No receipt. Your details are still here. Retry verification or contact us by email.','Sem confirmação. Seus dados continuam aqui. Tente verificar novamente ou fale conosco por e-mail.');
  const retry=by('retry-verification');
  const cannotVerify=text('Verification is unavailable. Retry or email ashtra.hq@gmail.com. Your details are still here.','A verificação está indisponível. Tente de novo ou escreva para ashtra.hq@gmail.com. Seus dados continuam aqui.');
  function verified(value){
    retry.hidden=!!value||busy;
    proof=value;
    send.disabled=busy||!proof;
    if(!busy&&value)result.textContent='';
  }
  function resetProof(){
    verified('');
    if(widget!==undefined)window.turnstile.reset(widget);
  }
  function unavailable(){
    if(busy)return;
    verified('');
    if(!review.hidden)edit.click();
    result.textContent=cannotVerify;
  }
  function loadVerification(){
    const script=document.createElement('script');
    script.src='https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit';
    script.onload=()=>{try{widget=window.turnstile.render('#verification',{
      sitekey,action:'student_intake',size:by('verification').clientWidth<300?'compact':'flexible',language:locale,callback:verified,
      'expired-callback':()=>{
        verified('');
        if(!busy&&!review.hidden)edit.click();
        result.textContent=text('Please verify again before sending.','Faça a verificação novamente antes de enviar.');
      },'error-callback':unavailable,'timeout-callback':unavailable
    })}catch{unavailable()}};
    script.onerror=()=>{script.remove();unavailable()};
    document.head.append(script);
  }
  retry.onclick=()=>{
    if(busy)return;
    result.textContent=text('Verifying…','Verificando…');
    retry.hidden=true;
    if(widget!==undefined && window.turnstile)window.turnstile.reset(widget);
    else loadVerification();
  };
  form.addEventListener('submit',event=>{
    event.preventDefault();
    update();
    if(busy||!form.reportValidity())return;
    if(!proof){unavailable();retry.focus();return}
    const windowText=day.disabled||!day.value?'':day.value+' '+hour.value+' America/Sao_Paulo';
    const detail=units.disabled||!units.value?(!day.disabled?alternative.value.trim():''):units.value+(service.value==='study'?text(' weeks',' semanas'):text(' teaching hours',' horas de aula'));
    const docs=fields.documents;
    const data={name:full.value.trim(),email:email.value.trim(),locale,goal:(service.value==='help' && service.selectedIndex>0 && !goal.value.trim().startsWith(selected(service)+' —') ? selected(service)+' · ' : '') + goal.value.trim(),service:service.value,intent:intent.value,privacy:privacy.checked,
      accurate:accurate.required&&accurate.checked,window:windowText,detail,documents:docs?.value};
    if(data.goal.length>500){result.textContent=text('Please shorten your message by a few words.','Reduza um pouco a sua mensagem.');return;}
    const snapshot=JSON.stringify(data);
    if(snapshot!==signature){signature=snapshot;request={...data,id:crypto.randomUUID()}}
    review.querySelector('.draft').textContent=[
      'ASH-TRA '+school,selected(intent)+' · '+selected(service),data.name,data.email,
      docs?text('School records','Documentos escolares')+' · '+selected(docs):'',
      windowText,detail,data.goal,privacy.parentElement.querySelector('span').firstChild.textContent,
      data.accurate?accurate.parentElement.textContent:''
    ].filter(Boolean).join('\n');
    result.textContent='';
    send.textContent=text('Send my request','Enviar solicitação');
    send.disabled=!proof;
    form.hidden=true;review.hidden=false;review.querySelector('h3').focus();
  });
  edit.onclick=()=>{
    if(busy)return;
    review.hidden=true;form.hidden=false;by('manual-send').hidden=true;
    result.textContent='';intent.focus();
  };
  send.onclick=async()=>{
    if(busy||!request)return;
    if(!proof)return;
    busy=send.disabled=edit.disabled=true;
    result.textContent=text('Submitting…','Enviando…');
    try{
      const code=await submitToSchool(english?'english':'portuguese',request,proof);
      if(code!==202)throw Error();
      review.hidden=true;
      result.tabIndex=-1;result.focus();
      result.textContent=text('Received for staff review. This does not confirm a booking or admission. Reference ','Recebida para análise. Isto não confirma agendamento nem admissão. Referência ')+request.id;
      form.reset();request=null;
    }catch{
      busy=edit.disabled=false;edit.click();resetProof();result.textContent=failure;
    }
  };
  desk.hidden=false;
  loadVerification();
})();
