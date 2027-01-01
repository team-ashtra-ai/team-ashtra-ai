/* ASH-TRA | One deferred entry point for public pages, Campus and Brand Studio.
   The intake endpoint and browser keys are public. Provider secrets stay on the server. */
(async function start() {
  'use strict';
  const root = document.documentElement;
  // Cached pages can still request a retired script URL as well as this one.
  if (root.hasAttribute('data-site-ready')) return;
  root.setAttribute('data-site-ready', '');
  const campus = root.hasAttribute('data-campus');
  const isPublic = root.hasAttribute('data-public');
  const portuguese = root.lang === 'pt-BR';
  const clarityConsentKey = 'ashtra.clarity.consent';
  const clarityToggle = document.querySelector('[data-clarity-consent]');
  const clarityStatus = document.querySelector('[data-clarity-status]');
  let clarityEnabled = false;
  // Remove only the locale segment, not a similarly named path. Keep the
  // original path for aggregate locale-specific reporting.
  function analyticsRoute(pathname) {
    return pathname.replace(/^\/pt-br(?=\/|$)/i, '').replace(/\/+$/, '') || '/';
  }
  function privateAnalyticsRoute(pathname) {
    return /^\/(?:get-started|campus|portal|school-admin|admin|learner|teacher|application|booking|checkout|payment|email|submission|newsletter\/unsubscribe|students|report|complaints|legal\/cookie-preferences|search)(?:\/|$)/i.test(analyticsRoute(pathname));
  }
  function analyticsIntent(url, origin) {
    if (url.origin !== origin || url.search || url.hash) return undefined;
    const conversions = new Map([
      ['/book', 'conversion_booking_start'], ['/request-quote', 'conversion_quote_start'],
      ['/request-information', 'conversion_information_start'], ['/contact', 'conversion_contact_start'],
      ['/availability', 'conversion_availability_start'], ['/enrolment', 'conversion_enrolment_start'],
      ['/portal/register', 'conversion_registration_start'],
    ]);
    const path = analyticsRoute(url.pathname);
    return conversions.get(path) || conversions.get(path.replace(/^\/(?:english|portuguese)(?=\/)/, ''));
  }
  const clarityPath = location.pathname.replace(/\/$/, '') || '/';
  const sensitiveAnalyticsPage = !isPublic || campus || root.hasAttribute('data-school-admin') ||
    root.getAttribute('data-page') === 'form' ||
    privateAnalyticsRoute(clarityPath) ||
    /noindex/i.test(document.querySelector('meta[name="robots"]')?.content || '') ||
    [...document.forms].some((form) => !form.querySelector('input[type="search"]'));
  const clarityExcluded = sensitiveAnalyticsPage || location.search.length > 0;
  let clarityReady = false;
  async function loadClarity() {
    if (!clarityEnabled || clarityReady || clarityExcluded || document.getElementById('clarity-script')) return;
    try {
      const response = await fetch('/api/clarity-config', {credentials: 'same-origin', cache: 'no-store'});
      if (!response.ok) throw new Error('Clarity configuration request failed.');
      const config = await response.json();
      if (!clarityEnabled || !config.enabled || !/^[a-z0-9]{8,32}$/i.test(config.projectId || '') || document.getElementById('clarity-script')) return;
      const sdk = document.createElement('script');
      sdk.src = '/assets/js/clarity-sdk.js';
      sdk.async = true;
      sdk.addEventListener('load', () => {
        const Clarity = window.AshtraClaritySDK;
        if (!Clarity || !clarityEnabled) return;
        window.clarity = window.clarity || function (...args) {
          (window.clarity.q = window.clarity.q || []).push(args);
        };
        Clarity.consentV2({ad_Storage: 'denied', analytics_Storage: 'granted'});
        Clarity.init(config.projectId);
        // No account, session or visitor identifiers are ever sent.
        Clarity.setTag('language', portuguese ? 'pt-BR' : 'en');
        Clarity.setTag('school', root.dataset.school || 'parent');
        Clarity.setTag('route', clarityPath);
        Clarity.event('public_page_view');
        clarityReady = true;
      }, {once: true});
      sdk.addEventListener('error', () => {
        console.error('Microsoft Clarity SDK failed to load.');
      }, {once: true});
      document.head.append(sdk);
    } catch (error) {
      console.error('Could not initialize Microsoft Clarity.', error);
    }
  }
  function withdrawClarityConsent() {
    try {
      if (typeof window.clarity === 'function') {
        window.clarity('consentv2', {ad_Storage: 'denied', analytics_Storage: 'denied'});
      } else {
        // The preferences route is excluded from Clarity, so do not load the
        // recorder just to report withdrawal. Remove its first-party cookies.
        for (const name of ['_clck', '_clsk']) {
          document.cookie = name + '=; Max-Age=0; Path=/; SameSite=Lax; Secure';
          document.cookie = name + '=; Max-Age=0; Path=/; Domain=.ash-tra.com; SameSite=Lax; Secure';
        }
      }
    } catch (error) {
      console.error('Could not update Microsoft Clarity consent.', error);
    } finally {
      location.reload();
    }
  }
  if (isPublic && !campus) {
    try {
      clarityEnabled = localStorage.getItem(clarityConsentKey) === 'yes';
    } catch (error) {
      console.error('Could not read the Microsoft Clarity preference.', error);
      if (clarityStatus) clarityStatus.textContent = portuguese
        ? 'O navegador não permitiu ler esta preferência. A análise permanece desativada.'
        : 'Your browser did not allow this preference to be read. Analytics remains disabled.';
    }
    if (clarityToggle) clarityToggle.checked = clarityEnabled;
    if (clarityEnabled && !clarityExcluded) loadClarity();
    document.querySelector('[data-save-clarity]')?.addEventListener('click', () => {
      const next = clarityToggle?.checked === true;
      const wasEnabled = clarityEnabled;
      try {
        localStorage.setItem(clarityConsentKey, next ? 'yes' : 'no');
      } catch (error) {
        console.error('Could not save the Microsoft Clarity preference.', error);
        if (clarityStatus) clarityStatus.textContent = portuguese
          ? 'Não foi possível salvar sua preferência. A análise permanece desativada.'
          : 'Your preference could not be saved. Analytics remains disabled.';
        return;
      }
      clarityEnabled = next;
      if (next) {
        if (clarityStatus) clarityStatus.textContent = portuguese
          ? 'Preferência salva. O Microsoft Clarity está ativado.'
          : 'Preference saved. Microsoft Clarity is enabled.';
        loadClarity();
      } else {
        // Consent V2 removes an active session's cookies; excluded routes clear locally.
        if (clarityStatus) clarityStatus.textContent = portuguese
          ? 'Preferência salva. O Microsoft Clarity está desativado.'
          : 'Preference saved. Microsoft Clarity is disabled.';
        if (wasEnabled) withdrawClarityConsent();
      }
    });

    // Record only fixed, non-identifying event names. Clarity already captures
    // navigation interactions; this allowlist measures conversion intent only.
    document.addEventListener('click', (event) => {
      if (clarityExcluded || !clarityEnabled || !clarityReady || !(event.target instanceof Element)) return;
      const link = event.target.closest('a[href]');
      if (!link) return;
      const eventName = analyticsIntent(new URL(link.href, location.href), location.origin);
      if (eventName) window.clarity('event', eventName);
    }, {capture: true});
  }
  // GA4 is a separate opt-in from session recording. Use one direct Google
  // tag until the GTM container can be audited and published; never load both.
  const googleMeasurementId = 'G-SQTQKJBKFK';
  const googleConsentKey = 'ashtra.ga4.consent';
  const googleToggle = document.querySelector('[data-ga4-consent]');
  const googleStatus = document.querySelector('[data-ga4-status]');
  const googleExcluded = sensitiveAnalyticsPage || !!location.hash || document.forms.length > 0;
  const pendingLeadKey = 'ashtra.ga4.accepted-intent';
  let googlePathSafe = !location.search;
  const seenGoogleEvents = new Set();
  // Use only fixed, public campaign values. Never copy arbitrary URL text.
  function safeCampaign(search) {
    if (!search) return {};
    const allowed = {
      utm_source: ['google','bing','instagram','facebook','linkedin','youtube','tiktok','newsletter','whatsapp','partner','direct'],
      utm_medium: ['organic','cpc','paid_social','social','email','referral','qr','messaging'],
      utm_campaign: ['launch','english','portuguese','ielts','celpe-bras','admissions','brand','newsletter','evergreen'],
      utm_content: ['homepage','course','pricing','teacher','blog','bio','footer','button']
    };
    const values = new URLSearchParams(search);
    const campaign = {};
    for (const [key, value] of values) {
      if (!Object.hasOwn(allowed, key) || !allowed[key].includes(value) || values.getAll(key).length !== 1) return null;
      campaign[key === 'utm_campaign' ? 'campaign_name' : key.replace('utm_', 'campaign_')] = value;
    }
    return campaign;
  }
  function contentGroup(pathname) {
    const path = analyticsRoute(pathname);
    if (path === '/') return 'home';
    if (path === '/pricing' || path === '/payment-information') return 'pricing';
    if (/^\/(?:book|availability|enrolment)(?:\/|$)/.test(path)) return 'admissions';
    if (/^\/(?:english|portuguese|courses)(?:\/|$)/.test(path)) return 'courses';
    if (/^\/(?:admissions|programmes)(?:\/|$)/.test(path)) return 'admissions';
    if (/^\/(?:blog|journal)(?:\/|$)/.test(path)) return 'journal';
    if (/^\/(?:school\/teachers|teachers)(?:\/|$)/.test(path)) return 'teachers';
    if (/^\/(?:legal|policies)(?:\/|$)/.test(path)) return 'policy';
    return 'public';
  }
  function googleEvent(name, params = {}, once = false) {
    if (!googleReady || !googleEnabled || googleExcluded || !googlePathSafe) return;
    if (once && seenGoogleEvents.has(name)) return;
    if (once) seenGoogleEvents.add(name);
    window.dataLayer.push((function () { return arguments; })('event', name, {
      send_to: googleMeasurementId, site_locale: portuguese ? 'pt-BR' : 'en',
      content_group: contentGroup(location.pathname), school: ['english','portuguese'].includes(root.dataset.school) ? root.dataset.school : 'parent', ...params
    }));
  }
  // Only the confirmed, public enquiry acknowledgement can queue a lead.
  // It carries no personal information, identifiers or form values and is
  // emitted once on a subsequent eligible, consenting page.
  function queueAcceptedLead(intent) {
    if (!googleEnabled || !isPublic || campus || root.hasAttribute('data-school-admin') ||
        !['lesson','quote','information','contact'].includes(intent)) return;
    const path = analyticsRoute(location.pathname);
    if (!/^\/(?:english\/|portuguese\/)?(?:contact|request-quote|request-information)$/.test(path)) return;
    try { sessionStorage.setItem(pendingLeadKey, JSON.stringify({at: Date.now()})); } catch { /* optional */ }
  }
  function flushAcceptedLead() {
    try {
      const pending = JSON.parse(sessionStorage.getItem(pendingLeadKey) || 'null');
      sessionStorage.removeItem(pendingLeadKey);
      if (pending && Number.isFinite(pending.at) && Date.now() >= pending.at && Date.now() - pending.at < 1800000)
        googleEvent('generate_lead', {lead_kind: 'accepted_enquiry'}, true);
    } catch { /* optional */ }
  }
  let googleEnabled = false;
  let googleReady = false;
  const googleDenied = {analytics_storage: 'denied', ad_storage: 'denied',
    ad_user_data: 'denied', ad_personalization: 'denied'};
  function loadGoogleAnalytics() {
    if (!googleEnabled || googleReady || googleExcluded || document.getElementById('ashtra-google-tag')) return;
    const campaign = safeCampaign(location.search);
    if (campaign === null) return;
    if (location.search) {
      // Remove only recognised campaign parameters before any third-party tag
      // executes. Unknown or mixed queries are never modified or tracked.
      try { history.replaceState(history.state, '', location.pathname); } catch { return; }
    }
    googlePathSafe = true;
    window['ga-disable-' + googleMeasurementId] = false;
    window.dataLayer = window.dataLayer || [];
    function gtag() { window.dataLayer.push(arguments); }
    gtag('consent', 'default', googleDenied);
    gtag('consent', 'update', {...googleDenied, analytics_storage: 'granted'});
    gtag('js', new Date());
    // Prevent automatic duplicate pageviews and suppress advertising signals.
    const pageLocation = location.origin + location.pathname;
    gtag('config', googleMeasurementId, {
      send_page_view: false, allow_google_signals: false,
      allow_ad_personalization_signals: false, page_location: pageLocation,
      page_referrer: '', ignore_referrer: true, cookie_flags: 'SameSite=Lax;Secure',
      ...campaign
    });
    gtag('event', 'page_view', {send_to: googleMeasurementId,
      page_location: pageLocation, page_referrer: '',
      site_locale: portuguese ? 'pt-BR' : 'en', content_group: contentGroup(location.pathname), school: ['english','portuguese'].includes(root.dataset.school) ? root.dataset.school : 'parent', ...campaign});
    const tag = document.createElement('script');
    tag.id = 'ashtra-google-tag';
    tag.async = true;
    tag.src = 'https://www.googletagmanager.com/gtag/js?id=' + googleMeasurementId;
    document.head.append(tag);
    googleReady = true;
    const group = contentGroup(location.pathname);
    const view = {courses:'view_course', pricing:'view_pricing', journal:'view_article',
      teachers:'view_teacher', admissions:'view_admissions'}[group];
    if (view) googleEvent(view, {}, true);
    flushAcceptedLead();
    if (typeof window.addEventListener === 'function') {
      const milestones = new Set();
      window.addEventListener('scroll', () => {
        const max = document.documentElement.scrollHeight - window.innerHeight;
        if (max <= 0) return;
        const reach = Math.max(0, Math.min(100, Math.round(window.scrollY / max * 100)));
        for (const percent of [25,50,75,90]) {
          if (reach >= percent && !milestones.has(percent)) {
            milestones.add(percent);
            googleEvent('scroll_depth', {percent_scrolled:percent});
          }
        }
      }, {passive:true});
    }
  }
  function withdrawGoogleAnalytics() {
    window['ga-disable-' + googleMeasurementId] = true;
    try { sessionStorage.removeItem(pendingLeadKey); } catch { /* optional */ }
    if (googleReady) window.dataLayer.push((function () { return arguments; })('consent', 'update', googleDenied));
    for (const name of document.cookie.split(';').map(part => part.trim().split('=')[0])) {
      if (!/^_ga(?:$|_)/.test(name)) continue;
      document.cookie = name + '=; Max-Age=0; Path=/; SameSite=Lax; Secure';
      document.cookie = name + '=; Max-Age=0; Path=/; Domain=.ash-tra.com; SameSite=Lax; Secure';
    }
    location.reload();
  }
  if (isPublic && !campus) {
    try { googleEnabled = localStorage.getItem(googleConsentKey) === 'yes'; }
    catch { googleEnabled = false; }
    if (googleToggle) googleToggle.checked = googleEnabled;
    loadGoogleAnalytics();
    document.querySelector('[data-save-ga4]')?.addEventListener('click', () => {
      const next = googleToggle?.checked === true;
      const wasEnabled = googleEnabled;
      try { localStorage.setItem(googleConsentKey, next ? 'yes' : 'no'); }
      catch {
        googleStatus.textContent = portuguese ? 'Não foi possível salvar sua preferência.' : 'Your preference could not be saved.';
        return;
      }
      googleEnabled = next;
      googleStatus.textContent = next
        ? (portuguese ? 'Preferência salva. Google Analytics está autorizado.' : 'Preference saved. Google Analytics is allowed.')
        : (portuguese ? 'Preferência salva. Google Analytics está desativado.' : 'Preference saved. Google Analytics is disabled.');
      if (next) loadGoogleAnalytics();
      else if (wasEnabled) withdrawGoogleAnalytics();
    });
    document.addEventListener('click', event => {
      if (!googleReady || !googleEnabled || googleExcluded || !googlePathSafe || !(event.target instanceof Element)) return;
      const link = event.target.closest('a[href]');
      if (!link) return;
      const url = new URL(link.href, location.href);
      const intent = analyticsIntent(url, location.origin);
      if (intent) googleEvent(intent);
      // Fixed event names; never transmit URLs, link text, teacher or slot IDs.
      if (url.origin === location.origin && link.matches?.('.lesson-slot')) googleEvent('select_lesson_time');
      if (url.origin === location.origin && link.matches?.('[data-reading-switch]') &&
          /^\/(?:pt-br(?:\/|$))?/.test(url.pathname) && !url.search && !url.hash) googleEvent('switch_language');
      if (['wa.me','api.whatsapp.com'].includes(url.hostname) && url.protocol === 'https:') googleEvent('contact_whatsapp');
      if (url.protocol === 'mailto:') googleEvent('contact_email');
      if (url.origin === location.origin && !url.search && !url.hash && !privateAnalyticsRoute(url.pathname) &&
          /\.(?:pdf|zip|vcf)$/i.test(url.pathname)) googleEvent('resource_download');
      if (url.origin === location.origin && !url.search && !url.hash && !privateAnalyticsRoute(url.pathname) &&
          !intent && contentGroup(url.pathname) !== 'public') googleEvent('select_content', {destination_group:contentGroup(url.pathname)});
    }, {capture: true});
  }
  // Shared, progressive validation for standalone and dynamically rendered forms.
  // The multi-step public intake has richer step-specific feedback below.
  if (campus || isPublic) {
    const seen = new WeakSet();
    const touched = new WeakSet();
    const messageFor = (field) => {
      const br = root.lang.toLowerCase().startsWith('pt');
      const copy = br
        ? { required: 'Preencha este campo.', bad: 'Confira este campo.' }
        : { required: 'Please complete this field.', bad: 'Check this field.' };
      const v = field.validity;
      if (v.valueMissing) return copy.required;
      if (v.typeMismatch) return br ? 'Informe um endereço de e-mail válido.' : 'Enter a valid email address.';
      if (v.tooShort) return br ? 'Acrescente mais alguns caracteres.' : 'Add a few more characters.';
      if (v.tooLong) return br ? 'Reduza o texto para continuar.' : 'Shorten this text to continue.';
      if (v.rangeUnderflow || v.rangeOverflow || v.stepMismatch) return br ? 'Escolha um valor dentro do intervalo permitido.' : 'Choose a value within the allowed range.';
      if (v.patternMismatch) return br ? 'Confira o formato informado.' : 'Check the format you entered.';
      return field.validationMessage || copy.bad;
    };
    const noteFor = (field) => {
      let note = field.nextElementSibling?.classList.contains('field-feedback') ? field.nextElementSibling : null;
      if (!note) {
        note = document.createElement('small');
        note.className = 'field-feedback';
        note.id = 'field-feedback-' + Math.random().toString(36).slice(2);
        note.setAttribute('aria-live', 'polite');
        field.insertAdjacentElement('afterend', note);
        const ids = (field.getAttribute('aria-describedby') || '').split(/\s+/).filter(Boolean);
        field.setAttribute('aria-describedby', [...ids, note.id].join(' '));
      }
      return note;
    };
    const paint = (field) => {
      if (!field.matches('input, select, textarea') || field.disabled || field.type === 'hidden') return;
      const form = field.form;
      if (!form || form.id === 'study-request' || form.hasAttribute('data-enrol')) return;
      const note = noteFor(field);
      const valid = field.validity.valid;
      const value = field.type === 'checkbox' || field.type === 'radio' ? field.checked : !!String(field.value).trim();
      field.setAttribute('aria-invalid', String(!valid));
      field.classList.toggle('is-valid', valid && value);
      note.dataset.state = valid ? (value ? 'valid' : '') : 'invalid';
      note.textContent = valid ? (value && !campus ? (portuguese ? 'Tudo certo.' : 'Looks good.') : '') : messageFor(field);
    };
    const setup = (form) => {
      if (seen.has(form) || form.matches('#login, .account-setup, #study-request, [data-enrol]')) return;
      seen.add(form);
      form.addEventListener('focusin', (event) => {
        if (event.target.matches?.('input, select, textarea') && !event.target.disabled && event.target.type !== 'hidden')
          noteFor(event.target);
      });
      const validateField = ({ target }) => {
        if (!target.matches?.('input, select, textarea')) return;
        touched.add(target);
        paint(target);
      };
      form.addEventListener('focusout', validateField);
      form.addEventListener('input', (event) => {
        if (event.target.matches?.('input, select, textarea') && touched.has(event.target)) paint(event.target);
      });
      form.addEventListener('change', validateField);
      // Native invalid events do not bubble.
      form.addEventListener('invalid', validateField, true);
      form.addEventListener('submit', () => {
        form.querySelectorAll('input, select, textarea').forEach((field) => {
          touched.add(field);
          paint(field);
        });
      }, true);
    };
    const scan = (node = document) => {
      if (node.matches?.('form')) setup(node);
      node.querySelectorAll?.('form').forEach(setup);
    };
    scan();
    new MutationObserver((records) => records.forEach((record) => record.addedNodes.forEach((node) => {
      if (node.nodeType === 1) scan(node);
    }))).observe(document.documentElement, { childList: true, subtree: true });
  }
  const config = {
    api: 'https://girhytnjqizlklfpynkk.supabase.co',
    sitekey: '0x4AAAAAAG44PT98VVqgXTNr',
    email: 'ashtra.hq@gmail.com',
    whatsapp: 'https://wa.me/5543991324028',
  };
  if (root.hasAttribute('data-studio')) {
    brandStudio();
    return;
  }
  if (campus || root.hasAttribute('data-lesson-room') || root.hasAttribute('data-preferences')) {
    // A second invitation opened in the same tab can be a fragment-only navigation.
    addEventListener('hashchange', () => {
      if (/^#(?:claim|join|confirm|unsubscribe)=/.test(location.hash)) location.reload();
    });
  }
  // Use the existing confirmation screen, without changing a preference on page load.
  if (['subscription', 'unsubscribe'].includes(root.dataset.entry)) {
    const key = root.dataset.entry === 'subscription' ? 'confirm' : 'unsubscribe';
    const proof = new URLSearchParams(location.hash.slice(1)).get(key);
    if (proof && /^[a-f0-9-]{36}$/i.test(proof)) {
      const lang = new URLSearchParams(location.search).get('lang') === 'pt' ? '?lang=pt' : '';
      location.replace('/campus/preferences/' + lang + '#' + key + '=' + proof);
      return;
    }
  }
  if (root.hasAttribute('data-preferences')) {
    const hash = new URLSearchParams(location.hash.slice(1));
    history.replaceState(null, '', location.pathname + location.search);
    const action = hash.has('confirm') ? 'confirm' : 'unsubscribe';
    const proof = hash.get(action);
    const pt = new URLSearchParams(location.search).get('lang') === 'pt';
    const t = (a, b) => pt ? b : a;
    root.lang = pt ? 'pt-BR' : 'en';
    const status = document.querySelector('#guest p'), submit = document.querySelector('#guest button');
    document.querySelector('#guest h1').textContent = t('School news', 'Novidades da escola');
    status.textContent = t('Use the link in a school newsletter to manage your subscription. Lesson reminders are managed separately in Campus.',
      'Use o link da newsletter para gerenciar sua inscrição. Os lembretes de aula são configurados separadamente no Campus.');
    const settings=document.querySelector('#guest a');
    settings.href='/portal/settings/'+(pt?'?lang=pt':'');
    settings.textContent=t('Lesson reminders','Lembretes de aula');
    if (!proof || !/^[a-f0-9-]{36}$/i.test(proof)) return;
    status.textContent = t('This only changes school news. Your lesson emails will continue.',
      'Esta alteração vale apenas para as novidades. Os e-mails das aulas continuam.');
    submit.textContent = action === 'confirm' ? t('Confirm subscription', 'Confirmar inscrição')
      : t('Unsubscribe', 'Cancelar inscrição');
    submit.hidden = false;
    // A mail scanner opening a URL must never change a preference.
    submit.onclick = async () => {
      submit.disabled = true;
      try {
        const response = await fetch(config.api + '/rest/v1/rpc/ashtra_preference', {
          method: 'POST', redirect: 'error', cache: 'no-store', credentials: 'omit',
          signal: AbortSignal.timeout(12000),
          headers: {apikey:'sb_publishable_O7ivqw2NZAkH_tfFu-cq5g_g9cgFGB9','Content-Type':'application/json'},
          body: JSON.stringify({p_action: action, p_token: proof}),
        });
        if (!response.ok) throw Error('Unavailable');
        const updated = await response.json();
        status.textContent = updated !== true
          ? t('This link is expired or has already been used.', 'O link expirou ou já foi usado.')
          : action === 'confirm' ? t('Your subscription is confirmed.', 'Sua inscrição foi confirmada.')
          : t('You have unsubscribed from school news.', 'Você cancelou o recebimento de novidades.');
        submit.hidden = true;
      } catch {
        submit.disabled = false;
        status.textContent = t('We couldn’t save your choice. Please try again.', 'Não foi possível salvar. Tente novamente.');
      }
    };
    return;
  }
  if (root.hasAttribute('data-lesson-room')) {
    const guest = new URLSearchParams(location.hash.slice(1)).get('join');
    history.replaceState(null, '', location.pathname + location.search);
    const { guestRoom } = await import('/assets/js/lesson-room.mjs');
    guestRoom(config.api, guest);
    return;
  }
  if (root.hasAttribute('data-school-admin')) {
    await import('/assets/js/school-admin.mjs');
    return;
  }
  if (!campus && !isPublic) return;

  // Load only trusted local fragments. On failure the HTML still has direct links,
  // reading-language controls, the entire main article and Campus sign-in.
  async function local(path) {
    const response = await fetch(path, { redirect: 'error', signal: AbortSignal.timeout(5000) });
    if (!response.ok) throw Error('Unavailable: ' + path);
    return response;
  }
  const labelsReady =
    portuguese || campus
      ? local('/assets/data/pt-br.json')
          .then((r) => r.json())
          .catch(() => null)
      : null;
  let labels = null;
  labelsReady?.then(data => { labels = data; });

  // Keep the original strings so that changing language never resets a session or draft.
  function bilingual(nodes) {
    const changes = [];
    for (const parent of nodes.filter(Boolean)) {
      const walker = document.createTreeWalker(parent, NodeFilter.SHOW_TEXT);
      while (walker.nextNode()) {
        const node = walker.currentNode,
          english = node.data,
          key = english.trim();
        if (
          !labels ||
          !Object.hasOwn(labels, key) ||
          node.parentElement.closest('#language,#logout,.at-toggle')
        )
          continue;
        const translated = node.parentElement.matches('h2 em') && key === 'Schools' ? 'online' : labels[key];
        changes.push((pt) => (node.data = pt ? english.replace(key, translated) : english));
      }
      for (const node of parent.querySelectorAll('[aria-label],[title]')) {
        if (node.matches('#language,#logout')) continue;
        for (const name of ['aria-label', 'title']) {
          const value = node.getAttribute(name);
          if (labels && value && Object.hasOwn(labels, value))
            changes.push((pt) => node.setAttribute(name, pt ? labels[value] : value));
        }
      }
      for (const a of parent.querySelectorAll('a[href^="/"]:not(.read-language)')) {
        const en = new URL(a.href),
          br = new URL(a.href);
        if (/^\/(portal|campus)\//.test(br.pathname)) br.searchParams.set('lang', 'pt');
        else if (!br.pathname.startsWith('/assets/')) br.pathname = '/pt-br' + br.pathname;
        changes.push((pt) => {
          const target = pt ? br : en;
          a.setAttribute('href', target.pathname + target.search + target.hash);
        });
      }
    }
    return (pt) => changes.forEach((change) => change(pt));
  }

  if (isPublic && !campus) initNavigation();
  if (campus) runCampus(await import('/assets/js/account.mjs'));
  if (!isPublic) return;
  if (document.querySelector('form[data-enrol],.ed-print,[data-ed-filter]')) {
    import('/assets/js/edition.mjs').catch(() => {
      document.querySelectorAll('[data-enrol]').forEach(form => form.hidden = true);
    });
  }

  // One shared signature marks editorial sections and individual reading cards.
  function initGoldDividers() {
    const targets = new Set(document.querySelectorAll(
      'main section:not(.front), main article:not(.front), main .chapter, main > .finish, main .editorial-quote, main .testimonial, main .voice, main .student-review, main .revamp-card, main .home-review-item, main .service, main .photo-interlude'
    ));
    // Compact utility pages may have no semantic sections. Their principal
    // content blocks still receive the same signature.
    for (const main of document.querySelectorAll('main')) {
      if (main.querySelector('section, article, .chapter, .finish')) continue;
      for (const node of main.children) {
        if (node.matches('nav, .front, form, script, style')) continue;
        if (!node.matches('.photo-interlude, .service, .student-review, .editorial-quote, .testimonial, .voice, .revamp-card, .home-review-item') &&
          node.querySelector('.photo-interlude, .service, .student-review, .editorial-quote, .testimonial, .voice, .revamp-card, .home-review-item')) continue;
        targets.add(node);
      }
    }
    const sections = [...targets].filter((section) => {
      if (section.matches('.front, script, style, nav, form, [hidden], [aria-hidden="true"]')) return false;
      if (section.matches('main[data-layout="steps"] .chapter')) return false;
      // A structural section that only groups independently headed chapters
      // should not add another rule immediately above those chapters.
      if (section.matches('section, article') && !section.matches('.chapter, .finish')) {
        const headings = section.querySelectorAll('h1, h2, h3');
        const hasOwnHeading = [...headings].some((heading) =>
          heading.closest('section, article, .chapter, .finish') === section
        );
        const hasNestedEditorialBlock = section.querySelector('section, article, .chapter, .finish');
        if (!hasOwnHeading && hasNestedEditorialBlock) return false;
      }
      return true;
    });
    const titleHeadings = [...document.querySelectorAll('main .front h1')];
    if (!sections.length && !titleHeadings.length) return;

    const canAnimate = 'IntersectionObserver' in window &&
      !matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (canAnimate) root.setAttribute('data-editorial-reveal', '');
    const revealTargets = new Set(sections);
    const createDivider = (className = '') => {
      const divider = document.createElement('span');
      divider.className = `gold-divider${className ? ` ${className}` : ''}`;
      divider.setAttribute('aria-hidden', 'true');
      divider.innerHTML = '<span class="gold-divider__stem"></span><span class="gold-divider__line"></span>';
      return divider;
    };
    for (const section of sections) {
      if (section.querySelector(':scope > .gold-divider')) continue;
      section.prepend(createDivider());
    }
    for (const heading of titleHeadings) {
      const surroundingSection = heading.closest('section:not(.front), article:not(.front), .chapter, .finish');
      if (surroundingSection?.querySelector(':scope > .gold-divider')) continue;
      if (heading.nextElementSibling?.matches('.gold-divider--title')) continue;
      heading.after(createDivider('gold-divider--title'));
      const front = heading.closest('.front');
      if (front) revealTargets.add(front);
    }
    if (!canAnimate) {
      revealTargets.forEach((section) => section.classList.add('gold-divider-visible'));
      return;
    }
    const observer = new IntersectionObserver((entries) => {
      for (const entry of entries) {
        if (!entry.isIntersecting) continue;
        entry.target.classList.add('gold-divider-visible');
        observer.unobserve(entry.target);
      }
    }, { rootMargin: '0px 0px -8% 0px', threshold: 0.05 });
    revealTargets.forEach((section) => observer.observe(section));
  }
  if (!document.querySelector('main.ed-page')) initGoldDividers();

  // The calculator and enquiry estimates must agree. Never quote a stale rate on error.
  let tuition;
  function hourlyRate() {
    return (tuition ??= local('/assets/data/pricing.json')
      .then((r) => r.json())
      .then((data) => {
        if (
          data.currency !== 'USD' ||
          data.lessonMinutes !== 60 ||
          !Number.isFinite(data.hourlyRate) ||
          data.hourlyRate <= 0
        )
          throw Error('Invalid public rate');
        return data.hourlyRate;
      }));
  }

  /* Navigation, announcements, keyboard controls and reading language */
  function initNavigation() {
    const head = document.querySelector('.at-head');
    if (!head) return;
    // The course determines the school. The reading language is independent.
    const [school, course] = location.pathname.replace(/^\/(?:pt-br\/)?/, '').split('/');
    if (school === 'english' || school === 'portuguese') {
      const subjects = school === 'english'
        ? {
            ielts: 'ielts-preparation',
            academic: 'academic-english',
            'academic-writing': 'academic-english',
            'personal-statements': 'academic-english',
            'university-applications': 'academic-english',
            conversation: 'english-conversation',
            'professional-interviews': 'professional-english',
          }
        : { 'celpe-bras': 'celpe', everyday: 'everyday', professional: 'professional' };
      const prefix = portuguese ? '/pt-br/' : '/';
      for (const link of document.querySelectorAll(
        'a[href="' + prefix + 'book/"], a[href="' + prefix + 'availability/"]',
      )) {
        if (link.hasAttribute('hreflang') || link.hasAttribute('data-reading-switch')) continue;
        const url = new URL(link.href);
        url.searchParams.set('school', school);
        if (Object.hasOwn(subjects, course)) url.searchParams.set('programme', subjects[course]);
        link.href = url.pathname + url.search;
      }
    }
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
    document.querySelectorAll('[data-copyright-year]').forEach((node) => {
      node.textContent = String(new Date().getFullYear());
    });
    // Preserve only public form context when switching languages.
    for (const link of head.querySelectorAll('.read-language')) {
      const url = new URL(link.href);
      // A language change must not send a prospective student to the homepage.
      const equivalent = document.querySelector('link[rel="alternate"][hreflang="' + link.hreflang + '"]');
      if (equivalent && new URL(equivalent.href).origin === 'https://ash-tra.com') {
        url.pathname = new URL(equivalent.href).pathname;
      }
      const query = new URLSearchParams(location.search);
      for (const key of [
        'intent',
        'category',
        'service',
        'day',
        'hour',
        'focus',
        'units',
        'topic',
        'school',
        'q',
        'programme',
        'zone',
        'start',
        'teacher',
        'teacher-id',
        'lesson-start',
      ]) {
        if (query.has(key)) url.searchParams.set(key, query.get(key));
      }
      link.href = url.href;
    }
    // Compact utility controls retain their accessible names when labels collapse.
    function nameUtilities() {
      for (const link of head.querySelectorAll('.at-utility-links a, .at-account > summary')) {
        const label = link.textContent.trim();
        link.title = label;
        link.setAttribute('aria-label', label);
      }
    }
    nameUtilities();
    document.addEventListener('campus-language', () => queueMicrotask(nameUtilities));
    const bar = head.querySelector('.at-alert');
    if (bar) {
      const slides = [...bar.querySelectorAll('.at-story')];
      const feedback = bar.querySelector('.at-feedback');
      const motion = matchMedia('(prefers-reduced-motion: reduce)');
      const interval = Math.max(5000, Number(bar.dataset.interval) * 1000 || 12000);
      let paused = motion.matches;
      let hovering = matchMedia('(hover: hover)').matches && bar.matches(':hover');
      let active,
        available = [],
        rotation,
        boundary;

      const rotationControl = bar.querySelector('[data-rotation]');
      function updateRotation() {
        if (!rotationControl) return;
        const pt = document.documentElement.lang === 'pt-BR';
        const name = paused
          ? pt
            ? 'Retomar avisos'
            : 'Resume announcements'
          : pt
            ? 'Pausar avisos'
            : 'Pause announcements';
        rotationControl.hidden = available.length < 2;
        rotationControl.title = name;
        rotationControl.setAttribute('aria-label', name);
        rotationControl.setAttribute('aria-pressed', String(paused));
      }
      if (rotationControl)
        rotationControl.onclick = () => {
          paused = !paused;
          if (!paused) move(1, true);
          updateRotation();
          schedule();
        };
      document.addEventListener('campus-language', updateRotation);
      function schedule() {
        clearTimeout(rotation);
        if (
          bar.hidden ||
          paused ||
          hovering ||
          document.hidden ||
          bar.contains(document.activeElement) ||
          available.length < 2
        )
          return;
        rotation = setTimeout(() => move(1), interval);
      }
      function show(slide, manual = false) {
        active = slide;
        for (const item of slides) item.setAttribute('aria-hidden', String(item !== active));
        if (!slide) {
          feedback.textContent = '';
          return;
        }
        feedback.textContent = manual
          ? slide.querySelector('span').textContent + ' ' + slide.querySelector('a').textContent
          : '';
        schedule();
      }
      function move(step, manual = false) {
        const count = available.length;
        if (count > 1) show(available[(available.indexOf(active) + step + count) % count], manual);
      }
      function focusHeader() {
        const next = [...head.querySelectorAll('.at-util a,.at-account summary')].find(
          (node) => node.getClientRects().length,
        );
        next?.focus();
      }
      function refresh() {
        clearTimeout(boundary);
        const now = Date.now();
        let next = Infinity;
        available = slides.filter((item) => {
          const start = item.dataset.start ? Date.parse(item.dataset.start) : -Infinity;
          const end = item.dataset.expiry ? Date.parse(item.dataset.expiry) : Infinity;
          if (start > now) next = Math.min(next, start);
          if (end > now) next = Math.min(next, end);
          return start <= now && now < end;
        });
        const focused = document.activeElement;
        bar.hidden = !available.length;
        updateRotation();
        if (bar.contains(focused)) {
          if (bar.hidden) focusHeader();
          else if (active?.contains(focused) && !available.includes(active)) focusHeader();
        }
        show(available.includes(active) ? active : available[0]);
        if (Number.isFinite(next)) {
          boundary = setTimeout(refresh, Math.min(next - now, 2147483647));
        }
      }
      motion.addEventListener('change', () => {
        if (motion.matches) {
          paused = true;
          updateRotation();
          schedule();
        }
      });
      bar.addEventListener('pointerenter', (e) => {
        if (e.pointerType !== 'touch') {
          hovering = true;
          schedule();
        }
      });
      bar.addEventListener('pointerleave', () => {
        hovering = false;
        schedule();
      });
      bar.addEventListener('focusin', schedule);
      bar.addEventListener('focusout', () => queueMicrotask(schedule));
      document.addEventListener('visibilitychange', refresh);
      refresh();
    }
    const menu = head.querySelector('#at-menu');
    const toggle = head.querySelector('.at-toggle');
    const small = matchMedia('(max-width:74rem)');
    const boxes = [...head.querySelectorAll('details')];
    const close = (except) =>
      boxes.forEach((box) => {
        if (box !== except) box.open = false;
      });
    function display(expanded) {
      close();
      toggle.hidden = !small.matches;
      toggle.setAttribute('aria-expanded', String(expanded));
      menu.hidden = small.matches && !expanded;
      toggle.textContent = expanded
        ? document.documentElement.lang === 'pt-BR'
          ? 'Fechar'
          : 'Close'
        : 'Menu';
    }
    display(small.matches && location.hash === '#at-menu');
    document.addEventListener('campus-language', () => display(false));
    small.addEventListener('change', () => display(false));
    toggle.onclick = () => display(menu.hidden);
    for (const box of boxes) {
      box.addEventListener('toggle', () => {
        if (box.open) close(box);
      });
    }
    for (const group of head.querySelectorAll('#at-menu>.at-group')) {
      const details = group.querySelector(':scope>details');
      if (!details) continue;
      const panel = details.querySelector(':scope>.at-panel');
      let closeTimer;
      const cancelClose = () => {
        clearTimeout(closeTimer);
        closeTimer = undefined;
      };
      group.addEventListener('pointerenter', (event) => {
        if (event.pointerType !== 'mouse' || small.matches) return;
        cancelClose();
        close(details);
        details.open = true;
      });
      group.addEventListener('pointerleave', (event) => {
        if (event.pointerType !== 'mouse' || small.matches || group.contains(document.activeElement)) return;
        cancelClose();
        closeTimer = setTimeout(() => {
          if (!group.matches(':hover') && !group.contains(document.activeElement)) details.open = false;
        }, 300);
      });
      panel?.addEventListener('pointerenter', cancelClose);
    }
    const currentPath = location.pathname.endsWith('/') ? location.pathname : location.pathname + '/';
    for (const a of document.querySelectorAll('.at a[href^="/"]')) {
      const targetPath = a.pathname.endsWith('/') ? a.pathname : a.pathname + '/';
      if (targetPath === currentPath) a.setAttribute('aria-current', 'page');
    }
    for (const event of ['click', 'focusin'])
      document.addEventListener(event, (e) => {
        if (!head.contains(e.target)) display(false);
        else close(e.target.closest('details'));
      });
    head.addEventListener('keydown', (e) => {
      const box = e.target.closest('details');
      if (e.key === 'Escape') {
        const open = boxes.find((d) => d.open);
        if (open) {
          open.open = false;
          open.querySelector('summary').focus();
        } else if (small.matches) {
          display(false);
          toggle.focus();
        }
        return;
      }
      if (!['ArrowDown', 'ArrowUp', 'ArrowLeft', 'ArrowRight'].includes(e.key)) return;
      const vertical = ['ArrowDown', 'ArrowUp'].includes(e.key);
      if (vertical && box && !box.open) box.open = true;
      const root = vertical && box ? box : head;
      const stops = [...root.querySelectorAll('summary,button,a')].filter(
        (x) =>
          !x.closest('[aria-hidden="true"]') &&
          x.getClientRects().length &&
          (vertical || !x.closest('details') || x.tagName === 'SUMMARY'),
      );
      const index = stops.indexOf(e.target);
      if (index < 0 || !stops.length) return;
      e.preventDefault();
      stops[
        (index + (['ArrowDown', 'ArrowRight'].includes(e.key) ? 1 : -1) + stops.length) % stops.length
      ].focus();
    });
  }

  /* Quick actions and the local student guide */
  /* EdBot is a local guide. Only a visitor following a link leaves this page. */
  (() => {
    if (document.getElementById('edbot')) return;
    const pt = document.documentElement.lang === 'pt-BR';
    const t = (en, br) => (pt ? br : en);
    const path = (route) => (pt ? '/pt-br' : '') + route;
    const topics = [
      [
        'price',
        /pric|cost|fee|payment|how much|preco|valor|custa|custo|pagamento|pacote/,
        t('Tuition', 'Valores'),
        '/pricing/',
        t('Calculate tuition', 'Calcular o valor'),
        t(
          'Both schools charge by the hour. Enter your planned hours to see the total.',
          'As duas escolas cobram por hora. Informe o número de horas para ver o total.',
        ),
      ],
      [
        'exam',
        /ielts|celpe|exam|prova/,
        t('Exam prep', 'Provas'),
        '/examinations/',
        t('Compare exams', 'Conhecer as provas'),
        t(
          'For English, explore IELTS preparation with Ashlyn. For Portuguese, ask about CELPE-Bras.',
          'Para o inglês, conheça a preparação para o IELTS com a Ashlyn. Para o português, consulte a escola sobre o CELPE-Bras.',
        ),
      ],
      [
        'book',
        /book|schedule|time|slot|availab|horario|agend|disponib|reserv/,
        t('Book a lesson', 'Agendar aula'),
        '/book/',
        t('Choose a time', 'Escolher um horário'),
        t(
          'Choose your school and a weekday in Brasília time. The school will confirm availability.',
          'Escolha a escola e um dia útil, no horário de Brasília. A escola vai confirmar a disponibilidade.',
        ),
      ],
      [
        'apply',
        /apply|application|admission|enrol|inscri|matric|requisito|admiss/,
        t('Admissions', 'Matrícula'),
        '/admissions/how-to-apply/',
        t('How to apply', 'Como se inscrever'),
        t(
          'Start with your study goal, preferred dates and any documents you need from the school.',
          'Comece pelo seu objetivo, as datas de preferência e os documentos que precisa solicitar à escola.',
        ),
      ],
      [
        'support',
        /help|support|student|ajuda|suporte|aluno|campus|login/,
        t('Student support', 'Apoio ao aluno'),
        '/students/support/',
        t('Find support', 'Buscar atendimento'),
        t(
          'For timetable changes, records or technical help, start with student services.',
          'Para mudar um horário, pedir documentos ou resolver problemas técnicos, fale com o atendimento ao aluno.',
        ),
      ],
      [
        'course',
        /course|class|lesson|english|portugu|aula|curso|ingles|brasileiro/,
        t('Courses', 'Cursos'),
        '/courses/',
        t('Explore courses', 'Conhecer os cursos'),
        t(
          'Choose English or Brazilian Portuguese, then look for a goal that fits your plans.',
          'Escolha inglês ou português brasileiro e procure uma opção que combine com seus objetivos.',
        ),
      ],
      [
        'faq',
        /faq|frequent|question|duvida|pergunta/,
        '',
        '/faq/',
        t('Read the FAQs', 'Ver perguntas frequentes'),
        t(
          'Find answers about classes, enrolment and school records.',
          'Consulte as dúvidas sobre aulas, matrícula e documentos.',
        ),
      ],
      [
        'contact',
        /contact|email|speak to|contato|falar|equipe/,
        '',
        '/contact/',
        t('Contact the school', 'Falar com a escola'),
        t(
          'Choose a school to send your question directly to the team.',
          'Escolha uma escola para enviar sua dúvida à equipe.',
        ),
      ],
    ];
    const openLabel = t('Help · Open EdBot', 'Ajuda · Abrir EdBot');
    const topLabel = t('Back to top', 'Voltar ao início');
    const tools = document.createElement('div');
    tools.className = 'ashtra-tools';
    tools.setAttribute('role', 'complementary');
    tools.setAttribute('aria-label', t('Quick actions', 'Ações rápidas'));
    tools.innerHTML = `
    <a class="ashtra-tool astra-whatsapp" href="${config.whatsapp}" target="_blank" rel="noopener" aria-label="WhatsApp ASH-TRA" title="WhatsApp"></a>
    <button class="ashtra-tool astra-edbot" type="button" aria-label="${openLabel}" title="${openLabel}" aria-controls="edbot" aria-haspopup="dialog" aria-expanded="false"></button>
    <button class="ashtra-tool astra-top" type="button" aria-label="${topLabel}" title="${topLabel}"></button>`;
    const topButton = tools.querySelector('.astra-top');
    topButton.insertAdjacentHTML(
      'beforeend',
      '<svg class="astra-top-progress" viewBox="0 0 48 48" aria-hidden="true" focusable="false"><circle class="astra-top-progress-track" cx="24" cy="24" r="21"></circle><circle class="astra-top-progress-value" cx="24" cy="24" r="21"></circle></svg>',
    );
    const pageProgress = document.createElement('div');
    pageProgress.className = 'site-scroll-progress';
    pageProgress.setAttribute('aria-hidden', 'true');
    pageProgress.innerHTML = '<span></span>';
    const panel = document.createElement('dialog');
    panel.id = 'edbot';
    panel.className = 'edbot-panel';
    panel.setAttribute('aria-labelledby', 'edbot-name');
    panel.innerHTML = `
    <div class="edbot-header">
      <img src="/assets/brand/masthead.webp" width="36" height="36" alt="">
      <strong id="edbot-name">EdBot <span>ASH-TRA</span></strong>
      <button type="button" class="edbot-close" aria-label="${t('Close', 'Fechar')}" autofocus>×</button>
    </div>
    <div class="edbot-content">
      <h2>${t('How can I help?', 'Como posso ajudar?')}</h2>
      <div class="edbot-topics"></div>
      <div class="edbot-answer" aria-live="polite" aria-atomic="true"></div>
      <form class="edbot-form" method="dialog">
        <label for="edbot-question">${t('Ask EdBot', 'Pergunte ao EdBot')}</label>
        <div><input id="edbot-question" name="question" maxlength="300" required autocomplete="off"
          placeholder="${t('Try “IELTS” or “prices”', 'Digite “IELTS” ou “valores”')}">
        <button type="submit">${t('Ask', 'Enviar')}</button></div>
      </form>
      <p class="edbot-privacy">${t('EdBot looks up topics on this device. Your question stays here.', 'O EdBot busca assuntos neste aparelho. Sua pergunta fica aqui.')}</p>
      <a class="edbot-cta" href="${path('/contact/')}">${t('Contact the school', 'Falar com a escola')} <span aria-hidden="true">→</span></a>
    </div>`;
    document.body.append(tools, panel, pageProgress);
    const launcher = tools.querySelector('.astra-edbot');
    const topProgress = topButton.querySelector('.astra-top-progress-value');
    const footer = document.querySelector('.at-foot');
    if (footer && document.querySelector('main.ed-page, main .study-head, main #study-request')) {
      tools.classList.add('study-tools');
      footer.before(tools);
    }
    const exploreHeading = document.querySelector('.at-foot .at-explore-heading');
    const footerContacts = document.querySelector('.at-foot .at-contact');
    const desktopFooterBehavior = window.matchMedia('(min-width: 48rem)');
    const wideFooterBehavior = window.matchMedia('(min-width: 90rem)');
    let footerClearance = 0;
    let scrollFrame = 0;
    const updateScrollDecorations = () => {
      const root = document.documentElement;
      const maxScroll = Math.max(0, root.scrollHeight - window.innerHeight);
      const progress = maxScroll ? Math.min(1, Math.max(0, window.scrollY / maxScroll)) : 0;
      pageProgress.firstElementChild.style.transform = `scaleX(${progress})`;
      topProgress.style.strokeDasharray = '131.95';
      topProgress.style.strokeDashoffset = `${131.95 * (1 - progress)}`;

      const stopLine = wideFooterBehavior.matches
        ? exploreHeading
        : desktopFooterBehavior.matches
          ? footerContacts
          : footer;
      if (stopLine) {
        const baseBottom = Math.max(
          0,
          window.innerHeight - tools.getBoundingClientRect().bottom - footerClearance,
        );
        const boundaryTop = stopLine.getBoundingClientRect().top;
        footerClearance = Math.max(0, window.innerHeight - boundaryTop + 12 - baseBottom);
        tools.style.setProperty('--footer-clearance', `${footerClearance}px`);
      } else {
        footerClearance = 0;
        tools.style.setProperty('--footer-clearance', '0px');
      }
      scrollFrame = 0;
    };
    const queueScrollDecorations = () => {
      if (scrollFrame) return;
      scrollFrame = window.requestAnimationFrame(updateScrollDecorations);
    };
    window.addEventListener('scroll', queueScrollDecorations, { passive: true });
    window.addEventListener('resize', queueScrollDecorations, { passive: true });
    queueScrollDecorations();
    const answer = panel.querySelector('.edbot-answer');
    const choices = panel.querySelector('.edbot-topics');
    const form = panel.querySelector('form');
    const input = form.elements.question;

    function show(topic) {
      for (const button of choices.children) {
        button.setAttribute('aria-pressed', String(button.dataset.topic === topic?.[0]));
      }
      const body = document.createElement('p');
      body.textContent = topic
        ? topic[5]
        : t(
            'Try a topic above or ask the school directly.',
            'Escolha um assunto acima ou fale com a escola.',
          );
      answer.replaceChildren(body);
      if (topic && topic[0] !== 'contact') {
        const link = document.createElement('a');
        link.href = path(topic[3]);
        link.textContent = topic[4];
        answer.append(link);
      }
      answer.scrollIntoView({ block: 'nearest' });
    }
    for (const topic of topics) {
      if (!topic[2]) continue;
      const button = document.createElement('button');
      button.type = 'button';
      button.textContent = topic[2];
      button.dataset.topic = topic[0];
      button.setAttribute('aria-pressed', 'false');
      button.addEventListener('click', () => show(topic));
      choices.append(button);
    }
    form.addEventListener('submit', (event) => {
      event.preventDefault();
      const q = input.value
        .trim()
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
        .toLowerCase();
      if (!q) return;
      show(topics.find((topic) => topic[1].test(q)));
      input.value = '';
    });
    launcher.addEventListener('click', () => {
      panel.showModal();
      launcher.setAttribute('aria-expanded', 'true');
    });
    panel.querySelector('.edbot-close').addEventListener('click', () => panel.close());
    panel.addEventListener('click', (event) => {
      if (event.target !== panel) return;
      const rect = panel.getBoundingClientRect();
      if (
        event.clientX < rect.left ||
        event.clientX > rect.right ||
        event.clientY < rect.top ||
        event.clientY > rect.bottom
      )
        panel.close();
    });
    panel.addEventListener('close', () => {
      launcher.setAttribute('aria-expanded', 'false');
      launcher.focus({ preventScroll: true });
    });
    topButton.addEventListener('click', () => {
      document.querySelector('.at-head .at-logo')?.focus({ preventScroll: true });
      window.scrollTo({
        top: 0,
        behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth',
      });
    });
  })();

  /* Review filters, search, reading progress, tuition and date tools */
  (() => {
    'use strict';
    const pt = document.documentElement.lang === 'pt-BR';
    const t = (a, b) => (pt ? b : a);
    const query = new URLSearchParams(location.search);
    const filters = document.querySelector('#review-filters');
    if (filters) {
      const input = filters.querySelector('input'),
        language = filters.querySelector('#review-language');
      const topic = filters.querySelector('#review-topic');
      const output = filters.querySelector('output'),
        more = document.querySelector('#more-reviews');
      const fold = (value) =>
        value
          .toLowerCase()
          .normalize('NFD')
          .replace(/[\u0300-\u036f]/g, '')
          .replace(/[‘’]/g, "'");
      const rows = Array.from(document.querySelectorAll('#review-list figure'), (node) => ({
        node,
        lang: node.querySelector('blockquote').lang,
        topics: node.dataset.topics.split(' '),
        words: fold(
          node.querySelector('bdi').textContent + ' ' + node.querySelector('blockquote').textContent,
        ),
      }));
      const step = 12;
      let limit = step;
      function show(extend = false) {
        const terms = fold(input.value).trim().split(/\s+/);
        const previous = limit;
        limit = extend ? previous + step : step;
        let count = 0,
          firstNew;
        for (const { node, lang, words, topics } of rows) {
          const match =
            (!language.value || language.value === lang) &&
            (!topic.value || topics.includes(topic.value)) &&
            terms.every((term) => words.includes(term));
          node.hidden = !match || count >= limit;
          if (match && extend && count === previous) firstNew = node;
          if (match) count++;
        }
        more.hidden = count <= limit;
        const label = count === 1 ? t('review', 'avaliação') : t('reviews', 'avaliações');
        const total = count > limit ? limit + t(' of ', ' de ') + count : count;
        output.textContent = count
          ? total + ' ' + label
          : t('No matching reviews.', 'Nenhuma avaliação encontrada.');
        if (firstNew) {
          firstNew.focus({ preventScroll: true });
          firstNew.scrollIntoView({ block: 'start' });
        }
      }
      input.addEventListener('input', () => show());
      language.addEventListener('change', () => show());
      topic.addEventListener('change', () => show());
      filters.querySelector('button').addEventListener('click', () => {
        input.value = language.value = topic.value = '';
        show();
        input.focus();
      });
      more.addEventListener('click', () => show(true));
      show();
      filters.hidden = false;
    }

    const sitemap = document.querySelector('#sitemap-navigation');
    const sitemapSearch = document.querySelector('#sitemap-search');
    if (sitemap && sitemapSearch) {
      const sitemapCount = document.querySelector('#sitemap-count');
      const makeGroup = (section, depth = 0) => {
        const heading = section.querySelector(':scope > h2, :scope > h3');
        if (!heading) return section;
        const group = document.createElement('details');
        group.className = depth ? 'atlas-subgroup' : 'atlas-group';
        group.open = depth === 0;
        const summary = document.createElement('summary');
        summary.append(heading);
        group.append(summary);
        for (const child of Array.from(section.children)) {
          if (child === heading) continue;
          if (child.tagName === 'SECTION') group.append(makeGroup(child, depth + 1));
          else group.append(child);
        }
        return group;
      };
      for (const section of Array.from(sitemap.querySelectorAll(':scope > section'))) {
        sitemap.replaceChild(makeGroup(section), section);
      }
      const groups = Array.from(sitemap.querySelectorAll('details'));
      const foldSitemap = (value) =>
        value.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
      const filterSitemap = () => {
        const term = foldSitemap(sitemapSearch.value.trim());
        const links = Array.from(sitemap.querySelectorAll('a'));
        for (const link of links) {
          const row = link.closest('li');
          const match = !term || foldSitemap(link.textContent).includes(term);
          if (row) row.hidden = !match;
        }
        for (const group of groups.slice().reverse()) {
          const title = group.querySelector(':scope > summary');
          const titleMatches = !!term && foldSitemap(title?.textContent || '').includes(term);
          if (titleMatches) {
            group.querySelectorAll('li').forEach((row) => (row.hidden = false));
            group.querySelectorAll('details').forEach((nested) => {
              nested.hidden = false;
              nested.open = true;
            });
          }
          const hasVisible = titleMatches || !!group.querySelector('li:not([hidden])');
          group.hidden = !!term && !hasVisible;
          group.open = term ? hasVisible : group.classList.contains('atlas-group');
        }
        const visible = new Set(
          Array.from(sitemap.querySelectorAll('li:not([hidden]) a'), (link) => link.getAttribute('href'))
        ).size;
        sitemapCount.textContent = visible
          ? visible + t(visible === 1 ? ' page' : ' pages', visible === 1 ? ' página' : ' páginas')
          : t('No pages match this search.', 'Nenhuma página corresponde à busca.');
      };
      sitemapSearch.addEventListener('input', filterSitemap);
      filterSitemap();
    }

    const toolsPanel = document.querySelector('#atlas-tools');
    if (toolsPanel) {
      toolsPanel.hidden = false;
      const [search, school, topic] = toolsPanel.querySelectorAll('input,select');
      const items = [...document.querySelectorAll('#atlas-list a')];
      const normal = (s) =>
        s
          .normalize('NFD')
          .replace(/[\u0300-\u036f]/g, '')
          .toLowerCase();
      function filterAtlas() {
        const term = normal(search.value.trim());
        let count = 0;
        for (const item of items) {
          item.hidden = !!(
            (school.value && school.value !== item.dataset.schoolId) ||
            (topic.value && topic.value !== item.dataset.topic) ||
            !normal(item.textContent).includes(term)
          );
          if (!item.hidden) count++;
        }
        toolsPanel.querySelector('output').textContent = count
          ? count + t(' pages', ' páginas')
          : t(
              'No matches. Try another word or clear the filters.',
              'Nenhum resultado. Tente outra palavra ou limpe os filtros.',
            );
        const url = new URL(location.href);
        for (const [key, field] of Object.entries({ q: search, school, topic }))
          field.value ? url.searchParams.set(key, field.value) : url.searchParams.delete(key);
        history.replaceState(null, '', url);
      }
      search.value = query.get('q') || '';
      school.value = query.get('school') || '';
      topic.value = query.get('topic') || '';
      toolsPanel.addEventListener('input', filterAtlas);
      toolsPanel.querySelector('button').onclick = () => {
        search.value = school.value = topic.value = '';
        filterAtlas();
        search.focus();
      };
      filterAtlas();
    }
    const readingProgress = document.querySelector('#reading-progress');
    if (readingProgress) {
      const article = document.querySelector('main .copy');
      if (article) {
        let pending = false;
        function measure() {
          pending = false;
          const rect = article.getBoundingClientRect();
          const distance = rect.height - innerHeight;
          readingProgress.hidden = distance <= 0 || rect.top > 0 || rect.bottom < 0;
          if (!readingProgress.hidden)
            readingProgress.value = Math.min(100, Math.max(0, (-100 * rect.top) / distance));
        }
        function schedule() {
          if (!pending) {
            pending = true;
            requestAnimationFrame(measure);
          }
        }
        window.addEventListener('scroll', schedule, { passive: true });
        window.addEventListener('resize', schedule);
        measure();
      }
    }

    const all = (q, root = document) => Array.from(root.querySelectorAll(q));
    const norm = (s) =>
      s
        .toLowerCase()
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '');
    for (const section of all('.finder')) {
      const controls = section.querySelector('.filters'),
        input = controls.querySelector('input'),
        list = section.querySelector('.results');
      const filters = all('select', controls),
        more = section.querySelector('.more'),
        result = controls.querySelector('output');
      const entries = all('a', list).map((node) => ({
        node,
        title: norm(node.querySelector('strong')?.textContent ?? node.textContent),
        text: norm(node.textContent),
      }));
      let limit = 12;
      function update() {
        const terms = norm(input.value.trim()).split(/\s+/);
        const matches = [];
        for (const row of entries) {
          row.node.hidden = true;
          if (
            !filters.every((el) => {
              if (!el.value) return true;
              const value = row.node.dataset[el.dataset.filter];
              // Shared course pages may need a school recommendation. Keep
              // those entries visible for either language selection.
              return value === el.value || (el.dataset.filter === 'lang' && value === 'ask');
            }) ||
            !terms.every((x) => row.text.includes(x))
          )
            continue;
          row.score = terms.reduce((sum, x) => sum + Number(row.title.includes(x)), 0);
          matches.push(row);
        }
        matches.sort((a, b) => b.score - a.score);
        for (const { node } of matches.slice(0, limit)) {
          node.hidden = false;
          list.append(node);
        }
        more.hidden = matches.length <= limit;
        result.textContent = matches.length
          ? Math.min(limit, matches.length) + ' / ' + matches.length + t(' results', ' resultados')
          : t(
              'No matches. Try a shorter word or clear the filters.',
              'Sem resultados. Tente outra palavra ou limpe os filtros.',
            );
      }
      controls.hidden = false;
      input.value = query.get('q') || '';
      const syncQuery = () => {
        for (const link of all('.read-language')) {
          const url = new URL(link.href);
          const q = input.value.trim();
          if (q) url.searchParams.set('q', q);
          else url.searchParams.delete('q');
          link.href = url.href;
        }
      };
      controls.addEventListener('input', () => {
        limit = 12;
        update();
        syncQuery();
      });
      controls.querySelector('.clear').onclick = () => {
        input.value = '';
        filters.forEach((el) => (el.value = ''));
        limit = 12;
        update();
        syncQuery();
        input.focus();
      };
      more.onclick = () => {
        const start = limit;
        limit += 12;
        update();
        all('a:not([hidden])', list)[start]?.focus();
      };
      update();
    }
    const routeParams = new URLSearchParams(location.search);
    const prefix = pt ? '/pt-br/' : '/';
    const chosenSchool = routeParams.get('school');
    if (['english','portuguese'].includes(chosenSchool)) {
      const card = document.querySelector('.study-pair > section#'+chosenSchool);
      if (card) card.parentElement.prepend(card);
    }
    const guide = document.querySelector('[data-study-guide]');
    if (guide) {
      const field = (name,options) => {
        const label = document.createElement('label'), select = document.createElement('select');
        label.textContent = name;
        select.add(new Option(t('Choose','Escolha'),''));
        for (const [key,en,br] of options) select.add(new Option(t(en,br),key));
        label.append(select);
        guide.append(label);
        return select;
      };
      const school = field(t('Language','Idioma'),[['english','English','Inglês'],['portuguese','Brazilian Portuguese','Português brasileiro']]);
      const level = field(t('What can you do now?','O que consegue fazer hoje?'),[
        ['start','I’m starting from zero','Estou começando do zero'],
        ['basic','Handle short exchanges with help','Conversar com ajuda'],
        ['independent','Work or study independently','Trabalhar ou estudar com autonomia']]);
      const aim = field(t('Goal','Objetivo'),[['everyday','Conversation','Conversação'],['work','Work','Trabalho'],['exam','Exam preparation','Preparação para prova']]);
      const result=document.createElement('p');
      result.setAttribute('role','status');
      guide.append(result);
      const suggest=()=>{
        const en=school.value==='english';
        if(!school.value||!level.value||!aim.value) {
          result.textContent=t('Choose all three for a study suggestion. This is not a level test.','Escolha as três opções para receber uma sugestão de estudo sem classificação de nível.');
          return;
        }
        const next=document.createElement('a');
        const beginner=level.value==='start';
        const paths=en ? {work:'english/professional-interviews/',exam:'english/ielts/',everyday:'english/conversation/'} :
          {work:'portuguese/professional/',exam:'portuguese/celpe-bras/',everyday:'portuguese/everyday/'};
        next.href=prefix+(beginner ? (en?'english/contact/':'portuguese/foreigners/') : paths[aim.value]);
        result.textContent=beginner?(en?t('Ashlyn works with adults who already use some English. ','Ashlyn trabalha com adultos que já usam um pouco de inglês. '):t('Start with everyday Portuguese. ','Comece com o português do dia a dia. ')):
          level.value==='basic'?t('Begin with a short guided task. ','Comece com uma atividade guiada curta. '):t('Bring a real example to your first lesson. ','Traga um exemplo real para a primeira aula. ');
        next.textContent=beginner&&en?t('Ask about suitability','Consultar requisitos'):t('Explore this course','Conhecer o curso');
        result.append(next);
      };
      guide.onchange=suggest;
      suggest();
    }
    const packages=document.querySelector('[data-package-options]');
    if(packages) {
      packages.textContent=t('Checking the rate…','Consultando valores…');
      hourlyRate().then(rate=>{
        const group=document.createElement('div');
        group.className='study-links';
        const output=document.createElement('p');
        output.setAttribute('role','status');
        const quote=document.createElement('a');
        quote.textContent=t('Request a written quote','Pedir orçamento');
        for(const size of [1,5,10,15,20]) {
          const button=document.createElement('button');
          button.type='button';
          button.textContent=size+' × 60 min · US$'+(rate*size).toLocaleString(document.documentElement.lang);
          button.setAttribute('aria-pressed','false');
          button.onclick=()=>{
            for(const child of group.children)child.setAttribute('aria-pressed',String(child===button));
            output.textContent=t('Standard estimate','Estimativa padrão')+' · '+button.textContent+' · ';
            quote.href=prefix+'request-quote/?units='+size;
            output.append(quote);
          };
          group.append(button);
        }
        packages.replaceChildren(group,output);
        const sizes=[1,5,10,15,20];
        const preset=sizes.indexOf(Number(routeParams.get('units')));
        if(preset>=0) group.children[preset].click();
      }).catch(()=>{packages.textContent=t('Unable to check the current price. Please request a quote.','Não foi possível consultar o valor. Peça um orçamento.');});
    }
    const faq = document.getElementById('questions-filter');
    if (faq) {
      const region = document.getElementById('faq-main');
      region.before(faq.parentElement.parentElement);
      const topic = document.querySelector('#questions-topic');
      const subjects = [
        'study',
        'study',
        'study',
        'fees',
        'records',
        'study',
        'study',
        'fees',
        'fees',
        'records', 'fees', 'study',
      ];
      topic.onchange = faq.oninput = () => {
        const questions = all('details', region);
        questions.forEach(
          (q, index) =>
            (q.hidden =
              !!(topic.value && subjects[index] !== topic.value) ||
              !norm(q.textContent).includes(norm(faq.value))),
        );
        faq.closest('.filters').querySelector('output').textContent =
          questions.filter((q) => !q.hidden).length + ' / ' + questions.length;
      };
    }
    for (const lab of all('[data-task]')) {
      const out = lab.querySelector('output'),
        input = lab.querySelector('input'),
        button = lab.querySelector('button');
      switch (lab.dataset.task) {
        case 'price':
          {
            const rateNodes = all('[data-hourly-rate]');
            let rateValue = null;
            const quote=document.createElement('a');
            quote.textContent=t('Request this estimate in writing','Pedir orçamento por escrito');
            quote.hidden=true;
            lab.append(quote);
            const configure=(selector,qty) => {
              for (const link of document.querySelectorAll(selector)) {
                const path=new URL(link.href);
                if(qty) path.searchParams.set('units',qty);
                else path.searchParams.delete('units');
                link.href=path.href;
              }
            };
            const render = () => {
              if (rateValue === null) return;
              const count=input.value && input.validity.valid ? input.value : '';
              quote.hidden=!count;
              if(count) quote.href=prefix+'request-quote/?units='+count;
              for(const button of document.querySelectorAll('[data-estimates] [data-hours]'))
                button.setAttribute('aria-pressed',String(button.dataset.hours===count));
              configure('main a[href*="/packages/"]',count);
              out.textContent =
                input.validity.valid && input.value
                  ? 'US$' + (input.valueAsNumber * rateValue).toLocaleString(document.documentElement.lang)
                  : t('Enter 1–750 whole hours.', 'Informe de 1 a 750 horas inteiras.');
            };
            for (const preset of document.querySelectorAll('[data-estimates] [data-hours]')) {
              preset.onclick = () => {
                input.value = preset.dataset.hours;
                input.dispatchEvent(new Event('input', {bubbles:true}));
                input.focus();
              };
            }
            input.oninput = render;
            hourlyRate()
              .then((rate) => {
                rateValue = rate;
                rateNodes.forEach(
                  (node) =>
                    (node.textContent = 'US$' + rateValue.toLocaleString(document.documentElement.lang)),
                );
                render();
              })
              .catch(() => {
                rateNodes.forEach(
                  (node) =>
                    (node.textContent = t('Ask us for the current rate', 'Consulte a tarifa horária')),
                );
                out.textContent = t(
                  'The calculator could not load the current rate. Please contact the school.',
                  'Não foi possível carregar a tarifa atual. Entre em contato com a escola.',
                );
              });
          }
          break;
        case 'checklist':
          {
            const key='ashtra.checklist.'+location.pathname.replace(/^\/pt-br\//,'/');
            const boxes=all('input[type=checkbox]',lab);
            const render=()=>{
              const n=boxes.filter(box=>box.checked).length;
              lab.querySelector('progress').value=n;
              out.textContent=n+' / '+boxes.length;
            };
            try {
              const saved=sessionStorage.getItem(key);
              if(saved?.length===boxes.length)boxes.forEach((box,i)=>{box.checked=saved[i]==='1';});
            } catch { /* Storage is optional. */ }
            render();
            lab.oninput=()=>{
              render();
              try { sessionStorage.setItem(key,boxes.map(box=>box.checked?'1':'0').join('')); } catch { /* Keep the in-page checklist usable. */ }
            };
          }
          break;
      }
    }
  })();

  (() => {
    const picker = document.querySelector('[data-review-category]');
    if (picker) {
      picker.hidden = false;
      const items = [...document.querySelectorAll('.chapter')];
      picker.querySelector('select').onchange = (e) => {
        items.forEach(
          (item, i) => (item.hidden = Boolean(e.target.value && e.target.value !== String(i + 1))),
        );
      };
    }
  })();

  // Interest intake records consent for staff review. A receipt does not
  // attest to delivery or disclose whether this address is already on file.
  const journal = document.querySelector('#journal-opt');
  if (journal) {
    const t = (en, pt) => portuguese ? pt : en;
    const send = journal.querySelector('[type=submit]');
    const retry = journal.querySelector('[type=button]');
    const message = journal.querySelector('[role=status]');
    let token, widget, previous, submission, busy = false;
    journal.hidden = false;
    journal.querySelectorAll('input').forEach(input => {
      const feedback = document.createElement("small");
      feedback.className = "field-feedback";
      feedback.id = 'journal-' + input.name + '-feedback';
      input.setAttribute('aria-describedby', feedback.id);
      feedback.setAttribute('aria-live', 'polite');
      input.after(feedback);
    });
    function unavailable() {
      token = '';
      send.disabled = true;
      if (busy) return;
      retry.hidden = false;
      message.textContent = t('Please retry verification.', 'Tente verificar novamente.');
    }
    function verify() {
      retry.hidden = true;
      if (widget !== undefined) return window.turnstile.reset(widget);
      const script = document.createElement('script');
      script.src = 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit';
      script.onerror = unavailable;
      script.onload = () => {
        try {
          widget = window.turnstile.render('#journal-proof', {
            sitekey: config.sitekey, action: 'student_intake', theme: 'dark',
            size: journal.clientWidth < 360 ? 'compact' : 'flexible', language: root.lang,
            callback(value) {
              token = value;
              send.disabled = busy;
              retry.hidden = true;
              if (!busy) message.textContent = '';
            },
            'error-callback': unavailable, 'expired-callback': unavailable, 'timeout-callback': unavailable,
          });
        } catch { unavailable(); }
      };
      document.head.append(script);
    }
    retry.onclick = verify;
    journal.onsubmit = async event => {
      event.preventDefault();
      if (!token || busy || !journal.reportValidity()) return;
      const email = journal.elements.email.value.trim().toLowerCase();
      if (previous !== email) submission = crypto.randomUUID();
      previous = email;
      send.disabled = busy = true;
      journal.querySelectorAll('input:not([type=hidden])').forEach(input => input.disabled = true);
      message.textContent = t('Sending…', 'Enviando…');
      try {
        const response = await fetch(config.api + '/functions/v1/intake', {
          method: 'POST', credentials:'omit', redirect:'error', signal:AbortSignal.timeout(20000),
          headers:{'Content-Type':'application/json'},
          body: JSON.stringify({submission_id:submission, source:'interest', turnstile_token:token,
            fields:{email, consent:'Yes', 'consent-marketing':'Yes', topic:'journal', 'meeting-language':root.lang}}),
        });
        if (response.status !== 202 || (await response.json()).ok !== true) throw Error('No receipt');
        journal.replaceChildren(message);
        message.textContent = t('Your request has been recorded. You only need to submit it once.',
          'Registramos seu pedido. Não é necessário enviá-lo novamente.');
      } catch {
        busy = false;
        journal.querySelectorAll('input').forEach(input => input.disabled = false);
        unavailable();
        message.textContent = t('No confirmation received. Verify again to retry.', 'Sem confirmação. Verifique novamente para reenviar.');
      }
    };
    verify();
  }

  /* Protected school intake. A receipt requires both HTTP 202 and an affirmative response. */
  async function submitToSchool(school, data, proof) {
    const programmes = { english: 'english_with_ashlyn', portuguese: 'ashtra_portuguese', general: 'ashtra' };
    if (
      !(['english', 'portuguese'].includes(school) || (school === 'general' && data.intent === 'support')) ||
      !data.privacy ||
      (data.intent === 'application' && !data.accurate) ||
      !proof
    )
      throw Error('Incomplete request');
    // Interest in a course does not grant marketing permission.
    const selectedLesson = data.intent === 'lesson' && !!data.teacherId && !!data.lessonStart && !!data.programme;
    const source = data.intent === 'application' ? data.intent : selectedLesson ? 'lesson' : 'contact';
    const fields = {
      'full-name': data.name.trim(),
      email: data.email.trim(),
      'privacy-consent': 'Yes',
      goals: data.goal.trim(),
      programme: programmes[school] + '/' + (data.intent === 'lesson' && data.programme ? data.programme : data.service),
      'meeting-language': data.locale,
      topic: data.intent,
      'preferred-start': data.intent === 'lesson' && data.window && data.timezone
        ? data.window + ' | tz=' + data.timezone
        : data.window || '',
      message: data.detail || '',
    };
    if (data.intent === 'lesson') {
      fields.message = [
        data.teacher ? 'Teacher: ' + data.teacher : '',
        data.programme ? 'Programme: ' + data.programme : '',
        data.detail || '',
      ].filter(Boolean).join('\n');
    }
    if (source === 'lesson') {
      const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
      const start = new Date(data.lessonStart || '');
      const schoolTime = Number.isFinite(start.getTime()) && start.toISOString() === data.lessonStart
        ? Object.fromEntries(new Intl.DateTimeFormat('en-CA', {
            timeZone: 'America/Sao_Paulo', year: 'numeric', month: '2-digit', day: '2-digit',
            hour: '2-digit', minute: '2-digit', hourCycle: 'h23',
          }).formatToParts(start).map(({ type, value }) => [type, value]))
        : null;
      const expectedWindow = schoolTime
        ? `${schoolTime.year}-${schoolTime.month}-${schoolTime.day} ${schoolTime.hour}:${schoolTime.minute} America/Sao_Paulo`
        : '';
      if (!uuid.test(data.teacherId || '') || !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(data.programme || '') ||
          !schoolTime || data.window !== expectedWindow)
        throw Error('The selected lesson time changed. Please choose a current time again.');
      fields['teacher-id'] = data.teacherId;
      fields['programme-key'] = data.programme;
      fields['lesson-start'] = data.lessonStart;
    }
    if (data.marketing === true && source !== 'lesson') fields['consent-marketing'] = 'Yes';
    if (school === 'portuguese') fields['school-documents'] = data.documents;
    if (source === 'application') fields['accurate-information'] = 'Yes';
    if (fields.goals.length < 3 || fields['full-name'].length < 2) return 400;
    const response = await fetch(config.api + '/functions/v1/intake', {
      method: 'POST',
      credentials: 'omit',
      redirect: 'error',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ submission_id: data.id, source, fields, turnstile_token: proof }),
      signal: AbortSignal.timeout(20000),
    });
    if (response.status === 202) {
      const accepted = await response.json();
      if (accepted.ok !== true) throw Error('Intake was not accepted');
      if (source !== 'lesson') return 202;
      if (typeof accepted.checkout_handle !== 'string') throw Error('Lesson checkout handle missing');
      const checkout = await fetch(config.api + '/functions/v1/lesson-checkout', {
        method: 'POST',
        credentials: 'omit',
        redirect: 'error',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'checkout', checkout_handle: accepted.checkout_handle, language: data.locale }),
        signal: AbortSignal.timeout(20000),
      });
      if (!checkout.ok) throw Error('Lesson checkout unavailable');
      const payment = await checkout.json();
      if (payment.ok !== true || typeof payment.url !== 'string' ||
          new URL(payment.url).origin !== 'https://checkout.stripe.com')
        throw Error('Lesson checkout unavailable');
      try { sessionStorage.setItem('ashtra_lesson_checkout_handle', accepted.checkout_handle); } catch { /* optional resume state */ }
      window.location.assign(payment.url);
      return 'checkout';
    }
    if ([400, 403, 413].includes(response.status)) return response.status;
    throw Error('No receipt');
  }

  /* Enquiry review, Turnstile verification and retry with the same submission ID */
  (() => {
    const desk = document.getElementById('request-desk');
    if (!desk) return;
    let english = document.documentElement.dataset.school === 'english';
    const locale = document.documentElement.lang;
    const text = (en, br) => (locale === 'en' ? en : br);
    const by = (id) => document.getElementById(id);
    const form = by('study-request'),
      review = by('review-request'),
      fields = form.elements;
    const support = desk.dataset.support;
    const stages = [...form.querySelectorAll(':scope > fieldset')];
    const stageNames = locale === 'en'
      ? ['Your plans', 'Preferred time', 'Your details']
      : ['Seus planos', 'Horário preferido', 'Seus dados'];
    if (support) stageNames[0] = text('Your message','Sua mensagem');
    const progress = document.createElement('nav');
    progress.className = 'form-progress';
    progress.setAttribute('aria-label', text('Request progress', 'Etapas da solicitação'));
    progress.setAttribute('aria-live', 'polite');
    const progressList = document.createElement('ol');
    progress.append(progressList);
    const stageStatus = document.createElement('p');
    stageStatus.className = 'form-stage-status';
    const controls = document.createElement('div');
    controls.className = 'form-stage-controls';
    const back = document.createElement('button');
    back.type = 'button';
    back.className = 'form-back';
    back.textContent = text('Back', 'Voltar');
    const next = document.createElement('button');
    next.type = 'button';
    next.className = 'form-next';
    next.textContent = text('Continue', 'Continuar');
    controls.append(back, next);
    form.insertBefore(progress, stages[0]);
    form.insertBefore(stageStatus, stages[0]);
    form.insertBefore(controls, by('verification'));
    let activeStage = 0;
    const touched = new WeakSet();
    const feedback = new WeakMap();
    const result = by('request-result'),
      send = by('confirm-request'),
      edit = by('edit-request');
    const testCheckoutNote = by('test-checkout-note');
    if (testCheckoutNote) {
      testCheckoutNote.textContent = text(
        'Test-only checkout: this sandbox test uses synthetic details. It will not charge a real card or book a real lesson.',
        'Checkout exclusivamente de teste: este teste de sandbox usa dados sintéticos. Não haverá cobrança real nem agendamento de uma aula.',
      );
    }
    const { intent, service, units, goal, full, email, privacy, accurate, day, hour, alternative } = fields;
    const newsLabel = document.createElement('label');
    newsLabel.className = 'check';
    const news = document.createElement('input');
    news.type = 'checkbox';
    news.name = 'school-news';
    const newsText = document.createElement('span');
    newsText.textContent = text(
      'I’d like occasional school news and offers by email. I can unsubscribe at any time. (Optional)',
      'Quero receber novidades e ofertas da escola por e-mail. Posso cancelar a qualquer momento. (Opcional)',
    );
    newsLabel.append(news, newsText);
    accurate.parentElement.after(newsLabel);
    // Keep the browser's validation constraints, while exposing the result beside
    // each field as soon as the visitor has interacted with it.
    function fieldFeedback(control) {
      if (!control.matches('input, select, textarea') || control.type === 'hidden' || control.disabled) return;
      let note = feedback.get(control);
      if (!note) {
        note = document.createElement('small');
        note.className = 'field-feedback';
        note.id = 'field-feedback-' + Math.random().toString(36).slice(2);
        note.setAttribute('aria-live', 'polite');
        control.insertAdjacentElement('afterend', note);
        const described = (control.getAttribute('aria-describedby') || '').split(/\s+/).filter(Boolean);
        control.setAttribute('aria-describedby', [...described, note.id].join(' '));
        feedback.set(control, note);
      }
      if (!touched.has(control)) return;
      const valid = control.checkValidity();
      const hasValue = control.type === 'checkbox' ? control.checked : !!String(control.value).trim();
      control.setAttribute('aria-invalid', String(!valid));
      control.classList.toggle('is-valid', valid && hasValue);
      note.dataset.state = valid ? (hasValue ? 'valid' : '') : 'invalid';
      note.textContent = valid
        ? (hasValue ? text('Looks good.', 'Tudo certo.') : '')
        : (control.validationMessage || text('Check this field.', 'Confira este campo.'));
    }
    function refreshFeedback() {
      [...form.querySelectorAll('input, select, textarea')].forEach(fieldFeedback);
    }
    const sitekey = config.sitekey;
    if (!sitekey) return;
    const params = new URLSearchParams(location.search);
    const choose = (select, v) => {
      if ([...select.options].some((o) => o.value === v)) select.value = v;
    };
    // Keep the school's existing service codes and switch catalogues without navigating away.
    const shared = desk.querySelector('template[data-choices]');
    const focus = params.get('focus');
    const topics = {
      grammar:['Grammar practice','Prática de gramática'],speaking:['Public speaking','Apresentação oral'],
      listening:['Listening','Compreensão oral'],reading:['Reading','Leitura'],pronunciation:['Pronunciation','Pronúncia'],
      travel:['Travel','Viagem'],vocabulary:['Vocabulary','Vocabulário'],writing:['Writing feedback','Revisão de escrita'],
      'ielts-general':['IELTS General Training','IELTS General Training'],'ielts-academic':['IELTS Academic','IELTS Academic'],
      'university-interview':['University interview','Entrevista universitária'],
      groups: ['Group lessons', 'Aulas em grupo'], customised: ['Custom lessons','Aulas personalizadas'],
      workshop: ['Group workshop','Oficina em grupo'], webinar: ['Online seminar','Encontro on-line'],
      intensive: ['Intensive timetable','Horários intensivos'], instalments: ['Payment schedule','Parcelamento'],
      certificate: ['Verify a certificate','Verificar certificado'], letter: ['Verify a school letter','Verificar carta escolar'],
      receipt: ['Verify a receipt','Verificar recibo'], careers: ['Teaching vacancies','Vagas para docentes'],
      press: ['Press enquiry','Imprensa'], mock: ['Mock exam','Simulado'],
      residency: ['Portuguese for residents','Português para residentes'], immigration: ['Portuguese for immigration appointments','Português para atendimentos de imigração'],
      naturalisation: ['Portuguese for naturalisation','Português para naturalização'],
    };
    const context = Object.hasOwn(topics,focus) ? text(...topics[focus]) : '';
    if (context) {
      const title = document.createElement('strong');
      title.className = 'request-topic';
      title.textContent = context;
      stages[0].querySelector('legend').after(title);
      goal.maxLength = 497 - context.length;
    }
    const groupRequest=shared && ['groups','workshop'].includes(focus);
    if (groupRequest) {
      const label=document.createElement('label');
      const size=document.createElement('input');
      size.type='number';
      size.min='2';
      size.max='999';
      size.name='participants';
      label.textContent=text('Expected participants (optional)','Participantes previstos (opcional)');
      label.append(size);
      goal.parentElement.before(label);
      goal.placeholder=text('Tell us the group level, preferred days and time zone.','Informe o nível da turma, os dias de preferência e o fuso horário.');
    }
    if (shared) {
      const selector=fields.school;
      const switchSchool = () => {
        const key = selector.value;
        english = key === 'english';
        const options=desk.querySelector('template[data-choices="'+key+'"]');
        service.disabled = !options;
        service.parentElement.hidden = !options;
        if (options) service.replaceChildren(...options.content.querySelector('select').cloneNode(true).children);
        if (selector.value && focus==='intensive' && !english) choose(service,'study');
        if (fields.units && fields.units.value && fields.units.min==='12') fields.units.value='';
        if (fields.documents) {
          fields.documents.parentElement.hidden = fields.documents.disabled = key !== 'portuguese';
        }
        const language=document.querySelector('.read-language');
        if(language) {
          const path=new URL(language.href);
          if (key) path.searchParams.set('school',key);
          else path.searchParams.delete('school');
          language.href=path.href;
        }
      };
      choose(selector,params.get('school'));
      switchSchool();
      selector.addEventListener('change',switchSchool);
    }
    choose(intent, desk.dataset.intent);
    choose(intent, params.get('intent'));
    if (support) {
      choose(service, support + '-' + params.get('category'));
      choose(fields.school, params.get('school'));
    } else choose(service, params.get('service'));
    if (english && !params.has('service') && focus) {
      const mapping = {'ielts-writing':'ielts-writing','ielts-writing-assessment':'ielts-writing',
        'ielts-speaking':'ielts-speaking','ielts-speaking-assessment':'ielts-speaking',
        'academic-writing':'academic-writing','conversation':'advanced-communication',
        'professional-interviews':'interview-preparation','university-interviews':'interview-preparation',
        'university-applications':'university-applications','personal-statements':'university-applications'};
      if (Object.hasOwn(mapping,focus)) choose(service,mapping[focus]);
      else if (focus.startsWith('ielts-')) {
        const opt=service.querySelector(focus==='ielts-mocks'?'[data-programme="mock"]':'[data-programme="ielts"]');
        if(opt) opt.selected=true;
      }
    }
    if (/^\d{1,3}$/.test(params.get('units'))) units.value = params.get('units');
    if (intent.value === 'lesson') {
      day.value = params.get('day') || '';
      hour.value = params.get('hour') || '';
    }
    const requestedProgramme = support || shared ? '' : params.get('programme') || '';
    if (intent.value === 'lesson' && !params.has('service') && english && service.selectedIndex===0) {
      const area = {
        'ielts-preparation': '[data-programme="ielts"]',
        'academic-english': '[value="academic-writing"]',
        'professional-english': '[value="interview-preparation"]',
        'english-conversation': '[value="advanced-communication"]',
      };
      if (Object.hasOwn(area, requestedProgramme)) {
        const match = service.querySelector(area[requestedProgramme]);
        if (match) match.selected = true;
      }
    }
    const requestedTeacher = params.get('teacher') || '';
    const requestedTeacherId = params.get('teacher-id') || '';
    const requestedLessonStart = params.get('lesson-start') || '';
    const testCheckout =
      params.get('checkout') === 'test' &&
      requestedTeacher === 'ashlyn' &&
      !!requestedTeacherId &&
      !!requestedLessonStart;
    let zone = Intl.DateTimeFormat().resolvedOptions().timeZone;
    const preferred = params.get('zone');
    if (preferred && (preferred === 'UTC' || Intl.supportedValuesOf?.('timeZone').includes(preferred))) zone = preferred;
    const brTime = new Intl.DateTimeFormat('en-GB', {
      timeZone: 'America/Sao_Paulo',
      hour: '2-digit',
      minute: '2-digit',
      hourCycle: 'h23',
    });
    let proof = '',
      widget,
      request,
      signature = '',
      busy = false;
    const dateParts = new Intl.DateTimeFormat('sv-SE', {
      timeZone: 'America/Sao_Paulo',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    });
    const unitLabel = units.parentElement.firstChild;
    let rate;
    hourlyRate()
      .then((value) => {
        rate = value;
        update();
      })
      .catch(() => {
        rate = null;
        update();
      });
    const estimate = by('estimate');
    function timing() {
      day.min = dateParts.format(new Date());
      hour.max = new Date(day.value + 'T12:00Z').getUTCDay() === 3 ? '12:00' : '17:00';
      day.setCustomValidity('');
      by('local-time').textContent = '';
      if (day.disabled || !day.value || !hour.value) return;
      const chosen = new Date(day.value + 'T' + hour.value + ':00-03:00');
      const weekday = new Date(day.value + 'T12:00Z').getUTCDay();
      if (
        !Number.isFinite(+chosen) ||
        chosen <= new Date() ||
        weekday === 0 ||
        weekday === 6 ||
        brTime.format(chosen) !== hour.value
      ) {
        day.setCustomValidity(
          text('Choose a future weekday in Brasília.', 'Escolha um dia útil futuro em Brasília.'),
        );
        return;
      }
      by('local-time').textContent =
        text('Your local time', 'Seu horário local') +
        ' · ' +
        new Intl.DateTimeFormat(locale, { dateStyle: 'medium', timeStyle: 'short', timeZone: zone }).format(
          chosen,
        ) +
        ' · ' +
        zone;
    }
    function update() {
      const schedule = intent.value === 'lesson';
      if (testCheckoutNote) testCheckoutNote.hidden = !(testCheckout && schedule);
      by('preferences').hidden = by('preferences').disabled = !schedule;
      day.disabled = hour.disabled = !schedule;
      day.required = schedule && (intent.value === 'lesson' || !!hour.value);
      hour.required = schedule && (intent.value === 'lesson' || !!day.value);
      const quote = intent.value === 'quote';
      units.parentElement.hidden = units.disabled = !quote;
      units.required = false;
      const intensive = !english && service.value === 'study';
      unitLabel.textContent = intensive
        ? text('Number of weeks', 'Número de semanas')
        : text('Teaching hours', 'Horas de aula');
      units.min = intensive ? '12' : '1';
      units.max = intensive ? '50' : '750';
      estimate.textContent = '';
      if (quote && ['groups','workshop','customised','instalments'].includes(focus)) {
        estimate.textContent=text('The school will check the size, schedule and fee before quoting.','A escola vai conferir o tamanho da turma, os horários e o valor antes do orçamento.');
      } else if (quote && intensive)
        estimate.textContent = text(
          'We’ll confirm the intensive timetable and the full fee with you.',
          'Vamos confirmar a carga horária do intensivo e o valor total com você.',
        );
      else if (quote && units.value && units.validity.valid) {
        const amount = rate * units.valueAsNumber;
        if (rate === null)
          estimate.textContent = text(
            'Please contact us for the current rate.',
            'Consulte a tarifa atual com a escola.',
          );
        else if (amount > 0)
          estimate.textContent =
            text('Estimated tuition · ', 'Estimativa das aulas · ') + 'US$' + amount.toLocaleString(locale);
      }
      accurate.parentElement.hidden = accurate.disabled = intent.value !== 'application';
      accurate.required = !accurate.disabled;
      newsLabel.hidden = news.disabled = !!support || intent.value === 'lesson';
      full.setCustomValidity(
        full.value && full.value.trim().length < 2 ? text('Enter your name.', 'Informe seu nome.') : '',
      );
      goal.setCustomValidity(
        goal.value && goal.value.trim().length < 3 ? text('Please add details.', 'Acrescente detalhes.') : '',
      );
      timing();
      refreshFeedback();
      renderStage();
    }
    function visibleStages() {
      return stages.filter((stage) => stage !== by('preferences') || intent.value === 'lesson');
    }
    function renderStage() {
      const visible = visibleStages();
      activeStage = Math.min(activeStage, visible.length - 1);
      progressList.replaceChildren();
      visible.forEach((stage) => {
        const index = stages.indexOf(stage);
        const item = document.createElement('li');
        item.textContent = stageNames[index];
        if (index === stages.indexOf(visible[activeStage])) item.setAttribute('aria-current', 'step');
        else if (visible.indexOf(stage) < activeStage) item.className = 'is-complete';
        progressList.append(item);
      });
      stages.forEach((stage) => { stage.hidden = visible[activeStage] !== stage; });
      const current = visible[activeStage];
      stageStatus.textContent = text('Step ', 'Etapa ') + (activeStage + 1) + text(' of ', ' de ') + visible.length + ' · ' + stageNames[stages.indexOf(current)];
      back.hidden = activeStage === 0;
      next.hidden = activeStage === visible.length - 1;
      by('verification').hidden = activeStage !== visible.length - 1;
      form.querySelector('[type="submit"]').hidden = activeStage !== visible.length - 1;
    }
    function advance(direction) {
      const visible = visibleStages();
      if (direction > 0) {
        update();
        const current = visible[activeStage];
        const invalid = [...current.querySelectorAll('input, select, textarea')].find((control) => !control.disabled && !control.checkValidity());
        if (invalid) {
          touched.add(invalid);
          fieldFeedback(invalid);
          invalid.reportValidity();
          return;
        }
      }
      activeStage = Math.max(0, Math.min(visible.length - 1, activeStage + direction));
      renderStage();
      const first = visibleStages()[activeStage].querySelector('input:not([type="hidden"]), select, textarea, button');
      if (first) first.focus({ preventScroll: true });
      visibleStages()[activeStage].scrollIntoView({ block: 'nearest', behavior: 'smooth' });
    }
    back.addEventListener('click', () => advance(-1));
    next.addEventListener('click', () => advance(1));
    let weekly = service.value === 'study';
    service.addEventListener('change', () => {
      if (weekly !== (service.value === 'study')) units.value = '';
      weekly = service.value === 'study';
    });
    form.addEventListener('focusin', (event) => {
      if (event.target.matches('input, select, textarea')) fieldFeedback(event.target);
    });
    form.addEventListener('focusout', (event) => {
      if (event.target.matches('input, select, textarea')) {
        touched.add(event.target);
        fieldFeedback(event.target);
      }
    });
    form.addEventListener('input', (event) => {
      if (event.target.matches('input, select, textarea')) {
        if (touched.has(event.target)) fieldFeedback(event.target);
      }
      update();
    });
    form.addEventListener('change', (event) => {
      if (event.target.matches('input, select, textarea')) {
        touched.add(event.target);
        fieldFeedback(event.target);
      }
      update();
    });
    update();
    const selected = (s) => s.selectedOptions[0].textContent;
    const school = () => english
      ? text('English School', 'Escola de inglês')
      : text('Portuguese School', 'Escola de português');

    const failure = text(
      'No receipt. Your details are still here. Retry verification or contact us by email.',
      'Sem confirmação. Seus dados continuam aqui. Tente verificar novamente ou fale conosco por e-mail.',
    );
    const lessonFailure = text(
      'Checkout did not open, so no lesson or payment was confirmed. Retry with the same request or contact the school.',
      'O pagamento não abriu, então nenhuma aula nem pagamento foi confirmado. Tente de novo com a mesma solicitação ou fale com a escola.',
    );
    const retry = by('retry-verification');
    const cannotVerify = text(
      'Verification is unavailable. Retry or email ' + config.email + '. Your details are still here.',
      'A verificação está indisponível. Tente de novo ou escreva para ' +
        config.email +
        '. Seus dados continuam aqui.',
    );
    function verified(value) {
      retry.hidden = !!value || busy;
      proof = value;
      send.disabled = busy || !proof;
      if (!busy && value && result.dataset.status !== 'error') result.textContent = '';
    }
    function resetProof() {
      verified('');
      if (widget !== undefined) window.turnstile.reset(widget);
    }
    function unavailable() {
      if (busy) return;
      verified('');
      if (!review.hidden) edit.click();
      result.dataset.status = 'warning';
      result.textContent = cannotVerify;
    }
    function loadVerification() {
      const script = document.createElement('script');
      script.src = 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit';
      script.onload = () => {
        try {
          widget = window.turnstile.render('#verification', {
            sitekey,
            action: 'student_intake',
            theme: 'dark',
            size: by('verification').clientWidth < 300 ? 'compact' : 'flexible',
            language: locale,
            callback: verified,
            'expired-callback': () => {
              verified('');
              if (!busy && !review.hidden) edit.click();
              result.textContent = text(
                'Please verify again before sending.',
                'Faça a verificação novamente antes de enviar.',
              );
            },
            'error-callback': unavailable,
            'timeout-callback': unavailable,
          });
        } catch {
          unavailable();
        }
      };
      script.onerror = () => {
        script.remove();
        unavailable();
      };
      document.head.append(script);
    }
    retry.onclick = () => {
      if (busy) return;
      result.textContent = text('Verifying…', 'Verificando…');
      retry.hidden = true;
      if (widget !== undefined && window.turnstile) window.turnstile.reset(widget);
      else loadVerification();
    };
    form.addEventListener('submit', (event) => {
      event.preventDefault();
      update();
      if (busy) return;
      [...form.querySelectorAll('input, select, textarea')].filter((field) => !field.disabled).forEach((field) => touched.add(field));
      refreshFeedback();
      if (!form.reportValidity()) return;
      if (!proof) {
        unavailable();
        retry.focus();
        return;
      }
      const windowText =
        day.disabled || !day.value ? '' : day.value + ' ' + hour.value + ' America/Sao_Paulo';
      const detail =
        units.disabled || !units.value
          ? !day.disabled
            ? alternative.value.trim()
            : ''
          : units.value +
            (service.value === 'study'
              ? text(' weeks', ' semanas')
              : text(' teaching hours', ' horas de aula'));
      const docs = fields.documents;
      const data = {
        name: full.value.trim(),
        email: email.value.trim(),
        locale,
        goal: (context ? context + ' · ' : '') +
          (service.value === 'help' &&
          service.selectedIndex > 0 &&
          !goal.value.trim().startsWith(selected(service) + ' —')
            ? selected(service) + ' · '
            : '') + goal.value.trim(),
        service: service.value,
        intent: intent.value,
        school: support ? fields.school.value : english ? 'english' : 'portuguese',
        programme: /^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(requestedProgramme) ? requestedProgramme : '',
        teacher: requestedTeacher === 'ashlyn' ? 'Ashlyn' : '',
        teacherId: requestedTeacherId,
        lessonStart: requestedLessonStart,
        timezone: zone,
        privacy: privacy.checked,
        marketing: !news.disabled && news.checked,
        accurate: accurate.required && accurate.checked,
        window: windowText,
        detail: [detail,groupRequest && fields.participants.value ?
          text('Participants · ','Participantes · ')+fields.participants.value : ''].filter(Boolean).join(' · '),
        documents: docs?.disabled ? undefined : docs?.value,
      };
      if (data.goal.length > 500) {
        result.textContent = text(
          'Please shorten your message by a few words.',
          'Reduza um pouco a sua mensagem.',
        );
        return;
      }
      const snapshot = JSON.stringify(data);
      if (snapshot !== signature) {
        signature = snapshot;
        request = { ...data, id: crypto.randomUUID() };
      }
      review.querySelector('.draft').textContent = [
        'ASH-TRA ' + (support ? selected(fields.school) : school()),
        selected(intent) + ' · ' + selected(service),
        data.programme ? data.programme + (data.teacher ? ' · ' + data.teacher : '') : '',
        data.name,
        data.email,
        docs && !docs.disabled ? text('School records', 'Documentos escolares') + ' · ' + selected(docs) : '',
        windowText,
        data.detail,
        data.goal,
        privacy.parentElement.querySelector('span').firstChild.textContent,
        data.accurate ? accurate.parentElement.textContent : '',
        data.marketing ? newsText.textContent : '',
      ]
        .filter(Boolean)
        .join('\n');
      result.textContent = '';
      send.textContent = text('Send my request', 'Enviar solicitação');
      send.disabled = !proof;
      form.hidden = true;
      review.hidden = false;
      review.querySelector('h3').focus();
    });
    edit.onclick = () => {
      if (busy) return;
      review.hidden = true;
      form.hidden = false;
      result.textContent = '';
      delete result.dataset.status;
      intent.focus();
    };
    send.onclick = async () => {
      if (busy || !request) return;
      if (!proof) return;
      busy = send.disabled = edit.disabled = true;
      review.setAttribute('aria-busy', 'true');
      delete result.dataset.status;
      result.textContent = text('Submitting…', 'Enviando…');
      try {
        const code = await submitToSchool(request.school, request, proof);
        if (code === 'checkout') return;
        if (code !== 202) throw Error();
        queueAcceptedLead(request.intent);
        review.hidden = true;
        result.dataset.status = 'success';
        result.tabIndex = -1;
        result.focus();
        const receipt = document.createElement('span');
        receipt.className = 'intake-receipt';
        const seal = document.createElement('span');
        seal.className = 'intake-receipt__seal';
        seal.setAttribute('aria-hidden', 'true');
        seal.innerHTML = '<svg viewBox="0 0 48 48" focusable="false"><circle cx="24" cy="24" r="20"/><path d="m14 24 7 7 14-15"/></svg>';
        const copy = document.createElement('span');
        copy.className = 'intake-receipt__copy';
        const title = document.createElement('strong');
        title.textContent = text('Thank you, ', 'Obrigada, ') + request.name.split(/\s+/)[0] + text(' — your request is with us.', ' — sua solicitação chegou.');
        const next = document.createElement('span');
        next.textContent = text(
          'Our team will review your details and reply to the email address you provided. This confirms receipt for review; it does not confirm a booking or admission.',
          'Nossa equipe vai analisar seus dados e responder pelo e-mail informado. Esta confirmação registra o recebimento para análise; não confirma agendamento nem admissão.',
        );
        const reference = document.createElement('small');
        reference.textContent = text('Reference · ', 'Protocolo · ') + request.id;
        copy.append(title, next, reference);
        receipt.append(seal, copy);
        result.replaceChildren(receipt);
        form.reset();
        request = null;
      } catch {
        busy = edit.disabled = false;
        edit.click();
        resetProof();
        result.dataset.status = 'error';
        result.textContent = request?.intent === 'lesson' && request?.teacherId && request?.lessonStart
          ? lessonFailure
          : failure;
        const emailLink = document.createElement('a');
        emailLink.textContent = text('Email the school', 'Escrever para a escola');
        emailLink.href = 'mailto:' + config.email + '?subject=' + encodeURIComponent(school());
        result.append(' ', emailLink);
      } finally {
        review.removeAttribute('aria-busy');
      }
    };
    desk.hidden = false;
    loadVerification();
  })();

  // Resolve the programme carried over from booking after the form is ready.
  (() => {
    const form = document.querySelector('#study-request');
    if (form && !form.closest('[data-support]')) {
      const params = new URLSearchParams(location.search);
      const service = form.elements.service;
      const programme = params.get('programme');
      const index = [...service.options].findIndex((opt) =>
        programme
          ? (opt.dataset.programme || opt.value) === programme
          : opt.textContent === params.get('focus'),
      );
      if (index >= 0) {
        service.selectedIndex = index;
        if (index && !form.elements.goal.value)
          form.elements.goal.value = service.options[index].textContent + ' — ';
        service.dispatchEvent(new Event('change', { bubbles: true }));
      }
    }
  })();

  /* Campus. Keep authentication, staff work and billing inside this function. */
  function runCampus(account) {
    'use strict';
    const api = config.api;
    const key = 'sb_publishable_O7ivqw2NZAkH_tfFu-cq5g_g9cgFGB9';
    const el = (id) => document.getElementById(id);
    let pt = new URLSearchParams(location.search).get('lang') === 'pt' || location.pathname.startsWith('/pt-br/'),
      token = '',
      caseId = '',
      record,
      roster,
      tab = '',
      timer,
      epoch = 0;
    const t = (a, b) => (pt ? b : a);
    const say = (message) => (el('notice').textContent = message);
    const dt = (value) =>
      new Date(value).toLocaleString(pt ? 'pt-BR' : 'en-IE', {
        dateStyle: 'medium',
        timeStyle: 'short',
        timeZone: 'America/Sao_Paulo',
      });
    const esc = (x) => String(x ?? '').replace(/[&<>"']/g, (c) => '&#' + c.charCodeAt(0) + ';');
    const entry = document.documentElement.dataset.entry;
    const entryText = entry && { title: el('title').textContent, intro: el('intro').textContent };
    const requestedView = entry || new URLSearchParams(location.search).get('view');
    const initialPane = () =>
      ['tasks', 'records', 'schedule', 'help'].includes(requestedView)
        ? requestedView
        : ['profile', 'settings'].includes(requestedView)
          ? 'help'
          : 'schedule';
    function coursePane() {
      const key=new URL(location.href).searchParams.get('pane');
      if (Object.hasOwn(options(),key) && (key!=='case'||record?.staff)) return key;
      const portal=location.pathname.match(/^\/portal\/([a-z-]+)\/?$/)?.[1];
      const destination={courses:'courses',assignments:'tasks',assessments:'assessments',attendance:'attendance',
        documents:'documents',certificates:'certificates',teachers:'help',messages:'help'}[portal];
      if(typeof destination==='string')return destination;
      return record?.staff && !['tasks','records','schedule','help'].includes(requestedView) ? 'case' : initialPane();
    }
    function translate() {
      document.documentElement.lang = pt ? 'pt-BR' : 'en';
      if (el('office-title')) el('office-title').textContent = t('Course office', 'Secretaria');
      el('skip-campus').textContent = t('Skip to content', 'Ir para o conteúdo');
      const copy = {
        label: ['Students and staff', 'Alunos e equipe'],
        title: ['Welcome back', 'Boas-vindas'],
        intro: ['Sign in to see your lessons, book a time or check your progress.', 'Entre para ver suas aulas, agendar um horário ou conferir seu progresso.'],
        pass: ['Password', 'Senha'],
        enter: ['Sign in', 'Entrar'],
        logout: ['Sign out', 'Sair'],
        lost: ['Need help signing in?', 'Precisa de ajuda para entrar?'],
        assist: [
          'Contact the school for an identity check and account recovery. Never email your password.',
          'Fale com a escola para verificar sua identidade e recuperar o acesso. Nunca envie sua senha por e-mail.',
        ],
      };
      for (const [id, pair] of Object.entries(copy)) el(id).textContent = t(...pair);
      const language = el('language');
      language.removeAttribute('lang');
      language.setAttribute('aria-label', t('Switch to Portuguese', 'Mudar para inglês'));
      language.title = language.getAttribute('aria-label');
      language.innerHTML = pt
        ? `<svg viewBox="0 0 24 16" aria-hidden="true" focusable="false"><path fill="#fff" d="M0 0h24v16H0z"/><path fill="#169b62" d="M0 0h8v16H0z"/><path fill="#ff883e" d="M16 0h8v16h-8z"/></svg>`
        : `<svg viewBox="0 0 24 16" aria-hidden="true" focusable="false"><path fill="#009b3a" d="M0 0h24v16H0z"/><path fill="#ffdf00" d="m12 1 10 7-10 7L2 8z"/><circle cx="12" cy="8" r="4.2" fill="#002776"/></svg>`;
      const notices = new Map([
        [
          'register',
          t(
            'Enter your email and choose Register or resend verification.',
            'Digite seu e-mail e selecione Cadastrar ou reenviar verificação.',
          ),
        ],
        [
          'reset',
          t(
            'Enter your email and choose Set or reset password.',
            'Digite seu e-mail e selecione Criar ou redefinir senha.',
          ),
        ],
        [
          'verify',
          t(
            'Open the latest link in the browser you used to request it.',
            'Abra o link mais recente no navegador em que fez a solicitação.',
          ),
        ],
        [
          'subscription',
          t(
            'Use your personal confirmation link.',
            'Use seu link pessoal de confirmação.',
          ),
        ],
        [
          'unsubscribe',
          t(
            'No preference was changed. Contact the school to review any communications.',
            'Nenhuma preferência foi alterada. Consulte a escola sobre as comunicações.',
          ),
        ],
        [
          'records',
          t(
            'Sign in to check your records. This link does not confirm a payment or issue a document.',
            'Entre para conferir os registros. Este link não confirma pagamentos nem emite documentos.',
          ),
        ],
        [
          'tasks',
          t('Sign in to view assignments and feedback.', 'Entre para consultar tarefas e comentários.'),
        ],
        [
          'schedule',
          t(
            'Sign in to check the actual dates in your schedule.',
            'Entre para consultar as datas da sua agenda.',
          ),
        ],
        [
          'help',
          t(
            'Sign in to check replies or ask about the status of a request.',
            'Entre para conferir respostas ou consultar uma solicitação.',
          ),
        ],
        [
          'settings',
          t(
            'Sign in to request account changes through private support.',
            'Entre para solicitar alterações da conta pelo suporte privado.',
          ),
        ],
        [
          'profile',
          t(
            'Sign in to check your name and request a correction.',
            'Entre para conferir seu nome e solicitar uma correção.',
          ),
        ],
      ]);
      const portalTitles = {
        lessons:'Minhas aulas', progress:'Meu progresso', profile:'Meu perfil', settings:'Preferências',
        payments:'Pagamentos', invoices:'Comprovantes', attendance:'Frequência', assignments:'Atividades',
        assessments:'Avaliações', certificates:'Certificados', documents:'Documentos', courses:'Cursos',
        teachers:'Professores', materials:'Materiais das aulas', schedule:'Minha agenda', messages:'Mensagens',
      };
      const route = location.pathname.split('/')[2];
      if (pt && location.pathname.startsWith('/portal/') && Object.hasOwn(portalTitles, route))
        el('title').textContent = portalTitles[route];
      if (notices.has(requestedView)) el('intro').textContent = notices.get(requestedView);
      if (pt && location.pathname.startsWith('/portal/')) {
        const intros = {
          lessons:'Veja sua próxima aula, confira seus créditos e consulte as tarefas ou os comentários mais recentes do docente.',
          schedule:'Confira suas reservas no horário local, compare os horários dos docentes e gerencie suas aulas. Escolher um horário não garante a reserva.',
          payments:'Confira o saldo e o histórico de pagamentos antes de comprar mais aulas. Compare pacotes por docente e preço por aula.',
          invoices:'Abra o histórico de pagamentos para salvar comprovantes e baixar os contratos disponíveis. A escola emite a nota fiscal separadamente.',
          courses:'Consulte seus cursos, próximos encontros e atividades em um só lugar.',
          assignments:'Confira prazos, entregue atividades e consulte suas respostas enviadas.',
          assessments:'Consulte suas entregas e leia os comentários do docente.',
          materials:'Busque uma aula por data, docente ou assunto e abra os arquivos compartilhados.',
          attendance:'Confira sua frequência por curso e os minutos registrados em cada encontro.',
          certificates:'Confira os certificados emitidos ou solicite uma análise de elegibilidade.',
          documents:'Consulte os documentos emitidos ou envie uma solicitação à escola.',
          progress:'Acompanhe aulas concluídas, tarefas, conquistas e comentários.',
          profile:'Atualize objetivos, nível, fuso horário e idioma. Seus docentes usam essas informações para preparar as aulas.',
          settings:'Consulte atualizações das aulas, escolha lembretes por e-mail e gerencie o acesso neste dispositivo.',
          messages:'Fale com a escola, encontre mensagens anteriores e confira quais solicitações aguardam resposta.',
          teachers:'Envie uma pergunta sobre seu docente ou curso e acompanhe a resposta no histórico de suporte.',
        };
        if (Object.hasOwn(intros,route)) el('intro').textContent = intros[route];
      }
      const checkout = new URLSearchParams(location.search);
      if (!entry && checkout.has('order') && ['returned','cancelled'].includes(checkout.get('pack'))) {
        el('intro').textContent = checkout.get('pack') === 'returned'
          ? t('Sign in with the same account to check your payment and lesson credits. Please check before paying again.',
              'Entre com a mesma conta para conferir o pagamento e os créditos de aula antes de pagar novamente.')
          : t('You left checkout. Sign in with the same account to check your order or resume payment.',
              'Você saiu do pagamento. Entre com a mesma conta para conferir o pedido ou retomar o pagamento.');
      }
      if (entryText && !pt) {
        el('title').textContent = entryText.title;
        el('intro').textContent = entryText.intro;
      }
      const guidance = {
        '/checkout/': ['Check prices and credits','Confira valores e créditos','Sign in to review your balance and available offers. Only a verified payment adds credits.','Entre para consultar seu saldo e as ofertas disponíveis. Só um pagamento verificado gera créditos.'],
        '/payment/success/': ['Check your payment','Confira o pagamento','Sign in with your purchase email to check the payment status and credits before paying again.','Use o e-mail da compra para conferir a situação do pagamento e os créditos antes de pagar novamente.'],
        '/payment/failed/': ['Check an interrupted payment','Confira um pagamento interrompido','Check your order in Campus before trying again. This page cannot tell you whether a charge went through.','Confira o pedido no Campus antes de tentar de novo. Esta página não confirma se houve cobrança.'],
        '/booking/confirmation/': ['Check your booking','Confira seu agendamento','Sign in to view confirmed lessons, local times and classroom links. Selecting a time alone does not reserve it.','Entre para ver aulas confirmadas, horários locais e links da sala. A escolha do horário por si só não reserva a aula.'],
        '/enrolment/confirmation/': ['Check your enrolment','Consulte sua matrícula','Sign in to see your course records and first confirmed lesson.','Entre para consultar os dados do curso e a primeira aula confirmada.'],
        '/application/confirmation/': ['Check your application','Consulte sua inscrição','Check your acknowledgement email. If you have a Campus account, sign in to ask about your application privately.','Confira o e-mail de recebimento. Se tiver uma conta no Campus, entre para consultar sua inscrição em particular.'],
        '/submission/confirmation/': ['Check a request','Consulte uma solicitação','Check your receipt before resubmitting. Use the reference number when contacting support.','Confira o protocolo antes de reenviar. Informe o número ao falar com o suporte.'],
        '/newsletter/confirmation/': ['Confirm email updates','Confirme o recebimento de novidades','Use your personal confirmation link to confirm your choice. Opening this page alone changes nothing.','Use o link de confirmação enviado a você. Abrir esta página não altera sua preferência.'],
        '/newsletter/unsubscribe/': ['Stop school news','Cancele o recebimento de novidades','Use the unsubscribe link in your email or contact the school from the receiving address. Lesson reminders are separate.','Use o link de cancelamento no e-mail ou escreva à escola pelo endereço cadastrado. Os lembretes de aula são separados.'],
      };
      const guide = guidance[location.pathname];
      if (guide) {
        el('title').textContent = t(guide[0], guide[1]);
        el('intro').textContent = t(guide[2], guide[3]);
        document.title = el('title').textContent + ' · ASH-TRA';
      }
      if (['subscription','unsubscribe'].includes(entry)) {
        el('login').hidden = true;
        el('lost').parentElement.hidden = true;
        let contact = el('news-contact');
        if (!contact) {
          contact = document.createElement('a');
          contact.id = 'news-contact';
          el('intro').after(contact);
        }
        contact.href = pt ? '/pt-br/contact/?intent=support' : '/contact/?intent=support';
        contact.textContent = t('Contact the school','Falar com a escola');
      }
      const home = document.querySelector('header .at-logo, header .campus-home');
      if (home) home.href = pt ? '/pt-br/' : '/';
      document.dispatchEvent(new Event('campus-language'));
    }
    function releaseOffice() {
      // Keep the current course record and its event handlers across desk reloads.
      const office = el('course-office');
      if (office && el('school-workspace')?.contains(office)) el('desk').append(office);
    }
    function clear() {
      el('school-workspace')?.stopNavigation?.();
      releaseOffice();
      epoch++;
      clearTimeout(timer);
      token = caseId = tab = '';
      record = roster = null;
      for (const id of ['people', 'tabs', 'view', 'school-workspace']) el(id)?.replaceChildren();
      el('desk').hidden = el('logout').hidden = true;
      if (el('school-workspace')) delete el('school-workspace').dataset.section;
      el('session-warning')?.remove();

      el('gate').firstElementChild.append(el('notice'));
      const mast = el('campus-identity');
      if (mast) mast.remove();
      el('gate').hidden = false;
      document.body.className = '';
      el('login').reset();
      el('email').dispatchEvent(new Event('input'));
      say('');
    }
    async function post(path, body, bearer = token) {
      const active = epoch;
      const res = await fetch(api + path, {
        method: 'POST',
        credentials: 'omit',
        cache: 'no-store',
        redirect: 'error',
        signal: AbortSignal.timeout(18000),
        headers: {
          apikey: key,
          'Content-Type': 'application/json',
          ...(bearer ? { Authorization: 'Bearer ' + bearer } : {}),
        },
        body: JSON.stringify(body),
      });
      if (active !== epoch) throw Error('expired');
      if (!res.ok) {
        if ((res.status === 401 || (res.status === 403 && !path.endsWith('/ashtra_lesson_room'))) && token) clear();
        throw Object.assign(Error('failed'), { status: res.status });
      }
      const result = res.status === 204 ? null : await res.json();
      if (active !== epoch) throw Error('expired');
      return result;
    }
    const rpc = (action, lead, input = {}, request = null) =>
      post('/rest/v1/rpc/ashtra_campus', {
        p_action: action,
        p_lead: lead,
        p_input: input,
        p_request: request,
      });
    function failure() {
      say(
        token
          ? t(
              'Could not save or load this record. Check the details and refresh before retrying.',
              'Não foi possível salvar ou carregar. Confira os dados e atualize antes de tentar novamente.',
            )
          : t(
              'Check your login or ask the school to confirm access.',
              'Confira seus dados ou peça à escola que verifique seu acesso.',
            ),
      );
    }
    async function openCase(id) {
      caseId = id;
      record = null;
      el('campus-identity')?.remove();
      el('tabs').replaceChildren();
      el('view').replaceChildren();
      if (!id) {
        say('');
        return;
      }
      const data = await rpc('read', id);
      if (id !== caseId) return;
      record = data;
      tab = coursePane();
      say('');
      render();
    }
    function people() {
      const select = document.createElement('select'),
        label = document.createElement('label');
      label.textContent =
        roster.role === 'staff' ? t('Assigned cases', 'Casos atribuídos') : t('Student', 'Aluno');
      for (const item of roster.people) select.add(new Option(item.name, item.id));
      select.value = caseId;
      select.disabled = roster.people.length < 2;
      select.onchange = () => openCase(select.value).catch(failure);
      label.append(select);
      el('people').replaceChildren(label);
      el('people').hidden = roster.people.length < 2;
      if (el('course-office')) el('course-office').hidden = !roster.people.length;
    }
    async function refresh() {
      const id = caseId;
      roster = await rpc('list', null);
      caseId = roster.people.find((x) => x.id === id)?.id || roster.people[0]?.id || '';
      people();
      await openCase(caseId);
    }
    async function materialFile(name, file) {
      if (!token || !/^[0-9a-f-]{36}\.(pdf|jpg|png|txt)$/.test(name)) throw Error('Invalid file');
      const active = epoch;
      const route = '/storage/v1/object/' + (file ? '' : 'authenticated/') + 'school-materials/' + name;
      const res = await fetch(api + route, {
        headers: {apikey:key, Authorization: 'Bearer ' + token, ...(file ? {'Content-Type':file.type} : {})},
        method: file ? 'POST' : 'GET', body: file, cache:'no-store', redirect:'error', credentials:'omit',
        signal: AbortSignal.timeout(45000),
      });
      if (!res.ok || active !== epoch) throw Error('Unavailable');
      if (file) return;
      const data = await res.blob();
      if (active !== epoch) throw Error('Expired');
      return new Blob([data], {type:'application/octet-stream'});
    }
    function loadSchoolDesk() {
      const active = epoch, language = pt;
      const host = el('school-workspace');
      if (!host || !token) return;
      el('school-workspace')?.stopNavigation?.();
      releaseOffice();
      const previous = host.dataset.section;
      const loading = document.createElement('p');
      loading.setAttribute('role', 'status');
      loading.textContent = t('Loading your workspace…', 'Carregando seu espaço…');
      host.replaceChildren(loading);
      import('/assets/js/school-desk.mjs').then(({ attachDesk }) => {
        if (active === epoch && language === pt) return attachDesk(host, post, pt, false, materialFile, previous, account);
      }).catch(() => {
        if (active !== epoch || language !== pt) return;
        el('school-workspace')?.stopNavigation?.();
        releaseOffice();
        loading.textContent = t('Your lessons could not be loaded. ', 'Não foi possível carregar suas aulas. ');
        const retry = document.createElement('button');
        retry.textContent = t('Try again', 'Tentar novamente');
        retry.onclick = loadSchoolDesk;
        loading.append(retry);
        host.replaceChildren(loading);
      });
    }
    // Refresh only for an active lesson. Remembered and in-memory sessions
    // must not compete to rotate the same single-use refresh token.
    function keepSession(session, remembered) {
      token = session.access_token;
      const active = epoch;
      timer = setTimeout(async () => {
        if (active !== epoch) return;
        if ((remembered || session.refresh_token) && document.querySelector('dialog.sd-room[data-active][open]')) {
          try {
            const next = remembered
              ? await account.renewRememberedLesson(token)
              : await post('/auth/v1/token?grant_type=refresh_token', { refresh_token: session.refresh_token }, '');
            if (active === epoch && next.access_token) return keepSession(next, remembered);
          } catch { /* close the desk on expiry */ }
        }
        if (active === epoch) { clear(); say(t('Your session expired. Sign in to continue.','Sua sessão expirou. Entre para continuar.')); el('email').focus(); }
      }, Math.max(1, Math.min(1800, (session.expires_in || 1800) - 60)) * 1000);
    }
    // Remove the private one-use claim from history before doing any work.
    let claim = new URLSearchParams(location.hash.slice(1)).get('claim');
    if (claim) history.replaceState(null, '', location.pathname + location.search);
    if (claim && !/^[0-9a-f-]{36}$/i.test(claim)) claim = '';
    let registration;
    if (claim) {
      const label = document.createElement('label'), text = document.createElement('span');
      registration = document.createElement('input');
      registration.type = 'checkbox';
      text.textContent = t('Create a new account with my booking email. Use at least 12 characters for the password.',
        'Criar uma conta com o e-mail da reserva. Use pelo menos 12 caracteres na senha.');
      registration.onchange = () => {
        el('password').autocomplete = registration.checked ? 'new-password' : 'current-password';
        el('password').minLength = registration.checked ? 12 : 0;
        el('enter').textContent = registration.checked ? t('Create account', 'Criar conta') : t('Sign in', 'Entrar');
      };
      label.append(registration, text);
      el('enter').before(label);
    }
    el('login').onsubmit = e => {
      e.preventDefault();
      signIn();
    };
    async function signIn(restored) {
      el('enter').disabled = true;
      say(t('Signing in…', 'Entrando…'));
      try {
        if (claim && registration?.checked) {
          await post('/functions/v1/campus-access', {
            action:'activate',claim,email:el('email').value.trim(),password:el('password').value,
          }, '');
          registration.checked = false;
          registration.onchange();
        }
        const session = restored || await post('/auth/v1/token?grant_type=password', {
          email: el('email').value.trim(),
          password: el('password').value,
        });
        if (!session?.access_token) throw Error('missing session');
        const active = epoch;
        token = session.access_token;
        if (claim) {
          await post('/rest/v1/rpc/ashtra_school_desk', {p_action:'claim', p_input:{id:claim}});
          claim = '';
          registration?.parentElement.remove();
        }
        try {
          await refresh();
        } catch (error) {
          // Campus membership and administration are independent. Only offer the
          // separate desk after the server confirms the administrator role.
          if (claim || ![400,403].includes(error.status)) throw error;
          const admin = await post('/rest/v1/rpc/ashtra_school_is_admin', {}, session.access_token);
          if (admin !== true) throw error;
          clear();
          await account.forget();
          await post('/auth/v1/logout?scope=local', {}, session.access_token).catch(() => {});
          say(t('Your sign-in worked. Use your administrator account here:',
            'Seu login funcionou. Use sua conta de administração aqui:'));
          const link = document.createElement('a');
          link.href = pt ? '/pt-br/school-admin/' : '/school-admin/';
          link.textContent = t('School Administration', 'Administração da escola');
          el('notice').append(' ', link);
          return;
        }
        const remembered = Boolean(restored || await account.persist(session));
        if (active !== epoch) return;
        keepSession(remembered ? {access_token:token, expires_in:session.expires_in} : session, remembered);
        el('login').reset();
        el('desk').before(el('notice'));
        loadSchoolDesk();
        el('gate').hidden = true;
        el('logout').hidden = el('desk').hidden = false;
      } catch {
        clear();
        if (claim) {
          registration?.onchange();
          say(t('Use your booking email and latest link. If you have an account, leave the box unchecked and sign in.',
            'Use o e-mail da reserva e o link mais recente. Se já tem conta, entre sem marcar a opção.'));
        } else { failure(); el('email').focus(); }
      } finally {
        el('enter').disabled = false;
      }
    }
    el('logout').onclick = () => {
      if (history.state?.campusReturn) {
        const {campusReturn, ...rest} = history.state;
        history.replaceState(rest, '', location.href);
      }
      account.forget();
      const saved = token;
      clear();
      post('/auth/v1/logout?scope=local', {}, saved).catch(() => {});
    };
    window.addEventListener('pagehide', clear);
    el('language').onclick = () => {
      pt = !pt;
      const url = new URL(location.href);
      if (/^\/(?:pt-br\/)?(?:learner|teacher)(?:\/|$)/.test(url.pathname)) {
        if (pt && !url.pathname.startsWith('/pt-br/')) url.pathname='/pt-br'+url.pathname;
        else if (!pt && url.pathname.startsWith('/pt-br/')) url.pathname=url.pathname.slice(6);
        url.searchParams.delete('lang');
      } else if (pt) url.searchParams.set('lang', 'pt');
      else url.searchParams.delete('lang');
      history.replaceState(history.state, '', url);
      translate();
      loadSchoolDesk();
      if (record) {
        people();
        render();
      }
    };
    const field = (key, label, type = 'text', attrs = '') =>
      '<label>' +
      label +
      (type === 'textarea'
        ? '<textarea maxlength="3000" name="' + key + '" required></textarea>'
        : '<input required name="' + key + '" type="' + type + '" ' + attrs + '>') +
      '</label>';
    const choice = (key, label, pairs) =>
      '<label>' +
      label +
      '<select name="' +
      key +
      '">' +
      pairs.map(([value, text]) => '<option value="' + value + '">' + text + '</option>').join('') +
      '</select></label>';
    const form = (action, id, content, label) =>
      '<form data-action="' +
      action +
      '" data-id="' +
      esc(id) +
      '">' +
      content +
      '<button type="submit">' +
      label +
      '</button></form>';
    const text = (label) => field('text', label, 'textarea');
    const detail = (name, body) => '<details><summary>' + name + '</summary>' + body + '</details>';
    const title = (str) => '<h2>' + str + '</h2>';
    const status = (s) =>
      esc(
        pt
          ? {
              active: 'Ativo',
              completed: 'Concluído',
              cancelled: 'Cancelado',
              planned: 'Agendado',
              pending: 'Pendente',
              admitted: 'Admitido',
              declined: 'Recusado',
              withdrawn: 'Retirado',
              draft: 'Rascunho',
              lesson: 'Aula',
              consultation: 'Consulta',
              new: 'Novo',
              reviewing: 'Em análise',
              enrolled: 'Matriculado',
              issued: 'Emitido',
            }[s] || s
          : s,
      );
    const options = () => ({
      case: t('Admissions', 'Admissões'),
      schedule: t('Schedule', 'Agenda'),
      courses:t('Courses','Cursos'),
      tasks: t('Coursework', 'Atividades'),
      assessments:t('Assessment and feedback','Avaliações e feedback'),
      attendance:t('Attendance','Frequência'),
      certificates:t('Certificates','Certificados'),
      documents:t('Documents','Documentos'),
      records: t('Records', 'Registros'),
      help: t('Support', 'Suporte'),
    });
    function admissions() {
      const c = record.contact;
      let html =
        '<p>' +
        [c.email, c.topic, c.goal, c.preference].filter(Boolean).map(esc).join('<br>') +
        '</p><p>' +
        status(c.status) +
        '</p>';
      if (c.status === 'new') html += form('review', '', '', t('Start review', 'Iniciar análise'));
      html += detail(
        t('New tuition offer', 'Nova proposta'),
        form(
          'offer',
          '',
          field(
            'units',
            t('English hours or Portuguese weeks', 'Horas de inglês ou semanas de português'),
            'number',
            'min="1" max="100"',
          ) +
            field('expires', t('Expires in Brasília time', 'Validade em Brasília'), 'datetime-local') +
            text(t('Agreed terms', 'Condições acordadas')),
          t('Prepare offer for review', 'Preparar proposta para revisão'),
        ),
      );
      for (const o of record.offers || []) {
        html +=
          '<article><h3>US$ ' +
          esc(o.amount) +
          ' · ' +
          esc(o.hours) +
          ' h</h3><p>' +
          esc(o.terms) +
          '</p><p>' +
          status(o.decision) +
          ' · ' +
          dt(o.expires) +
          '</p>';
        if (new Date(o.expires) > new Date()) {
          if (o.decision === 'pending')
            html += form(
              'decision',
              o.id,
              choice('decision', t('Decision', 'Decisão'), [
                ['', '—'],
                ['admitted', t('Admit', 'Admitir')],
                ['declined', t('Decline', 'Recusar')],
                ['withdrawn', t('Withdraw', 'Retirar')],
              ]),
              t('Record decision', 'Registrar decisão'),
            );
          if (o.decision === 'admitted' && !o.enrolled)
            html += form(
              'enrol',
              o.id,
              field('text', t('Individual course', 'Curso individual')) +
                choice('contract', t('Agreement signed and verified?', 'Contrato assinado e verificado?'), [
                  ['', '—'],
                  ['yes', t('Yes', 'Sim')],
                ]),
              t('Activate enrolment', 'Ativar matrícula'),
            );
        }
        html += '</article>';
      }
      return html;
    }
    function course(c) {
      let h =
        '<article><h3>' +
        esc(c.name) +
        '</h3><p>' +
        status(c.status) +
        ' · ' +
        esc(c.minutes / 60) +
        ' h</p>';
      const staff = record.staff && c.status === 'active';
      if (tab==='courses') {
        const work=c.tasks||[];
        const sessions=c.lessons||[];
        const upcoming=sessions.filter(l=>l.status==='planned' && Date.parse(l.start)>Date.now())
          .sort((a,b)=>Date.parse(a.start)-Date.parse(b.start))[0];
        const submitted=work.filter(x=>x.answer).length;
        h+='<div class="lr-summary"><strong>'+t('Sessions','Encontros')+' · '+sessions.length+'</strong><strong>'+
          t('Work submitted','Atividades entregues')+' · '+submitted+'/'+work.length+'</strong><strong>'+
          t('Feedback','Comentários')+' · '+work.filter(x=>x.feedback).length+'</strong></div>';
        if(upcoming)h+='<p>'+t('Next meeting in Brasília time','Próximo encontro no horário de Brasília')+' · '+dt(upcoming.start)+' · '+esc(upcoming.title)+'</p>';
        if(work.length)h+='<progress aria-label="'+t('Submitted work','Atividades entregues')+'" value="'+submitted+'" max="'+work.length+'"></progress>';
        h+='<div class="lr-links">'+['schedule','tasks','attendance','documents'].map(key=>
          '<button type="button" data-academic="'+key+'">'+options()[key]+'</button>').join('')+'</div>';
      }
      if (tab === 'schedule') {
        if (staff)
          h += detail(
            t('Schedule a lesson', 'Agendar aula'),
            form(
              'plan',
              c.id,
              field('text', t('Lesson', 'Aula')) +
                field('start', t('Start in Brasília time', 'Início em Brasília'), 'datetime-local') +
                field('minutes', t('Minutes', 'Minutos'), 'number', 'min="15" max="180"'),
              t('Schedule', 'Agendar'),
            ),
          );
        for (const l of c.lessons || []) {
          h +=
            '<p>' +
            dt(l.start) +
            ' – ' +
            dt(l.end) +
            ' · ' +
            esc(l.title) +
            ' · ' +
            status(l.status) +
            '</p>';
          if (staff && l.status === 'planned')
            h +=
              new Date(l.end) <= new Date()
                ? form(
                    'attendance',
                    l.id,
                    field('minutes', t('Minutes attended', 'Minutos de presença'), 'number', 'min="0"'),
                    t('Record attendance', 'Registrar presença'),
                  )
                : detail(
                    t('Change plans', 'Alterar planos'),
                    form('cancel', l.id, '', t('Cancel this lesson', 'Cancelar esta aula')),
                  );
        }
      }
      if (tab === 'tasks' || tab==='assessments') {
        const assessments=tab==='assessments';
        const tasks=(c.tasks||[]).filter(x=>!assessments || x.answer || x.feedback)
          .sort((a,b)=>Number(Boolean(a.answer))-Number(Boolean(b.answer)) || String(a.due||'9999').localeCompare(String(b.due||'9999')));
        if(assessments && !tasks.length) h+='<p>'+t('Submitted work and feedback will appear here.','As entregas e os comentários aparecerão aqui.')+'</p>';
        if (!assessments && !c.tasks?.length) h += '<p>' + t('No assignments yet.', 'Nenhuma atividade até agora.') + '</p>';
        if (staff && !assessments)
          h += detail(
            t('New assignment', 'Nova atividade'),
            form(
              'assign',
              c.id,
              text(t('Task', 'Instruções')) + field('due', t('Due date', 'Prazo'), 'date'),
              t('Assign', 'Atribuir'),
            ),
          );
        for (const x of tasks) {
          const state=x.feedback?t('Reviewed','Avaliada'):x.answer?t('Awaiting review','Aguardando avaliação'):t('To submit','Para entregar');
          const due=/^\d{4}-\d{2}-\d{2}$/.test(x.due||'')?
            new Date(x.due+'T12:00Z').toLocaleDateString(pt?'pt-BR':'en-GB',{dateStyle:'medium',timeZone:'UTC'}):'';
          h+='<section class="lr-work"><h4>'+state+(due?' · '+t('Due','Prazo')+' '+esc(due):'')+'</h4><p>'+esc(x.prompt)+'</p>';
          if(x.answer)h+='<details'+(assessments?' open':'')+'><summary>'+t('Submitted work','Resposta enviada')+'</summary><p>'+esc(x.answer)+'</p></details>';
          if (!assessments && !x.answer && !record.staff && c.status === 'active')
            h += form(
              'submit',
              x.id,
              text(t('Your work', 'Sua resposta')),
              t('Submit once', 'Entregar resposta final'),
            );
          if (x.answer && !x.feedback && staff)
            h += form(
              'feedback',
              x.id,
              text(t('Teacher feedback', 'Comentários')),
              t('Share feedback', 'Compartilhar'),
            );
          if (x.feedback)
            h += '<p class="lr-feedback"><strong>' + t('Feedback', 'Comentários') + '</strong> · ' + esc(x.feedback) + '</p>';
          h+='</section>';
        }
      }
      if (tab === 'records' || tab==='attendance') {
        const attended = (c.lessons || []).filter((x) => x.attended != null);
        const duration = attended.reduce((n, l) => n + (Date.parse(l.end) - Date.parse(l.start)) / 60000, 0);
        const total = attended.reduce((n, l) => n + Number(l.attended), 0);
        if (duration > 0)
          h +=
            '<p>' +
            t('Attendance across recorded sessions', 'Frequência nas aulas com registro') +
            ' · ' +
            ((100 * total) / duration).toFixed(1) +
            '% (' +
            esc(total) +
            ' / ' +
            esc(duration) +
            ' min)</p>';
        else h += '<p>' + t('No recorded attendance yet.', 'Ainda não há registro de presença.') + '</p>';
        const work = c.tasks || [];
        if (work.length) {
          const submitted = work.filter((x) => x.answer).length;
          h +=
            '<label>' +
            t('Assignments submitted', 'Atividades entregues') +
            ' · ' +
            submitted +
            '/' +
            work.length +
            ' <progress value="' +
            submitted +
            '" max="' +
            work.length +
            '"></progress></label>';
        }

        h +=
          '<p>' +
          t('Minutes attended', 'Minutos de presença') +
          ' · ' +
          esc(total) +
          '</p>';
        for (const l of attended)
          h += '<p>' + dt(l.start) + ' · ' + esc(l.title) + ' · ' + esc(l.attended) + ' min</p>';
      }
      if (['records','documents','certificates'].includes(tab)) {
        const kinds=[
          ['contract', t('Contract', 'Contrato')],
          ['syllabus', t('Syllabus', 'Ementa')],
          ['attendance_statement', t('Attendance statement', 'Declaração de frequência')],
          ['transcript', t('Transcript', 'Histórico')],
          ['certificate', t('Certificate', 'Certificado')],
        ];
        const docs=(c.documents||[]).filter(d=>(tab==='records'||(d.kind==='certificate')===(tab==='certificates')) &&
          (record.staff || d.status==='issued'));
        if (!docs.length && tab!=='records')h+='<p>'+(tab==='certificates'?
          t('No certificate available yet.','Nenhum certificado disponível ainda.'):t('No documents available yet.','Nenhum documento disponível ainda.'))+'</p>';
        if (staff)
          h += detail(
            t('Prepare document', 'Preparar documento'),
            form(
              'document',
              c.id,
              choice('kind',t('Document','Documento'),kinds.filter(([key])=>tab==='records'||(key==='certificate')===(tab==='certificates'))),
              t('Create draft record', 'Criar registro de rascunho'),
            ),
          );
        for (const d of docs)
          h +=
            '<p class="lr-document">' + esc(kinds.find(([key])=>key===d.kind)?.[1]||d.kind) + ' · ' + status(d.status) + (d.issued ? ' · ' + dt(d.issued) : '') + '</p>';
      }
      return h + '</article>';
    }
    const billingPath = '/rest/v1/rpc/ashtra_billing';
    const usd = (cents) =>
      new Intl.NumberFormat(pt ? 'pt-BR' : 'en-IE', {
        style: 'currency',
        currency: 'USD',
        currencyDisplay: 'code',
      }).format(cents / 100);
    async function billing(panel, lead) {
      const current = () => panel.isConnected && caseId === lead;
      const labels = {
        pending: t('Pending', 'Pendente'),
        open: t('In progress', 'Em andamento'),
        failed: t('Failed', 'Falhou'),
        expired: t('Expired', 'Expirado'),
        cancelled: t('Cancelled', 'Cancelado'),
        paid: t('Paid', 'Pago'),
        partial_refund: t('Partially refunded', 'Reembolso parcial'),
        refunded: t('Refunded', 'Reembolsado'),
      };
      function draw(data) {
        if (!current()) return;
        if (!data.enabled || !data.courses.length) {
          panel.replaceChildren();
          return;
        }
        let html =
          title(t('Stripe · Test mode', 'Stripe · Modo de teste')) +
          '<p>' +
          t(
            'Simulation only. Use test cards only. No tuition will be paid. Sign in again after checkout to check the result.',
            'Simulação. Use apenas cartões de teste. O pagamento não terá efeito real. Entre de novo após o teste para conferir o resultado.',
          ) +
          '</p>';
        for (const c of data.courses) {
          let balance = c.total,
            busy = false;
          html += '<article><h3>' + esc(c.title) + '</h3>';
          for (const x of c.trials || []) {
            balance -= x.paid - x.refunded;
            html +=
              '<p>' +
              esc(labels[x.status]) +
              ' · ' +
              usd(x.amount) +
              '<br>' +
              t('Paid', 'Pago') +
              ' ' +
              usd(x.paid) +
              ' · ' +
              t('Refunded', 'Reembolsado') +
              ' ' +
              usd(x.refunded) +
              '</p>';
            if (['pending', 'open', 'failed'].includes(x.status)) {
              busy = true;
              if (record.staff && x.status === 'pending')
                html += form('cancel', x.id, '', t('Cancel test instalment', 'Cancelar parcela de teste'));
              if (!record.staff)
                html += form(
                  'checkout',
                  x.id,
                  '',
                  t('Open Stripe test checkout', 'Abrir pagamento de teste no Stripe'),
                );
            }
          }
          html += '<p>' + t('Test balance', 'Saldo de teste') + ' · ' + usd(balance) + '</p>';
          if (record.staff && !busy && balance >= 50)
            html += form(
              'create',
              c.id,
              field(
                'dollars',
                t('Test instalment in USD', 'Parcela de teste em USD'),
                'number',
                'min="0.50" step="0.01" max="' + (balance / 100).toFixed(2) + '"',
              ),
              t('Prepare test instalment', 'Preparar parcela de teste'),
            );
          html += '</article>';
        }
        panel.innerHTML = html;
      }
      panel.onsubmit = async (event) => {
        event.preventDefault();
        event.stopPropagation();
        const f = event.target,
          { action, id } = f.dataset;
        if (!current() || panel.hasAttribute('aria-busy')) return;
        panel.setAttribute('aria-busy', 'true');
        f.querySelector('button').disabled = true;
        try {
          if (action === 'checkout') {
            const result = await post('/functions/v1/ashtra-stripe-test', { lead, trial: id });
            const destination = new URL(result.url);
            if (destination.origin !== 'https://checkout.stripe.com') throw Error('checkout');
            if (current()) location.assign(destination.href);
            return;
          }
          const body = { p_action: action, p_lead: lead, p_id: id };
          if (action === 'create') {
            body.p_cents = Math.round(f.elements.dollars.valueAsNumber * 100);
            if (f.dataset.amount !== String(body.p_cents)) {
              f.dataset.amount = body.p_cents;
              f.dataset.request = crypto.randomUUID();
            }
            body.p_request = f.dataset.request;
          }
          draw(await post(billingPath, body));
          if (current()) say(t('Test record updated.', 'Registro de teste atualizado.'));
        } catch {
          if (current()) failure();
        } finally {
          panel.removeAttribute('aria-busy');
          f.querySelector('button').disabled = false;
        }
      };
      try {
        draw(await post(billingPath, { p_action: 'view', p_lead: lead }));
      } catch {
        if (current()) panel.textContent = t('Billing unavailable.', 'Pagamentos indisponíveis.');
      }
    }
    // Only export times already present in the authenticated schedule. No names,
    // emails, meeting links, enquiry drafts or account identifiers leave Campus.
    function calendarDownload(sessions) {
      const utc = (value) =>
        new Date(value)
          .toISOString()
          .replace(/[-:]/g, '')
          .replace(/\.\d{3}/, '');
      const stamp = utc(Date.now());
      const lines = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//ASH-TRA//Campus//EN'];
      const seen = new Set();
      for (const session of sessions) {
        const start = utc(session.start);
        const end = utc(session.end);
        const uid = start + '-' + end + '@ash-tra.com';
        if (seen.has(uid)) continue;
        seen.add(uid);
        lines.push(
          'BEGIN:VEVENT',
          'UID:' + uid,
          'DTSTAMP:' + stamp,
          'DTSTART:' + start,
          'DTEND:' + end,
          'SUMMARY:ASH-TRA · ' + t('School session', 'Encontro agendado'),
          'CLASS:PRIVATE',
          'END:VEVENT',
        );
      }
      lines.push('END:VCALENDAR', '');
      const file = new Blob([lines.join('\r\n')], { type: 'text/calendar;charset=utf-8' });
      const link = document.createElement('a');
      link.href = URL.createObjectURL(file);
      link.download = 'ash-tra.ics';
      link.click();
      setTimeout(() => URL.revokeObjectURL(link.href), 30000);
    }

    function render() {
      let upcoming = [];
      const current = roster.people.find((x) => x.id === caseId);
      document.body.className = current?.programme?.startsWith('english_')
        ? 'english'
        : /^(?:ashtra_portuguese|portuguese_)/.test(current?.programme || '')
          ? 'portuguese'
          : '';
      let mast = el('campus-identity');
      if (!mast) {
        mast = document.createElement('section');
        mast.id = 'campus-identity';
        el('desk').prepend(mast);
      }
      const school =
        document.body.className === 'english'
          ? t('English School', 'Escola de Inglês')
          : document.body.className === 'portuguese'
            ? t('Portuguese School', 'Escola de Português')
            : 'ASH-TRA';
      const seal = document.body.className || 'parent';
      mast.innerHTML =
        '<div class="campus-identity-mark"><img src="/assets/brand/symbols/' +
        seal +
        '-seal-gold.svg" alt=""></div><div><p class="kicker">' +
        esc(school) +
        '</p><h2>' +
        esc(current?.name || t('Your learning space', 'Seu espaço de aprendizagem')) +
        '</h2></div>';
      const nav = el('tabs');
      nav.replaceChildren();
      const opts = options();
      for (const [k, v] of Object.entries(opts)) {
        if (k === 'case' && !record.staff) continue;
        const button = document.createElement('button');
        button.textContent = v;
        button.setAttribute('aria-pressed', String(k === tab));
        button.dataset.pane=k;
        button.onclick = () => {
          if (tab!==k) {
            const url=new URL(location.href);
            url.searchParams.set('section','office');
            url.searchParams.set('pane',k);
            history.pushState(history.state,'',url);
          }
          tab = k;
          render();
          el('view').focus();
        };
        nav.append(button);
      }
      const reload = document.createElement('button');
      reload.textContent = t('Refresh', 'Atualizar');
      reload.onclick = () => refresh().catch(failure);
      nav.append(reload);
      let h = title(opts[tab]);
      if (tab === 'case') h += admissions();
      else if (tab === 'help') {
        const threads=record.help||[];
        const waiting=threads.filter(item=>!item.reply).length;
        h+='<p class="help-privacy">'+t('Keep passwords, access codes and payment details out of messages.',
          'Não inclua senhas, códigos de acesso ou dados de pagamento nas mensagens.')+'</p>';
        if (!record.staff)
          h += form('support','',text(t('Question for the school','Pergunta para a escola')),t('Send to staff','Enviar à equipe'));
        h+='<h3>'+t('Support history','Histórico de suporte')+'</h3>';
        if(!threads.length)h+='<p>'+t('No messages yet.','Ainda não há mensagens.')+'</p>';
        else h+='<div class="support-filters"><label>'+t('Search messages','Buscar mensagens')+
          '<input id="support-search" type="search" autocomplete="off"></label><label>'+t('Status','Situação')+
          '<select id="support-state"><option value="">'+t('All','Todas')+' · '+threads.length+
          '</option><option value="waiting">'+t('Awaiting reply','Aguardando resposta')+' · '+waiting+
          '</option><option value="answered">'+t('Answered','Respondidas')+' · '+(threads.length-waiting)+
          '</option></select></label></div><p id="support-result" role="status"></p>';
        for (const x of threads) {
          h+='<article class="support-thread" data-status="'+(x.reply?'answered':'waiting')+'"><h4>'+
            t('Question','Pergunta')+'</h4><p>'+esc(x.question)+'</p>'+
            (x.reply ? '<div class="support-answer"><strong>'+t('Reply','Resposta')+'</strong><p>'+esc(x.reply)+'</p></div>'
              :record.staff?form('reply',x.id,text(t('Reply','Resposta')),t('Share reply','Responder')):
                '<span class="sd-tag">'+t('Awaiting reply','Aguardando resposta')+'</span>')+'</article>';
        }
      } else {
        if (tab === 'schedule') {
          h += '<p>' + t('All times in Brasília.', 'Horário de Brasília.') + '</p>';
          upcoming = [
            ...(record.appointments || []),
            ...(record.courses || []).flatMap((c) => (c.lessons || []).filter((l) => l.status === 'planned')),
          ]
            .filter((x) => Date.parse(x.start) > Date.now() && Date.parse(x.end) > Date.parse(x.start))
            .sort((a, b) => Date.parse(a.start) - Date.parse(b.start));
          const next = upcoming[0];
          if (next) {
            const local = new Date(next.start).toLocaleString(pt ? 'pt-BR' : 'en-IE', {
              dateStyle: 'medium',
              timeStyle: 'short',
            });
            h +=
              '<article><h3>' +
              t('Next session', 'Próximo encontro') +
              '</h3><p>' +
              esc(next.title) +
              ' · ' +
              dt(next.start) +
              '</p><p>' +
              t('Your time', 'Seu horário') +
              ' · ' +
              esc(local) +
              ' · ' +
              esc(Intl.DateTimeFormat().resolvedOptions().timeZone) +
              '</p></article>';
            h +=
              '<button type="button" id="calendar-download">' +
              t('Download upcoming sessions (.ics)', 'Baixar próximos encontros (.ics)') +
              '</button><p>' +
              t(
                'This copy won’t update automatically. Check Campus for changes.',
                'Esta cópia não é atualizada automaticamente. Consulte as mudanças no Campus.',
              ) +
              '</p>';
          } else
            h += '<p>' + t('No upcoming session is listed.', 'Não há próximo encontro na agenda.') + '</p>';
          for (const x of record.appointments || [])
            h += '<p>' + dt(x.start) + ' – ' + dt(x.end) + ' · ' + status(x.title) + '</p>';
        }
        if (!record.courses?.length)
          h += '<p>' + t('No active course yet.', 'Ainda não há curso ativo.') + '</p>';
        for (const c of record.courses || []) h += course(c);
        if (tab === 'records')
          h +=
            '<button type="button" id="print">' +
            t('Print / save PDF summary', 'Imprimir / salvar resumo em PDF') +
            '</button><section id="billing"></section>';
      }
      el('view').dataset.academic=tab;
      el('view').innerHTML = h;
      for(const shortcut of el('view').querySelectorAll('[data-academic]')) {
        shortcut.onclick=()=>nav.querySelector('[data-pane="'+shortcut.dataset.academic+'"]')?.click();
      }
      if (tab==='help' && !record.staff) {
        const subject=new URLSearchParams(location.search).get('topic');
        const subjects={
          'request-documents':t('School document request','Solicitação de documento escolar'),
          'proof-of-enrolment':t('Proof of enrolment','Comprovante de matrícula'),
          'academic-support':t('Academic support','Apoio acadêmico'),
          'assessment-review':t('Assessment review','Revisão de avaliação'),
        };
        const message=el('view').querySelector('form[data-action="support"] textarea');
        if(message && !message.value && Object.hasOwn(subjects,subject)) message.value=subjects[subject]+' — ';
      }
      if(tab==='help' && el('support-search')) {
        const search=el('support-search'),state=el('support-state');
        const threads=Array.from(el('view').querySelectorAll('.support-thread'));
        const filter=()=>{
          const query=search.value.trim().toLocaleLowerCase();
          let shown=0;
          for(const article of threads) {
            const matches=Array.from(article.querySelectorAll('p')).some(p=>p.textContent.toLocaleLowerCase().includes(query));
            article.hidden=Boolean((state.value && article.dataset.status!==state.value)||!matches);
            if(!article.hidden)shown++;
          }
          el('support-result').textContent=shown?t('Messages shown · ','Mensagens exibidas · ')+shown:
            t('No matches. Change your search or status.','Nenhum resultado. Altere a busca ou a situação.');
        };
        search.oninput=state.onchange=filter;
        filter();
      }
      el('view').tabIndex = -1;
      if (el('billing')) billing(el('billing'), caseId);
      if (el('calendar-download')) el('calendar-download').onclick = () => calendarDownload(upcoming);
      if (el('print')) el('print').onclick = () => window.print();
      if (['help','tasks','records','schedule','certificates','documents','assessments','attendance'].includes(tab)) {
        const links={
          certificates:[['request-certificate','Request certificate','Solicitar certificado']],
          documents:[['request-documents','Request documents','Solicitar documentos'],['proof-of-enrolment','Proof of enrolment','Comprovante de matrícula']],
          attendance:[['request-documents','Request attendance statement','Solicitar declaração de frequência']],
          assessments:[['academic-feedback','Academic feedback','Feedback acadêmico']],
          help:[['support','Support','Suporte'],['technical-support','Technical support','Suporte técnico'],['academic-support','Academic support','Suporte acadêmico']],
          tasks:[['library','Library','Biblioteca'],['academic-feedback','Academic feedback','Feedback acadêmico']],
          records:[['request-documents','Request documents','Solicitar documentos'],['request-certificate','Request certificate','Solicitar certificado'],['proof-of-enrolment','Proof of enrolment','Comprovante de matrícula'],['proof-of-payment','Proof of payment','Comprovante de pagamento']],
          schedule:[['reschedule','Rescheduling','Remarcação'],['cancel','Cancellation','Cancelamento']],
        };
        const resources=document.createElement('div');
        resources.className='sd-resources';
        for(const [slug,en,br] of links[tab]) {
          const a=document.createElement('a');
          a.href=(pt?'/pt-br/':'/')+'students/'+slug+'/';
          a.textContent=t(en,br);
          a.target='_blank';
          a.rel='noopener';
          resources.append(a);
        }
        el('view').append(resources);
      }
      if (tab === 'tasks') {
        const journal = document.createElement('a');
        journal.className = 'study-journal';
        journal.download = '';
        journal.href = '/assets/brand/print/' + seal + '-' + t('en', 'pt-BR') + '-journal.pdf';
        journal.textContent = t(
          'Download a blank learning journal (PDF)',
          'Baixar diário de aprendizagem em branco (PDF)',
        );
        el('view').append(journal);
      }
    }
    el('view').onsubmit = async (e) => {
      e.preventDefault();
      const f = e.target;
      if (f.dataset.pending) return;
      const id = caseId,
        input = Object.fromEntries(new FormData(f));
      if (f.dataset.id) input.id = f.dataset.id;
      for (const k of ['start', 'expires']) if (input[k]) input[k] += '-03:00';
      const snapshot = JSON.stringify(input);
      if (f.dataset.snapshot !== snapshot) {
        f.dataset.snapshot = snapshot;
        f.dataset.request = crypto.randomUUID();
      }
      f.dataset.pending = '1';
      f.querySelector('button').disabled = true;
      try {
        const updated = await rpc(f.dataset.action, id, input, f.dataset.request);
        if (caseId !== id) return;
        record = updated;
        render();
        say(t('Saved.', 'Salvo.'));
      } catch {
        delete f.dataset.pending;
        f.querySelector('button').disabled = false;
        failure();
      }
    };
    translate();
    el('gate').firstElementChild.append(el('notice'));
    if (['subscription','unsubscribe'].includes(entry)) return;
    account.mount(Boolean(claim));
    if (claim) el('enter').disabled = false;
    else account.resume().then(session => {
      if (session) signIn(session);
      else el('enter').disabled = false;
    });

    function restoreCoursePane(){
      if (!token || !record) return;
      const next = coursePane();
      if (next !== tab) {tab=next; render();}
    }
    window.addEventListener('popstate',restoreCoursePane);
    el('course-office').addEventListener('campus-support',restoreCoursePane);
  }

  /* Brand Studio. Local previews, artwork and downloads only. */
  function brandStudio() {
    const collection = {
      brands: {
        parent: {
          name: {
            en: 'ASH-TRA',
            'pt-BR': 'ASH-TRA',
          },
          night: '#17141C',
          surface: '#292330',
          accent: '#C5A574',
          paper: '#F2EDE4',
          ink: '#292330',
          route: '/',
          grain: '.74',
          theme: {
            en: 'A world of knowledge',
            'pt-BR': 'Um mundo de conhecimento',
          },
          description: {
            en: 'Private online English and Brazilian Portuguese lessons for adults.',
            'pt-BR': 'Aulas particulares de inglês e português brasileiro para adultos, on-line.',
          },
          headline: {
            en: ['Two languages.', 'A wider world.'],
            'pt-BR': ['Dois idiomas.', 'Um mundo maior.'],
          },
          social: {
            square: 'mantiqueira',
            story: 'longroom',
            banner: 'madeira',
          },
        },
        english: {
          name: {
            en: 'ASH-TRA English School',
            'pt-BR': 'ASH-TRA Escola de Inglês',
          },
          night: '#111D19',
          surface: '#1B3027',
          accent: '#BE9266',
          paper: '#EFEEE4',
          ink: '#1B3027',
          route: '/english/',
          grain: '.38 .86',
          theme: {
            en: 'Atlantic heritage',
            'pt-BR': 'Herança atlântica',
          },
          description: {
            en: 'Work with Ashlyn on IELTS, academic writing and interviews in English.',
            'pt-BR': 'Prepare-se com Ashlyn para o IELTS, a escrita acadêmica e as entrevistas em inglês.',
          },
          headline: {
            en: ['An interview', 'in English.'],
            'pt-BR': ['Uma entrevista', 'em inglês.'],
          },
          social: {
            square: 'moher',
            story: 'lake',
            banner: 'longroom',
          },
        },
        portuguese: {
          name: {
            en: 'ASH-TRA Portuguese School',
            'pt-BR': 'ASH-TRA Escola de Português',
          },
          night: '#101D27',
          surface: '#193441',
          accent: '#D4AE68',
          paper: '#F0E8D8',
          ink: '#193441',
          route: '/portuguese/',
          grain: '.64 .24',
          theme: {
            en: 'Brazilian vitality',
            'pt-BR': 'Vitalidade brasileira',
          },
          description: {
            en: 'Brazilian Portuguese for everyday life, study and the Celpe-Bras exam.',
            'pt-BR': 'Português brasileiro para o dia a dia, os estudos e o exame Celpe-Bras.',
          },
          headline: {
            en: ['At home', 'in Brazil.'],
            'pt-BR': ['Em casa', 'no Brasil.'],
          },
          social: {
            square: 'paraty',
            story: 'lencois',
            banner: 'gabinete',
          },
        },
      },
      tagline: {
        en: 'Education. Culture. Discovery.',
        'pt-BR': 'Educação. Cultura. Descoberta.',
      },
      photos: {
        madeira: {
          credit: 'Ximonic (Simo Räsänen)',
          alt: 'Madeira',
          provenance:
            'https://commons.wikimedia.org/wiki/File:Nogueira_valley_view_from_Balcões,_São_Roque_do_Faial,_Santana,_Madeira,_2023_May.jpg',
          rights: 'https://creativecommons.org/licenses/by-sa/4.0/',
          adaptation: 'responsive crops and WebP compression',
          src: '/media/edition/madeira.webp',
        },
        moher: {
          credit: 'Michael Candelori',
          alt: 'Cliffs of Moher',
          provenance: 'https://commons.wikimedia.org/wiki/File:Cliffs_of_Moher_seen_from_water.jpg',
          rights: 'https://creativecommons.org/licenses/by/4.0/',
          adaptation: 'responsive crops and WebP compression',
          src: '/media/edition/moher.webp',
        },
        lencois: {
          credit: 'Julius Dadalti',
          alt: 'Lençóis Maranhenses',
          provenance: 'https://commons.wikimedia.org/wiki/File:Lençóis_Maranhenses_2018.jpg',
          rights: 'https://creativecommons.org/licenses/by-sa/4.0/',
          adaptation: 'responsive crops and WebP compression',
          src: '/media/edition/lencois.webp',
        },
        mantiqueira: {
          credit: 'Silvio serrano',
          alt: 'Serra da Mantiqueira',
          provenance: 'https://commons.wikimedia.org/wiki/File:Montanhas_da_Serra_da_mantiqueira.jpg',
          rights: 'https://creativecommons.org/licenses/by-sa/4.0/',
          adaptation: 'responsive crops and WebP compression',
          src: '/media/edition/mantiqueira.webp',
        },
        lake: {
          credit: 'Britishfinance',
          alt: 'Glendalough, Wicklow',
          provenance: 'https://commons.wikimedia.org/wiki/File:Glendalough_Upper_Lake,_Wicklow_Ireland.jpg',
          rights: 'https://creativecommons.org/licenses/by-sa/4.0/',
          adaptation: 'responsive crops and WebP compression',
          src: '/media/features/lake.webp',
        },
        longroom: {
          credit: 'Diliff',
          alt: 'Long Room, Trinity College Dublin',
          provenance:
            'https://commons.wikimedia.org/wiki/File:Long_Room_Interior,_Trinity_College_Dublin,_Ireland_-_Diliff.jpg',
          rights: 'https://creativecommons.org/licenses/by-sa/4.0/',
          adaptation: 'responsive crops and WebP compression',
          src: '/media/features/longroom.webp',
        },
        gabinete: {
          credit: 'Donatas Dabravolskas',
          alt: 'Real Gabinete Português de Leitura, Rio de Janeiro',
          provenance: 'https://commons.wikimedia.org/wiki/File:Real_Gabinete_Português_de_Leitura_07.jpg',
          rights: 'https://creativecommons.org/licenses/by-sa/4.0/',
          adaptation: 'responsive crops and WebP compression',
          src: '/media/features/gabinete.webp',
        },
        rio: {
          credit: 'Donatas Dabravolskas',
          alt: 'Real Gabinete Português de Leitura, Rio de Janeiro',
          provenance: 'https://commons.wikimedia.org/wiki/File:Real_Gabinete_Português_de_Leitura_10.jpg',
          rights: 'https://creativecommons.org/licenses/by-sa/4.0/',
          adaptation: 'responsive crops and WebP compression',
          src: '/media/features/rio.webp',
        },
        brasilia: {
          credit: 'Tissiana de A. de Souza',
          alt: 'Catedral Metropolitana de Brasília',
          provenance: 'https://commons.wikimedia.org/wiki/File:Catedral_Metropolitana_de_Brasilia.jpg',
          rights: 'https://creativecommons.org/licenses/by-sa/4.0/',
          adaptation: 'responsive crops and WebP compression',
          src: '/media/features/brasilia.webp',
        },
        paraty: {
          credit: 'Kamila Penha Pereira de Novaes',
          alt: 'Paraty, Rio de Janeiro',
          provenance: 'https://commons.wikimedia.org/wiki/File:Ruas_de_Paraty.jpg',
          rights: 'https://creativecommons.org/licenses/by-sa/3.0/',
          adaptation: 'responsive crops and WebP compression',
          src: '/media/features/paraty.webp',
        },
      },
      films: {
        parent: {
          source: 'https://commons.wikimedia.org/wiki/File:View_of_the_Earth_from_the_ISS_(8K).webm',
          credit: 'NASA',
          licence: 'Public domain',
          rights:
            'https://commons.wikimedia.org/wiki/File:View_of_the_Earth_from_the_ISS_(8K).webm#Licensing',
          edit: '295–307 s, rotated 180°, scaled, cropped, silent, H.264, VP9 and WebP still',
          place: ['Earth from orbit', 'A Terra vista da órbita'],
          title: ['A different point of view', 'Outro ponto de vista'],
          text: [
            'Think of a place you know well. What would someone visiting for the first time notice that you no longer see? That difference makes a good starting point for a conversation in either language.',
            'Pense num lugar que você conhece bem. O que alguém que chega pela primeira vez perceberia e você já nem vê? Essa diferença rende uma boa conversa em qualquer um dos dois idiomas.',
          ],
          alt: [
            'Clouds pass across the curved horizon of Earth, seen from the International Space Station.',
            'Nuvens cruzam o horizonte curvo da Terra, visto da Estação Espacial Internacional.',
          ],
        },
        english: {
          source: 'https://commons.wikimedia.org/wiki/File:Approaching_Skellig_Michael.webm',
          credit: 'Stinglehammer',
          licence: 'CC BY-SA 3.0',
          rights: 'https://creativecommons.org/licenses/by-sa/3.0/',
          edit: '3–12 s, cropped, scaled, silent, H.264, VP9 and WebP still',
          place: ['Skellig Michael, Kerry, Ireland', 'Skellig Michael, Kerry, Irlanda'],
          title: ['Coming into view', 'Coming into view'],
          text: [
            '“I could see the island” tells us what was there. “The island slowly came into view” puts us on the boat. A small change of verb can bring your listener into the story.',
            '“I could see the island” conta o que estava ali. “The island slowly came into view” nos coloca no barco. Uma pequena mudança no verbo traz quem ouve para dentro da história.',
          ],
          alt: [
            'Dark rock rises from the Atlantic as the boat approaches Skellig Michael.',
            'Uma formação rochosa se ergue no Atlântico à medida que o barco se aproxima de Skellig Michael.',
          ],
        },
        portuguese: {
          source:
            'https://commons.wikimedia.org/wiki/File:Ribeir%C3%A3o_de_Cima,_Rio_Sossego,_Chapada_Diamantina,_Bahia,_Brazil_12-02-2023.webm',
          credit: 'Jcornelius',
          licence: 'CC BY-SA 4.0',
          rights: 'https://creativecommons.org/licenses/by-sa/4.0/',
          edit: '1–10 s, portrait crop, silent, H.264, VP9 and WebP still',
          place: ['Rio Sossego, Chapada Diamantina, Bahia', 'Rio Sossego, Chapada Diamantina, Bahia'],
          title: ['Que sossego!', 'Que sossego!'],
          text: [
            'You might hear this as someone settles beside the water. It means “How peaceful!” Here in Bahia, sossego is also the name of the river. Sometimes a place gives you the perfect word for how it feels.',
            'É o que a gente pode dizer ao se sentar à beira da água depois de uma caminhada. Aqui na Bahia, Sossego também é o nome do rio. Às vezes, o próprio lugar dá nome à sensação.',
          ],
          alt: [
            'Water flows between the rocks of the Rio Sossego in Bahia.',
            'A água do Rio Sossego corre entre as pedras na Chapada Diamantina, na Bahia.',
          ],
        },
      },
      icons: [
        'accessibility',
        'arrow-up',
        'book-open',
        'calculator',
        'calendar',
        'circle-help',
        'clipboard-check',
        'clock',
        'compass',
        'cookie',
        'credit-card',
        'dollar',
        'edbot',
        'file-text',
        'heart-handshake',
        'home',
        'languages',
        'laptop',
        'life-buoy',
        'map',
        'map-pin',
        'map-pin-off',
        'message-circle',
        'message-square',
        'messages-square',
        'newspaper',
        'receipt',
        'route',
        'shield',
        'target',
        'users',
        'whatsapp',
      ],
      fonts: [
        'bodoni-moda-latin-400-italic.woff2',
        'bodoni-moda-latin-400-normal.woff2',
        'charis-sil-latin-400-normal.woff2',
        'charis-sil-latin-ext-400-normal.woff2',
        'cormorant-garamond-latin-500-italic.woff2',
        'cormorant-garamond-latin-500-normal.woff2',
        'cormorant-garamond-latin-600-normal.woff2',
        'pinyon-script-latin-400-normal.woff2',
        'source-sans-3-latin-400-italic.woff2',
        'source-sans-3-latin-400-normal.woff2',
        'source-sans-3-latin-600-normal.woff2',
        'source-sans-3-latin-700-normal.woff2',
      ],
    };

    ('use strict');
    // Only the site's compiled public titles, illustrations and colour tokens are used.
    // The browser renders exports locally. No sign-in, student fields or remote service.
    const editionPress = (() => {
      const cache = new Map();
      let selected = '';
      function image(url) {
        if (!cache.has(url)) {
          const img = new Image();
          img.src = url;
          cache.set(
            url,
            img
              .decode()
              .then(() => img)
              .catch((err) => {
                cache.delete(url);
                throw err;
              }),
          );
        }
        return cache.get(url);
      }
      function titleLines(ctx, words, width, height, max) {
        for (let size = max; size >= 24; size -= 2) {
          ctx.font = '400 ' + size + 'px bodoni-moda,Georgia,serif';
          const lines = [];
          let line = '';
          for (const word of words.split(/\s+/)) {
            const trial = line ? line + ' ' + word : word;
            if (line && ctx.measureText(trial).width > width) {
              lines.push(line);
              line = word;
            } else line = trial;
          }
          lines.push(line);
          if (lines.length * size * 1.14 <= height && lines.every((l) => ctx.measureText(l).width <= width))
            return { lines, step: size * 1.14 };
        }
        throw new Error('Title does not fit');
      }
      function stroke(ctx, colour, x, y, x2, y2) {
        ctx.strokeStyle = colour;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(x, y);
        ctx.lineTo(x2, y2);
        ctx.stroke();
      }
      function draw(canvas, brand, name, caption, format, sheet, tile, seal, parentTitle) {
        const tall = format === 'portrait',
          square = format === 'art';
        const w = (canvas.width = square ? 512 : tall ? 1080 : 1200),
          h = (canvas.height = square ? 512 : tall ? 1350 : 630);
        const ctx = canvas.getContext('2d', { alpha: false });
        ctx.imageSmoothingQuality = 'high';
        const frame = sheet.naturalWidth / 3;
        const x = frame * (tile % 3),
          y = Math.floor(tile / 3) * frame;
        if (square) {
          ctx.drawImage(sheet, x, y, frame, frame, 0, 0, w, h);
          return;
        }
        ctx.fillStyle = brand.night;
        ctx.fillRect(0, 0, w, h);
        const size = tall ? 564 : 500,
          px = tall ? 428 : 636,
          py = tall ? 74 : 65;
        ctx.fillStyle = brand.surface;
        ctx.fillRect(px - 14, py + 14, size, size);
        ctx.drawImage(sheet, x + 6, y + 6, frame - 12, frame - 12, px, py, size, size);
        ctx.strokeStyle = brand.accent;
        ctx.lineWidth = 2;
        ctx.strokeRect(px + 11, py + 11, size - 22, size - 22);
        ctx.drawImage(seal, tall ? 72 : 60, tall ? 113 : 48, tall ? 160 : 85, tall ? 160 : 85);
        ctx.textBaseline = 'middle';
        ctx.fillStyle = brand.paper;
        ctx.font = '400 ' + (tall ? 57 : 45) + 'px bodoni-moda,Georgia,serif';
        ctx.fillText('ASH-TRA', tall ? 74 : 166, tall ? 339 : 94);
        ctx.font = '600 ' + (tall ? 29 : 23) + 'px source-sans-3,Arial,sans-serif';
        ctx.fillStyle = brand.accent;
        const school = name.replace(/^ASH-TRA\s*/, '');
        const slug = school || 'ash-tra.com';
        ctx.fillText(slug, tall ? 76 : 63, tall ? 402 : 175, tall ? 322 : 496);
        const left = tall ? 78 : 62,
          top = tall ? 701 : 201,
          bottom = tall ? 1172 : 495;
        stroke(ctx, brand.accent, left, top, tall ? 1002 : 566, top);
        let headingTop = top;
        if (parentTitle) {
          ctx.fillStyle = brand.accent;
          ctx.font = '600 ' + (tall ? 32 : 22) + 'px source-sans-3,Arial,sans-serif';
          ctx.fillText(parentTitle, left, top + (tall ? 47 : 32), tall ? 915 : 505);
          headingTop += tall ? 72 : 46;
        }
        const { lines, step } = titleLines(
          ctx,
          caption,
          tall ? 918 : 516,
          bottom - headingTop - 15,
          tall ? 89 : 66,
        );
        ctx.fillStyle = brand.paper;
        let baseline = (bottom + headingTop - (lines.length - 1) * step) / 2;
        for (const line of lines) {
          ctx.fillText(line, left, baseline);
          baseline += step;
        }
        stroke(ctx, brand.accent, left, bottom + 12, tall ? 1002 : 566, bottom + 12);
        ctx.fillStyle = brand.paper;
        ctx.font = '400 ' + (tall ? 31 : 23) + 'px source-sans-3,Arial,sans-serif';
        ctx.fillText(
          school
            ? 'ash-tra.com'
            : pt
              ? 'Educação, cultura e descoberta.'
              : 'Education, culture and discovery.',
          left,
          tall ? 1250 : 552,
        );
      }
      async function setup(container, brandKey, isPt) {
        const say = (en, br) => (isPt ? br : en);
        const language = isPt ? 'pt' : 'en';
        container.innerHTML =
          '<div class="press-fields"><label>' +
          say('Page', 'Página') +
          '<select class="page"></select></label>' +
          '<label>' +
          say('Section', 'Seção') +
          '<select class="part"></select></label>' +
          '<label>' +
          say('Format', 'Formato') +
          '<select class="size">' +
          '<option value="landscape">' +
          say('Link preview', 'Prévia do link') +
          ' · 1200 × 630</option>' +
          '<option value="portrait">' +
          say('Portrait', 'Vertical') +
          ' · 1080 × 1350</option>' +
          '<option value="art">' +
          say('Illustration only', 'Só a ilustração') +
          ' · 512 × 512</option></select></label>' +
          '<button class="save" type="button" disabled>' +
          say('Download PNG', 'Baixar PNG') +
          ' ↓</button>' +
          '<a class="site">' +
          say('Visit the page', 'Ver a página') +
          '</a>' +
          '<p class="note">' +
          say('Illustrations created with AI for ASH-TRA.', 'Ilustrações criadas com IA para a ASH-TRA.') +
          '</p>' +
          '<p role="status"></p></div><canvas width="1200" height="630" role="img"></canvas>';
        const $ = (q) => container.querySelector(q),
          page = $('.page'),
          part = $('.part'),
          size = $('.size'),
          canvas = $('canvas'),
          save = $('.save'),
          site = $('.site'),
          status = $('[role=status]');
        const error = () => {
          status.textContent = say(
            'The artwork could not load. Please try again.',
            'Não foi possível carregar a arte. Tente novamente.',
          );
          save.disabled = true;
        };
        const brand = brands[brandKey];
        const imageRoot = '/assets/brand/';
        let revision = 0,
          filename = '';
        try {
          const response = await fetch(imageRoot + 'studio/pages-' + language + '.json');
          if (!response.ok) throw Error();
          const { sheets, pages } = await response.json();
          if (!container.isConnected) return;
          const rows = pages
            .filter((p) => p.brand === brandKey)
            .sort((a, b) => a.title.localeCompare(b.title, language));
          for (const row of rows) page.add(new Option(row.title, row.path));
          page.value =
            rows.find((r) => r.path === selected)?.path ||
            rows.find((r) => r.path === brand.route)?.path ||
            rows[0].path;
          const tiles = new Map();
          for (const [key, items] of Object.entries(sheets))
            items.forEach((art, i) => tiles.set(art, [key, i]));
          async function render() {
            const id = ++revision;
            const row = rows[page.selectedIndex],
              section = row.sections[part.selectedIndex - 1];
            const [title, art, fragment] = section || [row.title, row.art, ''];
            const [sheet, tile] = tiles.get(art);
            site.href = (isPt ? '/pt-br' : '') + row.path + (fragment ? '#' + fragment : '');
            save.disabled = true;
            canvas.setAttribute('aria-busy', 'true');
            status.textContent = say('Preparing artwork…', 'Preparando a arte…');
            try {
              const [source, seal] = await Promise.all([
                image(imageRoot + 'illustrations/prints/' + sheet + '.webp'),
                image(imageRoot + 'symbols/' + brandKey + '-gold.svg'),
                document.fonts.load('400 60px bodoni-moda'),
                document.fonts.load('600 28px source-sans-3'),
                document.fonts.load('400 24px source-sans-3'),
              ]);
              if (id !== revision || !container.isConnected) return;
              draw(
                canvas,
                brand,
                brand.name[isPt ? 'pt-BR' : 'en'],
                title,
                size.value,
                source,
                tile,
                seal,
                section ? row.title : '',
              );
              canvas.setAttribute('aria-label', title);
              canvas.removeAttribute('aria-busy');
              filename =
                [
                  'ash-tra',
                  language,
                  row.path.split('/').filter(Boolean).join('-') || 'home',
                  part.selectedIndex,
                  size.value,
                ].join('-') + '.png';
              status.textContent = '';
              save.disabled = false;
            } catch {
              if (id === revision) error();
            }
          }
          function sections() {
            const row = rows[page.selectedIndex];
            selected = row.path;
            part.replaceChildren(new Option(say('Page cover', 'Capa da página')));
            row.sections.forEach(([label], n) => part.add(new Option(n + 1 + ' · ' + label)));
            render();
          }
          page.onchange = sections;
          part.onchange = size.onchange = render;
          save.onclick = () => {
            const file = filename;
            canvas.toBlob((blob) => {
              if (!blob) {
                error();
                return;
              }
              const anchor = document.createElement('a');
              anchor.download = file;
              anchor.href = URL.createObjectURL(blob);
              anchor.click();
              setTimeout(() => URL.revokeObjectURL(anchor.href), 60000);
            }, 'image/png');
          };
          sections();
        } catch {
          error();
        }
      }
      return setup;
    })();

    ('use strict');
    const { brands, tagline, photos, films, icons, fonts } = collection;
    const get = (id) => document.getElementById(id);
    const params = new URLSearchParams(location.search);
    let pt = params.get('lang') === 'pt',
      school = Object.hasOwn(brands, params.get('school')) ? params.get('school') : 'parent';
    const t = (en, br) => (pt ? br : en);
    const asset = '/assets/brand/';
    const link = (href, name) => '<a href="' + href + '" download>' + name + '</a>';
    const links = (items) => '<div class="links">' + items.join('') + '</div>';
    const preview = (src, title, cls = '', more = '') =>
      '<figure class="' +
      cls +
      '"><a download href="' +
      src +
      '"><img loading="lazy" src="' +
      src +
      '" alt="' +
      title +
      '"></a><figcaption>' +
      title +
      more +
      '</figcaption></figure>';
    const group = (items) => '<div class="grid">' + items.join('') + '</div>';
    const section = (id, title, body) =>
      '<section id="' + id + '"><h2>' + title + '</h2>' + body + '</section>';
    const photoCredit = (meta) =>
      ' <a href="' +
      meta.provenance +
      '">' +
      meta.credit +
      '</a> · <a href="' +
      meta.rights +
      '">CC ' +
      meta.rights.split('/licenses/')[1].replaceAll('/', ' ').toUpperCase() +
      '</a>';
    function paint() {
      const lang = pt ? 'pt-BR' : 'en',
        b = brands[school],
        prefix = pt ? '/pt-br' : '',
        key = school + (pt && school !== 'parent' ? '-pt' : ''),
        file = school + '-' + lang;
      const s = asset + 'symbols/' + school,
        l = asset + 'logos/' + key;
      const root = document.documentElement;
      root.lang = lang;
      root.dataset.school = school;
      document.title = b.name[lang] + ' · ' + t('Brand library', 'Acervo da marca');
      get('home').href = prefix + b.route;
      document.querySelector('link[rel=icon]').href = s + '-tab.svg';
      get('locale').textContent = pt ? '🇮🇪' : '🇧🇷';
      get('locale').setAttribute('aria-label', pt ? 'Switch to English' : 'Mudar para português');
      get('teams').setAttribute('aria-label', t('Brand', 'Marca'));
      const names = {
        parent: 'ASH-TRA',
        english: t('English School', 'Escola de Inglês'),
        portuguese: t('Portuguese School', 'Escola de Português'),
      };
      for (const button of get('teams').children) {
        button.setAttribute('aria-pressed', String(button.dataset.brand === school));
        button.textContent = names[button.dataset.brand];
      }
      const headings = {
        prints: t('Page and section artwork', 'Artes das páginas e seções'),
        marks: t('Logos and symbols', 'Logotipos e símbolos'),
        type: t('Type and colour', 'Tipografia e cores'),
        art: t('Illustrations and details', 'Ilustrações e detalhes'),
        film: t('Photography and film', 'Fotografia e vídeo'),
        posts: t('Social media', 'Redes sociais'),
        paper: t('Print and email', 'Impressos e e-mail'),
      };
      const lead = asset + 'illustrations/' + school + '.webp';
      const description = {
        parent: t('Globe, compass and open notebook', 'Globo, bússola e caderno aberto'),
        english: t('Atlantic cove beneath slate headlands', 'Enseada atlântica entre falésias de ardósia'),
        portuguese: t('Morning in a hillside town', 'Manhã numa cidade entre as montanhas'),
      }[school];
      const bundle = asset + 'downloads/ash-tra-' + school + '.zip';
      let html =
        '<div class="hero"><img src="' +
        lead +
        '" alt=""><div><div class="eyebrow">' +
        t('Brand library', 'Acervo da marca') +
        ' · ' +
        b.name[lang] +
        '</div><h1>' +
        b.theme[lang] +
        '</h1><p>' +
        b.description[lang] +
        '</p>' +
        '<a class="bundle" href="' +
        bundle +
        '" download>' +
        t('Download bilingual kit', 'Baixar kit bilíngue') +
        ' <span>ZIP ↓</span></a></div></div>' +
        '<p class="note">' +
        link(lead, description) +
        ' · ' +
        t('AI-generated editorial illustration', 'Ilustração editorial gerada com IA') +
        '</p>';
      html +=
        '<nav class="tabs" aria-label="' +
        t('Library sections', 'Seções da biblioteca') +
        '">' +
        Object.entries(headings)
          .map(([id, name]) => '<a href="#' + id + '">' + name + '</a>')
          .join('') +
        '</nav>';
      html += section('prints', headings.prints, '<div class="press"></div>');
      const logoNames = [
        t('Horizontal', 'Horizontal'),
        t('Stacked', 'Vertical'),
        t('Symbol', 'Símbolo'),
        t('Seal', 'Selo'),
        t('Monogram', 'Monograma'),
        t('Wordmark', 'Nome'),
      ];
      html += section(
        'marks',
        headings.marks,
        group(
          [l, l + '-stacked', s, s + '-seal', asset + 'symbols/monogram', asset + 'logos/wordmark'].map(
            (base, i) =>
              preview(
                base + '-gold.svg',
                logoNames[i],
                i > 1 && i < 5 ? 'small' : '',
                links(
                  ['gold', 'ink', 'reverse'].map((tone, j) =>
                    link(
                      base + '-' + tone + '.svg',
                      [t('Gold', 'Dourado'), t('Ink', 'Escuro'), t('Light', 'Claro')][j],
                    ),
                  ),
                ),
              ),
          ),
        ) +
          links([
            link(asset + 'ash-tra-logo.png', t('Original ASH-TRA logo', 'Logotipo original ASH-TRA')),
            link(s + '-tab.svg', 'Favicon'),
            link(asset + 'cards/' + file + '.vcf', t('Contact card', 'Cartão de contato')),
          ]),
      );
      html += section(
        'type',
        headings.type,
        '<div class="samples"><p>Bodoni Moda · ' +
          b.headline[lang][0] +
          '</p><p>Cormorant Garamond · ' +
          b.headline[lang][1] +
          '</p><p>Source Sans 3 · ' +
          tagline[lang] +
          '</p></div><div class="inks">' +
          ['night', 'surface', 'accent', 'paper']
            .map((k) => '<div class="tone-' + k + '">' + b[k] + '</div>')
            .join('') +
          '</div><details><summary>' +
          t('Font files and licences', 'Arquivos de fontes e licenças') +
          '</summary>' +
          links(
            [
              ...fonts,
              ...['bodoni-moda', 'charis-sil', 'cormorant-garamond', 'pinyon-script', 'source-sans-3'].map(
                (x) => x + '.txt',
              ),
            ].map((name) => link('/media/edition/' + name, name)),
          ) +
          '</details>',
      );
      const pieces = {
        parent: ['meridian', 'library'],
        english: ['sound', 'quill'],
        portuguese: ['portal', 'voice'],
      }[school];
      const labels = {
        meridian: t('Meridian', 'Meridiano'),
        library: t('Library', 'Biblioteca'),
        sound: t('Atlantic', 'Atlântico'),
        quill: t('Quill', 'Pena'),
        portal: t('Archway', 'Portal'),
        voice: t('Voice', 'Voz'),
      };
      html += section(
        'art',
        headings.art,
        group([
          ...pieces.map((x) => preview(asset + 'illustrations/' + x + '.svg', labels[x])),
          preview(asset + 'ornaments/' + school + '-rule.svg', t('Divider', 'Divisor')),
          preview(asset + 'ornaments/' + school + '-corner.svg', t('Corner', 'Canto'), 'small'),
          preview(asset + 'patterns/' + school + '.svg', t('Pattern', 'Padrão'), 'tile'),
          preview(asset + 'textures/' + school + '.svg', t('Texture', 'Textura'), 'tile'),
        ]) +
          '<h3>' +
          t('Icons', 'Ícones') +
          '</h3><div class="icons">' +
          icons
            .map(
              (x) =>
                '<a download href="/assets/icons/' +
                x +
                '.svg"><img loading="lazy" alt="" src="/assets/icons/' +
                x +
                '.svg">' +
                x +
                '</a>',
            )
            .join('') +
          '</div>' +
          links([link('/assets/icons/LICENSE.txt', t('Licence', 'Licença'))]),
      );
      const f = films[school],
        film = asset + 'films/' + school;
      html += section(
        'film',
        headings.film,
        '<video class="film" controls muted playsinline preload="none" poster="' +
          film +
          '.webp" aria-label="' +
          f.alt[+pt] +
          '"><source src="' +
          film +
          '.webm" type="video/webm"><source src="' +
          film +
          '.mp4" type="video/mp4"></video><p class="note">' +
          f.place[+pt] +
          ' · <a href="' +
          f.source +
          '">' +
          f.credit +
          '</a> · <a href="' +
          f.rights +
          '">' +
          f.licence +
          '</a> · ' +
          t('edited excerpt', 'trecho editado') +
          '</p>' +
          links([
            link(film + '.mp4', 'MP4'),
            link(film + '.webm', 'WebM'),
            link(film + '.webp', 'WebP'),
            link(asset + 'films/credits.json', t('Film credits', 'Créditos dos vídeos')),
          ]) +
          group(
            Object.values(photos).map((p) =>
              preview(p.src, p.alt, 'photo', ' · ' + photoCredit(p) + ' · ' + t('crop', 'recorte')),
            ),
          ),
      );
      html += section(
        'posts',
        headings.posts,
        group(
          ['square', 'story', 'banner'].map((fmt, i) =>
            preview(
              asset + 'social/' + file + '-' + fmt + '.jpg',
              ['1080 × 1080', '1080 × 1920', '1200 × 630'][i],
              '',
              ' · ' +
                photoCredit(photos[b.social[fmt]]) +
                ' · ' +
                t('crop and layout', 'recorte e composição'),
            ),
          ),
        ),
      );
      html += section(
        'paper',
        headings.paper,
        links(
          ['letterhead', 'journal', 'certificate'].map((kind, i) =>
            link(
              asset + 'print/' + file + '-' + kind + '.pdf',
              [
                t('Letterhead', 'Papel timbrado'),
                t('Learning journal', 'Diário de aprendizagem'),
                t('Certificate for review', 'Certificado para revisão'),
              ][i] + ' · PDF',
            ),
          ),
        ) +
          links([
            link(asset + 'email/' + file + '.html', t('Email signature', 'Assinatura de e-mail')),
            link(asset + 'cards/' + file + '.vcf', t('Contact card', 'Cartão de contato')),
          ]) +
          '<p class="note">' +
          t(
            'For ASH-TRA use. Keep the source, author, changes and licence with each reused photograph and film. Certificate samples have no official validity.',
            'Para uso da ASH-TRA. Ao reutilizar fotos e vídeos, mantenha a fonte, a autoria, as alterações e a licença. Os modelos de certificado não têm validade oficial.',
          ) +
          '</p>',
      );
      html += section(
        'web',
        t('Web and editorial layouts', 'Web e composição editorial'),
        links([
          link(asset + 'identity.css', 'CSS · ' + t('artwork and motion', 'arte e movimento')),
          link(asset + 'studio/tokens.css', 'CSS · ' + t('type and colour', 'tipografia e cor')),
          link(
            key === 'parent' ? '/site.webmanifest' : asset + 'metadata/' + key + '.webmanifest',
            'Web manifest',
          ),
          link('/media/features/' + school + '-' + t('en', 'pt') + '.jpg', 'Open Graph'),
        ]) +
          '<nav class="tabs" aria-label="' +
          t('Examples on the site', 'Exemplos no site') +
          '">' +
          [
            [b.route, t('School cover', 'Capa')],
            ['/about/', t('Profile', 'Perfil')],
            ['/blog/', t('Editorial', 'Editorial')],
            ['/pricing/', t('Tuition', 'Valores')],
            ['/contact/', t('Contact', 'Contato')],
          ]
            .map(([path, title]) => '<a href="' + prefix + path + '">' + title + '</a>')
            .join('') +
          '</nav>',
      );
      get('library').innerHTML = html;
      editionPress(get('prints').querySelector('.press'), school, pt);
    }
    function change() {
      const url = new URL(location.href);
      url.searchParams.set('school', school);
      url.searchParams.set('lang', pt ? 'pt' : 'en');
      history.replaceState(null, '', url);
      paint();
    }
    for (const k of Object.keys(brands)) {
      const button = document.createElement('button');
      button.type = 'button';
      button.dataset.brand = k;
      button.onclick = () => {
        school = k;
        change();
      };
      get('teams').append(button);
    }
    get('locale').onclick = () => {
      pt = !pt;
      change();
    };
    paint();
  }
})();

