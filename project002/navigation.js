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
