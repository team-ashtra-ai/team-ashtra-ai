import {filterTeachers} from './workspace-summary.mjs';
import {hqLanguageURL} from './private-navigation.mjs';
import * as account from './account.mjs';
const API = 'https://girhytnjqizlklfpynkk.supabase.co';
const PUBLISHABLE_KEY = 'sb_publishable_O7ivqw2NZAkH_tfFu-cq5g_g9cgFGB9';
const TIME_ZONE = 'America/Sao_Paulo';
const pt = document.documentElement.lang === 'pt-BR';
const text = (en, br) => (pt ? br : en);
const el = (id) => document.getElementById(id);
const languageLink=document.querySelector('.school-admin-language');
if(languageLink)languageLink.href=hqLanguageURL(languageLink.href,location.href).href;
const DAYS = [
  [1, 'Monday', 'Segunda-feira'],
  [2, 'Tuesday', 'Terça-feira'],
  [3, 'Wednesday', 'Quarta-feira'],
  [4, 'Thursday', 'Quinta-feira'],
  [5, 'Friday', 'Sexta-feira'],
  [6, 'Saturday', 'Sábado'],
  [7, 'Sunday', 'Domingo'],
];
let accessToken = '';
let expiryTimer;
let teachers = [];
let currentTeacher = null;
let requestEpoch = 0;

function setNotice(message, desk = false) {
  el(desk ? 'admin-desk-notice' : 'admin-notice').textContent = message;
}

function clearSession() {
  requestEpoch++;
  clearTimeout(expiryTimer);
  accessToken = '';
  teachers = [];
  resetFilters();
  el('directory-count').textContent='';
  el('teacher-editor-title').textContent='';
  delete el('school-workspace').dataset.section;
  currentTeacher = null;
  el('admin-gate').hidden = false;
  el('admin-desk').hidden = true;
  el('teacher-editor').hidden = true;
  el('school-workspace').stopNavigation?.();
  el('school-workspace').replaceChildren();
  el('admin-login').reset();
  el('session-warning')?.remove();
  el('teacher-form').reset();
  el('exception-form').reset();
  for (const id of ['teacher-list','weekly-editor','exception-list','admin-desk-notice','calendar-connection-status'])
    el(id).replaceChildren();
}

async function request(path, body, bearer = accessToken) {
  const activeEpoch = requestEpoch;
  const response = await fetch(API + path, {
    method: 'POST',
    credentials: 'omit',
    cache: 'no-store',
    redirect: 'error',
    signal: AbortSignal.timeout(18000),
    headers: {
      apikey: PUBLISHABLE_KEY,
      'Content-Type': 'application/json',
      ...(bearer ? { Authorization: 'Bearer ' + bearer } : {}),
    },
    body: JSON.stringify(body),
  });
  if (activeEpoch !== requestEpoch) throw new Error('expired');
  if (!response.ok) {
    const error = new Error('request failed');
    error.status = response.status;
    if ([401, 403].includes(response.status) && accessToken) clearSession();
    throw error;
  }
  const result = response.status === 204 ? null : await response.json();
  if (activeEpoch !== requestEpoch) throw new Error('expired');
  return result;
}

const adminRpc = (action, input = {}) =>
  request('/rest/v1/rpc/ashtra_school_admin', {
    p_action: action,
    p_input: input,
  });

async function refreshTeachers() {
  const result = await adminRpc('list');
  if (!Array.isArray(result?.teachers)) throw new Error('invalid response');
  teachers = result.teachers;
  renderTeachers();
  return teachers;
}

async function refreshCalendarStatus() {
  const status = el('calendar-connection-status');
  const button = el('calendar-connect');
  if (!status || !button) return;
  try {
    const result = await request('/functions/v1/google-calendar?action=status', {}, accessToken);
    status.textContent = result.connected
      ? text('Connected to ' + result.connected_email, 'Conectado a ' + result.connected_email)
      : text('Calendar is not connected yet.', 'A agenda ainda não está conectada.');
    button.textContent = result.connected ? text('Reconnect calendar', 'Reconectar agenda') : text('Connect calendar', 'Conectar agenda');
  } catch {
    status.textContent = text('Calendar connection status is unavailable.', 'O status da conexão com a agenda está indisponível.');
  }
}

