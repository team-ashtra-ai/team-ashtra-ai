(() => {
  const head = document.querySelector('.at-head');
  if (!head) return;
  // Native fragment navigation cannot always reveal nested closed details.
  function revealSection() {
    const target = document.getElementById(location.hash.slice(1));
    const panel = target?.closest('main details');
    if (panel && !panel.open) {
      panel.open = true;
      target.scrollIntoView();
    }
  }
  window.addEventListener('hashchange', revealSection);
  revealSection();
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
    const key = 'ashtra.notice.dismissed';
    const slides = [...bar.querySelectorAll('.at-story')];
    const controls = bar.querySelector('.at-controls');
    const pause = bar.querySelector('[data-pause]');
    const dismiss = bar.querySelector('[data-dismiss]');
    const feedback = bar.querySelector('.at-feedback');
    const motion = matchMedia('(prefers-reduced-motion: reduce)');
    const interval = Math.max(5000, Number(bar.dataset.interval) * 1000 || 12000);
    let dismissed = false, paused = motion.matches;
    let hovering = matchMedia('(hover: hover)').matches && bar.matches(':hover');
    let active, available = [], rotation, boundary;
    try { dismissed = localStorage.getItem(key) === '1'; } catch {}

    function schedule() {
      clearTimeout(rotation);
      if (bar.hidden || paused || hovering || document.hidden ||
          bar.contains(document.activeElement) || available.length < 2) return;
      rotation = setTimeout(() => move(1), interval);
    }
    function show(slide, manual = false) {
      active = slide;
      for (const item of slides) item.setAttribute('aria-hidden', String(item !== active));
      feedback.textContent = manual ? slide.querySelector('span').textContent + ' ' + slide.querySelector('a').textContent : '';
      schedule();
    }
    function move(step, manual = false) {
      const count = available.length;
      if (count > 1) show(available[(available.indexOf(active) + step + count) % count], manual);
    }
    function focusHeader() {
      const next = [...head.querySelectorAll('.at-accountbar summary,.at-util a')].find(node => node.getClientRects().length);
      next?.focus();
    }
    function refresh() {
      clearTimeout(boundary);
      const now = Date.now();
      let next = Infinity;
      available = slides.filter(item => {
        const start = item.dataset.start ? Date.parse(item.dataset.start) : -Infinity;
        const end = item.dataset.expiry ? Date.parse(item.dataset.expiry) : Infinity;
        if (start > now) next = Math.min(next, start);
        if (end > now) next = Math.min(next, end);
        return start <= now && now < end;
      });
      const focused = document.activeElement;
      bar.hidden = dismissed || !available.length;
      controls.hidden = available.length < 2;
      dismiss.hidden = false;
      if (bar.contains(focused)) {
        if (bar.hidden) focusHeader();
        else if ((controls.hidden && controls.contains(focused)) ||
                 (active?.contains(focused) && !available.includes(active))) dismiss.focus();
      }
      show(available.includes(active) ? active : available[0]);
      if (!dismissed && Number.isFinite(next)) {
        boundary = setTimeout(refresh, Math.min(next - now, 2147483647));
      }
    }
    function setPaused(value) {
      paused = value;
      pause.setAttribute('aria-pressed', String(paused));
      schedule();
    }
    bar.querySelector('[data-prev]').onclick = () => move(-1, true);
    bar.querySelector('[data-next]').onclick = () => move(1, true);
    pause.onclick = () => setPaused(!paused);
    motion.addEventListener('change', () => { if (motion.matches) setPaused(true); });
    bar.addEventListener('pointerenter', e => {
      if (e.pointerType !== 'touch') { hovering = true; schedule(); }
    });
    bar.addEventListener('pointerleave', () => { hovering = false; schedule(); });
    bar.addEventListener('focusin', schedule);
    bar.addEventListener('focusout', () => queueMicrotask(schedule));
    document.addEventListener('visibilitychange', refresh);
    window.addEventListener('storage', e => {
      if (e.key === key || e.key === null) { dismissed = e.newValue === '1'; refresh(); }
    });
    dismiss.onclick = () => {
      dismissed = true;
      try { localStorage.setItem(key, '1'); } catch {}
      refresh();
      if (!head.contains(document.activeElement)) focusHeader();
    };
    const reset = document.querySelector('[data-reset-notice]');
    if (reset) reset.onclick = () => {
      dismissed = false;
      try { localStorage.removeItem(key); } catch {}
      refresh();
      if (!bar.hidden) active.querySelector('a').focus();
    };
    refresh();
    setPaused(paused);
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
    toggle.textContent = expanded ? (document.documentElement.lang==='pt-BR' ? 'Fechar' : 'Close') : 'Menu';
  }
  display(small.matches && location.hash === '#at-menu');
  small.addEventListener('change', () => display(false));
  toggle.onclick = () => display(menu.hidden);
  for (const box of boxes) {
    box.addEventListener('toggle', () => { if (box.open) close(box); });
  }
  const currentPath = location.pathname.endsWith('/') ? location.pathname : location.pathname + '/';
  for(const a of document.querySelectorAll('.at a[href^="/"]')) {
    const targetPath = a.pathname.endsWith('/') ? a.pathname : a.pathname + '/';
    if(targetPath === currentPath) a.setAttribute('aria-current','page');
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
    const stops = [...root.querySelectorAll('summary,button,a')].filter(x => !x.closest('[aria-hidden="true"]') && x.getClientRects().length && (vertical || !x.closest('details') || x.tagName==='SUMMARY'));
    const index = stops.indexOf(e.target);
    if(index < 0 || !stops.length) return;
    e.preventDefault();
    stops[(index + (['ArrowDown','ArrowRight'].includes(e.key) ? 1 : -1) + stops.length) % stops.length].focus();
  });
})();
