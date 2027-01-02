const API = 'https://girhytnjqizlklfpynkk.supabase.co';
// This is the same public, anon-only browser key used by Campus. Never add a server key.
const PUBLIC_KEY = 'sb_publishable_O7ivqw2NZAkH_tfFu-cq5g_g9cgFGB9';
const CHECKOUT_API = API + '/functions/v1/lesson-checkout';

const PROGRAMMES = {
  'everyday': ['Everyday Portuguese', 'Português cotidiano'],
  'professional': ['Professional Portuguese', 'Português profissional'],
  'celpe': ['CELPE-Bras', 'CELPE-Bras'],
  'study': ['Intensive Portuguese', 'Português intensivo'],
  'ielts-preparation': ['IELTS preparation', 'Preparação para o IELTS'],
  'academic-english': ['Academic English', 'Inglês acadêmico'],
  'professional-english': ['Professional English', 'Inglês profissional'],
  'english-conversation': ['English conversation', 'Conversação em inglês'],
};

const FOCUS = {
  academic:['Academic study','Estudos acadêmicos'], 'celpe-bras':['Celpe-Bras','Celpe-Bras'],
  everyday:['Everyday life','Dia a dia'], professional:['Work','Trabalho'],
  intensive:['Intensive study','Curso intensivo'],online:['Online lesson','Aula on-line'],general:['General study','Estudo geral'],
  private:['Private tuition','Aula particular'],brazilian:['Brazilian Portuguese','Português brasileiro'],
  interviews:['Job interview','Entrevista de emprego'], 'university-interview':['University interview','Entrevista universitária'],
  grammar:['Grammar','Gramática'], listening:['Listening','Compreensão oral'], speaking:['Public speaking','Apresentação oral'],
  travel:['Travel','Viagem'], writing:['Writing','Escrita'], reading:['Reading','Leitura'], vocabulary:['Vocabulary','Vocabulário'],
  pronunciation:['Pronunciation','Pronúncia'], university:['University','Universidade'], immigration:['Immigration appointments','Atendimentos de imigração'],
  naturalisation:['Naturalisation','Naturalização'], residency:['Life in Brazil','Vida no Brasil'], culture:['Culture','Cultura'],
  'ielts-general':['IELTS General Training','IELTS General Training'], 'ielts-academic':['IELTS Academic','IELTS Academic'],
  'ielts-speaking':['IELTS Speaking','IELTS Speaking'], 'ielts-writing':['IELTS Writing','IELTS Writing'],
  'ielts-speaking-assessment':['Speaking assessment','Avaliação oral'], 'ielts-writing-assessment':['Writing assessment','Avaliação de escrita'],
  'ielts-mocks':['IELTS mock','Simulado IELTS'], 'academic-writing':['Academic writing','Escrita acadêmica'],
  'personal-statements':['Personal statement','Carta de motivação'], 'professional-interviews':['Job interview','Entrevista de emprego'],
  'university-applications':['University application','Candidatura universitária'], 'university-interviews':['University interview','Entrevista universitária'],
  conversation:['Conversation','Conversação'], foreigners:['Getting started','Primeiros passos'], 'international-students':['Study in Brazil','Estudo no Brasil'],
};
export function focusLabel(key,locale) {
  return Object.hasOwn(FOCUS,key) ? FOCUS[key][locale==='pt-BR'?1:0] : '';
}
function copyOptions(source,target) {
  const focus=source.get('focus'), zone=source.get('zone');
  if (Object.hasOwn(FOCUS,focus)) target.set('focus',focus);
  if (zone && getZones().includes(zone)) target.set('zone',zone);
}
function teacherName(value,pt) {
  return /^Portuguese Teacher (\d+)$/i.test(value) && pt ? value.replace(/Portuguese Teacher/i,'Docente de português') : value;
}

// Only public schedule coordinates may survive registration. Never restore a redirect or payment state.
export function lessonPreference(query, now = Date.now()) {
  const params = new URLSearchParams(query);
  const teacher = params.get('teacher'), programme = params.get('programme'), start = params.get('start');
  const time = Date.parse(start);
  if (params.get('view') !== 'credits' || !Object.hasOwn(PROGRAMMES, programme) ||
      !/^[a-f0-9]{8}-(?:[a-f0-9]{4}-){3}[a-f0-9]{12}$/i.test(teacher) ||
      !Number.isFinite(time) || time <= now || new Date(time).toISOString() !== start) return '';
  const choice=new URLSearchParams({view:'credits',teacher,programme,start});
  copyOptions(params,choice);
  return choice.toString();
}

export function registrationPath(query,pt=false,now=Date.now()) {
  const params=new URLSearchParams(lessonPreference(query,now));
  if(pt) params.set('lang','pt');
  return '/portal/register/'+(params.size?'?'+params:'');
}

export function programmeLabel(key, locale = 'en') {
  const values = PROGRAMMES[key];
  if (!Object.hasOwn(PROGRAMMES, key)) return key.replaceAll('-', ' ');
  return values[locale === 'pt-BR' ? 1 : 0];
}

