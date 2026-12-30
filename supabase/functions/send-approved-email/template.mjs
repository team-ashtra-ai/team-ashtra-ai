// One presentation layer for the Edge sender, signup, HQ and offline proofs.
// The brand kit and website tokens are checked for drift by email-system.test.
import brand from './brand.json' with {type:'json'};
import {catalogue, families, local} from './catalogue.mjs';
const site=brand.site;
const serif="'Bodoni Moda',Didot,'Bodoni MT',Georgia,serif";
const bodyFont="'Source Sans 3','Segoe UI',Arial,sans-serif";
const esc=value=>String(value).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const table=(content,style='')=>'<table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="border-collapse:collapse;'+style+'">'+content+'</table>';
const cell=(html,style='')=>'<tr><td style="'+style+'">'+html+'</td></tr>';
const link=(url,label,color)=>'<a style="color:'+color+';text-decoration:underline" href="'+esc(url)+'">'+esc(label)+'</a>';
const label=(value,color)=>'<div style="font:700 12px/18px '+bodyFont+';letter-spacing:1.6px;text-transform:uppercase;color:'+color+'">'+esc(value)+'</div>';
const photos={
  moher:['edition/moher-m.webp','Cliffs of Moher, Ireland','Falésias de Moher, Irlanda','Michael Candelori','Cliffs_of_Moher_seen_from_water.jpg','by/4.0','CC BY 4.0'],
  paraty:['features/paraty-m.webp','Paraty, Brazil','Paraty, Brasil','Kamila Penha Pereira de Novaes','Ruas_de_Paraty.jpg','by-sa/3.0','CC BY-SA 3.0'],
};
function photograph(pt,school,b) {
  const [path,en,br,author,file,license,credit]=photos[school==='portuguese'?'paraty':'moher'];
  const alt=pt?br:en;
  return cell('<img width="620" alt="'+alt+'" style="display:block;width:100%;height:auto;border:0" src="'+site+'/media/'+path+'">')+
    cell(link('https://commons.wikimedia.org/wiki/File:'+file,alt,b.ink)+' · '+author+' · '+
      link('https://creativecommons.org/licenses/'+license+'/',credit,b.ink)+(pt?' · Recorte':' · Cropped'),
      'font:12px/18px '+bodyFont+';padding:8px 6%;color:'+b.ink);
}
// Only complete first-party lines qualify. A URL in a name or comment never
// becomes a CTA. Meet URLs are supplied separately by the provider readback.
export function actionFor(line,pt) {
  const t=(a,b)=>pt?b:a;
  if(/^https:\/\/ash-tra\.com\/campus\/(?:\?lang=pt)?$/.test(line))return t('Open Campus','Entrar no Campus');
  if(/^https:\/\/ash-tra\.com\/campus\/\?setup=code(?:&lang=pt)?$/.test(line))return t('Verify email in Campus','Confirmar e-mail no Campus');
  if(/^https:\/\/ash-tra\.com\/campus\/\?(?:lang=pt&)?view=credits$/.test(line))return t('View credits','Ver créditos');
  if(/^https:\/\/ash-tra\.com\/portal\/register\/(?:\?lang=pt)?$/.test(line))return t('Create your account','Criar sua conta');
  const m=/^https:\/\/ash-tra\.com\/campus\/(room\/|preferences\/)?(?:\?lang=pt)?#(join|claim|confirm|unsubscribe)=[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/.exec(line);
  if(!m || ({join:'room/',claim:'',confirm:'preferences/',unsubscribe:'preferences/'})[m[2]]!==(m[1]||''))return '';
  return {join:t('Open classroom','Abrir sala de aula'),claim:t('Link lesson to Campus','Vincular aula ao Campus'),
    confirm:t('Confirm subscription','Confirmar inscrição'),unsubscribe:t('Unsubscribe','Cancelar inscrição')}[m[2]];
}

