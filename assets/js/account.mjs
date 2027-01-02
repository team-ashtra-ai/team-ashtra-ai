// Shared by School Administration and every Campus login. Only a PKCE verifier
// and UI preferences live in web storage. Passwords go directly to Supabase.
import { lessonPreference, programmeLabel, registrationPath, focusLabel } from './lesson-availability.mjs';
const api = 'https://girhytnjqizlklfpynkk.supabase.co';
const apikey = 'sb_publishable_O7ivqw2NZAkH_tfFu-cq5g_g9cgFGB9';
const byId = id => document.getElementById(id);
const admin = document.documentElement.hasAttribute('data-school-admin');
const area = admin ? 'admin' : 'campus';
const marker = 'ashtra.remember.' + area;
const prefix = admin ? 'admin-' : '';
const form = byId(prefix+'login');
const password = byId(prefix+'password');
const email = byId(prefix+'email');

const translate = (en,pt) => document.documentElement.lang.startsWith('pt') ? pt : en;
const notice = message => { byId(prefix+'notice').textContent = message; };
const callback = new URL(location.href);
const code = callback.searchParams.get('code');
const codeSetup = !admin && location.pathname === '/campus/' && callback.searchParams.get('setup') === 'code';
const failed = callback.searchParams.has('error') || /(?:^#|&)(?:error|access_token)=/.test(location.hash);
if (code || failed) history.replaceState(null,'',location.pathname);

async function session(action,refresh) {
  const result = await fetch('/api/session',{
    method:'POST', credentials:'same-origin', redirect:'error', cache:'no-store',
    headers:{'Content-Type':'application/json'}, body:JSON.stringify({area,action,refresh}),
    signal:AbortSignal.timeout(15000),keepalive:action==='clear',
  });
  if (!result.ok) throw Object.assign(Error('session'), {status: result.status});
  return result.json();
}
export async function forget() {
  try {
    if (!localStorage.getItem(marker)) return;
    await session('clear');
    localStorage.removeItem(marker);
  } catch { notice(translate('Could not clear this device. Clear site cookies.','Limpe os cookies deste site para sair neste dispositivo.')); }
}
export async function persist(auth) {
  const previous = byId('session-warning');
  if (previous) previous.remove();
  if (!byId('remember-device')?.checked) return forget();
  let step = 'device';
  try {
    localStorage.setItem(marker,'1');
    step = 'save';
    await session('save',auth.refresh_token);
    step = 'cookie';
    if (!(await session('check'))?.present) throw Error('cookie');
    return true;
  } catch (error) {
    await forget();
    byId('remember-device').checked=false;
    byId('device-label').textContent=translate('This session only','Somente nesta sessão');
    const warning = document.createElement('p');
    warning.id='session-warning';
    warning.setAttribute('role','status');
    warning.textContent=translate(
      'This device could not save your sign-in. Please sign in again after checkout or refresh.',
      'Não foi possível manter sua sessão. Entre novamente após o pagamento ou ao atualizar a página.'
    ) + ' (' + step + (error.status ? ' ' + error.status : '') + ')';
    byId(prefix+'desk')?.prepend(warning);
  }
}
export async function deviceStatus() {
  try {
    if (!localStorage.getItem(marker))return false;
    return (await session('check'))?.present===true;
  } catch {return null;}
}
export async function resume() {
  try {
    if (code || failed || codeSetup || location.hash || ['reset','register','verify'].includes(document.documentElement.dataset.entry)
        || !localStorage.getItem(marker)) return null;
    const auth = await session('resume');
    byId('remember-device').checked=true;
    return auth;
  } catch (error) {
    notice(translate('Your saved session could not be restored. Please sign in again.',
      'Não foi possível recuperar a sessão salva. Entre novamente.') +
      (error.status ? ' (' + error.status + ')' : ''));
    return null;
  }
}
// Only called while the participant is in an active classroom. The server
// rotates the HttpOnly cookie. A second tab may have switched accounts, so
// never attach the current lesson to a different Supabase session.
export async function renewRememberedLesson(previousToken) {
  if (admin || !localStorage.getItem(marker)) throw Error('expired');
  const next = await session('resume');
  const sessionId = token => JSON.parse(atob(token.split('.')[1].replaceAll('-','+').replaceAll('_','/'))).session_id;
  const previousId = sessionId(previousToken);
  if (!previousId || sessionId(next.access_token) !== previousId) throw Error('changed');
  return next;
}
async function auth(path,body,token,method='POST') {
  const result = await fetch(api+path,{
    method,redirect:'error',credentials:'omit',cache:'no-store',signal:AbortSignal.timeout(18000),
    headers:{apikey,'Content-Type':'application/json',...(token ? {Authorization:'Bearer '+token} : {})},
    body:JSON.stringify(body),
  });
  if (!result.ok) throw Error(String(result.status));
  return result.status===204 ? null : result.json();
}
const base64 = bytes => btoa(String.fromCharCode(...bytes)).replaceAll('+','-').replaceAll('/','_').replace(/=+$/,'');
const pending = 'ashtra.setup.';
let selected=admin?'':lessonPreference(callback.search);
function displayPreference(choice) {
  if(admin) return;
  selected=lessonPreference(choice);
  byId('registration-choice')?.remove();
  if(!selected) return;
  const params=new URLSearchParams(selected);
  const box=document.createElement('div');
  box.id='registration-choice';
  const summary=document.createElement('p');
  const locale=translate('en-GB','pt-BR');
  const zone=params.get('zone') || Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC';
  const when=new Intl.DateTimeFormat(locale,{dateStyle:'medium',timeStyle:'short',timeZone:zone})
    .format(new Date(params.get('start')));
  summary.textContent=[programmeLabel(params.get('programme'),locale),focusLabel(params.get('focus'),locale)].filter(Boolean).join(' · ')+' · '+when+' · '+zone+' · '+
    translate('Preferred time only. Confirm availability in Campus.','Horário de preferência. Confirme a disponibilidade no Campus.');
  const transfer=document.createElement('details');
  const title=document.createElement('summary');
  title.textContent=translate('Register on another device','Cadastrar em outro dispositivo');
  const help=document.createElement('p');
  help.textContent=translate('Copy this lesson link to your other device. Request a fresh verification email there and open it on that device. Never forward the verification email.',
    'Copie este link da aula para o outro dispositivo. Solicite e abra um novo e-mail de verificação nele. Nunca encaminhe o e-mail de verificação.');
  const link=document.createElement('a');
  link.href=registrationPath(selected,locale==='pt-BR');
  link.textContent=translate('Registration link with this lesson','Link de cadastro com esta aula');
  transfer.append(title,help,link);
  box.append(summary,transfer);
  form.before(box);
}
// Public registration and the account gate use the same verifier, retry and expiry rules.
// The optional study language is a local profile hint. It grants no booking or account rights.
export async function requestEnrolment(address,school) {
  if (admin || !['english','portuguese'].includes(school)) throw Error('school');
  return requestAccountLink(true,address,school);
}
async function requestAccountLink(register,address,school) {
  const verifier = base64(crypto.getRandomValues(new Uint8Array(32)));
  const challenge = base64(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(verifier))));
  const destination = 'https://ash-tra.com'+(admin ? location.pathname : '/campus/');
  const key = pending+area;
  // A failed resend must not invalidate the last working verification link.
  const earlier=localStorage.getItem(key);
  const choice=admin || school ? '' : lessonPreference(selected);
  const binding=choice ? await mailboxBinding(verifier,address) : '';
  const attempt=JSON.stringify({verifier,register,at:Date.now(),lang:document.documentElement.lang,choice,binding,...(school ? {school} : {})});
  localStorage.setItem(key,attempt);
  try {
    await auth('/auth/v1/'+(register?'otp':'recover')+'?redirect_to='+encodeURIComponent(destination),{
      email:address,code_challenge:challenge,code_challenge_method:'s256',
      ...(register ? {create_user:true,data:{locale:document.documentElement.lang.startsWith('pt')?'pt-BR':'en'}} : {}),
    });
  } catch (error) {
    if (localStorage.getItem(key)===attempt) {
      if (earlier) localStorage.setItem(key,earlier);
      else localStorage.removeItem(key);
    }
    throw error;
  }
}
async function send(register) {
  if (!email.reportValidity()) return;
  await requestAccountLink(register,email.value.trim());
  notice(translate('If eligible, open the latest email link in this browser. Check spam too.',
    'Se elegível, abra o link mais recente neste navegador. Verifique também o spam.'));
}
function toggle(input) {
  const button=document.createElement('button');
  button.type='button';
  button.className='account-eye';
  button.innerHTML='<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true"><path d="M2 12Q12 -3 22 12Q12 27 2 12Z"/><circle cx="12" cy="12" r="3"/></svg>';
  const update=()=>{
    const hidden=input.type==='password';
    button.setAttribute('aria-label',hidden?translate('Show password','Mostrar senha'):translate('Hide password','Ocultar senha'));
    button.setAttribute('aria-pressed',String(!hidden));
  };
  button.onclick=()=>{input.type=input.type==='password'?'text':'password';update();};
  const wrap=document.createElement('div');
  wrap.className='account-field';
  input.parentElement.before(wrap);
  wrap.append(input.parentElement);
  input.parentElement.after(button);
  input.parentElement.classList.add('account-secret');
  input.form.addEventListener('reset',()=>{input.type='password';update();});
  document.addEventListener('campus-language',update);
  update();
}
async function mailboxBinding(verifier,address) {
  const value=verifier+'|'+address.trim().toLowerCase();
  return base64(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(value))));
}