export function formatSlot(slot, timeZone, locale = 'en') {
  const start = new Date(slot.starts_at);
  if (!Number.isFinite(start.getTime())) throw new TypeError('Invalid lesson start');
  const date = new Intl.DateTimeFormat(locale === 'pt-BR' ? 'pt-BR' : 'en-GB', {
    weekday: 'long', day: 'numeric', month: 'long', year: 'numeric', timeZone,
  }).format(start);
  const time = new Intl.DateTimeFormat(locale === 'pt-BR' ? 'pt-BR' : 'en-GB', {
    hour: '2-digit', minute: '2-digit', hourCycle: 'h23', timeZone,
  }).format(start);
  return { date, time, key: date };
}

export function getZones(detected = 'America/Sao_Paulo') {
  const zones = new Set([detected, 'America/Sao_Paulo', 'UTC']);
  for (const zone of Intl.supportedValuesOf?.('timeZone') || []) zones.add(zone);
  return [...zones];
}

export function lessonRequestUrl(slot, programme, zone, locale = 'en', origin = 'https://ash-tra.com') {
  const base = locale === 'pt-BR' ? '/pt-br/' : '/';
  const schoolPath = slot.school === 'portuguese' ? 'portuguese' : 'english';
  const local = new Date(slot.starts_at);
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: slot.teacher_timezone || 'America/Sao_Paulo',
    year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit',
    hourCycle: 'h23',
  }).formatToParts(local);
  const part = Object.fromEntries(parts.map(({ type, value }) => [type, value]));
  const url = new URL(base + schoolPath + '/contact/', origin);
  url.searchParams.set('intent', 'lesson');
  url.searchParams.set('day', `${part.year}-${part.month}-${part.day}`);
  url.searchParams.set('hour', `${part.hour}:${part.minute}`);
  url.searchParams.set('zone', zone);
  url.searchParams.set('programme', programme);
  url.searchParams.set('teacher', slot.teacher_slug);
  url.searchParams.set('teacher-id', slot.teacher_id);
  url.searchParams.set('lesson-start', new Date(slot.starts_at).toISOString());
  return url.pathname + url.search;
}

// A preference is a protected enquiry. Only an explicit checkout uses the timed hold fields.
export function enquiryUrl(slot, programme, zone, locale) {
  const url = new URL(lessonRequestUrl(slot, programme, zone, locale), 'https://ash-tra.com');
  url.searchParams.delete('lesson-start');
  url.searchParams.delete('teacher-id');
  return url.pathname + url.search;
}

const labels = locale => locale === 'pt-BR' ? {
  english: 'Inglês', portuguese: 'Português brasileiro', school: 'Idioma', programme: 'Programa',
  zone: 'Seu fuso horário', loading: 'Consultando os horários publicados…', refresh: 'Atualizar horários',
  teacher: 'Docente', duration: 'Duração', durationValue: '60 minutos', price: 'Primeira aula',
  choose: 'Escolher horário', request: 'Continuar com a solicitação da aula',
  selected: 'Horário selecionado', empty: 'Não há horários abertos neste período. Tente atualizar ou fale com a escola.',
  noTeacher: 'Ainda não há professor de português com horários publicados. Fale com a escola para consultar esse idioma.',
  preference: 'Estes são os horários de trabalho da professora. Escolha sua preferência e a escola confirmará a disponibilidade por e-mail.',
  failed: 'Não foi possível carregar os horários agora. Atualize a página ou fale com a escola.',
  selectionLost: 'Esse horário já não aparece como disponível. Atualize a lista e escolha outro.',
  note: 'Os horários vêm da agenda atual da professora e aparecem no fuso escolhido. Selecionar um horário não o reserva.',
  payment: 'Este fluxo é só para testes: nenhum pagamento real nem aula de verdade será criado. O horário de teste não bloqueia a agenda real.',
  checkingPayment: 'Conferindo a confirmação do pagamento…',
  paymentConfirmed: 'Pagamento de teste confirmado. Esta não é uma aula real e nenhum valor real foi cobrado.',
  paymentPending: 'A confirmação do pagamento de teste ainda está sendo processada. Não tente pagar novamente; atualize esta página em instantes. Nenhuma aula real foi marcada.',
  paymentExpired: 'A reserva de teste expirou. Nenhuma aula real foi marcada. Escolha outro horário se estiver repetindo o teste.',
  paymentUnavailable: 'Não foi possível conferir o pagamento agora. Não pague novamente; fale com a escola para verificar.',
  paymentCancelled: 'O pagamento não foi concluído e a aula ainda não está marcada.',
  resumePayment: 'Continuar para o checkout de teste',
  contact: 'Falar com a escola',
} : {
  english: 'English', portuguese: 'Brazilian Portuguese', school: 'Language', programme: 'Programme',
  zone: 'Your time zone', loading: 'Checking the published schedule…', refresh: 'Refresh times',
  teacher: 'Teacher', duration: 'Length', durationValue: '60 minutes', price: 'First lesson',
  choose: 'Choose a time', request: 'Continue with the lesson request',
  selected: 'Selected time', empty: 'No open times in this date range. Refresh the list or contact the school.',
  noTeacher: 'No Portuguese teacher has published times yet. Contact the school to ask about this language.',
  preference: 'These are teaching hours. Choose a preferred time and the school will confirm availability by email.',
  failed: 'Live times could not load. Refresh the page or contact the school.',
  selectionLost: 'That time is no longer listed as available. Refresh the list and choose another.',
  note: 'Times come from the teacher’s current schedule and use the selected time zone. Choosing a time does not hold it.',
  payment: 'This flow is for testing only. It does not charge real money or book a real lesson, and the test slot does not block the real schedule.',
  checkingPayment: 'Checking payment confirmation…',
  paymentConfirmed: 'Test payment confirmed. This is not a real lesson booking, and no real money was charged.',
  paymentPending: 'Test payment confirmation is still processing. Do not retry the payment; refresh this page shortly. No real lesson is booked.',
  paymentExpired: 'The test reservation expired. No real lesson was booked. Choose another time if you are repeating the test.',
  paymentUnavailable: 'Payment could not be checked right now. Do not pay again; contact the school to verify.',
  paymentCancelled: 'Payment was not completed, so the lesson is not booked yet.',
  resumePayment: 'Continue to test checkout',
  contact: 'Contact the school',
};