export function brandedHtml(subject,text,metadata={}) {
  const pt=metadata.locale==='pt-BR', lang=pt?'pt-BR':'en', t=(a,b)=>pt?b:a;
  const school=['english','portuguese'].includes(metadata.school)?metadata.school:'parent';
  const b=brand.schools[school], name=b.name[lang];
  const family=Object.hasOwn(families,metadata.family)?metadata.family:'personal';
  const wide=family==='editorial', quiet=['security','operations'].includes(family);
  const facts=metadata.facts||[];
  const deck=metadata.preheader||brand.tagline[lang];
  const heading=metadata.headline||subject;
  const ink=b.ink, gold=b.accent;
  const meetPrimary=metadata.classroom_platform==='google_meet'&&validMeet(metadata.meet);
  const copy='font:17px/27px '+bodyFont+';color:'+ink+';overflow-wrap:anywhere;word-break:break-word;';
  const title='font:normal '+(wide?'38px/43px':quiet?'28px/34px':'33px/39px')+' '+serif+';margin:10px 0 0;';
  const masthead=table('<tr><td width="56" valign="middle"><a href="'+site+(pt?'/pt-br/':'')+'"><img width="48" height="48" src="'+site+brand.masthead+'" alt="ASH-TRA" style="display:block;border:0"></a></td>'+
    '<td style="padding-left:6px;color:'+b.paper+';font:normal 24px/30px '+serif+';letter-spacing:2px">ASH-TRA'+
    '<div style="color:'+gold+';font:14px/20px '+bodyFont+';letter-spacing:0">'+esc(school==='parent'?brand.tagline[lang]:name.replace('ASH-TRA ',''))+'</div></td></tr>');
  let rows=cell(masthead,'padding:20px 6%;background-color:'+b.night+';border-bottom:3px solid '+gold);
  if(wide)rows+=photograph(pt,school,b);
  rows+=cell(label(local(families[family],pt),ink)+'<h1 style="'+title+'color:'+ink+'">'+esc(heading)+'</h1>',
    'padding:26px 6% 18px;'+(family==='booking'?'background-color:'+b.paper+';':''));
  if(facts.length){
    const summary=facts.map(([key,value],i)=>cell(label(key,ink)+
      '<div style="font:normal '+(i===0?'24px/30px '+serif:'16px/23px '+bodyFont)+';color:'+ink+';overflow-wrap:anywhere;word-break:break-word">'+esc(value)+'</div>',
      'padding:10px 14px;border-bottom:1px solid '+gold)).join('');
    rows+=cell(table(summary,'background-color:'+b.paper+';table-layout:fixed;'),'padding:0 6% 16px');
  }
  let primary=false;
  const line=value=>{
    const caption=family==='security'&&value===site+'/campus/#auth-preview'&&metadata.cta
      ?metadata.cta:actionFor(value,pt);
    if(!caption)return esc(value);
    if(primary||value.includes('#unsubscribe=')||(meetPrimary&&value.includes('/campus/room/')))return link(value,caption,ink);
    primary=true;
    return '<a style="display:inline-block;background-color:'+gold+';border:1px solid '+gold+';color:'+b.night+';font:700 16px/22px '+bodyFont+';text-decoration:none;padding:13px 21px;mso-padding-alt:13px 21px" href="'+esc(value)+'">'+esc(metadata.cta||caption)+'</a>';
  };
  const paragraphs=String(text).split(/\r?\n\s*\r?\n/).map((p,i)=>{
    if(family==='security'&&/^\d{6,10}$/.test(p))return '<div style="margin:6px 0 20px;padding:14px 4px;text-align:center;background-color:'+b.paper+';font:bold 25px/34px monospace;letter-spacing:2px">'+esc(p)+'</div>';
    const lead=i===0&&['personal','study','editorial'].includes(family);
    return '<p style="margin:0 0 18px;'+copy+(lead?'font:normal 21px/30px Georgia,serif;':'')+'">'+p.split(/\r?\n/).map(line).join('<br>')+'</p>';
  }).join('');
  const meet=validMeet(metadata.meet)?'<p style="'+copy+'">'+(meetPrimary
    ?'<a style="display:inline-block;background-color:'+gold+';border:1px solid '+gold+';color:'+b.night+';font:700 16px/22px '+bodyFont+';text-decoration:none;padding:13px 21px;mso-padding-alt:13px 21px" href="'+esc(metadata.meet)+'">'+esc(t('Join with Google Meet','Entrar pelo Google Meet'))+'</a>'
    :link(metadata.meet,t('Join with Google Meet','Entrar pelo Google Meet'),ink))+'</p>':'';
  if(meetPrimary)primary=true;
  const signature=quiet?'':'<p style="font:italic 17px/26px Georgia,serif;margin:20px 0 0;color:'+ink+'">'+esc(t('With best wishes,','Um abraço,'))+'<br>'+esc(name)+'</p>';
  rows+=cell(paragraphs+meet+signature,'padding:12px 6% 28px;'+copy);
  const support=family==='security'?t('For help, write to ','Se precisar de ajuda, escreva para '):t('Questions? Reply to this email or write to ','Ficou com alguma dúvida? Responda a este e-mail ou escreva para ');
  rows+=cell((school==='parent'?'':esc(brand.tagline[lang])+'<br>')+support+link('mailto:'+brand.email,brand.email,ink)+'.<br>'+
    link(site+(pt?'/pt-br/':'') ,'ash-tra.com',ink)+' &nbsp;·&nbsp; '+link(site+(pt?'/pt-br':'')+'/legal/privacy/',t('Privacy','Privacidade'),ink)+
    (metadata.preferences?' &nbsp;·&nbsp; '+link(site+'/campus/'+(pt?'?lang=pt':''),t('Email preferences in Lessons','Preferências de e-mail em Aulas'),ink):'')+
    '<br>ASH-TRA &nbsp;·&nbsp; CNPJ '+brand.cnpj,'background-color:'+b.paper+';border-top:1px solid '+gold+';padding:19px 6%;font:14px/22px '+bodyFont+';color:'+ink+';overflow-wrap:anywhere');
  return '<!doctype html><html lang="'+lang+'"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">'+
    '<meta name="color-scheme" content="light"><title>'+esc(subject)+'</title></head><body style="margin:0;padding:0;background-color:'+b.paper+'">'+
    '<div style="display:none;max-height:0;overflow:hidden;mso-hide:all">'+esc(deck)+'</div>'+
    table('<tr><td align="center" style="padding:12px 0"><!--[if mso]><table role="presentation" width="620"><tr><td><![endif]-->'+
      table(rows,'table-layout:fixed;max-width:620px;background-color:#faf8f2;text-align:left;')+
      '<!--[if mso]></td></tr></table><![endif]--></td></tr>','background-color:'+b.paper+';')+'</body></html>';
}
const validMeet=url=>typeof url==='string'&&/^https:\/\/meet\.google\.com\/[a-z]{3}-[a-z]{4}-[a-z]{3}$/.test(url);
// No names, meeting proofs, address or other personal information in calendars.
// A stable UID and increasing sequence let a client recognise changes.
export function calendarAttachment(data, now=Date.now()){
  if(!data || !['invitation','moved','cancelled'].includes(data.kind))return null;
  if(!/^[a-f0-9]{8}-(?:[0-9a-f]{4}-){3}[a-f0-9]{12}$/i.test(data.school_lesson)||
     !Number.isSafeInteger(data.revision)||data.revision<1||
     !(Date.parse(data.ends_at)>Date.parse(data.starts_at)))return null;
  const stamp=d=>new Date(d).toISOString().replace(/[-:]/g,'').split('.')[0]+'Z';
  const cancel=data.kind==='cancelled';
  const body=['BEGIN:VCALENDAR','VERSION:2.0','PRODID:-//ASH-TRA//School//EN',
    'METHOD:'+(cancel?'CANCEL':'PUBLISH'),'BEGIN:VEVENT','UID:'+data.school_lesson+'@ash-tra.com',
    'SEQUENCE:'+data.revision,'DTSTAMP:'+stamp(now),'DTSTART:'+stamp(data.starts_at),
    'DTEND:'+stamp(data.ends_at),'SUMMARY:ASH-TRA','STATUS:'+(cancel?'CANCELLED':'CONFIRMED'),
    'END:VEVENT','END:VCALENDAR',''].join('\r\n');
  return {filename:'ash-tra.ics',content:btoa(body),content_type:'text/calendar'};
}

