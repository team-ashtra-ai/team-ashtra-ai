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
    for (const key of ['intent','service','day','hour','focus','units','topic','school','q','programme']) {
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
      const next = [...head.querySelectorAll('.at-accountbar summary,.at-util a')].find(node => node.getClientRects().length);
      next?.focus();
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
    toggle.textContent = expanded ? (document.documentElement.lang==='pt-BR' ? 'Fechar' : 'Close') : 'Menu';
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
    const keys = {
      english:['ielts','academic-writing','interview-preparation','advanced-communication','choose'],
      portuguese:['everyday','professional','celpe','study','choose']
    };
    function carry(){
      const url = new URL(next.href);
      url.pathname = (br ? '/pt-br/' : '/') + route.value + '/contact/';
      url.searchParams.set('programme',keys[route.value][focus.selectedIndex]);
      url.searchParams.delete('focus');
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
    // A select emits input before change. Refresh programmes before deriving keys.
    route.addEventListener('input',choose);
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
    const params=new URLSearchParams(location.search);
    const service=form.elements.service;
    const programme=params.get('programme');
    const index=[...service.options].findIndex(opt=>
      programme ? (opt.dataset.programme || opt.value)===programme : opt.textContent===params.get('focus'));
    if(index>=0){
      service.selectedIndex=index;
      if(index && !form.elements.goal.value) form.elements.goal.value=service.options[index].textContent+' — ';
      service.dispatchEvent(new Event('change',{bubbles:true}));
    }
  }
})();

