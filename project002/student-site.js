(() => {
  const br = document.documentElement.lang === 'pt-BR';
  const text = (en, pt) => br ? pt : en;
  const reset = document.querySelector('[data-reset-notice]');
  if (reset) reset.onclick = () => {
    try {
      sessionStorage.removeItem('ashtra.notice.' + document.querySelector('.at-alert').dataset.id);
      location.reload();
    } catch { reset.textContent = text('Storage is unavailable in this browser','O armazenamento está indisponível neste navegador.'); }
  };
  const route = document.querySelector('#booking-school');
  if(route){
    const focus = document.querySelector('#booking-focus');
    const next = document.querySelector('.planner');
    const teacher = document.querySelector('#booking-teacher');
    const programmes = br ? {
      english: ['IELTS','Universidade e escrita acadêmica','Entrevistas e trabalho','Conversação','Preciso de orientação'],
      portuguese: ['Português cotidiano','Português profissional','CELPE-Bras','Curso intensivo','Preciso de orientação']
    } : {
      english: ['IELTS','University and academic writing','Interviews and work','Conversation','Help me choose'],
      portuguese: ['Everyday Portuguese','Professional Portuguese','CELPE-Bras','Intensive study','Help me choose']
    };
    function carry(){
      const url = new URL(next.href);
      url.pathname = (br ? '/pt-br/' : '/') + route.value + '/contact/';
      url.searchParams.set('focus',focus.value);
      next.href = url.href;
      next.textContent = text('Request this time','Solicitar este horário');
      const lab = route.closest('[data-task]');
      const date = lab.querySelector('input[type=date]');
      const time = lab.querySelector('select:not(#booking-school):not(#booking-focus)');
      for (const link of document.querySelectorAll('.read-language')) {
        const target = new URL(link.href);
        target.searchParams.set('school',route.value);
        target.searchParams.set('programme',focus.selectedIndex);
        target.searchParams.set('day',date.value);
        target.searchParams.set('hour',time.value);
        link.href=target.href;
      }
    }
    function choose(){
      teacher.textContent = route.value === 'english' ? text('Teacher · Ashlyn','Professora · Ashlyn') : text('The Portuguese School will confirm your teacher before you book.','A escola confirma o professor de português antes da reserva.');
      focus.replaceChildren(...programmes[route.value].map(v => new Option(v,v)));
      carry();
    }
    route.onchange = choose;
    focus.onchange = carry;
    const params = new URLSearchParams(location.search);
    if (params.get('school') === 'portuguese') route.value='portuguese';
    choose();
    const lab = route.closest('[data-task]');
    const day = lab.querySelector('input[type=date]');
    const hour = lab.querySelector('select:not(#booking-school):not(#booking-focus)');
    if (/^[0-4]$/.test(params.get('programme'))) focus.selectedIndex=Number(params.get('programme'));
    if (params.has('day')) day.value=params.get('day');
    if ([...hour.options].some(o=>o.value===params.get('hour'))) hour.value=params.get('hour');
    if (day.value) day.dispatchEvent(new Event('input',{bubbles:true}));
    lab.addEventListener('input',carry);
    next.addEventListener('click',e=>{
      if (!new URL(next.href).searchParams.has('day')) {
        e.preventDefault();
        day.setCustomValidity(text('Choose a future weekday.','Escolha um dia útil futuro.'));
        day.reportValidity();
        day.setCustomValidity('');
      }
    });
    carry();
  }
  const form = document.querySelector('#study-request');
  if (form) {
    const focus = new URLSearchParams(location.search).get('focus');
    if(focus && focus.length <= 70 && !form.elements.goal.value) form.elements.goal.value = focus + ' — ';
  }
  const news = document.querySelector('.at-news form');
  if (!news) return;
  const status = news.querySelector('output');
  const submit = news.querySelector('button');
  const mount = news.querySelector('.at-check');
  const failure = text('We couldn’t confirm your request. Please try again or contact the school.','Não foi possível confirmar o pedido. Tente novamente ou fale com a escola.');
  let proof='', widget, busy=false, previous='', id;
  function verify(){
    if (widget !== undefined) return;
    widget = window.turnstile.render(mount, {
      sitekey:news.dataset.key, language:document.documentElement.lang, action:'student_intake',size:'flexible','response-field':false,
      callback:value=>{proof=value;submit.disabled=busy;status.textContent='';},
      'expired-callback':()=>{proof='';submit.disabled=true;status.textContent=text('Please verify again.','Faça a verificação novamente.');},
      'error-callback':()=>{proof='';submit.disabled=true;status.textContent=failure;}
    });
  }
  function start(){
    if(window.turnstile){verify();return;}
    const existing = document.querySelector('script[src*="challenges.cloudflare.com"]');
    const script = existing || document.createElement('script');
    script.addEventListener('load',verify,{once:true});
    script.addEventListener('error',()=>status.textContent=failure,{once:true});
    if(!existing){
      script.src='https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit';
      document.head.append(script);
    }
  }
  news.addEventListener('focusin',start,{once:true});
  news.onsubmit = async event => {
    event.preventDefault();
    if(!proof || busy || !news.reportValidity()) return;
    const fields = Object.fromEntries(new FormData(news));
    const snapshot = JSON.stringify(fields);
    if(previous !== snapshot) {previous=snapshot;id=crypto.randomUUID();}
    busy=submit.disabled=true;
    status.textContent=text('Sending your request…','Enviando seu pedido…');
    try {
      const res = await fetch('https://girhytnjqizlklfpynkk.supabase.co/functions/v1/intake',{
        method:'POST',credentials:'omit',redirect:'error',headers:{'Content-Type':'application/json'},
        body:JSON.stringify({submission_id:id,source:'interest',fields,turnstile_token:proof}),
        signal:AbortSignal.timeout(20000)
      });
      if(res.status!==202 || (await res.json()).ok!==true) throw Error('No receipt');
      status.textContent=text('Thank you. The school received your request for email updates.','Recebemos seu pedido de novidades por e-mail.');
      previous='';news.reset();
    } catch {status.textContent=failure;}
    finally {busy=false;proof='';window.turnstile.reset(widget);}
  };
})();

