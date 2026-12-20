(() => {
  const head = document.querySelector('.at-head');
  if (!head) return;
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
  const small = matchMedia('(max-width:74rem)');
  const boxes = [...head.querySelectorAll('details')];
  const close = except => boxes.forEach(box => { if (box !== except) box.open = false; });
  function display(expanded) {
    close();
    toggle.hidden = !small.matches;
    toggle.setAttribute('aria-expanded', String(expanded));
    menu.hidden = small.matches && !expanded;
    toggle.textContent = expanded ? 'Close' : 'Menu';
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
  const reset = document.querySelector('[data-reset-notice]');
  if (reset) reset.onclick = () => {
    try {
      sessionStorage.removeItem('ashtra.notice.' + document.querySelector('.at-alert').dataset.id);
      location.reload();
    } catch { reset.textContent = 'Storage is unavailable in this browser'; }
  };
  const route = document.querySelector('#booking-school');
  if(route){
    const focus = document.querySelector('#booking-focus');
    const next = document.querySelector('.planner');
    const teacher = document.querySelector('#booking-teacher');
    const programmes = {
      english: ['IELTS','University and academic writing','Interviews and work','Conversation','Help me choose'],
      portuguese: ['Everyday Portuguese','Professional Portuguese','CELPE-Bras','Intensive study','Help me choose']
    };
    function carry(){
      const url = new URL(next.href);
      url.pathname = '/' + route.value + '/contact/';
      url.searchParams.set('focus',focus.value);
      next.href = url.href;
      next.textContent = 'Continue with ' + (route.value === 'english' ? 'Ashlyn' : 'the Portuguese School');
    }
    function choose(){
      teacher.textContent = route.value === 'english' ? 'Teacher · Ashlyn' : 'The Portuguese School will confirm your teacher before you book.';
      focus.replaceChildren(...programmes[route.value].map(v => new Option(v,v)));
      carry();
    }
    route.onchange = choose;
    focus.onchange = carry;
    choose();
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
  const failure = 'We couldn’t confirm your request. Please try again or contact the school.';
  let proof='', widget, busy=false, previous='', id;
  function verify(){
    if (widget !== undefined) return;
    widget = window.turnstile.render(mount, {
      sitekey:news.dataset.key, action:'student_intake',size:'flexible','response-field':false,
      callback:value=>{proof=value;submit.disabled=busy;status.textContent='';},
      'expired-callback':()=>{proof='';submit.disabled=true;status.textContent='Please verify again.';},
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
    status.textContent='Sending your request…';
    try {
      const res = await fetch('https://girhytnjqizlklfpynkk.supabase.co/functions/v1/intake',{
        method:'POST',credentials:'omit',redirect:'error',headers:{'Content-Type':'application/json'},
        body:JSON.stringify({submission_id:id,source:'interest',fields,turnstile_token:proof}),
        signal:AbortSignal.timeout(20000)
      });
      if(res.status!==202 || (await res.json()).ok!==true) throw Error('No receipt');
      status.textContent='Thank you. The school received your request for email updates.';
      previous='';news.reset();
    } catch {status.textContent=failure;}
    finally {busy=false;proof='';window.turnstile.reset(widget);}
  };
})();