function formatRate(teacher) {
  try {
    return new Intl.NumberFormat(pt ? 'pt-BR' : 'en-IE', {
      style: 'currency',
      currency: teacher.rate_currency,
    }).format(teacher.rate_cents / 100);
  } catch {
    return `${teacher.rate_currency} ${(teacher.rate_cents / 100).toFixed(2)}`;
  }
}

function resetFilters() {
  for(const key of ['school','query','state'])el('directory-'+key).value='';
}
for(const key of ['school','query','state'])el('directory-'+key).addEventListener('input',renderTeachers);
el('directory-clear').onclick=()=>{resetFilters();renderTeachers();el('directory-school').focus();};

function renderTeachers() {
  const list = el('teacher-list');
  list.replaceChildren();
  const matches=filterTeachers(teachers,el('directory-school').value,el('directory-state').value,el('directory-query').value);
  el('directory-count').textContent=text('Teachers shown','Docentes exibidos')+' · '+matches.length+' / '+teachers.length;
  if(teachers.length && !matches.length){
    list.textContent=text('No matches. Change the filters or search again.','Nenhum resultado. Altere os filtros ou busque novamente.');
    return;
  }
  if (!teachers.length) {
    const empty = document.createElement('p');
    empty.textContent = text('No teacher records yet.', 'Ainda não há cadastros de professores.');
    list.append(empty);
    return;
  }
  for (const teacher of matches) {
    const card = document.createElement('article');
    card.className = 'school-admin-teacher-card';
    card.dataset.school=teacher.school;
    const title = document.createElement('h2');
    title.textContent = teacher.display_name;
    const school = document.createElement('p');
    school.textContent = teacher.school === 'english'
      ? text('English School', 'Escola de Inglês')
      : text('Brazilian Portuguese School', 'Escola de Português Brasileiro');
    const slug = document.createElement('p');
    slug.textContent = '/' + teacher.school + '/teachers/' + teacher.slug + '/';
    const status = document.createElement('span');
    status.className = 'school-admin-status';
    status.dataset.active = String(Boolean(teacher.active));
    status.textContent = teacher.active
      ? text('Public availability on', 'Disponibilidade pública ativa')
      : text('Inactive', 'Inativo');
    const price = document.createElement('p');
    price.textContent = text('Lesson rate · ', 'Valor da aula · ') + formatRate(teacher);
    const programmes = document.createElement('p');
    programmes.textContent = text('Programmes · ', 'Programas · ')
      + (teacher.programmes?.join(', ') || text('None', 'Nenhum'));
    const windows = document.createElement('p');
    windows.textContent = text('Weekly windows · ', 'Horários semanais · ')
      + String(teacher.weekly?.length ?? 0);
    const edit = document.createElement('button');
    edit.type = 'button';
    edit.setAttribute('aria-describedby','teacher-name-'+teacher.id);
    title.id='teacher-name-'+teacher.id;
    edit.textContent = text('Edit teacher', 'Editar professor');
    edit.addEventListener('click', () => showEditor(teacher));
    card.append(title, school, slug, status, price, programmes, windows, edit);
    list.append(card);
  }
}

function labelForDay(day) {
  const item = DAYS.find(([weekday]) => weekday === day);
  return item ? text(item[1], item[2]) : String(day);
}