function todayInSaoPaulo() {
  const p = Object.fromEntries(new Intl.DateTimeFormat('en-CA', {
    timeZone: 'America/Sao_Paulo', year: 'numeric', month: '2-digit', day: '2-digit',
  }).formatToParts(new Date()).map(({ type, value }) => [type, value]));
  return `${p.year}-${p.month}-${p.day}`;
}

// This read-only schedule includes school bookings and holds. It cannot verify
// external commitments, so it must never enable checkout.
export async function publishedHours(school, send = fetch) {
  const rows = [];
  const from = todayInSaoPaulo();
  const signal = AbortSignal.timeout(10000);
  for (let page = 0; page < 24; page++) {
    const url = new URL(API + '/rest/v1/rpc/ashtra_lesson_availability');
    url.searchParams.set('offset', String(rows.length));
    url.searchParams.set('limit', '1000');
    const response = await send(url, {
      method: 'POST', credentials: 'omit', redirect: 'error', cache: 'no-store', signal,
      headers: { apikey: PUBLIC_KEY, 'Content-Type': 'application/json' },
      body: JSON.stringify({ p_school: school, p_from: from, p_days: 28 }),
    });
    if (!response.ok) throw new Error('Schedule unavailable');
    const items = await response.json();
    if (!Array.isArray(items)) throw new Error('Invalid schedule');
    if (!items.length) return rows;
    rows.push(...items);
    if (items.length < 1000) return rows;
  }
  throw new Error('Schedule too large');
}

export async function readSchedule(school, send = fetch) {
  if (!['english', 'portuguese'].includes(school)) throw new Error('Unknown school');
  const url = new URL(API + '/functions/v1/google-calendar');
  url.searchParams.set('action', 'availability');
  url.searchParams.set('school', school);
  url.searchParams.set('from', todayInSaoPaulo());
  url.searchParams.set('days', '28');
  try {
    const response = await send(url, {
      method: 'GET', credentials: 'omit', redirect: 'error', cache: 'no-store',
      signal: AbortSignal.timeout(12000),
    });
    if (!response.ok) throw new Error('Calendar unavailable');
    const result = await response.json();
    if (!Array.isArray(result?.slots)) throw new Error('Invalid calendar response');
    return { slots: result.slots, checked: result.calendar_checked === true };
  } catch {
    return { slots: await publishedHours(school, send), checked: false };
  }
}

export async function readAvailability(school, send = fetch) {
  return (await readSchedule(school, send)).slots;
}

export function selectedSlot(rows, start, teacherId) {
  const instant = Date.parse(start);
  if (!Number.isFinite(instant)) return;
  const matching = rows.filter(row => Date.parse(row.starts_at) === instant &&
    (!teacherId || row.teacher_id === teacherId));
  // Older links have no teacher ID. Never silently assign a different teacher.
  if (matching.length === 1) return matching[0];
}

