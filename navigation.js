(() => {
  const head = document.querySelector('.at-head');
  if (!head) return;
  const br = document.documentElement.lang === 'pt-BR';
  document.querySelectorAll('[data-copyright-year]').forEach(node => {
    node.textContent = String(new Date().getFullYear());
  });
  // Preserve only public form context when switching languages.
  for (const link of head.querySelectorAll('.read-language')) {
    const url = new URL(link.href);
    const query = new URLSearchParams(location.search);
    for (const key of ['intent','service','day','hour','focus','units','topic','school','q']) {
      if (query.has(key)) url.searchParams.set(key,query.get(key));
    }
    link.href = url.href;
  }
  const bar = head.querySelector('.at-alert');
  if (bar) {
    const {id,start,expiry} = bar.dataset;
    const key = 'ashtra.notice.' + id;
    let dismissed = false;
    try { dismissed = sessionStorage.getItem(key) === '1'; } catch {}
    bar.hidden = dismissed || (start && !(Date.parse(start) <= Date.now())) ||
      (expiry && !(Date.parse(expiry) > Date.now())) || false;
    bar.querySelector('button').onclick = () => {
      bar.hidden = true;
      try { sessionStorage.setItem(key,'1'); } catch {}
      head.querySelector('.at-util a').focus();
    };
  }
  const menu = head.querySelector('#at-menu');
  const toggle = head.querySelector('.at-toggle');
  if (menu && !menu.querySelector('.at-mobile-whatsapp')) {
    const whatsapp = document.createElement('a');
    whatsapp.className = 'at-mobile-whatsapp';
    whatsapp.href = 'https://wa.me/5543991324028';
    whatsapp.target = '_blank';
    whatsapp.rel = 'noopener';
    whatsapp.textContent = 'WhatsApp';
    const contact = menu.querySelector('.at-mobile-contact');
    menu.insertBefore(whatsapp, contact || null);
  }
  const small = matchMedia('(max-width:74rem)');
  const boxes = [...head.querySelectorAll('details')];
  const close = except => boxes.forEach(box => { if (box !== except) box.open = false; });
  function display(expanded) {
    close();
    toggle.hidden = !small.matches;
    toggle.setAttribute('aria-expanded', String(expanded));
    menu.hidden = small.matches && !expanded;
    toggle.textContent = expanded ? (br ? 'Fechar' : 'Close') : 'Menu';
  }
  display(false);
  small.addEventListener('change', () => display(false));
  toggle.onclick = () => display(menu.hidden);
  for (const box of boxes) {
    box.addEventListener('toggle', () => { if (box.open) close(box); });
  }
  for(const a of document.querySelectorAll('.at a[href^="/"]')) {
    if(a.pathname === location.pathname) a.setAttribute('aria-current','page');
  }
  for(const event of ['click','focusin']) document.addEventListener(event, e => {
    if (!head.contains(e.target)) display(false);
    else close(e.target.closest('details'));
  });
  head.addEventListener('keydown', e => {
    const box = e.target.closest('details');
    if(e.key === 'Escape'){
      const open = boxes.find(d => d.open);
      if(open){open.open = false;open.querySelector('summary').focus();}
      else if(small.matches){display(false);toggle.focus();}
      return;
    }
    if (!['ArrowDown','ArrowUp','ArrowLeft','ArrowRight'].includes(e.key)) return;
    const vertical = ['ArrowDown','ArrowUp'].includes(e.key);
    if (vertical && box && !box.open) box.open = true;
    const root = vertical && box ? box : head;
    const stops = [...root.querySelectorAll('summary,button,a')].filter(x => x.getClientRects().length && (vertical || !x.closest('details') || x.tagName==='SUMMARY'));
    const index = stops.indexOf(e.target);
    if(index < 0 || !stops.length) return;
    e.preventDefault();
    stops[(index + (['ArrowDown','ArrowRight'].includes(e.key) ? 1 : -1) + stops.length) % stops.length].focus();
  });
})();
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
  const icon='/assets/icons/circle-help.svg';
  const shell=document.createElement('div'); shell.className='edbot-shell';
  shell.innerHTML=`<button class="edbot-launch" type="button" aria-controls="edbot" aria-expanded="false" aria-label="${T.open}"><img src="${icon}" alt=""></button><section class="edbot-panel" id="edbot" role="dialog" aria-label="${T.title}" aria-modal="false" hidden><header class="edbot-header"><img src="${icon}" alt=""><strong>${T.title}</strong><button class="edbot-close" type="button" aria-label="${T.close}">×</button></header><div class="edbot-content"><p class="edbot-intro"></p><nav class="edbot-topics" aria-label="${T.topics}"></nav><div class="edbot-answer" aria-live="polite"></div><a class="edbot-cta" href="${pt?'/pt-br/contact/':'/contact/'}">${T.cta}</a><form class="edbot-form"><label class="edbot-sr" for="edbot-question">${T.placeholder}</label><input id="edbot-question" name="question" maxlength="300" placeholder="${T.placeholder}" autocomplete="off"><button type="submit">${T.send}</button></form><p class="edbot-privacy">${T.privacy}</p></div></section>`;
  const tools=document.createElement('div');tools.className='ashtra-tools';tools.innerHTML=`<a class="ashtra-tool astra-whatsapp" href="https://wa.me/5543991324028" target="_blank" rel="noopener" aria-label="WhatsApp ASH-TRA"><img src="/assets/icons/whatsapp.svg" alt=""></a><button class="ashtra-tool astra-edbot" type="button" aria-label="${T.open}"><img src="/assets/icons/circle-help.svg" alt=""></button><button class="ashtra-tool astra-top" type="button" aria-label="Back to top"><img src="/assets/icons/arrow-up.svg" alt=""></button>`;document.body.append(tools);shell.classList.add('ashtra-chat');document.body.append(shell);
  const launch=shell.querySelector('.edbot-launch'), panel=shell.querySelector('.edbot-panel'), close=shell.querySelector('.edbot-close'), topics=shell.querySelector('.edbot-topics'), answer=shell.querySelector('.edbot-answer'), form=shell.querySelector('.edbot-form'), input=form.elements.question;
  const toolLauncher=tools.querySelector('.astra-edbot'), menu=document.querySelector('#at-menu'), menuToggle=document.querySelector('.at-toggle');
  let returnToMenu=false;
  launch.hidden=true;
  toolLauncher.setAttribute('aria-controls','edbot');
  toolLauncher.setAttribute('aria-expanded','false');
  toolLauncher.addEventListener('click',()=>{returnToMenu=false;launch.click()});
  tools.querySelector('.astra-top').addEventListener('click',()=>scrollTo({top:0,behavior:'smooth'}));
  if(menu && !menu.querySelector('.at-mobile-guide')){
    const guide=document.createElement('button');
    guide.className='at-mobile-guide';
    guide.type='button';
    guide.textContent=pt?'Abrir o guia ASH-TRA':'Open the ASH-TRA guide';
    guide.addEventListener('click',()=>{
      if(menuToggle && !menu.hidden){menuToggle.click();returnToMenu=true;}
      launch.click();
    });
    menu.insertBefore(guide,menu.querySelector('.at-mobile-whatsapp')||menu.querySelector('.at-mobile-contact')||null);
  }
  shell.querySelector('.edbot-intro').textContent=T.intro;
  const entries=[['course',T.course],['price',T.price],['apply',T.apply],['consult',T.consult],['faq',T.faq],['support',T.support]];
  function show(key){const item=T.answers[key]; if(!item){answer.textContent=T.fallback;return} answer.replaceChildren();const p=document.createElement('p');p.textContent=item[0];const a=document.createElement('a');a.href=item[1];a.textContent=item[2];answer.append(p,a)}
  function match(q){q=q.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase();const groups={course:['course','class','lesson','english','portuguese','portugues','aula','curso','ingles','brasileiro'],price:['price','cost','fee','payment','preco','valor','custo','pagamento','pacote'],apply:['apply','application','admission','enrol','inscri','matric','requisito'],consult:['consult','conversation','talk','conversa','orienta'],contact:['contact','email','speak to','contato','falar','equipe'],faq:['faq','frequent','question','duvida','pergunta'],support:['help','support','student','ajuda','suporte','aluno']};for(const [key,words] of Object.entries(groups))if(words.some(w=>q.includes(w)))return key;return null}
  for(const [key,label] of entries){const b=document.createElement('button');b.type='button';b.textContent=label;b.addEventListener('click',()=>show(key));topics.append(b)}
  function setOpen(value){panel.hidden=!value;launch.setAttribute('aria-expanded',String(value));toolLauncher.setAttribute('aria-expanded',String(value));if(value)input.focus();else if(returnToMenu && menuToggle){returnToMenu=false;menuToggle.click();menu.querySelector('.at-mobile-guide')?.focus()}else toolLauncher.focus()}
  launch.addEventListener('click',()=>setOpen(panel.hidden));close.addEventListener('click',event=>{event.stopPropagation();setOpen(false)});document.addEventListener('keydown',e=>{if(e.key==='Escape'&&!panel.hidden)setOpen(false)});
  form.addEventListener('submit',e=>{e.preventDefault();const q=input.value.trim();if(!q)return;const key=match(q);show(key);if(!key){const a=document.createElement('a');a.href=pt?'/pt-br/contact/':'/contact/';a.textContent=T.cta;answer.append(' ',a)}input.value=''});
})();
