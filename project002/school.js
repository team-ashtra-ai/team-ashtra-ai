'use strict';
const pt = document.documentElement.lang === 'pt-BR';
const t = (a,b) => pt ? b : a;
const picker = document.querySelector('#language');
const calc = document.querySelector('#calculator');
const query = new URLSearchParams(location.search);
if (calc) {
  const box = calc.querySelector('input'), output = calc.querySelector('output');
  const money = n => 'US$' + n.toLocaleString(pt ? 'pt-BR':'en-US');
  const quote = calc.querySelector('a'), base = quote.href;
  const focus = calc.querySelector('select');
  if (focus && [...focus.options].some(o=>o.value===query.get('service'))) focus.value=query.get('service');
  function total() {
    const valid = box.validity.valid;
    quote.href = base;
    picker.href = picker.pathname;
    if (focus && focus.value) {
      quote.href += '&service=' + encodeURIComponent(focus.value);
      picker.href += '?service=' + encodeURIComponent(focus.value);
    }
    if (!valid) {
      output.textContent = t('Choose a whole number within the range.', 'Escolha um número inteiro dentro do intervalo.');
      return;
    }
    const hours = box.valueAsNumber * Number(calc.dataset.week);
    const tuition = hours * Number(calc.dataset.rate);
    const fee = Number(calc.dataset.fee);
    output.textContent = hours + ' h · ' + money(tuition) + t(' tuition',' em aulas') +
      (fee ? '\n' + t('With document fee: ', 'Com taxa de documentação: ') + money(tuition+fee) : '');
    quote.href += '&units=' + box.value;
    picker.href += (focus && focus.value ? '&':'?') + 'units=' + box.value;
  }
  if (/^[0-9]{1,3}$/.test(query.get('units'))) box.value=query.get('units');
  box.addEventListener('input',total);
  if(focus) focus.addEventListener('change',total);
  total();
}
const timer=document.querySelector('.timer');
if (timer) {
  timer.hidden=false;
  const display=timer.querySelector('output'), length=timer.querySelector('select');
  const start=timer.querySelector('#start'), announcement=timer.querySelector('[role=status]');
  let remaining, until, interval;
  function tick() {
    if (interval) remaining=Math.max(0,Math.ceil((until-performance.now())/1000));
    display.textContent=String(Math.floor(remaining/60)).padStart(2,'0')+':'+String(remaining%60).padStart(2,'0');
    if (!remaining) {stop();announcement.textContent=t('Time is up.','Tempo esgotado.');}
  }
  function stop() {
    clearInterval(interval);
    interval=null;
    start.textContent=remaining===0?t('Restart','Reiniciar'):t('Start','Iniciar');
  }
  function reset() { announcement.textContent='';remaining=Number(length.value);stop();tick(); }
  start.onclick=()=>{
    if (interval) {tick();stop();return;}
    if (!remaining) reset();
    until=performance.now()+remaining*1000;
    interval=setInterval(tick,200);
    start.textContent=t('Pause','Pausar');
  };
  timer.querySelector('#reset').onclick=length.onchange=reset;
  reset();
}