async function init(root) {
  const locale = document.documentElement.lang === 'pt-BR' ? 'pt-BR' : 'en';
  const copy = labels(locale);
  const school = root.querySelector('[data-lesson-school]');
  const programme = root.querySelector('[data-lesson-programme]');
  const zone = root.querySelector('[data-lesson-zone]');
  const status = root.querySelector('[data-lesson-status]');
  const results = root.querySelector('[data-lesson-results]');
  const selected = root.querySelector('[data-lesson-selected]');
  const refresh = root.querySelector('[data-lesson-refresh]');
  const teacherMeta = root.querySelector('[data-lesson-teacher-meta]');
  const priceMeta = root.querySelector('[data-lesson-price-meta]');
  if (!school || !programme || !zone || !status || !results || !refresh) return;

  const params = new URLSearchParams(location.search);
  let ready;
  function testCheckoutAvailable() {
    ready ??= fetch(CHECKOUT_API + '?availability=1', {
      method: 'POST', credentials: 'omit', redirect: 'error', cache: 'no-store',
      signal: AbortSignal.timeout(5000),
    }).then(async r => r.ok && (await r.json()).enabled === true).catch(() => false);
    return ready;
  }
  async function checkoutCall(body) {
    const response = await fetch(CHECKOUT_API, {
      method: 'POST', credentials: 'omit', redirect: 'error', cache: 'no-store',
      headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body),
      signal: AbortSignal.timeout(12000),
    });
    if (!response.ok) throw new Error('Checkout request failed');
    const result = await response.json();
    if (result.ok !== true) throw new Error('Checkout response was not accepted');
    return result;
  }

  function showPaymentCard(titleText, messageText, state = 'success') {
    if (selected) {
      selected.replaceChildren();
      const card = document.createElement('article');
      card.className = 'lesson-selected-card';
      const heading = document.createElement('h3');
      heading.textContent = titleText;
      const message = document.createElement('p');
      message.textContent = messageText;
      card.append(heading, message);
      selected.append(card);
    }
    status.textContent = titleText;
    status.dataset.state = state;
    results.replaceChildren();
  }

  async function showPaymentReturn() {
    const payment = params.get('payment');
    if (root.dataset.purpose !== 'book' || !['returned', 'cancelled'].includes(payment)) return false;
    if (payment === 'cancelled') {
      showPaymentCard(copy.paymentCancelled, copy.paymentCancelled, 'warning');
      let checkoutHandle = '';
      try { checkoutHandle = sessionStorage.getItem('ashtra_lesson_checkout_handle') || ''; } catch { /* unavailable */ }
      if (checkoutHandle && selected) {
        const button = document.createElement('button');
        button.type = 'button';
        button.className = 'planner';
        button.textContent = copy.resumePayment;
        button.addEventListener('click', async () => {
          button.disabled = true;
          try {
            const result = await checkoutCall({ action: 'checkout', checkout_handle: checkoutHandle, language: locale });
            if (new URL(result.url).origin !== 'https://checkout.stripe.com') throw new Error('Invalid Checkout URL');
            window.location.assign(result.url);
          } catch {
            showPaymentCard(copy.paymentUnavailable, copy.paymentUnavailable, 'warning');
          } finally {
            button.disabled = false;
          }
        });
        selected.querySelector('.lesson-selected-card')?.append(button);
      }
      return true;
    }

    const sessionId = params.get('session_id') || '';
    showPaymentCard(copy.checkingPayment, copy.checkingPayment, 'loading');
    if (!/^cs_test_[A-Za-z0-9]+$/.test(sessionId)) {
      showPaymentCard(copy.paymentUnavailable, copy.paymentUnavailable, 'warning');
      return true;
    }
    let value = 'pending';
    try {
      for (let attempt = 0; attempt < 6; attempt += 1) {
        const result = await checkoutCall({ action: 'status', session_id: sessionId });
        value = result.status;
        if (value === 'confirmed' || value === 'expired') break;
        await new Promise(resolve => setTimeout(resolve, 1500));
      }
    } catch {
      value = 'unavailable';
    }
    if (value === 'confirmed') {
      try { sessionStorage.removeItem('ashtra_lesson_checkout_handle'); } catch { /* unavailable */ }
      showPaymentCard(copy.paymentConfirmed, copy.paymentConfirmed, 'success');
    } else if (value === 'expired') {
      try { sessionStorage.removeItem('ashtra_lesson_checkout_handle'); } catch { /* unavailable */ }
      showPaymentCard(copy.paymentExpired, copy.paymentExpired, 'warning');
    } else if (value === 'pending' || value === 'unknown') {
      showPaymentCard(copy.paymentPending, copy.paymentPending, 'warning');
    } else {
      showPaymentCard(copy.paymentUnavailable, copy.paymentUnavailable, 'warning');
    }
    return true;
  }

  const initialSchool = params.get('school');
  if (initialSchool === 'english' || initialSchool === 'portuguese') school.value = initialSchool;
  const detected = Intl.DateTimeFormat().resolvedOptions().timeZone || 'America/Sao_Paulo';
  const allowedZones = getZones(detected);
  zone.replaceChildren(...allowedZones.map(value => new Option(value.replaceAll('_', ' '), value)));
  const requestedZone = params.get('zone');
  zone.value = allowedZones.includes(requestedZone) ? requestedZone : detected;

  const teacherLabel = document.createElement('label');
  const teacherTitle = document.createElement('span');
  teacherTitle.textContent = copy.teacher;
  const teacher = document.createElement('select');
  teacher.dataset.lessonTeacher = '';
  teacherLabel.append(teacherTitle, teacher);
  teacherLabel.hidden = true;
  programme.closest('label').after(teacherLabel);
  let calendarChecked = false;
  const all = new Map();
  const prefix = locale === 'pt-BR' ? '/pt-br/' : '/';
  const scheduleLinks = [...document.querySelectorAll(
    'a[href="' + prefix + 'book/"], a[href="' + prefix + 'availability/"]',
  )].filter(link => !link.hasAttribute('hreflang') && !link.hasAttribute('data-reading-switch'));
  function syncLanguageLink() {
    // Switching between the two schedules must not reset the course or zone.
    // Never propagate a checkout session or an old selected time.
    for (const link of scheduleLinks) {
      const next = new URL(link.href);
      next.search = '';
      next.searchParams.set('school', school.value);
      next.searchParams.set('zone', zone.value);
      for (const key of ['programme', 'teacher-id','focus']) {
        if (params.get(key)) next.searchParams.set(key, params.get(key));
      }
      link.href = next.pathname + next.search;
    }
    for (const link of document.querySelectorAll('[data-reading-switch]')) {
      const next = new URL(link.href);
      next.pathname = (locale === 'pt-BR' ? '' : '/pt-br') + location.pathname.replace(/^\/pt-br\//, '/');
      next.search = '';
      for (const key of ['school', 'programme', 'teacher-id', 'zone', 'start','focus']) {
        if (params.has(key)) next.searchParams.set(key, params.get(key));
      }
      link.href = next.href;
    }
  }
  let busy = false;
  function selectedProgramme() {
    const key = params.get('programme');
    if (key && [...programme.options].some(option => option.value === key)) programme.value = key;
  }

  function offerEnquiry() {
    const link = document.createElement('a');
    const next = new URL(prefix + school.value + '/contact/', location.origin);
    next.searchParams.set('intent', 'contact');
    next.searchParams.set('zone', zone.value);
    const subject = params.get('programme');
    if (subject && Object.hasOwn(PROGRAMMES, subject)) next.searchParams.set('programme', subject);
    copyOptions(params,next.searchParams);
    link.className = 'destination';
    link.href = next.pathname + next.search;
    link.textContent = copy.contact;
    results.append(link);
  }

  function linkFor(slot) {
    if (root.dataset.purpose !== 'book' || !params.has('start')) {
      const url = new URL(locale === 'pt-BR' ? '/pt-br/book/' : '/book/', location.origin);
      url.searchParams.set('school', slot.school);
      url.searchParams.set('teacher-id', slot.teacher_id);
      url.searchParams.set('programme', programme.value);
      url.searchParams.set('start', slot.starts_at);
      copyOptions(params,url.searchParams);
      url.searchParams.set('zone', zone.value);
      return url.pathname + url.search;
    }
    const url = new URL(lessonRequestUrl(slot, programme.value, zone.value, locale), location.origin);
    url.searchParams.set('checkout', 'test');
    return url.pathname + url.search;
  }

  const focusNote = document.createElement('strong');
  focusNote.className='lesson-focus';
  root.prepend(focusNote);
  let cursor = 0, span = 7;
  function render() {
    syncLanguageLink();
    results.replaceChildren();
    if (selected) selected.replaceChildren();
    focusNote.textContent=focusLabel(params.get('focus'),locale);
    focusNote.hidden=!focusNote.textContent;
    const schoolRows = all.get(school.value) || [];
    const candidates = schoolRows.filter(row => row.programme_key === programme.value);
    const teachers = new Map(candidates.map(row => [row.teacher_id, row.teacher_name]));
    const preferred = params.get('teacher-id');
    teacher.replaceChildren(...Array.from(teachers, ([id, name]) => new Option(teacherName(name, locale==='pt-BR'), id)));
    teacherLabel.hidden = !teachers.size;
    const ashlyn = candidates.find(row => row.teacher_slug === 'ashlyn');
    if (ashlyn) teacher.value = ashlyn.teacher_id;
    if (teachers.has(preferred)) teacher.value = preferred;
    if (preferred && !teachers.has(preferred) && !params.has('start')) {
      teacher.prepend(new Option(copy.teacher, ''));
      teacher.value = '';
    }
    const rows = candidates.filter(row => row.teacher_id === teacher.value);
    const first = rows[0];
    if (teacherMeta) {
      teacherMeta.hidden = !first;
      teacherMeta.replaceChildren();
      if (first?.teacher_slug === 'ashlyn') {
        const portrait = document.createElement('img');
        portrait.src = '/media/features/ashlyn-teaching-m.webp';
        portrait.alt = 'Ashlyn';
        teacherMeta.append(portrait);
      } else teacherMeta.hidden = true;
    }
    if (priceMeta) {
      priceMeta.hidden = !first;
      if (first) {
        const amount = new Intl.NumberFormat(locale === 'pt-BR' ? 'pt-BR' : 'en-US', {
          style: 'currency', currency: first.price_currency,
        }).format(first.price_cents / 100);
        priceMeta.textContent = copy.price + ' · ' + amount;
      }
    }
    if (first && !params.has('start')) {
      params.set('programme', programme.value);
      params.set('teacher-id', teacher.value);
      params.set('school', school.value);
      params.set('zone', zone.value);
      syncLanguageLink();
    }
    const picked = params.get('start');
    if (picked && root.dataset.purpose === 'book') {
      const match = (!params.has('programme') || params.get('programme') === programme.value)
        && selectedSlot(candidates, picked, preferred);
      if (!match) {
        status.textContent = copy.selectionLost;
        status.dataset.state = 'warning';
        const retry = document.createElement('button');
        retry.type = 'button';
        retry.textContent = locale === 'pt-BR' ? 'Ver outros horários' : 'See other times';
        retry.onclick = () => changeSelection(false);
        selected?.append(retry);
      } else if (selected) {
        const time = formatSlot(match, zone.value, locale);
        const card = document.createElement('article');
        card.className = 'lesson-selected-card';
        const heading = document.createElement('h3');
        heading.textContent = time.date;
        const details = document.createElement('p');
        details.textContent = `${copy.teacher} · ${teacherName(match.teacher_name,locale==='pt-BR')} · ${time.time} · ${zone.value}`;
        const price = document.createElement('p');
        const amount = new Intl.NumberFormat(locale === 'pt-BR' ? 'pt-BR' : 'en-US', {
          style: 'currency', currency: match.price_currency,
        }).format(match.price_cents / 100);
        price.textContent = `${copy.price} · ${amount}`;
        const action = document.createElement('a');
        action.className = 'planner';
        action.href = linkFor(match);
        action.textContent = locale === 'pt-BR' ? 'Abrir fluxo de teste' : 'Open test checkout form';
        const request = document.createElement('a');
        request.className = 'button';
        request.href = enquiryUrl(match, programme.value, zone.value, locale);
        const enquiry=new URL(request.href);
        copyOptions(params,enquiry.searchParams);
        request.href=enquiry.href;
        request.textContent = locale === 'pt-BR' ? 'Solicitar este horário' : 'Request this time';
        const email = document.createElement('a');
        const subject = locale === 'pt-BR' ? 'Solicitação de aula' : 'Lesson request';
        const message = (locale === 'pt-BR' ? 'Olá, gostaria de agendar esta aula.' : 'Hello, I’d like to request this lesson.')
          + '\n\n' + [match.teacher_name, programmeLabel(match.programme_key, locale), time.date,
            time.time + ' · ' + zone.value, new Date(match.starts_at).toISOString()].join('\n');
        email.href = 'mailto:ashtra.hq@gmail.com?subject=' + encodeURIComponent(subject) + '&body=' + encodeURIComponent(message);
        email.className = 'destination';
        email.textContent = locale === 'pt-BR' ? 'Solicitar aula por e-mail' : 'Request lesson by email';
        const help = document.createElement('p');
        help.textContent = locale === 'pt-BR'
          ? 'Use o formulário ou envie um e-mail. A escola verificará o horário e explicará como pagar. Ainda não há reserva.'
          : 'Use the form or send an email. The school will check the time and explain how to pay. No time has been reserved.';
        const sandbox = document.createElement('details');
        const summary = document.createElement('summary');
        summary.textContent = locale === 'pt-BR' ? 'Teste técnico de pagamento' : 'Checkout testing';
        const note = document.createElement('p');
        note.className = 'lesson-availability-note';
        note.textContent = copy.payment;
        sandbox.append(summary, note, action);
        const campus = document.createElement('a');
        campus.className = 'destination';
        const choice = new URLSearchParams({view:'credits',teacher:match.teacher_id,
          programme:match.programme_key,start:new Date(match.starts_at).toISOString()});
        copyOptions(params,choice);
        if (locale === 'pt-BR') choice.set('lang','pt');
        campus.href = '/campus/?' + choice;
        campus.textContent = locale === 'pt-BR' ? 'Já tem cadastro? Abra o Campus' : 'Already registered? Open Campus';
        const register = document.createElement('a');
        register.className = 'destination';
        register.href = '/portal/register/?' + choice;
        register.textContent = locale === 'pt-BR' ? 'Criar conta de aluno' : 'Create a student account';
        const course = document.createElement('p');
        course.textContent = programmeLabel(match.programme_key, locale) + ' · 60 min';
        const change = document.createElement('button');
        change.type = 'button';
        change.textContent = locale === 'pt-BR' ? 'Alterar horário' : 'Change time';
        change.onclick = () => { changeSelection(false); results.querySelector('.lesson-slot')?.focus(); };
        help.textContent = locale === 'pt-BR'
          ? 'O horário só fica reservado após a confirmação no Campus. Sem créditos? Consulte a escola sobre o pagamento.'
          : 'Your time is only reserved after confirmation in Campus. If you need credits, ask the school about payment.';
        card.append(heading, course, details, price, register, campus, change, help, request, email);
        if (calendarChecked && params.get('checkout') === 'test') testCheckoutAvailable().then(enabled => {
          if (enabled && card.isConnected) card.append(sandbox);
        });
        selected.append(card);
        status.textContent = calendarChecked ? copy.selected : copy.preference;
        status.dataset.state = calendarChecked ? 'success' : 'warning';
      }
      return;
    }
    if (school.value === 'portuguese' && !schoolRows.length) {
      status.textContent = copy.noTeacher;
      status.dataset.state = 'warning';
      offerEnquiry();
      return;
    }
    if (!rows.length) {
      status.textContent = copy.empty;
      status.dataset.state = 'empty';
      offerEnquiry();
      return;
    }
    // Use civil days in the visitor's zone. UTC arithmetic here is only for
    // adjacent date labels, so a daylight saving change cannot skip a day.
    const pt = locale === 'pt-BR';
    const language = pt ? 'pt-BR' : 'en-GB';
    const dateFormat = new Intl.DateTimeFormat('sv-SE', {
      timeZone: zone.value, year:'numeric', month:'2-digit', day:'2-digit',
    });
    const civil = instant => Date.parse(dateFormat.format(instant) + 'T00:00:00Z');
    const day = 86400000;
    const groups = new Map();
    for (const row of rows) {
      const key = civil(Date.parse(row.starts_at));
      if (!groups.has(key)) groups.set(key, []);
      groups.get(key).push(row);
    }
    const start = civil(Date.now());
    const finalInstant = Date.parse(todayInSaoPaulo() + 'T00:00:00-03:00') + 28 * day - 1;
    const last = Math.max(civil(finalInstant), ...groups.keys());
    const label = new Intl.DateTimeFormat(language, {timeZone:'UTC',weekday:'short',day:'numeric',month:'short'});
    const toolbar = document.createElement('div');
    toolbar.className = 'week-nav';
    const range = document.createElement('strong');
    const grid = document.createElement('div');
    grid.className = 'week-grid';
    function control(title, act) {
      const button = document.createElement('button');
      button.type = 'button';
      button.textContent = title;
      button.onclick = act;
      toolbar.append(button);
      return button;
    }
    const recurring = root.dataset.purpose === 'schedules';
    const dateLabel = document.createElement('label');
    dateLabel.textContent = recurring ? (pt ? 'Comparar a partir de' : 'Compare from') : (pt ? 'Ir para a data' : 'Jump to date');
    const jump = document.createElement('input');
    jump.type = 'date';
    jump.setAttribute('aria-label',dateLabel.textContent);
    const isoDay = value => new Date(value).toISOString().slice(0,10);
    jump.min = isoDay(start);
    jump.max = isoDay(last);
    jump.onchange = () => {
      if (jump.value && jump.reportValidity()) {
        cursor = jump.valueAsNumber;
        draw();
      }
    };
    dateLabel.append(jump);
    toolbar.append(dateLabel);
    range.setAttribute('aria-live','polite');
    const prev = control(pt ? 'Anterior' : 'Previous', () => { cursor -= (recurring ? 1 : span) * day; draw(); });
    toolbar.append(range);
    const next = control(pt ? 'Próximo' : 'Next', () => { cursor += (recurring ? 1 : span) * day; draw(); });
    const week = control(pt ? 'Semana' : 'Week', () => { span = 7; draw(); });
    const single = control(pt ? 'Dia' : 'Day', () => { span = 1; draw(); });
    const today = document.createElement('button');
    today.type='button';
    today.textContent=pt?'Hoje':'Today';
    today.onclick=()=>{cursor=start;draw();};
    const jumpGroup=document.createElement('div');
    jumpGroup.className='jump-group';
    dateLabel.replaceWith(jumpGroup);
    jumpGroup.append(dateLabel,today);
    if (recurring) {
      week.remove();
      single.remove();
      grid.classList.add('compare-days');
    }
    const summary = document.createElement('div');
    summary.className = 'time-summary';
    const count = document.createElement('span');
    count.setAttribute('role','status');
    const skip = document.createElement('button');
    skip.type = 'button';
    const dates = [...groups.keys()].sort((a,b) => a-b);
    const peak = Math.max(1,...dates.map(key => groups.get(key).length));
    summary.append(count, skip);
    results.append(toolbar, summary, grid);
    function draw() {
      cursor = Math.max(start, Math.min(cursor || Math.min(...groups.keys()), last));
      jump.value = isoDay(cursor);
      const end = recurring ? cursor + Math.min(3, Math.floor((last - cursor) / (7 * day))) * 7 * day :
        Math.min(cursor + (span - 1) * day, last);
      prev.disabled = cursor <= start;
      next.disabled = (recurring ? cursor : end) >= last;
      range.textContent = label.format(cursor) + (end > cursor ? ' – ' + label.format(end) : '');
      week.setAttribute('aria-pressed', String(span === 7));
      single.setAttribute('aria-pressed', String(span === 1));
      grid.classList.toggle('single-day', span === 1);
      grid.replaceChildren();
      for (let key = cursor; key <= end; key += recurring ? 7 * day : day) {
        const group = document.createElement('section');
        group.className = 'lesson-day';
        const heading = document.createElement('h3');
        heading.textContent = label.format(key);
        const list = document.createElement('div');
        list.className = 'lesson-slot-list';
        const slots = groups.get(key) || [];
        if (!slots.length) list.textContent = pt ? 'Sem horários' : 'No times';
        for (const row of slots.sort((a,b) => Date.parse(a.starts_at) - Date.parse(b.starts_at))) {
          const formatted = formatSlot(row, zone.value, locale);
          const link = document.createElement('a');
          link.className = 'lesson-slot';
          link.href = linkFor(row);
          link.dataset.start = row.starts_at;
          link.setAttribute('aria-label', formatted.date + ', ' + formatted.time + ' ' + zone.value + ', ' + teacherName(row.teacher_name,pt));
          const time = document.createElement('strong');
          time.textContent = formatted.time;
          link.append(time);
          list.append(link);
        }
        const measure = document.createElement('progress');
        measure.className = 'time-measure';
        measure.setAttribute('aria-hidden','true');
        measure.max = peak;
        measure.value = slots.length;
        group.append(heading, measure, list);
        grid.append(group);
      }
      const total = grid.querySelectorAll('.lesson-slot').length;
      count.textContent = pt
        ? (total === 1 ? '1 horário nesta seleção' : total + ' horários nesta seleção')
        : (total === 1 ? '1 time shown' : total + ' times shown');
      const later = dates.find(key => key > end && (!recurring || (key-cursor) % (7*day) === 0));
      skip.hidden = total > 0 || later === undefined;
      if (!skip.hidden) {
        skip.textContent = (pt ? 'Próxima data · ' : 'Next date · ') + label.format(later);
        skip.onclick = () => {
          cursor = later;
          draw();
          grid.querySelector('.lesson-slot')?.focus();
        };
      }
    }
    draw();
    status.textContent = calendarChecked ? '' : copy.preference;
    if (calendarChecked) delete status.dataset.state;
    else status.dataset.state = 'warning';
  }

  async function load() {
    if (busy) return;
    busy = true;
    syncLanguageLink();
    refresh.disabled = school.disabled = programme.disabled = teacher.disabled = true;
    if (selected) selected.replaceChildren();
    status.textContent = copy.loading;
    status.dataset.state = 'loading';
    if (teacherMeta) teacherMeta.hidden = true;
    if (priceMeta) priceMeta.hidden = true;
    results.replaceChildren();
    try {
      const loaded = await readSchedule(school.value);
      calendarChecked = loaded.checked;
      all.set(school.value, loaded.slots.filter(row =>
        row.school === school.value && Date.parse(row.starts_at) > Date.now()));
      programme.replaceChildren(new Option(copy.programme, ''));
      const keys = [...new Set((all.get(school.value) || []).map(row => row.programme_key))];
      for (const key of keys) programme.add(new Option(programmeLabel(key, locale), key));
      programme.disabled = keys.length === 0;
      if (keys.length) {
        selectedProgramme();
        // A linked programme without times must never become an unrelated course.
        if (!params.get('programme')) {
          programme.value = all.get(school.value).find(row => row.teacher_slug === 'ashlyn')?.programme_key || keys[0];
        }
      }
      render();
    } catch {
      all.delete(school.value);
      teacherLabel.hidden = true;
      status.textContent = copy.failed;
      status.dataset.state = 'warning';
      results.replaceChildren();
      programme.replaceChildren(new Option(copy.programme, ''));
      programme.disabled = true;
      offerEnquiry();
    } finally {
      busy = false;
      refresh.disabled = school.disabled = teacher.disabled = false;
    }
  }

  if (await showPaymentReturn()) return;

  function changeSelection(resetSchool) {
    cursor = 0;
    params.delete('start');
    params.set('school', school.value);
    params.set('zone', zone.value);
    if (resetSchool) {
      params.delete('focus');
      params.delete('programme');
      params.delete('teacher-id');
    } else {
      params.set('programme', programme.value);
      params.set('teacher-id', teacher.value);
    }
    history.replaceState(null, '', location.pathname + '?' + params);
    if (resetSchool) load();
    else render();
  }
  school.addEventListener('change', () => changeSelection(true));
  programme.addEventListener('change', () => { params.delete('focus'); teacher.value = ''; changeSelection(false); });
  teacher.addEventListener('change', () => changeSelection(false));
  zone.addEventListener('change', () => {
    cursor = 0;
    params.set('zone', zone.value);
    history.replaceState(null, '', location.pathname + '?' + params);
    if (!busy && all.has(school.value)) render();
  });
  refresh.addEventListener('click', load);
  load();
}

