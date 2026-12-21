'use strict';
const api='https://girhytnjqizlklfpynkk.supabase.co';
const key='sb_publishable_O7ivqw2NZAkH_tfFu-cq5g_g9cgFGB9';
const el=id=>document.getElementById(id);
let pt=new URLSearchParams(location.search).get('lang')==='pt',token='',caseId='',record,roster,tab='',timer,epoch=0;
const t=(a,b)=>pt?b:a;
const say=message=>el('notice').textContent=message;
const dt=value=>new Date(value).toLocaleString(pt?'pt-BR':'en-IE',{dateStyle:'medium',timeStyle:'short',timeZone:'America/Sao_Paulo'});
const esc=x=>String(x??'').replace(/[&<>"']/g,c=>'&#'+c.charCodeAt(0)+';');
const entry=document.documentElement.dataset.entry;
const entryText=entry && {title:el('title').textContent,intro:el('intro').textContent};
const requestedView=entry||new URLSearchParams(location.search).get('view');
const initialPane=()=>['tasks','records','schedule','help'].includes(requestedView)?requestedView:
  ['profile','settings'].includes(requestedView)?'help':'schedule';
function translate(){
 document.documentElement.lang=pt?'pt-BR':'en';
 const copy={label:['Students and staff','Alunos e equipe'],title:['Welcome back','Boas-vindas'],intro:['Use the account provided by the school.','Use a conta fornecida pela escola.'],pass:['Password','Senha'],enter:['Sign in','Entrar'],logout:['Sign out','Sair'],lost:['Need help signing in?','Precisa de ajuda para entrar?'],assist:['Contact the school for an identity check and account recovery. Never email your password.','Fale com a escola para verificar sua identidade e recuperar o acesso. Nunca envie sua senha por e-mail.']};
 for(const [id,pair] of Object.entries(copy))el(id).textContent=t(...pair);
 const language=el('language');language.setAttribute('aria-label',t('Switch to Portuguese','Mudar para inglês'));language.title=language.getAttribute('aria-label');language.innerHTML=pt?`<svg viewBox="0 0 24 16" aria-hidden="true" focusable="false"><path fill="#fff" d="M0 0h24v16H0z"/><path fill="#169b62" d="M0 0h8v16H0z"/><path fill="#ff883e" d="M16 0h8v16h-8z"/></svg>`:`<svg viewBox="0 0 24 16" aria-hidden="true" focusable="false"><path fill="#009b3a" d="M0 0h24v16H0z"/><path fill="#ffdf00" d="m12 1 10 7-10 7L2 8z"/><circle cx="12" cy="8" r="4.2" fill="#002776"/></svg>`;
 const notices=new Map([
  ['register',t('Accounts are issued after the school verifies your identity. Contact the school to request access.','O acesso é criado após a escola verificar sua identidade. Solicite uma conta à equipe.')],
  ['reset',t('Ask the school for an identity check and account recovery. Do not send a password or code.','Solicite à escola a verificação de identidade e a recuperação da conta. Não envie senha nem código.')],
  ['verify',t('This page cannot verify an email token. Contact the school to confirm account access.','Esta página não valida códigos de e-mail. Confirme o acesso com a escola.')],
  ['subscription',t('No subscription has been confirmed. There is no active newsletter sign-up.','Nenhuma assinatura foi confirmada. O cadastro de novidades não está ativo.')],
  ['unsubscribe',t('No preference was changed. Contact the school to review any communications.','Nenhuma preferência foi alterada. Consulte a escola sobre as comunicações.')],
  ['records',t('Sign in to check your records. This link does not confirm a payment or issue a document.','Entre para conferir os registros. Este link não confirma pagamentos nem emite documentos.')],
  ['tasks',t('Sign in to view assignments and feedback.','Entre para consultar tarefas e comentários.')],
  ['schedule',t('Sign in to check the actual dates in your schedule.','Entre para consultar as datas da sua agenda.')],
  ['help',t('Sign in to check replies or ask about the status of a request.','Entre para conferir respostas ou consultar uma solicitação.')],
  ['settings',t('Sign in to request account changes through private support.','Entre para solicitar alterações da conta pelo suporte privado.')],
  ['profile',t('Sign in to check your name and request a correction.','Entre para conferir seu nome e solicitar uma correção.')]
 ]);
 if(notices.has(requestedView))el('intro').textContent=notices.get(requestedView);
 if(entryText&&!pt){el('title').textContent=entryText.title;el('intro').textContent=entryText.intro}
 if(['register','reset','verify','subscription','unsubscribe'].includes(requestedView))el('lost').parentElement.open=true;
 const home=document.querySelector('header .at-logo, header .campus-home');
 if(home)home.href=pt?'/pt-br/':'/';
 document.dispatchEvent(new Event('campus-language'));
}
function clear(){
 epoch++;clearTimeout(timer);token=caseId=tab='';record=roster=null;
 for(const id of ['people','tabs','view'])el(id).replaceChildren();
 el('desk').hidden=el('logout').hidden=true;const mast=el('campus-identity');if(mast)mast.remove();el('gate').hidden=false;
 document.body.className='';el('login').reset();say('');
}
async function post(path,body,bearer=token){
 const active=epoch;
 const res=await fetch(api+path,{method:'POST',credentials:'omit',cache:'no-store',redirect:'error',signal:AbortSignal.timeout(18000),
 headers:{apikey:key,'Content-Type':'application/json',...(bearer?{Authorization:'Bearer '+bearer}:{})},body:JSON.stringify(body)});
 if(active!==epoch)throw Error('expired');
 if(!res.ok){if([401,403].includes(res.status)&&token)clear();throw Error('failed')}
 const result=res.status===204?null:await res.json();
 if(active!==epoch)throw Error('expired');
 return result;
}
const rpc=(action,lead,input={},request=null)=>post('/rest/v1/rpc/ashtra_campus',{p_action:action,p_lead:lead,p_input:input,p_request:request});
function failure(){say(token?t('Could not save or load this record. Check the details and refresh before retrying.','Não foi possível salvar ou carregar. Confira os dados e atualize antes de tentar novamente.'):t('Check your login or ask the school to confirm access.','Confira seus dados ou peça à escola que verifique seu acesso.'))}
async function openCase(id){
 caseId=id;record=null;el('campus-identity')?.remove();el('tabs').replaceChildren();el('view').replaceChildren();
 if(!id){say(t('No assigned cases.','Nenhum caso atribuído.'));return}
 const data=await rpc('read',id);
 if(id!==caseId)return;
 record=data;tab=record.staff?'case':initialPane();say('');render();
}
function people(){
 const select=document.createElement('select'),label=document.createElement('label');
 label.textContent=roster.role==='staff'?t('Assigned cases','Casos atribuídos'):t('Student','Aluno');
 for(const item of roster.people)select.add(new Option(item.name,item.id));
 select.value=caseId;select.disabled=roster.people.length<2;
 select.onchange=()=>openCase(select.value).catch(failure);
 label.append(select);el('people').replaceChildren(label);
}
async function refresh(){
 const id=caseId;
 roster=await rpc('list',null);
 caseId=roster.people.find(x=>x.id===id)?.id||roster.people[0]?.id||'';
 people();await openCase(caseId);
}
el('login').onsubmit=async e=>{
 e.preventDefault();el('enter').disabled=true;say(t('Signing in…','Entrando…'));
 try{
 const session=await post('/auth/v1/token?grant_type=password',{email:el('email').value.trim(),password:el('password').value});
 token=session.access_token;el('login').reset();
 timer=setTimeout(()=>{clear();failure()},Math.min(1800,session.expires_in||1800)*1000);
 await refresh();el('gate').hidden=true;el('logout').hidden=el('desk').hidden=false;
 }catch{clear();failure()}finally{el('enter').disabled=false}
};
el('logout').onclick=()=>{const saved=token;clear();post('/auth/v1/logout?scope=local',{},saved).catch(()=>{})};
window.addEventListener('pagehide',clear);
el('language').onclick=()=>{pt=!pt;
 const url=new URL(location.href);
 if(pt)url.searchParams.set('lang','pt');else url.searchParams.delete('lang');
 history.replaceState(null,'',url);translate();if(record){people();render()}};
const field=(key,label,type='text',attrs='')=>'<label>'+label+(type==='textarea'?'<textarea maxlength="3000" name="'+key+'" required></textarea>':'<input required name="'+key+'" type="'+type+'" '+attrs+'>')+'</label>';
const choice=(key,label,pairs)=>'<label>'+label+'<select name="'+key+'">'+pairs.map(([value,text])=>'<option value="'+value+'">'+text+'</option>').join('')+'</select></label>';
const form=(action,id,content,label)=>'<form data-action="'+action+'" data-id="'+esc(id)+'">'+content+'<button type="submit">'+label+'</button></form>';
const text=label=>field('text',label,'textarea');
const detail=(name,body)=>'<details><summary>'+name+'</summary>'+body+'</details>';
const title=str=>'<h2>'+str+'</h2>';
const status=s=>esc(pt?({active:'Ativo',completed:'Concluído',cancelled:'Cancelado',planned:'Agendado',pending:'Pendente',admitted:'Admitido',declined:'Recusado',withdrawn:'Retirado',draft:'Rascunho',lesson:'Aula',consultation:'Consulta',new:'Novo',reviewing:'Em análise',enrolled:'Matriculado',issued:'Emitido'}[s]||s):s);
const options=()=>({case:t('Admissions','Admissões'),schedule:t('Schedule','Agenda'),tasks:t('Coursework','Atividades'),records:t('Records','Registros'),help:t('Support','Suporte')});
function admissions(){
 const c=record.contact;
 let html='<p>'+[c.email,c.topic,c.goal,c.preference].filter(Boolean).map(esc).join('<br>')+'</p><p>'+status(c.status)+'</p>';
 if(c.status==='new')html+=form('review','','',t('Start review','Iniciar análise'));
 html+=detail(t('New tuition offer','Nova proposta'),form('offer','',field('units',t('English hours or Portuguese weeks','Horas de inglês ou semanas de português'),'number','min="1" max="100"')+field('expires',t('Expires in Brasília time','Validade em Brasília'),'datetime-local')+text(t('Agreed terms','Condições acordadas')),t('Prepare offer for review','Preparar proposta para revisão')));
 for(const o of record.offers||[]){
 html+='<article><h3>US$ '+esc(o.amount)+' · '+esc(o.hours)+' h</h3><p>'+esc(o.terms)+'</p><p>'+status(o.decision)+' · '+dt(o.expires)+'</p>';
 if(new Date(o.expires)>new Date()){
 if(o.decision==='pending')html+=form('decision',o.id,choice('decision',t('Decision','Decisão'),[['','—'],['admitted',t('Admit','Admitir')],['declined',t('Decline','Recusar')],['withdrawn',t('Withdraw','Retirar')]]),t('Record decision','Registrar decisão'));
 if(o.decision==='admitted'&&!o.enrolled)html+=form('enrol',o.id,field('text',t('Individual course','Curso individual'))+choice('contract',t('Agreement signed and verified?','Contrato assinado e verificado?'),[['','—'],['yes',t('Yes','Sim')]]),t('Activate enrolment','Ativar matrícula'));
 }
 html+='</article>';
 }
 return html;
}
function course(c){
 let h='<article><h3>'+esc(c.name)+'</h3><p>'+status(c.status)+' · '+esc(c.minutes/60)+' h</p>';
 const staff=record.staff&&c.status==='active';
 if(tab==='schedule'){
 if(staff)h+=detail(t('Schedule a lesson','Agendar aula'),form('plan',c.id,field('text',t('Lesson','Aula'))+field('start',t('Start in Brasília time','Início em Brasília'),'datetime-local')+field('minutes',t('Minutes','Minutos'),'number','min="15" max="180"'),t('Schedule','Agendar')));
 for(const l of c.lessons||[]){
 h+='<p>'+dt(l.start)+' – '+dt(l.end)+' · '+esc(l.title)+' · '+status(l.status)+'</p>';
 if(staff&&l.status==='planned')h+=new Date(l.end)<=new Date()?form('attendance',l.id,field('minutes',t('Minutes attended','Minutos de presença'),'number','min="0"'),t('Record attendance','Registrar presença')):detail(t('Change plans','Alterar planos'),form('cancel',l.id,'',t('Cancel this lesson','Cancelar esta aula')));
 }
 }
 if(tab==='tasks'){
 if(!c.tasks?.length)h+='<p>'+t('No assignments yet.','Nenhuma atividade até agora.')+'</p>';
 if(staff)h+=detail(t('New assignment','Nova atividade'),form('assign',c.id,text(t('Task','Instruções'))+field('due',t('Due date','Prazo'),'date'),t('Assign','Atribuir')));
 for(const x of c.tasks||[]){
 h+='<h3>'+esc(x.due)+'</h3><p>'+esc(x.prompt)+'</p><p>'+esc(x.answer)+'</p>';
 if(!x.answer&&!record.staff&&c.status==='active')h+=form('submit',x.id,text(t('Your work','Sua resposta')),t('Submit once','Entregar resposta final'));
 if(x.answer&&!x.feedback&&staff)h+=form('feedback',x.id,text(t('Teacher feedback','Comentários')),t('Share feedback','Compartilhar'));
 if(x.feedback)h+='<p><strong>'+t('Feedback','Comentários')+'</strong> · '+esc(x.feedback)+'</p>';
 }
 }
 if(tab==='records'){
 const attended=(c.lessons||[]).filter(x=>x.attended!=null);
 const duration=attended.reduce((n,l)=>n+(Date.parse(l.end)-Date.parse(l.start))/60000,0);
 const total=attended.reduce((n,l)=>n+l.attended,0);
 if(duration>0)h+='<p>'+t('Attendance across recorded sessions','Frequência nas aulas com registro')+' · '+(100*total/duration).toFixed(1)+'% ('+esc(total)+' / '+esc(duration)+' min)</p>';
 else h+='<p>'+t('No recorded attendance yet.','Ainda não há registro de presença.')+'</p>';
 const work=c.tasks||[];
 if(work.length){
   const submitted=work.filter(x=>x.answer).length;
   h+='<label>'+t('Assignments submitted','Atividades entregues')+' · '+submitted+'/'+work.length+' <progress value="'+submitted+'" max="'+work.length+'"></progress></label>';
 }

 h+='<p>'+t('Minutes attended','Minutos de presença')+' · '+attended.reduce((n,x)=>n+x.attended,0)+'</p>';
 for(const l of attended)h+='<p>'+dt(l.start)+' · '+esc(l.title)+' · '+esc(l.attended)+' min</p>';
 if(staff)h+=detail(t('Prepare document','Preparar documento'),form('document',c.id,choice('kind',t('Document','Documento'),[['contract',t('Contract','Contrato')],['syllabus',t('Syllabus','Ementa')],['attendance_statement',t('Attendance','Frequência')],['transcript',t('Transcript','Histórico')],['certificate',t('Certificate','Certificado')]]),t('Create draft record','Criar registro de rascunho')));
 for(const d of c.documents||[])h+='<p>'+esc(d.kind)+' · '+status(d.status)+(d.issued?' · '+dt(d.issued):'')+'</p>';
 }
 return h+'</article>';
}
const billingPath='/rest/v1/rpc/ashtra_billing';
const usd=cents=>new Intl.NumberFormat(pt?'pt-BR':'en-IE',{style:'currency',currency:'USD',currencyDisplay:'code'}).format(cents/100);
async function billing(panel,lead){
 const current=()=>panel.isConnected&&caseId===lead;
 const labels={
  pending:t('Pending','Pendente'),open:t('In progress','Em andamento'),failed:t('Failed','Falhou'),
  expired:t('Expired','Expirado'),cancelled:t('Cancelled','Cancelado'),paid:t('Paid','Pago'),
  partial_refund:t('Partially refunded','Reembolso parcial'),refunded:t('Refunded','Reembolsado')
 };
 function draw(data){
  if(!current())return;
  if(!data.enabled||!data.courses.length){panel.replaceChildren();return}
  let html=title(t('Stripe · Test mode','Stripe · Modo de teste'))+
   '<p>'+t('Simulation only. Use test cards only. No tuition will be paid. Sign in again after checkout to check the result.',
   'Simulação. Use apenas cartões de teste. O pagamento não terá efeito real. Entre de novo após o teste para conferir o resultado.')+'</p>';
  for(const c of data.courses){
   let balance=c.total,busy=false;
   html+='<article><h3>'+esc(c.title)+'</h3>';
   for(const x of c.trials||[]){
    balance-=x.paid-x.refunded;
    html+='<p>'+esc(labels[x.status])+' · '+usd(x.amount)+'<br>'+t('Paid','Pago')+' '+usd(x.paid)+' · '+t('Refunded','Reembolsado')+' '+usd(x.refunded)+'</p>';
    if(['pending','open','failed'].includes(x.status)){
     busy=true;
     if(record.staff&&x.status==='pending')html+=form('cancel',x.id,'',t('Cancel test instalment','Cancelar parcela de teste'));
     if(!record.staff)html+=form('checkout',x.id,'',t('Open Stripe test checkout','Abrir pagamento de teste no Stripe'));
    }
   }
   html+='<p>'+t('Test balance','Saldo de teste')+' · '+usd(balance)+'</p>';
   if(record.staff&&!busy&&balance>=50)html+=form('create',c.id,
    field('dollars',t('Test instalment in USD','Parcela de teste em USD'),'number','min="0.50" step="0.01" max="'+(balance/100).toFixed(2)+'"'),
    t('Prepare test instalment','Preparar parcela de teste'));
   html+='</article>';
  }
  panel.innerHTML=html;
 }
 panel.onsubmit=async event=>{
  event.preventDefault();event.stopPropagation();
  const f=event.target,{action,id}=f.dataset;
  if(!current()||panel.hasAttribute('aria-busy'))return;
  panel.setAttribute('aria-busy','true');f.querySelector('button').disabled=true;
  try{
   if(action==='checkout'){
    const result=await post('/functions/v1/ashtra-stripe-test',{lead,trial:id});
    const destination=new URL(result.url);
    if(destination.origin!=='https://checkout.stripe.com')throw Error('checkout');
    if(current())location.assign(destination.href);
    return;
   }
   const body={p_action:action,p_lead:lead,p_id:id};
   if(action==='create'){
    body.p_cents=Math.round(f.elements.dollars.valueAsNumber*100);
    if(f.dataset.amount!==String(body.p_cents)){
     f.dataset.amount=body.p_cents;f.dataset.request=crypto.randomUUID();
    }
    body.p_request=f.dataset.request;
   }
   draw(await post(billingPath,body));
   if(current())say(t('Test record updated.','Registro de teste atualizado.'));
  }catch{if(current())failure()}
  finally{panel.removeAttribute('aria-busy');f.querySelector('button').disabled=false}
 };
 try{draw(await post(billingPath,{p_action:'view',p_lead:lead}))}
 catch{if(current())panel.textContent=t('Billing unavailable.','Pagamentos indisponíveis.')}
}
function render(){
 const current=roster.people.find(x=>x.id===caseId);
 document.body.className=current?.programme?.startsWith('english_')?'english':/^(?:ashtra_portuguese|portuguese_)/.test(current?.programme||'')?'portuguese':'';
 let mast=el('campus-identity');
 if(!mast){mast=document.createElement('section');mast.id='campus-identity';el('desk').prepend(mast);}
 const school=document.body.className==='english'?t('English School','Escola de Inglês'):document.body.className==='portuguese'?t('Portuguese School','Escola de Português'):'ASH-TRA';
 const seal=document.body.className||'parent';
 mast.innerHTML='<div class="campus-identity-mark"><img src="/assets/brand/symbols/'+seal+'-seal-gold.svg" alt=""><span>ASH-TRA · Campus</span></div><div><p class="kicker">'+esc(school)+'</p><h2>'+esc(current?.name||t('Your learning space','Seu espaço de aprendizagem'))+'</h2><p>'+t('Private educational environment','Ambiente educacional privado')+'</p></div>';
 const nav=el('tabs');nav.replaceChildren();
 const opts=options();
 for(const [k,v] of Object.entries(opts)){
 if(k==='case'&&!record.staff)continue;
 const button=document.createElement('button');button.textContent=v;
 button.setAttribute('aria-pressed',String(k===tab));button.onclick=()=>{tab=k;render();el('view').focus()};nav.append(button);
 }
 const reload=document.createElement('button');reload.textContent=t('Refresh','Atualizar');reload.onclick=()=>refresh().catch(failure);nav.append(reload);
 let h=title(opts[tab]);
 if(tab==='case')h+=admissions();
 else if(tab==='help'){
 if(!record.staff)h+=form('support','',text(t('Question for the school','Pergunta para a escola')),t('Send to staff','Enviar à equipe'));
 for(const x of record.help||[])h+='<article><p>'+esc(x.question)+'</p>'+(x.reply?'<p>'+esc(x.reply)+'</p>':record.staff?form('reply',x.id,text(t('Reply','Resposta')),t('Share reply','Responder')):t('Awaiting reply','Aguardando resposta'))+'</article>';
 }else{
 if(tab==='schedule'){
 h+='<p>'+t('All times in Brasília.','Horário de Brasília.')+'</p>';
 const next=[...(record.appointments||[]),...(record.courses||[]).flatMap(c=>(c.lessons||[]).filter(l=>l.status==='planned'))].filter(x=>Date.parse(x.start)>Date.now()).sort((a,b)=>Date.parse(a.start)-Date.parse(b.start))[0];
 if(next){
   const local=new Date(next.start).toLocaleString(pt?'pt-BR':'en-IE',{dateStyle:'medium',timeStyle:'short'});
   h+='<article><h3>'+t('Next session','Próximo encontro')+'</h3><p>'+esc(next.title)+' · '+dt(next.start)+'</p><p>'+t('Your time','Seu horário')+' · '+esc(local)+' · '+esc(Intl.DateTimeFormat().resolvedOptions().timeZone)+'</p></article>';
 }else h+='<p>'+t('No upcoming session is listed.','Não há próximo encontro na agenda.')+'</p>';
 for(const x of record.appointments||[])h+='<p>'+dt(x.start)+' – '+dt(x.end)+' · '+status(x.title)+'</p>';
 }
 if(!record.courses?.length)h+='<p>'+t('No active course yet.','Ainda não há curso ativo.')+'</p>';
 for(const c of record.courses||[])h+=course(c);
 if(tab==='records')h+='<button type="button" id="print">'+t('Print / save PDF summary','Imprimir / salvar resumo em PDF')+'</button><section id="billing"></section>';
 }
 el('view').innerHTML=h;el('view').tabIndex=-1;
 if(el('billing'))billing(el('billing'),caseId);
 if(el('print'))el('print').onclick=()=>window.print();
 if(tab==='tasks'){
   const journal=document.createElement('a');
   journal.className='study-journal';journal.download='';
   journal.href='/assets/brand/print/'+seal+'-'+t('en','pt-BR')+'-journal.pdf';
   journal.textContent=t('Download a blank learning journal (PDF)','Baixar diário de aprendizagem em branco (PDF)');
   el('view').append(journal);
 }
}
el('view').onsubmit=async e=>{
 e.preventDefault();const f=e.target;
 if(f.dataset.pending)return;
 const id=caseId,input=Object.fromEntries(new FormData(f));if(f.dataset.id)input.id=f.dataset.id;
 for(const k of ['start','expires'])if(input[k])input[k]+='-03:00';
 const snapshot=JSON.stringify(input);
 if(f.dataset.snapshot!==snapshot){f.dataset.snapshot=snapshot;f.dataset.request=crypto.randomUUID()}
 f.dataset.pending='1';f.querySelector('button').disabled=true;
 try{
 const updated=await rpc(f.dataset.action,id,input,f.dataset.request);
 if(caseId!==id)return;
 record=updated;render();say(t('Saved.','Salvo.'));
 }catch{delete f.dataset.pending;f.querySelector('button').disabled=false;failure()}
};
translate();el('enter').disabled=false;
// ASH-TRA student directory
// Build the signed-in directory from the same route groups as the public shell.
// Portal links switch views in place so the in-memory session is retained.
(() => {
  const groups = {"Dashboard": {"Dashboard": ["/portal/", "schedule"]}, "Learning": {"Courses": ["/portal/courses/", "schedule"], "Lessons": ["/portal/lessons/", "schedule"], "Schedule": ["/portal/schedule/", "schedule"], "Teachers": ["/portal/teachers/", "help"], "Attendance": ["/portal/attendance/", "records"], "Progress": ["/portal/progress/", "records"]}, "Academic": {"Assessments": ["/portal/assessments/", "tasks"], "Assignments": ["/portal/assignments/", "tasks"], "Materials": ["/portal/materials/", "tasks"], "Feedback": ["/students/academic-feedback/", null], "Library": ["/students/library/", null]}, "Documents": {"Certificates": ["/portal/certificates/", "records"], "Documents": ["/portal/documents/", "records"], "Requests": ["/students/request-documents/", null], "Certificate Requests": ["/students/request-certificate/", null], "Enrolment": ["/students/proof-of-enrolment/", null], "Receipts": ["/students/proof-of-payment/", null]}, "Finance": {"Invoices": ["/portal/invoices/", "records"], "Payments": ["/portal/payments/", "records"]}, "Communication": {"Messages": ["/portal/messages/", "help"], "Academic": ["/students/academic-support/", null], "Technical": ["/students/technical-support/", null], "Support": ["/students/support/", null]}, "Bookings": {"Book": ["/book/", null], "Reschedule": ["/students/reschedule/", null], "Cancel": ["/students/cancel/", null]}, "Account": {"Profile": ["/portal/profile/", "help"], "Settings": ["/portal/settings/", "help"]}};
  const panel = document.createElement('details');
  const title = document.createElement('summary');
  title.textContent = 'ASH-TRA · Student directory';
  panel.append(title);
  for (const [name, entries] of Object.entries(groups)) {
    const section = document.createElement('details');
    const summary = document.createElement('summary');
    summary.textContent = name;
    section.append(summary);
    for (const [label,[url,pane]] of Object.entries(entries)) {
      const a = document.createElement('a');
      a.textContent = label;
      a.href = url;
      if (pane) a.onclick = event => {
        if (!token || !record || event.metaKey || event.ctrlKey || event.shiftKey) return;
        event.preventDefault();
        panel.open = false;
        tab = pane;
        render();
        el('view').focus();
      };
      else {a.target = '_blank';a.rel = 'noopener';}
      const p = document.createElement('p');
      p.append(a);section.append(p);
    }
    if(name === 'Account'){
      const out = document.createElement('button');
      out.textContent = 'Logout';
      out.onclick = () => el('logout').click();
      section.append(out);
    }
    panel.append(section);
  }
  el('desk').prepend(panel);

  // Translate the shared chrome and private directory in place. Never replace
  // the login form, its session, or a draft when switching reading language.
  const labels={"About":"Sobre","Academic":"Acadêmico","Academic IELTS":"IELTS Academic","Academic Support":"Apoio acadêmico","Academic Writing":"Escrita acadêmica","Accessibility":"Acessibilidade","Admission Letters":"Cartas de admissão","Admissions":"Admissão","Advanced task":"Avançado","All":"Todos","All languages":"Todos os idiomas","All topics":"Todos os assuntos","Applications":"Candidaturas","Apply":"Inscrição","Approach":"Abordagem","Articles":"Crônicas","Assessment":"Avaliação","Assistance":"Atendimento","Attendance":"Frequência","Availability":"Disponibilidade","Back to top ↑":"Voltar ao início ↑","Benefits":"Vantagens","Book":"Agendar","Brazilian":"Português brasileiro","Brazilian Portuguese":"Português brasileiro","Business":"Negócios","Calendar":"Calendário","Cancel":"Cancelar aula","Cancellation":"Cancelamento","Careers":"Trabalhe conosco","Case Studies":"Estudos de caso","Certificate Requests":"Solicitar certificado","Certificates":"Certificados","Check course and dates":"Conferir curso e datas","Check the session time":"Conferir o horário da aula","Check with school":"Consultar a escola","Checklist":"Lista de verificação","Chinese":"Chinês","Clear":"Limpar","Clear filters":"Limpar filtros","Communication":"Comunicação","Complaints":"Reclamações","Conduct":"Conduta","Confirm required records":"Confirmar os documentos necessários","Consultation":"Primeira conversa","Contact":"Contato","Contact and costs":"Contato e valores","Conversation":"Conversação","Copyright":"Direitos autorais","Corporate":"Empresas","Costs":"Valores","Courses":"Cursos","Courses and information":"Cursos e informações","Culture":"Cultura","Curriculum":"Currículo","Customised":"Sob medida","Disclaimer":"Limites dos serviços","Discover ASH-TRA’s English and Brazilian Portuguese schools.":"Conheça as escolas de inglês e português brasileiro da ASH-TRA.","Discovery":"Descobertas","Documentation":"Documentação","Documents":"Documentos","Downloads":"Arquivos","Education":"Educação","Email address":"Seu e-mail","Email me school updates. I can unsubscribe at any time.":"Quero receber notícias da escola por e-mail. Posso cancelar a qualquer momento.","Employment":"Emprego","English":"Inglês","English School":"Escola de inglês","Enquiries":"Informações","Enrolment":"Matrícula","Environment":"Ambiente","Estimate tuition":"Calcule o valor das aulas","Events":"Eventos","Everyday":"Dia a dia","Exam":"Exame","Exam information":"Sobre o exame","Examinations":"Exames","Experience":"Experiência","Explore":"Conhecer","FAQs":"Dúvidas frequentes","Feedback":"Comentários","Filter questions":"Filtrar perguntas","Find the first assignment":"Localizar a primeira tarefa","Foreigners":"Estrangeiros","Format":"Formato","Formats":"Formatos","French":"Francês","General":"Geral","General IELTS":"IELTS General Training","German":"Alemão","Grammar":"Gramática","Group enquiry":"Consulta para grupos","Groups":"Grupos","Guides":"Guias","Handbook":"Manual do aluno","Help":"Ajuda","Home":"Início","Homework":"Tarefas","I agree to the":"Li e aceito o","Immigration":"Imigração","Information":"Informações","Instalments":"Parcelamento","Integrated":"Integrado","Integrity":"Integridade","Intensive":"Intensivo","International":"Internacional","Interviews":"Entrevistas","Italian":"Italiano","Japanese":"Japonês","Knowledge":"Dúvidas","Language":"Idioma","Languages":"Idiomas","Leadership":"Direção","Legal":"Informações legais","Letters from Brazil":"Cartas do Brasil","Level":"Nível","Library":"Biblioteca","List view":"Ver lista","Listening":"Compreensão oral","Login":"Entrar","Media":"Imprensa","Methodology":"Metodologia","Mission":"Missão","Mocks":"Simulados","More results":"Mais resultados","My checklist":"Minha lista","Naturalisation":"Naturalização","News":"Notícias","Reading options":"Como acompanhar","Next":"Próximo","Notice":"Aviso","Objectives":"Objetivos","Occasional news from our schools and stories from Brazil.":"Notícias das escolas e crônicas sobre a vida no Brasil.","Official guidance":"Orientações oficiais","Open Campus":"Abrir o Campus","Organisation":"Instituição","Orientation":"Primeira aula","Overview":"Visão geral","Packages":"Planejar aulas","Payments":"Pagamentos","People":"Pessoas","Philosophy":"Filosofia","Placement":"Nível inicial","Policies":"Políticas","Portfolio":"Portfólio","Portuguese":"Português","Portuguese School":"Escola de português","Preferences":"Preferências","Preparation":"Preparação","Previous":"Anterior","Pricing":"Valores","Privacy":"Privacidade","Private":"Individual","Process":"Etapas","Professional":"Profissional","Professional Interviews":"Entrevistas de emprego","Proficiency":"Proficiência","Programme":"Programa","Programmes":"Programas","Progress":"Progresso","Pronunciation":"Pronúncia","Propose a date":"Sugira uma data","Propose a weekday":"Escolha um dia útil","Protection":"Proteção","Qualifications":"Formação","Quotes":"Orçamentos","Rates":"Valor por hora","Read Letters from Brazil":"Ler Cartas do Brasil","Reading":"Leitura","Receipts":"Comprovantes","Receive written confirmation":"Receber a confirmação por escrito","Recover":"Recuperar senha","Refunds":"Reembolsos","Register":"Cadastro","Registration":"Inscrição","Requests":"Solicitações","Requirements":"Requisitos","Reschedule":"Remarcar","Residency":"Residência","Resources":"Recursos","Responsibility":"Responsabilidade","Restore announcement":"Exibir aviso novamente","Results":"Resultados","Review agreement and payment terms":"Rever o acordo e as condições de pagamento","Review language":"Idioma da avaliação","Reviews":"Avaliações","Schedules":"Horários","Scheduling":"Agendamento","School":"Escola","Schools":"Escolas","Search":"Busca","Search by name or keyword":"Buscar por nome ou palavra-chave","Search pages":"Buscar páginas","Section":"Seção","Services":"Serviços","Show more reviews":"Ver mais avaliações","Sitemap":"Mapa do site","Skill":"Habilidade","Skills":"Habilidades","Spanish":"Espanhol","Speaking":"Expressão oral","Speaking Assessment":"Avaliação oral","Specialist":"Especializado","Standards":"Critérios","Start":"Comece aqui","Start time":"Início","Starting out":"Iniciante","Statements":"Cartas de motivação","Story":"História","Students":"Alunos","Study plans":"Planos de estudo","Subject":"Assunto","Subscribe":"Solicitar novidades","Success Stories":"Trajetórias","Support":"Suporte","Sustainability":"Sustentabilidade","Teachers":"Professores","Teaching hours":"Horas de aula","Team":"Equipe","Technical":"Suporte técnico","Terms":"Termos","Test the microphone":"Testar o microfone","Testimonials":"Depoimentos","Topic":"Assunto","Travel":"Viagem","Trial":"Primeira aula","University":"Universidade","University Interviews":"Entrevistas universitárias","Using Campus":"Como usar o Campus","Values":"Valores","Verification":"Verificação","Verify":"Verificar","Vision":"Visão","Vocabulary":"Vocabulário","Webinars":"Encontros on-line","Weekday in Brasília":"Dia útil em Brasília","Wellbeing":"Bem-estar","Who would you like to study with?":"Com quem quer estudar?","Workshops":"Oficinas","Writing":"Escrita","Writing Assessment":"Avaliação de escrita","privacy notice":"aviso de privacidade","© ASH-TRA · Londrina, Brazil · CNPJ 46.304.161/0001-70":"© ASH-TRA · Londrina, Brasil · CNPJ 46.304.161/0001-70","Skip to content":"Ir para o conteúdo","School and account":"Escola e conta","Dismiss announcement":"Fechar aviso","Main":"Menu principal","Site directory":"Diretório","Breadcrumb":"Navegação","Related information":"Veja também","External references":"Referências externas","Student reviews":"Avaliações dos alunos","Previous month":"Mês anterior","Next month":"Próximo mês","Choose a date in Brasília time. The calendar shows weekdays only for requests. Staff check holidays and existing bookings before agreeing a time.":"Escolha um dia útil no horário de Brasília. A equipe confere os feriados e os horários disponíveis antes de confirmar.","All comments":"Todos os comentários","Explore further":"Veja também","First appointment":"Primeiro encontro","Choose an experience":"Escolha uma experiência","Popular destinations":"Destinos mais procurados","Enquire by school":"Fale com uma escola","Choose the school":"Escolha a escola","Reading progress":"Progresso de leitura","More stories":"Mais crônicas","IELTS papers":"Partes do IELTS","Related IELTS services":"Outras opções para o IELTS","5 out of 5 stars":"5 de 5 estrelas","Choose a programme":"Escolha um curso","Account access":"Conta e acesso","Quick links":"Atalhos","Dashboard":"Painel","Learning":"Estudos","Finance":"Financeiro","Bookings":"Agendamentos","Account":"Conta","Lessons":"Aulas","Schedule":"Agenda","Assessments":"Avaliações","Assignments":"Atividades","Materials":"Materiais","Invoices":"Faturas","Messages":"Mensagens","Profile":"Perfil","Settings":"Configurações","Logout":"Sair","ASH-TRA · Student directory":"ASH-TRA · Área do aluno","Close":"Fechar"};
  const translations=[];
  const links=[];
  for(const root of [document.querySelector('header.at'),document.querySelector('footer.at'),panel]){
    if(!root)continue;
    const walker=document.createTreeWalker(root,NodeFilter.SHOW_TEXT);
    while(walker.nextNode()){
      const node=walker.currentNode,key=node.data.trim();
      if(Object.hasOwn(labels,key) && !node.parentElement.closest('#language,#logout,.at-toggle'))
        translations.push([node,node.data,node.data.replace(key,labels[key])]);
    }
    for(const a of root.querySelectorAll('a[href^="/"]')){
      if(a.matches('.at-logo'))continue;
      const en=new URL(a.href),br=new URL(a.href);
      if(/^\/(?:portal|campus)\//.test(br.pathname))br.searchParams.set('lang','pt');
      else if(!br.pathname.startsWith('/assets/') && !br.pathname.startsWith('/pt-br/'))br.pathname='/pt-br'+br.pathname;
      links.push([a,en.href,br.href]);
    }
  }
  function localise(){
    for(const [node,en,br] of translations)node.data=pt?br:en;
    for(const [a,en,br] of links)a.href=pt?br:en;
    for(const logo of document.querySelectorAll('.at-logo'))logo.href=pt?'/pt-br/':'/';
    for(const item of document.querySelectorAll('.at-panel,.at-util,.at-head,.at-accountbar,.at-base,.at-dir,.at-alert button')){
      const key=item.dataset.originalLabel||item.getAttribute('aria-label');
      if(!key||!Object.hasOwn(labels,key))continue;
      item.dataset.originalLabel=key;
      item.setAttribute('aria-label',pt?labels[key]:key);
    }
  }
  document.addEventListener('campus-language',localise);
  localise();
})();