const form=document.querySelector('form');
if (form) {
  const fields=form.elements;
  const field=n=>fields.namedItem(n);
  const status=form.querySelector('[role=status]');
  const submit=form.querySelector('[type=submit]');
  const school=document.documentElement.dataset.school;
  const key='ashtra.v1.'+school+location.pathname.replace(/^\/pt-br\//,'/');
  const isLocal=location.hostname==='127.0.0.1' && form.dataset.transport==='synthetic';
  const connected=form.dataset.transport==='hq';
  const permitted=['https://ash-tra.com','https://www.ash-tra.com'].includes(location.origin);
  const review=form.querySelector('#draft-review');
  function invalidate(){
    review.hidden=true;
    review.querySelector('dl').replaceChildren();
    status.textContent='';
  }
  function reviewDraft(){
    invalidate();
    for (const el of fields) {
      if (!el.name || el.disabled || el.type==='checkbox' || !el.value.trim()) continue;
      const key=document.createElement('dt');
      const value=document.createElement('dd');
      key.textContent=el.labels[0].firstChild.textContent;
      value.textContent=el.tagName==='SELECT' ? el.selectedOptions[0].textContent : el.value;
      review.querySelector('dl').append(key,value);
    }
    review.hidden=false;
    status.textContent=t('Draft only. Nothing has been sent.','Apenas um rascunho. Nada foi enviado.');
  }
  form.addEventListener('input',invalidate);
  const options={
    'ielts-speaking':t('Target and exam date','Meta e data da prova'),
    'ielts-writing':t('Test version, target and date','Versão, meta e data da prova'),
    'interview-preparation':t('Interview context','Contexto da entrevista'),
    'academic-writing':t('Study stage and writing goal','Etapa acadêmica e objetivo de escrita'),
    'university-applications':t('Programme and deadline','Curso e prazo'),
    'advanced-communication':t('Conversation or professional goal','Objetivo de conversação ou profissional')
  };
  const choose=(n,v)=>{ if([...field(n).options].some(o=>o.value===v)) field(n).value=v; };
  let busy=false, attempt=null, previous=null;
  function update(clear=false){
    const detail=field('detail');
    const label=school==='english' ? options[field('service').value] :
      field('documents').value==='yes' ? t('Type of school document','Tipo de documento escolar') : '';
    detail.parentNode.hidden=detail.disabled=!label;
    if (!label || clear) detail.value='';
    if (label) detail.parentNode.firstChild.textContent=label+t(' (optional)',' (opcional)');
    const accurate=field('accurate');
    accurate.required=field('intent').value==='application';
    accurate.disabled=accurate.parentElement.hidden=!accurate.required;
    if (!accurate.required) accurate.checked=false;
  }
  function initial() {
    choose('intent',form.dataset.intent);
    if (form.dataset.intent==='contact') choose('intent',query.get('intent'));
    choose('service',query.get('service'));
    const units=Number(query.get('units'));
    const allowed=school==='english'?units>=1&&units<=100:units>=12&&units<=50;
    if (field('intent').value==='quote' && allowed && /^[0-9]{1,3}$/.test(query.get('units')))
      field('goal').value=t('Quote for ','Orçamento para ')+query.get('units')+(school==='english'?t(' hours',' horas'):t(' weeks',' semanas'));
    update();
  }
  initial();
  const names=['name','email','goal','window','intent','service','documents','detail'];
  function draft(){return Object.fromEntries(names.filter(n=>field(n)&&!field(n).disabled).map(n=>[n,field(n).value]));}
  function drop(){try{sessionStorage.removeItem(key);}catch{}}
  try {
    const saved=JSON.parse(sessionStorage.getItem(key));
    drop();
    if (saved && Date.now()-saved.time<60000) {
      for (const n of names) if(field(n)&&typeof saved.data[n]==='string') field(n).value=saved.data[n];
      update();
    }
  } catch {}
  picker.addEventListener('click',e=>{
    if (busy) {e.preventDefault();return;}
    try {sessionStorage.setItem(key,JSON.stringify({time:Date.now(),data:draft()}));}
    catch {if(!confirm(t('Storage unavailable. Leave this draft?','Armazenamento indisponível. Descartar o rascunho?'))) e.preventDefault();}
  });
  form.addEventListener('change',e=>{invalidate();update(['service','documents'].includes(e.target.name));});
  form.addEventListener('reset',()=>{invalidate();drop();attempt=previous=null;status.textContent='';setTimeout(()=>{choose('intent',form.dataset.intent);update();},0);});
  submit.disabled=false;
  status.textContent='';
  if(connected) {
    submit.textContent=t('Send request','Enviar pedido');
    if(!permitted) {
      submit.disabled=true;
      status.textContent=t('Sending is disabled on this domain.','Envio desativado neste domínio.');
    }
  }
  if(isLocal) submit.textContent=t('Save locally for testing','Salvar no teste local');
  form.addEventListener('submit',async e=>{
    e.preventDefault();
    if(busy||!form.reportValidity())return;
    if(!isLocal && !connected){reviewDraft();return;}
    if(connected && !permitted)return;
    const proof=connected && field('cf-turnstile-response')?.value;
    if(connected && !proof) {
      status.textContent=t('Complete the security check or contact us by email.','Conclua a verificação ou entre em contato por e-mail.');
      return;
    }
    const data={...draft(),locale:document.documentElement.lang,privacy:field('privacy').checked,
      accurate:field('accurate').checked};
    if(previous!==JSON.stringify(data)) {attempt=crypto.randomUUID();previous=JSON.stringify(data);}
    busy=true;
    const controls=[...fields].filter(x=>!x.disabled);
    controls.forEach(c=>c.disabled=true);
    status.textContent=t('Saving…','Salvando…');
    try {
      if(connected) {
        const code=await submitToSchool(school,{...data,id:attempt},proof);
        if(code===202){
          const ref=attempt;
          form.reset();
          status.textContent=t('Request received for review. No booking or admission is confirmed. Reference ','Pedido recebido para análise. Aguarde a confirmação de horário ou admissão. Referência ')+ref;
        } else {
          status.textContent=code===403 ? t('Repeat the security check.','Repita a verificação.') :
            t('Check your details and shorten your message.','Revise os dados e reduza a mensagem.');
        }
        return;
      }
      const response=await fetch(form.action,{method:'POST',headers:{'Content-Type':'application/json'},
        body:JSON.stringify({...data,id:attempt}),signal:AbortSignal.timeout(10000)});
      if (response.status===422){status.textContent=t('Check your details. Use an @example.org address.', 'Revise os dados e use um endereço @example.org.');return;}
      const result=await response.json();
      if(response.status!==202 || result.id!==attempt || result.stored!==true) throw Error();
      form.reset();
      status.textContent=t('Saved locally for testing. No email, appointment or enrolment has been confirmed.','Salvo localmente para teste. Nenhum e-mail, agendamento ou matrícula foi confirmado.');
    } catch {
      status.textContent=t('Could not confirm a save. Keep the same details and retry.','Não foi possível confirmar. Tente de novo com os mesmos dados.');
    } finally {
      busy=false;controls.forEach(c=>c.disabled=false);update();
      if(connected) window.turnstile?.reset();
    }
  });
}

// Filter the original wording in this page only. Without JavaScript every entry is readable.
const filters = document.querySelector('#review-filters');
if (filters) {
  const input = filters.querySelector('input'), language = filters.querySelector('#review-language');
  const topic = filters.querySelector('#review-topic');
  const output = filters.querySelector('output'), more = document.querySelector('#more-reviews');
  const fold = value => value.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/[‘’]/g,"'");
  const rows = Array.from(document.querySelectorAll('#review-list figure'), node => ({
    node, lang:node.querySelector('blockquote').lang, topics:node.dataset.topics.split(' '),
    words:fold(node.querySelector('bdi').textContent+' '+node.querySelector('blockquote').textContent)
  }));
  const step = 12;
  let limit = step;
  function show(extend=false) {
    const terms = fold(input.value).trim().split(/\s+/);
    const previous = limit;
    limit = extend ? previous+step : step;
    let count=0, firstNew;
    for (const {node,lang,words,topics} of rows) {
      const match = (!language.value || language.value===lang) && (!topic.value || topics.includes(topic.value)) && terms.every(term=>words.includes(term));
      node.hidden = !match || count>=limit;
      if (match && extend && count===previous) firstNew=node;
      if (match) count++;
    }
    more.hidden = count<=limit;
    const label = count===1 ? t('review','avaliação') : t('reviews','avaliações');
    const total = count>limit ? limit+t(' of ',' de ')+count : count;
    output.textContent = count ? total+' '+label : t('No matching reviews.','Nenhuma avaliação encontrada.');
    if (firstNew) {
      firstNew.focus({preventScroll:true});
      firstNew.scrollIntoView({block:'start'});
    }
  }
  input.addEventListener('input',()=>show());
  language.addEventListener('change',()=>show());
  topic.addEventListener('change',()=>show());
  filters.querySelector('button').addEventListener('click',()=>{
    input.value=language.value=topic.value='';
    show();
    input.focus();
  });
  more.addEventListener('click',()=>show(true));
  show();
  filters.hidden=false;
}

// Make a week link work even when its term is collapsed.
function revealSection() {
  const anchor=location.hash.slice(1);
  if (!anchor) return;
  const target=document.getElementById(anchor);
  if(!target) return;
  if (picker && !calc && !form && /^([a-z0-9-]+)$/.test(anchor)) picker.hash=anchor;
  const panel=target.closest('details');
  if(panel) {panel.open=true;target.scrollIntoView();}
}
window.addEventListener('hashchange',revealSection);
revealSection();