function addWindow(dayElement, window = {}) {
  const weekday = Number(dayElement.dataset.weekday);
  const row = document.createElement('div');
  row.className = 'school-admin-window-row';
  const opensLabel = document.createElement('label');
  opensLabel.textContent = text('Opens', 'Abre');
  const opens = document.createElement('input');
  opens.type = 'time';
  opens.required = true;
  opens.value = window.opens ?? '08:00';
  opens.dataset.windowTime = 'opens';
  opensLabel.append(opens);
  const closesLabel = document.createElement('label');
  closesLabel.textContent = text('Closes', 'Fecha');
  const closes = document.createElement('input');
  closes.type = 'time';
  closes.required = true;
  closes.value = window.closes ?? '12:00';
  closes.dataset.windowTime = 'closes';
  closesLabel.append(closes);
  const remove = document.createElement('button');
  remove.type = 'button';
  remove.className = 'school-admin-secondary';
  remove.textContent = text('Remove', 'Remover');
  remove.setAttribute('aria-label', text(`Remove ${labelForDay(weekday)} window`, `Remover horário de ${labelForDay(weekday)}`));
  remove.addEventListener('click', () => row.remove());
  row.append(opensLabel, closesLabel, remove);
  dayElement.append(row);
}

function renderWeekly(weekly = []) {
  const container = el('weekly-editor');
  container.replaceChildren();
  for (const [weekday] of DAYS) {
    const day = document.createElement('section');
    day.className = 'school-admin-day';
    day.dataset.weekday = String(weekday);
    const heading = document.createElement('h3');
    heading.textContent = labelForDay(weekday);
    const add = document.createElement('button');
    add.type = 'button';
    add.className = 'school-admin-secondary school-admin-day-add';
    add.textContent = text('Add time window', 'Adicionar faixa de horário');
    add.addEventListener('click', () => {
      addWindow(day,{opens:'',closes:''});
      day.lastElementChild.querySelector('input').focus();
    });
    day.append(heading);
    for (const item of weekly.filter((entry) => Number(entry.weekday) === weekday)) addWindow(day, item);
    day.append(add);
    container.append(day);
  }
}

function collectWeekly() {
  const result = [];
  for (const day of el('weekly-editor').querySelectorAll('.school-admin-day')) {
    for (const row of day.querySelectorAll('.school-admin-window-row')) {
      const opens = row.querySelector('[data-window-time="opens"]').value;
      const closes = row.querySelector('[data-window-time="closes"]').value;
      if (!opens || !closes || opens>=closes) throw new Error('complete each weekly time window');
      const weekday=Number(day.dataset.weekday);
      if(result.some(item=>item.weekday===weekday && opens<item.closes && closes>item.opens))
        throw new Error('overlapping weekly windows');
      result.push({weekday,opens,closes});
    }
  }
  return result;
}

function showEditor(teacher) {
  currentTeacher = teacher;
  el('teacher-form').reset();
  el('exception-form').reset();
  el('teacher-slug').dataset.edited = teacher ? 'true' : 'false';
  el('teacher-id').value = teacher?.id || '';
  el('teacher-school').value = teacher?.school || el('directory-school').value || 'english';
  el('teacher-name').value = teacher?.display_name || '';
  el('teacher-slug').value = teacher?.slug || '';
  el('teacher-currency').value = teacher?.rate_currency || 'USD';
  el('teacher-rate').value = String(teacher?.rate_cents ?? 2500);
  el('teacher-active').checked = Boolean(teacher?.active);
  el('teacher-programmes').value = teacher?.programmes?.join(', ') || '';
  renderWeekly(teacher?.weekly || []);
  el('teacher-editor-title').textContent = teacher
    ? text('Edit teacher', 'Editar professor')
    : text('Add teacher', 'Adicionar professor');
  el('teacher-save').textContent = teacher
    ? text('Save changes', 'Salvar alterações')
    : text('Save teacher', 'Salvar professor');
  el('exception-panel').hidden = !teacher;
  if (teacher) {
    el('exception-teacher-id').value = teacher.id;
    renderExceptions(teacher);
  } else {
    el('exception-list').replaceChildren();
  }
  el('teacher-editor').hidden = false;
  el('teacher-editor').scrollIntoView({
    behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth',
    block: 'start',
  });
  el('teacher-editor-title').focus({ preventScroll: true });
}