async function finish() {
  const key=pending+area;
  const state=JSON.parse(localStorage.getItem(key));
  if (!state || Date.now()-state.at>3600000 || (admin && state.register)) throw Error('expired');
  const result=await auth('/auth/v1/token?grant_type=pkce',{auth_code:code,code_verifier:state.verifier});
  if (localStorage.getItem(key)===JSON.stringify(state)) localStorage.removeItem(key);
  if (!result.access_token || !result.user?.email) throw Error('expired');
  if (state.lang==='pt-BR' && document.documentElement.lang!=='pt-BR') byId('language')?.click();
  showSetup(result,state);
}

// The code is entered by the recipient, never passed in the URL or stored.
// Supabase verifies it and supplies the identity for the normal enrolment RPC.
function enterSignupCode() {
  const entry=document.createElement('form');
  entry.className='account-setup school-admin-form';
  entry.method='post';
  entry.innerHTML='<label>Email<input type="email" autocomplete="username" required name="address"></label>'+
    '<label><span id="code-label"></span><input name="otp" type="text" inputmode="numeric" autocomplete="one-time-code" '+
    'pattern="[0-9]{6,10}" minlength="6" maxlength="10" required></label>'+
    '<button type="submit"></button><a href="/portal/register/" id="request-link"></a>';
  const submit=entry.querySelector('button');
  const address=entry.elements.address, otp=entry.elements.otp;
  const labels=()=>{
    byId('title').textContent=translate('Verify your email','Confirme seu e-mail');
    byId('intro').textContent=translate('Enter the address and one-time code from your Campus email.',
      'Digite o endereço e o código de uso único do e-mail do Campus.');
    byId('code-label').textContent=translate('One-time code','Código de uso único');
    submit.textContent=translate('Verify code','Confirmar código');
    byId('request-link').textContent=translate('Request a new email link','Solicitar um novo link por e-mail');
    byId('request-link').href=registrationPath(selected,translate(false,true));
    byId('assist').textContent=translate('Keep the code private. Only enter it here.',
      'Mantenha o código em segredo. Digite-o apenas aqui.');
  };
  form.hidden=true;
  byId('account-tools').hidden=true;
  form.after(entry);
  labels();
  document.addEventListener('campus-language',labels);
  entry.onsubmit=async event=>{
    event.preventDefault();
    if (submit.disabled) return;
    submit.disabled=address.readOnly=otp.readOnly=true;
    const mailbox=address.value.trim().toLowerCase();
    try {
      const result=await auth('/auth/v1/verify',{email:mailbox,token:otp.value,type:'email'});
      if (!result?.access_token || !result.user?.email_confirmed_at ||
          result.user.email?.toLowerCase()!==mailbox) throw Error('invalid');
      document.removeEventListener('campus-language',labels);
      otp.value='';
      entry.remove();
      history.replaceState(null,'',translate('/campus/','/campus/?lang=pt'));
      let choice=lessonPreference(callback.search);
      try {
        const raw=localStorage.getItem(pending+area);
        const state=JSON.parse(raw);
        if (state?.register && state.choice && Date.now()-state.at<=3600000 &&
            state.binding===await mailboxBinding(state.verifier,mailbox)) {
          choice ||= lessonPreference(state.choice);
          if (localStorage.getItem(pending+area)===raw) localStorage.removeItem(pending+area);
        }
      } catch { /* Verification also works on a fresh device. */ }
      byId('title').textContent=translate('Create your Campus account','Crie sua conta no Campus');
      byId('intro').textContent=translate('Your email is verified.','Seu e-mail foi confirmado.');
      showSetup(result,{register:true,choice});
    } catch (error) {
      submit.disabled=address.readOnly=otp.readOnly=false;
      otp.value='';
      notice(error.message==='429'
        ? translate('Too many attempts. Wait before trying again.','Muitas tentativas. Aguarde antes de tentar novamente.')
        : translate('Check the email address and code. If the code has expired, request a new email link.',
          'Confira o e-mail e o código. Se o código expirou, solicite um novo link por e-mail.'));
      otp.focus();
    }
  };
}