/* Homepage editorial discovery and testimonial controls. */
(() => {
  const page = document.querySelector('main[data-home-editorial]');
  if (!page) return;
  const pt = document.documentElement.lang.toLowerCase().startsWith('pt');
  const goals = {
    university: {
      title: pt ? 'Apresente sua candidatura à universidade com autenticidade.' : 'Make a university application your own.',
      copy: pt ? 'Organize seus interesses acadêmicos e desenvolva o inglês necessário para expressá-los com clareza em candidaturas, textos e entrevistas.' : 'Bring your academic interests into focus, then work on the English needed to express them clearly in applications, essays and interviews.',
      links: pt ? [['Candidaturas universitárias','/pt-br/english/university-applications/'],['Redação acadêmica','/pt-br/english/academic-writing/'],['Entrevistas universitárias','/pt-br/english/university-interviews/'],['IELTS Academic','/pt-br/english/ielts/academic/']] : [['University applications','/english/university-applications/'],['Academic writing','/english/academic-writing/'],['University interviews','/english/university-interviews/'],['IELTS Academic','/english/ielts/academic/']]
    },
    career: {
      title: pt ? 'Prepare o idioma para as situações que fazem parte do seu trabalho.' : 'Prepare for the language your work asks of you.',
      copy: pt ? 'Pratique reuniões, comunicação com clientes, escrita profissional ou uma entrevista para a próxima etapa da sua carreira.' : 'Practise meetings, client communication, professional writing or an interview for the next stage of your career.',
      links: pt ? [['Inglês profissional','/pt-br/book/?school=english&programme=professional-english'],['Português profissional','/pt-br/portuguese/professional/'],['Entrevistas profissionais','/pt-br/english/professional-interviews/'],['Aulas personalizadas','/pt-br/courses/customised/']] : [['Professional English','/book/?school=english&programme=professional-english'],['Professional Portuguese','/portuguese/professional/'],['Professional interviews','/english/professional-interviews/'],['Customised tuition','/courses/customised/']]
    },
    exams: {
      title: pt ? 'Escolha a preparação adequada ao exame que você fará.' : 'Study for the examination you intend to take.',
      copy: pt ? 'Desenvolva habilidades específicas, pratique tarefas e use devolutivas para decidir onde concentrar o trabalho.' : 'Develop specific skills, practise tasks and use feedback to decide where to focus your work.',
      links: pt ? [['IELTS','/pt-br/english/ielts/'],['IELTS Academic','/pt-br/english/ielts/academic/'],['IELTS General Training','/pt-br/english/ielts/general/'],['Celpe-Bras','/pt-br/portuguese/celpe-bras/']] : [['IELTS','/english/ielts/'],['IELTS Academic','/english/ielts/academic/'],['IELTS General Training','/english/ielts/general/'],['Celpe-Bras','/portuguese/celpe-bras/']]
    },
    travel: {
      title: pt ? 'Prepare-se para participar mais durante uma viagem.' : 'Prepare to take part more fully when you travel.',
      copy: pt ? 'Conversação e situações práticas podem ajudar você a fazer perguntas, compreender respostas e se aproximar da vida cotidiana de um lugar.' : 'Conversation and practical situations can help you ask questions, understand replies and engage with the everyday life of a place.',
      links: pt ? [['Idioma para viajar','/pt-br/courses/travel/'],['Conversação','/pt-br/courses/conversation/'],['Português para estrangeiros','/pt-br/portuguese/foreigners/'],['Jornal','/pt-br/blog/']] : [['Language for travel','/courses/travel/'],['Conversation','/courses/conversation/'],['Portuguese for foreigners','/portuguese/foreigners/'],['Journal','/blog/']]
    },
    moving: {
      title: pt ? 'Construa confiança para as situações do cotidiano no Brasil.' : 'Build confidence for everyday situations in Brazil.',
      copy: pt ? 'Estude português para conversas, serviços e rotinas que podem parecer desconhecidos quando você chega a um novo lugar.' : 'Study Portuguese for conversations, services and routines that can feel unfamiliar when you arrive somewhere new.',
      links: pt ? [['Português para estrangeiros','/pt-br/portuguese/foreigners/'],['Comunicação cotidiana','/pt-br/portuguese/everyday/'],['Residência','/pt-br/portuguese/residency/'],['Celpe-Bras','/pt-br/portuguese/celpe-bras/']] : [['Portuguese for foreigners','/portuguese/foreigners/'],['Everyday communication','/portuguese/everyday/'],['Residency-related language','/portuguese/residency/'],['Celpe-Bras','/portuguese/celpe-bras/']]
    },
    interest: {
      title: pt ? 'Siga uma curiosidade e veja onde ela leva.' : 'Follow an interest and see where it leads.',
      copy: pt ? 'Conversação, leitura, cultura e estudo geral podem oferecer um percurso aberto para aprender sem uma meta de exame ou candidatura.' : 'Conversation, reading, culture and general study can offer an open path for learning without an examination or application deadline.',
      links: pt ? [['Português e cultura','/pt-br/portuguese/culture/'],['Leitura','/pt-br/courses/reading/'],['Estudo geral','/pt-br/courses/general/'],['Jornal','/pt-br/blog/']] : [['Portuguese and culture','/portuguese/culture/'],['Reading','/courses/reading/'],['General study','/courses/general/'],['Journal','/blog/']]
    }
  };
  const title = page.querySelector('[data-goal-title]');
  const copy = page.querySelector('[data-goal-copy]');
  const links = page.querySelector('[data-goal-links]');
  page.querySelectorAll('[data-home-goal]').forEach((button) => {
    button.addEventListener('click', () => {
      const selection = goals[button.dataset.homeGoal];
      if (!selection) return;
      page.querySelectorAll('[data-home-goal]').forEach((item) => item.setAttribute('aria-pressed', String(item === button)));
      title.textContent = selection.title;
      copy.textContent = selection.copy;
      links.replaceChildren(...selection.links.map(([label, href]) => {
        const anchor = document.createElement('a');
        anchor.href = href;
        anchor.textContent = label;
        return anchor;
      }));
    });
  });
  const review = page.querySelector('[data-home-review]');
  const count = page.querySelector('[data-review-count]');
  fetch('/assets/data/english-reviews.json')
    .then((response) => { if (!response.ok) throw new Error('Could not load student reviews'); return response.json(); })
    .then((reviews) => {
      if (!Array.isArray(reviews) || !reviews.length) return;
      let reviewIndex = 0;
      const renderReview = () => {
        const item = reviews[reviewIndex];
        if (!item) return;
        const quote = document.createElement('blockquote');
        quote.lang = item.language || 'en';
        quote.dir = 'auto';
        quote.textContent = item.text;
        const caption = document.createElement('figcaption');
        caption.append(document.createTextNode(item.name + ' '));
        const stars = document.createElement('span');
        stars.className = 'field-review-stars';
        stars.setAttribute('role', 'img');
        stars.setAttribute('aria-label', pt ? '5 de 5 estrelas' : '5 out of 5 stars');
        stars.textContent = '★★★★★';
        caption.append(stars);
        const subject = document.createElement('span');
        subject.textContent = pt ? '· Aulas de inglês' : '· English lessons';
        caption.append(subject);
        review.replaceChildren(quote, caption);
        count.textContent = `${reviewIndex + 1} / ${reviews.length}`;
      };
      page.querySelector('[data-review-prev]')?.addEventListener('click', () => {
        reviewIndex = (reviewIndex + reviews.length - 1) % reviews.length;
        renderReview();
      });
      page.querySelector('[data-review-next]')?.addEventListener('click', () => {
        reviewIndex = (reviewIndex + 1) % reviews.length;
        renderReview();
      });
      renderReview();
    })
    .catch((error) => console.error(error));
})();