function formatSaoPaulo(value) {
  return new Intl.DateTimeFormat(pt ? 'pt-BR' : 'en-IE', {
    dateStyle: 'medium',
    timeStyle: 'short',
    timeZone: TIME_ZONE,
  }).format(new Date(value));
}

function renderExceptions(teacher) {
  const list = el('exception-list');
  list.replaceChildren();
  const exceptions = teacher.exceptions || [];
  if (!exceptions.length) {
    const empty = document.createElement('p');
    empty.textContent = text('No upcoming date changes.', 'Nenhuma alteração de data próxima.');
    list.append(empty);
    return;
  }
  for (const exception of exceptions) {
    const row = document.createElement('article');
    row.className = 'school-admin-exception-row';
    const details = document.createElement('div');
    const kind = document.createElement('p');
    kind.textContent = exception.kind === 'unavailable'
      ? text('Unavailable', 'Indisponível')
      : text('One-off available hours', 'Horário excepcional disponível');
    const dates = document.createElement('p');
    dates.textContent = formatSaoPaulo(exception.starts_at) + ' – ' + formatSaoPaulo(exception.ends_at);
    details.append(kind, dates);
    if (exception.reason) {
      const reason = document.createElement('p');
      reason.textContent = exception.reason;
      details.append(reason);
    }
    const remove = document.createElement('button');
    remove.type = 'button';
    remove.className = 'school-admin-secondary';
    remove.textContent = text('Remove', 'Remover');
    remove.addEventListener('click', async () => {
      if (!window.confirm(text('Remove this date change?', 'Remover esta alteração de data?'))) return;
      remove.disabled = true;
      try {
        await adminRpc('delete_exception', { id: exception.id });
        await refreshTeachers();
        currentTeacher = teachers.find((item) => item.id === teacher.id) || null;
        if (currentTeacher) renderExceptions(currentTeacher);
        setNotice(text('Date change removed.', 'Alteração de data removida.'), true);
      } catch {
        remove.disabled = false;
        setNotice(text('Could not remove that date change. Please refresh and try again.', 'Não foi possível remover. Atualize a página e tente novamente.'), true);
      }
    });
    row.append(details, remove);
    list.append(row);
  }
}

function zonedLocalToIso(value) {
  const match = value.match(/^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})$/);
  if (!match) throw new Error('Choose a valid date and time');
  const targetParts = match.slice(1).map(Number);
  const [year, month, day, hour, minute] = targetParts;
  const target = Date.UTC(year, month - 1, day, hour, minute);
  let guess = target;
  const formatter = new Intl.DateTimeFormat('en-CA', {
    timeZone: TIME_ZONE,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
  });
  for (let attempt = 0; attempt < 4; attempt++) {
    const parts = Object.fromEntries(formatter.formatToParts(new Date(guess)).map((part) => [part.type, part.value]));
    const represented = Date.UTC(
      Number(parts.year), Number(parts.month) - 1, Number(parts.day), Number(parts.hour), Number(parts.minute),
    );
    guess += target - represented;
  }
  const parts = Object.fromEntries(formatter.formatToParts(new Date(guess)).map((part) => [part.type, part.value]));
  if (Number(parts.year) !== year || Number(parts.month) !== month || Number(parts.day) !== day
      || Number(parts.hour) !== hour || Number(parts.minute) !== minute) {
    throw new Error('That time does not exist in São Paulo');
  }
  return new Date(guess).toISOString();
}