function showSetup(result,state) {
  const t=translate;
  displayPreference(state.choice);
  const setup=document.createElement('form');
  const heading=byId(admin?'admin-title':'title');
  const original=heading.textContent;
  const intro=byId('intro');
  const stage=document.createElement('p');
  stage.className='access-step';
  stage.setAttribute('role','status');
  form.before(stage);
  function stageCopy(profile=false) {
    stage.textContent=profile?t('Learning profile','Perfil de aprendizagem'):
      state.register?t('Email verified','E-mail confirmado'):t('Recovery link verified','Link de recuperação confirmado');
    heading.textContent=profile?t('What would you like to learn?','O que você quer aprender?'):
      state.register?t('Set up your account','Configure sua conta'):t('Choose a new password','Escolha uma nova senha');
    if(intro) intro.textContent=profile?t('Your teachers will use this to prepare your lessons.','Seus professores usarão estas informações para preparar as aulas.'):
      t('Use 12 or more characters and a password unique to this account.','Use pelo menos 12 caracteres e uma senha exclusiva para esta conta.');
  }
  stageCopy();
  const picker=byId('language');
  if(picker) picker.hidden=true;
  setup.className='account-setup school-admin-form';
  setup.innerHTML='<label>Email<input name="username" autocomplete="username" readonly></label>'+
    (state.register ? '<label>'+t('Full name','Nome completo')+'<input required name="fullName" autocomplete="name" minlength="2" maxlength="100"></label>'+
    '<label class="account-check"><input name="adultEligible" type="checkbox" required> '+t('I confirm that I am 18 years old or older.','Confirmo que tenho 18 anos ou mais.')+'</label>'+
    '<label class="account-check"><input type="checkbox" required> '+t('I agree to the','Concordo com a')+' <a target="_blank" rel="noopener" href="'+t('/legal/privacy/','/pt-br/legal/privacy/')+'">'+t('privacy policy','política de privacidade')+'</a></label>' : '')+
    '<label>'+t('New password (12 or more characters)','Nova senha (mínimo de 12 caracteres)')+'<input name="password" autocomplete="new-password" type="password" required minlength="12"></label>'+
    '<button type="submit">'+t('Save password','Salvar senha')+'</button>';
  setup.elements.username.value=result.user.email;
  const field=setup.elements.password;
  form.hidden=true;
  byId('account-tools').hidden=true;
  form.after(setup);
  toggle(field);
  const tZone = Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC';
  const button = setup.querySelector('[type=submit]');
  const name = setup.elements.fullName;
  if (name) {
    name.oninput = () => name.setCustomValidity(name.value.trim().length < 2
      ? t('Enter your full name.', 'Digite seu nome completo.') : '');
  }
  (name || field).focus();
  notice(t('Choose a new, unique password.','Escolha uma senha nova e exclusiva.'));
  let saved = false, role = null, profileInput = null, busy = false;
  async function complete() {
    await forget();
    await auth('/auth/v1/logout',{},result.access_token).catch(()=>{});
    setup.remove();
    stage.remove();
    if(picker) picker.hidden=false;
    heading.textContent=admin?original:t('Welcome back','Boas-vindas');
    if(intro) intro.textContent=role==='staff'?t('Sign in to review your teaching hours.','Entre para conferir seus horários.'):
      t('Sign in with your new password.','Entre com sua nova senha.');
    form.hidden=false;
    byId('account-tools').hidden=false;
    if (codeSetup) {
      byId('title').textContent=t('Welcome back','Boas-vindas');
      byId('intro').textContent=t('Use your new password to sign in.','Use sua nova senha para entrar.');
    }
    email.value=result.user.email;
    password.value='';
    password.focus();
    notice(role === 'staff'
      ? t('Teacher account linked. Sign in to open your teaching diary.',
          'Conta de professor vinculada. Entre para abrir sua agenda docente.')
      : t('Password saved. Sign in with your new password.','Senha salva. Entre com sua nova senha.'));
  }
  setup.onsubmit=async event=>{
    event.preventDefault();
    if (busy) return;
    busy=button.disabled=true;
    try {
      if (!saved) {
        if (new TextEncoder().encode(field.value).length>72) throw Error('length');
        await auth('/auth/v1/user',{password:field.value},result.access_token,'PUT');
        saved=true;
        field.value='';
        field.disabled=true;
        field.closest('.account-field').hidden=true;
      }
      if (!state.register) {
        const choice=lessonPreference(state.choice);
        if (!admin && choice && location.pathname==='/campus/')
          history.replaceState(null,'','/campus/?'+choice+t('','&lang=pt'));
        return await complete();
      }
      // The server consumes the invitation and determines the role. Do not
      // collect learner data from staff, or repeat the join on a failed save.
      if (!role) {
        role = await auth('/rest/v1/rpc/ashtra_join_campus',{
          p_name:name.value.trim(),p_language:document.documentElement.lang,
          p_timezone:tZone,p_consent:true,p_adult_eligible:setup.elements.adultEligible.checked,
        },result.access_token);
      }
      if (role === 'staff') { displayPreference(''); return await complete(); }
      if (role !== 'learner') throw Error('membership');
      const choice=lessonPreference(state.choice);
      if (choice && location.pathname==='/campus/')
        history.replaceState(null,'','/campus/?'+choice+t('','&lang=pt'));
      if (!profileInput) {
        const {learningFields, learningInput} = await import('./school-desk.mjs');
        const study = state.school==='portuguese' ? t('Portuguese','Português') :
          state.school==='english' ? t('English','Inglês') : '';
        const fields = learningFields({},tZone,document.documentElement.lang==='pt-BR');
        if (study) {
          const goals=fields.flatMap(block=>[...block.querySelectorAll('[name=goals]')])[0];
          if (goals) {
            goals.placeholder=t('What would you like to do in ','O que você gostaria de fazer em ')+study+'?';
            goals.parentElement.firstChild.textContent=t('Learning goals • ','Objetivos de aprendizagem • ')+study;
          }
        }
        button.textContent=t('Save learning profile','Salvar perfil de aprendizagem');
        stageCopy(true);
        setup.replaceChildren(...fields,button);
        profileInput=learningInput;
        notice(t('Your account is ready. Tell your teacher what you want to learn.',
          'Sua conta está pronta. Conte ao professor o que você quer aprender.'));
        setup.elements.goals.focus();
        return;
      }
      await auth('/rest/v1/rpc/ashtra_campus_profile',{
        p_action:'save',p_input:profileInput(Object.fromEntries(new FormData(setup))),
      },result.access_token);
      await complete();
    } catch(err) {
      if (saved) button.textContent=profileInput
        ? t('Retry saving profile','Tentar salvar o perfil novamente') : t('Continue setup','Continuar cadastro');
      notice(role==='learner'
        ? t('Your account is ready. Retry here or sign in later to complete your learning profile.',
          'Sua conta está pronta. Tente novamente ou entre mais tarde para completar seu perfil.')
        : saved?t('Password saved. Retry setup or sign in at /campus/ if you already have an account.',
          'Senha salva. Tente novamente ou entre em /campus/ se já tiver uma conta.')
        : err.message==='length'?t('Use at most 72 bytes.','Use no máximo 72 bytes.'):
        t('Use a different password or request a fresh link.','Use outra senha ou solicite um novo link.'));
    } finally { busy=button.disabled=false; }
  };
}
export function mount(claim = false) {
  const translateGate = () => {
    document.querySelectorAll('[data-gate-en]').forEach(label => {
      label.textContent = document.documentElement.lang.startsWith('pt') ? label.dataset.gatePt : label.dataset.gateEn;
    });
  };
  translateGate();
  document.addEventListener('campus-language', translateGate);

  email.name='username';
  email.autocapitalize='none';
  email.spellcheck=false;
  email.inputMode='email';
  email.setAttribute('aria-describedby',prefix+'notice');
  password.setAttribute('aria-describedby',prefix+'notice');
  password.name='password';
  password.parentElement.hidden = false;
  byId(prefix + (admin ? 'sign-in' : 'enter')).hidden = false;
  toggle(password);
  const controls=document.createElement('div');
  controls.id='account-tools';
  controls.innerHTML='<label class="account-check"><input id="remember-device" type="checkbox"><span id="device-label"></span></label>'+
    '<button type="button" id="recover-account"></button>'+
    (admin?'':'<button type="button" id="register-account"></button>');
  form.after(controls);
  const entry = document.documentElement.dataset.entry;
  const submit=byId(admin?'admin-sign-in':'enter');
  const remember=controls.querySelector('.account-check');
  if (!claim) submit.before(remember);
  let sent=false;
  const next=document.createElement('div');
  next.className='access-next';
  next.hidden=true;
  controls.after(next);
  function sentCopy() {
    if (!sent) return;
    const head=document.createElement('strong');
    head.textContent=translate('Check your inbox','Confira sua caixa de entrada');
    const tip=document.createElement('p');
    tip.textContent=translate('If eligible, open the latest email link in this browser. Check spam too.',
      'Se elegível, abra o link mais recente neste navegador. Verifique também o spam.');
    next.replaceChildren(head,tip);
    next.hidden=false;
  }
  email.addEventListener('input',()=>{if(sent){sent=false;next.hidden=true;notice('');}});
  const requestMode = !admin && !claim && ['register','reset','verify'].includes(entry);
  const register = entry !== 'reset';
  const primary = byId(register && !admin ? 'register-account' : 'recover-account');
  let requesting = requestMode;
  let back;
  if (requestMode) {
    back = document.createElement('button');
    back.type = 'button';
    controls.append(back);
    back.onclick = () => {
      requesting = sent = false;
      next.hidden=true;
      notice('');
      labels();
      (email.value ? password : email).focus();
    };
    form.addEventListener('submit', event => {
      if (!requesting) return;
      event.preventDefault();
      event.stopImmediatePropagation();
      primary.click();
    }, true);
  }
  function labels() {
    sentCopy();
    byId('device-label').textContent=translate('Remember me on this private device','Manter a sessão neste dispositivo pessoal');
    byId('recover-account').textContent=translate('Set or reset password','Criar ou redefinir senha');
    if (admin) return;
    displayPreference(selected);
    byId('register-account').textContent=translate('Register or resend verification','Cadastrar ou reenviar verificação');
    if (!byId('assist').hasAttribute('data-gate-en')) byId('assist').textContent=translate('Use the latest link on this device. Never forward it.','Use o último link neste dispositivo. Não o encaminhe.');
    if (!requestMode) return;
    form.querySelector('.account-field').hidden = password.disabled = requesting;
    byId('enter').hidden = remember.hidden = requesting;
    byId(register ? 'recover-account' : 'register-account').hidden = requesting;
    back.hidden = !requesting;
    back.textContent = translate('Back to sign in','Voltar para o login');
    primary.classList.toggle('account-request', requesting);
    byId('title').textContent = !requesting ? translate('Welcome back','Boas-vindas') :
      register ? translate('Create your Campus account','Crie sua conta no Campus') :
      translate('Reset your password','Redefina sua senha');
    byId('intro').textContent = !requesting ? translate('Sign in with your email and password.','Entre com seu e-mail e senha.') :
      register ? translate('Enter your email. Open the verification link in this browser to finish setting up your account.',
        'Digite seu e-mail. Abra o link de confirmação neste navegador para concluir seu cadastro.') :
      translate('Use the email on your account. Open the reset link in this browser.',
        'Use o e-mail da sua conta. Abra o link de recuperação neste navegador.');
    if (requesting) primary.textContent = register ? translate('Send verification email','Enviar e-mail de confirmação')
      : translate('Send reset link','Enviar link de recuperação');
  }
  labels();
  document.addEventListener('campus-language',labels);
  controls.addEventListener('click',async event=>{
    const button=event.target.closest('button');
    if (!button || button===back || !email.reportValidity()) return;
    const buttons=controls.querySelectorAll('button');
    buttons.forEach(b=>b.disabled=true);
    notice(translate('Sending…','Enviando…'));
    const address=email.value;
    email.readOnly=true;
    sent=false;
    next.hidden=true;
    try {
      await send(button.id==='register-account');
      if (email.value===address && !form.hidden) {
        sent=true;
        notice('');
        sentCopy();
        next.tabIndex=-1;
        next.focus();
      }
    }
    catch { notice(translate('Email request failed. Wait a minute and retry.','Falha ao solicitar e-mail. Aguarde um minuto e tente novamente.')); }
    finally { email.readOnly=false; buttons.forEach(b=>b.disabled=false); }
  });
  const expired=()=>{
    if (!admin) byId('lost').parentElement.open=true;
    email.focus();
    if (!admin) {
      try {
        const state=JSON.parse(localStorage.getItem(pending+area));
        if(state?.register && state.choice && Date.now()-state.at<=3600000)
          displayPreference(state.choice);
      } catch { /* A new device may have no local state. */ }
    }
    notice(translate('Link expired or opened in another browser. Request a new link here.',
    'Link expirado ou aberto em outro navegador. Solicite um novo link aqui.'));
  };
  if (failed) expired();
  else if (code) finish().catch(expired);
  else if (codeSetup && !location.hash) enterSignupCode();
}
