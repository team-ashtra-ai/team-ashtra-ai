// Public entry points share the Campus email flow. No identity or contact data in URLs.
(() => {
  const pt = document.documentElement.lang === 'pt-BR';
  const t = (en, br) => pt ? br : en;
  document.querySelectorAll('.ed-print').forEach(button => {
    button.hidden = false;
    button.addEventListener('click', () => window.print());
  });
  for (const field of document.querySelectorAll('[data-ed-filter]')) {
    field.parentElement.hidden = false;
    const box = field.closest('.ed-box');
    const items = [...box.querySelectorAll('li')];
    const status = box.querySelector('[role=status]');
    const norm = s => s.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().trim();
    const keywords = new Map([
      ['proof-of-enrolment','enrollment enrolment registration dates course matrícula inscrição curso datas'],
      ['request-certificate','attendance completion certificate presença frequência participação conclusão certificado'],
      ['proof-of-payment','receipt payment invoice reference recibo pagamento fatura comprovante referência']
    ]);
    const records = items.map(item => {
      const slug = item.querySelector('a')?.pathname.split('/').filter(Boolean).pop();
      return norm(item.textContent + ' ' + (keywords.get(slug) || ''));
    });
    field.oninput = () => {
      const term = norm(field.value);
      const count = items.reduce((total,item,index) => {
        item.hidden = !records[index].includes(term);
        return total + Number(!item.hidden);
      },0);
      status.hidden = !term;
      status.textContent = count ? t('Results found • ','Resultados • ')+count :
        t('No matching records. Try a shorter word or clear the filter.', 'Nenhum documento encontrado. Tente outra palavra ou apague o filtro.');
    };
  }
  const forms = [...document.querySelectorAll('form[data-enrol]')];
  if (!forms.length) return;
  let busy = false;
  const requested = new URLSearchParams(location.search).get('school');
  const setSchool = value => {
    if (!['english','portuguese'].includes(value)) return;
    forms.forEach(form => { form.elements.school.value=value; });
    for (const link of document.querySelectorAll('.ed-start a[href*="/availability/"]')) {
      const target = new URL(link.href);
      target.searchParams.set('school',value);
      link.setAttribute('href',target.pathname+target.search);
    }
  };
  setSchool(requested);
  const lock = state => {
    busy = state;
    forms.forEach(form => {
      form.setAttribute('aria-busy',String(state));
      form.querySelector('button[type=submit]').disabled = state;
    });
  };
  const show = text => forms.forEach(form => {form.querySelector('[role=status]').textContent=text;});
  for (const form of forms) {
    form.addEventListener('input',event => {
      const field = event.target;
      if (field.name==='school') setSchool(field.value);
      for (const other of forms) {
        if (other===form) continue;
        if (field.name==='email') other.elements.email.value=field.value;
        if (field.name==='terms') other.elements.terms.checked=field.checked;
      }
    });
    form.addEventListener('submit',async event => {
      event.preventDefault();
      if (busy || !form.reportValidity()) return;
      const email = form.elements.email.value.trim();
      const school = form.elements.school.value;
      if (!['english','portuguese'].includes(school) || !form.elements.terms.checked) return;
      lock(true);
      show(t('Requesting your link…','Solicitando o link…'));
      try {
        const { requestEnrolment } = await import('/assets/js/account.mjs');
        await requestEnrolment(email,school);
        forms.forEach(other => {
          other.querySelector('button[type=submit]').textContent=t('Send another link','Enviar outro link');
        });
        show(t('Check your inbox and spam folder. Open the latest link in this browser to continue. If you already have a password, sign in.',
          'Confira sua caixa de entrada e o spam. Abra o link mais recente neste navegador. Se já tiver uma senha, entre no Campus.'));
      } catch (error) {
        show(error.message==='429' ? t('Please wait before requesting another email.','Aguarde antes de solicitar outro e-mail.') :
          t('We couldn’t request a link. Check your connection and browser storage, then try again or contact the school.',
            'Não foi possível solicitar o link. Confira a conexão e o armazenamento do navegador. Tente de novo ou fale com a escola.'));
      } finally { lock(false); }
    });
  }
  lock(false);
  for (const fallback of document.querySelectorAll('[data-enrol-fallback]')) fallback.hidden = true;
})();