account.mount();
el('admin-login').addEventListener('submit', event => {
  event.preventDefault();
  signIn();
});
async function signIn(restored) {
  const button = el('admin-sign-in');
  button.disabled = true;
  setNotice(text('Signing in…', 'Entrando…'));
  try {
    const session = restored || await request('/auth/v1/token?grant_type=password', {
      email: el('admin-email').value.trim(),
      password: el('admin-password').value,
    }, '');
    if (!session?.access_token) throw new Error('no session');
    accessToken = session.access_token;
    expiryTimer = setTimeout(() => {
      clearSession();
      setNotice(text('Your session expired. Sign in again.', 'Sua sessão expirou. Entre novamente.'));
    }, Math.min(1800, Number(session.expires_in) || 1800) * 1000);
    const allowed = await request('/rest/v1/rpc/ashtra_school_is_admin', {}, accessToken);
    if (allowed !== true) {
      const deniedToken = accessToken;
      clearSession();
      setNotice(text(
        'Your sign-in worked. This account has no administrator access. Teachers and students sign in to Campus.',
        'Seu login funcionou. Esta conta não tem acesso à administração. Professores e alunos entram pelo Campus.',
      ));
      await account.forget();
      await request('/auth/v1/logout?scope=local', {}, deniedToken).catch(() => {});
      return;
    }
    await refreshTeachers();
    if (!restored) await account.persist(session);
    el('admin-login').reset();
    el('admin-gate').hidden = true;
    el('admin-desk').hidden = false;
    await refreshCalendarStatus();
    const active = requestEpoch;
    const host = el('school-workspace');
    async function loadOperations() {
      if (active !== requestEpoch || !accessToken) return;
      host.textContent = text('Loading school operations…','Carregando a gestão da escola…');
      try {
        const {attachDesk} = await import('./school-desk.mjs');
        if (active === requestEpoch) await attachDesk(host,request,pt,true,undefined,undefined,account);
      } catch {
        if (active !== requestEpoch) return;
        const retry = document.createElement('button');
        retry.type = 'button';
        retry.textContent = text('Reload school operations','Recarregar gestão da escola');
        retry.onclick = loadOperations;
        host.replaceChildren(retry);
      }
    }
    loadOperations();
    setNotice('', true);
  } catch {
    clearSession();
    setNotice(text(
      'Could not sign in. Check your administrator email and password, then try again.',
      'Não foi possível entrar. Confira o e-mail e a senha da conta de administração e tente novamente.',
    ));
  } finally {
    button.disabled = false;
  }
}

el('calendar-connect')?.addEventListener('click', async (event) => {
  const button = event.currentTarget;
  button.disabled = true;
  try {
    const result = await request('/functions/v1/google-calendar?action=connect', {}, accessToken);
    const target = new URL(result.authorization_url);
    if (target.origin !== 'https://accounts.google.com') throw new Error('invalid authorisation URL');
    location.assign(target);
  } catch {
    setNotice(text('Calendar authorisation is not configured yet.', 'A autorização do Google Calendar ainda não está configurada.'), true);
  } finally {
    button.disabled = false;
  }
});

const calendarResult = new URLSearchParams(location.search).get('calendar');
if (calendarResult) {
  const resultWords = {
    connected: text('Google Calendar connected.', 'Google Calendar conectado.'),
    failed: text('Google authorisation was not completed.', 'A autorização do Google não foi concluída.'),
    expired: text('The authorisation expired. Start again.', 'A autorização expirou. Comece novamente.'),
    'wrong-account': text('Sign in to Google as team.ashtra.ai@gmail.com.', 'Entre no Google como team.ashtra.ai@gmail.com.'),
    'missing-scopes': text('Google Calendar needs event and availability access. Reconnect to review permissions.', 'O Google Calendar precisa de acesso aos eventos e à disponibilidade. Reconecte a agenda para rever as permissões.'),
    'missing-refresh': text('Google did not provide offline access. Reconnect and approve access.', 'O Google não forneceu acesso offline. Reconecte e aprove o acesso.'),
  };
  const notice = el('admin-notice');
  if (notice) notice.textContent = resultWords[calendarResult] || text('Calendar connection needs attention.', 'A conexão da agenda precisa de atenção.');
  history.replaceState(null, '', location.pathname);
}

el('admin-sign-out').addEventListener('click', () => {
  const saved = accessToken;
  account.forget();
  clearSession();
  setNotice(text('You have signed out.', 'Você saiu da conta.'));
  if (saved) request('/auth/v1/logout?scope=local', {}, saved).catch(() => {});
});