// Structured values come from the database, never from a preview request.
// Keep legacy approved bodies intact when required facts aren't available.
function messageKey(key,p){
  if(key==='lesson_confirmation')return (p.audience==='teacher'&&p.kind!=='submission'?'teacher_':'')+p.kind;
  if(key==='lead_received')return p.audience==='staff'?'staff_enquiry':'enquiry';
  return ({package_payment:'payment',package_refund:'refund',package_renewal:'balance',package_expiry:'expiry',
    campus_welcome:'welcome',enrollment_invite:'teacher',confirm_subscription:'subscription'})[key];
}
const programmes={
  everyday:['Everyday Portuguese','Português cotidiano'],professional:['Professional Portuguese','Português profissional'],
  celpe:['Celpe-Bras','Celpe-Bras'],study:['Intensive Portuguese','Português intensivo'],
  'ielts-preparation':['IELTS preparation','Preparação para o IELTS'],
  'academic-english':['Academic English','Inglês acadêmico'],
  'professional-english':['Professional English','Inglês profissional'],
  'english-conversation':['English conversation','Conversação em inglês'],
};
const authLabels={
  verify:['Verify your email','Confirmar meu e-mail'],recovery:['Choose a new password','Escolher nova senha'],
  magic:['Sign in to Campus','Entrar no Campus'],invite:['Register in Campus','Fazer cadastro no Campus'],
  email_change:['Confirm change','Confirmar alteração'],
};
export function compose(id,p={},meet=''){
  const record=catalogue.get(id);
  const pt=p.locale==='pt-BR', t=(a,b)=>pt?b:a;
  const campus=site+'/campus/'+(pt?'?lang=pt':'');
  const credits=campus+(pt?'&':'?')+'view=credits';
  const school=Object.hasOwn(brand.schools,p.school)?p.school:'parent';
  const family=record?.family||'personal';
  let subject=record?local(record.subject,pt):p.subject;
  const facts=[], paragraphs=[], links=[];
  const lead=record?local(record.body,pt):'';
  let cta;
  const raw=String(p.text||'');
  const fallback=()=>{subject=p.subject;paragraphs.push(raw);};
  const urls=raw.split(/\r?\n/).filter(s=>actionFor(s,pt));
  if(!record)fallback();
  else if(record.rule==='auth'){
    paragraphs.push(lead);
    if(id==='email_change')facts.push([t('New email address','Novo endereço de e-mail'),'new@example.invalid']);
    if(id==='invite'){
      // This Campus integration uses the PKCE registration page, where the
      // invited user requests a fresh, same-browser verification email.
      facts.push([t('Registration email','E-mail de cadastro'),'invite@example.invalid']);
      cta=local(authLabels.invite,pt);
      links.push(site+'/portal/register/'+(pt?'?lang=pt':''));
    }else if(id==='reauthentication'){
      if(!/^\d{6,10}$/.test(p.code))throw Error('Missing verification code');
      paragraphs.push(p.code);
    }else if(Object.hasOwn(authLabels,id)){
      // This link is inert in proofs. The Auth exporter replaces only this
      // reserved fragment with the provider's signed confirmation URL.
      cta=local(authLabels[id],pt);
      links.push(site+'/campus/#auth-preview');
    }
    if(id==='reauthentication'||Object.hasOwn(authLabels,id))paragraphs.push(t('If you weren’t expecting this, ignore this email. Never forward it.',
      'Se não esperava esta mensagem, ignore o e-mail. Não o encaminhe a ninguém.'));
  }else if(id==='setup'){
    if(!/^\d{6,10}$/.test(p.code))throw Error('Missing verification code');
    paragraphs.push(lead,p.code,t('Keep this code private. If you didn’t register, ignore this email.',
      'Não compartilhe o código. Se não fez o cadastro, ignore esta mensagem.'));
    links.push(site+'/campus/?setup=code'+(pt?'&lang=pt':''));
  }else if(id==='teacher'){
    paragraphs.push(lead,t('If you weren’t expecting this invitation, please let us know.','Se não esperava este convite, avise a escola.'));
    links.push(site+'/portal/register/'+(pt?'?lang=pt':''));
  }else if(id==='welcome'){
    paragraphs.push(lead,t('Your lesson is booked once you receive a confirmation. If the times don’t work for you, reply with your availability.',
      'A aula estará marcada quando você receber a confirmação. Se os horários não servirem, responda com sua disponibilidade.'));
    links.push(credits);
  }else if(id==='subscription'){
    const confirmation=urls.find(u=>u.includes('#confirm='));
    if(!confirmation)fallback();else {paragraphs.push(lead);links.push(confirmation);}
  }else if(['payment','refund'].includes(id)){
    if(!Number.isSafeInteger(p.cents)||p.cents<=0||!p.package_id)fallback();
    else {
      const amount=new Intl.NumberFormat(pt?'pt-BR':'en-US',{style:'currency',currency:'USD',currencyDisplay:'code'}).format(p.cents/100);
      facts.push([id==='payment'?t('Amount paid','Valor pago'):t('Total refunded','Total reembolsado'),amount]);
      if(id==='payment'&&Number.isInteger(p.quantity))facts.push([t('Credits added','Créditos adicionados'),p.quantity]);
      if(p.teacher)facts.push([t('Teacher','Docente'),p.teacher]);
      facts.push([t('Order','Pedido'),p.package_id],
        [t('Supplier','Prestador'),'Ashlyn A Merrigan Cursos · CNPJ '+brand.cnpj]);
      paragraphs.push(lead);
      if(id==='payment') paragraphs.push(t(
        'Open Credits in Campus to print or save your payment receipt as a PDF. The school’s accountant issues the NFS-e separately. Reply with your order number if you need help.',
        'Abra Créditos no Campus para imprimir ou salvar o comprovante de pagamento em PDF. A contabilidade da escola emite a NFS-e separadamente. Se precisar de ajuda, responda com o número do pedido.'));
      else paragraphs.push(t(
        'For questions about the original receipt or an NFS-e correction, reply with your order number. Please leave out card and bank details.',
        'Em caso de dúvida sobre o comprovante original ou a correção da NFS-e, responda com o número do pedido. Não envie dados bancários nem do cartão.'));
      links.push(credits);
    }
  }else if(id==='expiry'){
    if(!Number.isSafeInteger(p.remaining_credits)||p.remaining_credits<=0||!Number.isFinite(Date.parse(p.expires_at))||!p.package_id)throw Error('Invalid expiry notice');
    const when=new Intl.DateTimeFormat(pt?'pt-BR':'en-GB',{timeZone:'America/Sao_Paulo',dateStyle:'long',timeStyle:'short'}).format(new Date(p.expires_at));
    facts.push([t('Valid until (São Paulo time)','Válido até (horário de São Paulo)'),when],
      [t('Unused credits when this notice was prepared','Créditos não utilizados na emissão deste aviso'),p.remaining_credits],
      [t('Order','Pedido'),p.package_id]);
    paragraphs.push(lead);links.push(credits);
  }else if(id==='balance'){
    if(Number.isSafeInteger(p.remaining_credits)&&p.remaining_credits>=0)
      facts.push([t('Credits remaining when this notice was prepared','Saldo de aulas na emissão deste aviso'),p.remaining_credits]);
    paragraphs.push(lead);links.push(credits);
  }
  else if(id==='submission'||id==='feedback'){
    paragraphs.push(lead);
    if(id==='feedback'&&(p.assigned||/homework|tarefa/i.test(raw)))paragraphs.push(t('Your teacher has also set homework. Send your answer in Campus.','Há também uma tarefa para esta aula. Envie a resposta pelo Campus.'));
    links.push(campus);
    cta=id==='feedback'?t('Read feedback','Ler feedback'):t('Review homework','Revisar tarefa');
  }else if(family==='booking'&&record.rule!=='library'){
    const start=Date.parse(p.starts_at),end=Date.parse(p.ends_at);
    let when;
    if(p.zone&&Number.isFinite(start)&&end>start)try{
      const fmt=(options,d)=>new Intl.DateTimeFormat(pt?'pt-BR':'en-GB',{timeZone:p.zone,...options}).format(d);
      when=fmt({dateStyle:'long',timeStyle:'short'},start)+' – '+fmt({timeStyle:'short'},end);
    }catch { /* Keep the database-localised time for older records. */ }
    if(!when||!p.teacher||!p.programme)fallback();
    else{
      facts.push([t('Lesson time','Horário da aula'),when],[t('Time zone','Fuso horário'),p.zone+' · '+Math.round((end-start)/60000)+' min'],
        [t('Teacher','Docente'),p.teacher],[t('Programme','Curso'),Object.hasOwn(programmes,p.programme)?local(programmes[p.programme],pt):String(p.programme).replaceAll('-',' ')]);
      paragraphs.push(lead);
      if(!id.endsWith('cancelled')){
        if(id.startsWith('teacher_')){links.push(campus);cta=t('Open teaching diary','Abrir agenda docente');}
        else {
          const join=actionFor(p.join_url||'',pt)&&p.join_url.includes('#join=')?p.join_url:
            urls.findLast(u=>u.includes('#join='));
          links.push(join||campus);
          const claim=urls.findLast(u=>u.includes('#claim='));
          if(claim){paragraphs.push(t('Link this lesson to your verified account within 48 hours.','Vincule a aula à sua conta verificada em até 48 horas.'));links.push(claim);}
        }
      }
    }
  }else if(['enquiry','staff_enquiry'].includes(id)){
    if(!p.reference)fallback();
    else{paragraphs.push(lead);facts.push([t('Reference','Referência'),p.reference]);}
  }else if(record.rule==='library'&&p.preview===true){
    // These are synthetic review details only. Never use a catalogue number
    // as an event or add an invented ledger entry to a live message.
    paragraphs.push(lead);
    const ref=[t('Example reference','Referência de exemplo'),p.reference];
    const programme=[t('Programme','Curso'),local(programmes[p.programme],pt)];
    if(family==='money'){
      facts.push([t('Purchase value','Valor da compra'),t('USD 125.00','USD 125,00')],ref);
      if(id==='partial_refund')facts.push([t('Refunded','Reembolsado'),t('USD 25.00','USD 25,00')]);
      links.push(credits);
    }else if(family==='booking'){
      facts.push(programme,[t('Teacher','Docente'),p.teacher],[t('Example time','Horário de exemplo'),
        t('15 May 2035, 12:00–13:00','15 de maio de 2035, 12h–13h')+' · '+p.zone]);
      links.push(campus);
    }else if(family==='study'){
      facts.push(programme);
      if(id==='introduction')facts.push([t('Teacher','Docente'),p.teacher]);
      links.push(campus);
    }else if(family==='editorial'){
      paragraphs.push(t('You can stop receiving school letters without changing your lesson reminders.',
        'Você pode deixar de receber as cartas da escola sem alterar os lembretes de aula.'));
      links.push(p.unsubscribe);
    }else if(family==='operations'||family==='personal')facts.push(ref);
  }else paragraphs.push(lead);
  const preheader=(id==='invite'?t('Your invitation to set up Campus.','Seu convite para criar a conta no Campus.'):lead||brand.tagline[pt?'pt-BR':'en']).split(/(?<=[.!?])\s/)[0].slice(0,140);
  const body=[...paragraphs,...links].join('\n\n');
  const html=brandedHtml(subject,body,{family,school,locale:p.locale,preheader,facts,meet,
    classroom_platform:p.classroom_platform,cta,preferences:['booking','study'].includes(family)});
  const text=[subject,...facts.map(([k,v])=>k+' · '+v),body,validMeet(meet)?
    (p.classroom_platform==='google_meet'?'Google Meet · Primary / Principal':'Google Meet · Alternative / Alternativa')+'\n'+meet:'',
    brand.schools[school].name[pt?'pt-BR':'en']+' · '+brand.email,site+(pt?'/pt-br':'')+'/legal/privacy/'].filter(Boolean).join('\n\n');
  return {subject,preheader,html,text};
}
export function forDelivery(key,p,meet){
  return compose(messageKey(key,p),p,meet);
}
export function sample(id,locale,school){
  if(!catalogue.has(id)||!['en','pt-BR'].includes(locale)||!['parent','english','portuguese'].includes(school))
    throw Error('Invalid sample');
  const token='00000000-0000-4000-8000-000000000000';
  const base=site+'/campus/'+(id==='subscription'?'preferences/':'room/')+(locale==='pt-BR'?'?lang=pt':'');
  return compose(id,{locale,school,preview:true,
    unsubscribe:site+'/campus/preferences/'+(locale==='pt-BR'?'?lang=pt':'')+'#unsubscribe='+token,code:'024681',reference:'DEMO-014',package_id:'DEMO-035',cents:12500,quantity:5,
    remaining_credits:3,expires_at:'2035-05-15T15:00:00Z',assigned:true,programme:school==='portuguese'?'celpe':'ielts-preparation',teacher:'Alex · '+(locale==='pt-BR'?'exemplo':'example'),
    starts_at:'2035-05-15T15:00:00Z',ends_at:'2035-05-15T16:00:00Z',zone:'America/Sao_Paulo',
    text:base+(id==='subscription'?'#confirm=':'#join=')+token});
}
