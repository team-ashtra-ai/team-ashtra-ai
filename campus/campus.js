'use strict';
const api='https://girhytnjqizlklfpynkk.supabase.co';
const key='sb_publishable_O7ivqw2NZAkH_tfFu-cq5g_g9cgFGB9';
const el=id=>document.getElementById(id);
let pt=new URLSearchParams(location.search).get('lang')==='pt',token='',caseId='',record,roster,tab='',timer,epoch=0;
const t=(a,b)=>pt?b:a;
const say=message=>el('notice').textContent=message;
const dt=value=>new Date(value).toLocaleString(pt?'pt-BR':'en-IE',{dateStyle:'medium',timeStyle:'short',timeZone:'America/Sao_Paulo'});
const esc=x=>String(x??'').replace(/[&<>"']/g,c=>'&#'+c.charCodeAt(0)+';');
function translate(){
 document.documentElement.lang=pt?'pt-BR':'en';
 const copy={label:['Students and staff','Alunos e equipe'],title:['Welcome back','Boas-vindas'],intro:['Use the account provided by the school.','Use a conta fornecida pela escola.'],language:['Português','English'],pass:['Password','Senha'],enter:['Sign in','Entrar'],logout:['Sign out','Sair'],lost:['Need help signing in?','Precisa de ajuda para entrar?'],assist:['Contact the school for an identity check and account recovery. Never email your password.','Fale com a escola para verificar sua identidade e recuperar o acesso. Nunca envie sua senha por e-mail.']};
 for(const [id,pair] of Object.entries(copy))el(id).textContent=t(...pair);
 document.querySelector('header a').href=pt?'/pt-br/':'/';
}
function clear(){
 epoch++;clearTimeout(timer);token=caseId=tab='';record=roster=null;
 for(const id of ['people','tabs','view'])el(id).replaceChildren();
 el('desk').hidden=el('logout').hidden=true;el('gate').hidden=false;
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
 caseId=id;record=null;el('tabs').replaceChildren();el('view').replaceChildren();
 if(!id){say(t('No assigned cases.','Nenhum caso atribuído.'));return}
 const data=await rpc('read',id);
 if(id!==caseId)return;
 record=data;tab=record.staff?'case':'schedule';say('');render();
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
el('language').onclick=()=>{pt=!pt;translate();if(record){people();render()}};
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
 document.body.className=current?.programme?.startsWith('english_')?'english':'portuguese';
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
 for(const x of record.appointments||[])h+='<p>'+dt(x.start)+' – '+dt(x.end)+' · '+status(x.title)+'</p>';
 }
 if(!record.courses?.length)h+='<p>'+t('No active course yet.','Ainda não há curso ativo.')+'</p>';
 for(const c of record.courses||[])h+=course(c);
 if(tab==='records')h+='<button type="button" id="print">'+t('Print summary','Imprimir resumo')+'</button><section id="billing"></section>';
 }
 el('view').innerHTML=h;el('view').tabIndex=-1;
 if(el('billing'))billing(el('billing'),caseId);
 if(el('print'))el('print').onclick=()=>window.print();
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