el('admin-add-teacher').addEventListener('click', () => showEditor(null));
function closeEditor() {
  el('teacher-editor').hidden=true;
  const target=currentTeacher && el('teacher-name-'+currentTeacher.id)?.closest('article')?.querySelector('button');
  (target || el('admin-add-teacher')).focus();
}
el('teacher-editor-close').addEventListener('click',closeEditor);
el('teacher-cancel').addEventListener('click',closeEditor);

el('teacher-name').addEventListener('input', () => {
  if (el('teacher-id').value || el('teacher-slug').dataset.edited === 'true') return;
  el('teacher-slug').value = el('teacher-name').value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');
});
el('teacher-slug').addEventListener('input', () => { el('teacher-slug').dataset.edited = 'true'; });

el('teacher-form').addEventListener('submit', async (event) => {
  event.preventDefault();
  const button = el('teacher-save');
  const activating = el('teacher-active').checked && !currentTeacher?.active;
  button.disabled = true;
  setNotice('');
  try {
    const programmes = el('teacher-programmes').value
      .split(',')
      .map((item) => item.trim())
      .filter(Boolean);
    const input = {
      id: el('teacher-id').value || null,
      school: el('teacher-school').value,
      slug: el('teacher-slug').value.trim(),
      display_name: el('teacher-name').value.trim(),
      active: el('teacher-active').checked,
      rate_currency: el('teacher-currency').value,
      rate_cents: Number(el('teacher-rate').value),
      programmes,
      weekly: collectWeekly(),
    };
    await adminRpc('save_teacher', input);
    resetFilters();
    await refreshTeachers();
    currentTeacher = teachers.find((teacher) => teacher.id === input.id) || null;
    if (input.id) showEditor(currentTeacher);
    else el('teacher-editor').hidden = true;
    setNotice(text('Teacher settings saved.', 'Configurações do professor salvas.'), true);
  } catch (error) {
    setNotice(error?.status === 400 && activating ? text(
      'Could not publish this teacher. Link an enabled, verified staff account and ask the teacher to sign in to Campus after linking. Confirm their real teaching coverage before trying again.',
      'Não foi possível publicar este professor. Vincule uma conta de equipe ativa e verificada e peça ao professor que entre no Campus após a vinculação. Confirme a disponibilidade real para as aulas antes de tentar novamente.',
    ) : text(
      'Could not save these settings. Check the slug, price, programme keys and non-overlapping hours.',
      'Não foi possível salvar. Confira o slug, o valor, as chaves de programa e os horários sem sobreposição.',
    ), true);
  } finally {
    button.disabled = false;
  }
});

el('exception-form').addEventListener('submit', async (event) => {
  event.preventDefault();
  const button = el('exception-form').querySelector('button[type="submit"]');
  button.disabled = true;
  try {
    const start = zonedLocalToIso(el('exception-start').value);
    const end = zonedLocalToIso(el('exception-end').value);
    if (Date.parse(end) <= Date.parse(start)) throw new Error('end before start');
    const teacherId = el('exception-teacher-id').value;
    await adminRpc('add_exception', {
      teacher_id: teacherId,
      kind: el('exception-kind').value,
      starts_at: start,
      ends_at: end,
      reason: el('exception-reason').value.trim() || null,
    });
    await refreshTeachers();
    currentTeacher = teachers.find((teacher) => teacher.id === teacherId) || null;
    if (currentTeacher) renderExceptions(currentTeacher);
    el('exception-form').reset();
    el('exception-teacher-id').value = teacherId;
    setNotice(text('Date change saved.', 'Alteração de data salva.'), true);
  } catch {
    setNotice(text(
      'Could not add this date change. Check the times and avoid overlapping exceptions.',
      'Não foi possível adicionar. Confira os horários e evite sobrepor exceções.',
    ), true);
  } finally {
    button.disabled = false;
  }
});

window.addEventListener('pagehide', clearSession);

el('admin-sign-in').disabled = true;
const restored = await account.resume();
if (restored) await signIn(restored);
el('admin-sign-in').disabled = false;
