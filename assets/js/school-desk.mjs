import {schoolSummary,notifications,launchCoverage} from './workspace-summary.mjs';
import {dayKey,planner,balances,conflicts,priceOptions} from './student-planner.mjs';
import {navigation, readSection, sectionURL, routeSection, hqViews} from './private-navigation.mjs';
// UI for authenticated school operations. No token or learner data in local storage.
// The existing sign-in handlers provide a session-bound request function.
import { lessonPreference, programmeLabel, focusLabel, readSchedule, getZones } from './lesson-availability.mjs';

const node = (tag, value, cls) => {
  const n = document.createElement(tag);
  if (value != null) n.textContent = value;
  if (cls) n.className = cls;
  return n;
};
const add = (n, ...children) => {
  n.append(...children.filter(Boolean));
  return n;
};
const stack = (...children) => add(node('div', null, 'sd-stack'), ...children);
const row = (...children) => add(node('div', null, 'sd-row'), ...children);
const paragraph = (value) => node('p', value);
function disclosure(title, ...children) {
  return add(node('details', null, 'sd-disclosure'), node('summary', title), ...children);
}
function field(title, name, choices = null, value = '', required = true) {
  const input = node(choices ? 'select' : 'textarea');
  if (choices) for (const [id, label] of choices) input.add(new Option(label, id));
  else {
    input.rows = 3;
    input.maxLength = name === 'answer' ? 8000 : 4000;
  }
  input.name = name;
  input.required = required;
  input.value = value;
  if (choices && input.selectedIndex < 0) input.selectedIndex = 0;
  return add(node('label'), node('span', title), input);
}
function line(title, name, type = 'text', value = '') {
  const input = node('input');
  Object.assign(input, { type, name, value, required: true, maxLength: 254 });
  return add(node('label'), node('span', title), input);
}
const uuid = () => crypto.randomUUID();
const stamp = (date) => new Date(date).toISOString().replace(/[-:]/g, '').split('.')[0] + 'Z';
export function lessonCalendar(lesson, now = Date.now()) {
  const cancel = lesson.status === 'cancelled';
  return [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//ASH-TRA//School//EN',
    'METHOD:' + (cancel ? 'CANCEL' : 'PUBLISH'),
    'BEGIN:VEVENT',
    'UID:' + lesson.id + '@ash-tra.com',
    'SEQUENCE:' + lesson.revision,
    'DTSTAMP:' + stamp(now),
    'DTSTART:' + stamp(lesson.start),
    'DTEND:' + stamp(lesson.end),
    'SUMMARY:ASH-TRA',
    'STATUS:' + (cancel ? 'CANCELLED' : 'CONFIRMED'),
    'END:VEVENT',
    'END:VCALENDAR',
    '',
  ].join('\r\n');
}

// Registration and later edits use the same fields and the same database rules.
export function learningFields(profile, zone, pt) {
  const t = (en, br) => (pt ? br : en);
  const examChoices = [
    ['none', t('No exam goal', 'Sem objetivo de exame')],
    ['IELTS', 'IELTS'], ['CELPE-Bras', 'CELPE-Bras'],
    ['other', t('Another exam', 'Outro exame')],
  ];
  const levelChoices = [
    ['unsure', t('Not sure yet', 'Ainda não sei')],
    ['beginner', t('Beginner', 'Iniciante')],
    ['elementary', t('Elementary', 'Básico')],
    ['intermediate', t('Intermediate', 'Intermediário')],
    ['advanced', t('Advanced', 'Avançado')],
  ];
  const goals = field(t('Learning goals', 'Objetivos de aprendizagem'), 'goals', null, profile.goals || '');
  goals.querySelector('textarea').minLength = 5;
  goals.querySelector('textarea').maxLength = 1000;
  const level = field(t('Current level', 'Nível atual'), 'level', levelChoices, profile.level || 'unsure');
  const exam = field(t('Exam goal', 'Objetivo de exame'), 'exam', examChoices, profile.exam || 'none');
  const examGoal = line(t('Exam or learning requirement', 'Exame ou necessidade de aprendizagem'), 'exam_goal', 'text', profile.exam_goal || '');
  examGoal.querySelector('input').maxLength = 160;
  const timezone = field(t('Time zone', 'Fuso horário'), 'timezone', getZones(profile.timezone || zone).map((z) => [z, z]), profile.timezone || zone);
  const language = field(t('Preferred language', 'Idioma de preferência'), 'language',
    [['en', 'English'], ['pt-BR', 'Português']], profile.language || (pt ? 'pt-BR' : 'en'));
  const detail = examGoal.querySelector('input');
  const choice = exam.querySelector('select');
  function validate(input, min, message) {
    const check = () => input.setCustomValidity(input.required && input.value.trim().length < min ? message : '');
    input.oninput = check;
    return check;
  }
  validate(goals.querySelector('textarea'), 5,
    t('Describe your goal in at least five characters.', 'Descreva seu objetivo com pelo menos cinco caracteres.'))();
  const check = validate(detail, 2,
    t('Add your exam target or requirement.', 'Informe sua meta ou o requisito do exame.'));
  choice.onchange = () => {
    detail.required = choice.value !== 'none';
    detail.disabled = examGoal.hidden = !detail.required;
    check();
  };
  choice.onchange();
  return [goals, level, exam, examGoal, language, timezone];
}

export function learningInput(values) {
  return {
    goals: values.goals.trim(), level: values.level, exam: values.exam,
    exam_goal: (values.exam_goal || '').trim(), language: values.language, timezone: values.timezone,
  };
}

// Derive follow-up from the current server-scoped page. Classroom diagnostics
// cannot mark attendance or publish a teacher's work.
export function lessonFollowUp(l, now, hq = false) {
  if (l.status !== 'confirmed') return null;
  if (l.own && l.published && l.homework && !l.answer) return 'due';
  if (!(l.teaching || hq) || !(Date.parse(l.end) <= Date.parse(now))) return null;
  if (!l.reported && !l.outcome) return 'report';
  if (l.outcome === 'completed' && !l.published) return 'publish';
  if (l.teaching && l.published && l.answer && !l.answerReview?.reviewedAt) return 'submitted';
  return null;
}

// Use the server's effective expiry; a lesson must finish by that instant.
export function packageSlotFits(item, start) {
  if (item.test !== false || !item.expiresAt) return true;
  const proposed = Date.parse(start);
  const expiry = Date.parse(item.expiresAt);
  return Number.isFinite(proposed) && Number.isFinite(expiry) &&
    proposed + 60 * 60 * 1000 <= expiry;
}

export function allocationMinor(amount) {
  if (typeof amount!=='string' || !/^[0-9]{1,9}(?:[.,][0-9]{1,2})?$/.test(amount)) throw Error('Amount');
  const [whole,fraction='']=amount.split(/[.,]/);
  const minor=Number(whole)*100+Number(fraction.padEnd(2,'0'));
  if (minor<1) throw Error('Amount');
  return minor;
}

export function deliveryOutcome(event) {
  if (['delivered','opened','clicked'].includes(event)) return 'delivered';
  if (['bounced','complained','failed','suppressed'].includes(event)) return 'attention';
  if (['queued','scheduled','sent','delivery_delayed'].includes(event)) return 'pending';
  return 'unknown';
}

export function verifiedReturn(order, id) {
  if (!id || !order || typeof order.test !== 'boolean' || order.order !== id ||
      !['pending','credited','review','expired','failed'].includes(order.state)) return null;
  if (order.state === 'pending' && (!Number.isSafeInteger(order.total) || order.total < 50)) return null;
  return order;
}

