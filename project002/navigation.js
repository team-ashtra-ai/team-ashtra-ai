(() => {
  const head = document.querySelector('.at-head');
  if (!head) return;
  const br = document.documentElement.lang === 'pt-BR';
  // Preserve only public form context when switching languages.
  for (const link of head.querySelectorAll('.read-language')) {
    const url = new URL(link.href);
    const query = new URLSearchParams(location.search);
    for (const key of ['intent','service','day','hour','focus','units','topic','school','q']) {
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
    toggle.textContent = expanded ? (br ? 'Fechar' : 'Close') : 'Menu';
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