/* EdBot is a local guide. Only a visitor following a link leaves this page. */
(() => {
  if (document.getElementById('edbot')) return;
  const pt = document.documentElement.lang === 'pt-BR';
  const t = (en, br) => pt ? br : en;
  const path = route => (pt ? '/pt-br' : '') + route;
  const topics = [
    ['price', /pric|cost|fee|payment|how much|preco|valor|custa|custo|pagamento|pacote/,
      t('Tuition', 'Valores'), '/pricing/', t('Calculate tuition', 'Calcular o valor'),
      t('Both schools charge by the hour. Enter your planned hours to see the total.', 'As duas escolas cobram por hora. Informe o número de horas para ver o total.')],
    ['exam', /ielts|celpe|exam|prova/,
      t('Exam prep', 'Provas'), '/examinations/', t('Compare exams', 'Conhecer as provas'),
      t('For English, explore IELTS preparation with Ashlyn. For Portuguese, ask about CELPE-Bras.', 'Para o inglês, conheça a preparação para o IELTS com a Ashlyn. Para o português, consulte a escola sobre o CELPE-Bras.')],
    ['book', /book|schedule|time|slot|availab|horario|agend|disponib|reserv/,
      t('Book a lesson', 'Agendar aula'), '/book/', t('Choose a time', 'Escolher um horário'),
      t('Choose your school and a weekday in Brasília time. The school will confirm availability.', 'Escolha a escola e um dia útil, no horário de Brasília. A escola vai confirmar a disponibilidade.')],
    ['apply', /apply|application|admission|enrol|inscri|matric|requisito|admiss/,
      t('Admissions', 'Matrícula'), '/admissions/how-to-apply/', t('How to apply', 'Como se inscrever'),
      t('Start with your study goal, preferred dates and any documents you need from the school.', 'Comece pelo seu objetivo, as datas de preferência e os documentos que precisa solicitar à escola.')],
    ['support', /help|support|student|ajuda|suporte|aluno|campus|login/,
      t('Student support', 'Apoio ao aluno'), '/students/support/', t('Find support', 'Buscar atendimento'),
      t('For timetable changes, records or technical help, start with student services.', 'Para mudar um horário, pedir documentos ou resolver problemas técnicos, fale com o atendimento ao aluno.')],
    ['course', /course|class|lesson|english|portugu|aula|curso|ingles|brasileiro/,
      t('Courses', 'Cursos'), '/courses/', t('Explore courses', 'Conhecer os cursos'),
      t('Choose English or Brazilian Portuguese, then look for a goal that fits your plans.', 'Escolha inglês ou português brasileiro e procure uma opção que combine com seus objetivos.')],
    ['consult', /consult|conversation|talk|conversa|orienta/, '', '/consultation/', t('First conversation', 'Primeira conversa'),
      t('A first conversation can help you decide which school and schedule suit you.', 'Uma primeira conversa pode ajudar a escolher a escola e o horário.')],
    ['faq', /faq|frequent|question|duvida|pergunta/, '', '/faq/', t('Read the FAQs', 'Ver perguntas frequentes'),
      t('Find answers about classes, enrolment and school records.', 'Consulte as dúvidas sobre aulas, matrícula e documentos.')],
    ['contact', /contact|email|speak to|contato|falar|equipe/, '', '/contact/', t('Contact the school', 'Falar com a escola'),
      t('Choose a school to send your question directly to the team.', 'Escolha uma escola para enviar sua dúvida à equipe.')]
  ];
  const openLabel = t('Open EdBot', 'Abrir EdBot');
  const topLabel = t('Back to top', 'Voltar ao início');
  const tools = document.createElement('div');
  tools.className = 'ashtra-tools';
  tools.setAttribute('role','complementary');
  tools.setAttribute('aria-label',t('Quick actions', 'Ações rápidas'));
  tools.innerHTML = `
    <a class="ashtra-tool astra-whatsapp" href="https://wa.me/5543991324028" target="_blank" rel="noopener" aria-label="WhatsApp ASH-TRA" title="WhatsApp"></a>
    <button class="ashtra-tool astra-edbot" type="button" aria-label="${openLabel}" title="${openLabel}" aria-controls="edbot" aria-haspopup="dialog" aria-expanded="false"></button>
    <button class="ashtra-tool astra-top" type="button" aria-label="${topLabel}" title="${topLabel}"></button>`;
  const panel = document.createElement('dialog');
  panel.id = 'edbot';
  panel.className = 'edbot-panel';
  panel.setAttribute('aria-labelledby','edbot-name');
  panel.innerHTML = `
    <div class="edbot-header">
      <img src="/assets/brand/ash-tra-logo.png" width="36" height="36" alt="">
      <strong id="edbot-name">EdBot <span>ASH-TRA</span></strong>
      <button type="button" class="edbot-close" aria-label="${t('Close', 'Fechar')}" autofocus>×</button>
    </div>
    <div class="edbot-content">
      <h2>${t('How can I help?', 'Como posso ajudar?')}</h2>
      <div class="edbot-topics"></div>
      <div class="edbot-answer" aria-live="polite" aria-atomic="true"></div>
      <form class="edbot-form" method="dialog">
        <label for="edbot-question">${t('Ask EdBot', 'Pergunte ao EdBot')}</label>
        <div><input id="edbot-question" name="question" maxlength="300" required autocomplete="off"
          placeholder="${t('Try “IELTS” or “prices”', 'Digite “IELTS” ou “valores”')}">
        <button type="submit">${t('Ask', 'Enviar')}</button></div>
      </form>
      <p class="edbot-privacy">${t('EdBot looks up topics on this device. Your question stays here.', 'O EdBot busca assuntos neste aparelho. Sua pergunta fica aqui.')}</p>
      <a class="edbot-cta" href="${path('/contact/')}">${t('Contact the school','Falar com a escola')} <span aria-hidden="true">→</span></a>
    </div>`;
  document.body.append(tools, panel);
  const launcher = tools.querySelector('.astra-edbot');
  const answer = panel.querySelector('.edbot-answer');
  const choices = panel.querySelector('.edbot-topics');
  const form = panel.querySelector('form');
  const input = form.elements.question;

  function show(topic) {
    for (const button of choices.children) {
      button.setAttribute('aria-pressed', String(button.dataset.topic === topic?.[0]));
    }
    const body = document.createElement('p');
    body.textContent = topic ? topic[5] : t('Try a topic above or ask the school directly.', 'Escolha um assunto acima ou fale com a escola.');
    answer.replaceChildren(body);
    if (topic && topic[0] !== 'contact') {
      const link = document.createElement('a');
      link.href = path(topic[3]);
      link.textContent = topic[4];
      answer.append(link);
    }
    answer.scrollIntoView({block:'nearest'});
  }
  for (const topic of topics) {
    if (!topic[2]) continue;
    const button = document.createElement('button');
    button.type = 'button';
    button.textContent = topic[2];
    button.dataset.topic = topic[0];
    button.setAttribute('aria-pressed','false');
    button.addEventListener('click', () => show(topic));
    choices.append(button);
  }
  form.addEventListener('submit', event => {
    event.preventDefault();
    const q = input.value.trim().normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase();
    if (!q) return;
    show(topics.find(topic => topic[1].test(q)));
    input.value = '';
  });
  launcher.addEventListener('click', () => {
    panel.showModal();
    launcher.setAttribute('aria-expanded','true');
  });
  panel.querySelector('.edbot-close').addEventListener('click', () => panel.close());
  panel.addEventListener('click', event => {
    if (event.target !== panel) return;
    const rect = panel.getBoundingClientRect();
    if (event.clientX < rect.left || event.clientX > rect.right ||
        event.clientY < rect.top || event.clientY > rect.bottom) panel.close();
  });
  panel.addEventListener('close', () => {
    launcher.setAttribute('aria-expanded','false');
    launcher.focus({preventScroll:true});
  });
  tools.querySelector('.astra-top').addEventListener('click', () => {
    document.querySelector('.at-head .at-logo')?.focus({preventScroll:true});
    window.scrollTo({top:0, behavior:matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth'});
  });
})();
