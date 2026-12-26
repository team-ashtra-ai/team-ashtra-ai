// Capture email locally or pass a server-only approved-message adapter.
// The sender must deduplicate the delivery key across worker restarts.
const esc=s=>String(s).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;');
const stamp=n=>new Date(n).toISOString().replace(/[-:]/g,'').replace('.000','');
export const mailTypes=['invitation','moved','cancelled','receipt','reminder','feedback','refunded','opt-in','payment-failed','checkout-expired'];
export function calendar(l,now){
  const cancelled=l.state==='cancelled';
  return ['BEGIN:VCALENDAR','VERSION:2.0','PRODID:-//ASH-TRA//Lessons//EN',
    'METHOD:'+(cancelled?'CANCEL':'PUBLISH'),'BEGIN:VEVENT','UID:'+l.id.slice(0,48)+'@ash-tra.com',
    'DTSTAMP:'+stamp(now),'SEQUENCE:'+l.version,'DTSTART:'+stamp(l.start),'DTEND:'+stamp(l.start+3600000),
    'SUMMARY:ASH-TRA','STATUS:'+(cancelled?'CANCELLED':'CONFIRMED'),'END:VEVENT','END:VCALENDAR',''].join('\r\n');
}
export function receiptText(r){
  const pt=r.locale==='pt-BR';
  return ['ASH-TRA',pt?'Comprovante de pagamento':'Payment receipt',r.reference,
    new Date(r.at).toISOString(),r.teacher,
    r.price.count+' × USD '+(r.price.unit/100).toFixed(2),'Total USD '+(r.price.total/100).toFixed(2)].join('\n');
}
export function renderEmail(tx,j,now,base){
  const l=tx.get('lessons',j.ref), r=tx.get('receipts',j.ref), c=tx.get('consent',j.ref), o=tx.get('orders',j.ref);
  const source=l||r||c||o;
  if(!source)return;
  const s=tx.get('students',source.student);
  if(!s)return;
  const t=(a,b)=>s.locale==='pt-BR'?b:a;
  const active=['invitation','moved','reminder'].includes(j.type);
  if(active&&(l.state!=='confirmed'||l.start<=now||!j.id.startsWith(l.id+'/'+l.version+'/')))return;
  if(c&&(c.state!=='pending'||c.requested+86400000<=now))return;
  const subject={
    invitation:t('Your lesson is booked','Sua aula está marcada'),
    moved:t('Your lesson time has changed','O horário da sua aula mudou'),
    reminder:t('Your lesson starts soon','Sua aula começa em breve'),
    cancelled:t('Your lesson has been cancelled','Sua aula foi cancelada'),
    receipt:t('Your lesson package is ready','Seu pacote de aulas está disponível'),
    refunded:t('Your refund has been processed','Seu reembolso foi processado'),
    feedback:t('Your lesson update is ready in Campus','Confira sua aula no Campus'),
    'opt-in':t('Confirm your email subscription','Confirme sua inscrição'),
    'payment-failed':t('Payment wasn’t completed','O pagamento não foi concluído'),
    'checkout-expired':t('Your temporary lesson hold expired','Sua reserva temporária expirou')
  }[j.type];
  const when=l?new Intl.DateTimeFormat(s.locale,{timeZone:s.zone,dateStyle:'full',timeStyle:'short'}).format(l.start)+' · '+s.zone:'';
  const orderWhen=o?.start?new Intl.DateTimeFormat(s.locale,{timeZone:s.zone,dateStyle:'full',timeStyle:'short'}).format(o.start)+' · '+s.zone:'';
  const teacherName=(id)=>tx.get('teachers',id)?.name||t('Your teacher','Seu professor');
  const detail=l?teacherName(l.teacher)+' · '+when:o?teacherName(o.teacher)+(orderWhen?' · '+orderWhen:''):c?c.topics.join(', '):r.reference;
  const statusNote=j.type==='payment-failed'?t('Your lesson was not confirmed because the payment did not complete.','Sua aula não foi confirmada porque o pagamento não foi concluído.'):
    j.type==='checkout-expired'?t('The temporary hold ended before payment was confirmed. Your lesson was not booked.','A reserva temporária terminou antes da confirmação do pagamento. Sua aula não foi marcada.'):'';
  const link=active?base+'/join/#'+tx.get('passes',l.access).token:c?base+'/confirm/#'+c.code:o?base+'/availability/':base+'/campus/';
  const action=active?t('Join your lesson','Entrar na aula'):c?t('Confirm subscription','Confirmar inscrição'):o?t('Choose another lesson time','Escolher outro horário'):t('Open Campus','Abrir o Campus');
  const greeting=t('Hello, ','Olá, ')+s.name+'.';
  const html='<div style="max-width:540px;margin:auto;background:#faf6ec;padding:32px;color:#123831;font:17px/1.6 Georgia">'+
    '<strong style="letter-spacing:4px">ASH-TRA</strong><hr style="border:1px solid #b69452"><h1 style="line-height:1.2">'+esc(subject)+
    '</h1><p>'+esc(greeting)+'</p><p>'+esc(detail)+'</p>'+(statusNote?'<p>'+esc(statusNote)+'</p>':'')+
    '<a style="display:inline-block;background:#123831;color:white;padding:14px 22px" href="'+esc(link)+'">'+action+'</a></div>';
  const attachments=[];
  if(['invitation','moved','cancelled'].includes(j.type))attachments.push({name:'lesson.ics',content:calendar(l,now)});
  if(['invitation','receipt'].includes(j.type)&&r)attachments.push({name:'receipt.txt',content:receiptText(r)});
  return {key:j.id,to:s.email,subject,text:[greeting,subject,statusNote,detail,action,link].filter(Boolean).join('\n'),html,attachments};
}
export async function deliver(store,clock,sendApproved,base){
  const now=clock();
  const job=await store.run(tx=>{
    const j=tx.list('jobs').find(x=>mailTypes.includes(x.type)&&x.due<=now&&
      (x.state==='ready'||(x.state==='leased'&&x.lease<=now)));
    if(!j)return;
    const mail=renderEmail(tx,j,now,base);
    tx.put('jobs',{...j,attempts:j.attempts+1,state:mail?'leased':'cancelled',lease:now+120000});
    return {id:j.id,attempt:j.attempts+1,mail};
  });
  if(!job)return false;
  if(!job.mail)return true;
  let ok=false;
  try{ok=(await sendApproved(job.mail))===true}catch{}
  await store.run(tx=>{
    const j=tx.get('jobs',job.id);
    if(j.state!=='leased'||j.attempts!==job.attempt)return;
    tx.put('jobs',{...j,state:ok?'sent':j.attempts>=5?'failed':'ready',due:clock()+60000*2**j.attempts});
  });
  return true;
}