if (typeof document !== 'undefined') {
  document.querySelectorAll('[data-lesson-availability]').forEach(init);
}

// Only show named teaching assignments returned by the public calendar.
async function teachingList(root) {
  const pt = document.documentElement.lang === 'pt-BR';
  const status = root.querySelector('p');
  const schedules = await Promise.allSettled(['english', 'portuguese'].map(key => readSchedule(key)));
  const courses = new Map();
  for (const schedule of schedules) {
    if (schedule.status !== 'fulfilled' || !schedule.value.checked) continue;
    for (const row of schedule.value.slots) {
      if (!Object.hasOwn(PROGRAMMES, row.programme_key) || Date.parse(row.starts_at) <= Date.now()) continue;
      if (!courses.has(row.programme_key)) courses.set(row.programme_key, new Map());
      courses.get(row.programme_key).set(row.teacher_id, row);
    }
  }
  if (!courses.size) {
    status.textContent = pt ? 'Nenhum horário confirmado pelo calendário. Consulte as escolas acima.' :
      'No calendar-checked times to display. Use the school links above to check again.';
    return;
  }
  const label = document.createElement('label');
  label.textContent = pt ? 'Curso ' : 'Course ';
  const select = document.createElement('select');
  select.add(new Option(pt ? 'Todos os cursos' : 'All courses', ''));
  const cards = new Map();
  for (const [key, teachers] of courses) {
    const title = programmeLabel(key, pt ? 'pt-BR' : 'en');
    select.add(new Option(title, key));
    for (const row of teachers.values()) {
      if (!cards.has(row.teacher_id)) {
        const card = document.createElement('section');
        const heading = document.createElement('h3');
        heading.textContent = teacherName(row.teacher_name,pt);
        const actions = document.createElement('div');
        actions.className='study-links';
        card.append(heading,actions);
        cards.set(row.teacher_id,card);
      }
      const link = document.createElement('a');
      link.textContent = title;
      link.dataset.course = key;
      link.href = (pt ? '/pt-br' : '') + '/availability/?' +
        new URLSearchParams({school:row.school, programme:key, 'teacher-id':row.teacher_id});
      cards.get(row.teacher_id).lastElementChild.append(link);
    }
  }
  select.onchange = () => {
    for (const card of cards.values()) {
      for (const link of card.lastElementChild.children) link.hidden = !!select.value && link.dataset.course !== select.value;
      card.hidden=!card.querySelector('[data-course]:not([hidden])');
    }
  };
  label.append(select);
  status.textContent = pt ? 'Escolha um curso para consultar os horários do docente.' : 'Choose a course to see that teacher’s calendar.';
  root.append(label, ...cards.values());
  const choice=new URLSearchParams(location.search).get('programme');
  if (courses.has(choice)) {select.value=choice;select.onchange();}
}
if (typeof document !== 'undefined') document.querySelectorAll('[data-teaching-list]').forEach(teachingList);