/* EdBot: bilingual, local-first navigation and lead guidance for the current site. */
(function(){
  'use strict';
  if(document.getElementById('edbot')) return;
  const pt=document.documentElement.lang.toLowerCase().startsWith('pt');
  const T=pt?{
    title:'EdBot · Guia ASH-TRA', open:'Abrir o guia ASH-TRA', close:'Fechar', intro:'Olá! Posso ajudar você a encontrar informações sobre os cursos de inglês e português brasileiro.', placeholder:'Digite sua dúvida…', send:'Enviar', topics:'Escolha um assunto ou escreva sua pergunta.', course:'Cursos', price:'Valores', apply:'Inscrição', consult:'Primeira conversa', contact:'Contato', faq:'Perguntas frequentes', support:'Ajuda e suporte',
    answers:{course:['A ASH-TRA oferece aulas individuais de inglês e português brasileiro, com opções para diferentes objetivos.','/pt-br/courses/','Ver cursos'],price:['Consulte os valores por hora, pacotes e opções de pagamento.','/pt-br/pricing/','Ver valores'],apply:['Veja os requisitos e as etapas para começar sua inscrição.','/pt-br/admissions/how-to-apply/','Como se inscrever'],consult:['Converse com a equipe sobre seus objetivos e o próximo passo.','/pt-br/consultation/','Marcar primeira conversa'],contact:['Fale com a equipe pelo formulário de contato.','/pt-br/contact/','Ir para contato'],faq:['Encontre respostas sobre aulas, inscrições, pagamentos e suporte.','/pt-br/faq/','Abrir perguntas frequentes'],support:['Acesse ajuda geral ou suporte para alunos.','/pt-br/help/','Abrir ajuda']},fallback:'Ainda não encontrei essa informação. Tente “curso”, “valor”, “inscrição” ou fale com a equipe.',cta:'Fale com a equipe', privacy:'Este guia usa correspondência local no navegador; sua mensagem não é enviada nem armazenada.'
  }:{
    title:'EdBot · ASH-TRA guide', open:'Open the ASH-TRA guide', close:'Close', intro:'Hi! I can help you find information about English and Brazilian Portuguese courses.', placeholder:'Type your question…', send:'Send', topics:'Choose a topic or type your question.', course:'Courses', price:'Prices', apply:'Apply', consult:'First conversation', contact:'Contact', faq:'FAQs', support:'Help and support',
    answers:{course:['ASH-TRA offers individual English and Brazilian Portuguese lessons for a range of goals.','/courses/','Explore courses'],price:['See hourly pricing, lesson packages and payment options.','/pricing/','View prices'],apply:['Review the requirements and steps to begin your application.','/admissions/how-to-apply/','How to apply'],consult:['Talk with the team about your goals and next steps.','/consultation/','Book a first conversation'],contact:['Reach the team through the contact form.','/contact/','Go to contact'],faq:['Find answers about lessons, applications, payments and support.','/faq/','Open FAQs'],support:['Visit general help or student support.','/help/','Open help']},fallback:'I could not find that information yet. Try “course”, “price”, “apply”, or contact the team.',cta:'Contact the team', privacy:'This guide matches topics locally in your browser; your message is not sent or stored.'
  };
  const icon='/assets/icons/edbot.svg';
  const shell=document.createElement('div'); shell.className='edbot-shell';
  shell.innerHTML=`<button class="edbot-launch" type="button" aria-controls="edbot" aria-expanded="false" aria-label="${T.open}"><img src="${icon}" alt=""></button><section class="edbot-panel" id="edbot" role="dialog" aria-label="${T.title}" aria-modal="false" hidden><header class="edbot-header"><img src="${icon}" alt=""><strong>${T.title}</strong><button class="edbot-close" type="button" aria-label="${T.close}">×</button></header><div class="edbot-content"><p class="edbot-intro"></p><nav class="edbot-topics" aria-label="${T.topics}"></nav><div class="edbot-answer" aria-live="polite"></div><a class="edbot-cta" href="${pt?'/pt-br/contact/':'/contact/'}">${T.cta}</a><form class="edbot-form"><label class="edbot-sr" for="edbot-question">${T.placeholder}</label><input id="edbot-question" name="question" maxlength="300" placeholder="${T.placeholder}" autocomplete="off"><button type="submit">${T.send}</button></form><p class="edbot-privacy">${T.privacy}</p></div></section>`;
  document.body.append(shell);
  const launch=shell.querySelector('.edbot-launch'), panel=shell.querySelector('.edbot-panel'), close=shell.querySelector('.edbot-close'), topics=shell.querySelector('.edbot-topics'), answer=shell.querySelector('.edbot-answer'), form=shell.querySelector('.edbot-form'), input=form.elements.question;
  shell.querySelector('.edbot-intro').textContent=T.intro;
  const entries=[['course',T.course],['price',T.price],['apply',T.apply],['consult',T.consult],['faq',T.faq],['support',T.support]];
  function show(key){const item=T.answers[key]; if(!item){answer.textContent=T.fallback;return} answer.replaceChildren();const p=document.createElement('p');p.textContent=item[0];const a=document.createElement('a');a.href=item[1];a.textContent=item[2];answer.append(p,a)}
  function match(q){q=q.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase();const groups={course:['course','class','lesson','english','portuguese','portugues','aula','curso','ingles','brasileiro'],price:['price','cost','fee','payment','preco','valor','custo','pagamento','pacote'],apply:['apply','application','admission','enrol','inscri','matric','requisito'],consult:['consult','conversation','talk','conversa','orienta'],contact:['contact','email','speak to','contato','falar','equipe'],faq:['faq','frequent','question','duvida','pergunta'],support:['help','support','student','ajuda','suporte','aluno']};for(const [key,words] of Object.entries(groups))if(words.some(w=>q.includes(w)))return key;return null}
  for(const [key,label] of entries){const b=document.createElement('button');b.type='button';b.textContent=label;b.addEventListener('click',()=>show(key));topics.append(b)}
  function setOpen(value){panel.hidden=!value;launch.setAttribute('aria-expanded',String(value));if(value)input.focus();else launch.focus()}
  launch.addEventListener('click',()=>setOpen(panel.hidden));close.addEventListener('click',()=>setOpen(false));document.addEventListener('keydown',e=>{if(e.key==='Escape'&&!panel.hidden)setOpen(false)});
  form.addEventListener('submit',e=>{e.preventDefault();const q=input.value.trim();if(!q)return;const key=match(q);show(key);if(!key){const a=document.createElement('a');a.href=pt?'/pt-br/contact/':'/contact/';a.textContent=T.cta;answer.append(' ',a)}input.value=''});
})();
