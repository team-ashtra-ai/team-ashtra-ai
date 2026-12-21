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
