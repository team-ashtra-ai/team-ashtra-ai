// Shared by School Administration and every Campus login. Only a PKCE verifier
// and UI preferences live in web storage. Passwords go directly to Supabase.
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
const failed = callback.searchParams.has('error') || /(?:^#|&)(?:error|access_token)=/.test(location.hash);
if (code || failed) history.replaceState(null,'',location.pathname);

async function session(action,refresh) {
  const result = await fetch('/api/session',{
    method:'POST', credentials:'same-origin', redirect:'error', cache:'no-store',
    headers:{'Content-Type':'application/json'}, body:JSON.stringify({area,action,refresh}),
    signal:AbortSignal.timeout(15000),keepalive:action==='clear',
  });
  if (!result.ok) throw Error('session');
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
  if (!byId('remember-device')?.checked) return forget();
  try {
    localStorage.setItem(marker,'1');
    await session('save',auth.refresh_token);
  } catch {
    await forget();
    byId('remember-device').checked=false;
    byId('device-label').textContent=translate('This session only','Somente nesta sessão');
  }
}
export async function resume() {
  try {
    if (code || failed || location.hash || document.documentElement.dataset.entry === 'reset'
        || !localStorage.getItem(marker)) return null;
    const auth = await session('resume');
    byId('remember-device').checked=true;
    return auth;
  } catch { return null; }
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
async function send(register) {
  if (!email.reportValidity()) return;
  const verifier = base64(crypto.getRandomValues(new Uint8Array(32)));
  const challenge = base64(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(verifier))));
  const destination = 'https://ash-tra.com'+(admin ? location.pathname : '/campus/');
  const key = pending+area;
  localStorage.setItem(key,JSON.stringify({verifier,register,at:Date.now(),lang:document.documentElement.lang}));
  await auth('/auth/v1/'+(register?'otp':'recover')+'?redirect_to='+encodeURIComponent(destination),{
    email:email.value.trim(),code_challenge:challenge,code_challenge_method:'s256',
    ...(register ? {create_user:true} : {}),
  });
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
async function finish() {
  const key=pending+area;
  const state=JSON.parse(localStorage.getItem(key));
  if (!state || Date.now()-state.at>3600000 || (admin && state.register)) throw Error('expired');
  const result=await auth('/auth/v1/token?grant_type=pkce',{auth_code:code,code_verifier:state.verifier});
  localStorage.removeItem(key);
  if (!result.access_token || !result.user?.email) throw Error('expired');
  if (state.lang==='pt-BR' && document.documentElement.lang!=='pt-BR') byId('language')?.click();
  const t=translate;
  const setup=document.createElement('form');
  setup.className='account-setup school-admin-form';
  setup.innerHTML='<label>Email<input name="username" autocomplete="username" readonly></label>'+
    (state.register ? '<label>'+t('Full name','Nome completo')+'<input required name="fullName" autocomplete="name" minlength="2" maxlength="100"></label>'+
    '<label>'+t('What would you like to learn?','O que você gostaria de aprender?')+'<textarea required name="goals" minlength="5" maxlength="1000" rows="4"></textarea></label>'+
    '<label>'+t('Current level','Nível atual')+'<select required name="level">'+
      '<option value="unsure">'+t('Not sure yet','Ainda não sei')+'</option><option value="beginner">'+t('Beginner','Iniciante')+'</option><option value="elementary">'+t('Elementary','Básico')+'</option><option value="intermediate">'+t('Intermediate','Intermediário')+'</option><option value="advanced">'+t('Advanced','Avançado')+'</option></select></label>'+
    '<label>'+t('Exam goal','Objetivo de exame')+'<select required name="exam"><option value="none">'+t('No exam goal','Sem objetivo de exame')+'</option><option value="IELTS">IELTS</option><option value="CELPE-Bras">CELPE-Bras</option><option value="other">'+t('Another exam','Outro exame')+'</option></select></label>'+
    '<label>'+t('Exam or learning requirement (optional)','Exame ou necessidade de aprendizagem (opcional)')+'<input name="examGoal" maxlength="160"></label>'+
    '<label class="account-check"><input type="checkbox" required> '+t('I agree to the','Concordo com a')+' <a target="_blank" rel="noopener" href="'+t('/legal/privacy/','/pt-br/legal/privacy/')+'">'+t('privacy policy','política de privacidade')+'</a></label>' : '')+
    '<label>'+t('New password (12 or more characters)','Nova senha (mínimo de 12 caracteres)')+'<input name="password" autocomplete="new-password" type="password" required minlength="12"></label>'+
    '<button type="submit">'+t('Save password','Salvar senha')+'</button>';
  setup.elements.username.value=result.user.email;
  const field=setup.elements.password;
  form.hidden=true;
  byId('account-tools').hidden=true;
  form.after(setup);
  toggle(field);
  field.focus();
  notice(t('Choose a new, unique password.','Escolha uma senha nova e exclusiva.'));
  let saved=false;
  setup.onsubmit=async event=>{
    event.preventDefault();
    const button=setup.querySelector('[type=submit]');
    button.disabled=true;
    try {
      if (!saved) {
        if (new TextEncoder().encode(field.value).length>72) throw Error('length');
        await auth('/auth/v1/user',{password:field.value},result.access_token,'PUT');
        saved=true;
        field.value='';
        field.disabled=true;
      }
      if (state.register) await auth('/rest/v1/rpc/ashtra_join_campus',{
        p_name:setup.elements.fullName.value.trim(),p_language:document.documentElement.lang,
        p_timezone:Intl.DateTimeFormat().resolvedOptions().timeZone,p_consent:true,
      },result.access_token);
      if (state.register) await auth('/rest/v1/rpc/ashtra_campus_profile',{
        p_action:'save',p_input:{
          goals:setup.elements.goals.value.trim(),level:setup.elements.level.value,
          exam:setup.elements.exam.value,exam_goal:setup.elements.examGoal.value.trim(),
          language:document.documentElement.lang,
          timezone:Intl.DateTimeFormat().resolvedOptions().timeZone,
        },
      },result.access_token);
      await forget();
      await auth('/auth/v1/logout',{},result.access_token).catch(()=>{});
      setup.remove();
      form.hidden=false;
      byId('account-tools').hidden=false;
      email.value=result.user.email;
      password.value='';
      password.focus();
      notice(t('Password saved. Sign in with your new password.','Senha salva. Entre com sua nova senha.'));
    } catch(err) {
      button.disabled=false;
      notice(saved?t('Password saved. Campus setup is incomplete. Try signing in at /campus/ or contact the school.',
        'Senha salva. Cadastro incompleto. Tente entrar em /campus/ ou fale com a escola.'):
        err.message==='length'?t('Use at most 72 bytes.','Use no máximo 72 bytes.'):
        t('Use a different password or request a fresh link.','Use outra senha ou solicite um novo link.'));
    }
  };
}
export function mount() {
  email.name='username';
  password.name='password';
  toggle(password);
  const controls=document.createElement('div');
  controls.id='account-tools';
  controls.innerHTML='<label class="account-check"><input id="remember-device" type="checkbox"><span id="device-label"></span></label>'+
    '<button type="button" id="recover-account"></button>'+
    (admin?'':'<button type="button" id="register-account"></button>');
  form.after(controls);
  function labels() {
    byId('device-label').textContent=translate('Remember me on this private device','Manter a sessão neste dispositivo pessoal');
    byId('recover-account').textContent=translate('Set or reset password','Criar ou redefinir senha');
    if (!admin) {
      byId('register-account').textContent=translate('Register or resend verification','Cadastrar ou reenviar verificação');
      byId('assist').textContent=translate('Use the latest link on this device. Never forward it.','Use o último link neste dispositivo. Não o encaminhe.');
      if (['register','reset','verify'].includes(document.documentElement.dataset.entry))
        byId('intro').textContent=document.documentElement.dataset.entry==='reset'?
          translate('Enter your email and choose Set or reset password.','Digite seu e-mail e selecione Criar ou redefinir senha.'):
          translate('Enter your email and choose Register or resend verification.','Digite seu e-mail e selecione Cadastrar ou reenviar verificação.');
    }
  }
  labels();
  document.addEventListener('campus-language',labels);
  controls.onclick=async event=>{
    const button=event.target.closest('button');
    if (!button) return;
    const buttons=controls.querySelectorAll('button');
    buttons.forEach(b=>b.disabled=true);
    try { await send(button.id==='register-account'); }
    catch { notice(translate('Email request failed. Wait a minute and retry.','Falha ao solicitar e-mail. Aguarde um minuto e tente novamente.')); }
    finally { buttons.forEach(b=>b.disabled=false); }
  };
  const expired=()=>notice(translate('Link expired or opened in another browser. Request a new link here.',
    'Link expirado ou aberto em outro navegador. Solicite um novo link aqui.'));
  if (failed) expired();
  else if (code) finish().catch(expired);
}
