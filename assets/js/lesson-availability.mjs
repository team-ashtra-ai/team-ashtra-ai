const API = 'https://girhytnjqizlklfpynkk.supabase.co';
const PUBLISHABLE_KEY = 'sb_publishable_O7ivqw2NZAkH_tfFu-cq5g_g9cgFGB9';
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

const labels = locale => locale === 'pt-BR' ? {
  english: 'Inglês', portuguese: 'Português brasileiro', school: 'Idioma', programme: 'Programa',
  zone: 'Seu fuso horário', loading: 'Consultando os horários publicados…', refresh: 'Atualizar horários',
  teacher: 'Docente', duration: 'Duração', durationValue: '60 minutos', price: 'Primeira aula',
  choose: 'Escolher horário', request: 'Continuar com a solicitação da aula',
  selected: 'Horário selecionado', empty: 'Não há horários abertos neste período. Tente atualizar ou fale com a escola.',
  noTeacher: 'Ainda não há professor de português com horários publicados. Fale com a escola para consultar esse idioma.',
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

// A large roster can exceed PostgREST's response cap. Use the server's actual
// range, including when it is smaller than the configured project default.
export async function readAvailability(school, send = fetch) {
  const base = API + '/rest/v1/rpc/ashtra_lesson_availability';
  const params = JSON.stringify({ p_school: school, p_from: todayInSaoPaulo(), p_days: 28 });
  const slots = new Map();
  for (let offset = 0; ; ) {
    const response = await send(offset ? base + '?offset=' + offset : base, {
      method: 'POST', credentials: 'omit', redirect: 'error', cache: 'no-store',
      headers: { apikey: PUBLISHABLE_KEY, 'Content-Type': 'application/json' },
      body: params, signal: AbortSignal.timeout(12000),
    });
    if (!response.ok) throw new Error('Availability request failed');
    const rows = await response.json();
    if (!Array.isArray(rows)) throw new Error('Invalid availability');
    if (!rows.length) break;
    const range = response.headers.get('Content-Range')?.match(/^(\d+)-(\d+)\/(\d+|\*)$/);
    const before = slots.size;
    for (const row of rows) slots.set([row.teacher_id, row.programme_key, row.starts_at].join('/'), row);
    if (!range) break;
    if (Number(range[1]) !== offset || slots.size === before || slots.size > 50000)
      throw new Error('Schedule changed while loading');
    offset += rows.length;
    if (range[3] !== '*' && offset >= Number(range[3])) break;
  }
  return [...slots.values()];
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
  const all = new Map();
  let busy = false;
  function selectedProgramme() {
    const key = params.get('programme');
    if (key && [...programme.options].some(option => option.value === key)) programme.value = key;
  }

  function linkFor(slot) {
    if (root.dataset.purpose !== 'book' || !params.has('start')) {
      const url = new URL(locale === 'pt-BR' ? '/pt-br/book/' : '/book/', location.origin);
      url.searchParams.set('school', slot.school);
      url.searchParams.set('teacher-id', slot.teacher_id);
      url.searchParams.set('programme', programme.value);
      url.searchParams.set('start', slot.starts_at);
      url.searchParams.set('zone', zone.value);
      return url.pathname + url.search;
    }
    return lessonRequestUrl(slot, programme.value, zone.value, locale);
  }

  function render() {
    results.replaceChildren();
    if (selected) selected.replaceChildren();
    const schoolRows = all.get(school.value) || [];
    const candidates = schoolRows.filter(row => row.programme_key === programme.value);
    const teachers = new Map(candidates.map(row => [row.teacher_id, row.teacher_name]));
    const preferred = params.get('teacher-id');
    teacher.replaceChildren(...Array.from(teachers, ([id, name]) => new Option(name, id)));
    teacherLabel.hidden = teachers.size < 2;
    if (teachers.has(preferred)) teacher.value = preferred;
    const rows = candidates.filter(row => row.teacher_id === teacher.value);
    const first = rows[0];
    if (teacherMeta) {
      teacherMeta.hidden = !first;
      teacherMeta.textContent = first ? copy.teacher + ' · ' + first.teacher_name : '';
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
        details.textContent = `${copy.teacher} · ${match.teacher_name} · ${time.time} · ${zone.value}`;
        const price = document.createElement('p');
        const amount = new Intl.NumberFormat(locale === 'pt-BR' ? 'pt-BR' : 'en-US', {
          style: 'currency', currency: match.price_currency,
        }).format(match.price_cents / 100);
        price.textContent = `${copy.price} · ${amount}`;
        const action = document.createElement('a');
        action.className = 'planner';
        action.href = linkFor(match);
        action.textContent = locale === 'pt-BR' ? 'Abrir fluxo de teste' : 'Open test checkout form';
        const email = document.createElement('a');
        const subject = locale === 'pt-BR' ? 'Solicitação de aula' : 'Lesson request';
        const message = (locale === 'pt-BR' ? 'Olá, gostaria de agendar esta aula.' : 'Hello, I’d like to request this lesson.')
          + '\n\n' + [match.teacher_name, programmeLabel(match.programme_key, locale), time.date,
            time.time + ' · ' + zone.value, new Date(match.starts_at).toISOString()].join('\n');
        email.href = 'mailto:ashtra.hq@gmail.com?subject=' + encodeURIComponent(subject) + '&body=' + encodeURIComponent(message);
        email.className = 'button';
        email.textContent = locale === 'pt-BR' ? 'Solicitar aula por e-mail' : 'Request lesson by email';
        const help = document.createElement('p');
        help.textContent = locale === 'pt-BR'
          ? 'Envie a mensagem para ashtra.hq@gmail.com. A escola confirma a disponibilidade e explica como pagar. O horário ainda não está reservado.'
          : 'Send your request to ashtra.hq@gmail.com. The school will check availability and explain how to pay. This time is still open.';
        const sandbox = document.createElement('details');
        const summary = document.createElement('summary');
        summary.textContent = locale === 'pt-BR' ? 'Teste técnico de pagamento' : 'Checkout testing';
        const note = document.createElement('p');
        note.className = 'lesson-availability-note';
        note.textContent = copy.payment;
        sandbox.append(summary, note, action);
        card.append(heading, details, price, email, help);
        testCheckoutAvailable().then(enabled => {
          if (enabled && card.isConnected) card.append(sandbox);
        });
        selected.append(card);
        status.textContent = copy.selected;
        status.dataset.state = 'success';
      }
      return;
    }
    if (school.value === 'portuguese' && !schoolRows.length) {
      status.textContent = copy.noTeacher;
      status.dataset.state = 'warning';
      return;
    }
    if (!rows.length) {
      status.textContent = copy.empty;
      status.dataset.state = 'empty';
      return;
    }
    const groups = new Map();
    for (const row of rows) {
      const formatted = formatSlot(row, zone.value, locale);
      if (!groups.has(formatted.key)) groups.set(formatted.key, []);
      groups.get(formatted.key).push({ row, formatted });
    }
    for (const [day, slots] of groups) {
      const group = document.createElement('section');
      group.className = 'lesson-day';
      const heading = document.createElement('h3');
      heading.textContent = day;
      const list = document.createElement('div');
      list.className = 'lesson-slot-list';
      for (const { row, formatted } of slots) {
        const link = document.createElement('a');
        link.className = 'lesson-slot';
        link.href = linkFor(row);
        link.dataset.start = row.starts_at;
        link.setAttribute('aria-label', `${formatted.date}, ${formatted.time} ${zone.value}, ${row.teacher_name}`);
        const time = document.createElement('strong');
        time.textContent = formatted.time;
        const teacher = document.createElement('span');
        teacher.textContent = row.teacher_name;
        link.append(time, teacher);
        list.append(link);
      }
      group.append(heading, list);
      results.append(group);
    }
    status.textContent = '';
    delete status.dataset.state;
  }

  async function load() {
    if (busy) return;
    busy = true;
    refresh.disabled = school.disabled = programme.disabled = teacher.disabled = true;
    if (selected) selected.replaceChildren();
    status.textContent = copy.loading;
    status.dataset.state = 'loading';
    if (teacherMeta) teacherMeta.hidden = true;
    if (priceMeta) priceMeta.hidden = true;
    results.replaceChildren();
    try {
      const loaded = await readAvailability(school.value);
      all.set(school.value, loaded.filter(row => row.school === school.value));
      programme.replaceChildren(new Option(copy.programme, ''));
      const keys = [...new Set((all.get(school.value) || []).map(row => row.programme_key))];
      for (const key of keys) programme.add(new Option(programmeLabel(key, locale), key));
      programme.disabled = keys.length === 0;
      if (keys.length) {
        selectedProgramme();
        if (!programme.value || !keys.includes(programme.value)) programme.value = keys[0];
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
    } finally {
      busy = false;
      refresh.disabled = school.disabled = teacher.disabled = false;
    }
  }

  if (await showPaymentReturn()) return;

  function changeSelection(resetSchool) {
    params.delete('start');
    params.set('school', school.value);
    params.set('zone', zone.value);
    if (resetSchool) {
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
  programme.addEventListener('change', () => changeSelection(false));
  teacher.addEventListener('change', () => changeSelection(false));
  zone.addEventListener('change', () => {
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