// Routes choose a view only within the server-confirmed role. Never carry an
// order, lesson ID or personal data in navigation state.
export function workspaceViews(role, hq, office) {
  if (hq && role!=='admin') return [];
  if (hq) return [...hqViews];
  const views = role === 'staff' ? ['lessons','hours','progress','settings']
    : ['lessons','packages','progress','profile','settings'];
  if (role==='learner') views.splice(1,0,'schedule');
  if (['staff','learner'].includes(role)) views.splice(views.indexOf('progress'),0,'materials');
  if (['staff','learner'].includes(role)) views.push('security');
  if (office) views.push('office');
  return views;
}
export function workspaceStart(views, path, requested, previous, payment, hq=false) {
  if (payment && views.includes('packages')) return 'packages';
  if (views.includes(previous)) return previous;
  if (requested === 'credits' && views.includes('packages')) return 'packages';
  if (views.includes(requested)) return requested;
  if (/^\/(payment\/(success|failed)|checkout)\/?$/.test(path) && views.includes('packages')) return 'packages';
  if (/^\/(application|submission|enrolment)\/confirmation\/?$/.test(path) && views.includes('office')) return 'office';
  const routed=routeSection(path,hq?'admin':views.includes('hours')?'staff':'learner',hq);
  if (views.includes(routed)) return routed;
  const portal = /^\/portal\/([a-z-]+)\/?$/.exec(path)?.[1];
  if (['messages','teachers'].includes(portal) && !views.includes('office') && views.includes('settings')) return 'settings';
  const page = {
    materials:'materials', progress:'progress', payments:'packages', invoices:'packages', profile:'profile', settings:'settings',
    courses:'office', schedule:views.includes('schedule')?'schedule':'office', records:'office', attendance:'office', certificates:'office',
    documents:'office', messages:'office', teachers:'office', assessments:'office', assignments:'office',
  }[portal];
  return views.includes(page) ? page : views.includes('overview')?'overview':'lessons';
}
export function upcomingOnPage(lessons, now) {
  return lessons.filter(l => l.status === 'confirmed' && !l.outcome && !l.paymentReview &&
    (!l.calendarState || l.calendarState === 'synced') && Date.parse(l.end) > Date.parse(now) &&
    Number.isFinite(Date.parse(l.start)))
    .sort((a,b) => Date.parse(a.start) - Date.parse(b.start))[0];
}
export async function attachDesk(host, post, pt, hq = false, fileRequest, previous, account) {
  const t = (en, br) => (pt ? br : en);
  const root = node('section', null, 'sd-workspace');
  root.hidden = true;
  host.replaceChildren(root);
  const title = node('h2'),
    tabs = node('nav', null, 'sd-navigation'),
    content = stack(),
    status = node('p', null, 'sd-status');
  title.id = 'sd-heading';
  title.tabIndex = -1;
  root.setAttribute('aria-labelledby', title.id);
  tabs.setAttribute('aria-label', hq ? 'ASH-TRA HQ' : 'Campus');
  content.classList.add('sd-content');
  // HQ does not have a course office; use null so optional chaining is safe.
  const office = hq ? null : document.getElementById('course-office');
  const permitted = role => workspaceViews(role, hq, office && !office.hidden);
  status.setAttribute('role', 'status');
  const locale = pt ? 'pt-BR' : 'en-GB';
  let zone = Intl.DateTimeFormat().resolvedOptions().timeZone || 'America/Sao_Paulo';
  const date = (value) =>
    new Intl.DateTimeFormat(locale, { dateStyle: 'medium', timeStyle: 'short', timeZone: zone }).format(
      new Date(value),
    );
  const money = (amount, currency = 'USD') =>
    new Intl.NumberFormat(locale, { style: 'currency', currency }).format(amount / 100);
  const rpc = (action, input = {}) =>
    post('/rest/v1/rpc/ashtra_school_desk', { p_action: action, p_input: input });
  let data,
    page = 0,
    busy = false,
    view = 'lessons',
    run = 0;
  const entry = new URL(location.href).searchParams;
  const creditsEntry = !hq && entry.get('view') === 'credits';
  function readPreference(query) {
    const clean=new URLSearchParams(lessonPreference(query));
    if (!clean.size) return null;
    zone=clean.get('zone') || zone;
    return {teacher:clean.get('teacher'),programme:clean.get('programme'),
      start:Date.parse(clean.get('start')),focus:clean.get('focus')};
  }
  let preferred = creditsEntry ? readPreference(entry) : null;
  // Persist only validated public timetable coordinates, never an order or a learner record.
  const choiceKey='ashtra.timetable';
  function preferenceQuery() {
    if(!preferred)return '';
    return lessonPreference(new URLSearchParams({view:'credits',teacher:preferred.teacher,
      zone,focus:preferred.focus||'',programme:preferred.programme,start:new Date(preferred.start).toISOString()}));
  }
  function syncPreference() {
    const url=new URL(location.href);
    for(const key of ['teacher','programme','start','focus','zone'])url.searchParams.delete(key);
    for(const [key,value] of new URLSearchParams(preferenceQuery()))url.searchParams.set(key,value);
    history.replaceState(history.state,'',url);
  }
  const available = () => host.contains(root);
  let updateNavigation, pendingBack=false;
  async function changeSection(key, push=true, destination) {
    if (!data || !permitted(data.role).includes(key)) return;
    if (push && updateNavigation && key!==view) {
      const pane=destination || office?.querySelector('#tabs [aria-pressed=true]')?.dataset.pane;
      history.pushState(history.state,'',sectionURL(location.href,key,pane,data.role,hq));
    }
    if (view===key && (key==='office'||content.childElementCount)) {
      updateNavigation?.();
      title.focus();
      return;
    }
    view=key;
    await draw();
    if (available()) title.focus();
  }
  function restoreSection() {
    if (!data || !available()) return;
    if (busy) {pendingBack=true;return;}
    const choices=permitted(data.role);
    const url=new URL(location.href);
    const key=readSection(url,choices) || routeSection(url.pathname,data.role,hq) || workspaceStart(choices,url.pathname,url.searchParams.get('view'),null,returned,hq);
    task(()=>changeSection(key,false));
  }
  async function task(fn) {
    if (busy || !available()) return;
    busy = true;
    status.textContent = t('Please wait…', 'Aguarde…');
    root.setAttribute('aria-busy', 'true');
    try {
      await fn();
      if (available() && status.textContent === t('Please wait…', 'Aguarde…')) status.textContent = '';
    } catch {
      if (available())
        status.textContent = t(
          'We couldn’t complete that action. Refresh to check the current record, or contact the school.',
          'Não foi possível concluir. Atualize para conferir o registro ou fale com a escola.',
        );
    } finally {
      busy = false;
      root.removeAttribute('aria-busy');
      if (pendingBack) {pendingBack=false;restoreSection();}
    }
  }
  function btn(text, fn, secondary = false) {
    const b = node('button', text, secondary ? 'sd-secondary' : 'sd-primary');
    b.type = 'button';
    b.onclick = () =>
      task(async () => {
        b.disabled = true;
        try {
          await fn();
        } finally {
          b.disabled = false;
        }
      });
    return b;
  }
  function form(fields, label, handler) {
    const send = node('button', label, 'sd-primary');
    send.type = 'submit';
    const f = add(node('form', null, 'sd-stack'), ...fields, send);
    f.onsubmit = (e) => {
      e.preventDefault();
      task(async () => {
        send.disabled = true;
        try {
          await handler(Object.fromEntries(new FormData(f)));
        } finally {
          send.disabled = false;
        }
      });
    };
    return f;
  }
  // Scoped to this signed-in desk. Never serialise private lesson drafts into
  // browser storage, a URL, or a different lesson's form.
  const drafts = new Map();
  let nextStep;
  function lessonForm(l, action, fields, label, submit) {
    const key = [l.id, l.revision, action].join('/');
    const f = form(fields, label, submit);
    const saved = drafts.get(key);
    const inputs = [...f.querySelectorAll('textarea,select')];
    for (const input of inputs) {
      if (saved && Object.hasOwn(saved, input.name)) input.value = saved[input.name];
    }
    const remember = () => drafts.set(key, Object.fromEntries(inputs.map(x => [x.name, x.value])));
    f.oninput = f.onchange = remember;
    if (saved) {
      const reset = btn(t('Discard unsaved changes', 'Descartar alterações não salvas'), async () => {
        drafts.delete(key);
        await draw();
      }, true);
      f.append(paragraph(t('Unsaved changes in this session', 'Alterações não salvas nesta sessão')), reset);
    }
    return f;
  }
  async function save(action, input) {
    await rpc(action, input);
    if (['report','publish','answer'].includes(action)) {
      const current = data.lessons.find(l => l.id === input.id);
      drafts.delete([input.id,current?.revision,action].join('/'));
      if (action === 'report' && input.outcome === 'completed') {
        followFilter = '';
        nextStep = {lesson:input.id, action:'publish'};
      }
    }
    // The transaction queues each credit booking revision for Google, including cancellations.
    await refresh();
    if (available() && words[action]) status.textContent = words[action];
  }
  const words = {
    booked: t('Booked', 'Agendadas'),
    overdue: t('Reports due', 'Avaliações pendentes'),
    pending: t('Awaiting confirmation', 'Confirmação pendente'),
    withdrawn: t('Unsubscribed', 'Inscrições canceladas'),
    suppressed: t('Blocked', 'Bloqueados'),
    confirmed: t('Confirmed', 'Confirmada'),
    held: t('On hold', 'Em espera'),
    expired: t('Expired', 'Expirada'),
    cancelled: t('Cancelled', 'Cancelada'),
    completed: t('Completed', 'Concluída'),
    absent: t('Absent', 'Ausente'),
    incomplete: t('Incomplete', 'Incompleta'),
    technical: t('Technical issue', 'Problema técnico'),
    new: t('New', 'Novo'),
    contacted: t('Contacted', 'Respondido'),
    waiting: t('Awaiting reply', 'Aguardando resposta'),
    resolved: t('Resolved', 'Resolvido'),
    scheduled: t('Scheduled', 'Agendada'),
    draft: t('Draft', 'Rascunho'),
    sending: t('Sending', 'Enviando'),
    sent: t('Sent', 'Enviada'),
    failed: t('Failed', 'Falhou'),
    approved: t('Approved', 'Aprovada'),
    report: t('Assessment saved', 'Avaliação salva'),
    publish: t('Feedback published', 'Feedback publicado'),
    assign: t('Assignment changed', 'Vínculo alterado'),
    follow: t('Contact updated', 'Contato atualizado'),
    staff: t('Staff access', 'Acesso da equipe'),
    teacher_invite: t('Teacher invitation prepared', 'Convite para professor preparado'),
    answer: t('Homework submitted', 'Tarefa entregue'),
    claim: t('Booking linked', 'Agendamento vinculado'),
    redeem: t('Credit used', 'Crédito usado'),
    set_platform: t('Lesson platform updated','Plataforma da aula atualizada'),
    move: t('Lesson moved', 'Aula remarcada'),
    cancel: t('Lesson cancelled', 'Aula cancelada'),
    extend_package: t('Package validity extended', 'Validade do pacote prorrogada'),
    request_withdrawal: t('Withdrawal request received', 'Pedido de arrependimento recebido'),
    handle_withdrawal: t('Withdrawal case reviewed', 'Solicitação revisada'),
    restore_service_credit: t('Lesson credit restored', 'Crédito de aula restituído'),
    sandbox_lesson: t('Immediate sandbox lesson prepared','Aula de teste imediata preparada'),
  };
  const choices = (keys) => keys.map((k) => [k, words[k] || k]);
  const closedTestRefund = item => item.test === true && item.testRefundClosed === true;
  const reviewTag = item => tag(closedTestRefund(item)
    ? t('Test payment fully refunded', 'Pagamento de teste reembolsado integralmente')
    : t('Payment under review', 'Pagamento em análise'));
  const testLabel = t('Test only · No real charge', 'Teste · Sem cobrança real');
  const tag = (s) => node('span', s, 'sd-tag');
  function printReceipt(item) {
    const panel = stack(
      node('h2', 'ASH-TRA'),
      item.test ? tag(testLabel) : null,
      node('h3', t('Payment receipt', 'Comprovante de pagamento')),
      paragraph('Ashlyn A Merrigan Cursos · CNPJ 46.304.161/0001-70'),
      paragraph('Native Ielts · Londrina/PR, Brasil · ashtra.hq@gmail.com'),
      paragraph(item.name),
      paragraph(item.teacher),
      paragraph(date(item.paid) + ' · ' + zone),
      paragraph(item.purchase || item.id),
      paragraph(
        (item.quantity || 1) +
          ' × ' +
          money((item.total || item.amount) / (item.quantity || 1), item.currency),
      ),
      node('strong', money(item.total || item.amount, item.currency)),
      paragraph(t('Payment acknowledgement only; not a fiscal invoice.', 'Este comprovante não é uma nota fiscal.')),
    );
    panel.classList.add('sd-receipt');
    document.body.append(panel);
    document.body.classList.add('sd-printing');
    try {
      window.print();
    } finally {
      document.body.classList.remove('sd-printing');
      panel.remove();
    }
  }
  const receipt = (item) =>
    btn(
      t('Print or save PDF receipt', 'Imprimir ou salvar comprovante em PDF'),
      () => printReceipt(item),
      true,
    );
  function withdrawal(item) {
    if (item.test !== false || !item.purchase) return null;
    const pending = item.withdrawal && !item.withdrawal.handledAt;
    const acknowledged = item.withdrawal?.requestedAt
      ? paragraph(t('Withdrawal request received: ', 'Pedido de arrependimento recebido: ')+date(item.withdrawal.requestedAt)
        + (pending ? t(' · Awaiting school review', ' · Aguardando análise da escola')
          : t(' · Reviewed by the school', ' · Analisado pela escola'))) : null;
    if (hq && data.role === 'admin') {
      if (!pending) return acknowledged;
      const note = field(t('Handling record (no card data)', 'Registro do atendimento (sem dados de cartão)'), 'note');
      note.querySelector('textarea').minLength=5;
      note.querySelector('textarea').maxLength=500;
      return stack(acknowledged,disclosure(t('Record withdrawal handling', 'Registrar atendimento do arrependimento'),
        paragraph(t('Only close this request after communicating the outcome and completing any required remedy. This action does not issue a refund.',
          'Encerre somente após comunicar o resultado e cumprir a medida devida. Esta ação não realiza um reembolso.')),
        form([note], t('Record completed handling', 'Registrar atendimento concluído'),
          v=>save('handle_withdrawal',{id:item.withdrawal.id,note:v.note.trim()}))));
    }
    if (data.role !== 'learner' || pending) return acknowledged;
    const key=uuid();
    return stack(acknowledged,disclosure(t('Request withdrawal from this purchase', 'Solicitar arrependimento desta compra'),
      paragraph(t('This sends your request to the School Office and records when it was received. No reason is required. The school will respond and handle any required refund; this does not itself charge or refund a payment.',
        'Este pedido é encaminhado à secretaria e registra o horário do recebimento. Não é necessário informar o motivo. A escola responderá e tratará eventual reembolso devido; esta ação não cobra nem devolve valores.')),
      btn(t('Submit withdrawal request', 'Enviar pedido de arrependimento'),
        ()=>save('request_withdrawal',{id:item.purchase,key}))));
  }
  function downloadContract(item) {
    return btn(t('Download accepted contract', 'Baixar contrato aceito'), async () => {
      const contract = await rpc('package_contract', {id:item.purchase});
      if (contract?.order_id !== item.purchase || !contract.version || !contract.accepted_at ||
          typeof contract.terms_en !== 'string' || typeof contract.terms_pt_br !== 'string') throw Error('Invalid contract');
      const body = [
        'ASH-TRA — '+contract.version, t('Order: ', 'Pedido: ')+contract.order_id,
        t('Accepted: ', 'Aceito: ')+new Date(contract.accepted_at).toISOString(),
        t('Lessons: ', 'Aulas: ')+contract.quantity,
        t('Total: ', 'Total: ')+money(contract.total_cents,contract.currency),
        '', 'English', contract.terms_en, '', 'Português brasileiro', contract.terms_pt_br,
      ].join('\n');
      const url = URL.createObjectURL(new Blob([body], {type:'text/plain;charset=utf-8'}));
      const a = node('a');
      a.href=url; a.download='ash-tra-contract-'+item.purchase+'.txt';
      document.body.append(a); a.click(); a.remove();
      setTimeout(()=>URL.revokeObjectURL(url),1000);
    }, true);
  }
  function checkPurchase(item) {
    const message=paragraph('');
    message.setAttribute('role','status');
    const states={
      matched:t('Verified','Verificado'), review:t('Review needed','Revisão necessária'),
      unavailable:t('Unavailable','Indisponível'), none:t('No current lesson','Sem aula atual'),
    };
    const read=async(refresh)=>{
      const result=await post('/rest/v1/rpc/ashtra_purchase_check',{p_order:item.purchase,p_refresh:refresh});
      if (!available()) return;
      message.textContent=result.state==='done'
        ? ['Stripe · '+states[result.payment],'Google Calendar · '+states[result.calendar],date(result.checked)].join(' / ')
        : result.state==='pending'
          ? t('Checking the payment and latest booking. Refresh in a moment.','Verificando o pagamento e a última aula. Atualize em instantes.')
          : t('No recent result. Run the check again.','Nenhum resultado recente. Faça a verificação novamente.');
    };
    return disclosure(t('Check payment and booking','Verificar pagamento e agendamento'),
      paragraph(t('Reads the Stripe payment and latest active Google event. This keeps credits and reservations unchanged.',
        'Consulta o pagamento na Stripe e o último evento ativo no Google. Os créditos e as reservas permanecem iguais.')),
      row(btn(t('Run check','Verificar'),()=>read(true)),btn(t('Refresh result','Atualizar resultado'),()=>read(false),true)),message);
  }
  function calendar(l) {
    const link = node('a', t('Apple / Outlook (.ics)', 'Apple / Outlook (.ics)'));
    link.href = 'data:text/calendar;charset=utf-8,' + encodeURIComponent(lessonCalendar(l));
    link.download = 'ASH-TRA.ics';
    if (l.status === 'cancelled') return link;
    const google = node('a', 'Google Calendar');
    google.href =
      'https://calendar.google.com/calendar/render?' +
      new URLSearchParams({
        action: 'TEMPLATE',
        text: 'ASH-TRA',
        dates: stamp(l.start) + '/' + stamp(l.end),
      });
    google.target = '_blank';
    google.rel = 'noopener noreferrer';
    return row(link, google);
  }
  const canBook = item => typeof item.test==='boolean' && !item.paymentReview &&
    Number.isSafeInteger(item.balance) && item.balance>0 && (item.test || !item.expiresAt || Date.parse(item.expiresAt)>Date.parse(data.now));
  function zonePicker() {
    const label=field(t('Time zone','Fuso horário'),'zone',getZones(zone).map(z=>[z,z]),zone);
    label.classList.add('sd-zone');
    label.querySelector('select').onchange=e=>task(async()=>{zone=e.target.value;if(preferred)syncPreference();await draw();});
    return label;
  }
  function timeLabel(value) {
    return new Intl.DateTimeFormat(locale,{hour:'2-digit',minute:'2-digit',timeZone:zone,timeZoneName:'shortOffset'}).format(new Date(value));
  }
  function timetable(rows,render,initial,mode) {
    return planner({rows,render,initial,mode,t,zone,locale,now:data.now,node,add,row,field});
  }
  function slotsFor(schedule,school) {
    return schedule.checked ? schedule.slots.map(s=>({...s,school:s.school||school})) : [];
  }
  function slotEntry(s) {
    return {start:s.starts_at,teacher:s.teacher_id,teacherName:s.teacher_name,school:s.school,slot:s};
  }
  function showCalendar() {
    const events=data.lessons.filter(l=>l.status==='confirmed').map(l=>({
      start:l.start,teacher:l.teacherId||l.teacher,teacherName:l.teacher,school:l.school,lesson:l}));
    const body=stack(),details=stack();
    const showBooked=()=>{
      body.replaceChildren(events.length?timetable(events,({lesson:l})=>row(
        node('strong',timeLabel(l.start)),paragraph(programmeLabel(l.subject,locale)+' · '+l.teacher),
        tag(l.paymentReview?t('Payment under review','Pagamento em análise'):
          l.calendarState && l.calendarState!=='synced'?words.pending:words[l.outcome||l.status]),
        btn(t('View lesson','Ver aula'),()=>{
          const card=lesson(l);
          details.replaceChildren(card);card.tabIndex=-1;card.focus();
        },true)),upcomingOnPage(data.lessons,data.now)?.start,'month'):
        paragraph(t('No confirmed lessons yet. Explore available times.','Ainda não há aulas confirmadas. Consulte os horários disponíveis.')));
    };
    const booked=btn(t('My bookings','Minhas reservas'),()=>{details.replaceChildren();showBooked();mark(true);});
    const openings=btn(t('Available times','Horários disponíveis'),async()=>{
      const schools=['english','portuguese'];
      const results=await Promise.all(schools.map(s=>readSchedule(s)));
      const slots=results.flatMap((result,i)=>slotsFor(result,schools[i]))
        .filter(s=>Date.parse(s.starts_at)>Date.parse(data.now||new Date()) &&
          !conflicts(data.lessons,s.starts_at,s.teacher_id,null,true)).map(slotEntry);
      details.replaceChildren();body.replaceChildren();mark(false);
      for(const [i,result] of results.entries()) if(!result.checked)body.append(paragraph(
        (i?t('Portuguese','Português'):t('English','Inglês'))+t(' · Calendar unavailable. Try again.',' · Agenda indisponível. Tente novamente.')));
      if(!slots.length) {body.append(paragraph(t('No verified openings.','Nenhum horário verificado.')));return;}
      body.append(paragraph(t('Next 28 days. A selection is only a preference until you confirm with a credit.',
        'Próximos 28 dias. O horário é apenas uma preferência até a confirmação com crédito.')),
        timetable(slots,({slot:s})=>row(node('strong',timeLabel(s.starts_at)),
          paragraph(programmeLabel(s.programme_key,locale)+' · '+s.teacher_name),
          btn(t('Choose time','Escolher horário'),async()=>{
            preferred={teacher:s.teacher_id,programme:s.programme_key,start:Date.parse(s.starts_at)};
            await changeSection('packages');
            syncPreference();
          },true)),slots.reduce((a,b)=>Date.parse(a.start)<Date.parse(b.start)?a:b).start,'month'));
    },true);
    function mark(active) {
      for(const b of [booked,openings]) {
        const on=(b===booked)===active;
        b.className=on?'sd-primary':'sd-secondary';
        b.setAttribute('aria-pressed',String(on));
      }
    }
    mark(true);showBooked();
    content.append(zonePicker(),row(booked,openings),details,body);
  }
  function balancePanel() {
    const total=balances(data.packages,data.now);
    const panel=node('div',null,'sp-metrics');
    const metric=(label,value)=>stack(node('span',label,'sd-eyebrow'),node('strong',String(value)));
    panel.append(metric(t('Available credits','Créditos disponíveis'),total.available));
    if(total.test)panel.append(metric(t('Test credits','Créditos de teste'),total.test));
    if(total.held)panel.append(metric(t('On hold','Bloqueados'),total.held));
    if(view==='lessons')panel.append(
      metric(t('Homework due','Tarefas pendentes'),data.lessons.filter(l=>lessonFollowUp(l,data.now)==='due').length),
      metric(t('Lessons completed','Aulas concluídas'),data.lessons.filter(l=>l.outcome==='completed').length));
    return panel;
  }
  function pickTime(item, credit = false) {
    const area = stack(),
      key = uuid();
    const open = btn(
      credit ? t('Book with a credit', 'Agendar com crédito') : t('Reschedule', 'Remarcar'),
      async () => {
        const teacher = data.lessons.find((l) => l.teacherId === item.teacherId && l.school);
        const school = item.school || teacher?.school;
        // A package can outlive the page containing its qualifying lesson.
        // Older package responses carry only the teacher ID, not the school.
        const schedules = await Promise.all((school ? [school] : ['english','portuguese']).map(async value => { const result=await readSchedule(value);return {...result,slots:slotsFor(result,value)};}));
        const rows = schedules.flatMap(s=>s.checked?s.slots:[]).filter(
          (r) =>
            r.teacher_id === item.teacherId &&
            (credit || r.programme_key === item.subject) &&
            (!credit || packageSlotFits(item, r.starts_at)) &&
            Date.parse(r.starts_at) !== Date.parse(item.start) &&
            Date.parse(r.starts_at)>Date.parse(data.now) &&
            !conflicts(data.lessons,r.starts_at,item.teacherId,item.student,!hq && data.role==='learner'),
        );
        let preferredResult=null;
        if (credit && preferred && preferred.teacher===item.teacherId) {
          const index=rows.findIndex(r=>r.programme_key===preferred.programme && Date.parse(r.starts_at)===preferred.start);
          if (index>=0) {
            rows.unshift(...rows.splice(index,1));
            preferredResult=paragraph(t('Your preferred time is first. Confirm below to spend one credit.',
              'Seu horário preferido aparece primeiro. Confirme abaixo para usar um crédito.'));
          } else preferredResult=paragraph(t('Your earlier choice is unavailable. Choose another time below.',
            'O horário escolhido antes está indisponível. Escolha outro abaixo.'));
        }
        if (!rows.length) {
          area.replaceChildren(
            paragraph(schedules.some(s=>!s.checked)
              ? t('Calendar checks are unavailable. Your lesson and credit balance are unchanged.',
                  'A agenda não pôde ser verificada. Sua aula e seu saldo permanecem iguais.')
              : credit && item.test === false && item.expiresAt
                ? t('No available times before this package expires.', 'Não há horários disponíveis antes do vencimento deste pacote.')
                : t('No other times available.', 'Não há outros horários disponíveis.')),
          );
          return;
        }
        const choose=field(t('Choose an opening','Escolha um horário')+' · '+zone,'slot',
          rows.map((r,i)=>[String(i),date(r.starts_at)+' · '+programmeLabel(r.programme_key,locale)]),'0');
        const platform=credit?field(t('Lesson platform','Plataforma da aula'),'platform',[
          ['ashtra_classroom',t('ASH-TRA Classroom · default','Sala ASH-TRA · padrão')],
          ['google_meet',t('Google Meet','Google Meet')],
        ],'ashtra_classroom'):null;
        const input=choose.querySelector('select');
        const review=paragraph('');
        review.setAttribute('role','status');
        input.onchange=()=>{
          const r=rows[Number(input.value)];
          review.textContent=(credit?t('One credit · ','Um crédito · '):t('Same credit · ','Mesmo crédito · '))+
            date(r.starts_at)+' · '+zone+' · '+programmeLabel(r.programme_key,locale);
        };
        input.onchange();
        area.replaceChildren(
          ...(preferredResult ? [preferredResult] : []),
          form(
            [choose,...(platform?[platform]:[]),review],
            credit
              ? (item.test ? t('Use one test credit', 'Usar um crédito de teste') : t('Use one credit', 'Usar um crédito'))
              : t('Confirm new time', 'Confirmar novo horário'),
            async ({ slot,platform:classroomPlatform }) => {
              const s = rows[Number(slot)];
              let proof;
              if (item.test === false) {
                const result = await post('/functions/v1/google-calendar?action=check-slot', {
                  teacher:item.teacherId, school:school || s.school, programme:s.programme_key, start:s.starts_at,
                }).catch(() => null);
                if (!result?.proof) {
                  area.replaceChildren(paragraph(t(
                    'We couldn’t verify this time. Open the timetable again to choose a time. Your credit is unchanged.',
                    'Não foi possível confirmar o horário. Abra a agenda novamente e escolha um horário. Seu crédito foi mantido.')));
                  return;
                }
                proof = result.proof;
              }
              await save(credit ? 'redeem' : 'move', {
                key, proof,
                id: item.purchase || item.id,
                revision: item.revision,
                start: s.starts_at,
                programme: s.programme_key,
                ...(credit?{platform:classroomPlatform}:{}),
              });
              if(credit && preferred?.teacher===item.teacherId) {preferred=null;syncPreference();await draw();}
            },
          ),
        );
      },
      !credit,
    );
    return stack(open, area);
  }
  async function openCheckout(order, total) {
    if (!order?.order || order.total !== total) throw Error('Price changed');
    const checkout = await post('/functions/v1/lesson-checkout' + (order.test === false ? '?mode=live' : ''),
      { action: 'package', order: order.order, language: locale });
    const url = new URL(checkout.url);
    if (url.origin !== 'https://checkout.stripe.com') throw Error('Unexpected checkout');
    if (available()) {
      try {
        const choice=preferenceQuery();
        if(choice)sessionStorage.setItem(choiceKey,choice);
        else sessionStorage.removeItem(choiceKey);
      } catch { /* Storage is optional. Booking still requires a new slot check. */ }
      location.assign(url.href);
    }
  }
  function catalogue(renew = null) {
    const area=stack();
    const open=btn(renew ? t('Renew with ', 'Renovar com ') + renew.teacher :
        t('View lesson options','Consultar opções de aulas'),async()=>{
      const gate='/functions/v1/lesson-checkout?availability=1&scope=package';
      const sandbox=await post(gate,{}).catch(()=>null);
      const sales=sandbox?.enabled===true ? null : await post(gate+'&mode=live',{}).catch(()=>null);
      const live=sales?.live===true && sales.enabled===true;
      const ready=live?sales:sandbox;
      if (renew && (renew.test !== !live || !ready?.enabled ||
          (ready.teacher && ready.teacher !== renew.teacherId))) {
        area.replaceChildren(paragraph(t('Online renewal is unavailable. Request a quote below.',
          'Renovação online indisponível. Peça um orçamento abaixo.')));
        return;
      }
      const result=await rpc(live?'live_catalogue':'catalogue');
      if (result?.test!==!live || result.currency!=='USD' || !Array.isArray(result.teachers)) throw Error('Quote');
      const teachers = result.teachers.filter(teacher =>
        (!renew || teacher.teacherId === renew.teacherId) && (!ready?.teacher || ready.teacher === teacher.teacherId));
      if (!teachers.length) {
        area.replaceChildren(paragraph(t(
          'No online offers are available for your profile. Complete your learning profile or request a quote below.',
          'Não há ofertas disponíveis para o seu perfil. Complete o perfil de aprendizagem ou peça um orçamento abaixo.')));
        return;
      }
      area.replaceChildren();
      if (preferred) teachers.sort((a,b)=>Number(b.teacherId===preferred.teacher)-Number(a.teacherId===preferred.teacher));
      const calendars=new Map();
      if(ready?.enabled===true) {
        for(const teacher of teachers)if(!calendars.has(teacher.school))
          calendars.set(teacher.school,readSchedule(teacher.school).catch(()=>null));
      }
      for (const teacher of teachers) {
        const choices=stack(node('h3',teacher.teacher+' · '+(teacher.school==='english'
          ? t('English','Inglês') : t('Portuguese','Português'))),
          paragraph(teacher.programmes.map(p=>programmeLabel(p,locale)).join(' · ')));
        if (preferred?.teacher===teacher.teacherId)
          choices.append(tag(t('Your selected teacher','Docente selecionado')));
        area.append(choices);
        const schedule=await calendars.get(teacher.school);
        const checked=schedule?.checked && schedule.slots.some(s=>s.teacher_id===teacher.teacherId);
        choices.append(checked ? tag(live?t('One-time payment in USD','Pagamento único em USD'):testLabel) : paragraph(t(
          'Prices are estimates. Online checkout is unavailable. You can request a quote below.',
          'Os preços são estimativas. O pagamento online está indisponível. Peça um orçamento abaixo.')));
        const comparison=node('div',null,'sp-prices');
        choices.append(comparison);
        const options=priceOptions(teacher.prices);
        if(!options.length)comparison.append(paragraph(t('No current prices. Request a quote.','Sem preços disponíveis. Peça um orçamento.')));
        for (const {quantity,total,terms} of options) {
          const option=stack(node('strong',quantity+(quantity===1?t(' lesson',' aula'):t(' lessons',' aulas'))),
            paragraph(money(total/quantity)+t(' per lesson',' por aula')),node('strong',money(total)));
          comparison.append(option);
          const label=quantity+(quantity===1?t(' lesson',' aula'):t(' lessons',' aulas'))+' · '+money(total);
          const key=uuid();
          if (!checked || (ready?.quantity && ready.quantity!==quantity) || (live && !terms)) {
            option.append(tag(t('Quote only','Apenas orçamento')));continue;
          }
          const agree=node('input');
          agree.type='checkbox';
          const buy=btn(label,async()=>{
            if (live && (!agree.checked || !terms)) return;
            const order=await rpc(live?'live_order':'campus_order',{
              teacher:teacher.teacherId,quantity,total,key,...(live?{terms,accepted:true}:{}),
            });
            if (order.test!==!live) throw Error('Wrong mode');
            await openCheckout(order,total);
          });
          if (live) {
            const policy=node('a',t('Read the terms','Leia os termos')+' · '+terms);
            policy.href=(pt?'/pt-br/':'/')+'legal/terms/';
            policy.target='_blank';
            policy.rel='noopener noreferrer';
            const labelNode=node('label');
            labelNode.append(agree,t(' I accept the terms for ',' Aceito os termos para ')+label);
            buy.disabled=true;
            agree.onchange=()=>{buy.disabled=!agree.checked;};
            option.append(policy,labelNode,buy);
          } else option.append(buy);
        }
      }
    },true);
    return stack(open,area);
  }
  function offers(l) {
    const actions = stack(paragraph(testLabel));
    // The server returns only eligible packages, using the same quote as checkout.
    for (const { quantity, total } of l.packPrices) {
      const key = uuid();
      actions.append(
        btn(quantity + t(' lessons · ', ' aulas · ') + money(total), async () => {
          const order = await rpc('order', { id: l.id, quantity, key });
          await openCheckout(order,total);
        }),
      );
    }
    return disclosure(t('Test lesson packages', 'Testar pacotes de aulas'), actions);
  }
  function materials(lesson) {
    const files = stack();
    const call = (action, extra = {}) =>
      post('/rest/v1/rpc/ashtra_material', {
        p_action: action,
        p_input: { lesson: lesson.id, ...extra },
      });
    const load = async () => {
      const entries = await call('list');
      files.replaceChildren();
      if (!entries.length) files.append(paragraph(t('No materials yet.', 'Ainda não há materiais.')));
      for (const item of entries) {
        files.append(
          row(
            btn(item.title + ' · ' + item.file.split('.').pop().toUpperCase(), async () => {
              const file = await fileRequest(item.file);
              if (!available()) return;
              const link = node('a');
              link.href = URL.createObjectURL(file);
              link.download = 'ash-tra-' + item.file;
              link.click();
              setTimeout(() => URL.revokeObjectURL(link.href), 5000);
            }),
            paragraph(date(item.published)),
            lesson.teaching
              ? btn(
                  t('Withdraw', 'Remover acesso'),
                  async () => {
                    await call('withdraw', { id: item.id });
                    await load();
                  },
                  true,
                )
              : null,
          ),
        );
      }
    };
    const section = disclosure(
      t('Lesson materials', 'Materiais da aula'),
      btn(t('Show files', 'Mostrar arquivos'), load, true),
      files,
    );
    if (lesson.teaching) {
      const mime = { 'application/pdf': 'pdf', 'image/png': 'png', 'image/jpeg': 'jpg', 'text/plain': 'txt' };
      const upload = node('input');
      Object.assign(upload, {
        type: 'file',
        name: 'file',
        accept: Object.keys(mime).join(','),
        required: true,
      });
      const title = line(t('Title', 'Título'), 'title');
      title.querySelector('input').maxLength = 140;
      const share = form(
        [
          title,
          add(
            node('label'),
            node('span', t('PDF, JPEG, PNG or text · Up to 8 MB', 'PDF, JPEG, PNG ou texto · Até 8 MB')),
            upload,
          ),
        ],
        t('Share with student', 'Compartilhar com aluno'),
        async ({ title, file }) => {
          if (!Object.hasOwn(mime, file.type) || file.size < 1 || file.size > 8388608)
            throw Error('File size or type');
          const item = await call('prepare', { title, ext: mime[file.type] });
          if (!available()) return;
          await fileRequest(item.file, file);
          await call('publish', { id: item.id });
          share.reset();
          await load();
        },
      );
      section.append(share);
    }
    return section;
  }
  function library() {
    const list=node('div',null,'sd-grid');
    const records=data.lessons.filter(l=>(l.own||l.teaching) && l.status==='confirmed')
      .sort((a,b)=>Date.parse(b.start)-Date.parse(a.start));
    const search=line(t('Find a lesson, teacher or learner','Buscar aula, docente ou aluno'),'search','search');
    const input=search.querySelector('input');
    input.required=false;
    const count=paragraph('');
    count.setAttribute('role','status');
    if(!fileRequest){content.append(paragraph(t('File access unavailable.','Acesso aos arquivos indisponível.')));return;}
    const entries=records.map(l=>{
      const subject=programmeLabel(l.subject,locale);
      const name=l.teaching?l.name:l.teacher;
      const section=materials(l);
      section.open=true;
      const card=add(node('article',null,'sd-card'),node('h3',subject),paragraph(name+' · '+date(l.start)),section);
      return {card,text:[subject,name,date(l.start)].join(' ').toLocaleLowerCase(locale)};
    });
    function filter() {
      const term=input.value.trim().toLocaleLowerCase(locale);
      const matches=entries.filter(x=>x.text.includes(term));
      count.textContent=matches.length?t('Lessons · ','Aulas · ')+matches.length:
        term?t('No matching lessons.','Nenhuma aula encontrada.'):t('Materials appear here after a lesson is confirmed.','Os materiais aparecem aqui após a confirmação da aula.');
      list.replaceChildren(...matches.map(x=>x.card));
    }
    input.oninput=filter;
    filter();
    content.append(search,count,list);
    if(data.role==='staff')content.append(pager(page,data.lessons.length===80,n=>{page=n;return refresh();}));
  }
  const followLabels = {
    report: t('Record attendance', 'Registrar presença'),
    publish: t('Feedback due', 'Feedback pendente'),
    due: t('Homework due', 'Tarefa pendente'),
    submitted: t('Homework submitted', 'Tarefa entregue'),
  };
  let followFilter = '';
  function submissionHistory(l) {
    const entries = stack();
    const controls = row();
    async function fetchPage(before) {
      const versions = await rpc('history', { id: l.id, before });
      if (!Array.isArray(versions)) throw Error('Invalid homework history');
      if (!before) entries.replaceChildren();
      controls.replaceChildren();
      for (const v of versions) {
        const card = stack(
          node('strong', t('Submission ', 'Entrega ') + v.version),
          v.submitted_at ? paragraph(date(v.submitted_at)) : null,
          paragraph(v.answer),
        );
        if (v.feedback) {
          card.append(node('strong', t('Teacher feedback', 'Feedback docente')),
            paragraph(v.feedback), paragraph(date(v.reviewed_at)));
        } else if (l.teaching) {
          const key = 'review_answer/' + v.version;
          card.append(lessonForm(l, key,
            [field(t('Feedback visible to the student', 'Feedback visível para o aluno'), 'feedback')],
            t('Publish feedback for this answer', 'Publicar feedback para esta resposta'),
            async ({feedback}) => {
              await rpc('review_answer', { id:l.id, version:v.version, feedback });
              drafts.delete([l.id,l.revision,key].join('/'));
              // Keep other drafts and the current page in place after publishing.
              card.lastElementChild.replaceWith(node('strong', t('Published', 'Publicado')), paragraph(feedback));
              if (l.answerReview?.version===v.version) {
                // Refresh timestamps and filters from the server. Drafts remain in this desk.
                await refresh();
              }
              status.textContent = t('Feedback published in Campus.', 'Feedback publicado no Campus.');
            }));
        } else card.append(paragraph(t('Awaiting review', 'Aguardando avaliação')));
        entries.append(card);
      }
      if (versions.length === 5 && versions.at(-1).version > 1)
        controls.append(btn(t('Earlier answers', 'Respostas anteriores'),
          () => fetchPage(versions.at(-1).version), true));
    }
    controls.append(btn(t('Submission history and feedback', 'Histórico de entregas e feedback'),
      () => fetchPage(), true));
    return stack(entries, controls);
  }
  async function enterMeet(l, host) {
    let tab=null;
    try { tab=window.open('about:blank','_blank'); if(tab)tab.opener=null; } catch { /* A visible link remains the fallback. */ }
    let result;
    try {
      const lookupPage=data.role==='learner'?Math.max(0,Math.floor(data.lessons.findIndex(item=>item.id===l.id)/80)):page;
      result=await post('/functions/v1/google-calendar?action=join-options',
        {lesson_id:l.id,revision:l.revision,page:lookupPage});
    } catch { /* Keep the native classroom available when Meet cannot be read. */ }
    if(typeof result?.meet==='string'&&/^https:\/\/meet\.google\.com\/[a-z]{3}-[a-z]{4}-[a-z]{3}$/.test(result.meet)) {
      if(tab&&!tab.closed) {tab.location.replace(result.meet);return true;}
      const link=node('a',t('Open Google Meet','Abrir Google Meet'));
      link.href=result.meet;link.target='_blank';link.rel='noopener noreferrer';
      host.replaceChildren(link);return false;
    }
    if(tab&&!tab.closed)tab.close();
    host.replaceChildren(paragraph(t('Meet is not available yet. Use the ASH-TRA classroom or contact the school.',
      'O Meet ainda não está disponível. Use a sala ASH-TRA ou fale com a escola.')));
    return false;
  }
  function lesson(l) {
    const box = add(
      node('article', null, 'sd-card'),
      row(tag(l.calendarState==='pending' && l.status==='confirmed' ? words.pending : words[l.outcome || l.status]),
        l.test ? tag(testLabel) : null,
        l.calendarState==='pending' ? tag(t('Calendar update pending. Refresh in two minutes.','Atualização da agenda pendente. Atualize em dois minutos.')) : null,
        l.calendarState==='review' ? tag(t('Calendar needs school review','A escola precisa verificar a agenda')) : null),
      node('h3', programmeLabel(l.subject, locale)),
      paragraph(date(l.start) + ' · ' + zone),
      paragraph(l.own ? l.teacher : l.name + ' · ' + l.teacher),
    );
    if (l.status === 'held' || l.status === 'expired') return box;
    box.dataset.lesson = l.id;
    const follow = lessonFollowUp(l, data.now, hq);
    if (follow) box.append(tag(followLabels[follow]));
    if (typeof l.published === 'string' && Number.isFinite(Date.parse(l.published))) box.append(paragraph(t('Feedback published · ', 'Feedback publicado · ') + date(l.published)));
    if (l.paymentReview) box.append(reviewTag(l));
    if (l.amount && l.paid && !l.paymentReview) box.append(row(node('strong', money(l.amount, l.currency)), receipt(l)));
    if (l.pack) box.append(paragraph(t('Paid with a lesson credit', 'Pago com crédito de aula')));
    if (l.status==='confirmed' && Date.parse(l.end)>Date.parse(data.now) && (l.own || l.teaching || hq)) {
      const platform=field(t('Lesson platform','Plataforma da aula'),'platform',[
        ['ashtra_classroom',t('ASH-TRA Classroom','Sala ASH-TRA')],
        ['google_meet',t('Google Meet','Google Meet')],
      ],l.classroomPlatform||'ashtra_classroom');
      box.append(disclosure(t('Choose lesson platform','Escolher plataforma da aula'),
        paragraph(t('ASH-TRA Classroom is the default. This change is shared with the other participant and does not use another lesson credit.',
          'A sala ASH-TRA é a opção padrão. A alteração aparece para a outra pessoa e não consome outro crédito.')),
        form([platform],t('Save platform','Salvar plataforma'),async v=>{
          await save('set_platform',{id:l.id,revision:l.revision,platform:v.platform});
          try { await post('/functions/v1/google-calendar?action=sync-participant',
            {lesson_id:l.id,revision:l.revision,
              page:data.role==='learner'?Math.max(0,Math.floor(data.lessons.findIndex(item=>item.id===l.id)/80)):page});
          } catch { /* The preference remains saved; the calendar worker can retry. */ }
        })));
    }
    if (l.serviceCreditRestored) box.append(tag(t('Credit restored after service issue','Crédito restituído após falha no serviço')));
    if (hq && data.role==='admin' && l.test===false && l.pack && !l.paymentReview &&
        !l.serviceCreditRestored && l.status==='confirmed' && Date.parse(l.end)<=Date.parse(data.now)) {
      const cause=field(t('Service issue','Falha no serviço'),'cause',[
        ['teacher_absence',t('Teacher absence','Falta do docente')],
        ['school_failure',t('School service failure','Falha do serviço da escola')],
        ['wider_outage',t('Wider outage','Interrupção geral')],
      ]);
      const reason=field(t('Decision and evidence (no sensitive information)','Decisão e justificativa (sem dados sensíveis)'),'reason');
      reason.querySelector('textarea').minLength=5;
      reason.querySelector('textarea').maxLength=500;
      const key=uuid();
      box.append(disclosure(t('Restore a credit for a service issue','Restituir crédito por falha no serviço'),
        paragraph(t('Restores one reserved credit. The payment, class record and original expiry stay unchanged. Use the package extension control if an exception is required.',
          'Restitui um crédito reservado. O pagamento, o registro da aula e a validade original permanecem inalterados. Use a prorrogação do pacote se uma exceção for necessária.')),
        form([cause,reason],t('Record credit restoration','Registrar restituição de crédito'),
          v=>save('restore_service_credit',{id:l.id,key,cause:v.cause,reason:v.reason.trim()}))));
    }
    if (l.status==='cancelled' || (l.status==='confirmed' && (!l.calendarState || l.calendarState==='synced'))) box.append(calendar(l));
    if (l.status === 'cancelled') return box;
    if (l.teaching) {
      const result = stack();
      box.append(disclosure(
        t('Student learning profile', 'Perfil de aprendizagem do aluno'),
        btn(t('View profile', 'Ver perfil'), async () => {
          const profile = await post('/rest/v1/rpc/ashtra_campus_profile', {
            p_action: 'read', p_input: { lesson: l.id },
          });
          result.replaceChildren(
            paragraph(t('Goals: ', 'Objetivos: ') + (profile.goals || t('Not provided yet.', 'Ainda não informado.'))),
            paragraph(t('Current level: ', 'Nível atual: ') + (profile.level || t('Not provided yet.', 'Ainda não informado.'))),
            profile.exam && profile.exam !== 'none'
              ? paragraph(t('Exam goal: ', 'Objetivo de exame: ') + profile.exam + (profile.exam_goal ? ' · ' + profile.exam_goal : ''))
              : null,
            paragraph(t('Preferred language: ', 'Idioma de preferência: ') + (profile.language || 'en')),
            paragraph(t('Time zone: ', 'Fuso horário: ') + (profile.timezone || t('Not provided yet.', 'Ainda não informado.'))),
          );
        }, true),
        result,
      ));
    }
    if (fileRequest && (l.teaching || l.own)) box.append(materials(l));
    if (l.open && !l.paymentReview && (l.teaching || l.own)) {
      const alternatives=stack();
      const meetPrimary=l.classroomPlatform==='google_meet';
      const choices=disclosure(meetPrimary?t('Primary: Google Meet','Principal: Google Meet'):
        t('Alternative: Google Meet', 'Alternativa: Google Meet'),
        paragraph(meetPrimary?t('Google Meet is selected for this lesson. The ASH-TRA classroom remains available as a fallback.',
          'O Google Meet está selecionado para esta aula. A sala ASH-TRA continua disponível como alternativa.'):
          t('ASH-TRA Classroom is selected. Use Google Meet if both participants agree to switch.',
          'A sala ASH-TRA está selecionada. Use o Google Meet se as duas pessoas concordarem em mudar.')),
        btn(meetPrimary?t('Open Google Meet','Abrir Google Meet'):
          t('Find this lesson’s Meet link','Consultar o link Meet desta aula'),()=>enterMeet(l,alternatives),true),alternatives);
      const native=btn(t('Enter ASH-TRA classroom', 'Entrar na sala ASH-TRA'), async () => {
          const { startClass } = await import('./lesson-room.mjs');
          await startClass({ host: box, post, lesson: l.id, pt, teacher: l.teaching,
            materialPanel: fileRequest ? materials(l) : null,
            onExit: () => task(async () => {
              if (!box.isConnected || !l.teaching) return;
              followFilter = '';
              nextStep = {lesson:l.id, action:'report'};
              await refresh();
              const current = data.lessons.find(item => item.id === l.id);
              if (current && Date.parse(current.end) > Date.parse(data.now))
                status.textContent = t('Refresh after the scheduled end to record attendance.',
                  'Atualize após o fim previsto da aula para registrar a presença.');
            }),
          });
        });
      if(meetPrimary)box.append(choices,native);else box.append(native,choices);
    }
    if (l.own && !hq && (l.test || l.pack) && l.status==='confirmed' && !l.paymentReview &&
      Date.parse(l.start)>Date.parse(data.now) && Date.parse(l.start)<=Date.parse(data.now)+86400000)
      box.append(paragraph(t('Within 24 hours, you cannot move this lesson. Contact the school for help.',
        'Faltam 24 horas ou menos. Não é possível remarcar. Fale com a escola para obter ajuda.')));
    if ((l.own || hq) && (l.test || l.pack) && !l.paymentReview && l.status==='confirmed' && (hq ? Date.parse(l.start)>Date.parse(data.now) : Date.parse(l.start)>=Date.parse(data.now)+86400000)) {
      box.append(
        l.own && !hq ? paragraph(t('Rescheduling keeps the same credit. Cancel at least 24 hours ahead to return it to the original package.',
          'A remarcação mantém o crédito. Cancele com pelo menos 24 horas de antecedência para devolvê-lo ao pacote original.')):null,
        hq || Date.parse(l.start)>Date.parse(data.now)+86400000 ? pickTime(l) : null,
        disclosure(
          l.test ? t('Cancel this test lesson', 'Cancelar esta aula de teste') : t('Cancel this lesson', 'Cancelar esta aula'),
          form(
            [line(t('Reason', 'Motivo'), 'reason')],
            t('Confirm cancellation', 'Confirmar cancelamento'),
            (v) => save('cancel', { id: l.id, revision: l.revision, ...v }),
          ),
        ),
      );
    }
    if(l.teaching && !hq && !l.own && l.test===false && l.pack && !l.paymentReview && l.status==='confirmed' &&
      Date.parse(l.start)>Date.parse(data.now) && Date.parse(l.start)<Date.parse(data.now)+86400000)
      box.append(paragraph(t('Less than 24 hours remain. Contact the school for an urgent change.',
        'Faltam menos de 24 horas. Fale com a escola para uma alteração urgente.')));
    if (l.teaching && !hq && !l.own && l.test === false && l.pack && !l.paymentReview &&
        l.status==='confirmed' && Date.parse(l.start)>=Date.parse(data.now)+86400000) {
      box.append(disclosure(t('Cancel as teacher', 'Cancelar como docente'),
        paragraph(t('The learner receives their reserved credit back. The school records the cancellation.',
          'O aluno recebe de volta o crédito reservado. A escola registra o cancelamento.')),
        form([line(t('Reason','Motivo'),'reason')],t('Confirm cancellation','Confirmar cancelamento'),
          v=>save('cancel',{id:l.id,revision:l.revision,reason:v.reason}))));
    }
    if ((l.teaching || hq) && l.status==='confirmed') {
      const activity=stack();
      box.append(btn(t('Check classroom activity','Conferir atividade da sala'),async()=>{
        const reports=await post('/rest/v1/rpc/ashtra_room_activity',{p_lesson:l.id});
        activity.replaceChildren(paragraph(t(
          'Browser reports show when each person joined and which streams arrived. The teacher records attendance separately.',
          'O navegador informa a entrada e o recebimento de áudio e vídeo. O docente registra a presença separadamente.')));
        if (!reports.length) activity.append(paragraph(t('No joins recorded.','Nenhuma entrada registrada.')));
        for (const person of reports) activity.append(stack(
          node('strong',person.teacher?t('Teacher','Docente'):t('Student or guest','Aluno ou convidado')),
          paragraph(date(person.first)+' – '+date(person.last)+' · '+zone),
          row(tag(person.audio?t('Audio received','Áudio recebido'):t('Audio unverified','Áudio sem confirmação')),
              tag(person.video?t('Video received','Vídeo recebido'):t('Video unverified','Vídeo sem confirmação')),
              person.relay?tag(t('Relay used','Conexão via servidor')):null)));
      },true),activity);
    }
    if (l.teaching && l.status === 'confirmed' && Date.parse(l.end) <= Date.parse(data.now)) {
      box.append(
        disclosure(
          t('Private assessment', 'Avaliação privada'),
          paragraph(
            t(
              'Only the assigned teacher sees these notes.',
              'Somente o docente responsável vê estas anotações.',
            ),
          ),
          lessonForm(l, 'report',
            [
              field(
                t('Attendance', 'Presença'),
                'outcome',
                l.published ? choices(['completed']) : [['', t('Choose attendance', 'Selecione a presença')], ...choices(['completed', 'absent', 'incomplete', 'technical'])],
                l.outcome || '',
              ),
              field(
                t('Recommendation', 'Recomendação'),
                'decision',
                [
                  ['review', t('School review', 'Revisão pela escola')],
                  ['continue', t('Continue with this programme', 'Continuar neste curso')],
                  ['alternative', t('Alternative programme', 'Outro programa')],
                ],
                l.decision,
              ),
              field(
                t(
                  'Goals, strengths, needs and frequency',
                  'Objetivos, pontos fortes, necessidades e frequência',
                ),
                'assessment',
                null,
                l.assessment || '',
              ),
            ],
            t('Save privately', 'Salvar em particular'),
            (v) =>
              save('report', { ...v, id: l.id, decision: v.outcome === 'completed' ? v.decision : 'review' }),
          ),
        ),
      );
      if (l.outcome === 'completed')
        box.append(
          disclosure(
            t('Share feedback with student', 'Compartilhar feedback com o aluno'),
            lessonForm(l, 'publish',
              [
                field(t('Student feedback', 'Feedback para o aluno'), 'feedback', null, l.feedback),
                ...(l.answer ? [paragraph(t('Work already submitted. The assignment stays with this answer.',
                  'Tarefa já entregue. O enunciado será mantido com esta resposta.'))]
                  : [field(t('Homework, optional', 'Tarefa opcional'), 'homework', null, l.homework, false)]),
              ],
              t('Publish to Campus', 'Publicar no Campus'),
              (v) => save('publish', { ...v, homework: l.answer ? l.homework : v.homework, id: l.id }),
            ),
          ),
        );
    }
    if (l.published && l.feedback) box.append(node('strong', 'Feedback'), paragraph(l.feedback));
    if (l.homework) {
      box.append(node('strong', t('Homework', 'Tarefa')), paragraph(l.homework));
      if (l.own && l.answer) box.append(tag(words.answer));
      if ((l.own || l.teaching) && l.answerReview) box.append(paragraph(
        l.answerReview.reviewedAt
          ? t('Latest answer reviewed · ','Última resposta avaliada · ')+date(l.answerReview.reviewedAt)
          : t('Latest answer awaiting review','Última resposta aguardando avaliação')));
      if (l.own)
        box.append(
          lessonForm(l, 'answer',
            [field(t('Your answer', 'Sua resposta'), 'answer', null, l.answer)],
            l.answer ? t('Update answer', 'Atualizar resposta') : t('Submit work', 'Enviar tarefa'),
            (v) => save('answer', { ...v, id: l.id }),
          ),
        );
      else if (l.teaching && l.answer) box.append(paragraph(l.answer));
      if ((l.teaching || l.own) && l.published && l.answer) box.append(submissionHistory(l));
    }
    if (
      !checkOrder && returnOrder?.state !== 'review' && l.test && l.packPrices?.length &&
      !data.lessons
        .slice(0, data.lessons.indexOf(l))
        .some((x) => x.student === l.student && x.teacherId === l.teacherId && x.packPrices?.length)
    )
      box.append(offers(l));
    return box;
  }
  function overview() {
    const counts=schoolSummary(data);
    const metrics=node('div',null,'hq-metrics');
    for(const [name,label,destination] of [
      ['contacts',t('School contacts','Contatos cadastrados'),'contacts'],
      ['unlinked',t('Active teachers without access','Docentes ativos sem acesso'),'staff'],
      ['review',t('Calendar reviews listed','Revisões de agenda listadas'),'operations'],
      ['pending',t('Open checkouts','Pagamentos em aberto'),'operations'],
      ['offers',t('Live offers enabled','Ofertas ativas em produção'),'operations'],
    ]) {
      const button=btn('',()=>changeSection(destination),true);
      button.append(node('strong',String(counts[name]??'—')),node('span',label));
      metrics.append(button);
    }
    const groups=node('div',null,'hq-groups');
    const jump=(id,label)=>{
      const link=node('a',label);link.href='#'+id;return link;
    };
    const campus=(pane,label)=>{
      const link=node('a',label);
      link.href='/campus/?section=office&pane='+pane+(pt?'&lang=pt':'');
      return link;
    };
    const go=(view,label,anchor)=>btn(label,async()=>{
      await changeSection(view);
      if(!anchor)return;
      const target=content.querySelector('[data-topic="'+anchor+'"]');
      if(target){target.tabIndex=-1;target.focus();target.scrollIntoView({block:'start'});}
    },true);
    function group(title,copy,...links) {
      const card=stack(node('h3',title),paragraph(copy),row(...links));
      card.classList.add('sd-card');groups.append(card);
    }
    group(t('People and admissions','Pessoas e admissões'),
      t('Review enquiries, assign staff and manage teaching programmes.','Confira contatos, vincule a equipe e gerencie programas.'),
      go('contacts',t('Follow up enquiries','Acompanhar contatos')),go('staff',t('Manage access','Gerenciar acessos')),
      campus('case',t('Campus admissions','Admissões no Campus')),
      jump('teacher-directory',t('Teachers and rates','Docentes e valores')));
    group(t('Teaching and scheduling','Aulas e horários'),
      t('Open classrooms on this lesson page · ','Salas abertas nesta página de aulas · ')+counts.classrooms,
      go('lessons',t('Review lessons','Conferir aulas')),jump('admin-calendar',t('Calendar connection','Conexão da agenda')),
      go('operations',t('Calendar jobs','Tarefas da agenda')));
    group(t('Finance and accounting','Financeiro e contabilidade'),
      t('Credit records needing review on this page · ','Registros de crédito em análise nesta página · ')+counts.payments,
      go('packages',t('Orders and credits','Pedidos e créditos')),go('insights',t('Reconciliation and exports','Conciliação e exportações'),'finance'));
    group(t('Support and communications','Suporte e comunicações'),
      t('Check replies, scheduled notices and delivery problems.','Confira respostas, avisos agendados e falhas de entrega.'),
      go('email',t('Review deliveries','Conferir entregas')),go('insights',t('Notification rules','Regras de notificação'),'notifications'),
      campus('help',t('Campus support','Suporte no Campus')),
      go('contacts',t('Contact history','Histórico de contatos')));
    group(t('Launch controls','Controles de lançamento'),
      t('Check provider settings and review sales before making changes.','Confira os serviços e as vendas antes de fazer alterações.'),
      go('launch',t('Review launch evidence','Conferir evidências do lançamento')),
      go('insights',t('Provider diagnostics','Diagnóstico dos serviços'),'providers'),go('operations',t('Sales and activity','Vendas e atividades'),'sales'));
    content.append(metrics);
    if(Object.values(counts).includes(null))content.append(paragraph(t('A dash means the count was unavailable.','Um traço indica uma contagem indisponível.')));
    content.append(groups);
  }
  function supportLink() {
    if(office && !office.hidden)return btn(t('Messages and support','Mensagens e suporte'),async()=>{
      await changeSection('office',true,'help');
      office.dispatchEvent(new Event('campus-support'));
      office.querySelector('#view')?.focus();
    },true);
    const link=node('a',t('Contact the school','Fale com a escola'));
    link.href='mailto:ashtra.hq@gmail.com';
    return link;
  }
  async function securityPanel(render) {
    const device=stack(node('h3',t('This device','Este dispositivo')));
    device.classList.add('sd-card');
    const logout=document.getElementById(hq?'admin-sign-out':'logout');
    const saved=await account?.deviceStatus?.();
    if(!available() || render!==revision)return;
    device.append(paragraph(saved===true?t('Sign-in is saved on this browser. Sign out to remove it.',
      'Sua sessão está salva neste navegador. Saia para removê-la.'):saved===false?
      t('This sign-in lasts for the current session.','Este acesso vale apenas para a sessão atual.'):
      t('Saved sign-in status is unavailable.','Não foi possível consultar a sessão salva.')));
    if(logout)device.append(btn(t('Sign out on this device','Sair neste dispositivo'),()=>logout.click(),true));
    const recovery=stack(node('h3',t('Password recovery','Recuperação de senha')),
      paragraph(t('Use the email linked to your account. Open the latest recovery link in this browser. Never share the link or your password.',
      'Use o e-mail vinculado à sua conta. Abra o último link neste navegador. Nunca compartilhe o link ou sua senha.')));
    recovery.classList.add('sd-card');
    if(hq)recovery.append(paragraph(t('Sign out, then choose Set or reset password on the administrator sign-in page.',
      'Saia e selecione Criar ou redefinir senha na página de acesso da administração.')));
    else {
      const reset=node('a',t('Open password recovery','Abrir recuperação de senha'));
      reset.href='/portal/reset-password/'+(pt?'?lang=pt':'');
      recovery.append(reset);
    }
    content.append(device,recovery,row(supportLink(),!hq?btn(t('Email preferences','Preferências de e-mail'),()=>changeSection('settings'),true):null));
  }
  function activityPanel() {
    const names={open:t('Open classrooms','Salas abertas'),reports:t('Reports due','Relatórios pendentes'),
      submissions:t('Answers to review','Respostas para revisar'),payment:t('Payments under review','Pagamentos em análise'),
      homework:t('Homework due','Tarefas pendentes'),feedback:t('Published feedback','Feedback publicado')};
    const panel=stack(node('h3',t('Lesson updates','Atualizações das aulas')));
    const actions=notifications(data).map(x=>btn(names[x.name]+' · '+x.n,()=>changeSection(x.section),true));
    if(!actions.length)panel.append(paragraph(t('No lesson updates on this page.','Nenhuma atualização de aula nesta página.')));
    if(data.role==='staff' && (page||data.lessons.length===80))panel.append(paragraph(t('Updates reflect the current diary page.','Atualizações referentes à página atual da agenda.')));
    panel.append(row(...actions),row(supportLink(),btn(t('Review sign-in options','Consultar opções de acesso'),()=>changeSection('security'),true)));
    panel.classList.add('sd-card');
    return panel;
  }
  async function mailPreferences() {
    const panel = stack();
    panel.classList.add('sd-card','mail-options');
    const labels = {
      day:t('24-hour reminder','Lembrete de 24 horas'),
      hour:t('One-hour reminder','Lembrete de uma hora'),
      ten:t('Ten-minute reminder','Lembrete de dez minutos'),
      ...(data.role === 'staff'
        ? {submission:t('Homework submitted','Tarefa entregue')}
        : {feedback:t('Published feedback','Feedback publicado'),
           balance:t('Low credit balance','Poucos créditos disponíveis')}),
    };
    async function load(kind,enabled) {
      const values = await post('/rest/v1/rpc/ashtra_mail_preferences',
        kind ? {p_kind:kind,p_enabled:enabled} : {});
      const keys = Object.keys(labels);
      if (keys.some(key => typeof values?.[key] !== 'boolean') ||
          (kind && values[kind] !== enabled)) throw Error('Invalid email preferences');
      panel.replaceChildren(
        node('h3',t('Optional emails','E-mails opcionais')),
        paragraph(t('Choose which optional emails you want when the school offers them. Booking changes and payment records are separate.',
          'Escolha quais e-mails opcionais deseja receber quando disponíveis. Alterações de agendamento e comprovantes são independentes.')),
        ...keys.map(key=>{
          const action = values[key] ? t('Turn off','Desativar') : t('Turn on','Ativar');
          const control = btn(action, ()=>load(key,!values[key]),true);
          control.setAttribute('aria-label', action+' · '+labels[key]);
          const setting = row(node('strong',labels[key]),tag(values[key] ? t('On','Ativado') : t('Off','Desativado')),control);
          setting.classList.add('sd-reminder');
          return setting;
        }),
      );
      if (data.role==='staff' && typeof values.language_pt==='boolean') {
        panel.append(row(node('strong',t('Teaching emails','E-mails docentes')+' · '+(values.language_pt?'Português do Brasil':'English')),
          btn(values.language_pt?t('Use English','Usar inglês'):t('Use Brazilian Portuguese','Usar português do Brasil'),
            ()=>load('language_pt',!values.language_pt),true)));
      }
      panel.append(paragraph(t('School news is separate. Use the subscription link in a school newsletter to manage it.',
        'As novidades da escola são independentes. Use o link de inscrição na newsletter para gerenciá-las.')));
      if (kind==='language_pt') {
        status.textContent=t('Email language saved.','Idioma dos e-mails salvo.');
      } else if (kind) {
        status.textContent=labels[kind]+' · '+(enabled ? t('On','Ativado') : t('Off','Desativado'));
        panel.querySelectorAll('button')[keys.indexOf(kind)]?.focus?.();
      }
    }
    await load();
    return panel;
  }
  async function learnerProfile() {
    const profile = await post('/rest/v1/rpc/ashtra_campus_profile', {
      p_action: 'read', p_input: {},
    });
    const fields = learningFields(profile, zone, pt);
    const section = disclosure(t('Learning profile', 'Perfil de aprendizagem'), paragraph(
      t('This helps your assigned teachers prepare. You can update it any time.',
        'Isso ajuda seus professores a se prepararem. Você pode atualizar quando quiser.'),
    ), form(fields, t('Save learning profile', 'Salvar perfil de aprendizagem'), async (v) => {
      await post('/rest/v1/rpc/ashtra_campus_profile', {
        p_action: 'save', p_input: learningInput(v),
      });
      status.textContent = t('Learning profile saved.', 'Perfil de aprendizagem salvo.');
    }));
    section.open = true;
    section.classList.add('learning-settings');
    return stack(section,row(btn(t('Manage reminders','Gerenciar lembretes'),()=>changeSection('settings'),true),supportLink()));
  }
  async function campusProgress() {
    const report = await post('/rest/v1/rpc/ashtra_campus_progress', { p_input: {} });
    if (report?.role !== data.role || !Array.isArray(report.students)) throw Error('Invalid progress response');
    const cards = node('div', null, 'sd-grid');
    const format = (value) => new Intl.NumberFormat(locale).format(value);
    const levels = {
      unsure: t('Not sure yet', 'Ainda não sei'),
      beginner: t('Beginner', 'Iniciante'),
      elementary: t('Elementary', 'Básico'),
      intermediate: t('Intermediate', 'Intermediário'),
      advanced: t('Advanced', 'Avançado'),
    };
    for (const student of report.students) {
      if (
        !Number.isSafeInteger(student.completedLessons) ||
        !Number.isSafeInteger(student.homeworkAssigned) ||
        !Number.isSafeInteger(student.homeworkSubmitted) ||
        !Array.isArray(student.achievements) ||
        !Array.isArray(student.recent)
      ) throw Error('Invalid student progress');
      const card = node('article', null, 'sd-card');
      card.append(
        node('h3', data.role === 'staff' ? student.name : t('Your learning progress', 'Seu progresso de aprendizagem')),
        paragraph(format(student.completedLessons) + t(' lessons completed', ' aulas concluídas')),
        paragraph(t('Learning objectives: ', 'Objetivos de aprendizagem: ') +
          (student.goals || t('Not provided yet.', 'Ainda não informado.'))),
        paragraph(t('Current level: ', 'Nível atual: ') +
          (levels[student.level] || t('Not provided yet.', 'Ainda não informado.'))),
        paragraph(t('Exam goal: ', 'Objetivo de exame: ') +
          (student.exam && student.exam !== 'none'
            ? student.exam + (student.examGoal ? ' · ' + student.examGoal : '')
            : t('None recorded.', 'Nenhum registrado.'))),
        paragraph(t('Homework: ', 'Tarefas: ') +
          format(student.homeworkAssigned) + t(' assigned · ', ' atribuídas · ') +
          format(student.homeworkSubmitted) + t(' submitted', ' entregues')),
        ...(Number.isSafeInteger(student.homeworkReviewed) ? [paragraph(
          format(student.homeworkReviewed)+t(' reviewed · ',' avaliadas · ')+
          format(student.homeworkSubmitted-student.homeworkReviewed)+t(' awaiting review',' aguardando avaliação'))] : []),
        node('h4', t('Milestones', 'Conquistas')),
      );
      const milestones = row();
      for (const achievement of student.achievements) {
        if (!Number.isSafeInteger(achievement.threshold) || typeof achievement.earned !== 'boolean')
          throw Error('Invalid progress milestone');
        const label = achievement.threshold === 1
          ? t('First lesson', 'Primeira aula')
          : format(achievement.threshold) + t(' lessons', ' aulas');
        milestones.append(tag(
          (achievement.earned ? t('Earned', 'Conquistada') : t('Not yet', 'Ainda não')) + ' · ' + label,
        ));
      }
      if(student.homeworkAssigned>0) {
        const progress=node('progress');
        progress.max=student.homeworkAssigned;
        progress.value=student.homeworkSubmitted;
        progress.setAttribute('aria-label',t('Homework submitted','Tarefas entregues'));
        card.append(progress);
      }
      const history = stack(node('h4', t('Completed lesson history', 'Histórico de aulas concluídas')));
      if (!student.recent.length)
        history.append(paragraph(t('No completed lessons recorded yet.', 'Ainda não há aulas concluídas.')));
      for (const lesson of student.recent) {
        const item = stack(
          node('strong', programmeLabel(lesson.programme, locale)),
          paragraph(date(lesson.start) + ' · ' + zone),
          lesson.feedback ? paragraph(t('Shared feedback: ', 'Feedback compartilhado: ') + lesson.feedback) : null,
          lesson.homework ? paragraph(t('Homework: ', 'Tarefa: ') + lesson.homework) : null,
          lesson.homework
            ? paragraph(lesson.reviewedAt
              ? t('Latest answer reviewed · ','Última resposta avaliada · ')+date(lesson.reviewedAt)
              : lesson.homeworkSubmitted
              ? t('Homework submitted.', 'Tarefa entregue.')
              : t('Homework not submitted yet.', 'Tarefa ainda não entregue.'))
            : null,
          data.role === 'staff' && lesson.teacherNotes?.assessment
            ? disclosure(t('Private teacher notes','Anotações privadas do professor'),paragraph(lesson.teacherNotes.assessment))
            : null,
        );
        history.append(item);
      }
      card.append(milestones, history);
      card.classList.add('lr-progress');
      cards.append(card);
    }
    if (!report.students.length)
      cards.append(paragraph(t('No learner progress to display yet.', 'Ainda não há progresso de alunos para exibir.')));
    content.replaceChildren(cards);
  }
  function pager(current, more, load) {
    return row(
      current ? btn(t('Previous', 'Anterior'), () => load(current - 1), true) : null,
      more ? btn(t('Next', 'Próxima'), () => load(current + 1), true) : null,
    );
  }
  const stages = choices(['new', 'contacted', 'waiting', 'resolved']);
  function immediateSandbox(c) {
    if(!c.sandboxLearner)return null;
    const offers=(data.teachers||[]).filter(item=>item.active&&item.assigned).flatMap(item=>
      (item.programmes||[]).map(programme=>[item.id+'/'+programme,item.name+' · '+programmeLabel(programme,locale)]));
    if(!offers.length)return paragraph(t('No linked active teacher and programme are available for a sandbox lesson.',
      'Não há docente ativo vinculado e curso disponíveis para a aula de teste.'));
    const offering=field(t('Teacher and programme','Docente e curso'),'offering',offers,offers[0][0]);
    const platform=field(t('Lesson platform','Plataforma da aula'),'platform',[
      ['ashtra_classroom',t('ASH-TRA Classroom · default','Sala ASH-TRA · padrão')],
      ['google_meet',t('Google Meet','Google Meet')],
    ],'ashtra_classroom');
    return disclosure(t('Prepare an immediate sandbox lesson','Preparar uma aula de teste imediata'),
      paragraph(t('For a verified learner account and a linked active teacher. Opens a test-only one-hour room now; no payment or lesson credit is used and no email is sent.',
        'Para uma conta de aluno confirmada e um docente ativo vinculado. Abre agora uma sala de teste de uma hora; não usa pagamento nem crédito e não envia e-mail.')),
      form([offering,platform],t('Start sandbox lesson','Iniciar aula de teste'),async v=>{
        const [teacher,programme]=v.offering.split('/');
        const lesson=await rpc('sandbox_lesson',{key:uuid(),student:c.id,teacher,programme,platform:v.platform});
        await refresh();
        if(lesson?.id)try{await post('/functions/v1/google-calendar?action=sync-participant',
          {lesson_id:lesson.id,revision:lesson.revision,page:0});}catch{ /* The test room stays available if calendar sync needs a retry. */ }
      }));
  }
  async function contacts(page = 0, query = '', stage = '') {
    const records = await rpc('contacts', { page, query, stage });
    const search = line(t('Name or email', 'Nome ou e-mail'), 'query', 'search', query);
    search.querySelector('input').required = false;
    const filter = form(
      [search, field(t('Stage', 'Etapa'), 'stage', [['', t('All', 'Todas')], ...stages], stage, false)],
      t('Search', 'Buscar'),
      (v) => contacts(0, v.query, v.stage),
    );
    const list = stack();
    for (const c of records) {
      const mail = node('a', c.email);
      mail.href = 'mailto:' + encodeURIComponent(c.email);
      list.append(
        disclosure(
          (c.name || c.email) + ' · ' + words[c.stage],
          paragraph(date(c.created) + ' · ' + (c.programme || c.source)),
          mail,
          paragraph(c.message || ''),
          form(
            [
              field(t('Follow-up', 'Acompanhamento'), 'stage', stages, c.stage),
              field(t('Staff note', 'Nota da equipe'), 'memo', null, c.memo, false),
            ],
            t('Save', 'Salvar'),
            async (v) => {
              await rpc('follow', { ...v, id: c.id });
              await contacts(page, query, stage);
            },
          ),
          immediateSandbox(c),
        ),
      );
    }
    content.replaceChildren(
      filter,
      list,
      pager(page, records.length === 30, (n) => contacts(n, query, stage)),
    );
    if (!records.length) list.append(paragraph(t('No matching contacts.', 'Nenhum contato encontrado.')));
  }
  async function teacherHours() {
    if (hq) {
      const panel = stack(node('h3',t('School teaching schedules','Horários das escolas')),
        paragraph(t('Teachers confirm their own timetable in Campus. Review confirmations here; use the teaching team directory to manage published hours.',
          'Os docentes confirmam seus próprios horários no Campus. Confira as confirmações aqui e gerencie os horários publicados no diretório da equipe.')));
      const coverage=launchCoverage(data.teachers);
      if (!coverage) panel.append(paragraph(t('The current roster could not be verified. Refresh to try again.',
        'Não foi possível verificar a equipe atual. Atualize para tentar novamente.')));
      else for (const item of coverage) panel.append(row(
        node('strong',item.school==='english'?t('English School','Escola de Inglês'):t('Portuguese School','Escola de Português')),
        paragraph(item.confirmed+' / '+item.linked+t(' active linked teachers confirmed',' docentes ativos vinculados confirmaram'))));
      panel.append(btn(t('Review teacher access','Conferir acesso docente'),()=>changeSection('staff'),true));
      content.replaceChildren(panel);
      return;
    }
    const teachers = await post('/rest/v1/rpc/ashtra_teacher_hours', { p_action: 'list', p_input: {} });
    const panel = stack(
      node('h3', t('My weekly hours', 'Meus horários semanais')),
      paragraph(t('Times use each teacher’s school time zone. Dated exceptions and confirmed lessons still apply.',
        'Os horários usam o fuso da escola de cada professor. Exceções por data e aulas confirmadas continuam valendo.')),
    );
    if (!Array.isArray(teachers) || !teachers.length) {
      panel.append(paragraph(t('No teacher profile is linked to this account yet.',
        'Ainda não há um perfil docente vinculado a esta conta.')));
      content.replaceChildren(panel);
      return;
    }
    const days = [
      [1, t('Monday', 'Segunda-feira')], [2, t('Tuesday', 'Terça-feira')],
      [3, t('Wednesday', 'Quarta-feira')], [4, t('Thursday', 'Quinta-feira')],
      [5, t('Friday', 'Sexta-feira')], [6, t('Saturday', 'Sábado')],
      [7, t('Sunday', 'Domingo')],
    ];
    for (const teacher of teachers) {
      const section = stack(
        node('h4', teacher.name),
        paragraph(t('School time zone: ', 'Fuso horário da escola: ') + teacher.zone),
      );
      const weekly = Array.isArray(teacher.weekly) ? teacher.weekly : [];
      for (const window of weekly) {
        const day = days.find(([number]) => number === Number(window.weekday))?.[1] || String(window.weekday);
        section.append(row(
          paragraph(day + ' · ' + window.opens + '–' + window.closes),
          btn(t('Remove hours', 'Remover horário'), async () => {
            await post('/rest/v1/rpc/ashtra_teacher_hours', {
              p_action: 'remove', p_input: { teacher: teacher.id, id: window.id },
            });
            await teacherHours();
          }, true),
        ));
      }
      section.append(form(
        [
          field(t('Weekday', 'Dia da semana'), 'weekday', days.map(([number, label]) => [number, label])),
          line(t('Opens at', 'Abre às'), 'opens', 'time', '07:00'),
          line(t('Closes at', 'Fecha às'), 'closes', 'time', '18:00'),
        ],
        t('Add weekly hours', 'Adicionar horário semanal'),
        async (values) => {
          await post('/rest/v1/rpc/ashtra_teacher_hours', {
            p_action: 'add',
            p_input: { teacher: teacher.id, weekday: Number(values.weekday), opens: values.opens, closes: values.closes },
          });
          await teacherHours();
        },
      ));
      section.classList.add('sd-card','sd-hours');
      const coverage=teacher.coverage;
      if (coverage?.confirmedAt) {
        section.append(paragraph(t('Hours confirmed on ', 'Horários confirmados em ')+date(coverage.confirmedAt)+' · '+zone));
      } else if (teacher.active && weekly.length && coverage?.revision && coverage.programmes?.length) {
        const check=node('input');
        check.type='checkbox';
        check.required=true;
        section.append(node('h3',t('Confirm your teaching schedule','Confirme sua agenda de aulas')),
          paragraph(coverage.programmes.map(key=>programmeLabel(key,locale)).join(' · ')),
          form([add(node('label',null,'account-check'),check,document.createTextNode(t(
            'I can teach these programmes during the weekly hours above. I will keep my hours current and notify the school of exceptions.',
            'Posso ministrar esses cursos nos horários semanais acima. Manterei os horários atualizados e avisarei a escola sobre exceções.')))],
            t('Confirm my hours','Confirmar meus horários'),async ()=>{
              if (!check.checked) return;
              await post('/rest/v1/rpc/ashtra_teacher_hours',{p_action:'confirm',
                p_input:{teacher:teacher.id,revision:coverage.revision,accepted:true}});
              await teacherHours();
            }));
      }
      const exceptions=stack();
      for(const x of teacher.exceptions||[]) {
        if(x.starts_at && x.ends_at) exceptions.append(paragraph(
          (x.kind==='unavailable'?t('Unavailable','Indisponível'):t('Additional hours','Horário adicional'))+
          ' · '+date(x.starts_at)+' – '+date(x.ends_at)+' · '+zone));
      }
      const result=stack();
      const request=form([
        field(t('Change','Alteração'),'kind',[['unavailable',t('Unavailable','Indisponível')],['available',t('Additional hours','Horário adicional')]]),
        line(t('Date','Data'),'day','date'),line(t('Start','Início'),'start','time'),line(t('End','Fim'),'end','time')],
        t('Prepare request','Preparar solicitação'),v=>{
          if(v.start>=v.end || v.day<dayKey(data.now||Date.now(),teacher.zone)) {
            result.replaceChildren(paragraph(t('Choose a current or future date and an end after the start.','Escolha hoje ou uma data futura e um fim após o início.')));return;
          }
          const message=[teacher.name,v.kind==='unavailable'?t('Unavailable','Indisponível'):t('Additional hours','Horário adicional'),
            v.day,v.start+'–'+v.end,teacher.zone].join(' · ');
          const link=node('a',t('Open email to the school','Abrir e-mail para a escola'));
          link.href='mailto:ashtra.hq@gmail.com?subject='+encodeURIComponent(t('Teaching schedule exception','Exceção de horário docente'))+'&body='+encodeURIComponent(message);
          result.replaceChildren(paragraph(message),link);
        });
      request.oninput=()=>result.replaceChildren();
      section.append(disclosure(t('One-off changes','Alterações pontuais'),exceptions,
        paragraph(t('Use school time. Send the prepared email for approval. Your hours and bookings stay unchanged until the school confirms.',
          'Use o horário da escola. Envie o e-mail preparado para aprovação. Horários e reservas permanecem iguais até a confirmação da escola.')),request,result));
      panel.append(section);
    }
    content.replaceChildren(panel);
  }
  function staff() {
    content.replaceChildren(
      disclosure(
        t('Enable a verified staff account', 'Ativar uma conta verificada da equipe'),
        paragraph(
          t(
            'Check the Auth user ID and verified email before granting access.',
            'Confira o ID e o e-mail verificado antes de liberar o acesso.',
          ),
        ),
        form(
          [line('Supabase Auth ID', 'id'), line('Email', 'email', 'email')],
          t('Enable staff access', 'Ativar acesso da equipe'),
          (v) => save('staff', v),
        ),
      ),
    );
    for (const teacher of data.teachers)
      content.append(
        disclosure(
          teacher.name + ' · ' + (teacher.assigned ? t('Linked', 'Vinculado') : t('Unlinked', 'Sem vínculo')),
          teacher.assigned ? paragraph(teacher.coverage?.confirmedAt
            ? t('Weekly hours confirmed on ','Horários semanais confirmados em ')+date(teacher.coverage.confirmedAt)+' · '+zone
            : t('Weekly hours awaiting teacher confirmation','Aguardando confirmação dos horários pelo docente')) : null,
          !teacher.assigned ? stack(
            paragraph(t(
              'Already verified the invitation email? Link that account to this teacher. This grants teaching access and keeps the current timetable visibility.',
              'O e-mail do convite já foi confirmado? Vincule a conta a este professor. Isso libera o acesso docente e mantém a visibilidade atual dos horários.',
            )),
            form(
              [line(t('Verified invitation email', 'E-mail confirmado do convite'), 'email', 'email')],
              t('Link verified teacher', 'Vincular professor verificado'),
              async (v) => {
                const linked = await post('/rest/v1/rpc/ashtra_link_invited_teacher', {
                  p_teacher_id: teacher.id, p_email: v.email.trim(),
                });
                if (!available()) return;
                if (linked !== true) {
                  status.textContent = t(
                    'No account was linked. Check the invitation address, expiry and email verification. Existing memberships need separate review.',
                    'Nenhuma conta foi vinculada. Confira o endereço, a validade do convite e a confirmação do e-mail. Vínculos existentes exigem análise.',
                  );
                  return;
                }
                await refresh();
                status.textContent = teacher.name + ' · ' + t(
                  'Linked. Sign in to Campus with the teacher account.',
                  'Vinculado. Entre no Campus com a conta docente.',
                );
              },
            ),
          ) : null,
          !teacher.assigned
            ? form(
                [line(t('Teacher email', 'E-mail do professor'), 'email', 'email')],
                t('Send private invitation', 'Enviar convite privado'),
                async (v) => {
                  const invitation = await post('/rest/v1/rpc/ashtra_invite_teacher', {
                    p_teacher_id: teacher.id,
                    p_email: v.email.trim(),
                    p_locale: pt ? 'pt-BR' : 'en',
                  });
                  await post('/functions/v1/send-approved-email', {
                    message_id: invitation.message_id,
                    action: 'send',
                  });
                  await refresh();
                },
              )
            : null,
          form(
            [line(t('Staff account ID', 'ID da conta da equipe'), 'account')],
            t('Link account', 'Vincular conta'),
            (v) => save('assign', { ...v, id: teacher.id }),
          ),
          teacher.assigned
            ? btn(t('Remove link', 'Desvincular'), () => save('assign', { id: teacher.id }), true)
            : null,
        ),
      );
  }
  function packageValidity(item) {
    if (item.test !== false || !Number.isFinite(Date.parse(item.expiresAt))) return null;
    const expiry = new Intl.DateTimeFormat(locale, {
      dateStyle: 'medium', timeStyle: 'short', timeZone: 'America/Sao_Paulo',
    }).format(new Date(item.expiresAt));
    const expired = Date.parse(item.expiresAt) <= Date.parse(data.now);
    const dateText = paragraph(t('Valid until ', 'Válido até ') + expiry + ' · America/Sao_Paulo');
    const expiredText = expired ? paragraph(t('Package expired. Unused credits: ', 'Pacote vencido. Créditos não utilizados: ') +
      (Number.isSafeInteger(item.expiredCredits) ? item.expiredCredits : 0)) : null;
    const days = Math.ceil((Date.parse(item.expiresAt)-Date.parse(data.now))/86400000);
    const threshold = [1,7,30,90].find(value=>days<=value);
    const reminder = !expired && threshold && item.balance>0
      ? paragraph(t('Use your remaining credits before expiry. Days remaining: ',
        'Use seus créditos restantes antes do vencimento. Dias restantes: ')+days) : null;
    if (!hq || data.role !== 'admin' || !item.purchase || item.paymentReview) return stack(dateText, expiredText, reminder);
    const until = line(t('New expiry (São Paulo time)', 'Novo vencimento (horário de São Paulo)'), 'until', 'datetime-local');
    const reason = field(t('Reason for exception', 'Motivo da exceção'), 'reason');
    const reasonInput = reason.querySelector('textarea');
    reasonInput.minLength = 5;
    reasonInput.maxLength = 500;
    const key = uuid();
    return stack(dateText, expiredText, reminder, disclosure(t('Extend package validity', 'Prorrogar validade do pacote'),
      paragraph(t('A documented exception. The original payment and accepted contract are unchanged.',
        'Exceção documentada. O pagamento e o contrato aceito não são alterados.')),
      form([until, reason], t('Record extension', 'Registrar prorrogação'),
        async v => save('extend_package', {id:item.purchase,key,until:v.until,reason:v.reason.trim()}))));
  }
  function packageLedger() {
    const kinds = [
      ['payout',t('Payout allocation','Parcela do repasse')],
      ['bank',t('Bank receipt allocation','Parcela do crédito bancário')],
      ['refund',t('Refund','Reembolso')],['dispute',t('Dispute','Contestação')],
      ['nfse','NFS-e'],['nfse_cancel',t('NFS-e cancellation','Cancelamento de NFS-e')],
      ['adjustment',t('Correction','Correção')],
    ];
    function evidencePanel(o,page) {
      if (o.test_only!==false || !o.paid_at || !Array.isArray(o.evidence)) return null;
      const key=uuid();
      const ref=line(t('Internal document reference','Referência interna do documento'),'reference');
      const input=ref.querySelector('input');
      input.maxLength=80;
      input.pattern='[A-Za-z0-9][A-Za-z0-9._\\/\\-]{1,79}';
      const amount=line(t('Amount allocated to this order','Valor atribuído a este pedido'),'amount','number');
      Object.assign(amount.querySelector('input'),{min:'0.01',max:'999999999.99',step:'0.01'});
      const kind=field(t('Document type','Tipo de documento'),'kind',kinds);
      const currency=field(t('Currency','Moeda'),'currency',[['BRL','BRL'],['USD','USD']]);
      kind.querySelector('select').onchange=e=>{
        if(e.target.value.startsWith('nfse')) currency.querySelector('select').value='BRL';
      };
      const addRecord=form([kind,ref,line(t('Document date','Data do documento'),'effective','date'),currency,amount],
        t('Record reference','Registrar referência'),async v=>{
          const minor=allocationMinor(v.amount);
          if(v.kind.startsWith('nfse') && v.currency!=='BRL'){
            status.textContent=t('Use BRL for NFS-e.','Use BRL para NFS-e.'); return;
          }
          const label=kinds.find(([k])=>k===v.kind)[1];
          if (!window.confirm([label,v.reference,v.effective,money(minor,v.currency),
            t('Record this reference permanently?','Registrar esta referência permanentemente?')].join(' · '))) return;
          const result=await rpc('record_order_evidence',{id:o.id,key,kind:v.kind,reference:v.reference,
            effective:v.effective,currency:v.currency,minor,confirmed:true});
          if(result?.recorded!==true) throw Error('Evidence');
          await show(page);
          status.textContent=t('Reference recorded. Payment and credits unchanged.',
            'Referência registrada. Pagamento e créditos inalterados.');
        });
      return disclosure(t('Accounting references','Referências contábeis')+' · '+o.evidence.length,
        paragraph(t('Record only the order share of a documented amount. Use an internal reference without personal or bank details. Corrections require a new reference. This does not move money, issue an invoice or verify settlement.',
          'Registre apenas a parcela documentada deste pedido. Use uma referência interna sem dados pessoais ou bancários. Correções exigem uma nova referência. Este registro não movimenta dinheiro, não emite nota nem confirma a liquidação.')),
        ...o.evidence.map(e=>paragraph([kinds.find(([k])=>k===e.kind)?.[1],e.reference,e.effective,
          money(e.minor,e.currency)].join(' · '))),addRecord);
    }
    const downloadFinance = (orders,references=false) => {
      const columns=['order_id','mode','created_at','paid_at','presentment_currency','total_minor','refund_minor','review','disputed',
        'charge_id','balance_transaction_id','settlement_currency','original_gross_minor','original_fee_minor','original_net_minor',
        'exchange_rate','balance_status','available_on_utc','provider_checked_at','payout_status'];
      const cell = value => {
        let s=String(value ?? '');
        if (/^[=+@\-\t\r\n]/.test(s) && typeof value !== 'number') s="'"+s;
        return '"'+s.replaceAll('"','""')+'"';
      };
      const rows=orders.map(o=>{
        const f=o.finance || {};
        return [o.id,o.test_only?'sandbox':'live',o.created,o.paid_at,o.currency,o.total,o.refunded,o.review,o.disputed,
          f.charge,f.balance_transaction,f.currency,f.gross,f.fee,f.net,f.exchange_rate,f.status,
          f.available_on?new Date(f.available_on*1000).toISOString():'',f.checked_at,'not_verified'];
      });
      const table=references ? [['order_id','kind','internal_reference','document_date','currency','allocated_minor','recorded_at'],
        ...orders.filter(o=>o.test_only===false).flatMap(o=>(o.evidence || []).map(e=>
          [o.id,e.kind,e.reference,e.effective,e.currency,e.minor,e.recorded]))] : [columns,...rows];
      const url=URL.createObjectURL(new Blob([table.map(r=>r.map(cell).join(',')).join('\r\n')],{type:'text/csv;charset=utf-8'}));
      const a=node('a'); a.href=url; a.download=(references?'ash-tra-references-':'ash-tra-finance-')+new Date().toISOString().slice(0,10)+'.csv';
      document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),1000);
    };
    const list = stack();
    async function show(page) {
      const {offers,orders} = await rpc('package_ledger',{page});
      const state = o => {
        if (o.disputed) return t('Disputed','Contestado');
        if (o.late_capture) return t('Late payment','Pagamento tardio');
        if (o.refunded > 0) return o.refunded === o.total
          ? t('Refunded','Reembolsado') : t('Partial refund','Reembolso parcial');
        if (o.paid_at) return t('Payment confirmed','Pagamento confirmado');
        if (o.closed_reason) return o.closed_reason === 'expired'
          ? t('Expired','Expirado') : t('Closed','Encerrado');
        return o.checkout ? t('Payment pending','Pagamento pendente') : t('Order created','Pedido criado');
      };
      list.replaceChildren(
        disclosure(t('Package offers','Ofertas de pacotes'), ...offers.map(o=>row(
          node('strong',(o.teacher || o.display_name)+' · '+o.school),tag(o.quantity+' × '+money(o.total/o.quantity)),
          tag(o.enabled?t('Enabled','Ativa'):t('Disabled','Desativada')),paragraph(o.terms)))),
        paragraph(t('Match the order ID to Stripe before adjusting credits. Balances include reservations and restorations. Bank payouts are separate.',
          'Confira o ID do pedido na Stripe antes de ajustar créditos. O saldo inclui reservas e devoluções de créditos. Os repasses bancários são separados.')),
        orders.length ? btn(t('Export this page (CSV)','Exportar esta página (CSV)'),()=>downloadFinance(orders),true) : null,
        orders.some(o=>o.test_only===false && o.evidence?.length) ?
          btn(t('Export references on this page (CSV)','Exportar referências desta página (CSV)'),()=>downloadFinance(orders,true),true) : null,
        paragraph(t('Settlement figures are for the original charge, not refund adjustments or a bank payout. Missing values mean unverified.',
          'Os valores da liquidação são da cobrança original, não dos ajustes de reembolso ou do repasse bancário. Campos vazios não foram verificados.')),
        ...orders.map(o=>stack(
          row(tag(o.test_only?testLabel:t('Live','Produção')),node('strong',state(o)),
            o.review?tag(t('Review required','Revisão necessária')):
              o.reconciled && o.test_only ? tag(t('Test refund reconciled','Reembolso de teste conciliado')) : null),
          paragraph(date(o.created)+' · '+o.display_name+' · '+o.school),
          paragraph(t('Order ','Pedido ')+o.id),
          paragraph(money(o.total)+t(' · refunded ',' · reembolso ')+money(o.refunded)),
          o.finance ? paragraph(t('Original charge: gross / fee / net (minor units) ','Cobrança original: bruto / taxa / líquido (unidades mínimas) ')+
            [o.finance.gross,o.finance.fee,o.finance.net].join(' / ')+' '+o.finance.currency.toUpperCase()+
            ' · '+t('FX: ','Câmbio: ')+(o.finance.exchange_rate ?? '—')+' · '+date(o.finance.checked_at)) :
            paragraph(t('Processor settlement not verified','Liquidação do processador não verificada')),
          o.paid_at ? checkPurchase({purchase:o.id}) : null,
          evidencePanel(o,page),
          paragraph(t('Lessons ordered / credits granted / balance: ','Aulas pedidas / créditos concedidos / saldo: ')+
            [o.quantity,o.granted,o.balance].join(' / ')))),
        ...(!orders.length?[paragraph(t('No more orders.','Não há mais pedidos.'))]:[]),
        row(page?btn(t('Newer orders','Pedidos mais recentes'),()=>show(page-1),true):null,
          orders.length===25?btn(t('Older orders','Pedidos anteriores'),()=>show(page+1),true):null));
    }
    return stack(btn(t('Reconcile packages','Conferir pacotes'),()=>show(0),true),list);
  }
  function topic(key,title){
    const heading=node('h3',title);
    heading.dataset.topic=key;
    return heading;
  }
  function providerChecks() {
    const health = stack();
    const notice=paragraph('');
    notice.setAttribute('role','status');
    const diagnostics = btn(t('Check provider settings', 'Conferir configurações'), async () => {
      health.replaceChildren();
      notice.textContent=t('Checking settings…','Conferindo configurações…');
      let config;
      try {
        config=await post('/functions/v1/campus-access', { action: 'health' });
        if (!config || typeof config!=='object' || Array.isArray(config)) throw Error();
      } catch {
        notice.textContent=t('Settings unavailable. Try the check again.','Configurações indisponíveis. Tente novamente.');
        return;
      }
      notice.textContent=t('Settings checked at ','Configurações conferidas em ')+date(Date.now())+' · '+zone;
      const services = {
        turnstile: 'Turnstile',
        testCheckout: t('Test checkout enabled', 'Checkout de teste ativado'),
        testKey: t('Stripe test key', 'Chave de teste Stripe'),
        webhook: t('Stripe test signing secret', 'Segredo de assinatura de teste da Stripe'),
        emailKey: 'Resend',
        sender: t('Email sender', 'Remetente'),
        automation: t('Automation token', 'Token de automação'),
      };
      const flag = (key,label,yes,no) => row(node('strong',label), tag(
        config[key] === true ? yes : config[key] === false ? no : t('Unknown','Desconhecido')));
      const set = t('Set','Configurado'), missing = t('Missing or disabled','Ausente ou desativado');
      health.replaceChildren(
        ...Object.entries(services).map(([key,label]) => flag(key,label,set,missing)),
        node('h4', t('Stripe live payments','Pagamentos reais da Stripe')),
        flag('liveKey', t('API key format','Formato da chave da API'), t('Recognised','Reconhecido'),missing),
        flag('liveRead', t('Checkout read access','Leitura de sessões de pagamento'),
          t('Verified','Verificada'), t('Unverified','Não verificada')),
        flag('liveWebhook', t('Separate live signing secret','Segredo de assinatura de produção separado'),
          t('Present','Presente'),t('Missing or shared','Ausente ou compartilhado')),
        flag('liveSwitch', t('Sales switch','Chave de vendas'),t('On','Ativada'),t('Off','Desativada')),
        flag('liveOffer', t('Eligible live offer','Oferta válida em produção'),
          t('Found','Encontrada'), t('None verified','Nenhuma verificada')),
        paragraph(t('This read-only check cannot confirm signed webhook delivery, settlement or payout.',
          'Esta consulta não confirma a entrega do webhook assinado, a liquidação nem o repasse.')),
      );
    });
    return stack(diagnostics,notice,health);
  }
  function launchReview() {
    const counts=schoolSummary(data);
    const checks=node('div',null,'hq-groups');
    const link=(view,label)=>btn(label,()=>changeSection(view),true);
    function review(title,summary,copy,action) {
      const card=stack(node('h4',title),node('strong',summary),paragraph(copy),action);
      card.classList.add('sd-card','hq-review');
      checks.append(card);
    }
    const coverage=launchCoverage(data.teachers);
    const unknown=t('Unavailable','Indisponível');
    for(const school of ['english','portuguese']) {
      const item=coverage?.find(x=>x.school===school);
      const label=school==='english'?t('English School','Escola de Inglês'):t('Portuguese School','Escola de Português');
      review(label+' · '+t('Teaching hours','Horários de aula'),
        item?item.confirmed+' / '+item.linked+t(' active linked teachers confirmed',' docentes ativos vinculados confirmaram'):unknown,
        item? t('Teacher positions: ','Vagas docentes: ')+item.positions+t(' of 3 planned · Active: ',' de 3 previstas · Ativos: ')+item.active+
          t('. Each active teacher must be linked and confirm their own current timetable.',
            '. Cada docente ativo deve estar vinculado e confirmar os próprios horários atuais.'):
          t('The current roster could not be verified. Refresh before reviewing teaching coverage.',
            'Não foi possível verificar a equipe atual. Atualize antes de revisar a cobertura docente.'),
        link('staff',t('Review teacher access','Conferir acesso docente')));
    }
    review(t('Calendar and classroom','Agenda e sala de aula'),
      t('Calendar reviews listed · ','Revisões da agenda · ')+(counts.review??unknown),
      t('Check calendar sync. Join the same lesson as teacher and learner on separate devices and verify audio, video and shared writing.',
        'Confira a sincronização. Entre na mesma aula como docente e aluno em dispositivos diferentes e teste áudio, vídeo e escrita compartilhada.'),
      link('lessons',t('Find a lesson','Localizar uma aula')));
    review(t('Account and inbox','Conta e caixa de entrada'),t('Inbox check required','Verificação na caixa de entrada'),
      t('Complete password recovery with a controlled account. Confirm the invitation and reminder arrived in the intended inbox.',
        'Recupere a senha de uma conta de teste. Confira se o convite e o lembrete chegaram ao destinatário correto.'),
      link('email',t('Review email history','Ver histórico de e-mails')));
    review(t('Package sales','Venda de pacotes'),
      t('Live offers enabled · ','Ofertas ativas em produção · ')+(counts.offers??unknown),
      t('Open checkouts · ','Pagamentos em aberto · ')+(counts.pending??unknown)+
      t('. Check outstanding sessions even when offers are paused.','. Confira as sessões pendentes mesmo com as ofertas pausadas.'),
      link('operations',t('Review sales and calendar jobs','Ver vendas e tarefas da agenda')));
    review(t('Payment and credits','Pagamento e créditos'),t('Order evidence required','Comprovação do pedido'),
      t('For an authorised order, match the signed webhook to the payment, one credit allocation and the receipt.',
        'Para um pedido autorizado, confira o webhook assinado, o pagamento, a atribuição única dos créditos e o recibo.'),
      link('packages',t('Check an order','Conferir um pedido')));
    review(t('Settlement','Liquidação'),t('Bank evidence required','Comprovação bancária'),
      t('Match gross payment, fees and refunds to the payout and bank deposit. Keep the fiscal document separate from the receipt.',
        'Concilie o pagamento bruto, as taxas e os reembolsos com o repasse e o depósito bancário. Separe o documento fiscal do recibo.'),
      link('insights',t('Open financial reports','Abrir relatórios financeiros')));
    content.append(
      paragraph(t('This review cannot approve launch or enable sales. A zero count does not verify a workflow.',
        'Esta revisão não aprova o lançamento nem ativa vendas. Uma contagem zerada não comprova o funcionamento.')),
      topic('evidence',t('Evidence for both schools','Evidências das duas escolas')),checks,
      topic('external',t('Independent checks','Verificações independentes')),
      paragraph(t('Confirm the approved service address, privacy and accounting reviews, and a successful restore in an isolated environment. Keep evidence in authorised records.',
        'Confirme o endereço de prestação de serviços aprovado, as revisões de privacidade e contabilidade e a restauração em ambiente isolado. Guarde as evidências em registros autorizados.')),
      topic('providers',t('Provider settings','Configurações dos serviços')),providerChecks());
  }
  async function insights() {
    const query = (action, input = {}) =>
      post('/rest/v1/rpc/ashtra_school_metrics', { p_action: action, p_input: input });
    const metrics = await query('summary');
    if (!available()) return;
    const segments = [
      ['all', t('All confirmed', 'Todas as confirmações')],
      ['english', t('English', 'Inglês')],
      ['portuguese', t('Portuguese', 'Português')],
      ['ielts', 'IELTS'],
      ['celpe', 'Celpe-Bras'],
    ];
    const results = node('p');
    results.setAttribute('role', 'status');
    const delivery = stack();
    const deliveryLabels = {
      welcome: t('Welcome after profile setup','Boas-vindas após o cadastro'),
      payment: t('Payment and credit receipts','Comprovantes de pagamento e créditos'),
      refund: t('Refund updates','Atualizações de reembolso'),
      booking: t('Lesson confirmations, changes and cancellations','Confirmações, mudanças e cancelamentos de aula'),
      day: t('24-hour reminder','Lembrete de 24 horas'),
      hour: t('One-hour reminder','Lembrete de uma hora'),
      ten: t('Ten-minute reminder','Lembrete de dez minutos'),
      feedback: t('Published feedback','Feedback publicado'),
      submission: t('Homework received by teacher · opt-in','Tarefa entregue ao professor · opcional'),
      balance: t('Low credit balance · opt-in','Saldo baixo de créditos · opcional'),
      expiry: t('Package expiry · 90, 30, 7 and 1 day','Vencimento do pacote · 90, 30, 7 e 1 dia'),
    };
    const mailSettings = (options={}) => post('/rest/v1/rpc/ashtra_notice_settings', options);
    function renderDelivery(config) {
      const enabled = t('Enabled','Ativado'), disabled = t('Off','Desativado');
      const controls = Object.entries(deliveryLabels).filter(([kind]) => Object.hasOwn(config.rules,kind)).map(([kind,label]) => {
        const on = config.rules[kind] === true;
        return disclosure(label+' · '+(on ? enabled : disabled),
          paragraph(on ? t('Stop new automatic sends for this category.','Interromper novos envios automáticos desta categoria.')
            : t('Sends future messages to eligible accounts. Older drafts and sandbox lessons are excluded.',
                'Envia novas mensagens para contas elegíveis. Rascunhos anteriores e aulas de teste ficam de fora.')),
          btn(on ? t('Disable','Desativar') : t('Enable automatic email','Ativar e-mails automáticos'),async()=>{
            const saved = await mailSettings({p_kind:kind,p_enabled:!on});
            if (!available()) return;
            renderDelivery(saved);
            status.textContent=label+' · '+(saved.rules[kind] ? enabled : disabled);
          },true));
      });
      const results = new Map();
      const readbacks = [];
      const summary = paragraph('');
      summary.setAttribute('role','status');
      const labels = {
        delivered:t('Delivered', 'Entregue'),
        pending:t('Awaiting delivery', 'Aguardando entrega'),
        attention:t('Needs review', 'Requer atenção'),
        unknown:t('Unverified', 'Sem confirmação'),
      };
      const summarise = () => {
        summary.textContent = Object.entries(labels).map(([key,label]) =>
          label + ' · ' + [...results.values()].filter(v => v === key).length).join(' / ');
      };
      const receipts = config.recent.map(item => {
        const result=paragraph(words[item.status] || item.status);
        result.setAttribute('role','status');
        const check = async () => {
          let event;
          try {
            const receipt = await post('/functions/v1/send-approved-email',{action:'delivery',message_id:item.id});
            if (receipt?.ok === true && receipt.message_id === item.id) event = receipt.event;
          } catch { /* Only read provider state. Never resend on failure. */ }
          const outcome = deliveryOutcome(event);
          results.set(item.id, outcome);
          result.textContent = outcome === 'unknown' ? labels.unknown : 'Resend · ' + event;
          summarise();
        };
        if (item.status === 'sent') {
          results.set(item.id, 'unknown');
          result.textContent = t('Accepted by provider', 'Aceito pelo provedor');
          readbacks.push(check);
        } else if (item.status === 'failed') results.set(item.id, 'attention');
        else if (['approved','sending'].includes(item.status)) results.set(item.id, 'pending');
        return row(node('strong',deliveryLabels[item.kind] || item.kind),paragraph(date(item.created_at)),result,
          item.status==='sent' ? btn(t('Check delivery','Conferir entrega'),check,true)
            : tag(t('Attempts','Tentativas')+' · '+item.attempts));
      });
      summarise();
      const batch = btn(t('Check recent deliveries', 'Conferir entregas recentes'), async () => {
        for (const [index, check] of readbacks.entries()) {
          if (index) await new Promise(resolve => setTimeout(resolve, 650));
          if (!available() || !root.contains(delivery)) break;
          await check();
        }
      }, true);
      delivery.replaceChildren(...controls);
      if (receipts.length) add(delivery, node('h4', t('Recent messages','Mensagens recentes')),
        summary, readbacks.length ? batch : null, ...receipts);
    }
    try { renderDelivery(await mailSettings()); }
    catch { delivery.replaceChildren(paragraph(t('Could not load email settings.','Não foi possível carregar as configurações de e-mail.'))); }
    if (!available()) return;
    const schedule = stack();
    const school=field(t('School schedule','Agenda por escola'),'reportSchool',
      [['',t('Both schools','Ambas as escolas')],['english',t('English','Inglês')],['portuguese',t('Portuguese','Português')]],'',false);
    const select=school.querySelector('select');
    const empty=paragraph(t('No lessons in this period.', 'Nenhuma aula neste período.'));
    empty.hidden=Boolean(metrics.schedules.length);
    schedule.classList.add('hq-schedule');
    for (const s of metrics.schedules) {
      schedule.append(
        stack(
          node('strong', s.teacher + ' · ' + s.school),
          s.test ? tag(testLabel) : null,
          row(
            ...['held', 'booked', 'completed', 'absent', 'overdue', 'cancelled'].map((k) =>
              tag(words[k] + ' · ' + s[k]),
            ),
          ),
        ),
      );
    }
    select.onchange=()=>{
      let shown=0;
      Array.from(schedule.children).forEach((card,i)=>{
        card.hidden=Boolean(select.value && metrics.schedules[i].school!==select.value);
        if(!card.hidden)shown++;
      });
      empty.hidden=Boolean(shown);
    };
    content.replaceChildren(
      node('h3', t('30 days before and after today', '30 dias antes e depois de hoje')),
      school,schedule,empty,
      row(
        tag(metrics.lateJobs + t(' late reminders', ' lembretes atrasados')),
        tag(metrics.unspent + t(' unused credits', ' créditos disponíveis')),
      ),
      node('h3', t('School news', 'Novidades da escola')),
      row(...Object.entries(metrics.subscriptions).map(([k, v]) => tag((words[k] || k) + ' · ' + v))),
      paragraph(
        t(
          'Preview only. Includes confirmed subscriptions and excludes withdrawals and blocked addresses.',
          'Somente prévia. Inclui inscrições confirmadas e exclui cancelamentos e endereços bloqueados.',
        ),
      ),
      form(
        [field(t('Audience', 'Público'), 'segment', segments)],
        t('Count recipients', 'Contar destinatários'),
        async (input) => {
          const count = await query('audience', input);
          results.textContent = count.eligible + t(' eligible addresses', ' endereços elegíveis');
        },
      ),
      results,
      topic('finance',t('Reconciliation and accounting','Conciliação e contabilidade')),packageLedger(),
      node('h3', t('Payments needing review', 'Pagamentos em análise')),
      ...(metrics.paymentExceptions?.length
        ? metrics.paymentExceptions.map((item) => row(
            tag(({
              refunded: t('Refunded', 'Reembolsado'),
              partial_refund: t('Partial refund', 'Reembolso parcial'),
              late_capture: t('Late payment', 'Pagamento tardio'),
              disputed: t('Disputed', 'Contestado'),
              failed: t('Payment failed', 'Falha no pagamento'),
            })[item.kind] || item.kind),
            paragraph(date(item.recorded) + ' · ' + item.event_id),
            node('strong', money(item.amount) + t(' · refunded ', ' · reembolso ') + money(item.refunded)),
          ))
        : [paragraph(t('No exceptions recorded.', 'Nenhuma ocorrência registrada.'))]),
      topic('notifications',t('Automatic email','E-mails automáticos')),
      paragraph(t('Lesson notices go to the learner and assigned teacher. Feedback goes only to the learner.',
                  'Os avisos de aula vão para o aluno e o professor responsável. Apenas o aluno recebe o aviso de feedback.')),
      delivery,
      node('h3', t('Delivery review', 'Revisão de envios')),
      ...metrics.delivery.map((item) =>
        row(
          tag(words[item.status] || item.status),
          paragraph(date(item.created_at) + ' · ' + item.template_key + ' · ' + item.id.slice(0, 8)),
          item.test ? tag(testLabel) : null,
        ),
      ),
      topic('providers', t('Connections', 'Conexões')),
      paragraph(
        t(
          'Checks whether settings are present. Run a test to verify the connection.',
          'Confira os dados configurados. Faça um teste para verificar a conexão.',
        ),
      ),
      providerChecks(),
    );
  }
  function operations() {
    content.replaceChildren(
      node('h3', t('School records', 'Registros da escola')),
      paragraph(
        (data.leads??'—') +
          t(' contacts · ', ' contatos · ') +
          (data.unassigned??'—') +
          t(' active teachers without a login', ' docentes ativos sem vínculo'),
      ),
    );
    if (Number.isInteger(data.liveEnabled)) {
      content.append(topic('sales',t('Live package sales','Venda de pacotes em produção')),
        paragraph(t('Enabled offers · ','Ofertas ativas · ')+data.liveEnabled),
        paragraph(t('Unresolved checkout sessions · ','Sessões de pagamento pendentes · ')+(schoolSummary(data).pending??'—')),
        paragraph(t('Pausing stops new package purchases. Existing checkout sessions can still settle. Check outstanding payments in Stripe and keep webhooks running.',
          'A pausa impede novas compras de pacotes. Pagamentos já iniciados ainda podem ser concluídos. Confira as pendências na Stripe e mantenha os webhooks ativos.')));
      if (data.liveEnabled>0) content.append(btn(t('Pause all live package sales','Pausar todas as vendas de pacotes'),async ()=>{
        if (!window.confirm(t('Pause new live package purchases for both schools?',
          'Pausar novas compras de pacotes nas duas escolas?'))) return;
        const paused=await rpc('pause_live_offers',{confirmed:true});
        await refresh();
        if (paused?.enabled!==0 || data.liveEnabled!==0) throw Error('Check live offers');
        status.textContent=t('All live package offers are disabled.','Todas as ofertas de pacotes estão desativadas.');
      },true));
    }
    for (const [label, counts] of [
      ['Google Calendar',data.calendarJobs || {}],
      [t('Scheduled work', 'Tarefas agendadas'), data.jobs||{}],
      [t('Correspondence', 'Correspondências'), data.messages||{}],
    ]) {
      content.append(
        node('h3', label),
        row(...Object.entries(counts).map(([key, count]) => tag((words[key] || key) + ' · ' + count))),
      );
      if (!Object.keys(counts).length)
        content.append(paragraph(t('No records yet.', 'Ainda não há registros.')));
    }
    if (data.calendarReview?.length) {
      content.append(node('h3',t('Google Calendar · Review required','Google Agenda · Revisão necessária')),
        paragraph(t('Check the current event in Google Calendar and restore the connection first. A retry can notify participants. The list shows up to 50 live lessons.',
          'Confira o evento no Google Agenda e restabeleça a conexão antes de tentar novamente. A tentativa pode notificar os participantes. A lista mostra até 50 aulas reais.')));
      for (const job of data.calendarReview) {
        const action=job.operation==='cancel' ? t('Retry cancellation','Tentar cancelar novamente')
          : job.operation==='sync' ? t('Retry calendar sync','Tentar sincronizar novamente') : '';
        const detail=[job.school==='english'?t('English','Inglês'):t('Portuguese','Português'),
          date(job.starts_at),zone,job.id].join(' · ');
        content.append(stack(paragraph(detail),paragraph(t('Attempts · ','Tentativas · ')+job.attempts),
          action ? btn(action,async ()=>{
            if(!window.confirm(action+'? '+detail)) return;
            const result=await rpc('retry_calendar',{id:job.id,revision:job.revision,operation:job.operation,confirmed:true});
            if(result?.pending!==true) throw Error('Refresh');
            await refresh();
            status.textContent=t('Queued. Refresh to check the calendar result.',
              'Na fila. Atualize para conferir o resultado na agenda.');
          },true):paragraph(t('Check the past lesson manually. No invitation will be sent.',
            'Confira a aula passada manualmente. Nenhum convite será enviado.'))));
      }
    }
    content.append(node('h3', t('Recent staff and account activity', 'Atividade recente')));
    for (const event of data.audit||[])
      content.append(
        paragraph(
          date(event.occurred) +
            ' · ' +
            (words[event.action] || event.action) +
            ' · ' +
            String(event.subject||'').slice(0, 8),
        ),
      );
  }
  const landing = new URL(location.href);
  const savedReturn = history.state?.campusReturn;
  const pack = landing.searchParams.get('pack') ?? savedReturn?.pack;
  const returned = !hq && ['returned','cancelled'].includes(pack);
  const orderId = returned ? (landing.searchParams.has('pack') ? landing.searchParams.get('order') : savedReturn?.order) : null;
  if(returned && !preferred) {
    try {
      const params=new URLSearchParams(lessonPreference(sessionStorage.getItem(choiceKey)||''));
      sessionStorage.removeItem(choiceKey);
      if(params.size)preferred=readPreference(params);
    } catch { /* Private browsing can disable session storage. */ }
  }
  let checkOrder = Boolean(returned), returnOrder = null, returnTimer, attempts = 0;
  const recovery = stack();
  function scheduleCheck() {
    clearTimeout(returnTimer);
    if (!checkOrder || attempts >= 5 || view !== 'packages' || !available()) return;
    returnTimer = setTimeout(async () => {
      if (!available() || !root.isConnected || view !== 'packages' || !checkOrder) return;
      if (document.hidden || root.querySelector('details[open]')) return;
      if (busy) return scheduleCheck();
      attempts++;
      await task(refresh);
      if (checkOrder) scheduleCheck();
    }, [2500, 4000, 6000, 9000, 15000][attempts]);
  }
  function showRecovery() {
    recovery.replaceChildren();
    if (!checkOrder) return;
    recovery.append(paragraph(t('Check this purchase before starting another. If you have paid, do not pay again.',
      'Confira esta compra antes de iniciar outra. Se já pagou, não pague novamente.')),
      btn(t('Check payment now', 'Conferir pagamento agora'), refresh, true));
    const original = returnOrder;
    if (original?.state === 'pending' && pack === 'cancelled') {
      recovery.append(original.test ? tag(testLabel) : tag(t('One-time payment in USD','Pagamento único em USD')),
        btn(t('Resume checkout · ', 'Retomar pagamento · ') + money(original.total), async () => {
          const current = verifiedReturn(await rpc('order_status',{id:orderId}), orderId);
          if (current?.state !== 'pending' || current.test !== original.test || current.total !== original.total)
            return refresh();
          await openCheckout(current, original.total);
        }));
    }
  }
  async function receiptStatus() {
    const cancelled=pack==='cancelled';
    const order=/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(orderId||'')
      ? await rpc('order_status',{id:orderId}).catch(()=>null) : null;
    if (!available()) return;
    returnOrder = verifiedReturn(order, orderId);
    const state = returnOrder?.state || 'unknown';
    const messages={
      credited:order?.test===false
        ? t('Payment verified. Choose a time below to book your lesson.','Pagamento verificado. Escolha um horário abaixo para agendar a aula.')
        : t('Payment verified. Your test credits are listed below.','Pagamento verificado. Seus créditos de teste estão abaixo.'),
      review:t('This payment is under review. Contact the school before paying again.',
        'Pagamento em análise. Fale com a escola antes de pagar novamente.'),
      failed:t('Payment failed. No credits were issued.','O pagamento falhou. Nenhum crédito foi liberado.'),
      expired:t('This checkout expired. Check your balance before starting again.',
        'Este pagamento expirou. Confira seu saldo antes de tentar novamente.'),
      pending:cancelled?t('Checkout closed. No payment has been confirmed.','Pagamento encerrado sem confirmação.'):
        t('Waiting for payment verification. Refresh your balance before trying again.',
          'Aguardando a confirmação do pagamento. Atualize seu saldo antes de tentar novamente.'),
    };
    status.textContent=Object.hasOwn(messages,state)?messages[state]:t(
      'We could not verify this order. Check your balance or contact the school.',
      'Não foi possível verificar o pedido. Consulte o saldo ou fale com a escola.');
    // Keep just the opaque pending reference on this history entry. Always
    // resolve ownership, mode, amount and status again with the signed-in RPC.
    checkOrder = state === 'pending' || (!returnOrder && /^[a-f0-9-]{36}$/i.test(orderId || ''));
    const current = new URL(location.href);
    current.searchParams.delete('pack');
    current.searchParams.delete('order');
    const snapshot = {...history.state};
    if (checkOrder) snapshot.campusReturn = {order:orderId, pack};
    else delete snapshot.campusReturn;
    history.replaceState(snapshot,'',current);
    if(preferred)syncPreference();
    return state;
  }
  // HQ only. The Edge Function rechecks the signed-in administrator on each
  // call. The server supplies fixtures and chooses the proof recipient.
  async function emailCentre() {
    if (!hq || data.role !== 'admin') return;
    const api = body => post('/functions/v1/send-approved-email',body);
    const {templates,families,rules,pending,recent} = await api({action:'catalogue'});
    if (!available() || !templates?.length) throw Error('Email centre unavailable');
    const pick = (label,options,value)=>{
      const control=field(label,'choice',options,value);
      const select=control.querySelector('select');
      select.style.maxWidth='100%';
      return {control,select};
    };
    const family=pick(t('Collection','Coleção'),[['all',t('All messages','Todas as mensagens')],
      ...Object.entries(families).map(([key,name])=>[key,name[pt?1:0]])],'all');
    const locale=pick(t('Email language','Idioma do e-mail'),[['en','English'],['pt-BR','Português do Brasil']],pt?'pt-BR':'en');
    const brand=pick(t('Identity','Identidade'),[['parent','ASH-TRA'],['english',t('English School','Escola de Inglês')],
      ['portuguese',t('Portuguese School','Escola de Português')]],'parent');
    const template=pick(t('Message','Mensagem'),[],'');
    const search=line(t('Find a subject','Buscar assunto'),'subject','search','');
    const panel=stack(),preview=stack(),info=stack(),actions=row(),confirm=stack();
    let current, sample, sequence=0;
    const word=(en,br)=>locale.select.value==='pt-BR'?br:en;
    const mask=entry=>entry.subject[locale.select.value==='pt-BR'?1:0];
    const states={
      library:t('Editorial draft · no automatic send','Rascunho editorial · sem envio automático'),
      auth:t('Supabase Auth · managed in Authentication → Emails','Supabase Auth · configurações em Authentication → Emails'),
      draft:t('Request recorded · draft for review','Solicitação recebida · rascunho para revisão'),
      invite:t('Teacher invitation approved in HQ','Convite docente aprovado na gestão'),
      code:t('Account verification · one-use operator ticket','Verificação de conta · autorização de uso único'),
    };
    const triggers={
      booking:t('Current booking revision','Versão atual do agendamento'), welcome:t('First saved profile','Primeiro cadastro de perfil'),
      day:t('24 hours before class','24 horas antes da aula'),hour:t('One hour before class','Uma hora antes da aula'),
      ten:t('10 minutes before class','10 minutos antes da aula'), feedback:t('Feedback published','Publicação de feedback'),
      submission:t('First answer · teacher opt-in','Primeira entrega · adesão docente'),balance:t('Low balance · learner opt-in','Saldo baixo · adesão do aluno'),
      expiry:t('Package expiry','Vencimento do pacote'),
      payment:t('Payment and credit grant recorded','Pagamento e créditos registrados'),refund:t('Refund recorded','Reembolso registrado'),
    };
    function render(mode) {
      const surface=node('div');
      surface.style.cssText='width:100%;max-width:'+(mode==='phone'?360:680)+'px;margin:auto;overflow:auto';
      preview.replaceChildren(surface);
      if(mode==='text'){
        surface.style.whiteSpace='pre-wrap';surface.style.overflowWrap='anywhere';surface.textContent=sample.text;return;
      }
      // Do not relax the site CSP for email HTML. Rebuild a non-interactive
      // subset with no href, event handlers, form fields or external pixels.
      const parsed=new DOMParser().parseFromString(sample.html,'text/html');
      const safe=n=>{
        if(n.nodeType===3)return document.createTextNode(n.textContent);
        if(!['TABLE','TBODY','TR','TD','DIV','H1','STRONG','P','BR','A','IMG'].includes(n.nodeName))return null;
        const child=node(n.nodeName==='A'?'span':n.nodeName.toLowerCase());
        // DOMParser under the HQ content policy preserves source attributes
        // but can leave the parsed CSS declaration empty. Copy only inert
        // presentation properties from the renderer, never a URL or a rule.
        for(const declaration of (n.getAttribute('style')||'').split(';')){
          const index=declaration.indexOf(':');
          if(index<1)continue;
          const key=declaration.slice(0,index).trim(),value=declaration.slice(index+1).trim();
          if(!/^(?:color|background-color|display|width|height|max-width|max-height|overflow|overflow-wrap|word-break|font|letter-spacing|text-align|text-decoration|text-transform|border|border-collapse|border-top|border-bottom|padding|padding-left|margin|table-layout)$/.test(key))continue;
          if(/^[a-zA-Z0-9#%.,' /-]+$/.test(value))child.style.setProperty(key,value);
        }
        for(const key of ['width','height','valign','align','role','alt','cellpadding','cellspacing'])
          if(n.hasAttribute(key))child.setAttribute(key,n.getAttribute(key));
        if(n.nodeName==='IMG'){
          const path=new URL(n.src);
          if(path.origin!==location.origin && path.origin!=='https://ash-tra.com')return null;
          if(!['/assets/brand/masthead.webp','/media/edition/moher-m.webp','/media/features/paraty-m.webp'].includes(path.pathname))return null;
          child.src=path.pathname;
        }
        for(const el of n.childNodes){const item=safe(el);if(item)child.append(item);}
        return child;
      };
      const shadow=surface.attachShadow({mode:'closed'});
      for(const el of parsed.body.childNodes){const item=safe(el);if(item)shadow.append(item);}
    }
    async function show(){
      const n=++sequence;
      preview.replaceChildren(); info.replaceChildren(); actions.replaceChildren();confirm.replaceChildren();
      const entry=templates.find(x=>x.id===template.select.value);
      if(!entry){info.append(paragraph(t('No matching subject.','Nenhum assunto encontrado.')));return;}
      const choice={template:entry.id,school:brand.select.value,locale:locale.select.value};
      const controls=formBox.querySelectorAll('input,select');
      controls.forEach(control=>control.disabled=true);
      let result;
      try { result=await api({action:'preview',...choice}); }
      finally { controls.forEach(control=>control.disabled=false); }
      if(n!==sequence||!available())return;
      current=choice;sample=result;
      const automation=states[entry.rule] || triggers[entry.rule]+' · '+(rules[entry.rule]===true?
        t('Automatic for eligible accounts','Automático para contas elegíveis'):t('Automation off','Automação desativada'));
      info.append(tag(automation),node('strong',sample.subject),paragraph(sample.preheader));
      const ask=btn(t('Send myself a sample','Enviar uma amostra para mim'),()=>{
        const frozen=current;
        confirm.replaceChildren(paragraph(t('Send this fictitious example only to your verified administrator inbox? One sample per minute.',
          'Enviar este exemplo fictício apenas ao e-mail verificado da sua conta de administração? Uma amostra por minuto.')),
          row(btn(t('Confirm sample','Confirmar amostra'),async()=>{
            if(frozen!==current||frozen.template!==template.select.value||
               frozen.school!==brand.select.value||frozen.locale!==locale.select.value)return;
            confirm.replaceChildren();
            const sent=await api({action:'proof',...frozen,confirm:true});
            if(sent.accepted===true)status.textContent=t('Sample accepted by Resend. Check your inbox.','Amostra aceita pela Resend. Confira sua caixa de entrada.');
          }),btn(t('Cancel','Cancelar'),()=>confirm.replaceChildren(),true)));
      },true);
      actions.append(btn('Desktop',()=>render('desktop'),true),btn(t('Mobile','Celular'),()=>render('phone'),true),
        btn(t('Plain text','Texto simples'),()=>render('text'),true),ask);
      render('desktop');
    }
    function filter(){
      const needle=search.querySelector('input').value.toLowerCase().trim();
      const previous=template.select.value||'invitation';
      template.select.replaceChildren();
      const matching=templates.filter(e=>(family.select.value==='all'||family.select.value===e.family)&&
        (mask(e)+' '+e.id).toLowerCase().includes(needle)).sort((a,b)=>Number(a.rule==='library')-Number(b.rule==='library'));
      for(const e of matching)template.select.add(new Option(mask(e)+(e.id.startsWith('teacher_')?word(' · Teacher',' · Docente'):''),e.id));
      if(matching.some(e=>e.id===previous))template.select.value=previous;
    }
    const formBox=stack(row(family.control,locale.control,brand.control),search,template.control);
    for(const control of [family.select,locale.select,search.querySelector('input')])control.onchange=()=>{filter();task(show);};
    for(const control of [template.select,brand.select])control.onchange=()=>task(show);
    const diary=stack();
    for(const j of pending)diary.append(row(tag(j.test_only?t('Sandbox','Teste'):j.school),
      paragraph((triggers[j.kind]||j.kind)+' · '+date(j.due))));
    if(!pending.length)diary.append(paragraph(t('No scheduled lesson notices.','Nenhum aviso de aula agendado.')));
    const ledger=stack(),attention=stack();
    const observedLabel=event=>({
      delivered:t('Delivered','Entregue'),opened:t('Opened','Aberto'),clicked:t('Link followed','Link acessado'),
      failed:t('Delivery failed','Falha na entrega'),bounced:t('Bounced','Devolvido'),complained:t('Spam complaint','Denúncia de spam'),
      suppressed:t('Suppressed','Envio bloqueado'),sent:t('Accepted by provider','Aceito pelo provedor'),
      queued:t('Queued','Na fila'),scheduled:t('Scheduled','Agendado'),delivery_delayed:t('Delayed','Entrega atrasada'),
    })[event]||t('Unverified','Sem confirmação');
    let issues=0;
    for(const item of recent){
      const event=paragraph(item.observed?'Resend · '+observedLabel(item.observed):item.status==='sent'?
        t('Accepted by provider','Aceito pelo provedor'):(words[item.status]||item.status));
      const description=[item.template_key,item.kind,item.audience].filter(Boolean).join(' · ');
      if(!item.sandbox&&(item.status==='failed'||deliveryOutcome(item.observed)==='attention'||
          (item.status==='sending'&&Date.parse(item.created_at)<Date.now()-3600000))){
        issues++;
        attention.append(row(node('strong',description),paragraph(date(item.created_at)),
          paragraph(event.textContent),paragraph(t('Queue reference','Referência na fila')+' · '+item.id)));
      }
      ledger.append(row(node('strong',description),
        tag(item.sandbox?t('Sandbox','Teste'):date(item.created_at)),event,
        item.status==='sent'&&!item.sandbox?btn(t('Check delivery','Conferir entrega'),async()=>{
          const receipt=await api({action:'delivery',message_id:item.id});
          if(receipt.message_id===item.id&&receipt.ok)event.textContent='Resend · '+observedLabel(receipt.event);
        },true):null));
    }
    add(panel,node('h3',t('Email centre','Central de e-mails')),
      paragraph(templates.length+t(' messages · Examples use fictitious details. Preview links are inactive.',
        ' mensagens · As amostras usam dados fictícios. Os links da prévia ficam inativos.')),
      issues?disclosure(t('Check these messages','Conferir mensagens')+' · '+issues,
        paragraph(t('Check the provider record before retrying. Never resend a private invitation from a previous booking.',
        'Consulte o registro do provedor antes de tentar outra vez. Nunca reenvie um convite privado de um agendamento anterior.')),attention):null,
      formBox,info,actions,confirm,preview,disclosure(t('Scheduled notices','Avisos agendados'),diary),
      disclosure(t('Latest 50 messages','Últimas 50 mensagens'),ledger),
      btn(t('Manage email rules in Reports','Gerenciar regras em Relatórios'),()=>changeSection('insights'),true));
    content.replaceChildren(panel);
    filter();await show();
  }
  let revision=0;
  async function draw() {
    if (!available()) return;
    const render=++revision;
    const names = {
      overview:t('Overview','Visão geral'),launch:t('Launch review','Revisão de lançamento'),security:t('Account security','Segurança da conta'),
      schedule: t('Calendar','Agenda'),
      lessons: t('Lessons', 'Aulas'),
      hours: hq ? t('Teaching hours','Horários de aula') : t('My hours', 'Meus horários'),
      packages: t('Credits', 'Créditos'),
      contacts: t('Contacts', 'Contatos'),
      staff: t('Staff access', 'Equipe'),
      operations: t('Operations', 'Operações'),
      insights: t('Reports', 'Relatórios'),
      email: t('Email centre','Central de e-mails'),
    };
    names.materials=t('Materials','Materiais');
    names.progress = t('Progress', 'Progresso');
    names.profile = t('Profile', 'Perfil');
    names.settings = t('Reminders', 'Lembretes');
    names.office = t('Course office', 'Secretaria');
    const views = permitted(data.role);
    if (!views.includes(view)) view = 'lessons';
    host.dataset.section = view;
    title.textContent = view === 'lessons'
      ? hq ? t('Lesson overview', 'Visão geral das aulas')
        : data.role === 'staff' ? t('Teaching diary', 'Agenda docente') : t('My lessons', 'Minhas aulas')
      : ({
          overview:t('Both schools','Ambas as escolas'),
          materials:t('Lesson library','Biblioteca de aulas'),
          schedule:t('My calendar','Minha agenda'),
          packages: hq ? t('Payments and credits','Pagamentos e créditos') : t('Credits and booking','Créditos e reservas'),
          settings: t('Email preferences','Preferências de e-mail'),
          profile: t('My learning goals','Meus objetivos'),
          progress: t('Learning progress','Progresso de aprendizagem'),
          office: t('Course records and support','Registros e suporte'),
          hours: t('Teaching availability','Disponibilidade para aulas'),
          insights: t('School reports','Relatórios da escola'),
        }[view] || names[view]);
    tabs.replaceChildren();
    for (const key of views) {
      const control = btn(names[key], () => changeSection(key), view !== key);
      control.dataset.view = key;
      control.setAttribute('aria-pressed', String(view === key));
      tabs.append(control);
    }
    content.replaceChildren();
    updateNavigation?.();
    head.querySelector('button').hidden = view === 'office';
    if (view === 'office') return;
    if (view === 'overview')return overview();
    if (view === 'launch')return launchReview();
    if (view === 'security')return securityPanel(render);
    if (view === 'profile') {
      const panel=await learnerProfile();
      if(available() && render===revision)content.append(panel);
      return;
    }
    if (view === 'settings') {
      content.append(activityPanel());
      try {
        const panel=await mailPreferences();
        if(available() && render===revision)content.append(panel);
      } catch {
        if(!available() || render!==revision)return;
        content.append(paragraph(t('Email preferences unavailable. Refresh to try again.',
          'Preferências de e-mail indisponíveis. Atualize para tentar novamente.')));
      }
      return;
    }
    if (view === 'materials') return library();
    if (view === 'progress') return campusProgress();
    if (view === 'contacts') return contacts();
    if (view === 'hours') return teacherHours();
    if (view === 'staff') return staff();
    if (view === 'operations') return operations();
    if (view === 'insights') return insights();
    if (view === 'email') return emailCentre();
    if (view==='schedule') return showCalendar();
    const student=!hq && data.role==='learner';
    const review=student && (returnOrder?.state==='review' || [...data.packages,...data.lessons].some(x=>x.paymentReview&&!closedTestRefund(x)));
    if(student) {
      content.append(balancePanel());
      if(review || checkOrder)content.append(row(
        paragraph(review?t('Payment under review. Contact the school before paying again.','Pagamento em análise. Fale com a escola antes de pagar novamente.'):
          t('Waiting for payment verification.','Aguardando verificação do pagamento.')),
        view==='lessons'?btn(t('Review payments','Consultar pagamentos'),()=>changeSection('packages'),true):null));
    }
    if (view === 'packages') {
      if(student)content.append(zonePicker());
      if(student && preferred)content.append(btn(t('Clear preferred time','Limpar preferência de horário'),async()=>{
        preferred=null;syncPreference();await draw();
      },true));
      if (preferred && data.role==='learner') content.append(paragraph(
        [programmeLabel(preferred.programme,locale),focusLabel(preferred.focus,locale)].filter(Boolean).join(' · ')+' · '+date(preferred.start)+' · '+zone+
        t(' · Preferred time only. Confirm availability before booking.',
          ' · Horário de preferência. Confira a disponibilidade antes de agendar.')));
      if (checkOrder) {
        showRecovery();
        content.append(recovery);
        scheduleCheck();
      }
      for (const item of data.money || [])
        content.append(
          row(
            tag((item.test_only ?? item.test) ? testLabel : t('Recorded payments', 'Pagamentos registrados')),
            node('strong', money(item.cents, item.unit)),
            paragraph(String(item.payments) + t(' payments', ' pagamentos')),
          ),
        );
      if(student) {
        const historyPanel=stack(paragraph(t('Receipts document payments. The school issues NFS-e separately through its accountant.',
          'Os comprovantes registram pagamentos. A escola emite a NFS-e separadamente com a contabilidade.')));
        const records=[...data.packages,...data.lessons.filter(l=>l.amount && l.paid && !l.pack)]
          .sort((a,b)=>Date.parse(b.paid)-Date.parse(a.paid));
        for(const item of records) {
          const amount=item.total??item.amount;
          historyPanel.append(stack(row(node('strong',item.teacher),
            item.test?tag(testLabel):null,
            Number.isSafeInteger(amount)?node('strong',money(amount,item.currency)):null,
            item.paid?paragraph(date(item.paid)):null),
            item.paymentReview?reviewTag(item):item.paid && Number.isSafeInteger(amount)?receipt(item):null,
            item.purchase && item.test===false?downloadContract(item):null,
            item.purchase?withdrawal(item):null));
        }
        if(!records.length)historyPanel.append(paragraph(t('No payments recorded.','Nenhum pagamento registrado.')));
        const history=disclosure(t('Payment history, receipts and contracts','Histórico de pagamentos, comprovantes e contratos'),historyPanel);
        history.open=location.pathname==='/portal/invoices/' || Boolean(review);
        content.append(history);
        if(!checkOrder && !review) content.append(catalogue());
        content.append(node('h3',t('Your lesson credits','Seus créditos de aula')));
      }
      const renewals = new Set();
      const credits = node('div',null,'sd-credits');
      if (data.packages.length) content.append(credits);
      const packages=preferred?[...data.packages].sort((a,b)=>Number(b.teacherId===preferred.teacher)-Number(a.teacherId===preferred.teacher)):data.packages;
      for (const item of packages) {
        const group = data.packages.filter(p => p.teacherId === item.teacherId && p.test === item.test);
        const balance = group.reduce((sum, p) => sum + p.balance, 0);
        const renew = !hq && !checkOrder && returnOrder?.state !== 'review' && data.role === 'learner' && item.teacherId &&
          typeof item.test === 'boolean' && !renewals.has(item.teacherId + '/' + item.test) &&
          group.every(p => (!p.paymentReview || (closedTestRefund(p) && p.balance === 0)) && Number.isSafeInteger(p.balance)) && balance <= 2;
        if (renew) renewals.add(item.teacherId + '/' + item.test);
        const creditCard = stack(
            node('h3', item.teacher),
            preferred && preferred.teacher===item.teacherId && Number.isFinite(preferred.start)
              ? paragraph(t('Preferred time · ','Horário preferido · ')+date(preferred.start)+' · '+zone+
                t(' · Check again before booking.',' · Confira antes de agendar.')) : null,
            paragraph(item.name),
            item.test === true ? tag(testLabel) : null,
            closedTestRefund(item) ? paragraph(t('No credits remain on this refunded order.', 'Não há créditos restantes neste pedido reembolsado.')) :
            pt ? paragraph('Aulas compradas: ' + item.quantity +
              (item.paymentReview ? ' · Créditos bloqueados: ' : ' · Créditos disponíveis: ') + item.balance +
              ' · Reservas: ' + item.reserved) : paragraph(
              item.quantity +
                t(' purchased · ', ' compradas · ') +
                item.balance +
                (item.paymentReview ? t(' on hold · ', ' bloqueadas · ') : t(' available · ', ' disponíveis · ')) +
                item.reserved +
                t(' reserved', ' reservadas'),
            ),
            packageValidity(item),
            student && canBook(item) ? pickTime(item, true) : null,
            !student && item.test === false && item.purchase ? downloadContract(item) : null,
            student ? null : withdrawal(item),
            item.paymentReview ? reviewTag(item) : student ? null : receipt(item),
            hq && item.purchase ? checkPurchase(item) : null,
            renew ? stack(paragraph(t('Credits left with this teacher · ','Créditos restantes com este docente · ') + balance),
              catalogue(item)) : null,
          );
        creditCard.classList.add('sd-card','sd-credit');
        credits.append(creditCard);
      }
      if (!data.packages.length)
        content.append(paragraph(t('No prepaid lessons yet.', 'Ainda não há aulas pré-pagas.')));
      if (!hq && data.role === 'learner') {
        const prefix = pt ? '/pt-br/' : '/';
        const quote = node('a', t('Request a package quote', 'Pedir orçamento de um pacote'));
        quote.href = prefix + 'request-quote/';
        const schedule = btn(t('Check lesson times','Consultar horários das aulas'),()=>changeSection('schedule'),true);
        content.append(row(quote, schedule));
      }
      return;
    }
    const zoneField=zonePicker();
    const grid = node('div', null, 'sd-grid');
    const cards = data.lessons.map(lesson);
    const filters = row();
    const matches = key => data.lessons.filter(l => lessonFollowUp(l, data.now, hq) === key);
    const teacher=!hq && data.role==='staff';
    const today=dayKey(data.now||Date.now(),zone);
    const assigned=data.lessons.filter(l=>l.teaching && l.status==='confirmed');
    const daily=assigned.filter(l=>dayKey(l.start,zone)===today || (Date.parse(l.start)<=Date.parse(data.now) && Date.parse(l.end)>Date.parse(data.now)))
      .sort((a,b)=>Date.parse(a.start)-Date.parse(b.start));
    const keys = Object.keys(followLabels).filter(key => matches(key).length);
    if (!keys.includes(followFilter)) followFilter = '';
    let learnerFilter;
    function filterLessons(key) {
      followFilter = key;
      for (const control of filters.children) {
        control.setAttribute('aria-pressed',String(control.value === key));
        control.className = control.value === key ? 'sd-primary' : 'sd-secondary';
      }
      grid.replaceChildren(...cards.filter((_,i) =>
        (!key || lessonFollowUp(data.lessons[i], data.now, hq) === key) &&
        (!learnerFilter?.value || learnerFilter.value===String(data.lessons[i].student||data.lessons[i].name))));
      if(!grid.childElementCount && learnerFilter?.value)grid.append(paragraph(t('No matching lessons.','Nenhuma aula encontrada.')));
    }
    if (keys.length) {
      for (const key of ['', ...keys]) {
        const control = btn(key ? followLabels[key] + ' · ' + matches(key).length
          : t('All on this page', 'Todas nesta página'), () => filterLessons(key), true);
        control.value = key;
        filters.append(control);
      }
    }
    filterLessons(followFilter);
    const next = upcomingOnPage(data.lessons, data.now);
    const spotlight = node('div', null, 'sd-spotlight');
    if (next) {
      const card = cards[data.lessons.indexOf(next)];
      const when = node('time', date(next.start) + ' · ' + zone);
      when.dateTime = new Date(next.start).toISOString();
      add(spotlight,
        stack(node('span', next.open ? t('Classroom open','Sala aberta') :
          student?t('Next lesson','Próxima aula'):t('Next on this page','Próxima nesta página'), 'sd-eyebrow'),
          node('h3', programmeLabel(next.subject, locale)), when,
          paragraph(next.own ? next.teacher : next.name + ' · ' + next.teacher),
          paragraph(t('Platform · ','Plataforma · ')+(next.classroomPlatform==='google_meet'?'Google Meet':'ASH-TRA Classroom')),
          next.test ? tag(testLabel) : null),
        btn(t('View lesson','Ver aula'), () => {
          if(learnerFilter)learnerFilter.value='';
          filterLessons('');
          card.tabIndex = -1;
          card.focus();
          card.scrollIntoView({block:'start'});
        }));
      if(next.open && !hq) spotlight.append(btn(next.classroomPlatform==='google_meet'
        ?t('Join Google Meet now','Entrar no Google Meet'):t('Enter classroom now','Entrar na sala agora'),async()=>{
        if(next.classroomPlatform==='google_meet') { await enterMeet(next,spotlight); return; }
        const {startClass}=await import('./lesson-room.mjs');
        await startClass({host:spotlight,post,lesson:next.id,pt,teacher:next.teaching,
          materialPanel:fileRequest ? materials(next) : null,
          onExit:()=>task(async()=>{if(!spotlight.isConnected||!next.teaching)return;followFilter='';nextStep={lesson:next.id,action:'report'};await refresh();})});
      }));
    } else if (!data.lessons.length) {
      add(spotlight, paragraph(page ? t('No lessons on this page.', 'Não há aulas nesta página.') :
        student ? t('Choose a teacher and lesson time to get started.', 'Escolha um docente e um horário para começar.') :
          t('No lessons scheduled yet.', 'Nenhuma aula agendada ainda.')));
    }
    if (!next && data.lessons.length && !hq) {
      spotlight.append(paragraph(student?t('No upcoming confirmed lessons.','Nenhuma aula futura confirmada.'):t('No upcoming confirmed lesson on this page.',
        'Não há próximas aulas confirmadas nesta página.')));
    }
    if (teacher) {
      const summary=node('div',null,'sp-metrics');
      for(const [name,count] of [[t('Today','Hoje'),daily.length],
        [t('Attendance due','Presenças pendentes'),matches('report').length],
        [t('Feedback due','Feedback pendente'),matches('publish').length],
        [t('Answers to review','Respostas para revisar'),matches('submitted').length]])
        summary.append(stack(node('span',name,'sd-eyebrow'),node('strong',String(count))));
      content.append(summary);
      if(page || data.lessons.length===80)content.append(paragraph(t('Counts and filters cover this page only.','Contagens e filtros consideram apenas esta página.')));
      const agenda=stack();
      agenda.classList.add('lr-agenda');
      const day=line(t('Teaching date','Data das aulas'),'teaching-date','date',today);
      const picker=day.querySelector('input');
      function showDay() {
        const entries=picker.value===today?daily:assigned.filter(l=>dayKey(l.start,zone)===picker.value)
          .sort((a,b)=>Date.parse(a.start)-Date.parse(b.start));
        agenda.replaceChildren();
        if(!entries.length)agenda.append(paragraph(t('No confirmed lessons on this date.','Nenhuma aula confirmada nesta data.')));
        for(const l of entries) {
          const follow=lessonFollowUp(l,data.now);
          const label=follow?followLabels[follow]:l.open?t('Classroom open','Sala aberta'):
            l.outcome?words[l.outcome]:t('Prepare lesson','Preparar aula');
          agenda.append(row(node('strong',timeLabel(l.start)),
            stack(node('strong',l.name),paragraph(programmeLabel(l.subject,locale))),
            l.paymentReview?reviewTag(l):null,l.calendarState && l.calendarState!=='synced'?tag(words.pending):null,
            btn(label,()=>{
              if(learnerFilter)learnerFilter.value='';
              filterLessons('');
              const card=cards[data.lessons.indexOf(l)];
              const target=follow==='report'?card.querySelector('[name="outcome"]'):
                follow==='publish'?card.querySelector('[name="feedback"]'):null;
              if(target?.closest('details'))target.closest('details').open=true;
              card.tabIndex=-1;(target||card).focus();card.scrollIntoView({block:'start'});
            },true)));
        }
      }
      picker.onchange=showDay;showDay();
      content.append(row(day,zoneField),agenda);
      const learners=new Map(assigned.map(l=>[l.student||l.name,l.name]));
      const byStudent=field(t('Assigned learner','Aluno atribuído'),'assigned',[['',t('All learners','Todos os alunos')],...learners],'',false);
      learnerFilter=byStudent.querySelector('select');
      learnerFilter.onchange=()=>filterLessons(followFilter);
      content.append(node('h3',t('Preparation and review','Preparação e revisão')),byStudent);
      spotlight.append(btn(t('Learner progress','Progresso dos alunos'),()=>changeSection('progress'),true));
      spotlight.append(btn(t('Review and confirm hours','Revisar e confirmar horários'), async () => {
        await changeSection('hours');
      }));
    }
    if (student) {
      const book = btn(t('Book a lesson', 'Agendar aula'), async () => {
        await changeSection('packages');
      });
      spotlight.append(book);
      spotlight.classList.add('sp-hero');
      spotlight.append(btn(t('Open calendar','Abrir agenda'),()=>changeSection('schedule'),true));
      if(!data.lessons.length && !data.packages.length)spotlight.append(btn(t('Set learning goals','Definir objetivos'),()=>changeSection('profile'),true));
      const recent=[...data.lessons].filter(l=>l.own && l.published && l.feedback)
        .sort((a,b)=>Date.parse(b.start)-Date.parse(a.start))[0];
      const due=matches('due')[0];
      const actions=node('div',null,'sp-actions');
      for(const [l,label,copy] of [[due,t('Homework due','Tarefa pendente'),due?.homework],
          [recent,t('Latest feedback','Feedback mais recente'),recent?.feedback]]) {
        if(!l)continue;
        actions.append(stack(node('span',label,'sd-eyebrow'),node('strong',l.teacher+' · '+date(l.start)),
          node('p',copy,'sp-preview'),btn(t('Go to lesson','Ir para a aula'),()=>{
            filterLessons('');
            const card=cards[data.lessons.indexOf(l)];
            card.tabIndex=-1;card.focus();card.scrollIntoView({block:'start'});
          },true)));
      }
      content.append(spotlight);
      if(actions.childElementCount)content.append(actions);
      if(data.lessons.length)content.append(node('h3',t('Lesson records','Registros de aulas')));
    }
    add(content,
      !student && spotlight.childElementCount ? spotlight : null,
      !teacher && data.lessons.length ? zoneField : null,
      keys.length ? filters : null,
      grid,
      !student && pager(page, data.lessons.length === 80, (n) => {
        page = n;
        return refresh();
      }),
    );
  }
  async function refresh() {
    const id = ++run;
    let next=await rpc('overview',{page});
    if (checkOrder) {
      if (!available() || id!==run) return;
      if (next.role==='learner') {
        if (!data) view='packages';
        const state=await receiptStatus();
        if (state==='credited' && !next.packages.some(item=>item.purchase===orderId))
          next=await rpc('overview',{page});
      } else checkOrder=false;
    }
    if (!available() || id !== run) return;
    if (hq && next?.role!=='admin') {
      data=null;
      tabs.replaceChildren();
      content.replaceChildren();
      title.textContent=t('Administrator access required','Acesso de administrador necessário');
      throw Error('Invalid HQ role');
    }
    if (!Array.isArray(next?.lessons) || !Array.isArray(next.packages)) throw Error('Invalid response');
    // A learner's next class, conflicts and homework can be on different overview pages.
    // Keep the original pagination for staff and HQ. Reject an inconsistent snapshot.
    if(!hq && next.role==='learner' && next.lessons.length===80) {
      const all=new Map(next.lessons.map(l=>[l.id,l]));
      for(let n=1;;n++) {
        const batch=await rpc('overview',{page:n});
        if(!available() || id!==run)return;
        if(batch?.role!=='learner' || !Array.isArray(batch.lessons))throw Error('Invalid lesson page');
        const count=all.size;
        for(const l of batch.lessons)all.set(l.id,l);
        if(batch.lessons.length<80)break;
        if(count===all.size)throw Error('Repeated lesson page');
      }
      next={...next,lessons:[...all.values()]};
    }
    if (!data) {
      const views=permitted(next.role);
      const requested=readSection(location.href,views) || previous;
      const currentPath=typeof location.pathname==='string'?location.pathname:new URL(location.href).pathname;
      const requestedRoot=currentPath.match(/^\/(?:pt-br\/)?(learner|teacher)(?:\/|$)/)?.[1];
      const authorisedRoot=next.role==='staff'?'teacher':next.role==='learner'?'learner':null;
      if(requestedRoot&&authorisedRoot&&requestedRoot!==authorisedRoot)
        history.replaceState(history.state,'',sectionURL(location.href,'lessons',undefined,next.role,hq));
      view=workspaceStart(views, currentPath, entry.get('view'), requested, returned,hq);
    }
    data = next;
    if (office && !pane.contains(office)) pane.append(office);
    await draw();
    if (nextStep && available() && view === 'lessons') {
      const card = [...root.querySelectorAll('article.sd-card')].find(el => el.dataset.lesson === nextStep.lesson);
      const control = card?.querySelector(nextStep.action === 'report' ? '[name="outcome"]' : '[name="feedback"]');
      const section = control?.closest('details');
      if (section) {
        section.open = true;
        section.scrollIntoView({block:'nearest'});
        control.focus({preventScroll:true});
      }
    }
    nextStep = null;
  }
  const head = add(node('div', null, 'sd-heading'), title, btn(t('Refresh', 'Atualizar'), refresh, true));
  const pane = add(node('div', null, 'sd-pane'), head, status, content);
  add(root, tabs, pane);
  if (host.ownerDocument) updateNavigation=navigation(host,tabs,title,pt,hq,restoreSection,()=>data?.role);
  await task(refresh);
  if (available()) {
    root.hidden = false;
    if (!data) {
      title.textContent = t('Workspace unavailable','Espaço indisponível');
      status.textContent = t('Could not load your workspace. Use Refresh to try again.',
        'Não foi possível carregar seu espaço. Clique em Atualizar para tentar novamente.');
    }
    if ((hq && view === 'staff') || (creditsEntry && view === 'packages')) root.scrollIntoView({ block: 'start' });
  }
}
