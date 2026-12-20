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
